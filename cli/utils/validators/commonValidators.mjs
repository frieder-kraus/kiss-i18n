import {
	ALLOWED_CLI_COMMANDS,
	ALLOWED_PROVIDERS,
	STORAGE_TYPES,
} from "#constants/i18nConstants.mjs";
import { ArgumentsError, ValidationError } from "#errors/i18nErrors.mjs";
import getModuleId from "#utils/moduleId.mjs";
const moduleId = getModuleId(import.meta.filename);

/**
 * Validates that the provider name is valid and provided.
 *
 * @param {Object} wrapped - Object wrapper containing the property to validate (e.g., { provider }).
 * @param {string} wrapped.provider - The provider name to inspect.
 * @returns {void}
 * @throws {import('#core/types.jsdoc.mjs').ValidationError} If the value is not a non-empty string or an unsupported provider.
 */
export function assertProvider(wrapped) {
	const [propName] = Object.keys(wrapped);
	const value = wrapped[propName];

	if (typeof value !== "string" || value.trim() === "") {
		throw new ValidationError(
			moduleId,
			`The ${propName} name is expected as a non-empty string.`
		);
	}

	const providers = Object.values(ALLOWED_PROVIDERS);
	const trimmedValue = value.trim();

	if (!providers.includes(trimmedValue)) {
		throw new ValidationError(
			moduleId,
			`The ${propName} name "${trimmedValue}" is invalid. Please choose one of these providers: ${providers.join(", ")}`
		);
	}
}

/**
 * Validates that the command name is valid and provided.
 *
 * @param {Object} wrapped - Object wrapper containing the property to validate (e.g., { command }).
 * @param {string} wrapped.command - The command name to inspect.
 * @returns {void}
 * @throws {import('#core/types.jsdoc.mjs').ValidationError} If the value is not a non-empty string or an unsupported command.
 */
export function assertCommand(wrapped) {
	const [propName] = Object.keys(wrapped);
	const value = wrapped[propName];

	if (typeof value !== "string" || value.trim() === "") {
		throw new ValidationError(
			moduleId,
			`The ${propName} name is expected as a non-empty string.`
		);
	}

	const commands = Object.values(ALLOWED_CLI_COMMANDS);
	const trimmedValue = value.trim();

	if (!commands.includes(trimmedValue)) {
		throw new ValidationError(
			moduleId,
			`The ${propName} name "${trimmedValue}" is invalid. Please choose one of these commands: ${commands.join(", ")}`
		);
	}
}

/**
 * Validates that no unexpected positional parameters were supplied via the command line.
 *
 * If the user passed stray arguments without switches (e.g., `-s de en pt br`),
 * this validator intercepts them immediately, builds a dynamic help layout,
 * and halts execution to prevent silent data swallowing.
 *
 * @param {import('#core/types.jsdoc.mjs').ParsedCliValues} values - Represents the parsed command-line argument values provided by the user
 * @returns {void}
 * @throws {import('#core/types.jsdoc.mjs').ArgumentsError} If any unexpected positional parameters are detected (length > 0).
 */
export function assertSourceLangInput(values) {
	const whiteSpaceOrComma = /\s*,\s*|\s+/;
	const sourceLangInput =
		values?.sourceLang
			?.split(whiteSpaceOrComma)
			.filter((value) => value !== "") || [];

	if (sourceLangInput) {
		const sourceLangCount = sourceLangInput.length;

		if (sourceLangCount > 1) {
			throw new ArgumentsError(
				moduleId,
				`Conflict: You provided multiple source languages (${sourceLangInput.join(", ")}). ${values.provider}} only accepts exactly ONE source language.`
			);
		}
	}
}

/**
 * Specific validation for the translate command. The translate command does not allow empty parameters for source language and target languages.
 *
 * @param {import('#core/types.jsdoc.mjs').ParsedCliValues} values - Represents the parsed command-line argument values provided by the user.
 * @returns {void}
 * @throws {import('#core/types.jsdoc.mjs').ArgumentsError} If no values for source language or target languages were provided by the user.
 */
