import type { ApiSettings, ProviderId, TokenUsage } from '../types.ts'
import { MAX_BASE_URL_CHARS, MAX_MODEL_CHARS } from './limits.ts'

export interface ChatTurn {
  role: 'system' | 'user'
  content: string
}

export interface ChatCompletion {
  text: string
  reportedModel?: string
  usage?: TokenUsage
}

export interface ChatRequestOptions {
  signal?: AbortSignal
  format?: 'text' | 'json'
  retries?: number
  timeoutMs?: number
}

const DEFAULT_MODELS: Record<ProviderId, string> = {
  openai: 'gpt-4o-mini',
  gemini: 'gemini-3.6-flash',
  custom: 'gpt-4o-mini',
}

export const GENERATION_TEMPERATURE = 0.2
export const REQUEST_MS = 45000
export const V3_AUDIT_REQUEST_MS = 120000
const browserRequestTimes: number[] = []

function takeBrowserRequestSlot() {
  if (typeof window === 'undefined') return
  const now = performance.now()
  while (browserRequestTimes.length && now - browserRequestTimes[0] >= 60_000) {
    browserRequestTimes.shift()
  }
  if (browserRequestTimes.length >= 24) {
    throw new Error('This tab reached its live request limit. Wait a minute before retrying.')
  }
  browserRequestTimes.push(now)
}

export class ProviderTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`The provider request timed out after ${timeoutMs / 1000} seconds.`)
  }
}

export function defaultModel(provider: ProviderId): string {
  return DEFAULT_MODELS[provider]
}

export function resolveApiSettings(user: ApiSettings): ApiSettings {
  const model = user.model.trim()
  return {
    provider: user.provider,
    apiKey: user.apiKey.trim(),
    model:
      (user.provider === 'gemini' ? model.replace(/^models\//, '') : model).slice(
        0,
        MAX_MODEL_CHARS,
      ) || defaultModel(user.provider),
    baseUrl: user.provider === 'custom' ? user.baseUrl.trim().slice(0, MAX_BASE_URL_CHARS) : '',
  }
}

export async function completeChat(
  settings: ApiSettings,
  messages: ChatTurn[],
  options: ChatRequestOptions = {},
): Promise<ChatCompletion> {
  const resolved = resolveApiSettings(settings)
  if (!resolved.apiKey) throw new Error('Add an API key for the selected provider.')
  if (resolved.apiKey.length > 1024 || !/^[!-~]+$/.test(resolved.apiKey)) {
    throw new Error('Enter a single API key without internal spaces or line breaks.')
  }
  if (
    resolved.model === resolved.apiKey ||
    (resolved.apiKey.length >= 12 &&
      (resolved.baseUrl.includes(resolved.apiKey) ||
        resolved.baseUrl.includes(encodeURIComponent(resolved.apiKey))))
  ) {
    throw new Error('Enter the API key in the API key field only.')
  }
  options.signal?.throwIfAborted()
  try {
    return await (resolved.provider === 'gemini'
      ? completeGemini(resolved, messages, options)
      : completeOpenAI(resolved, messages, options))
  } catch (error) {
    if (!(error instanceof ProviderError) || error.status !== 404) throw error
    const setting =
      resolved.provider === 'custom'
        ? 'base URL and model identifier'
        : 'model identifier and your API key’s access to that model'
    throw new Error(
      'The provider could not find the configured model or endpoint (HTTP 404). In Settings → Live provider, check the ' +
        setting +
        '.',
    )
  }
}

async function completeOpenAI(
  settings: ApiSettings,
  messages: ChatTurn[],
  options: ChatRequestOptions,
) {
  let base = 'https://api.openai.com/v1'
  if (settings.provider === 'custom') {
    const endpoint = URL.parse(settings.baseUrl)
    if (
      !endpoint ||
      endpoint.protocol !== 'https:' ||
      endpoint.username ||
      endpoint.password ||
      endpoint.search ||
      endpoint.hash
    ) {
      throw new Error('Enter an HTTPS custom base URL without credentials, a query, or a fragment.')
    }
    base = endpoint.href.replace(/\/+$/, '')
  }
  const payload = (await requestJson(
    base.endsWith('/chat/completions') ? base : base + '/chat/completions',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + settings.apiKey },
      body: JSON.stringify({
        model: settings.model,
        temperature: GENERATION_TEMPERATURE,
        ...(options.format !== 'text' && { response_format: { type: 'json_object' } }),
        messages,
      }),
    },
    options,
  )) as {
    model?: string
    choices?: { message?: { content?: string } }[]
    usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number }
  }
  const text = payload?.choices?.[0]?.message?.content
  if (typeof text !== 'string' || !text) throw new Error('The provider returned an empty message.')
  const stats = payload.usage
  return {
    text: redactCredential(text, settings.apiKey),
    reportedModel:
      typeof payload.model === 'string'
        ? redactCredential(payload.model, settings.apiKey)
        : undefined,
    ...(stats && {
      usage: tokenUsage(stats.prompt_tokens, stats.completion_tokens, stats.total_tokens),
    }),
  }
}

