import { ConfigurationError } from "#errors/i18nErrors.mjs";

/**
 * Asserts that a configuration value is present and not empty.
 * Safe for use across CLI, Middleware, and Core modules.
 *
 * @param {string} value - The value to check.
 * @param {string} fieldName - The name of the field for the error message (e.g., 'apiKey').
 * @param {string} providerName - The name of the provider (e.g., 'DeepL', 'AWS').
 * @param {string} moduleId - The error logging context identifier.
 * @throws {import('#core/types.jsdoc.mjs').ConfigurationError} If the value is missing or empty.
 */
export function assertPresent(value, fieldName, providerName, moduleId) {
	if (!value || value.trim() === "") {
		throw new ConfigurationError(
			moduleId,
			`${providerName} ${fieldName} is missing. Please provide it via CLI options, environment variables, or your configuration namespace.`
		);
	}
}
