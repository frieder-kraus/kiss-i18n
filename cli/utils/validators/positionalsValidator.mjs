import { ArgumentsError } from "#errors/i18nErrors.mjs";
import getModuleId from "#utils/moduleId.mjs";

const moduleId = getModuleId(import.meta.filename);

/**
 * Validates that no accidental positional parameters were supplied via the command line interface.
 *
 * @param {string[]} positionals - Array of raw unmapped positional command line parameters.
 * @returns {void}
 * @throws {import('#core/types.jsdoc.mjs').ArgumentsError} If any unexpected positional parameters are detected.
 */
export function assertPositionals(positionals) {
	if (positionals.length > 0) {
		const message = `Unexpected arguments found: "${positionals.join(", ")}"`;
		throw new ArgumentsError(moduleId, message);
	}
}
