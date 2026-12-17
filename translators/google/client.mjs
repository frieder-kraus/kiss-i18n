import { Translate } from "@google-cloud/translate/build/src/v2/index.js";

import { parseGoogleApiKey } from "#google/credentials.mjs";

const clientRegistry = {};
/**
 * Returns the GoogleTranslationClient.
 *
 * @param {import('#core/types.jsdoc.mjs').ProviderConfig} providerConfig - Base configuration required to connect to the translation provider.
 * @returns {import('@google-cloud/translate').Translate} GoogleTranslationClient
 */

export async function getGoogleClient(providerConfig) {
	const { apiKey, provider, scopeId } = providerConfig;
	const clientName = provider + ":" + scopeId;

	if (!clientRegistry[clientName]) {
		const resolved = await parseGoogleApiKey({ apiKey, scopeId });
		clientRegistry[clientName] = new Translate({
			key: resolved.apiKey,
			requestOptions: {
				retries: 5,
				timeout: 60000,
			},
		});
	}

	return clientRegistry[clientName];
}
