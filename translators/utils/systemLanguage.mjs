/**
 * Detects the system language from environment variables or the Intl API.
 * Falls back to `'en'` if no language can be determined.
 *
 * @returns {string} The two-letter ISO 639-1 language code in lowercase (e.g., `'en'`, `'de'`).
 */
export function getSystemLanguage() {
	const env = process.env;
	const langEnv = env.LC_ALL || env.LC_MESSAGES || env.LANG || env.LANGUAGE;

	if (langEnv && langEnv !== "C") {
		return langEnv.split(/[._-]/)[0].toLowerCase();
	}

	if (typeof Intl !== "undefined" && Intl.DateTimeFormat) {
		const locale = new Intl.DateTimeFormat().resolvedOptions().locale;
		if (locale) return locale.split("-")[0].toLowerCase();
	}

	return "en";
}
