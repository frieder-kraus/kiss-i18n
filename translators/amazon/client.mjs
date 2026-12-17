import { TranslateClient } from "@aws-sdk/client-translate";

import { parseAwsCredentials } from "#amazon/credentials.mjs";

const clientRegistry = {};

/**
 * Returns a configured or cached instance of the AwsTranslationClient.
 *
 * @param {import('#core/types.jsdoc.mjs').ProviderConfig} providerConfig - Base configuration required to connect to the translation provider.
 * @returns {import('@aws-sdk/client-translate').TranslateClient} The AWS Translation Client instance.
 */
export async function getAwsClient(providerConfig) {
	const {
		accessKeyId,
		secretAccessKey,
		awsRegion,
		awsSessionToken,
		provider,
		scopeId,
		logger,
	} = providerConfig;

	const clientName = provider + ":" + scopeId;

	if (!clientRegistry[clientName]) {
		const resolved = await parseAwsCredentials({
			accessKeyId,
			secretAccessKey,
			awsSessionToken,
			awsRegion,
			scopeId,
			logger,
		});

		const credentials = {
			accessKeyId: resolved.accessKeyId,
			secretAccessKey: resolved.secretAccessKey,
		};

		clientRegistry[clientName] = new TranslateClient({
			region: awsRegion,
			credentials,
		});
	}

	return clientRegistry[clientName];
}
