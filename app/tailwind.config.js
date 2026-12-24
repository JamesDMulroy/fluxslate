/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        fp: {
          bg: "var(--fp-bg)",
          "bg-secondary": "var(--fp-bg-secondary)",
          "bg-tertiary": "var(--fp-bg-tertiary)",
          surface: "var(--fp-surface)",
          border: "var(--fp-border)",
          text: "var(--fp-text)",
          "text-secondary": "var(--fp-text-secondary)",
          "text-muted": "var(--fp-text-muted)",
          accent: "var(--fp-accent)",
          "accent-hover": "var(--fp-accent-hover)",
          "accent-glow": "var(--fp-accent-glow)",
          "accent-soft": "var(--fp-accent-soft)",
          "accent-strong": "var(--fp-accent-strong)",
        },
      },
      fontFamily: {
        mono: [
          "Cascadia Code",
          "JetBrains Mono",
          "Fira Code",
          "Consolas",
          "Monaco",
          "monospace",
        ],
        sans: ["Segoe UI", "system-ui", "-apple-system", "sans-serif"],
      },
    },
  },
  plugins: [],
};
