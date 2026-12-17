import { FetchingError } from "#errors/i18nErrors.mjs";
import { getLibreTranslateClient } from "#translators/libreTranslate/client.mjs";
import { sleep } from "#translatorUtils/timeUtils.mjs";

/**
 * Translates text using LibreTranslate.
 */
export async function fetchTranslation(
	translateOptions,
	payload,
	vendorOptions = {},
	moduleId = "LibreTranslateApi"
) {
	try {
		const delay = translateOptions.apiThrottleDelay ?? 0;
		if (delay > 0) {
			await sleep(delay);
		}

		const providerConfig = {
			provider: translateOptions.provider,
			apiKey: translateOptions.apiKey,
			libreUrl: translateOptions.libreUrl,
			scopeId: translateOptions.scopeId,
			logger: translateOptions.logger,
		};
		const client = await getLibreTranslateClient(providerConfig);
		const { sourceText, sourceLanguageCode, targetLanguageCode } = payload;
		const finalSourceLang =
			sourceLanguageCode === undefined ? null : sourceLanguageCode;

		// LibreTranslate gibt bei .translate() direkt den übersetzten String oder ein Array von Strings zurück.
		const response = await client.translate(sourceText, {
			source: finalSourceLang,
			target: targetLanguageCode,
			format: "html",
			...vendorOptions,
		});

		const { translatedText } = await response.json();

		// Bei einem einzelnen String ist `translations` ein String, bei einem Array ein String[]
		const list = Array.isArray(translatedText)
			? translatedText
			: [translatedText];

		return list.map((text) => ({ text }));
	} catch (error) {
		throw new FetchingError(
			moduleId,
			"Failed to execute translation request via LibreTranslate API.",
			error
		);
	}
}
