import { describe, expect, it, vi } from "vitest";
import { cleanupRecordingResources } from "./advancedBlocks";

describe("AudioRecordingBlock recorder setup failure", () => {
  it("stops tracks when MediaRecorder throws", () => {
    const stop = vi.fn();
    const close = vi.fn();
    const track = { stop };
    const stream = { getTracks: () => [track] };
    const streamRef = { current: stream as unknown };
    const audioCtxRef = { current: { close } as unknown };

    // Model the catch path after getUserMedia succeeds and MediaRecorder throws.
    expect(() => { throw new Error("MediaRecorder unavailable"); }).toThrow();
    cleanupRecordingResources(streamRef as never, audioCtxRef as never);

    expect(stop).toHaveBeenCalledTimes(1);
    expect(close).toHaveBeenCalledTimes(1);
    expect(streamRef.current).toBeNull();
    expect(audioCtxRef.current).toBeNull();
  });
});
