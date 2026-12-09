export const MIN_AGE = 13

const AGE_STORAGE_KEY = 'ledgerline-age-ok'

export type AgeStatus = 'unknown' | 'ok' | 'blocked'

export const POSTAL_ADDRESS = [
  'Ledgerline',
  'Bennett University',
  'Plot Nos 8-11, TechZone II',
  'Greater Noida, Uttar Pradesh 201310',
  'India',
].join(', ')

export function readAgeStatus(): AgeStatus {
  try {
    if (typeof sessionStorage === 'undefined') return 'unknown'
    const raw = sessionStorage.getItem(AGE_STORAGE_KEY)
    if (raw === 'ok') return 'ok'
    if (raw === 'blocked') return 'blocked'
    return 'unknown'
  } catch {
    return 'unknown'
  }
}

export function writeAgeStatus(status: 'ok' | 'blocked'): void {
  if (typeof sessionStorage === 'undefined') return
  try {
    sessionStorage.setItem(AGE_STORAGE_KEY, status)
  } catch {
    // The caller still applies the age choice for the current view.
  }
}
