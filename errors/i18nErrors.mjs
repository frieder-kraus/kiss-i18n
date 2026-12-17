/**
 * @typedef {Error & { moduleId: string }} ModuleError
 */

/**
 * @typedef {new (moduleId: string, message: string, originalError?: unknown) => ModuleError} ModuleErrorConstructor
 */

/**
 * Creates a custom Error constructor function with `instanceof` support,
 * clean stack traces, and optional error chaining via `cause`.
 *
 * @param {string} name - The name of the custom error (e.g., `"FetchingError"`).
 * @returns {ModuleErrorConstructor} A constructable custom error function.
 */
function createErrorConstructor(name) {
	/**
	 * Constructs a new custom module error instance.
	 *
	 * @constructor
	 * @param {string} moduleId - Identifier of the module or provider where the error occurred.
	 * @param {string} message - Human-readable description of the error.
	 * @param {unknown} [originalError] - Optional underlying error attached as `cause`.
	 * @returns {ModuleError}
	 */
	function CustomError(moduleId, message, originalError) {
		const options = originalError ? { cause: originalError } : undefined;
		const instance = Reflect.construct(Error, [message, options], CustomError);

		instance.name = name;
		instance.moduleId = moduleId;

		if (Error.captureStackTrace) {
			Error.captureStackTrace(instance, CustomError);
		}

		return instance;
	}

	Object.defineProperty(CustomError, "name", { value: name });
	Object.setPrototypeOf(CustomError.prototype, Error.prototype);
	return /** @type {ModuleErrorConstructor} */ (CustomError);
}

/** @type {ModuleErrorConstructor} */
export const ConfigurationError = createErrorConstructor("ConfigurationError");
/** @type {ModuleErrorConstructor} */
export const ArgumentsError = createErrorConstructor("ArgumentsError");
/** @type {ModuleErrorConstructor} */
export const ValidationError = createErrorConstructor("ValidationError");
/** @type {ModuleErrorConstructor} */
export const FetchingError = createErrorConstructor("FetchingError");
/** @type {ModuleErrorConstructor} */
export const Rethrow = createErrorConstructor("Rethrow");
/** @type {ModuleErrorConstructor} */
export const MiddlewareError = createErrorConstructor("MiddlewareError");
/** @type {ModuleErrorConstructor} */
export const LockAcquisitionError = createErrorConstructor(
	"LockAcquisitionError"
);
/** @type {ModuleErrorConstructor} */
export const UnsupportedProviderError = createErrorConstructor(
	"UnsupportedProviderError"
);
/** @type {ModuleErrorConstructor} */
export const UnsupportedCommandError = createErrorConstructor(
	"UnsupportedCommandError"
);
/** @type {ModuleErrorConstructor} */
export const UnexpectedStateError = createErrorConstructor(
	"UnexpectedStateError"
);
/** @type {ModuleErrorConstructor} */
export const UnsupportedStorageError = createErrorConstructor(
	"UnsupportedStorageError"
);
/** @type {ModuleErrorConstructor} */
export const TranslationDiscoveryError = createErrorConstructor(
	"TranslationDiscoveryError"
);
/** @type {ModuleErrorConstructor} */
export const TranslationLoadError = createErrorConstructor(
	"TranslationLoadError"
);
/** @type {ModuleErrorConstructor} */
export const FileStorageError = createErrorConstructor("FileStorageError");
/** @type {ModuleErrorConstructor} */
export const DbStorageError = createErrorConstructor("DbStorageError");
