import { afterEach, describe, expect, it, vi } from 'vitest';
import { createVoiceTypingSession, getVoiceConsent, setVoiceConsent } from './voiceTyping';

describe('voice typing consent', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('does not construct SpeechRecognition until consent is accepted', () => {
    const values = new Map<string, string>();
    const localStorageStub = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
    };
    const SpeechRecognition = vi.fn(function (this: Record<string, unknown>) {
      this.start = vi.fn();
    });
    vi.stubGlobal('localStorage', localStorageStub);
    vi.stubGlobal('window', { SpeechRecognition });
    const callbacks = { onResult: vi.fn(), onStatusChange: vi.fn(), onError: vi.fn() };

    expect(getVoiceConsent()).toBe('unset');
    createVoiceTypingSession({}, callbacks).start();
    expect(SpeechRecognition).not.toHaveBeenCalled();

    setVoiceConsent('declined');
    expect(getVoiceConsent()).toBe('declined');
    createVoiceTypingSession({}, callbacks).start();
    expect(SpeechRecognition).not.toHaveBeenCalled();

    setVoiceConsent('accepted');
    expect(getVoiceConsent()).toBe('accepted');
    createVoiceTypingSession({}, callbacks).start();
    expect(SpeechRecognition).toHaveBeenCalledTimes(1);
  });
});
