import { ValidationError } from "#errors/i18nErrors.mjs";
import getModuleId from "#utils/moduleId.mjs";

const moduleId = getModuleId(import.meta.filename);

/**
 * Normalizes a language code into the provider's canonical casing and format,
 * falling back to basic syntax sanitization (trimming and replacing underscores)
 * if the code is unsupported by the provider.
 *
 * @param {string} langCode - The input language code (e.g., "DE", "pt-br", or "zh_TW").
 * @param {"source" | "target"} type - Specifies whether the code is used as a source or target language.
 * @param {import('#core/types.jsdoc.mjs').UnifiedLanguage[]} fetchedLanguages - An array of unified provider languages.
 * @returns {{ originalValue: string, value: string, hasChanged: boolean }} An object containing the unmodified input, the resolved code, and a flag indicating if changes were applied.
 */
export function normalizeForProvider(langCode, type, fetchedLanguages) {
	if (!langCode) {
		return { originalValue: langCode, value: langCode, hasChanged: false };
	}

	// Nur syntaktische Bereinigung (Leerzeichen & Unterstrich); Groß-/Kleinschreibung bleibt!!
	const cleanedCode = langCode.trim().replaceAll("_", "-");
	const lowerCode = cleanedCode.toLowerCase();

	const matchesCode = (lang) => lang.code.toLowerCase() === lowerCode;
	const primaryFlag = type === "source" ? "supportSource" : "supportTarget";
	const fallbackFlag = type === "source" ? "supportTarget" : "supportSource";

	// 1. Priorität: Exakter Treffer in gewünschter Richtung (Provider gibt Schreibweise vor)
	// 2. Priorität: Treffer in der anderen Richtung (Provider gibt Schreibweise vor)
	const providerLang =
		fetchedLanguages.find((lang) => matchesCode(lang) && lang[primaryFlag]) ??
		fetchedLanguages.find((lang) => matchesCode(lang) && lang[fallbackFlag]);

	// 3. Priorität: Provider kennt den Code gar nicht -> Eingabe des Nutzers NICHT verfälschen!
	const finalValue = providerLang?.code ?? cleanedCode;

	return {
		originalValue: langCode,
		value: finalValue,
		hasChanged: finalValue !== langCode,
	};
}

/**
 * Sanitizes and standardizes raw language codes for internal system use.
 * Utilized by the Express middleware and the TranslationRegistry to transform
 * incoming request headers or database entries into clean, system-compliant locales.
 *
 * @param {string} isoCode - The raw ISO code to normalize (e.g., " DE ", "EN").
 * @returns {string} The trimmed and lowercased ISO code (e.g., "de", "en").
 * @throws {import('#core/types.jsdoc.mjs').ValidationError} If the provided input is missing or not a valid string.
 */
export function normalizeSystemIsoCode(isoCode) {
	if (!isoCode || typeof isoCode !== "string") {
		throw new ValidationError(
			moduleId,
			"The provided isoCode must be a non-empty string."
		);
	}
	return isoCode.trim().toLowerCase();
}
