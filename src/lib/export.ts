export async function copyText(value: string): Promise<void> {
  await navigator.clipboard.writeText(value)
}

export function downloadText(filename: string, value: string, mime: string): void {
  const blob = new Blob([value], { type: mime })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}
