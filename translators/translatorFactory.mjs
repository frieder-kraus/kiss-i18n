import { UnsupportedProviderError } from "#errors/i18nErrors.mjs";

// Map der Pfade für den dynamischen Import der Module
const PROVIDER_MODULES = {
	deepl: {
		languages: () => import("#translators/deepl/languages.mjs"),
		translator: () => import("#translators/deepl/translator.mjs"),
	},
	aws: {
		languages: () => import("#translators/amazon/languages.mjs"),
		translator: () => import("#translators/amazon/translator.mjs"),
	},
	libretranslate: {
		languages: () => import("#translators/libreTranslate/languages.mjs"),
		translator: () => import("#translators/libreTranslate/translator.mjs"),
	},
	google: {
		languages: () => import("#translators/google/languages.mjs"),
		translator: () => import("#translators/google/translator.mjs"),
	},
};

/**
 * Dynamically imports and returns the requested provider module based on the type.
 *
 * @private
 * @async
 * @param {string} provider - The name of the translation provider (e.g., 'deepl', 'aws').
 * @param {"languages"|"translator"} type - The architectural module type to load:
 *   - `"languages"`: Resolves to the module managing supported source/target languages.
 *   - `"translator"`: Resolves to the module executing the actual text translations.
 * @param {string} moduleId - The identifier of the calling module for error tracking.
 * @returns {Promise<Object>} Fulfills with the dynamically loaded ES module instance.
 * @throws {import('#core/types.jsdoc.mjs').UnsupportedProviderError} If the specified provider is not registered in the factory.
 */
async function loadProviderModule(provider, type, moduleId) {
	const normalizedProvider = provider?.toLowerCase();
	const providerConfig = PROVIDER_MODULES[normalizedProvider];

	if (!providerConfig) {
		throw new UnsupportedProviderError(
			moduleId,
			`Unsupported translation provider requested: "${provider}". Supported providers are: ${Object.keys(PROVIDER_MODULES).join(", ")}`
		);
	}

	return await providerConfig[type]();
}

/**
 * Dynamically resolves the provider and fetches the supported languages.
 *
 * @async
 * @param {import('#core/types.jsdoc.mjs').LanguageFetchOptions} langOptions - Options for fetching the language list from an external translation provider.
 * @returns {Promise<import('#core/types.jsdoc.mjs').UnifiedLanguage[]>} Fulfills with an array of unified languages.
 * @throws {import('#core/types.jsdoc.mjs').FetchingError} If the provider is unknown or the request fails.
 */
export async function getLanguages(langOptions) {
	const module = await loadProviderModule(
		langOptions.provider,
		"languages",
		"TranslatorFactory"
	);
	return await module.fetchLanguages(langOptions);
}

/**
 * Dynamically resolves the provider and executes the translation request.
 *
 * @async
 * @param {import('#core/types.jsdoc.mjs').TranslationFetchOptions} translateOptions - Options for fetching translations from an external translation provider.
 * @param {import('#core/types.jsdoc.mjs').TranslationPayload} payload - The Payload containing the source text(s) and language codes required for a translation request.
 * @param {string[]} payload.sourceText - The source text or list of texts to be translated.
 * @param {string} payload.sourceLanguageCode - The language code of the source text (e.g., "de").
 * @param {string} payload.targetLanguageCode - The target language code for the translation (e.g., "en").
 * @param {Object} [vendorOptions] - Optional vendor-specific settings.
 * @returns {Promise<import('#core/types.jsdoc.mjs').UnifiedTranslationResult | import('#core/types.jsdoc.mjs').UnifiedTranslationResult[]>} The unified translation result(s).
 * @throws {import('#core/types.jsdoc.mjs').UnsupportedProviderError} If the provider is unknown or not supported by the factory.
 * @throws {import('#core/types.jsdoc.mjs').FetchingError} If the resolved provider's API request fails during execution.
 */
export async function translate(translateOptions, payload, vendorOptions = {}) {
	const module = await loadProviderModule(
		translateOptions.provider,
		"translator",
		"TranslatorFactory"
	);
	return await module.fetchTranslation(
		translateOptions,
		payload,
		vendorOptions,
		`${translateOptions.provider}TranslationApi`
	);
}
