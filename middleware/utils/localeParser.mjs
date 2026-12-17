// Matcht BCP-47 Codes wie "de", "en-US", "zh-Hant", "es-419" (case-insensitive)
const ACCEPT_LANGUAGE_REGEX =
	/([a-z]{2,3}(?:-[a-z0-9]{2,4})*)(?:\s*;\s*q=(1(?:\.0{1,3})?|0(?:\.[0-9]{1,3})?))?/gi;

export const localeParser = {
	/**
	 * Parses the Accept-Language header and returns an array of ISO codes sorted by user preference.
	 *
	 * @param {string|undefined} rawHeader - The raw header string from `req.headers["accept-language"]`
	 * @returns {string[]} Array of ISO codes sorted by quality value descending (e.g., `['de-CH', 'de', 'en-US']`)
	 */
	getAcceptedLanguagesSortedByUserPreference(rawHeader) {
		if (!rawHeader || typeof rawHeader !== "string") return [];

		const parsedLanguages = [];

		// matchAll liefert direkt Capture-Groups für Code (Index 1) und Quality (Index 2)
		for (const match of rawHeader.matchAll(ACCEPT_LANGUAGE_REGEX)) {
			const code = match[1];
			const quality = match[2] !== undefined ? parseFloat(match[2]) : 1.0;

			// Laut HTTP-Spec bedeutet q=0, dass die Sprache explizit abgelehnt wird
			if (quality > 0) {
				parsedLanguages.push({ code, quality });
			}
		}

		parsedLanguages.sort((a, b) => b.quality - a.quality);

		return parsedLanguages.map((lang) => lang.code);
	},
};
