/**
 * End-to-End Encryption Module
 *
 * Uses Web Crypto API (SubtleCrypto) for real AES-256-GCM encryption.
 * PBKDF2 key derivation from user passphrase.
 * Export format: base64 with "FXSE1:" magic header (FluxSlate Encrypted v1).
 */

// ── Constants ──

const PBKDF2_ITERATIONS = 600_000;
const SALT_BYTES = 32;
const IV_BYTES = 12;
const KEY_USAGES: KeyUsage[] = ["encrypt", "decrypt"];
const MAGIC_HEADER = "FXSE1:";

// ── Utility: Base64 ──

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToArrayBuffer(b64: string): ArrayBuffer {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer as ArrayBuffer;
}

// ── Key Derivation ──

/**
 * Derive an AES-256-GCM CryptoKey from a passphrase using PBKDF2.
 */
export async function deriveKey(
  passphrase: string,
  salt: Uint8Array,
): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  const passwordKey = await crypto.subtle.importKey(
    "raw",
    encoder.encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"],
  );

  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt as BufferSource,
      iterations: PBKDF2_ITERATIONS,
      hash: "SHA-256",
    },
    passwordKey,
    { name: "AES-GCM", length: 256 },
    false,
    KEY_USAGES,
  );
}

// ── Salt Generation ──

/**
 * Generate a cryptographically random salt.
 */
export function generateSalt(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(SALT_BYTES));
}

// ── Encryption ──

/**
 * Encrypt a plaintext string using AES-256-GCM.
 * Returns ciphertext, IV, and salt as base64 strings with FXSE1: magic header.
 */
export async function encrypt(
  data: string,
  key: CryptoKey,
  salt: Uint8Array,
): Promise<{ ciphertext: string; iv: string; salt: string }> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_BYTES));
  const encoder = new TextEncoder();

  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    encoder.encode(data),
  );

  const ciphertextB64 = arrayBufferToBase64(encrypted);
  const ivB64 = arrayBufferToBase64(iv.buffer as ArrayBuffer);
  const saltB64 = arrayBufferToBase64(salt.buffer as ArrayBuffer);

  return {
    ciphertext: MAGIC_HEADER + ciphertextB64,
    iv: ivB64,
    salt: saltB64,
  };
}

// ── Decryption ──

/**
 * Decrypt a ciphertext string (with FXSE1: header stripped) using AES-256-GCM.
 */
export async function decrypt(
  ciphertext: string,
  iv: string,
  key: CryptoKey,
): Promise<string> {
  // Strip magic header if present
  const rawCiphertext = ciphertext.startsWith(MAGIC_HEADER)
    ? ciphertext.slice(MAGIC_HEADER.length)
    : ciphertext;

  const ivBuf = base64ToArrayBuffer(iv);
  const ctBuf = base64ToArrayBuffer(rawCiphertext);

  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: new Uint8Array(ivBuf) },
    key,
    ctBuf,
  );

  return new TextDecoder().decode(decrypted);
}

// ── Detection ──

/**
 * Check if data begins with the FXSE1: encryption magic header.
 */
export function isEncrypted(data: string): boolean {
  return data.startsWith(MAGIC_HEADER);
}

// ── Session Passphrase Cache ──

let _sessionPassphrase: string | null = null;
let _sessionKey: CryptoKey | null = null;
let _sessionSalt: Uint8Array | null = null;

/**
 * Store passphrase in memory for this session (never persisted).
 */
export async function setSessionPassphrase(passphrase: string): Promise<void> {
  const salt = generateSalt();
  const key = await deriveKey(passphrase, salt);
  _sessionPassphrase = passphrase;
  _sessionKey = key;
  _sessionSalt = salt;
}

/**
 * Get the cached session key, or null if not set.
 */
export function getSessionKey(): CryptoKey | null {
  return _sessionKey;
}

/**
 * Get the cached session passphrase, or null if not set.
 */
export function getSessionPassphrase(): string | null {
  return _sessionPassphrase;
}

/**
 * Get the cached session salt, or null if not set.
 */
export function getSessionSalt(): Uint8Array | null {
  return _sessionSalt;
}

/**
 * Clear the session passphrase/key from memory.
 */
export function clearSessionPassphrase(): void {
  _sessionPassphrase = null;
  _sessionKey = null;
  _sessionSalt = null;
}

/**
 * Check passphrase strength: 0-4 score.
 */
export function getPassphraseStrength(passphrase: string): {
  score: number;
  label: string;
  color: string;
} {
  let score = 0;
  if (passphrase.length >= 8) score++;
  if (passphrase.length >= 12) score++;
  if (/[A-Z]/.test(passphrase) && /[a-z]/.test(passphrase)) score++;
  if (/\d/.test(passphrase)) score++;
  if (/[^A-Za-z0-9]/.test(passphrase)) score++;

  // Cap at 4
  score = Math.min(4, score);

  const labels = ["Very Weak", "Weak", "Fair", "Strong", "Very Strong"];
  const colors = ["#ef4444", "#f97316", "#eab308", "#22c55e", "#10b981"];

  return {
    score,
    label: labels[score],
    color: colors[score],
  };
}
