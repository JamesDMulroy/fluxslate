/**
 * Voice Typing — Speech-to-text dictation for FluxSlate.
 *
 * Uses the Web Speech API (SpeechRecognition) for real-time voice
 * dictation with continuous recognition, interim results, and
 * voice commands (punctuation, formatting, navigation).
 */

export interface VoiceTypingConfig {
  /** BCP-47 language code, e.g. "en-US" */
  language: string;
  /** Show interim (partial) results while speaking */
  interimResults: boolean;
  /** Auto-punctuate based on pauses */
  autoPunctuation: boolean;
  /** Enable voice commands ("new line", "period", etc.) */
  voiceCommands: boolean;
  /** Continuous recognition (keeps listening after each phrase) */
  continuous: boolean;
}

export interface VoiceTypingResult {
  /** Final or interim transcript text */
  text: string;
  /** Whether this is a final result */
  isFinal: boolean;
  /** Confidence score 0-1 */
  confidence: number;
}

export type VoiceTypingStatus = 'idle' | 'listening' | 'paused' | 'error' | 'consent-required' | 'declined';

const VOICE_CONSENT_KEY = 'fluxslate-voice-consent';
export const VOICE_NOTICE = 'Voice typing sends your recorded audio to your system\'s online speech service (on Windows: Microsoft; on macOS: Apple) to turn it into text. FluxSlate itself does not store or send it anywhere else. Turn voice typing on?';

export function getVoiceConsent(): 'accepted' | 'declined' | 'unset' {
  if (typeof localStorage === 'undefined') return 'unset';
  const value = localStorage.getItem(VOICE_CONSENT_KEY);
  return value === 'accepted' || value === 'declined' ? value : 'unset';
}

export function setVoiceConsent(v: 'accepted' | 'declined'): void {
  if (typeof localStorage !== 'undefined') localStorage.setItem(VOICE_CONSENT_KEY, v);
}

export interface VoiceTypingCallbacks {
  onResult: (result: VoiceTypingResult) => void;
  onStatusChange: (status: VoiceTypingStatus) => void;
  onError: (error: string) => void;
  onCommand?: (command: VoiceCommand) => void;
}

export type VoiceCommand =
  | { type: 'punctuation'; char: string }
  | { type: 'formatting'; format: 'bold' | 'italic' | 'underline' }
  | { type: 'navigation'; action: 'newLine' | 'newParagraph' | 'tab' | 'undo' | 'redo' }
  | { type: 'control'; action: 'stop' | 'pause' | 'resume' | 'delete' | 'selectAll' };

/** Default config */
export const DEFAULT_CONFIG: VoiceTypingConfig = {
  language: 'en-US',
  interimResults: true,
  autoPunctuation: true,
  voiceCommands: true,
  continuous: true,
};

/** Voice command patterns — maps spoken words to commands */
const COMMAND_PATTERNS: [RegExp, VoiceCommand][] = [
  // Punctuation
  [/^period$/i, { type: 'punctuation', char: '.' }],
  [/^comma$/i, { type: 'punctuation', char: ',' }],
  [/^question mark$/i, { type: 'punctuation', char: '?' }],
  [/^exclamation (mark|point)$/i, { type: 'punctuation', char: '!' }],
  [/^colon$/i, { type: 'punctuation', char: ':' }],
  [/^semicolon$/i, { type: 'punctuation', char: ';' }],
  [/^dash$/i, { type: 'punctuation', char: '\u2014' }],
  [/^hyphen$/i, { type: 'punctuation', char: '-' }],
  [/^open (paren|parenthesis|bracket)$/i, { type: 'punctuation', char: '(' }],
  [/^close (paren|parenthesis|bracket)$/i, { type: 'punctuation', char: ')' }],
  [/^open quote$/i, { type: 'punctuation', char: '\u201C' }],
  [/^close quote$/i, { type: 'punctuation', char: '\u201D' }],
  [/^ellipsis$/i, { type: 'punctuation', char: '\u2026' }],

  // Formatting
  [/^bold$/i, { type: 'formatting', format: 'bold' }],
  [/^italic$/i, { type: 'formatting', format: 'italic' }],
  [/^underline$/i, { type: 'formatting', format: 'underline' }],

  // Navigation
  [/^new line$/i, { type: 'navigation', action: 'newLine' }],
  [/^new paragraph$/i, { type: 'navigation', action: 'newParagraph' }],
  [/^tab$/i, { type: 'navigation', action: 'tab' }],
  [/^undo$/i, { type: 'navigation', action: 'undo' }],
  [/^redo$/i, { type: 'navigation', action: 'redo' }],

  // Control
  [/^stop (listening|dictation|recording)$/i, { type: 'control', action: 'stop' }],
  [/^pause$/i, { type: 'control', action: 'pause' }],
  [/^resume$/i, { type: 'control', action: 'resume' }],
  [/^delete (that|last)$/i, { type: 'control', action: 'delete' }],
  [/^select all$/i, { type: 'control', action: 'selectAll' }],
];

/** Check if Web Speech API is available */
export function isVoiceTypingSupported(): boolean {
  return typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);
}

