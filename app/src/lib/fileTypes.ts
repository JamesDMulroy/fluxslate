import type { Language } from "../types";

const EXT_TO_LANG: Record<string, Language> = {
  ".txt": "plaintext",
  ".text": "plaintext",
  ".log": "plaintext",
  ".cfg": "plaintext",
  ".ini": "plaintext",
  ".conf": "plaintext",
  ".html": "html",
  ".htm": "html",
  ".xhtml": "html",
  ".svg": "html",
  ".css": "css",
  ".scss": "css",
  ".less": "css",
  ".js": "javascript",
  ".mjs": "javascript",
  ".cjs": "javascript",
  ".jsx": "javascript",
  ".ts": "typescript",
  ".tsx": "typescript",
  ".json": "json",
  ".jsonc": "json",
  ".md": "markdown",
  ".mdx": "markdown",
  ".markdown": "markdown",
  ".tex": "latex",
  ".latex": "latex",
  ".py": "python",
  ".pyw": "python",
  ".pyi": "python",
  ".xml": "xml",
  ".xsl": "xml",
  ".xslt": "xml",
  ".xsd": "xml",
  ".wsdl": "xml",
  ".plist": "xml",
  ".sql": "sql",
  ".yaml": "yaml",
  ".yml": "yaml",
  ".toml": "yaml",
  ".c": "cpp",
  ".h": "cpp",
  ".cpp": "cpp",
  ".cxx": "cpp",
  ".cc": "cpp",
  ".hpp": "cpp",
  ".hxx": "cpp",
  ".java": "java",
  ".cs": "csharp",
  ".kt": "kotlin",
  ".swift": "swift",
  ".sh": "bash",
  ".bash": "bash",
  ".zsh": "bash",
  ".Dockerfile": "dockerfile",
  ".dockerfile": "dockerfile",
  ".lua": "lua",
  ".groovy": "groovy",
  ".gradle": "groovy",
  ".rs": "rust",
  ".go": "go",
  ".php": "php",
  ".fxd": "fluxslate",
  ".fpd": "fluxslate",
  ".doc": "plaintext",
  ".docx": "plaintext",
};

export function detectLanguage(filePath: string): Language {
  const lower = filePath.toLowerCase();
  for (const [ext, lang] of Object.entries(EXT_TO_LANG)) {
    if (lower.endsWith(ext)) return lang;
  }
  return "plaintext";
}

export function getFileExtension(lang: Language): string {
  switch (lang) {
    case "html": return ".html";
    case "css": return ".css";
    case "javascript": return ".js";
    case "typescript": return ".ts";
    case "json": return ".json";
    case "markdown": return ".md";
    case "latex": return ".tex";
    case "python": return ".py";
    case "xml": return ".xml";
    case "sql": return ".sql";
    case "yaml": return ".yaml";
    case "cpp": return ".cpp";
    case "java": return ".java";
    case "csharp": return ".cs";
    case "kotlin": return ".kt";
    case "swift": return ".swift";
    case "bash": return ".sh";
    case "dockerfile": return "Dockerfile";
    case "lua": return ".lua";
    case "groovy": return ".groovy";
    case "rust": return ".rs";
    case "go": return ".go";
    case "php": return ".php";
    case "fluxslate": return ".fxd";
    default: return ".txt";
  }
}

/** Languages that support split-mode preview */
export function hasPreview(lang: Language): boolean {
  return lang === "html" || lang === "markdown" || lang === "latex" || lang === "css"
    || lang === "json" || lang === "xml" || lang === "javascript" || lang === "typescript";
}

export function getDialogFilters() {
  return [
    { name: "All Files", extensions: ["*"] },
    { name: "FluxSlate Document", extensions: ["fxd"] },
    { name: "Legacy FluxSlate Document", extensions: ["fpd"] },
    { name: "Text", extensions: ["txt", "text", "log"] },
    { name: "Word Document", extensions: ["docx", "doc"] },
    { name: "HTML", extensions: ["html", "htm", "xhtml"] },
    { name: "CSS", extensions: ["css", "scss", "less"] },
    { name: "JavaScript", extensions: ["js", "jsx", "mjs", "cjs"] },
    { name: "TypeScript", extensions: ["ts", "tsx"] },
    { name: "JSON", extensions: ["json", "jsonc"] },
    { name: "Markdown", extensions: ["md", "mdx", "markdown"] },
    { name: "LaTeX", extensions: ["tex", "latex"] },
    { name: "Python", extensions: ["py", "pyw", "pyi"] },
    { name: "XML", extensions: ["xml", "xsl", "xslt", "xsd"] },
    { name: "SQL", extensions: ["sql"] },
    { name: "YAML", extensions: ["yaml", "yml", "toml"] },
    { name: "C/C++", extensions: ["c", "h", "cpp", "cxx", "cc", "hpp"] },
    { name: "Java", extensions: ["java"] },
    { name: "Rust", extensions: ["rs"] },
    { name: "Go", extensions: ["go"] },
    { name: "PHP", extensions: ["php"] },
  ];
}

export function isDocxPath(path: string): boolean {
  const lower = path.toLowerCase();
  return lower.endsWith(".docx") || lower.endsWith(".doc");
}

export function isNativeFluxDocumentPath(path: string): boolean {
  return path.toLowerCase().endsWith(".fxd");
}

export function isLegacyFluxDocumentPath(path: string): boolean {
  return path.toLowerCase().endsWith(".fpd");
}

export function isAnyFluxDocumentPath(path: string): boolean {
  const lower = path.toLowerCase();
  return lower.endsWith(".fxd") || lower.endsWith(".fpd");
}

export function filenameFromPath(filePath: string): string {
  const sep = filePath.includes("\\") ? "\\" : "/";
  return filePath.split(sep).pop() ?? filePath;
}
