import { assertPresent } from "#coreUtils/assertions.mjs";
import { resolveScopedEnv } from "#translatorUtils/envResolver.mjs";

/**
 * Resolves the Google Translate API key from CLI options or environment variables.
 *
 * @param {Object} wrapped - The mapped CamelCase configuration object.
 * @param {string} [wrapped.apiKey] - The API key provided via CLI.
 * @param {string} wrapped.scopeId - Technical isolation key derived from tenant and namespace (e.g., `'auth'`, `'portal_auth'`).
 * @returns {Promise<string>} The resolved API key or an empty string.
 */
export async function parseGoogleApiKey(wrapped) {
	const { apiKey, scopeId } = wrapped;

	const resolved = {
		apiKey:
			apiKey ||
			resolveScopedEnv("GOOGLE_API_KEY", scopeId) ||
			resolveScopedEnv("GOOGLE_AUTHKEY", scopeId) ||
			"",
	};

	assertPresent(resolved.apiKey, "API Key", "Google", "GoogleClient");

	return resolved;
}
