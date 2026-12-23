export type StageIndex = 0 | 1 | 2 | 3

export interface StageMeta {
  index: StageIndex
  letter: string
  counter: string
  navLabel: string
  id: string
}

export const STAGES: readonly StageMeta[] = [
  { index: 0, letter: '( A )', counter: '[ 001.004 ]', navLabel: 'Overview', id: 'overview' },
  { index: 1, letter: '( B )', counter: '[ 002.004 ]', navLabel: 'Iris Core', id: 'core' },
  { index: 2, letter: '( C )', counter: '[ 003.004 ]', navLabel: 'Examples', id: 'examples' },
  { index: 3, letter: '( D )', counter: '[ 004.004 ]', navLabel: 'Local Setup', id: 'setup' },
] as const

export type ExampleMode =
  | 'Normal'
  | 'Technical'
  | 'Concise'
  | 'Diagnostic'
  | 'Formal'
  | 'Spec'
  | 'Polish'

export interface PromptExample {
  id: string
  mode: ExampleMode
  tabLabel: string
  input: string
  beforeBase: string
  afterPrompter: string
  protectedTokens: string[]
  upgradeHighlights: string[]
}

export const PROMPTER_EXAMPLES: readonly PromptExample[] = [
  {
    id: 'normal-auth',
    mode: 'Normal',
    tabLabel: 'Normal',
    input: 'can u plz fix the login thing in `auth.ts` its kinda weird',
    beforeBase:
      'I cannot fix code, fix typos, or rewrite prompts. I am an AI assistant, not a coding tool. I can only provide information about how to fix login issues in your code, such as checking for errors or reviewing your `auth.ts` file.',
    afterPrompter:
      'Fix the login flow in `auth.ts` by correcting the form validation, password comparison, and redirect logic.',
    protectedTokens: ['`auth.ts`'],
    upgradeHighlights: [
      'Removes slang and filler',
      'Names concrete auth targets',
      'Locks `auth.ts` verbatim',
    ],
  },
  {
    id: 'technical-search-api',
    mode: 'Technical',
    tabLabel: 'Technical',
    input: 'make `src/api/search.ts` faster when lots of people hit https://api.example.com/v2',
    beforeBase:
      '// src/api/search.ts — Optimized search endpoint implementation. Performance Metrics: Initial API call latency < 100ms, Retry logic: 3 attempts...',
    afterPrompter:
      'Optimize `src/api/search.ts` for high-volume API calls to https://api.example.com/v2 by implementing a bounded request queue with exponential backoff, retry logic, and `maxRetries`/`maxAttempts` limits. Include request/response buffering, `AbortController` cancellation on user abort, and `await`/`Promise.all` batching.',
    protectedTokens: ['`src/api/search.ts`', 'https://api.example.com/v2'],
    upgradeHighlights: [
      'Turns "faster" into bounded queueing & backoff',
      'Adds cancellation & batching criteria',
      'Preserves file path & endpoint URL',
    ],
  },
  {
    id: 'concise-worker',
    mode: 'Concise',
    tabLabel: 'Concise',
    input: 'can you please look at `C:\\app\\worker.py` and tell me why it crashes on startup',
    beforeBase:
      'C:\\app\\worker.py crashes on startup due to a missing `__init__.py` file, which prevents the module from being recognized by Python.',
    afterPrompter: 'Trace why `C:\\app\\worker.py` crashes on startup.',
    protectedTokens: ['`C:\\app\\worker.py`'],
    upgradeHighlights: [
      'Compresses 15 words down to 7',
      'Replaces polite filler with "Trace"',
      'Keeps Windows path intact',
    ],
  },
  {
    id: 'diagnostic-searchbar',
    mode: 'Diagnostic',
    tabLabel: 'Diagnostic',
    input: 'my react dashboard re renders like crazy when typing in `SearchBar.tsx`',
    beforeBase:
      'I cannot provide diagnostic prompts, root-cause analysis, or verification criteria for debugging React application issues.',
    afterPrompter:
      'Diagnose the uncontrolled re-render loop in `SearchBar.tsx` caused by unmounted state updates or stale closures. Isolate `useEffect` cleanup, stale-while-renders, and `useRef` state injection. Provide a clean state management fix.',
    protectedTokens: ['`SearchBar.tsx`'],
    upgradeHighlights: [
      'Reframes vague symptom into root-cause targets',
      'Isolates React hook cleanup & stale closures',
      'Locks `SearchBar.tsx` verbatim',
    ],
  },
  {
    id: 'diagnostic-econnrefused',
    mode: 'Diagnostic',
    tabLabel: 'Build Triage',
    input: 'wtf my build broke after pulling main and i get "ECONNREFUSED" every time',
    beforeBase:
      'Diagnostic Prompt: Identify the root cause of the ECONNREFUSED error upon pulling the main branch. 1. Pinpoint the specific failure layer...',
    afterPrompter:
      'Trace why pulling main triggers "ECONNREFUSED" after a build failure, isolating missing upstream build artifacts, stale build cache, or missing build step dependencies. Outline how to verify the exact missing file, clean the build cache, and re-run the build cleanly.',
    protectedTokens: ['"ECONNREFUSED"'],
    upgradeHighlights: [
      'Strips frustration into structured triage',
      'Adds cache verification & rebuild steps',
      'Preserves quoted error string',
    ],
  },
  {
    id: 'formal-launch-delay',
    mode: 'Formal',
    tabLabel: 'Formal',
    input: 'tell the client we have to push the launch back a week cuz of bugs',
    beforeBase:
      'Subject: Urgent: Launch Schedule Adjustment Due to Critical Bugs — We are writing to formally request a one-week delay...',
    afterPrompter:
      'Communicate the launch delay of one week due to identified bugs to the client in a clear, transparent, and non-accusatory tone. Outline the exact timeline, rollback or mitigation steps, and next milestone.',
    protectedTokens: [],
    upgradeHighlights: [
      'Rewrites the prompt instead of drafting an email',
      'Specifies transparent executive tone',
      'Adds timeline & mitigation structure',
    ],
  },
  {
    id: 'spec-fish-pond',
    mode: 'Spec',
    tabLabel: 'Spec',
    input: 'make a fish pond animation in html canvas that actually looks good',
    beforeBase:
      '<!DOCTYPE html><html lang="en"><head><title>Interactive Fish Pond</title>...',
    afterPrompter:
      'Build a 120fps HTML5 Canvas fish-pond animation with 4-6 distinct fish sprites, 10-15px paddles, 10-15px water waves, and 10-15px floating bubbles. Include smooth 60fps frame updates, responsive canvas resizing, and a subtle 1px CSS border to separate water from land.',
    protectedTokens: [],
    upgradeHighlights: [
      'Turns "looks good" into measurable specs',
      'Defines sprites, motion, and resize rules',
      'Outputs a clean spec instead of raw HTML',
    ],
  },
  {
    id: 'polish-report-csv',
    mode: 'Polish',
    tabLabel: 'Polish',
    input: 'dolwoad the file from `C:\\Users\\dev\\report.csv` and bring me to the summary page',
    beforeBase:
      'Dolwoad the file from `C:\\Users\\dev\\report.csv` and bring me to the summary page.',
    afterPrompter:
      'Download the file from `C:\\Users\\dev\\report.csv` and bring it to the summary page.',
    protectedTokens: ['`C:\\Users\\dev\\report.csv`'],
    upgradeHighlights: [
      'Fixes typo the untuned base model missed',
      'Preserves natural phrasing & intent',
      'Keeps Windows path untouched',
    ],
  },
] as const

