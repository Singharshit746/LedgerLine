export interface TranscriptSegment {
  id: string
  speaker: string
  line: number
  start: number
  end: number
  text: string
}

export interface EvidenceRef {
  segment: string
  quote: string
}

export interface EvidenceSpan extends EvidenceRef {
  speaker: string
  line: number
  start: number
  end: number
}

const speakerLine = /^([^\p{N}\s:][\p{L}\p{M}\p{N} .’'-]{0,63})(?:\s*\([^)\n]*\))?:[ \t]*(?=\S)/u
const nameKey = (name: string) => name.trim().toLocaleLowerCase('en')

export function segmentTranscript(transcript: string, participants = ''): TranscriptSegment[] {
  const lines = [...transcript.matchAll(/[^\r\n]+/g)]
  const labels = lines.flatMap(([line]) => speakerLine.exec(line)?.[1]?.trim() ?? [])
  const roster = participants
    .split(/[,\n;]/)
    .map((name) => name.replace(/\s*\([^)]*\)\s*$/, '').trim())
  const names = [
    ...new Map(
      [...labels, ...roster]
        .filter((name) => name.includes(' '))
        .map((name) => [nameKey(name), name]),
    ).values(),
  ]
  const segments: TranscriptSegment[] = []
  let lineNumber = 1
  let previousEnd = 0
  for (const match of lines) {
    const [line] = match
    const start = match.index
    const gap = transcript.slice(previousEnd, start)
    lineNumber += (gap.match(/\r\n|\r|\n/g) ?? []).length
    previousEnd = start + line.length
    if (!line.trim()) continue
    const label = speakerLine.exec(line)
    const previous = segments.at(-1)
    if (!label && previous && /^(?:\r\n|\r|\n)[ \t]*$/.test(gap)) {
      previous.end = previousEnd
      previous.text = transcript.slice(previous.start, previous.end)
      continue
    }
    const literal = label?.[1]?.trim() ?? ''
    const aliases =
      !literal.includes(' ') && literal
        ? names.filter((name) => nameKey(name).split(' ')[0] === nameKey(literal))
        : []
    segments.push({
      id: 's' + start.toString(36),
      start,
      end: previousEnd,
      line: lineNumber,
      speaker: aliases.length === 1 ? aliases[0] : literal,
      text: line,
    })
  }
  return segments
}

function matchQuote(segment: TranscriptSegment, quote: string): EvidenceSpan | undefined {
  const target = quote.trim().replace(/\s+/g, ' ')
  if (!target) return
  let normalized = ''
  const offsets: number[] = []
  for (const match of segment.text.matchAll(/\s+|\S/g)) {
    offsets.push(match.index)
    normalized += /^\s/.test(match[0]) ? ' ' : match[0]
  }
  const index = normalized.indexOf(target)
  if (index < 0 || normalized.indexOf(target, index + 1) >= 0) return
  const start = offsets[index]
  const end = offsets[index + target.length - 1] + 1
  return {
    segment: segment.id,
    quote: segment.text.slice(start, end),
    speaker: segment.speaker,
    line: segment.line + (segment.text.slice(0, start).match(/\r\n|\r|\n/g) ?? []).length,
    start: segment.start + start,
    end: segment.start + end,
  }
}

export function locateEvidence(
  segments: TranscriptSegment[],
  ref: EvidenceRef,
): EvidenceSpan | undefined {
  if (ref.segment) {
    const segment = segments.find(({ id }) => id === ref.segment)
    return segment ? matchQuote(segment, ref.quote) : undefined
  }
  const hits = segments.flatMap((segment) => matchQuote(segment, ref.quote) ?? [])
  return hits.length === 1 ? hits[0] : undefined
}
