const languageNames = new Intl.DisplayNames(['en'], { type: 'language' });

/** English name for a Whisper language code, such as `hi` → `Hindi`. */
export function languageName(code: string | null): string | null {
  if (!code) return null;
  try {
    return languageNames.of(code) ?? code;
  } catch {
    return code;
  }
}
