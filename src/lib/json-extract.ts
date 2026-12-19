// Model replies wrap JSON in prose or code fences, and a greedy "first brace to
// last brace" match breaks as soon as either side carries an extra bracket, so
// the whole reply is treated as invalid. Scan for a balanced value instead and
// return the first candidate that parses.

type Bracket = "{" | "["

function closingBracket(open: Bracket): string {
  return open === "{" ? "}" : "]"
}

function balancedEnd(text: string, start: number, open: Bracket): number {
  const close = closingBracket(open)
  let depth = 0
  let inString = false
  let escaped = false

  for (let index = start; index < text.length; index++) {
    const char = text[index]
    if (inString) {
      if (escaped) escaped = false
      else if (char === "\\") escaped = true
      else if (char === '"') inString = false
      continue
    }
    if (char === '"') {
      inString = true
    } else if (char === open) {
      depth++
    } else if (char === close) {
      depth--
      if (depth === 0) return index
    }
  }

  return -1
}

function extract<T>(text: string, open: Bracket): T | null {
  for (let start = text.indexOf(open); start !== -1; start = text.indexOf(open, start + 1)) {
    const end = balancedEnd(text, start, open)
    if (end === -1) continue
    try {
      const value = JSON.parse(text.slice(start, end + 1))
      const matches = open === "{" ? isPlainObject(value) : Array.isArray(value)
      if (matches) return value as T
    } catch {
      // Not valid JSON at this position; keep scanning.
    }
  }
  return null
}

function isPlainObject(value: unknown): boolean {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function extractJsonObject<T = Record<string, unknown>>(text: string): T | null {
  return extract<T>(text, "{")
}

export function extractJsonArray<T = unknown>(text: string): T[] | null {
  return extract<T[]>(text, "[")
}
