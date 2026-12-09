// Augmenting paths maximize one-to-one matches without counting an extraction twice.
export function maximumMatching(candidates: number[][]): Map<number, number> {
  const byGold = new Map<number, number>()
  function assign(output: number, seen: Set<number>): boolean {
    for (const gold of candidates[output]) {
      if (seen.has(gold)) continue
      seen.add(gold)
      const previous = byGold.get(gold)
      if (previous === undefined || assign(previous, seen)) {
        byGold.set(gold, output)
        return true
      }
    }
    return false
  }
  for (let index = 0; index < candidates.length; index++) assign(index, new Set())
  return new Map([...byGold].map(([gold, output]) => [output, gold]))
}
