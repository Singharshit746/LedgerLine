export type FixtureVersion = 'v1' | 'v2'
export type PromptVersion = 'v0' | FixtureVersion | 'v3'
export type ExecutionMode = 'demo' | 'live' | 'experiment'
export type ProviderId = 'openai' | 'gemini' | 'custom'
export type ResultSource = 'demo' | 'live'
export type DecisionStatus = 'confirmed' | 'tentative'
export type DeadlineResolution = 'explicit' | 'relative' | 'unstated' | 'inferred'
export type AssignmentStatus = 'confirmed' | 'unassigned' | 'inferred'
export type AuditAction = 'kept' | 'corrected' | 'removed' | 'flagged'
export type OutputTab = 'actions' | 'decisions' | 'audit' | 'json'

export interface SampleMeeting {
  id: string
  title: string
  summary: string
  meetingDate: string
  participants: string
  transcript: string
}

export interface Decision {
  statement: string
  status: DecisionStatus
  quote: string
}

export interface ActionItem {
  task: string
  owner: string
  deadline: string
  deadline_resolution: DeadlineResolution
  quote: string
  assignment_status: AssignmentStatus
}

export interface AmbiguousItem {
  description: string
  quote: string
  reason: string
}

export interface AuditFinding {
  target: string
  issue: string
  action: AuditAction
}

export interface GroundingChange {
  field: 'deadline' | 'owner' | 'decision' | 'assignment'
  target: string
  before: string
  after: string
  reason: string
}

export interface GroundingAudit {
  applied: boolean
  findings: AuditFinding[]
  notes: string[]
}

export interface PipelineResult {
  decisions: Decision[]
  action_items: ActionItem[]
  ambiguous_items: AmbiguousItem[]
  grounding_audit: GroundingAudit
}

export type TraceStepStatus = 'pending' | 'running' | 'done' | 'skipped' | 'error'

export interface TraceStep {
  id: 'understand' | 'extract' | 'ground' | 'reconcile' | 'validate'
  label: string
  status: TraceStepStatus
  latencyMs?: number
  rawSchemaValid?: boolean
  schemaValid?: boolean
  model?: string
  usage?: TokenUsage
}

export interface PipelineTrace {
  steps: TraceStep[]
  totalMs: number
  model?: string
  source: ResultSource
  schemaValid: boolean
}

export interface TokenUsage {
  input?: number
  output?: number
  total?: number
}

export interface ActionEdit {
  task: string
  owner: string
  deadline: string
  approved: boolean
}

export interface RunMeta {
  version: PromptVersion
  source: ResultSource
  model?: string
  meetingDate: string
  sampleId?: string
  presetId?: string
  schemaValid: boolean
  trace: PipelineTrace
  changes: GroundingChange[]
  mode?: ExecutionMode
  partial?: boolean
  extractionCount?: number
  duplicatesMerged?: number
}

export interface RunRecord {
  result: PipelineResult
  meta: RunMeta
  claims?: import('./lib/claims.ts').LedgerClaim[]
}

export interface ApiSettings {
  provider: ProviderId
  apiKey: string
  model: string
  baseUrl: string
}

export interface GoldSet {
  sampleId: string
  decisions: string[]
  actionItems: { task: string; owner: string; deadline: string }[]
  disallowed: string[]
}

export interface EvalCell {
  caseId: string
  sampleId: string
  version: PromptVersion
  decisionPrecision: number
  actionRecall: number
  ownerAccuracy: number
  deadlineGrounding: number
  schemaValid: boolean
  hallucinationRate: number
  failure: string
  fix: string
}
