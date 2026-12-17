import { normalizeForProvider } from "#coreUtils/languageNormalizer.mjs";

/**
 * Normalizes the provided target languages for a specific provider,
 * pairing each original input with its normalized format.
 *
 * @param {string[]} targetLangs - The ISO target language codes to check against (e.g., 'en-US').
 * @param {import('#core/types.jsdoc.mjs').UnifiedLanguage[]} fetchedLanguages - An array of unified languages.
 * @returns {Array<{originalValue: string, normalizedResult: {value: string, hasChanged: boolean}}>} An array of objects containing the original language value and its normalization result (including the normalized value and change status).
 */
export function normalizeTargets(targetLangs, fetchedLanguages) {
	const whiteSpaceOrComma = /\s*,\s*|\s+/;

	const uniqueTargets = [
		...new Set(
			targetLangs.flatMap((row) => row.split(whiteSpaceOrComma)).filter(Boolean)
		),
	];

	return uniqueTargets.map((lang) => ({
		originalValue: lang,
		normalizedResult: normalizeForProvider(lang, "target", fetchedLanguages),
	}));
}

/**
 * Normalizes the provided source language for a specific provider,
 * pairing the original input with its normalized format.
 *
 * @param {string} sourceLang - The ISO target language codes to check against (e.g., 'en-US').
 * @param {import('#core/types.jsdoc.mjs').UnifiedLanguage[]} fetchedLanguages - An array of unified languages.
 * @returns {{ originalValue: string, value: string, hasChanged: boolean }} A combined object containing the original value, the normalized value and the change status.
 */
export function normalizeSource(sourceLang, fetchedLanguages) {
	return normalizeForProvider(sourceLang, "source", fetchedLanguages);
}
