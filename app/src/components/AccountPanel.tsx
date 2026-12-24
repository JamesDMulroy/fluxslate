import { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { X } from "../lib/icons";
import { getVoiceConsent, setVoiceConsent, VOICE_NOTICE } from "../lib/voiceTyping";
import { getAlwaysLoadRemote, setAlwaysLoadRemote } from "../lib/remoteImages";

export default function AccountPanel({ onClose }: { onClose: () => void }) {
  const [error, setError] = useState<string | null>(null);
  const [voiceConsent, setVoiceConsentState] = useState(getVoiceConsent);
  const [alwaysLoadRemote, setAlwaysLoadRemoteState] = useState(getAlwaysLoadRemote);
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    closeRef.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const openDownloadPage = async () => {
    setError(null);
    try {
      await invoke("open_download_page");
    } catch (e) {
      setError(String((e as Error)?.message || e || "Couldn't open the download page."));
    }
  };

  const onBackdrop = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) onClose();
  };

  const toggleVoiceTyping = () => {
    if (voiceConsent === "accepted") {
      setVoiceConsent("declined");
      setVoiceConsentState("declined");
    } else if (window.confirm(VOICE_NOTICE)) {
      setVoiceConsent("accepted");
      setVoiceConsentState("accepted");
    }
  };

  const toggleAlwaysLoadRemote = () => {
    const next = !alwaysLoadRemote;
    setAlwaysLoadRemote(next);
    setAlwaysLoadRemoteState(next);
  };

  return (
    <div
      className="fixed inset-0 z-[65] flex items-start justify-center bg-black/55 px-4 py-[8vh] backdrop-blur-sm"
      onClick={onBackdrop}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-fluxslate-title"
        className="w-full max-w-md overflow-hidden rounded-2xl border border-fp-border bg-fp-bg-secondary shadow-2xl"
        style={{ boxShadow: "0 24px 64px -20px rgba(0,0,0,0.6)" }}
      >
        <div className="flex items-center gap-2.5 border-b border-fp-border bg-fp-bg px-5 py-3.5">
          <h2 id="about-fluxslate-title" className="text-sm font-semibold text-fp-text">
            About FluxSlate
          </h2>
          <button
            ref={closeRef}
            aria-label="Close About panel"
            onClick={onClose}
            className="editor-btn editor-btn--icon ml-auto h-7 w-7 rounded-full p-0"
          >
            <X size={14} />
          </button>
        </div>

        <div className="space-y-5 p-5">
          <p className="text-xs leading-5 text-fp-text-secondary">
            FluxSlate is free. Every feature is included.
          </p>
          <button
            onClick={() => void openDownloadPage()}
            className="editor-btn editor-btn--primary w-full justify-center py-2.5 text-sm"
          >
            Check for a newer version
          </button>
          <p className="text-xs leading-5 text-fp-text-secondary">
            Opens jamesmulroy.com/git/ in your browser. FluxSlate never checks for updates by itself.
          </p>
          <div className="flex items-center gap-3 border-t border-fp-border pt-4">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-fp-text">Voice typing</p>
              <p className="text-xs leading-5 text-fp-text-secondary">
                {voiceConsent === "accepted"
                  ? "On: audio goes to your system's online speech service"
                  : "Off"}
              </p>
            </div>
            <button
              type="button"
              onClick={toggleVoiceTyping}
              aria-label={voiceConsent === "accepted" ? "Turn voice typing off" : "Turn voice typing on"}
              className="editor-btn shrink-0 px-3 py-1.5 text-xs"
            >
              {voiceConsent === "accepted" ? "Turn off" : "Turn on"}
            </button>
          </div>
          <div className="flex items-center gap-3 border-t border-fp-border pt-4">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-fp-text">Remote images</p>
              <p className="text-xs leading-5 text-fp-text-secondary">
                {alwaysLoadRemote
                  ? "On: images from the web load automatically"
                  : "Off: images from the web show a placeholder until you load them"}
              </p>
            </div>
            <button
              type="button"
              onClick={toggleAlwaysLoadRemote}
              aria-label={alwaysLoadRemote ? "Turn always load remote images off" : "Turn always load remote images on"}
              className="editor-btn shrink-0 px-3 py-1.5 text-xs"
            >
              {alwaysLoadRemote ? "Turn off" : "Turn on"}
            </button>
          </div>
          {error ? (
            <p role="alert" className="text-xs leading-5 text-fp-text-secondary">
              {error}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