async function completeGemini(
  settings: ApiSettings,
  messages: ChatTurn[],
  options: ChatRequestOptions,
) {
  const system = messages
    .filter((m) => m.role === 'system')
    .map((m) => m.content)
    .join('\n\n')
  const user = messages
    .filter((m) => m.role === 'user')
    .map((m) => m.content)
    .join('\n\n')
  const url =
    'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(settings.model) +
    ':generateContent'
  const payload = (await requestJson(
    url,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': settings.apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: {
          temperature: GENERATION_TEMPERATURE,
          ...(options.format !== 'text' && { responseMimeType: 'application/json' }),
        },
      }),
    },
    options,
  )) as {
    modelVersion?: string
    promptFeedback?: { blockReason?: string }
    candidates?: { content?: { parts?: { text?: string }[] } }[]
    usageMetadata?: {
      promptTokenCount?: number
      candidatesTokenCount?: number
      totalTokenCount?: number
    }
  }
  const text = payload?.candidates?.[0]?.content?.parts
    ?.map(({ text }) => (typeof text === 'string' ? text : ''))
    .join('')
  if (!text)
    throw new Error(
      payload?.promptFeedback?.blockReason
        ? 'Gemini blocked the request.'
        : 'Gemini returned an empty message.',
    )
  const stats = payload.usageMetadata
  return {
    text: redactCredential(text, settings.apiKey),
    reportedModel:
      typeof payload.modelVersion === 'string'
        ? redactCredential(payload.modelVersion, settings.apiKey)
        : undefined,
    ...(stats && {
      usage: tokenUsage(stats.promptTokenCount, stats.candidatesTokenCount, stats.totalTokenCount),
    }),
  }
}

function redactCredential(value: string, key: string): string {
  return value.replaceAll(key, '[redacted]')
}

function tokenUsage(input?: number, output?: number, total?: number): TokenUsage {
  const valid = (n?: number) =>
    typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 ? n : undefined
  return { input: valid(input), output: valid(output), total: valid(total) }
}

async function requestJson(
  url: string,
  init: RequestInit,
  options: ChatRequestOptions,
): Promise<unknown> {
  const timeoutMs = options.timeoutMs ?? REQUEST_MS
  const timeout = AbortSignal.timeout(timeoutMs)
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout
  const retries = Math.max(0, Math.min(2, Math.trunc(options.retries ?? 0)))
  try {
    for (let attempt = 0; ; attempt++) {
      signal.throwIfAborted()
      takeBrowserRequestSlot()
      const response = await fetch(url, {
        ...init,
        signal,
        credentials: 'omit',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
      })
      if ((response.status === 429 || response.status === 503) && attempt < retries) {
        await response.body?.cancel()
        await waitToRetry(response.headers.get('Retry-After'), signal)
        continue
      }
      if (!response.ok) {
        await response.body?.cancel()
        throw new ProviderError(response.status)
      }
      const raw = await readBounded(response)
      signal.throwIfAborted()
      try {
        return JSON.parse(raw) as unknown
      } catch {
        throw new Error('The provider returned a non-JSON response.')
      }
    }
  } catch (error) {
    options.signal?.throwIfAborted()
    if (timeout.aborted) throw new ProviderTimeoutError(timeoutMs)
    if (error instanceof TypeError)
      throw new Error('Could not reach the configured provider. Check the connection and endpoint.')
    throw error
  }
}

async function readBounded(response: Response): Promise<string> {
  const reader = response.body?.getReader()
  if (!reader) return ''
  const decoder = new TextDecoder()
  let bytes = 0
  let text = ''
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) return text + decoder.decode()
      bytes += value.length
      if (bytes > 2_000_000) {
        await reader.cancel()
        throw new Error('The provider response exceeded the supported size.')
      }
      text += decoder.decode(value, { stream: true })
    }
  } finally {
    reader.releaseLock()
  }
}

function waitToRetry(retryAfter: string | null, signal: AbortSignal): Promise<void> {
  const seconds = retryAfter && /^\d+$/.test(retryAfter) ? Number(retryAfter) : 1
  if (seconds > 10) throw new ProviderError(429)
  return new Promise((resolve, reject) => {
    signal.throwIfAborted()
    const abort = () => {
      clearTimeout(timer)
      reject(signal.reason)
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort)
      resolve()
    }, 1000 * seconds)
    signal.addEventListener('abort', abort, { once: true })
  })
}

class ProviderError extends Error {
  readonly status: number

  constructor(status: number) {
    super(
      status === 401 || status === 403
        ? 'Invalid or unauthorized API key.'
        : status === 429
          ? 'The provider rate limit was reached. Wait and retry.'
          : 'The provider request failed (HTTP ' + status + ').',
    )
    this.status = status
  }
}
