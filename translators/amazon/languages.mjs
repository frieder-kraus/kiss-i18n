import { ListLanguagesCommand } from "@aws-sdk/client-translate";

import { getAwsClient } from "#amazon/client.mjs";
import { FetchingError } from "#errors/i18nErrors.mjs";
import { getSystemLanguage } from "#translatorUtils/systemLanguage.mjs";

/**
 * Fetches the list of supported languages from AWS Translate.
 *
 * This method communicates with the Amazon Translate API to retrieve all available
 * languages. Since AWS Translate generally supports bidirectional translation for all
 * listed languages, the resulting dataset flags each entry as both a valid source
 * and a valid target by default.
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
		accessKeyId: langOptions.accessKeyId,
		secretAccessKey: langOptions.secretAccessKey,
		awsRegion: langOptions.awsRegion,
		awsSessionToken: langOptions.awsSessionToken,
		scopeId: langOptions.scope.id,
		logger: langOptions.logger,
	};
	const client = await getAwsClient(providerConfig);
	const sysLang = getSystemLanguage();
	const command = new ListLanguagesCommand({ DisplayLanguageCode: sysLang });

	try {
		const output = await client.send(command);
		return (output.Languages || []).map((lang) => ({
			code: lang.LanguageCode,
			name: lang.LanguageName,
			supportSource: true,
			supportTarget: true,
		}));
	} catch (error) {
		throw new FetchingError(
			"AwsLanguagesApi",
			"Failed to fetch supported languages from AWS Translate API.",
			error
		);
	}
}
