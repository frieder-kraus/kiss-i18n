function decodeHtmlEntities(text) {
	const entities = {
		"&amp;": "&",
		"&lt;": "<",
		"&gt;": ">",
		"&quot;": '"',
		"&#39;": "'",
		"&#x27;": "'",
		"&apos;": "'",
	};

	return text.replace(
		/&(?:amp|lt|gt|quot|#39|#x27|apos);/g,
		(match) => entities[match] || match
	);
}

/**
 * Wraps interpolation placeholders in `<span translate="no">` tags to prevent
 * translation engines from translating variable names while preserving their
 * grammatical position in the target sentence.
 *
 * Compatible with all supported translation providers when HTML mode is enabled:
 * - **AWS Translate**: Natively respects `translate="no"` without extra flags.
 * - **DeepL**: Requires `{ tagHandling: "html" }`.
 * - **Google Cloud Translate v2**: Requires `{ format: "html" }`.
 * - **LibreTranslate**: Requires `format: "html"` in the request payload.
 *
 * Returns the original text unchanged if either `prefix` or `suffix` is empty or omitted.
 *
 * @param {string} text - The source text containing interpolation placeholders (e.g., `"Hello {{name}}"`).
 * @param {string} prefix - The opening delimiter of the placeholder (e.g., `"{{"`).
 * @param {string} suffix - The closing delimiter of the placeholder (e.g., `"}}"`).
 * @returns {string} The masked text ready for HTML-aware translation (e.g., `'Hello <span translate="no">{{name}}</span>'`).
 */
export function maskPlaceholders(text, prefix, suffix) {
	if (typeof text !== "string" || !prefix.trim() || !suffix.trim()) {
		return text;
	}

	const esc = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	const regex = new RegExp(`${esc(prefix)}(.*?)${esc(suffix)}`, "g");

	return text.replace(regex, (match) => `<span translate="no">${match}</span>`);
}

/**
 * Restores masked interpolation placeholders by removing the `<span translate="no">`
 * wrapper tags after translation.
 *
 * @param {string} translatedText - The translated text returned by the provider.
 * @param {string} prefix - The opening delimiter used during masking (e.g., `"{{"`).
 * @param {string} suffix - The closing delimiter used during masking (e.g., `"}}"`).
 * @returns {string} The clean translated text with original placeholders restored.
 */
export function unmaskPlaceholders(translatedText, prefix, suffix) {
	if (typeof translatedText !== "string" || !prefix.trim() || !suffix.trim()) {
		return translatedText;
	}

	const esc = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	const regex = new RegExp(
		`<span translate="no">(${esc(prefix)}.*?${esc(suffix)})<\\/span>`,
		"gi"
	);

	const unmasked = translatedText.replace(regex, "$1");
	return decodeHtmlEntities(unmasked);
}
