import { assertPresent } from "#coreUtils/assertions.mjs";
import { resolveScopedEnv } from "#translatorUtils/envResolver.mjs";

/**
 * Resolves the DeepL API key from multiple locations, starting from the most specific
 * user input down to global environment fallbacks.
 *
 * @param {Object} wrapped - The mapped CamelCase configuration object.
 * @param {string} [wrapped.apiKey] - The API key provided via CLI.
 * @param {string} wrapped.scopeId - Technical isolation key derived from tenant and namespace (e.g., `'auth'`, `'portal_auth'`).
 * @returns {string} The resolved API key or an empty string.
 */
export async function parseDeeplApiKey(wrapped) {
	const { apiKey, scopeId } = wrapped;

	const resolved = {
		apiKey:
			apiKey ||
			resolveScopedEnv("DEEPL_API_KEY", scopeId) ||
			resolveScopedEnv("DEEPL_AUTHKEY", scopeId) ||
			"",
	};
	assertPresent(resolved.apiKey, "API Key", "DeepL", "DeeplClient");

	return resolved;
}
