import type { AsrCapabilitiesResponse, AsrProviderCapability, AsrProviderRuntimeState, AsrProviderRuntimeStatus } from './types';

export type AsrUiProviderId = 'browser' | 'faster_whisper' | 'cloud_http' | 'manual' | string;

export interface AsrUiProvider {
  id: AsrUiProviderId;
  label: string;
  description: string;
  available: boolean;
  configured: boolean;
  requiresCredentials: boolean;
  modes: string[];
  reason?: string;
  note?: string;
  runtime: AsrProviderRuntimeStatus | null;
  raw?: AsrProviderCapability;
  kind: 'browser' | 'server' | 'manual' | 'other';
}

export const BROWSER_PROVIDER_ID = 'browser';
export const MANUAL_PROVIDER_ID = 'manual';

export function normalizeProviderId(id?: string | null): string {
  const raw = (id || '').trim().toLowerCase();
  if (!raw) return '';
  if (raw === 'browser_web_speech' || raw === 'web_speech' || raw === 'browser') return BROWSER_PROVIDER_ID;
  if (raw === 'manual' || raw === 'typed' || raw === 'text') return MANUAL_PROVIDER_ID;
  if (raw === 'faster-whisper' || raw === 'fasterwhisper' || raw === 'local_whisper' || raw === 'whisper_local') return 'faster_whisper';
  if (raw === 'cloud' || raw === 'cloud-http' || raw === 'cloud_asr') return 'cloud_http';
  return raw;
}

export function isBrowserProvider(id?: string | null): boolean {
  return normalizeProviderId(id) === BROWSER_PROVIDER_ID;
}

export function isManualProvider(id?: string | null): boolean {
  return normalizeProviderId(id) === MANUAL_PROVIDER_ID;
}

export function isServerProvider(id?: string | null): boolean {
  const n = normalizeProviderId(id);
  return !!n && !isBrowserProvider(n) && !isManualProvider(n);
}

export function providerLabel(id: string, raw?: AsrProviderCapability): string {
  const n = normalizeProviderId(id);
  if (raw?.label) return raw.label;
  if (raw?.name) return raw.name;
  switch (n) {
    case BROWSER_PROVIDER_ID: return 'Browser Web Speech (live)';
    case 'faster_whisper': return 'Local Whisper (server-side)';
    case 'cloud_http': return 'Cloud ASR (HTTP)';
    case MANUAL_PROVIDER_ID: return 'Manual typing';
    default: return raw?.name || raw?.label || id;
  }
}

export function providerDescription(id: string, raw?: AsrProviderCapability): string {
  const n = normalizeProviderId(id);
  const explicit = raw?.description || raw?.note || raw?.reason;
  if (explicit) return explicit;
  switch (n) {
    case BROWSER_PROVIDER_ID: return 'Uses your browser speech recognition while you speak. Works best in supported browsers; transcript can be edited before submission.';
    case 'faster_whisper': return 'Transcribes your recorded audio on the local/server machine using faster-whisper. May take time to load/download model.';
    case 'cloud_http': return 'Sends recorded audio to a configured cloud ASR endpoint for transcription. Use only when configured and approved.';
    case MANUAL_PROVIDER_ID: return 'No automatic transcription. You can type or paste the transcript on the review screen.';
    default: return 'Speech provider reported by backend capabilities.';
  }
}

export function runtimeState(status?: AsrProviderRuntimeStatus | AsrProviderCapability | null): AsrProviderRuntimeState | undefined {
  if (!status) return undefined;
  const anyStatus = status as any;
  return anyStatus.state || anyStatus.status || anyStatus.runtime?.state || anyStatus.runtime?.status || undefined;
}

