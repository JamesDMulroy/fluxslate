// Node-runnable FluxSlate-side export-fidelity check (replaces the run_fluxslate stub).
//
// Runs the real FluxSlate transforms — the markdown round-trip (marked/turndown) and the
// DOCX exporter (docx lib) — over a controlled fixture and reports what survives, with a
// non-zero exit on failure. No browser/DOM; pure Node.
//
// The app's libs are TypeScript with extensionless, bundler-style imports and their deps
// live in app/node_modules, so raw `node file.ts` can't resolve them. We bundle the entry
// with esbuild (already present via vite) into a throwaway ESM module and import that. No
// new dependency is added.
//
// Usage:
//   node scripts/audit/fidelity/fidelity_check.mjs
//   node scripts/audit/fidelity/fidelity_check.mjs --emit-docx <path.docx>   (bridge for
//        the pandoc cross-tool diff in run_audit.py; writes FluxSlate's .docx of the fixture)
//
// Exit codes: 0 = self-consistency held, 1 = a fidelity check failed, 2 = harness error.
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, resolve } from "node:path";
import { writeFile, mkdir, rm } from "node:fs/promises";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..", "..", "..");
const APP = resolve(ROOT, "app");
const ENTRY = resolve(APP, "src", "lib", "exportFidelity.ts");
const ESBUILD = pathToFileURL(resolve(APP, "node_modules", "esbuild", "lib", "main.js")).href;
const TMP = resolve(ROOT, ".tmp", "fidelity");

async function loadEntry() {
  const esbuildNs = await import(ESBUILD);
  const esbuild = esbuildNs.build ? esbuildNs : esbuildNs.default;
  await mkdir(TMP, { recursive: true });
  const outfile = resolve(TMP, `bundle-${process.pid}.mjs`);
  await esbuild.build({
    entryPoints: [ENTRY],
    absWorkingDir: APP, // resolve node_modules from the app tree
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node20",
    outfile,
    logLevel: "silent",
  });
  const mod = await import(pathToFileURL(outfile).href);
  return { mod, cleanup: () => rm(outfile, { force: true }) };
}

async function main() {
  const argv = process.argv.slice(2);
  const emitIdx = argv.indexOf("--emit-docx");

  let loaded;
  try {
    loaded = await loadEntry();
  } catch (err) {
    console.error("Failed to bundle/load exportFidelity.ts via esbuild:");
    console.error(String(err?.stack ?? err));
    return 2;
  }
  const { mod, cleanup } = loaded;

  try {
    if (emitIdx !== -1) {
      const out = argv[emitIdx + 1];
      if (!out) {
        console.error("--emit-docx requires a path argument");
        return 2;
      }
      const buffer = await mod.buildFixtureDocxBuffer();
      await writeFile(out, buffer);
      console.log(`Wrote FluxSlate fixture docx: ${out} (${buffer.length} bytes)`);
      return 0;
    }

    const audit = await mod.runFidelityAudit();
    console.log(audit.lines.join("\n"));
    if (!audit.ok) {
      console.error("\nSELF-CONSISTENCY FAILED — see FAIL lines above.");
      return 1;
    }
    return 0;
  } finally {
    await cleanup();
  }
}

main().then(
  (code) => process.exit(code),
  (err) => {
    console.error(String(err?.stack ?? err));
    process.exit(2);
  }
);
