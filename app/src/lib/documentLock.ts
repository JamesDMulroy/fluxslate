// src/lib/documentLock.ts
//
// Document/page locking — prevents concurrent edits + holds an "I'm currently
// editing this" claim so other clients see the lock holder. Locks expire on
// idle. Stored as a simple in-memory map keyed by document id; the consumer
// app (App.tsx + appStore) wires this into the command palette and the
// per-document toolbar.

export interface DocumentLock {
    documentId: string;
    holderId: string;
    /** Display name of the holder (rendered in the lock badge). */
    holderName?: string;
    /** Reason — "editing", "exclusive-export", "schema-migration". */
    reason: string;
    /** Acquired-at epoch ms. */
    acquiredAt: number;
    /** Expires-at epoch ms. */
    expiresAt: number;
}

export interface LockAcquireOptions {
    documentId: string;
    holderId: string;
    holderName?: string;
    reason?: string;
    /** Lock TTL in ms. Default 5 minutes. */
    ttlMs?: number;
    /** Force-acquire even if another holder owns the lock (admin override). */
    force?: boolean;
}

export interface LockAcquireResult {
    acquired: boolean;
    lock: DocumentLock | null;
    /** If `acquired === false`, who currently holds it. */
    contention?: DocumentLock;
}

const _locks = new Map<string, DocumentLock>();
const DEFAULT_TTL = 5 * 60 * 1000;

function isExpired(lock: DocumentLock, nowMs: number): boolean {
    return lock.expiresAt <= nowMs;
}

/** Try to acquire a lock. If another holder owns a non-expired lock and `force` is false, fails. */
export function acquireLock(opts: LockAcquireOptions, nowMs: number = Date.now()): LockAcquireResult {
    const existing = _locks.get(opts.documentId);
    if (existing && !isExpired(existing, nowMs) && existing.holderId !== opts.holderId && !opts.force) {
        return { acquired: false, lock: null, contention: existing };
    }
    const lock: DocumentLock = {
        documentId: opts.documentId,
        holderId: opts.holderId,
        holderName: opts.holderName,
        reason: opts.reason ?? "editing",
        acquiredAt: nowMs,
        expiresAt: nowMs + (opts.ttlMs ?? DEFAULT_TTL),
    };
    _locks.set(opts.documentId, lock);
    return { acquired: true, lock };
}

/** Release a lock if you hold it. Returns true on release, false if you didn't hold it. */
export function releaseLock(documentId: string, holderId: string): boolean {
    const existing = _locks.get(documentId);
    if (!existing) return false;
    if (existing.holderId !== holderId) return false;
    _locks.delete(documentId);
    return true;
}

/** Forcibly release any lock (admin override). */
export function forceReleaseLock(documentId: string): boolean {
    return _locks.delete(documentId);
}

/** Renew the TTL on a lock you currently hold. Returns the renewed lock or null. */
export function renewLock(documentId: string, holderId: string, ttlMs: number = DEFAULT_TTL, nowMs: number = Date.now()): DocumentLock | null {
    const existing = _locks.get(documentId);
    if (!existing || existing.holderId !== holderId) return null;
    existing.expiresAt = nowMs + ttlMs;
    return existing;
}

/** Get the current lock for a document (or null if none / expired). */
export function getLock(documentId: string, nowMs: number = Date.now()): DocumentLock | null {
    const lock = _locks.get(documentId);
    if (!lock) return null;
    if (isExpired(lock, nowMs)) {
        _locks.delete(documentId);
        return null;
    }
    return lock;
}

/** List all currently-held locks (skipping expired). */
export function listLocks(nowMs: number = Date.now()): DocumentLock[] {
    const out: DocumentLock[] = [];
    for (const [id, lock] of _locks.entries()) {
        if (isExpired(lock, nowMs)) {
            _locks.delete(id);
            continue;
        }
        out.push(lock);
    }
    return out;
}

/** Reset all locks (useful for tests or shutdown). */
export function clearAllLocks(): void {
    _locks.clear();
}