export function mergeRuntimeStatus(
  cap: AsrProviderCapability | undefined,
  status: AsrProviderRuntimeStatus | null | undefined,
): AsrProviderRuntimeStatus | null {
  if (!cap && !status) return null;
  const runtime = (cap?.runtime && typeof cap.runtime === 'object') ? cap.runtime : null;
  const merged: AsrProviderRuntimeStatus = {
    provider: status?.provider || cap?.id,
    id: status?.id || cap?.id,
    status: status?.status || status?.state || cap?.status || cap?.state || runtime?.status || runtime?.state,
    state: status?.state || status?.status || cap?.state || cap?.status || runtime?.state || runtime?.status,
    available: status?.available ?? cap?.available,
    configured: status?.configured ?? cap?.configured,
    model: status?.model || cap?.model || runtime?.model,
    device: status?.device || cap?.device || runtime?.device,
    resolved_device: status?.resolved_device || cap?.resolved_device || runtime?.resolved_device,
    compute_type: status?.compute_type || cap?.compute_type || runtime?.compute_type,
    progress: status?.progress ?? status?.download_progress ?? cap?.progress ?? cap?.download_progress ?? runtime?.progress ?? runtime?.download_progress,
    download_progress: status?.download_progress ?? status?.progress ?? cap?.download_progress ?? cap?.progress ?? runtime?.download_progress ?? runtime?.progress,
    message: status?.message || cap?.message || runtime?.message,
    error: status?.error || cap?.error || runtime?.error,
    reason: status?.reason || cap?.reason,
    note: status?.note || cap?.note,
    runtime: (status?.runtime as any) || runtime || null,
  };
  const hasSignal = !!(merged.status || merged.state || merged.model || merged.device || merged.resolved_device || merged.compute_type || merged.progress != null || merged.download_progress != null || merged.message || merged.error);
  return hasSignal ? merged : null;
}

export function buildAsrUiProviders(
  caps: AsrCapabilitiesResponse | null | undefined,
  browserSpeechSupported: boolean,
  runtimeStatuses: Record<string, AsrProviderRuntimeStatus | null | undefined> = {},
): AsrUiProvider[] {
  const rawProviders = caps?.providers || [];
  const byId = new Map<string, AsrProviderCapability>();
  for (const p of rawProviders) {
    const n = normalizeProviderId(p.id);
    if (!n) continue;
    // Keep first seen raw but do not lose info; prefer explicit id match
    if (!byId.has(n)) byId.set(n, p);
  }

  const browserRaw = byId.get(BROWSER_PROVIDER_ID);
  const browserAvailable = browserSpeechSupported || browserRaw?.available === true;
  const browserConfigured = browserRaw?.configured !== false;
  const browser: AsrUiProvider = {
    id: BROWSER_PROVIDER_ID,
    label: providerLabel(BROWSER_PROVIDER_ID, browserRaw),
    description: providerDescription(BROWSER_PROVIDER_ID, browserRaw),
    available: browserAvailable,
    configured: browserConfigured,
    requiresCredentials: !!browserRaw?.requires_credentials,
    modes: browserRaw?.modes || ['realtime'],
    reason: browserRaw?.reason,
    note: browserRaw?.note,
    runtime: mergeRuntimeStatus(browserRaw, runtimeStatuses[BROWSER_PROVIDER_ID]),
    raw: browserRaw,
    kind: 'browser',
  };

  const manualRaw = byId.get(MANUAL_PROVIDER_ID);
  const manual: AsrUiProvider = {
    id: MANUAL_PROVIDER_ID,
    label: providerLabel(MANUAL_PROVIDER_ID, manualRaw),
    description: providerDescription(MANUAL_PROVIDER_ID, manualRaw),
    available: manualRaw?.available !== false,
    configured: manualRaw?.configured !== false,
    requiresCredentials: !!manualRaw?.requires_credentials,
    modes: manualRaw?.modes || ['manual'],
    reason: manualRaw?.reason,
    note: manualRaw?.note,
    runtime: mergeRuntimeStatus(manualRaw, runtimeStatuses[MANUAL_PROVIDER_ID]),
    raw: manualRaw,
    kind: 'manual',
  };

  const result: AsrUiProvider[] = [browser];

  // Add known server providers in useful order, then any other server providers.
  const preferredServerOrder = ['faster_whisper', 'cloud_http'];
  const seen = new Set<string>([BROWSER_PROVIDER_ID, MANUAL_PROVIDER_ID]);
  for (const id of preferredServerOrder) {
    const raw = byId.get(id);
    if (raw || id === 'faster_whisper' || id === 'cloud_http') {
      const p = toUiProvider(id, raw, runtimeStatuses[id]);
      result.push(p);
      seen.add(id);
    }
  }
  for (const [id, raw] of byId.entries()) {
    if (seen.has(id)) continue;
    result.push(toUiProvider(id, raw, runtimeStatuses[id]));
    seen.add(id);
  }
  result.push(manual);
  return result;
}

