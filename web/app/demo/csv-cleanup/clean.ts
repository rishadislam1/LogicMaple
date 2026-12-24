// Mirrors the rules of the LogicMaple CSV Cleanup tool (LogicMapleAPI, tools/CsvCleanup) for fixed synthetic rows.
export const columns = ['name', 'email', 'city', 'note'] as const
export type Column = typeof columns[number]

export const rows: readonly (readonly string[])[] = [
  ['  Ada   Example ', 'ada@example.test', 'Dhaka', 'Likes quoted, commas'],
  ['Bo Sample', 'bo@example.test', 'München', '=HYPERLINK("x")'],
  ['Ada Example', 'ADA@example.test', 'Dhaka', 'second copy'],
  ['Chi Demo', 'chi@example.test', 'ঢাকা', '-42'],
]

const normalize = (value: string) => value.replace(/\r\n?/g, '\n').replace(/[^\S\n]+/g, ' ').trim()

const neutralize = (value: string) =>
  !/^[+-]?\d+([.,]\d+)?$/.test(value) && /^[=+\-@\t\r\n＝＋－＠]/.test(value) ? `'${value}` : value

const quote = (value: string, alone: boolean) =>
  /[,"\r\n]/.test(value) || alone && !value ? `"${value.replaceAll('"', '""')}"` : value

export function clean(kept: readonly Column[], key: Column | 'all', ignoreCase: boolean) {
  const picks = kept.map(column => columns.indexOf(column))
  const keys = key === 'all' || !kept.includes(key) ? kept.map((_, index) => index) : [kept.indexOf(key)]
  const seen = new Map<string, number>()
  const duplicates: { line: number; of: number; key: string[] }[] = []
  const output: string[][] = []
  let neutralized = 0
  rows.forEach((row, index) => {
    const line = index + 2
    const values = picks.map(pick => normalize(row[pick]))
    const parts = keys.map(i => values[i])
    if (parts.some(Boolean)) {
      const identity = JSON.stringify(parts.map(part => {
        const composed = part.normalize('NFC')
        return ignoreCase ? composed.toUpperCase() : composed
      }))
      const first = seen.get(identity)
      if (first !== undefined) {
        duplicates.push({ line, of: first, key: parts })
        return
      }
      seen.set(identity, line)
    }
    output.push(values.map(value => {
      const safe = neutralize(value)
      if (safe !== value) neutralized++
      return safe
    }))
  })
  const csv = [[...kept], ...output].map(row => row.map(value => quote(value, row.length === 1)).join(',')).join('\n')
  return { output, duplicates, neutralized, csv }
}