/** Get available languages (common set) */
export function getAvailableLanguages(): { code: string; name: string }[] {
  return [
    { code: 'en-US', name: 'English (US)' },
    { code: 'en-GB', name: 'English (UK)' },
    { code: 'en-AU', name: 'English (Australia)' },
    { code: 'es-ES', name: 'Spanish (Spain)' },
    { code: 'es-MX', name: 'Spanish (Mexico)' },
    { code: 'fr-FR', name: 'French (France)' },
    { code: 'de-DE', name: 'German' },
    { code: 'it-IT', name: 'Italian' },
    { code: 'pt-BR', name: 'Portuguese (Brazil)' },
    { code: 'ja-JP', name: 'Japanese' },
    { code: 'ko-KR', name: 'Korean' },
    { code: 'zh-CN', name: 'Chinese (Simplified)' },
    { code: 'zh-TW', name: 'Chinese (Traditional)' },
    { code: 'ru-RU', name: 'Russian' },
    { code: 'ar-SA', name: 'Arabic' },
    { code: 'hi-IN', name: 'Hindi' },
    { code: 'nl-NL', name: 'Dutch' },
    { code: 'sv-SE', name: 'Swedish' },
    { code: 'no-NO', name: 'Norwegian' },
    { code: 'da-DK', name: 'Danish' },
    { code: 'pl-PL', name: 'Polish' },
    { code: 'tr-TR', name: 'Turkish' },
  ];
}

/** Match a transcript against voice command patterns */
export function matchVoiceCommand(text: string): VoiceCommand | null {
  const trimmed = text.trim();
  for (const [pattern, command] of COMMAND_PATTERNS) {
    if (pattern.test(trimmed)) return command;
  }
  return null;
}

/**
 * Create and manage a voice typing session.
 * Returns control functions for the recognition instance.
 */
export function createVoiceTypingSession(
  config: Partial<VoiceTypingConfig>,
  callbacks: VoiceTypingCallbacks,
): {
  start: () => void;
  stop: () => void;
  pause: () => void;
  resume: () => void;
  getStatus: () => VoiceTypingStatus;
} {
  const cfg = { ...DEFAULT_CONFIG, ...config };
  let status: VoiceTypingStatus = 'idle';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let recognition: any = null;

  const setStatus = (s: VoiceTypingStatus) => {
    status = s;
    callbacks.onStatusChange(s);
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const SpeechRecognitionClass: (new () => any) | null = getVoiceConsent() === 'accepted'
    ? (typeof window !== 'undefined'
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
      : null)
    : null;

  function start() {
    const consent = getVoiceConsent();
    if (consent !== 'accepted') {
      setStatus(consent === 'declined' ? 'declined' : 'consent-required');
      return;
    }
    if (!SpeechRecognitionClass) {
      callbacks.onError('Speech recognition not supported in this browser');
      setStatus('error');
      return;
    }

    try {
      recognition = new SpeechRecognitionClass();
      recognition.lang = cfg.language;
      recognition.interimResults = cfg.interimResults;
      recognition.continuous = cfg.continuous;
      recognition.maxAlternatives = 1;

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      recognition.onresult = (event: any) => {
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          const transcript = result[0].transcript as string;
          const confidence = result[0].confidence as number;
          const isFinal = result.isFinal as boolean;

          // Check for voice commands (only on final results)
          if (isFinal && cfg.voiceCommands) {
            const command = matchVoiceCommand(transcript);
            if (command) {
              callbacks.onCommand?.(command);
              continue;
            }
          }

          // Apply auto-punctuation for final results
          let text = transcript;
          if (isFinal && cfg.autoPunctuation) {
            text = autoPunctuate(text);
          }

          callbacks.onResult({ text, isFinal, confidence });
        }
      };

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      recognition.onerror = (event: any) => {
        if (event.error === 'no-speech') return; // Ignore silence
        if (event.error === 'aborted') return; // User stopped
        callbacks.onError(`Speech recognition error: ${event.error}`);
        setStatus('error');
      };

      recognition.onend = () => {
        if (status === 'listening' && cfg.continuous) {
          // Auto-restart for continuous mode
          try { recognition?.start(); } catch { /* ignore */ }
        } else if (status !== 'paused') {
          setStatus('idle');
        }
      };

      recognition.start();
      setStatus('listening');
    } catch (err) {
      callbacks.onError(`Failed to start recognition: ${err}`);
      setStatus('error');
    }
  }

  function stop() {
    recognition?.stop();
    recognition = null;
    setStatus('idle');
  }

  function pause() {
    recognition?.stop();
    setStatus('paused');
  }

  function resume() {
    if (status === 'paused') start();
  }

  return { start, stop, pause, resume, getStatus: () => status };
}

/** Basic auto-punctuation: capitalize first word, add period if missing */
export function autoPunctuate(text: string): string {
  let result = text.trim();
  if (!result) return result;
  // Capitalize first letter
  result = result.charAt(0).toUpperCase() + result.slice(1);
  if (!/[.!?]$/.test(result)) result += '.';
  return result;
}

/** Format duration in seconds to mm:ss */
export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}
