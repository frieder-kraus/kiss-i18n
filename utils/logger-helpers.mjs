import { DEFAULT_LOG_LEVEL, LOG_LEVELS } from "#constants/i18nConstants.mjs";
/**
 * Writes log outputs to the native console.
 * Automatically resolves the log level name based on the provided numeric level.
 *
 * @param {import('#core/types.jsdoc.mjs').LogParams} params - Configuration and payload for the log entry.
 * @returns {void}
 */
export function writeLogToConsole({
	scopeId,
	moduleId,
	message,
	level = DEFAULT_LOG_LEVEL,
	error = null,
} = {}) {
	const methodName = LOG_LEVELS[level] || LOG_LEVELS[DEFAULT_LOG_LEVEL];
	const timestamp = new Date().toISOString();

	const line = `${timestamp} [${methodName.toUpperCase()}] [${scopeId}] [${moduleId}] ${message}`;

	if (error) {
		console[methodName](line);
		console[methodName](error);
	} else {
		console[methodName](line);
	}
}

/**
 * Creates a pre-configured logger function bound to a specific execution context.
 * Merges the initial context properties with the payload passed on each log invocation.
 *
 * @param {import('#core/types.jsdoc.mjs').ScopedLoggerBaseParams} baseParams - Context properties to bind to the logger instance.
 * @returns {import('#core/types.jsdoc.mjs').ScopedLogger} A scoped logger function expecting the log payload (and optional context overrides).
 */
export function createScopedLogger(baseParams) {
	return function log(callOptions = {}) {
		const mergedOptions = {
			...baseParams,
			...callOptions, // typedef ScopedLoggerCallParams
		};

		writeLogToConsole(mergedOptions);
	};
}
