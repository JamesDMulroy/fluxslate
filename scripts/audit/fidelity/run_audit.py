"""Export-fidelity audit harness for FluxSlate.

Two layers, each honest about what it can prove HERE:

  A. FluxSlate self-consistency (ALWAYS runs; no pandoc, no browser needed):
     drives FluxSlate's own transforms via the Node check
     (scripts/audit/fidelity/fidelity_check.mjs):
       - markdown round-trip (md -> HTML -> md) stability + render-invariance,
         with known-lossy constructs documented, and
       - DOCX structural survival (headings/marks/lists), with gaps documented.
     This is the real deliverable and gates the audit's exit code.

  B. Cross-tool pandoc diff (ENVIRONMENT-GATED on pandoc being installed):
     runs the fixture through pandoc and, for docx, through FluxSlate's headless
     emitter (the --emit-docx bridge), then diffs. EPUB/PDF/LaTeX have no headless
     FluxSlate emitter, so they are reported as capability gaps, not faked.

Run:
  python scripts/audit/fidelity/run_audit.py            # self-consistency (+ pandoc if present)
  python scripts/audit/fidelity/run_audit.py --self-only
  python scripts/audit/fidelity/run_audit.py --format docx
"""
from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
FIXTURE = ROOT / "fixture.md"
OUT = ROOT / "out"
NODE_CHECK = ROOT / "fidelity_check.mjs"

FORMATS = ("docx", "epub", "pdf", "latex")
# FluxSlate exposes a headless emitter only for docx (via richToDocx). The rest are
# either browser-only (PDF = jsPDF + html2canvas needs a real canvas) or not implemented
# as a headless export path.
FLUXSLATE_HEADLESS = {"docx"}


def have_pandoc() -> bool:
    return shutil.which("pandoc") is not None


def run_pandoc(fmt: str, src: Path, dst: Path) -> None:
    args = ["pandoc", str(src), "-o", str(dst)]
    if fmt == "pdf":
        args = ["pandoc", str(src), "--pdf-engine=xelatex", "-o", str(dst)]
    subprocess.run(args, check=True)


def run_self_consistency() -> tuple[int, str]:
    """Run the Node FluxSlate-side fidelity check. Returns (returncode, combined_output)."""
    proc = subprocess.run(
        ["node", str(NODE_CHECK)],
        capture_output=True,
        text=True,
    )
    return proc.returncode, (proc.stdout or "") + (proc.stderr or "")


def emit_fluxslate(fmt: str, dst: Path) -> None:
    """Emit FluxSlate's export for `fmt`, or raise if there is no headless path."""
    if fmt not in FLUXSLATE_HEADLESS:
        raise NotImplementedError(
            f"FluxSlate has no headless emitter for {fmt}: "
            + (
                "PDF export is browser-only (jsPDF + html2canvas need a real canvas/DOM)"
                if fmt == "pdf"
                else f"no headless {fmt} export path exists"
            )
        )
    # docx: use the Node bridge to write FluxSlate's actual .docx of the fixture.
    subprocess.run(["node", str(NODE_CHECK), "--emit-docx", str(dst)], check=True)


def diff_docx_structure(expected: Path, actual: Path) -> str:
    """Compare pandoc vs FluxSlate docx by size + presence of core structure."""
    if not expected.exists() or not actual.exists():
        return f"- docx: MISSING (pandoc={expected.exists()}, fluxslate={actual.exists()})"
    return (
        f"- docx: pandoc={expected.stat().st_size}B fluxslate={actual.stat().st_size}B "
        "(structural survival asserted by the Node self-consistency check above)"
    )


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--format", default="all", choices=("all", *FORMATS))
    parser.add_argument(
        "--self-only",
        action="store_true",
        help="Only run FluxSlate self-consistency; skip the pandoc cross-tool layer.",
    )
    args = parser.parse_args()

    if not FIXTURE.exists():
        print(f"fixture missing at {FIXTURE}", file=sys.stderr)
        return 2
    OUT.mkdir(parents=True, exist_ok=True)

    report: list[str] = ["# Export fidelity audit", "", f"Fixture: {FIXTURE.name}", ""]

    # ---- Layer A: FluxSlate self-consistency (always) -------------------------------
    report.append("## A. FluxSlate self-consistency (round-trip + DOCX structure)")
    rc, out = run_self_consistency()
    report.append("")
    report.append(out.rstrip())
    report.append("")
    report.append(f"Self-consistency exit code: {rc} ({'PASS' if rc == 0 else 'FAIL'})")
    report.append("")

    # ---- Layer B: cross-tool pandoc diff (gated) ------------------------------------
    report.append("## B. Cross-tool pandoc diff")
    pandoc_ok = have_pandoc()
    if args.self_only:
        report.append("- SKIPPED (--self-only).")
    elif not pandoc_ok:
        report.append(
            "- ENVIRONMENT-BLOCKED: pandoc is not installed on PATH, so the cross-tool "
            "reference diff cannot run here. Layer A still fully exercises the FluxSlate side."
        )
    else:
        formats = FORMATS if args.format == "all" else (args.format,)
        for fmt in formats:
            ext = "tex" if fmt == "latex" else fmt
            expected = OUT / f"pandoc.{ext}"
            actual = OUT / f"fluxslate.{ext}"
            try:
                run_pandoc(fmt, FIXTURE, expected)
            except subprocess.CalledProcessError as exc:
                report.append(f"- {fmt}: pandoc failed ({exc.returncode})")
                continue
            try:
                emit_fluxslate(fmt, actual)
            except NotImplementedError as exc:
                report.append(f"- {fmt}: GAP — {exc}")
                continue
            if fmt == "docx":
                report.append(diff_docx_structure(expected, actual))
            else:
                report.append(f"- {fmt}: pandoc emitted {expected.name}; FluxSlate side has no headless emitter")

    (OUT / "report.md").write_text("\n".join(report) + "\n", encoding="utf-8")
    print("\n".join(report))
    # The audit's pass/fail is the FluxSlate self-consistency result (Layer A).
    return rc


if __name__ == "__main__":
    sys.exit(main())
