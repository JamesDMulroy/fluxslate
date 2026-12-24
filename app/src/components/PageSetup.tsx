import { useState, useEffect, useRef } from "react";
import { useAppStore } from "../store/appStore";
import { BUILT_IN_TEMPLATES, NOTE_FONT_FAMILIES, PAGE_SIZES } from "../types";
import type { PageSizeName } from "../types";

interface PageSetupProps {
  onClose: () => void;
  anchorRect: DOMRect | null;
}

export function PageSetup({ onClose, anchorRect }: PageSetupProps) {
  const { tabs, activeTabId, settings, updateDocSettings, applyDocSettingsToAllTabs, saveDocAsDefault, saveDocAsTemplate, applyTemplate } = useAppStore();
  const tab = tabs.find((t) => t.id === activeTabId);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [templateName, setTemplateName] = useState("");
  const [showNameInput, setShowNameInput] = useState(false);

  const lineHeight = tab?.lineHeight ?? settings.lineHeight;
  const paragraphSpacing = tab?.paragraphSpacing ?? settings.paragraphSpacing;
  const pageWidth = tab?.pageWidth ?? settings.pageWidth;
  const pagePaddingX = tab?.pagePaddingX ?? settings.pagePaddingX;
  const pagePaddingY = tab?.pagePaddingY ?? settings.pagePaddingY;
  const firstLineIndent = tab?.firstLineIndent ?? settings.firstLineIndent;
  const noteFontFamily = tab?.noteFontFamily ?? settings.noteFontFamily;
  const noteFontSize = tab?.noteFontSize ?? settings.noteFontSize;

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("mousedown", handleClick);
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("mousedown", handleClick);
      window.removeEventListener("keydown", handleKey);
    };
  }, [onClose]);

  if (!tab) return null;

  const allTemplates = [...BUILT_IN_TEMPLATES, ...(settings.templates ?? [])];

  const update = (patch: Record<string, number | string>) => {
    updateDocSettings(tab.id, patch);
  };

  const handleSaveTemplate = () => {
    const name = templateName.trim();
    if (!name) return;
    saveDocAsTemplate(name);
    setTemplateName("");
    setShowNameInput(false);
  };

  // Position below anchor
  const top = anchorRect ? anchorRect.bottom + 4 : 100;
  const right = anchorRect ? Math.max(8, window.innerWidth - anchorRect.right) : 8;

  return (
    <div
      ref={popoverRef}
      className="fixed z-50 w-[340px] bg-fp-bg-secondary border border-fp-border rounded-xl shadow-2xl overflow-hidden"
      style={{ top, right }}
    >
      <div className="px-4 py-3 border-b border-fp-border flex items-center justify-between">
        <h3 className="text-xs font-semibold text-fp-text uppercase tracking-wider">Page Setup</h3>
        <button onClick={onClose} title="Close" className="text-fp-text-muted hover:text-fp-text transition-colors">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <path d="M3 3l8 8M11 3l-8 8" />
          </svg>
        </button>
      </div>

      <div className="px-4 py-3 space-y-4 max-h-[70vh] overflow-y-auto">
        {/* Template selector */}
        <div>
          <SectionLabel>Template</SectionLabel>
          <select
            className="w-full bg-fp-surface border border-fp-border rounded-md px-2 py-1.5 text-xs text-fp-text focus:outline-none focus:ring-1 focus:ring-fp-accent"
            onChange={(e) => {
              if (e.target.value) applyTemplate(tab.id, e.target.value);
            }}
            defaultValue=""
          >
            <option value="" disabled>Apply template...</option>
            {allTemplates.map((t) => (
              <option key={t.id} value={t.id}>{t.name}{t.builtIn ? "" : " (custom)"}</option>
            ))}
          </select>
        </div>

        {/* -- Typography -- */}
        <SectionDivider label="Typography" />

        {/* Document Font */}
        <div>
          <SectionLabel>Document Font</SectionLabel>
          <select
            value={noteFontFamily}
            onChange={(e) => update({ noteFontFamily: e.target.value })}
            className="w-full bg-fp-surface border border-fp-border rounded-md px-2 py-1.5 text-xs text-fp-text focus:outline-none focus:ring-1 focus:ring-fp-accent"
          >
            {NOTE_FONT_FAMILIES.map((f) => (
              <option key={f.value} value={f.value}>{f.label}</option>
            ))}
            {(settings.customFonts ?? []).map((f) => (
              <option key={f} value={`${f}, sans-serif`}>{f}</option>
            ))}
            {(settings.importedFonts ?? []).map((f) => (
              <option key={f.name} value={`"${f.name}", sans-serif`}>{f.name}</option>
            ))}
          </select>
        </div>

        {/* Document Font Size */}
        <SliderWithInput
          label="Font Size"
          value={noteFontSize}
          min={8}
          max={72}
          step={1}
          unit="px"
          onChange={(v) => update({ noteFontSize: v })}
        />

        {/* Line Height -- quick pills + slider + custom input */}
        <div>
          <SectionLabel>Line Height: {lineHeight.toFixed(2)}</SectionLabel>
          <div className="flex gap-1 mb-2">
            {[1.0, 1.15, 1.5, 1.75, 2.0].map((v) => (
              <button
                key={v}
                onClick={() => update({ lineHeight: v })}
                className={`flex-1 py-1 rounded-md text-[11px] font-medium transition-colors
                  ${Math.abs(lineHeight - v) < 0.01
                    ? "bg-fp-accent text-white"
                    : "bg-fp-surface text-fp-text-secondary hover:text-fp-text border border-fp-border"
                  }`}
              >
                {v}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="range"
              min={100}
              max={Math.max(300, Math.round(lineHeight * 100) + 5)}
              step={5}
              value={Math.round(lineHeight * 100)}
              onChange={(e) => update({ lineHeight: Number(e.target.value) / 100 })}
              className="flex-1 accent-fp-accent"
            />
            <NumberInput
              value={lineHeight}
              min={0.5}
              step={0.05}
              decimals={2}
              onChange={(v) => update({ lineHeight: v })}
            />
          </div>
        </div>

        {/* Paragraph Spacing */}
        <SliderWithInput
          label="Paragraph Spacing"
          value={paragraphSpacing}
          min={0}
          max={48}
          step={1}
          unit="px"
          onChange={(v) => update({ paragraphSpacing: v })}
        />

        {/* First Line Indent */}
        <SliderWithInput
          label="First Line Indent"
          value={firstLineIndent}
          min={0}
          max={96}
          step={1}
          unit="px"
          onChange={(v) => update({ firstLineIndent: v })}
        />

        {/* -- Page Layout -- */}
        <SectionDivider label="Page Layout" />

        {tab.docMode === "doc" ? (
          <>
            {/* Page Size */}
            <div>
              <SectionLabel>Page Size</SectionLabel>
              <select
                value={tab.pageSize ?? settings.defaultPageSize}
                onChange={(e) => update({ pageSize: e.target.value })}
                className="w-full bg-fp-surface border border-fp-border rounded-md px-2 py-1.5 text-xs text-fp-text focus:outline-none focus:ring-1 focus:ring-fp-accent"
              >
                {(Object.keys(PAGE_SIZES) as PageSizeName[]).map((k) => (
                  <option key={k} value={k}>{PAGE_SIZES[k].label}</option>
                ))}
              </select>
            </div>

            {/* Margins (inches) */}
            <div>
              <SectionLabel>Margins (inches)</SectionLabel>
              <div className="grid grid-cols-2 gap-2">
                <MarginInput label="Top" value={tab.marginTop ?? settings.defaultMarginTop} onChange={(v) => update({ marginTop: v })} />
                <MarginInput label="Bottom" value={tab.marginBottom ?? settings.defaultMarginBottom} onChange={(v) => update({ marginBottom: v })} />
                <MarginInput label="Left" value={tab.marginLeft ?? settings.defaultMarginLeft} onChange={(v) => update({ marginLeft: v })} />
                <MarginInput label="Right" value={tab.marginRight ?? settings.defaultMarginRight} onChange={(v) => update({ marginRight: v })} />
              </div>
            </div>

            {/* Header & Footer */}
            <div>
              <SectionLabel>Header &amp; Footer</SectionLabel>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={tab.headerText ?? ""}
                    onChange={(e) => update({ headerText: e.target.value })}
                    placeholder="Header text..."
                    className="flex-1 bg-fp-surface border border-fp-border rounded-md px-2 py-1.5 text-xs text-fp-text placeholder:text-fp-text-muted focus:outline-none focus:ring-1 focus:ring-fp-accent"
                  />
                  <select
                    value={tab.headerAlign ?? "center"}
                    onChange={(e) => update({ headerAlign: e.target.value as "left" | "center" | "right" })}
                    className="bg-fp-surface border border-fp-border rounded-md px-1.5 py-1.5 text-xs text-fp-text focus:outline-none focus:ring-1 focus:ring-fp-accent"
                  >
                    <option value="left">Left</option>
                    <option value="center">Center</option>
                    <option value="right">Right</option>
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={tab.footerText ?? ""}
                    onChange={(e) => update({ footerText: e.target.value })}
                    placeholder="Footer text... ({page} / {pages})"
                    className="flex-1 bg-fp-surface border border-fp-border rounded-md px-2 py-1.5 text-xs text-fp-text placeholder:text-fp-text-muted focus:outline-none focus:ring-1 focus:ring-fp-accent"
                  />
                  <select
                    value={tab.footerAlign ?? "center"}
                    onChange={(e) => update({ footerAlign: e.target.value as "left" | "center" | "right" })}
                    className="bg-fp-surface border border-fp-border rounded-md px-1.5 py-1.5 text-xs text-fp-text focus:outline-none focus:ring-1 focus:ring-fp-accent"
                  >
                    <option value="left">Left</option>
                    <option value="center">Center</option>
                    <option value="right">Right</option>
                  </select>
                </div>
                <p className="text-[10px] text-fp-text-muted">Use {"{page}"} for current page, {"{pages}"} for total pages.</p>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Note mode: freeform layout */}
            <SliderWithInput
              label="Page Width"
              value={pageWidth}
              min={300}
              max={1600}
              step={10}
              unit="px"
              onChange={(v) => update({ pageWidth: v })}
            />
            <SliderWithInput
              label="Horizontal Margins"
              value={pagePaddingX}
              min={0}
              max={120}
              step={1}
              unit="px"
              onChange={(v) => update({ pagePaddingX: v })}
            />
            <SliderWithInput
              label="Vertical Margins"
              value={pagePaddingY}
              min={0}
              max={120}
              step={1}
              unit="px"
              onChange={(v) => update({ pagePaddingY: v })}
            />
          </>
        )}

        {/* -- Actions -- */}
        <SectionDivider label="Actions" />

        {/* Apply to All Tabs */}
        <button
          onClick={applyDocSettingsToAllTabs}
          className="w-full py-2 rounded-md text-xs font-medium text-fp-text-secondary hover:text-fp-text border border-fp-border hover:border-fp-accent transition-colors"
          title="Push this document's typography settings to all open rich-text tabs"
        >
          Apply to All Tabs
        </button>

        {/* Save as Default */}
        <button
          onClick={saveDocAsDefault}
          className="w-full py-2 rounded-md text-xs font-medium text-fp-text-secondary hover:text-fp-text border border-fp-border hover:border-fp-accent transition-colors"
          title="Save this document's typography settings as the default for new documents"
        >
          Set as Default
        </button>

        {/* Save as Template */}
        {showNameInput ? (
          <div className="flex gap-1.5">
            <input
              type="text"
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              placeholder="Template name"
              className="flex-1 bg-fp-surface border border-fp-border rounded-md px-2.5 py-1.5 text-xs text-fp-text focus:outline-none focus:ring-1 focus:ring-fp-accent"
              onKeyDown={(e) => {
                if (e.key === "Enter") handleSaveTemplate();
                if (e.key === "Escape") setShowNameInput(false);
              }}
              autoFocus
            />
            <button
              onClick={handleSaveTemplate}
              className="px-2.5 py-1.5 rounded-md bg-fp-accent text-white text-xs font-medium hover:opacity-90"
            >
              Save
            </button>
          </div>
        ) : (
          <button
            onClick={() => setShowNameInput(true)}
            className="w-full py-2 rounded-md text-xs font-medium text-fp-accent hover:text-fp-accent/80 border border-fp-accent/30 hover:border-fp-accent transition-colors"
          >
            Save as Template...
          </button>
        )}
      </div>
    </div>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <label className="block text-[11px] text-fp-text-secondary mb-1.5 font-medium uppercase tracking-wider">
      {children}
    </label>
  );
}

function SectionDivider({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 pt-1">
      <div className="h-px flex-1 bg-fp-border" />
      <span className="text-[10px] font-semibold text-fp-text-muted uppercase tracking-wider">{label}</span>
      <div className="h-px flex-1 bg-fp-border" />
    </div>
  );
}

function NumberInput({
  value,
  min,
  step,
  decimals = 0,
  onChange,
}: {
  value: number;
  min: number;
  step: number;
  decimals?: number;
  onChange: (v: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");

  const commit = () => {
    const n = parseFloat(text);
    if (!isNaN(n)) {
      onChange(Math.max(min, n));
    }
    setEditing(false);
  };

  if (editing) {
    return (
      <input
        type="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
          if (e.key === "Escape") setEditing(false);
        }}
        className="w-[56px] bg-fp-surface border border-fp-accent rounded px-1.5 py-0.5 text-[11px] text-fp-text text-center focus:outline-none"
        autoFocus
      />
    );
  }

  return (
    <button
      onClick={() => { setText(decimals > 0 ? value.toFixed(decimals) : String(value)); setEditing(true); }}
      onWheel={(e) => {
        e.preventDefault();
        const delta = e.deltaY < 0 ? step : -step;
        const next = decimals > 0 ? parseFloat((value + delta).toFixed(decimals)) : value + delta;
        onChange(Math.max(min, next));
      }}
      className="w-[56px] bg-fp-surface border border-fp-border rounded px-1.5 py-0.5 text-[11px] text-fp-text text-center hover:border-fp-accent transition-colors cursor-text"
      title="Click to edit, scroll to adjust"
    >
      {decimals > 0 ? value.toFixed(decimals) : value}
    </button>
  );
}

function SliderWithInput({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (v: number) => void;
}) {
  // Slider range adapts if value exceeds default max
  const effectiveMax = Math.max(max, value + step);
  return (
    <div>
      <SectionLabel>{label}</SectionLabel>
      <div className="flex items-center gap-2">
        <input
          type="range"
          min={min}
          max={effectiveMax}
          step={step}
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
          className="flex-1 accent-fp-accent"
        />
        <NumberInput
          value={value}
          min={min}
          step={step}
          onChange={onChange}
        />
        <span className="text-[10px] text-fp-text-muted w-[18px]">{unit}</span>
      </div>
    </div>
  );
}

function MarginInput({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[10px] text-fp-text-muted w-[40px]">{label}</span>
      <NumberInput
        value={value}
        min={0}
        step={0.125}
        decimals={3}
        onChange={onChange}
      />
      <span className="text-[10px] text-fp-text-muted">in</span>
    </div>
  );
}