export function assertTranslateCommandInput(values) {
	const hasSource = Boolean(values.sourceLang);
	const hasTargets = Boolean(values.targetLangs?.length);

	if (!hasSource && !hasTargets) {
		throw new ArgumentsError(
			moduleId,
			"No languages found. Provide exactly one source language (-s) and at least one target language (-t)."
		);
	}

	if (!hasSource) {
		throw new ArgumentsError(
			moduleId,
			"No source language found. Provide exactly one source language (-s)."
		);
	}

	if (!hasTargets) {
		throw new ArgumentsError(
			moduleId,
			"No target language found. Provide at least one target language (-t)."
		);
	}
}

/**
 * Validates the API throttle delay configuration in milliseconds.
 *
 * @param {Record<string, number>} wrapped - The wrapped delay property (e.g., { apiThrottleDelayMs }).
 * @throws {import('#core/types.jsdoc.mjs').ValidationError} If the delay is not a valid, non-negative number.
 */
export function assertApiThrottleDelayMs(wrapped) {
	const [propName] = Object.keys(wrapped);
	const value = wrapped[propName];

	// Optional: Wenn nicht angegeben, greift später der Provider-Default
	if (value === undefined) return;

	if (typeof value === "string" && value.trim() === "") {
		throw new ValidationError(
			moduleId,
			`${propName} cannot be empty. Expected a non-negative integer (milliseconds).`
		);
	}

	const parsed = Number(value);
	if (!Number.isInteger(parsed) || parsed < 0) {
		throw new ValidationError(
			moduleId,
			`${propName} is expected as a non-negative integer (milliseconds).`
		);
	}
}

/**
 * Validates if a provided storage mode is valid for CLI execution and defined in type StorageMode.
 *
 * @param {Record<string, string>} wrapped - The wrapped property (e.g., { storageMode }).
 * @throws {import('#core/types.jsdoc.mjs').ValidationError} If a string is provided which is not defined in type StorageMode.
 */
export function assertCliStorageMode(wrapped) {
	const [propName] = Object.keys(wrapped);
	const value = wrapped[propName];

	if (typeof value !== "string") {
		throw new ValidationError(
			moduleId,
			`The "${propName}" value is expected as a non-empty string.`
		);
	}

	const trimmedValue = value.trim();

	if (trimmedValue === "") {
		throw new ValidationError(
			moduleId,
			`The "${propName}" value is expected as a non-empty string.`
		);
	}

	const { json, db } = STORAGE_TYPES;
	const allowedModes = [json, db];

	if (!allowedModes.includes(trimmedValue)) {
		throw new ValidationError(
			moduleId,
			`"${propName}" is expected to be a valid StorageMode. Allowed values are: ${allowedModes.join(", ")}. Received: "${value}"`
		);
	}
}

/**
 * Validates that both interpolation prefix and suffix are configured and not empty.
 *
 * @param {Object} wrapped - The configuration object containing delimiters.
 * @param {string} [wrapped.interpolationPrefix] - The the opening delimiter for dynamic variables within translation strings.
 * @param {string} [wrapped.interpolationSuffix] - The closing delimiter for dynamic variables within translation strings.
 * @throws {import('#core/types.jsdoc.mjs').ValidationError} If either delimiter is missing, empty, or only whitespace.
 */
export function assertDelimiters(wrapped) {
	const { interpolationPrefix, interpolationSuffix } = wrapped;

	if (!interpolationPrefix || interpolationPrefix.trim() === "") {
		throw new ValidationError(
			moduleId,
			`Invalid configuration: opening delimiter sequence cannot be empty!`
		);
	}

	if (!interpolationSuffix || interpolationSuffix.trim() === "") {
		throw new ValidationError(
			moduleId,
			`Invalid configuration: closing delimiter sequence cannot be empty!`
		);
	}
}

/**
 * Validates the directory path where translation files are located.
 *
 * @param {Record<string, string>} wrapped - The wrapped directory path property (e.g., { localesDirectory }).
 * @throws {import('#core/types.jsdoc.mjs').ValidationError} If the directory path is not a non-empty string.
 */
export function assertLocalesDirectory(wrapped) {
	const [propName] = Object.keys(wrapped);
	const value = wrapped[propName];

	if (typeof value !== "string" || value.trim() === "") {
		throw new ValidationError(
			moduleId,
			`${propName} is expected as a non-empty string path.`
		);
	}
}
