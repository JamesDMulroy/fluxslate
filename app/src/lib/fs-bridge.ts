import { invoke, isTauri } from "./safeTauri";
import { decodeBytes, encodeText, type TextEncoding } from "./encoding";

export interface FsTreeNode {
  children?: FsTreeNode[];
  isDirectory: boolean;
  name: string;
  path: string;
}

const normalizePath = (value: string) => value.replaceAll("\\", "/");

const assertTauri = () => {
  if (!isTauri()) {
    throw new Error("FluxSlate Phase 2 local workspace requires the Tauri desktop runtime.");
  }
};

export const listWorkspaceTree = async (rootPath: string): Promise<FsTreeNode[]> => {
  assertTauri();
  const result = await invoke<FsTreeNode[]>("fs_list_tree", { rootPath: normalizePath(rootPath) });
  return result.map((entry) => ({
    ...entry,
    path: normalizePath(entry.path),
    children: entry.children?.map((child) => ({
      ...child,
      path: normalizePath(child.path),
      children: child.children,
    })),
  }));
};

export const readTextFile = async (path: string): Promise<string> => {
  assertTauri();
  return invoke<string>("fs_read_file", { path: normalizePath(path) });
};

/**
 * Size-gated read for corpus building (Find-in-files). The backend stats the file
 * and returns `null` if it exceeds `maxBytes` — so an oversized file is skipped
 * WITHOUT being read into memory, rather than read-then-discarded on the JS side.
 */
export const readTextFileCapped = async (path: string, maxBytes: number): Promise<string | null> => {
  assertTauri();
  return invoke<string | null>("fs_read_file_capped", { path: normalizePath(path), maxBytes });
};

/**
 * Read a file as raw bytes and decode it, detecting UTF-8 / UTF-8 BOM /
 * UTF-16 LE / BE from the BOM (UTF-8 fallback). Returns the detected encoding
 * label alongside the text so the tab can show it and re-use it on save.
 */
export const readTextFileWithEncoding = async (
  path: string,
): Promise<{ text: string; encoding: TextEncoding }> => {
  assertTauri();
  const bytes = await invoke<number[]>("fs_read_file_bytes", { path: normalizePath(path) });
  return decodeBytes(new Uint8Array(bytes));
};

/**
 * Write text in the tab's chosen encoding. Plain UTF-8 stays on the original
 * string command; every other encoding is encoded to bytes (BOM included)
 * here and sent through the raw-bytes command.
 */
export const writeTextFile = async (
  path: string,
  contents: string,
  encoding: TextEncoding = "utf-8",
): Promise<void> => {
  assertTauri();
  if (encoding === "utf-8") {
    await invoke("fs_write_file", { path: normalizePath(path), contents });
    return;
  }
  await invoke("fs_write_file_bytes", {
    path: normalizePath(path),
    contents: Array.from(encodeText(contents, encoding)),
  });
};

export const createDirectory = async (path: string): Promise<void> => {
  assertTauri();
  await invoke("fs_create_dir", { path: normalizePath(path) });
};

export const movePath = async (sourcePath: string, destinationPath: string): Promise<void> => {
  assertTauri();
  await invoke("fs_move_path", {
    destinationPath: normalizePath(destinationPath),
    sourcePath: normalizePath(sourcePath),
  });
};

export const deletePath = async (path: string): Promise<void> => {
  assertTauri();
  await invoke("fs_delete_path", { path: normalizePath(path) });
};
