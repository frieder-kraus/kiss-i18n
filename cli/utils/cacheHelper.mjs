import fsPromises from "node:fs/promises";

import { CACHE_TTL } from "#constants/i18nConstants.mjs";
import { fileExists } from "#utils/checkFileState.mjs";

/**
 * Returns the cached and unified language list for the specified translation provider.
 *
 * @private
 * @param {Object} wrapped - Object wrapper supplying the cache control flags and specific file system targets.
 * @param {boolean} wrapped.forceLanguageRefresh - Flag indicating if the cache should be utilized.
 * @param {string} wrapped.cacheFilePath - The complete absolute path to the provider specific cache file.
 * @returns {Promise<import('#core/types.jsdoc.mjs').UnifiedLanguage[]|null>} The cached array of unified languages, or null if the cache is invalid or disabled.
 */
async function tryLoadCachedData(wrapped) {
	const { forceLanguageRefresh, cacheFilePath } = wrapped;

	let result = null;

	if (!forceLanguageRefresh && (await fileExists(cacheFilePath))) {
		const stats = await fsPromises.stat(cacheFilePath);
		const isCacheValid = Date.now() - stats.mtimeMs < CACHE_TTL;

		if (isCacheValid) {
			const rawData = await fsPromises.readFile(cacheFilePath, "utf8");
			result = JSON.parse(rawData);
		}
	}
	return result;
}

/**
 * Manages the file system cache of the unified language lists for the provided translation service.
 *
 * @async
 * @param {import('#core/types.jsdoc.mjs').CliContext} context - The operational state and execution context for the language fetch process.
 * @param {Function} fetchQuery - The asynchronous function that fetches fresh data from the API.
 * @returns {Promise<import('#core/types.jsdoc.mjs').UnifiedLanguage[]}  Fulfills with an immutable array of unified languages.
 */
export async function getCachedLanguages(context, fetchQuery) {
	const { forceLanguageRefresh, scope, cacheFilePath } = context;

	const result = await tryLoadCachedData({
		forceLanguageRefresh,
		cacheFilePath,
	});

	if (result) return result;

	const freshData = await fetchQuery();

	await fsPromises.mkdir(scope.localesDirectory, { recursive: true });
	await fsPromises.writeFile(
		cacheFilePath,
		JSON.stringify(freshData, null, 2),
		"utf8"
	);

	return freshData;
}
