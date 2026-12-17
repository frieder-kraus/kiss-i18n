/**
 * Evaluates the combination of language arguments and determines the CLI execution path.
 *
 * @param {import('#core/types.jsdoc.mjs').ParsedCliValues} values - Represents the parsed command-line argument values provided by the user
 * when running the language fetch script.
 * @param {string} [values.provider] - The chosen translation provider (deepl, google, aws, libretranslate).
 * @param {string} [values.sourceLang] - The specified source language code.
 * @param {string[]} [values.targetLangs] - The array of specified target language codes.
 * @returns {import('#core/types.jsdoc.mjs').LanguageDecisions} An object mapping out which resolution logic to execute.
 */
export function evaluateLanguageArguments(values) {
	const hasProvider = Boolean(values.provider);
	const hasSourceLang = Boolean(values.sourceLang);
	const hasTargetLangs =
		Array.isArray(values.targetLangs) && values.targetLangs.length > 0;

	// nur wenn BEIDES gesetzt ist, müssen die CLI eingaben verglichen werden
	const validateCombination = hasProvider && hasSourceLang && hasTargetLangs;

	// in allen anderen gültigen fällen (nur provider, nur source oder nur targets): masterlist anzeigen
	const showMasterList = hasProvider && !validateCombination;

	const decisions = {
		showMasterList,
		validateCombination,
	};

	return { decisions };
}
