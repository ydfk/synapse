const languages = {
  vue: () => import("shiki/langs/vue.mjs"),
  javascript: () => import("shiki/langs/javascript.mjs"),
  typescript: () => import("shiki/langs/typescript.mjs"),
  go: () => import("shiki/langs/go.mjs"),
  java: () => import("shiki/langs/java.mjs"),
  csharp: () => import("shiki/langs/csharp.mjs"),
  sql: () => import("shiki/langs/sql.mjs"),
};
type Language = keyof typeof languages;
const aliases: Record<string, Language> = {
  js: "javascript",
  ts: "typescript",
  "c#": "csharp",
  cs: "csharp",
  golang: "go",
};
async function init() {
  const [{ createHighlighterCore }, { createJavaScriptRegexEngine }] = await Promise.all([
    import("shiki/core"),
    import("shiki/engine/javascript"),
  ]);
  return createHighlighterCore({
    engine: createJavaScriptRegexEngine(),
    themes: [import("shiki/themes/github-light.mjs"), import("shiki/themes/github-dark.mjs")],
    langs: [],
  });
}
let highlighter: ReturnType<typeof init> | undefined;
export async function highlight(code: string, language: string, dark: boolean) {
  const lang = aliases[language] ?? language;
  if (!Object.prototype.hasOwnProperty.call(languages, lang)) return null;
  const core = await (highlighter ??= init());
  if (!core.getLoadedLanguages().includes(lang))
    await core.loadLanguage(languages[lang as Language]());
  return core.codeToTokens(code, { lang, theme: dark ? "github-dark" : "github-light" }).tokens;
}
