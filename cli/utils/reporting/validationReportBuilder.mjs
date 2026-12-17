/**
 * Searches the available provider languages for codes that share the same base language
 * (prefix before the hyphen) as the requested code and are supported for the specified
 * direction (`source` or `target`).
 *
 * @param {import('#core/types.jsdoc.mjs').UnifiedLanguage[]} fetchedLanguages - An array of unified provider languages.
 * @param {string} langNorm - Sanitized (potentially mixed-case) language code (e.g., "DE-ch" or "en").
 * @param {"source" | "target"} type - Specifies whether to filter for source or target languages.
 * @returns {import('#core/types.jsdoc.mjs').UnifiedLanguage[]} An array of matching provider language objects (empty if none are found).
 */
function findMatchingCodes(fetchedLanguages, langNorm, type) {
	// lokaler suchschlüssel -> muss case-insensitive sein, da langNorm bei nicht-treffern (in languageNormalizer.normalizeForProvider)
	// gemischt geschrieben sein kann (z.B. "DE-ch")
	const baseLangNorm = langNorm.split("-")[0].toLowerCase();

	const supportFlag =
		type === "source"
			? "supportSource"
			: type === "target"
				? "supportTarget"
				: null;

	if (!supportFlag) return [];

	return fetchedLanguages.filter((lang) => {
		const currentBaseLang = lang.code.split("-")[0].toLowerCase();
		return currentBaseLang === baseLangNorm && Boolean(lang[supportFlag]);
	});
}

/**
 * Generates a formatted "Did you mean" hint for error messages when alternative
 * regional or base language codes exist for the provider.
 *
 * @param {import('#core/types.jsdoc.mjs').UnifiedLanguage[]} fetchedLanguages - An array of unified provider languages.
 * @param {string} langNorm - Sanitized language code for which no exact match was found.
 * @param {"source" | "target"} type - Specifies whether suggestions are needed for a source or target language.
 * @returns {string} A formatted hint string (including a leading space) or an empty string `""` if no alternatives exist.
 */
function getLanguageHint(fetchedLanguages, langNorm, type) {
	const matchingCodes = findMatchingCodes(fetchedLanguages, langNorm, type);
	if (matchingCodes.length === 0) return "";
	const codes = matchingCodes.map((l) => l.code ?? l);
	return `Did you mean: ${codes.join(", ")}?`;
}

function createSourceReport(provider, normalizedSource, fetchedLanguages) {
	const sourceLang = normalizedSource.originalValue;
	const sourceLangNorm = normalizedSource.value;
	const hasChanged = normalizedSource.hasChanged;

	const isSupportedLanguage = fetchedLanguages?.some((lang) => {
		return lang.code === sourceLangNorm && lang.supportSource;
	});

	const sourceReport = {};

	sourceReport.originalValue = sourceLang;
	sourceReport.normalizedValue = sourceLangNorm;
	sourceReport.isSupported = isSupportedLanguage;
	sourceReport.reasonNotFound = !isSupportedLanguage
		? `${provider} does not support a source language with code ${sourceLang}. ${getLanguageHint(fetchedLanguages, sourceLangNorm, "source")}`
		: null;
	sourceReport.hasChanged = hasChanged;
	sourceReport.reasonHasChanged = hasChanged
		? `Source language code auto-corrected from "${sourceLang}" to "${sourceLangNorm}".`
		: null;

	return sourceReport;
}

function createTargetsReport(provider, normalizedTargets, fetchedLanguages) {
	const targetLangs = [];

	for (const target of normalizedTargets) {
		const targetReport = {};

		const targetLang = target.originalValue;
		const targetLangNorm = target.normalizedResult.value;
		const isSupportedLanguage = fetchedLanguages?.some((lang) => {
			return lang.code === targetLangNorm && lang.supportTarget;
		});

		targetReport.originalValue = targetLang;
		targetReport.normalizedValue = targetLangNorm;
		targetReport.isSupported = isSupportedLanguage;
		targetReport.reasonNotFound = !isSupportedLanguage
			? `${provider} does not support a target language with code ${targetLang}. ${getLanguageHint(fetchedLanguages, targetLangNorm, "target")}`
			: null;
		targetReport.hasChanged = target.normalizedResult.hasChanged;
		targetReport.reasonHasChanged = targetReport.hasChanged
			? `Target language code auto-corrected from "${targetLang}" to "${targetLangNorm}".`
			: null;

		targetLangs.push(targetReport);
	}
	return targetLangs;
}

function createCollisonReport(provider, validationReport) {
	// *** IDENTISCH-CHECK ***
	if (validationReport.sourceLang && validationReport.targetLangs) {
		// suche: stimmt eine targetLanguage mit der sourceLanguage überein
		const targetCollision = validationReport.targetLangs.find(
			(targetReport) =>
				targetReport.normalizedValue ===
				validationReport.sourceLang.normalizedValue
		);

		if (targetCollision)
			return {
				sourceOriginalValue: validationReport.sourceLang.originalValue,
				sourceNormalizedValue: validationReport.sourceLang.normalizedValue,
				targetOriginalValue: targetCollision.originalValue,
				targetNormalizedValue: targetCollision.normalizedValue,
				collisionReason: `Invalid translation pair for "${validationReport.sourceLang.originalValue}": Source and target language normalize to the same ISO code ("${targetCollision.normalizedValue}").`,
			};
	}
}
/**
 * Generates a combined validation report for the normalized source and target languages,
 * checking compatibility with the specified provider and identifying potential conflicts.
 *
 * @param {Object} wrapped - The wrapped properties.
 * @param {'aws' | 'deepl' | 'google' | 'libretranslate' | string} wrapped.provider - The translation service provider (e.g., 'aws', 'deepl', 'google', 'libretranslate').
 * @param {{ originalValue: string, value: string, hasChanged: boolean }} wrapped.normalizedSource - The normalized source language code value and its change status.
 * @param {Array<{ originalValue: string, value: string, hasChanged: boolean }>} wrapped.normalizedTargets - An array of normalized target language code values and their change statuses.
 * @param {import('#core/types.jsdoc.mjs').UnifiedLanguage[]} wrapped.fetchedLanguages - The array of unified language objects retrieved from a provider.
 * @returns {import('#core/types.jsdoc.mjs').ValidationReport} A structured report containing the validation outcomes for source language, all target languages, and details regarding any conflicts between them.
 */
export function createCombinedValidationReport(wrapped) {
	const { provider, normalizedSource, normalizedTargets, fetchedLanguages } =
		wrapped;

	/** @type {import('#core/types.jsdoc.mjs').ValidationReport} */
	const validationReport = {};

	validationReport.sourceLang = createSourceReport(
		provider,
		normalizedSource,
		fetchedLanguages
	);

	validationReport.targetLangs = createTargetsReport(
		provider,
		normalizedTargets,
		fetchedLanguages
	);

	validationReport.sourceTargetCollision = createCollisonReport(
		provider,
		validationReport
	);

	return { validationReport };
}
