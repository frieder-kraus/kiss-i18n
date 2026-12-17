import { FetchingError } from "#errors/i18nErrors.mjs";
import { getGoogleClient } from "#google/client.mjs";
import { sleep } from "#translatorUtils/timeUtils.mjs";

/**
 * Translates text using Google Cloud Translation v2 API.
 */
export async function fetchTranslation(
	translateOptions,
	payload,
	vendorOptions = {},
	moduleId = "GoogleTranslationApi"
) {
	try {
		const delay = translateOptions.apiThrottleDelay ?? 0;
		if (delay > 0) {
			await sleep(delay);
		}

		const providerConfig = {
			provider: translateOptions.provider,
			apiKey: translateOptions.apiKey,
			scopeId: translateOptions.scopeId,
		};
		const client = await getGoogleClient(providerConfig);
		const { sourceText, sourceLanguageCode, targetLanguageCode } = payload;
		const config = {
			from: sourceLanguageCode,
			to: targetLanguageCode,
			format: "html",
			...vendorOptions,
		};

		// Google v2 gibt ein Array zurück: [translations-Objekt/Array, metadata]
		const [translation] = await client.translate(sourceText, config);

		// Bei einem einzelnen String ist `translation` ein String, bei einem Array ein String[]
		const list = Array.isArray(translation) ? translation : [translation];
		return list.map((text) => ({ text }));
	} catch (error) {
		throw new FetchingError(
			moduleId,
			"Failed to execute translation request via Google Cloud Translation v2 API.",
			error
		);
	}
}
