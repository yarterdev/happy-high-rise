import { en, type LocaleKey } from "../locales/en";
import { es } from "../locales/es";
import { fr } from "../locales/fr";

export type SupportedLanguage = "en" | "es" | "fr";
export type { LocaleKey };

const DICTS: Record<SupportedLanguage, Record<LocaleKey, string>> = {
  en,
  es,
  fr,
};

type LanguageListener = (lang: SupportedLanguage) => void;

export function detectBrowserLanguage(): SupportedLanguage {
  if (typeof navigator === "undefined") return "en";
  const candidates =
    Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : [navigator.language || "en"];

  for (const tag of candidates) {
    const code = tag.toLowerCase().slice(0, 2);
    if (code === "es") return "es";
    if (code === "fr") return "fr";
    if (code === "en") return "en";
  }
  return "en";
}

class I18nService {
  private currentLang: SupportedLanguage = detectBrowserLanguage();
  private readonly listeners = new Set<LanguageListener>();

  public getLanguage(): SupportedLanguage {
    return this.currentLang;
  }

  public setLanguage(lang: SupportedLanguage, emit = true): void {
    const next: SupportedLanguage = lang === "es" || lang === "fr" ? lang : "en";
    if (next === this.currentLang) return;
    this.currentLang = next;
    if (typeof document !== "undefined") {
      document.documentElement.lang = next;
    }
    if (emit) {
      for (const listener of this.listeners) {
        listener(next);
      }
    }
  }

  /**
   * Subscribes to live language changes; ALWAYS returns an unsubscribe() function.
   */
  public onLanguageChanged(listener: LanguageListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public t(key: LocaleKey, params?: Record<string, string | number>): string {
    const template = DICTS[this.currentLang][key] ?? DICTS.en[key] ?? key;
    if (!params) return template;
    return template.replace(/\{(\w+)\}/g, (_match, name: string) => {
      const value = params[name];
      return value === undefined ? `{${name}}` : String(value);
    });
  }
}

export const I18n = new I18nService();
export function t(key: LocaleKey, params?: Record<string, string | number>): string {
  return I18n.t(key, params);
}
