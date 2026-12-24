/**
 * Inline AI Image Generation
 *
 * Pure TS data layer for generating images from text descriptions
 * inline within a FluxSlate document. Provider-agnostic; the actual
 * HTTP call is plugged in via the `provider` callback so this module
 * stays free of network/runtime concerns and is unit-testable.
 *
 * Wiring (UI side, separate file):
 *   - slash command `/aiimage <prompt>` resolves to `requestImage()`
 *   - result inserted as a TipTap Image node at the current selection
 */

// ── Types ──

export type AspectRatio = "1:1" | "16:9" | "9:16" | "4:3" | "3:4";

export type ImageStyle =
  | "photo"
  | "illustration"
  | "watercolor"
  | "3d"
  | "lineart"
  | "pixel"
  | "auto";

export interface InlineImageRequest {
  /** User-supplied natural-language description. */
  prompt: string;
  /** Optional negative prompt; provider may ignore. */
  negativePrompt?: string;
  /** Output canvas aspect ratio. */
  aspect: AspectRatio;
  /** Stylistic hint for the provider. */
  style: ImageStyle;
  /** Provider-defined model id (e.g. "dall-e-3", "stable-diffusion-xl"). */
  model: string;
  /** Optional deterministic seed. */
  seed?: number;
}

export interface InlineImageResult {
  /** Data URL (data:image/png;base64,...) or remote https:// URL. */
  url: string;
  /** Width in CSS pixels (best-effort, may be 0 if unknown). */
  width: number;
  /** Height in CSS pixels (best-effort, may be 0 if unknown). */
  height: number;
  /** Echoed back so the editor can show provenance. */
  promptUsed: string;
  /** Echoed back. */
  model: string;
  /** Wall-clock ms for the provider call. */
  durationMs: number;
}

export type Provider = (
  req: InlineImageRequest,
  signal?: AbortSignal,
) => Promise<Omit<InlineImageResult, "promptUsed" | "model" | "durationMs">>;

// ── Validation ──

export const MAX_PROMPT_LENGTH = 2000;
export const MIN_PROMPT_LENGTH = 3;

export type ValidationResult =
  | { ok: true }
  | { ok: false; reason: string };

export function validateRequest(req: InlineImageRequest): ValidationResult {
  if (typeof req.prompt !== "string") {
    return { ok: false, reason: "prompt must be a string" };
  }
  const trimmed = req.prompt.trim();
  if (trimmed.length < MIN_PROMPT_LENGTH) {
    return { ok: false, reason: `prompt must be at least ${MIN_PROMPT_LENGTH} chars` };
  }
  if (trimmed.length > MAX_PROMPT_LENGTH) {
    return { ok: false, reason: `prompt exceeds ${MAX_PROMPT_LENGTH} chars` };
  }
  if (!isAspectRatio(req.aspect)) {
    return { ok: false, reason: `invalid aspect ratio: ${String(req.aspect)}` };
  }
  if (!isImageStyle(req.style)) {
    return { ok: false, reason: `invalid style: ${String(req.style)}` };
  }
  if (!req.model || typeof req.model !== "string") {
    return { ok: false, reason: "model is required" };
  }
  if (req.seed !== undefined) {
    if (!Number.isInteger(req.seed) || req.seed < 0) {
      return { ok: false, reason: "seed must be a non-negative integer" };
    }
  }
  return { ok: true };
}

export function isAspectRatio(v: unknown): v is AspectRatio {
  return v === "1:1" || v === "16:9" || v === "9:16" || v === "4:3" || v === "3:4";
}

export function isImageStyle(v: unknown): v is ImageStyle {
  return (
    v === "photo" ||
    v === "illustration" ||
    v === "watercolor" ||
    v === "3d" ||
    v === "lineart" ||
    v === "pixel" ||
    v === "auto"
  );
}

// ── Prompt building ──

/** Append style hints to the user prompt in a provider-friendly way. */
export function buildEffectivePrompt(req: InlineImageRequest): string {
  const base = req.prompt.trim();
  const style = req.style === "auto" ? "" : `, ${req.style} style`;
  const aspect = `, aspect ${req.aspect}`;
  return `${base}${style}${aspect}`;
}

// ── Main entry point ──

/** Run a request through the provider with validation, timing, and abort support. */
export async function requestImage(
  req: InlineImageRequest,
  provider: Provider,
  signal?: AbortSignal,
): Promise<InlineImageResult> {
  const v = validateRequest(req);
  if (!v.ok) throw new Error(`inlineAiImage: ${v.reason}`);

  const effective: InlineImageRequest = {
    ...req,
    prompt: buildEffectivePrompt(req),
  };

  const t0 = Date.now();
  const raw = await provider(effective, signal);
  const durationMs = Date.now() - t0;

  if (!raw || typeof raw.url !== "string" || raw.url.length === 0) {
    throw new Error("inlineAiImage: provider returned empty url");
  }

  return {
    url: raw.url,
    width: Number.isFinite(raw.width) ? raw.width : 0,
    height: Number.isFinite(raw.height) ? raw.height : 0,
    promptUsed: effective.prompt,
    model: req.model,
    durationMs,
  };
}

// ── Batch helper ──

export interface BatchResult {
  ok: InlineImageResult[];
  failures: Array<{ index: number; reason: string }>;
}

/** Run multiple requests sequentially; never throws — each failure is captured. */
export async function requestImageBatch(
  reqs: InlineImageRequest[],
  provider: Provider,
  signal?: AbortSignal,
): Promise<BatchResult> {
  const ok: InlineImageResult[] = [];
  const failures: Array<{ index: number; reason: string }> = [];
  for (let i = 0; i < reqs.length; i++) {
    if (signal?.aborted) {
      failures.push({ index: i, reason: "aborted" });
      continue;
    }
    try {
      const cur = reqs[i];
      if (!cur) {
        failures.push({ index: i, reason: "undefined entry" });
        continue;
      }
      const r = await requestImage(cur, provider, signal);
      ok.push(r);
    } catch (e) {
      failures.push({ index: i, reason: e instanceof Error ? e.message : String(e) });
    }
  }
  return { ok, failures };
}

// ── Defaults ──

export function defaultRequest(prompt: string, model = "dall-e-3"): InlineImageRequest {
  return {
    prompt,
    aspect: "1:1",
    style: "auto",
    model,
  };
}
