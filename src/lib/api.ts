import type { ApiSettings, ProviderId } from '../types.ts'
import { MAX_BASE_URL_CHARS, MAX_MODEL_CHARS } from './limits.ts'

export interface ChatTurn {
  role: 'system' | 'user'
  content: string
}

export interface ChatCompletion {
  text: string
  reportedModel?: string
}

const DEFAULT_MODELS: Record<ProviderId, string> = {
  openai: 'gpt-4o-mini',
  gemini: 'gemini-2.0-flash',
  custom: 'gpt-4o-mini',
}

export const GENERATION_TEMPERATURE = 0.2
export const REQUEST_MS = 45000

export function defaultModel(provider: ProviderId): string {
  return DEFAULT_MODELS[provider]
}

export function resolveApiSettings(user: ApiSettings): ApiSettings {
  return {
    provider: user.provider,
    apiKey: user.apiKey.trim(),
    model: user.model.trim().slice(0, MAX_MODEL_CHARS) || defaultModel(user.provider),
    baseUrl: user.provider === 'custom' ? user.baseUrl.trim().slice(0, MAX_BASE_URL_CHARS) : '',
  }
}

export async function completeChat(
  settings: ApiSettings,
  messages: ChatTurn[],
): Promise<ChatCompletion> {
  const resolved = resolveApiSettings(settings)
  if (!resolved.apiKey) {
    throw new Error('Add an API key in Live API to process custom transcripts.')
  }
  return resolved.provider === 'gemini'
    ? completeGemini(resolved, messages)
    : completeOpenAI(resolved, messages)
}

async function completeOpenAI(
  settings: ApiSettings,
  messages: ChatTurn[],
): Promise<ChatCompletion> {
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
  const { model } = settings
  let response: Response
  try {
    response = await fetchWithTimeout(`${base}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${settings.apiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: GENERATION_TEMPERATURE,
        response_format: { type: 'json_object' },
        messages,
      }),
    })
  } catch (error) {
    if (error instanceof Error && /timed out/i.test(error.message)) throw error
    throw new Error(
      'Could not reach the OpenAI-compatible endpoint. Check the network and base URL.',
    )
  }
  const payload = await readJson(response)
  if (!response.ok) {
    throw new Error(httpErrorMessage(response.status, errorMessageFromBody(payload)))
  }
  const text =
    typeof payload === 'object' && payload && 'choices' in payload
      ? String(
          (payload as { choices?: { message?: { content?: string } }[] }).choices?.[0]?.message
            ?.content ?? '',
        )
      : ''
  if (!text) {
    throw new Error('The API returned an empty message.')
  }
  const reported =
    payload && typeof payload === 'object' && 'model' in payload ? payload.model : undefined
  return { text, reportedModel: typeof reported === 'string' ? reported : undefined }
}

async function completeGemini(
  settings: ApiSettings,
  messages: ChatTurn[],
): Promise<ChatCompletion> {
  const { model } = settings
  const system = messages
    .filter((m) => m.role === 'system')
    .map((m) => m.content)
    .join('\n\n')
  const user = messages
    .filter((m) => m.role === 'user')
    .map((m) => m.content)
    .join('\n\n')
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(settings.apiKey)}`
  let response: Response
  try {
    response = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: {
          temperature: GENERATION_TEMPERATURE,
          responseMimeType: 'application/json',
        },
      }),
    })
  } catch (error) {
    if (error instanceof Error && /timed out/i.test(error.message)) throw error
    throw new Error('Could not reach the Gemini API. Check the network and model name.')
  }
  const payload = await readJson(response)
  if (!response.ok) {
    throw new Error(httpErrorMessage(response.status, errorMessageFromBody(payload)))
  }
  const record = payload as {
    modelVersion?: string
    promptFeedback?: { blockReason?: string }
    candidates?: { content?: { parts?: { text?: string }[] } }[]
  }
  const text = record.candidates?.[0]?.content?.parts?.map((part) => part.text ?? '').join('') ?? ''
  if (!text) {
    const blocked = record.promptFeedback?.blockReason
    throw new Error(
      blocked
        ? `Gemini blocked the request (${blocked}). Try a course-safe transcript.`
        : 'Gemini returned an empty message.',
    )
  }
  return { text, reportedModel: record.modelVersion }
}

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), REQUEST_MS)
  try {
    return await fetch(url, { ...init, signal: controller.signal })
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new Error(
        'The model request timed out after 45 seconds. Try again, or load a built-in sample.',
      )
    }
    throw error
  } finally {
    clearTimeout(timer)
  }
}

async function readJson(response: Response): Promise<unknown> {
  const raw = await response.text()
  if (!raw.trim()) return {}
  try {
    return JSON.parse(raw) as unknown
  } catch {
    throw new Error('The API returned a non-JSON body. The key or endpoint may be wrong.')
  }
}

function errorMessageFromBody(payload: unknown): string {
  if (typeof payload !== 'object' || payload === null) return ''
  const record = payload as { error?: { message?: string } | string; message?: string }
  let detail = ''
  if (typeof record.error === 'string') detail = record.error
  else if (record.error && typeof record.error.message === 'string') detail = record.error.message
  else if (typeof record.message === 'string') detail = record.message
  if (/bearer|api[_-]?key|sk-|AIza|key=/i.test(detail)) return ''
  return detail.slice(0, 200)
}

function httpErrorMessage(status: number, detail = ''): string {
  const suffix = detail ? ` ${detail}` : ''
  if (status === 401 || status === 403) {
    return `Invalid or unauthorized API key.${suffix}`
  }
  if (status === 429) {
    return `The provider rate-limited this key. Wait and retry, or use a sample transcript.${suffix}`
  }
  if (status >= 500) {
    return `The model provider is unavailable (${status}).${suffix}`
  }
  return detail || `API request failed (${status}).`
}
