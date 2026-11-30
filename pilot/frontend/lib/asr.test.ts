import { describe, expect, it } from 'vitest';
import {
  BROWSER_PROVIDER_ID,
  MANUAL_PROVIDER_ID,
  buildAsrUiProviders,
  isServerProvider,
  normalizeProviderId,
  pickDefaultAsrProvider,
  providerReadyForTranscription,
  shouldPollAsrStatus,
} from './asr';
import type { AsrCapabilitiesResponse } from './types';

describe('asr helpers', () => {
  it('normalizes provider ids', () => {
    expect(normalizeProviderId('browser_web_speech')).toBe(BROWSER_PROVIDER_ID);
    expect(normalizeProviderId('faster-whisper')).toBe('faster_whisper');
    expect(normalizeProviderId('cloud')).toBe('cloud_http');
    expect(normalizeProviderId('manual')).toBe(MANUAL_PROVIDER_ID);
  });

  it('builds UI providers with browser and manual present', () => {
    const caps: AsrCapabilitiesResponse = {
      providers: [
        { id: 'faster_whisper', available: true, configured: true, modes: ['upload'], model: 'small', status: 'ready' },
        { id: 'cloud_http', available: false, configured: false, reason: 'Missing API key' },
      ],
      default_provider: 'faster_whisper',
    };
    const providers = buildAsrUiProviders(caps, true);
    expect(providers.some((p) => p.id === BROWSER_PROVIDER_ID)).toBe(true);
    expect(providers.some((p) => p.id === 'faster_whisper')).toBe(true);
    expect(providers.some((p) => p.id === 'cloud_http')).toBe(true);
    expect(providers.some((p) => p.id === MANUAL_PROVIDER_ID)).toBe(true);
    const fw = providers.find((p) => p.id === 'faster_whisper');
    expect(fw?.runtime?.model).toBe('small');
    expect(fw?.runtime?.status || fw?.runtime?.state).toBe('ready');
  });

  it('picks faster-whisper as primary default when available/configured (voice-first workflow)', () => {
    const providers = buildAsrUiProviders({ providers: [{ id: 'faster_whisper', available: true, configured: true }] }, true);
    expect(pickDefaultAsrProvider(providers, { providers: [] })).toBe('faster_whisper');
  });

  it('falls back to browser when faster-whisper unavailable but browser supported', () => {
    const providers = buildAsrUiProviders({ providers: [{ id: 'faster_whisper', available: false, configured: false }] }, true);
    expect(pickDefaultAsrProvider(providers, { providers: [] })).toBe(BROWSER_PROVIDER_ID);
  });

  it('falls back to configured server provider when browser unavailable', () => {
    const providers = buildAsrUiProviders({ providers: [{ id: 'faster_whisper', available: true, configured: true }] }, false);
    expect(pickDefaultAsrProvider(providers, { providers: [] })).toBe('faster_whisper');
  });

  it('treats loading faster-whisper as not ready for transcription', () => {
    const providers = buildAsrUiProviders({ providers: [{ id: 'faster_whisper', available: true, configured: true, state: 'loading', model: 'small' }] }, false);
    const fw = providers.find((p) => p.id === 'faster_whisper')!;
    expect(isServerProvider(fw.id)).toBe(true);
    expect(providerReadyForTranscription(fw)).toBe(false);
  });

  it('polls faster-whisper while loading/downloading/not_loaded and stops on ready/error', () => {
    expect(shouldPollAsrStatus('faster_whisper', { state: 'loading' })).toBe(true);
    expect(shouldPollAsrStatus('faster_whisper', { status: 'downloading' })).toBe(true);
    expect(shouldPollAsrStatus('faster_whisper', { state: 'not_loaded' })).toBe(true);
    expect(shouldPollAsrStatus('faster_whisper', { state: 'ready' })).toBe(false);
    expect(shouldPollAsrStatus('faster_whisper', { state: 'error' })).toBe(false);
    expect(shouldPollAsrStatus('cloud_http', { state: 'loading' })).toBe(false);
  });
});
