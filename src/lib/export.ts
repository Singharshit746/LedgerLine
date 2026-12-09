import type { ActionEdit, RunRecord } from '../types.ts'

function appliedItems(record: RunRecord, edits?: ActionEdit[]) {
  return record.result.action_items.map((item, index) => {
    const edit = edits?.[index]
    return {
      ...item,
      task: edit?.task ?? item.task,
      owner: edit?.owner ?? item.owner,
      deadline: edit?.deadline ?? item.deadline,
      approved: Boolean(edit?.approved),
      edited: Boolean(
        edit &&
        (edit.task !== item.task || edit.owner !== item.owner || edit.deadline !== item.deadline),
      ),
    }
  })
}

export function resultToMarkdown(record: RunRecord, edits?: ActionEdit[]): string {
  const { result, meta } = record
  const items = appliedItems(record, edits)
  const signed = items.filter((item) => item.approved).length
  const lines: string[] = [
    `# Ledgerline extraction`,
    ``,
    `- Prompt: ${meta.version === 'v1' ? 'v1 Baseline' : 'v2 Chained + grounding'}`,
    `- Source: ${meta.source === 'demo' ? 'Sample Dataset Output (Pre-computed)' : 'Live API'}`,
    `- Meeting date: ${meta.meetingDate || 'not provided'}`,
    meta.model ? `- Model: ${meta.model}` : '',
    `- Schema: ${meta.schemaValid ? 'valid' : 'invalid'}`,
    `- Human sign-off: ${signed} of ${items.length} action items`,
    ``,
    `## Confirmed decisions`,
    ``,
  ]

  const decisions = result.decisions.filter((item) => item.status === 'confirmed')
  if (decisions.length === 0) {
    lines.push('_None extracted._', '')
  } else {
    for (const item of decisions) {
      lines.push(`- ${item.statement}`)
      if (item.quote) lines.push(`  - Quote: “${item.quote}”`)
    }
    lines.push('')
  }

  lines.push('## Action items', '')
  if (items.length === 0) {
    lines.push('_None extracted._', '')
  } else {
    lines.push('| Task | Owner | Deadline | Sign-off | Quote |', '| --- | --- | --- | --- | --- |')
    for (const item of items) {
      lines.push(
        `| ${escapeCell(item.task)} | ${escapeCell(item.owner)} | ${escapeCell(item.deadline)} | ${item.approved ? 'Signed off' : 'Needs review'} | ${escapeCell(item.quote)} |`,
      )
    }
    lines.push('')
  }

  lines.push('## Ambiguous or unassigned', '')
  if (result.ambiguous_items.length === 0) {
    lines.push('_None flagged._', '')
  } else {
    for (const item of result.ambiguous_items) {
      lines.push(`- ${item.description}`)
      lines.push(`  - Why: ${item.reason}`)
      if (item.quote) lines.push(`  - Quote: “${item.quote}”`)
    }
    lines.push('')
  }

  if (result.grounding_audit.applied) {
    lines.push('## Grounding audit', '')
    for (const finding of result.grounding_audit.findings) {
      lines.push(`- [${finding.action}] ${finding.target}: ${finding.issue}`)
    }
    lines.push('')
  }

  if (meta.changes.length > 0) {
    lines.push('## Grounding revisions', '')
    for (const change of meta.changes) {
      lines.push(`- ${change.target}: ${change.before} → ${change.after} (${change.reason})`)
    }
    lines.push('')
  }

  return `${lines.join('\n')}\n`
}

export function resultToJson(record: RunRecord, edits?: ActionEdit[]): string {
  const items = appliedItems(record, edits)
  return `${JSON.stringify(
    {
      meta: {
        ...record.meta,
        signoff: {
          approved: items.filter((item) => item.approved).length,
          total: items.length,
        },
      },
      decisions: record.result.decisions,
      action_items: items,
      ambiguous_items: record.result.ambiguous_items,
      grounding_audit: record.result.grounding_audit,
      grounding_changes: record.meta.changes,
    },
    null,
    2,
  )}\n`
}

function escapeCell(value: string): string {
  return value.replaceAll('|', '\\|').replaceAll('\n', ' ')
}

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
