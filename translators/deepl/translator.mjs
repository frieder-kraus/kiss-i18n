import { getDeeplClient } from "#deepl/client.mjs";
import { FetchingError } from "#errors/i18nErrors.mjs";
import { sleep } from "#translatorUtils/timeUtils.mjs";

/**
 * Translates text using the DeepL Translate API.
 */
export async function fetchTranslation(
	translateOptions,
	payload,
	vendorOptions = {},
	moduleId = "DeeplTranslationApi"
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
		const client = await getDeeplClient(providerConfig);
		const { sourceText, sourceLanguageCode, targetLanguageCode } = payload;

		const result = await client.translateText(
			sourceText,
			sourceLanguageCode,
			targetLanguageCode,
			{
				tagHandling: "html",
				...vendorOptions,
			}
		);

		const list = Array.isArray(result) ? result : [result];
		return list.map((item) => ({
			text: item.text,
		}));
	} catch (error) {
		throw new FetchingError(
			moduleId,
			"Failed to execute translation request via DeepL API.",
			error
		);
	}
}
