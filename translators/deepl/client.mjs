import * as deepl from "deepl-node";

import { parseDeeplApiKey } from "#deepl/credentials.mjs";

const clientRegistry = {};

/**
 * Returns the DeeplTranslationClient.
 *
 * @param {import('#core/types.jsdoc.mjs').ProviderConfig} providerConfig - Base configuration required to connect to the translation provider.
 * @returns {deepl.Translator} DeeplTranslationClient
 */
export async function getDeeplClient(providerConfig) {
	const { apiKey, provider, scopeId } = providerConfig;
	const clientName = provider + ":" + scopeId;

	if (!clientRegistry[clientName]) {
		const resolved = await parseDeeplApiKey({ apiKey, scopeId });
		clientRegistry[clientName] = new deepl.Translator(resolved.apiKey, {
			maxRetries: 5,
			minTimeout: 2000,
		});
	}

	return clientRegistry[clientName];
}