function toUiProvider(id: string, raw: AsrProviderCapability | undefined, status: AsrProviderRuntimeStatus | null | undefined): AsrUiProvider {
  const n = normalizeProviderId(id);
  const runtime = mergeRuntimeStatus(raw, status);
  const state = runtimeState(runtime);
  const availableByState = state ? !['error', 'unavailable'].includes(String(state)) : undefined;
  const knownFromBackend = !!raw;
  return {
    id: n,
    label: providerLabel(n, raw),
    description: providerDescription(n, raw),
    available: knownFromBackend ? (raw?.available ?? availableByState ?? false) !== false && (availableByState ?? true) : false,
    configured: knownFromBackend ? raw?.configured !== false : false,
    requiresCredentials: !!raw?.requires_credentials,
    modes: raw?.modes || (n === 'faster_whisper' ? ['upload'] : n === 'cloud_http' ? ['upload'] : []),
    reason: raw?.reason || runtime?.reason || (!knownFromBackend ? 'Not reported by backend capabilities.' : undefined),
    note: raw?.note || runtime?.note,
    runtime,
    raw,
    kind: isManualProvider(n) ? 'manual' : isBrowserProvider(n) ? 'browser' : 'server',
  };
}

export function pickDefaultAsrProvider(providers: AsrUiProvider[], caps?: AsrCapabilitiesResponse | null): string {
  // Voice-first workflow: prefer local faster-whisper as primary transcription path when available/configured.
  const fasterWhisper = providers.find((p) => normalizeProviderId(p.id) === 'faster_whisper');
  if (fasterWhisper?.available && fasterWhisper.configured) return fasterWhisper.id;

  const browser = providers.find((p) => p.id === BROWSER_PROVIDER_ID);
  if (browser?.available && browser.configured) return BROWSER_PROVIDER_ID;

  const capDefault = normalizeProviderId(caps?.default_provider);
  if (capDefault) {
    const match = providers.find((p) => normalizeProviderId(p.id) === capDefault);
    if (match && match.available && match.configured && !isManualProvider(match.id)) return match.id;
  }

  const server = providers.find((p) => isServerProvider(p.id) && p.available && p.configured);
  if (server) return server.id;
  if (browser) return BROWSER_PROVIDER_ID;
  return MANUAL_PROVIDER_ID;
}

export function providerReadyForTranscription(provider: AsrUiProvider): boolean {
  if (!provider.available || !provider.configured) return false;
  if (isBrowserProvider(provider.id) || isManualProvider(provider.id)) return true;
  const state = runtimeState(provider.runtime);
  if (!state) return true; // unknown runtime state but capability says available/configured
  return !['loading', 'downloading', 'not_loaded', 'error', 'unavailable'].includes(String(state));
}

export function providerStatusText(provider: AsrUiProvider): string {
  const runtime = provider.runtime;
  const state = runtimeState(runtime);
  const bits: string[] = [];
  if (state) bits.push(`State: ${String(state)}`);
  if (runtime?.model) bits.push(`Model: ${runtime.model}`);
  const device = runtime?.resolved_device || runtime?.device;
  if (device) bits.push(`Device: ${device}`);
  if (runtime?.compute_type) bits.push(`Compute: ${runtime.compute_type}`);
  const progress = runtime?.download_progress ?? runtime?.progress;
  if (progress != null && progress !== '') bits.push(`Progress: ${progress}${typeof progress === 'number' ? '%' : ''}`);
  if (runtime?.message) bits.push(runtime.message);
  if (runtime?.error) bits.push(`Error: ${runtime.error}`);
  if (provider.reason) bits.push(provider.reason);
  if (provider.note) bits.push(provider.note);
  return bits.join(' • ');
}

export function shouldPollAsrStatus(providerId: string, runtime: AsrProviderRuntimeStatus | null | undefined): boolean {
  if (normalizeProviderId(providerId) !== 'faster_whisper') return false;
  const state = runtimeState(runtime);
  if (!state) return true; // selected faster-whisper with unknown state - poll once/few times
  return ['loading', 'downloading', 'not_loaded', 'unknown'].includes(String(state));
}

export function describeProviderAvailability(provider: AsrUiProvider): string {
  if (!provider.available) return provider.reason || provider.note || 'Unavailable on this system.';
  if (!provider.configured) return provider.reason || provider.note || 'Not configured.';
  const state = runtimeState(provider.runtime);
  if (state === 'loading' || state === 'downloading' || state === 'not_loaded') return providerStatusText(provider) || 'Model/runtime is initializing.';
  if (state === 'error') return provider.runtime?.error || provider.reason || 'Runtime reported an error.';
  return provider.note || provider.reason || 'Available.';
}