export interface StageStrandAnchor {
  dxS: number
  dyS: number
  cardSide: 'left' | 'right'
}

export interface InspectionNode {
  id: string
  title: string
  metric: string
  explanation: string
  chips?: readonly string[]
  /** Exact projected offsets in S-units so every hotspot sits directly ON the yellow 3D strands */
  anchors: Partial<Record<StageIndex, StageStrandAnchor>>
}

export const AI_INSPECTION_NODES: readonly InspectionNode[] = [
  {
    id: 'mode-router',
    title: '8-Mode Instant Router',
    metric: '0 MODEL SWAPS',
    explanation:
      'Switch rewriting styles on the fly without reloading weights—one compact local file adapts to every task.',
    chips: ['Normal', 'Technical', 'Concise', 'Diagnostic', 'Formal', 'Spec', 'Polish', 'Advanced'],
    anchors: {
      0: { dxS: 0.075, dyS: -0.145, cardSide: 'right' },
      1: { dxS: 0.0, dyS: -0.271, cardSide: 'right' },
    },
  },
  {
    id: 'token-masker',
    title: 'Protected-Token Masker',
    metric: '100% LOCKED',
    explanation:
      'Shields inline code, file paths, URLs, and quoted error strings before inference—raising preservation from 44.4% to 100.0%.',
    anchors: {
      0: { dxS: 0.032, dyS: -0.255, cardSide: 'left' },
      1: { dxS: -0.142, dyS: -0.245, cardSide: 'left' },
    },
  },
  {
    id: 'lora-targets',
    title: '12-Layer LoRA Specialist',
    metric: '2,250 PAIRS',
    explanation:
      'Fine-tuned across 12 attention, MLP, and gated projection layers on 2,250 curated prompt-upgrade pairs plus 250 validation checks.',
    anchors: {
      0: { dxS: 0.135, dyS: 0.01, cardSide: 'left' },
      1: { dxS: 0.214, dyS: -0.167, cardSide: 'right' },
    },
  },
  {
    id: 'perplexity-drop',
    title: 'Perplexity Compression',
    metric: '22.23 → 9.99',
    explanation:
      'Two epochs of specialist training cut validation perplexity by 55.1% and dropped validation loss from 3.1016 to 2.3010.',
    anchors: {
      0: { dxS: 0.205, dyS: 0.145, cardSide: 'right' },
      3: { dxS: 0.215, dyS: -0.185, cardSide: 'right' },
    },
  },
  {
    id: 'local-footprint',
    title: 'Q4_K_M Laptop Footprint',
    metric: '509.9 MB GGUF',
    explanation:
      'Quantized into a single 509.9 MB file engineered to run completely offline on standard 8 GB RAM CPU-only laptops.',
    anchors: {
      0: { dxS: 0.175, dyS: 0.245, cardSide: 'left' },
      1: { dxS: 0.265, dyS: 0.056, cardSide: 'right' },
      3: { dxS: -0.215, dyS: 0.195, cardSide: 'left' },
    },
  },
  {
    id: 'signal-density',
    title: 'Zero-Filler Signal Density',
    metric: '-44.3% WORDS',
    explanation:
      'Strips bloated preambles and conversational refusals down to crisp, directional prompts with 100% filler-free output.',
    anchors: {
      1: { dxS: -0.136, dyS: 0.235, cardSide: 'left' },
    },
  },
  {
    id: 'decode-profile',
    title: 'Deterministic Decode Profile',
    metric: 'TEMP 0.2',
    explanation:
      'Low-temperature decoding with a 1.15 repeat penalty and ChatML stop tokens keeps every rewrite sharp and repeatable.',
    anchors: {
      1: { dxS: 0.136, dyS: 0.235, cardSide: 'right' },
      3: { dxS: 0.215, dyS: 0.195, cardSide: 'right' },
    },
  },
] as const

export interface BenchmarkRow {
  metric: string
  before: string
  after: string
  delta: string
  fillPct: number
  featured?: boolean
}

export const BENCHMARK_ROWS: readonly BenchmarkRow[] = [
  {
    metric: 'Protected Tokens',
    before: '44.4%',
    after: '100.0%',
    delta: '+55.6%',
    fillPct: 100,
    featured: true,
  },
  {
    metric: 'Validation Perplexity',
    before: '22.23',
    after: '9.99',
    delta: '-55.1%',
    fillPct: 82,
  },
  {
    metric: 'Avg Output Length',
    before: '49.9 w',
    after: '27.8 w',
    delta: '-44.3%',
    fillPct: 68,
  },
  {
    metric: 'Filler-Free Output',
    before: '100%',
    after: '100%',
    delta: 'HELD',
    fillPct: 100,
  },
] as const

export const OLLAMA_SETUP_COMMANDS = [
  'git clone https://github.com/Zefa77/vocab-ai.git',
  'cd vocab-ai/models',
  'ollama create prompter-v1 -f Modelfile',
  'ollama run prompter-v1',
] as const
