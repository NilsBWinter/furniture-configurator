import { createI18n } from 'vue-i18n';
import en from './en';
import de from './de';

export const locales = { en: 'English', de: 'Deutsch' } as const;
export type Locale = keyof typeof locales;

const LOCALE_KEY = 'furniture-configurator:locale';

/** The language saved in this browser, else the browser's language, else English */
function initialLocale(): Locale {
	if (typeof window === 'undefined') return 'en';
	const saved = window.localStorage.getItem(LOCALE_KEY);
	if (saved && saved in locales) return saved as Locale;
	return window.navigator.language.toLowerCase().startsWith('de') ? 'de' : 'en';
}

export const i18n = createI18n({
	legacy: false,
	locale: initialLocale(),
	fallbackLocale: 'en',
	messages: { en, de },
});

/** Translates a text outside of components (logic modules); in templates use `$t` */
export const t = i18n.global.t;

export function setLocale(locale: Locale): void {
	i18n.global.locale.value = locale;
	if (typeof window !== 'undefined') window.localStorage.setItem(LOCALE_KEY, locale);
	if (typeof document !== 'undefined') document.documentElement.lang = locale;
}
