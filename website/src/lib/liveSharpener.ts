import type { ExampleMode } from '@/data/prompterData'

export interface LiveRewriteResult {
  upgraded: string
  protectedTokens: string[]
  highlights: string[]
}

const PROTECTED_REGEX = /(`[^`]+`|https?:\/\/[^\s]+|[A-Za-z]:\\[^\s]+|"[^"]+")/g

const FILLER_REGEX =
  /\b(can u plz|can you please|could you maybe|hey sorry to bother you but|hey|yo|plz|please|kinda|sorta|basically|actually|literally|just|super|really|wtf|cuz)\b/gi

const WEAK_REPLACEMENTS: readonly [RegExp, string][] = [
  [/\bfix the (\w+) thing\b/gi, 'resolve the $1 flow'],
  [/\bmake (.+?) look (way )?(nicer|better)\b/gi, 'refine $1 with cleaner typography, spacing, and visual hierarchy'],
  [/\bmake (.+?) faster\b/gi, 'optimize $1 for lower latency and bounded throughput'],
  [/\bfeels? (janky|weird|broken|laggy)\b/gi, 'exhibits unstable state transitions or frame drops'],
  [/\bre renders like crazy\b/gi, 'triggers an uncontrolled re-render loop'],
  [/\bdoesnt work\b/gi, 'fails under expected inputs'],
  [/\btell me why\b/gi, 'trace the root cause of why'],
  [/\bhelp me\b/gi, ''],
]

export function extractProtectedTokens(text: string): string[] {
  const matches = text.match(PROTECTED_REGEX)
  if (!matches) return []
  return Array.from(new Set(matches))
}

export function simulateLiveSharpener(rawInput: string, mode: ExampleMode): LiveRewriteResult {
  const trimmed = rawInput.trim()
  if (!trimmed) {
    return {
      upgraded: 'Type a messy prompt on the left to watch Prompter v1 lock code tokens and sharpen wording in real time.',
      protectedTokens: [],
      highlights: ['Awaiting draft input'],
    }
  }

  const protectedTokens = extractProtectedTokens(trimmed)
  const placeholders: string[] = []
  let working = trimmed.replace(PROTECTED_REGEX, (match) => {
    const idx = placeholders.length
    placeholders.push(match)
    return `__KEEP_${idx}__`
  })

  const hadFiller = FILLER_REGEX.test(working)
  working = working.replace(FILLER_REGEX, '')

  for (const [pattern, replacement] of WEAK_REPLACEMENTS) {
    working = working.replace(pattern, replacement)
  }

  working = working.replace(/\s+/g, ' ').replace(/^[\s,.-]+/, '').trim()
  if (working.length > 0) {
    working = working[0].toUpperCase() + working.slice(1)
  }
  if (working && !/[.!?]$/.test(working)) {
    working += '.'
  }

  let upgraded = working
  if (mode === 'Technical') {
    upgraded = `${working.replace(/\.$/, '')} Specify concrete edge cases, error handling, and verifiable latency/state constraints.`
  } else if (mode === 'Concise') {
    upgraded = working.replace(/\b(in order to|so that it|that will)\b/gi, 'to')
  } else if (mode === 'Diagnostic') {
    upgraded = `Isolate the root cause: ${working.replace(/\.$/, '')} Identify failing state transitions, verification steps, and a minimal fix.`
  } else if (mode === 'Formal') {
    upgraded = `Communicate clearly and concisely: ${working.replace(/\.$/, '')} Include exact scope, risks, and next steps.`
  } else if (mode === 'Spec') {
    upgraded = `Define an implementation spec to ${working[0].toLowerCase() + working.slice(1).replace(/\.$/, '')}, covering layout bounds, states, and acceptance checks.`
  } else if (mode === 'Polish') {
    upgraded = working
  }

  // Restore protected tokens verbatim
  upgraded = upgraded.replace(/__KEEP_(\d+)__/g, (_, n) => placeholders[Number(n)] ?? '')

  const highlights: string[] = []
  if (hadFiller) highlights.push('Stripped filler & hedging')
  if (protectedTokens.length > 0) {
    highlights.push(`Locked ${protectedTokens.length} token${protectedTokens.length > 1 ? 's' : ''} verbatim`)
  }
  highlights.push(`Tuned for ${mode} mode`)

  return { upgraded, protectedTokens, highlights }
}
