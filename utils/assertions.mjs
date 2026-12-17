import { SAFE_IDENTIFIER_PATTERN } from "#constants/i18nConstants.mjs";
import { ValidationError } from "#errors/i18nErrors.mjs";

import getModuleId from "./moduleId.mjs";

export function assertNonEmptyString(value, optionName) {
	if (typeof value !== "string" || value.trim() === "") {
		throw new ValidationError(
			getModuleId(import.meta.filename),
			`Invalid configuration: ${optionName} must be a non-empty string.`
		);
	}
}

/**
 * Validates that an identifier (namespace, tenant, or scope) is a non-empty string
 * containing only safe characters (`a-z`, `A-Z`, `0-9`, `_`, `-`).
 * Prevents path traversal and SQL/cookie key anomalies.
 *
 * @param {unknown} value - The value to validate.
 * @param {string} label - Parameter name for clear error messages (e.g., "namespace", "tenant").
 * @param {string} moduleId - Calling module identifier.
 */
export function assertSafeIdentifier(value, label, moduleId) {
	assertNonEmptyString(value, label, moduleId);

	if (!SAFE_IDENTIFIER_PATTERN.test(value)) {
		throw new ValidationError(
			moduleId,
			`Invalid ${label} "${value}". Only alphanumeric characters, underscores, and hyphens are allowed.`
		);
	}
}
