import { TranslateTextCommand } from "@aws-sdk/client-translate";

import { getAwsClient } from "#amazon/client.mjs";
import { FetchingError } from "#errors/i18nErrors.mjs";
import { sleep } from "#translatorUtils/timeUtils.mjs";

/**
 * Translates text using the AWS Translate API.
 */
export async function fetchTranslation(
	translateOptions,
	payload,
	vendorOptions = {},
	moduleId = "AwsTranslationApi"
) {
	try {
		const providerConfig = {
			provider: translateOptions.provider,
			apiKey: translateOptions.apiKey,
			accessKeyId: translateOptions.accessKeyId,
			secretAccessKey: translateOptions.secretAccessKey,
			awsRegion: translateOptions.awsRegion,
			awsSessionToken: translateOptions.awsSessionToken,
			scopeId: translateOptions.scopeId,
			logger: translateOptions.logger,
		};
		const client = await getAwsClient(providerConfig);
		const { sourceText, sourceLanguageCode, targetLanguageCode } = payload;

		const translateSingle = async (text) => {
			const command = new TranslateTextCommand({
				Text: text,
				SourceLanguageCode: sourceLanguageCode,
				TargetLanguageCode: targetLanguageCode,
				...vendorOptions,
			});

			const output = await client.send(command);

			return {
				text: output.TranslatedText,
			};
		};

		if (Array.isArray(sourceText)) {
			const texts = Array.isArray(sourceText) ? sourceText : [sourceText];
			const results = [];

			const delay = translateOptions.apiThrottleDelay ?? 100; // 100ms Schutz für AWS, außer explizit 0 gesetzt

			for (let i = 0; i < texts.length; i++) {
				results.push(await translateSingle(texts[i]));

				if (delay > 0 && i < texts.length - 1) {
					await sleep(delay);
				}
			}

			return results;
		}

		return await translateSingle(sourceText);
	} catch (error) {
		throw new FetchingError(
			moduleId,
			"Failed to execute translation request via AWS Translate API.",
			error
		);
	}
}
