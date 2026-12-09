export function csvCell(value: unknown): string {
  const text = String(value ?? '')
  // Sheets may skip leading whitespace and control bytes before parsing a formula.
  const visible = Array.from(text).find(
    (character) => character.trim() && character.charCodeAt(0) > 31,
  )
  const unsafe = (visible !== undefined && '=+@-'.includes(visible)) || /^[\t\r\n]/.test(text)
  return '"' + (unsafe ? "'" : '') + text.replaceAll('"', '""') + '"'
}
