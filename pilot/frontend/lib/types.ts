export type AsrMode = 'realtime' | 'batch' | 'streaming' | 'upload' | string;
export type AsrProviderRuntimeState =
  | 'not_loaded'
  | 'loading'
  | 'downloading'
  | 'ready'
  | 'error'
  | 'unavailable'
  | 'unknown'
  | string;

export interface AsrProviderCapability {
  id: string;
  name?: string;
  label?: string;
  available?: boolean;
  configured?: boolean;
  requires_credentials?: boolean;
  modes?: AsrMode[];
  languages?: string[];
  reason?: string;
  note?: string;
  simulated?: boolean;
  description?: string;
  // Optional runtime/model status (especially local faster-whisper)
  status?: AsrProviderRuntimeState;
  state?: AsrProviderRuntimeState;
  runtime?: {
    status?: AsrProviderRuntimeState;
    state?: AsrProviderRuntimeState;
    model?: string;
    device?: string;
    resolved_device?: string;
    compute_type?: string;
    progress?: number | string | null;
    download_progress?: number | string | null;
    message?: string;
    error?: string;
  } | null;
  model?: string;
  device?: string;
  resolved_device?: string;
  compute_type?: string;
  progress?: number | string | null;
  download_progress?: number | string | null;
  message?: string;
  error?: string;
}

export interface AsrCapabilitiesResponse {
  providers: AsrProviderCapability[];
  default_provider?: string | null;
  browser_web_speech_supported?: boolean;
  // Some backends may include runtime statuses separately
  statuses?: Record<string, AsrProviderRuntimeStatus | undefined>;
}

export interface AsrProviderRuntimeStatus {
  provider?: string;
  id?: string;
  status?: AsrProviderRuntimeState;
  state?: AsrProviderRuntimeState;
  available?: boolean;
  configured?: boolean;
  model?: string;
  device?: string;
  resolved_device?: string;
  compute_type?: string;
  progress?: number | string | null;
  download_progress?: number | string | null;
  message?: string;
  error?: string;
  reason?: string;
  note?: string;
  runtime?: Record<string, unknown> | null;
}

export interface TranscribeResponse {
  transcript: string;
  provider: string;
  simulated?: boolean;
  duration_ms?: number;
  confidence?: number;
  language?: string;
  segments?: Array<{ text: string; start?: number; end?: number; confidence?: number }>;
  raw?: unknown;
}

export interface ExtractionEvidence {
  value: unknown;
  raw_text: string;
  source_span: [number, number] | number[] | null;
  supporting_phrase?: string;
  label_context?: string;
  negated?: boolean;
}

export interface Extraction {
  field_id: string;
  value: unknown;
  raw_text: string;
  source_span: [number, number] | number[] | null;
  confidence?: number;
  confidence_kind?: string;
  needs_confirmation?: boolean;
  supporting_phrase?: string;
  evidence?: ExtractionEvidence[];
}

export interface ClarificationQuestion {
  field_id: string;
  question_te: string;
  question_en: string;
  type: string;
  options?: string[];
}

export interface ExtractResponse {
  extractions: Extraction[];
  gaps: string[];
  ambiguities: string[];
  transcript?: string;
}

export interface ClarifyResponse {
  questions: ClarificationQuestion[];
}

export interface Validation {
  valid: boolean;
  errors: string[];
  warnings?: string[];
}

export interface WorkerRef {
  worker_code: string;
  centre_code: string;
  name?: string;
}

export interface Confirmation {
  confirmed_by: string;
  confirmed_at: string;
  explicit_confirmation?: boolean;
}

export interface PilotReport {
  schema_version?: string;
  worker: WorkerRef;
  report_date: string;
  fields: Record<string, unknown>;
  transcript_ref?: string | null;
  original_transcript?: string;
  edited_transcript?: string;
  extractions?: Extraction[];
  clarification_answers?: Record<string, unknown>;
  confirmation: Confirmation;
  status: string;
  sample?: boolean;
  label?: string;
}

export interface ConfirmResponse {
  report: PilotReport;
  validation: Validation;
  draft_id?: string;
  saved?: boolean;
}

export interface DraftSummary {
  id?: string;
  draft_id?: string;
  updated_at?: string;
  created_at?: string;
  report_date?: string | null;
  status?: string;
  status_label?: string;
  date_key?: string | null;
  period_label?: string;
  worker_code?: string | null;
  centre_code?: string | null;
  title?: string;
  not_official?: boolean;
  not_submitted?: boolean;
  summary?: {
    has_report?: boolean;
    has_transcript?: boolean;
    confirmed?: boolean;
    draft_kind?: string;
  };
}

export interface HistoryCounts {
  total: number;
  completed_samples: number;
  drafts: number;
  pending: number;
  corrected: number;
}

export interface HistoryGroup {
  date?: string;
  period?: string;
  total: number;
  completed: number;
  drafts: number;
  corrected: number;
  items?: DraftSummary[];
}

export interface DraftHistoryResponse {
  records: DraftSummary[];
  counts: HistoryCounts;
  daily: HistoryGroup[];
  weekly: HistoryGroup[];
  monthly: HistoryGroup[];
  note?: string;
}

export interface LocalWorkerProfile {
  worker_code: string;
  centre_code: string;
}

export interface DraftPayload {
  id?: string;
  draft_id?: string;
  transcript?: string;
  original_transcript?: string;
  report?: PilotReport | null;
  extractions?: Extraction[];
  answers?: Record<string, unknown>;
  corrections?: Record<string, unknown>;
  meta?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
  validation?: Validation | null;
  status?: string;
  created_at?: string;
  updated_at?: string;
  data?: Record<string, unknown>;
}

export interface FeedbackPayload {
  name?: string;
  role?: string;
  phone?: string;
  ease_of_use?: number | string;
  voice_accuracy?: number | string;
  extraction_accuracy?: number | string;
  trust?: number | string;
  comments?: string;
  suggestions?: string;
  scenario_id?: string;
  consent?: boolean;
}

export interface EvaluationSummary {
  available?: boolean;
  message?: string;
  simulated?: boolean;
  synthetic?: boolean;
  real_speech?: boolean;
  updated_at?: string;
  metrics?: Record<string, unknown>;
  runs?: Array<Record<string, unknown>>;
  notes?: string[];
  source?: string;
}

export interface TestScenario {
  id: string;
  title?: string;
  category?: string;
  transcript?: string;
  transcript_te?: string;
  description?: string;
  synthetic?: boolean;
  expected?: Record<string, unknown>;
  notes?: string;
}
