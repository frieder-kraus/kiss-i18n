import { assertPresent } from "#coreUtils/assertions.mjs";
import { resolveScopedEnv } from "#translatorUtils/envResolver.mjs";
import getModuleId from "#utils/moduleId.mjs";

/**
 * Resolves the LibreTranslate configuration (API key and server URL) from CLI options or environment variables.
 *
 * @param {Object} wrapped - The mapped CamelCase configuration object.
 * @param {string} [wrapped.apiKey] - The LibreTranslate API key provided via CLI.
 * @param {string} [wrapped.libreUrl] - The LibreTranslate server URL provided via CLI.
 * @param {string} wrapped.scopeId - Technical isolation key derived from tenant and namespace (e.g., `'auth'`, `'portal_auth'`).
 * @param  {import('#core/types.jsdoc.mjs').ScopedLogger} wrapped.logger - Pre-configured logger function bound to the current tenant and namespace scope.
 * @returns {Promise<{apiKey: string, libreUrl: string}>} Object containing the resolved key and url.
 */
export async function parseLibreTranslateCredentials(wrapped) {
	const { apiKey, libreUrl, scopeId, logger } = wrapped;

	const resolved = {
		apiKey: apiKey || resolveScopedEnv("LIBRETRANSLATE_API_KEY", scopeId) || "",
		libreUrl: libreUrl || resolveScopedEnv("LIBRETRANSLATE_URL", scopeId) || "",
	};

	if (!resolved.apiKey) {
		const message =
			"[INFO] No apiKey provided. Using open instance configuration.";
		const moduleId = getModuleId(import.meta.filename);
		logger({ moduleId, message });
	}

	assertPresent(
		resolved.libreUrl,
		"LibreTranslate URL",
		"LibreTranslate",
		"LibreTranslateClient"
	);

	return resolved;
}
