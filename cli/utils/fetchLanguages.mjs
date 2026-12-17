import { getCachedLanguages } from "#cliUtils/cacheHelper.mjs";
import { getLanguages } from "#translators/translatorFactory.mjs";

/**
 * Queries all supported source languages from the specified provider.
 * @param {import('#core/types.jsdoc.mjs').LanguageFetchOptions} langOptions - Options for fetching the language list from an external translation provider.
 * @param {string} [moduleId="FetchLanguages"] - The identifier for scoped logging or the calling module's ID for context in error logs.
 * @returns {Promise<import('#core/types.jsdoc.mjs').UnifiedLanguage[]>} Fulfills with an array of unified languages.
 */
export async function getListOfLanguages(langOptions) {
	return getCachedLanguages(langOptions, async () => {
		const response = await getLanguages(langOptions);
		return response;
	});
}
