// Typed companion to tailwind.config.js.
//
// designTokens.test.ts imports the runtime JS config to assert that every
// `fp.*` design token is wired to a real CSS variable. Under this app's strict
// tsconfig (allowJs is off), importing a plain `.js` module yields TS7016
// ("implicitly has an 'any' type"). Rather than weaken tsconfig or fall back to
// an untyped `declare module "*.js"`, this file gives the config an exact type
// that exposes `theme.extend.colors.fp` as a concrete record for the test's
// reads. Every field type below is a valid tailwindcss `Config` value, so the
// test's `{ ...tailwindConfig, content: [...] }` spread still type-checks when
// handed to the PostCSS plugin. Keep this shape in sync with tailwind.config.js.

interface FluxSlateTailwindConfig {
  content: string[];
  darkMode: "class";
  theme: {
    extend: {
      colors: {
        fp: Record<string, string>;
      };
      fontFamily: {
        mono: string[];
        sans: string[];
      };
    };
  };
  plugins: [];
}

declare const config: FluxSlateTailwindConfig;

export default config;
