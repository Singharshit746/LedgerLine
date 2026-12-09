export const TELEMETRY = {
  sessionReplay: false,
  maskInputs: true,
} as const

export const MASK_FIELD = {
  autoComplete: 'off',
  autoCorrect: 'off',
  autoCapitalize: 'off',
  spellCheck: false,
  'data-ll-mask': 'true',
} as const

export function assertReplayOff(): void {
  if (TELEMETRY.sessionReplay) {
    // fail closed if replay is turned on
    throw new Error('Session replay must stay off unless a written privacy review turns it on.')
  }
}
