import { FetchingError } from "#errors/i18nErrors.mjs";
import { getLibreTranslateClient } from "#libreTranslate/client.mjs";

/**
 * Creates a unified list of languages from the raw LibreTranslate API data.
 * It determines cross-directional source and target support capabilities
 * and strips out the raw, asymmetrical 'targets' mapping array.
 *
 * @private
 * @param {Object} wrapped - Container object holding the raw language data.
 * @param {Object[]} wrapped.languages - Raw list of available LibreTranslate language objects.
 * @returns {Object[]} A unified array containing normalized language metadata with support flags.
 */
function createUnifiedLanguageList(wrapped) {
	const { languages } = wrapped;
	// erst mal alle sprachen sammeln, die als ziele in den targets listen existieren
	const allValidTargets = new Set();

	languages.forEach((lang) => {
		if (Array.isArray(lang.targets)) {
			lang.targets.forEach((targetCode) => {
				allValidTargets.add(targetCode);
			});
		}
	});

	// das unified mapping durchführen
	return languages.map((lang) => {
		const currentCode = lang.code;

		// eine quellsprache ist, wenn sie über ein GEFÜLLTES targets array verfügt
		const isSource = lang.targets
			? Array.isArray(lang.targets) && lang.targets.length > 0
			: true;

		// eine zielsprache ist, wenn sie im globalen set aller erlaubten ziele existiert
		const isTarget = lang.targets ? allValidTargets.has(currentCode) : true;

		return {
			code: currentCode,
			name: lang.name,
			supportSource: isSource,
			supportTarget: isTarget,
			// ACHTUNG: das originale 'targets'-Array wird BEWUSST weggelassen/gelöscht!
		};
	});
}

/**
 * Fetches the list of supported languages from LibreTranslate.
 *
 * @async
 * @param {import('#core/types.jsdoc.mjs').LanguageFetchOptions} langOptions - Options for fetching the language list from the translation provider.
 * @returns {Promise<Object[]>} A promise that resolves to the unified language list.
 * @throws {import('#core/types.jsdoc.mjs').FetchingError} If the underlying network request or API call fails.
 */
export async function fetchLanguages(langOptions) {
	const providerConfig = {
		provider: langOptions.provider,
		apiKey: langOptions.apiKey,
		libreUrl: langOptions.libreUrl,
		scopeId: langOptions.scope.id,
		logger: langOptions.logger,
	};
	const client = await getLibreTranslateClient(providerConfig);
	let languages;

	try {
		languages = await client.fetchLanguages();
	} catch (error) {
		throw new FetchingError(
			"LibreTranslateLanguagesApi",
			"Failed to fetch supported languages from LibreTranslate API.",
			error
		);
	}
	return createUnifiedLanguageList({ languages });
}
