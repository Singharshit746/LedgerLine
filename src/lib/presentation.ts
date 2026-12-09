export function statusLabel(status: string): string {
  return status.replaceAll('-', ' ').replace(/^\w/, (character) => character.toUpperCase())
}
