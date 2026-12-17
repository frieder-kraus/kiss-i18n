import { FetchingError } from "#errors/i18nErrors.mjs";
import { getGoogleClient } from "#google/client.mjs";
import { getSystemLanguage } from "#translatorUtils/systemLanguage.mjs";

/**
 * Fetches the list of supported languages from Google Cloud Translation API v2.
 *
 * @note Why API v2 instead of v3?
 * Google Cloud Translation v3 dropped support for simple API keys, forcing the use of
 * complex Service Account/IAM configurations, and requires a strict Project ID path
 * for every single request. Since this application only requires standard text translation,
 * v2 offers an identical price tier (including the 500k free character monthly limit)
 * while maintaining a lightweight plug-and-play setup.
 *
 * @note Why supportSource and supportTarget are manually forced to true:
 * The legacy v2 API response only contains the language `code` and `name`. The granular
 * capability flags (`supportSource`, `supportTarget`) were introduced in v3. However,
 * in Google Translate v2, every listed language is guaranteed to be fully bidirectional
 * (supported as both source and target). To maintain data schema parity with other
 * modern providers (like AWS SDK v3) across our client registry, we enrich the returned
 * objects manually.
 *
 * @async
 * @param {import('#core/types.jsdoc.mjs').LanguageFetchOptions} langOptions - Options for fetching the language list from the translation provider.
 * @returns {Promise<import('#core/types.jsdoc.mjs').UnifiedLanguage[]>} Fulfills with an array of unified languages supported by AWS.
 * @throws {import('#core/types.jsdoc.mjs').FetchingError} If the AWS Translate API request fails or returns an invalid payload.
 */
export async function fetchLanguages(langOptions) {
	const providerConfig = {
		provider: langOptions.provider,
		apiKey: langOptions.apiKey,
		scopeId: langOptions.scope.id,
	};
	const client = await getGoogleClient(providerConfig);
	const sysLang = getSystemLanguage();

	try {
		const [languages] = await client.getLanguages(sysLang);
		return languages.map((lang) => ({
			code: lang.code,
			name: lang.name,
			supportSource: true,
			supportTarget: true,
		}));
	} catch (error) {
		throw new FetchingError(
			"GoogleLanguagesApi",
			"Failed to fetch supported languages from Google Cloud Translation v2 API.",
			error
		);
	}
}
