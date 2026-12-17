import { getDeeplClient } from "#deepl/client.mjs";
import { FetchingError } from "#errors/i18nErrors.mjs";

/**
 * Creates a unified list of languages from the provided DeepL source and target language objects .
 *
 * @private
 * @param {Object} wrapped - The wrapped source- and target languages arrays.
 * @param {LanguageInput[]} wrapped.sourceLanguages - List of available source languages.
 * @param {LanguageInput[]} wrapped.targetLanguages - List of available target languages.
 * @returns {UnifiedLanguage[]} A unified array containing all unique languages with their support status.
 */
function createUnifiedLanguageList(wrapped) {
	const { sourceLanguages, targetLanguages } = wrapped;
	const unifiedMap = new Map();

	sourceLanguages.forEach((lang) => {
		const code = lang.code;
		unifiedMap.set(code, {
			code,
			name: lang.name,
			supportSource: true,
			supportTarget: false, // wird ggf im nächsten lauf true gesetzt
		});
	});

	targetLanguages.forEach((lang) => {
		const code = lang.code;

		if (unifiedMap.has(code)) {
			// sprache existiert schon -> target auf true setzen
			unifiedMap.get(code).supportTarget = true;
		} else {
			// reine zielsprache (sehr deepl spezifisch; pt-BR, etc.) -> neu anlegen
			unifiedMap.set(code, {
				code,
				name: lang.name,
				supportSource: false,
				supportTarget: true,
			});
		}
	});
	return Array.from(unifiedMap.values());
}

/**
 * Fetches the list of supported languages from DeepL Translate.
 *
 * @async
 * @param {import('#core/types.jsdoc.mjs').LanguageFetchOptions} langOptions - Options for fetching the language list from the translation provider.
 * @returns {Promise<UnifiedLanguage[]>} Fulfills with an array of unified languages.
 * @throws {import('#core/types.jsdoc.mjs').FetchingError} If the DeepL Translate API request fails or returns an invalid payload.
 */
export async function fetchLanguages(langOptions) {
	const providerConfig = {
		provider: langOptions.provider,
		apiKey: langOptions.apiKey,
		scopeId: langOptions.scope.id,
	};
	const client = await getDeeplClient(providerConfig);
	let sourceLanguages;
	let targetLanguages;

	try {
		sourceLanguages = await client.getSourceLanguages();
		targetLanguages = await client.getTargetLanguages();
	} catch (error) {
		throw new FetchingError(
			"DeeplLanguagesApi",
			`Failed to fetch supported languages from DeepL API.`,
			error
		);
	}
	return createUnifiedLanguageList({ sourceLanguages, targetLanguages });
}
