export interface Language {
  code: string;
  name: string;
  /** BCP-47 tag for speech synthesis. */
  tts: string;
  rtl?: boolean;
}

export const LANGUAGES: Language[] = [
  { code: "es", name: "Spanish", tts: "es-ES" },
  { code: "ar", name: "Arabic", tts: "ar-SA", rtl: true },
  { code: "tr", name: "Turkish", tts: "tr-TR" },
  { code: "fr", name: "French", tts: "fr-FR" },
  { code: "de", name: "German", tts: "de-DE" },
  { code: "bg", name: "Bulgarian", tts: "bg-BG" },
  { code: "en", name: "English", tts: "en-GB" },
];

const BY_CODE = new Map(LANGUAGES.map((l) => [l.code, l]));

export function getLanguage(code: string): Language | undefined {
  return BY_CODE.get(code);
}

export function languageName(code: string): string {
  return BY_CODE.get(code)?.name ?? code;
}

export function isSupportedLanguage(code: unknown): code is string {
  return typeof code === "string" && BY_CODE.has(code);
}
