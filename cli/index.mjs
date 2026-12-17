#!/usr/bin/env node
import path from "node:path";
import { parseArgs } from "node:util";

import { getParseArgsHint } from "#cliUtils/parseArgsHints.mjs";
import { getPositionalsHints } from "#cliUtils/positionalsHints.mjs";
import {
	runWithProcessLock,
	sigintHandler,
	sigtermHandler,
} from "#cliUtils/processLockManager.mjs";
import {
	assertApiThrottleDelayMs,
	assertCliStorageMode,
	assertCommand,
	assertDelimiters,
	assertLocalesDirectory,
	assertProvider,
	assertSourceLangInput,
	assertTranslateCommandInput,
} from "#cliValidators/commonValidators.mjs";
import { assertPositionals } from "#cliValidators/positionalsValidator.mjs";
import {
	DEFAULT_DB_FILENAME,
	DEFAULT_INTERPOLATION_PREFIX,
	DEFAULT_INTERPOLATION_SUFFIX,
	DEFAULT_LOCALES_DIRECTORY,
	DEFAULT_NAMESPACE,
	DEFAULT_STORAGE_MODE,
	LANGUAGES_CACHE_FILENAME,
	LOCKFILE_NAME,
} from "#constants/i18nConstants.mjs";
import { resolveScope } from "#core/scope.mjs";
import {
	ArgumentsError,
	UnexpectedStateError,
	UnsupportedCommandError,
} from "#errors/i18nErrors.mjs";
import { assertSafeIdentifier } from "#utils/assertions.mjs";
import { writeLogToConsole } from "#utils/logger-helpers.mjs";
import { createScopedLogger } from "#utils/logger-helpers.mjs";
import getModuleId from "#utils/moduleId.mjs";

process.on("SIGINT", sigintHandler);
process.on("SIGTERM", sigtermHandler);

/** @type {import("#core/types.jsdoc.mjs").CliOptions} */
const options = {
	command: { type: "string", short: "c" },
	provider: { type: "string", short: "p" },
	"source-lang": { type: "string", multiple: false, short: "s" },
	"target-langs": { type: "string", multiple: true, short: "t" },
	force: { type: "boolean", short: "f", default: false },
	"api-key": { type: "string", short: "k" },
	"api-throttle-delay": {
		type: "string",
		short: "D",
	},
	namespace: { type: "string", short: "n", default: DEFAULT_NAMESPACE },
	tenant: { type: "string" },
	"storage-mode": { type: "string", short: "m", default: DEFAULT_STORAGE_MODE },
	"locales-directory": {
		type: "string",
		short: "d",
		default: DEFAULT_LOCALES_DIRECTORY,
	},
	prefix: { type: "string", short: "P", default: DEFAULT_INTERPOLATION_PREFIX },
	suffix: { type: "string", short: "S", default: DEFAULT_INTERPOLATION_SUFFIX },
	"aws-access-key-id": { type: "string", short: "A" },
	"aws-secret-access-key": { type: "string", short: "X" },
	"aws-region": { type: "string", short: "r" },
	"aws-session-token": { type: "string", short: "T" },
	"libre-url": { type: "string", short: "u" },
};

let scopeId = null;

const CLI_MODULES = {
	languages: {
		languages: () => import("#cliCommands/fetch-languages.mjs"),
	},
	translate: {
		translate: () => import("#cliCommands/write-translations.mjs"),
	},
};

// 🚀
try {
	const values = parseAndNormalize();
	const baseContext = checkPreconditions(values);

	const finalContext = enrichContext(baseContext);

	scopeId = finalContext.scope.id;

	const { command } = finalContext;
	const module = await loadModule(command);

	switch (command) {
		case "languages": {
			await runWithProcessLock(finalContext, async () => {
				await module.execute(finalContext, values);
			});
			break;
		}
		case "translate": {
			assertTranslateCommandInput(values);
			assertDelimiters({
				interpolationPrefix: values.prefix,
				interpolationSuffix: values.suffix,
			});
			assertCliStorageMode({ storageMode: values.storageMode });
			await runWithProcessLock(finalContext, async () => {
				await module.execute(finalContext, values);
			});
			break;
		}
		default: {
			throw new UnexpectedStateError(
				getModuleId(import.meta.filename),
				`Unhandled command state: expected "languages" or "translate", received "${String(command)}".`
			);
		}
	}
} catch (error) {
	if (error instanceof ArgumentsError) {
		const parseArgsHint = getParseArgsHint(error, options);
		const positionalsHints = getPositionalsHints(options);

		// falls parseArgsHint null ist, werden nur positionalsHints ausgegeben
		const message = parseArgsHint
			? `${parseArgsHint}\n${positionalsHints}`
			: positionalsHints;

		const moduleId = error?.moduleId || getModuleId(import.meta.filename);

		writeLogToConsole({
			scopeId,
			moduleId,
			message,
			level: 0,
			error,
		});
		process.exit(1);
	}

	// --- FALLBACK FÜR SONSTIGE SCRIPT ABSTÜRZE (ValidationErrors, LockAcquistionErrors, sonstige system errors) ---
	const moduleId = error?.moduleId || getModuleId(import.meta.filename);

	writeLogToConsole({
		scopeId,
		moduleId,
		message: "Fatal execution failure.",
		level: 0,
		error,
	});
	process.exit(1);
}

/**
 * @returns {import('#core/types.jsdoc.mjs').ParsedCliValues}
 */
function parseAndNormalize() {
	// ============================================================================
	// ARCHITECTURE DESIGN DECISION: UX COMFORT FOR MULTIPLE TARGET LANGUAGES
	// ============================================================================
	// Native Node.js `parseArgs` requires multiple values to repeat the flag
	// explicitly (e.g., `-t en -t pt -t es`). This is a terrible user experience.
	//
	// To support a clean, space-separated list instead, the target language flag
	// MUST be explicitly initiated first, but can then be followed by free arguments
	// (e.g., `-t en-US pt-BR es fr`). To allow this trailing list, we intentionally
	// set `allowPositionals: true`.
	//
	// The trailing values following the initial flag will land in the `positionals`
	// array. Our downstream `languagesValidator` will intercept them, verify the
	// context, and legally append them to the `targetLangs` registry block.
	// DO NOT REMOVE THIS OR SET IT TO STRICT FALSE!
	// ============================================================================

	const { values, positionals } = parseArgs({
		options,
		allowPositionals: true,
	});

	assertPositionals(positionals, options);
	assertApiThrottleDelayMs({
		apiThrottleDelay: values["api-throttle-delay"],
	});

	const normalizedCommand = values.command?.trim().toLowerCase();

	return {
		command: normalizedCommand,
		provider: values.provider?.trim().toLowerCase(),
		sourceLang: values["source-lang"]?.trim(),
		targetLangs: values["target-langs"], // array, wird nachfolgend gemappt
		forceLanguageRefresh:
			normalizedCommand === "languages" ? Boolean(values.force) : false,
		forceRetranslate:
			normalizedCommand === "translate" ? Boolean(values.force) : false,
		namespace: values.namespace?.trim(),
		tenant: values.tenant?.trim(),
		storageMode: values["storage-mode"]?.trim().toLowerCase(),
		localesDirectory: values["locales-directory"]?.trim(),
		prefix: values.prefix?.trim(),
		suffix: values.suffix?.trim(),
		apiKey: values["api-key"]?.trim(),
		apiThrottleDelay:
			values["api-throttle-delay"] !== undefined
				? Number(values["api-throttle-delay"])
				: undefined,
		accessKeyId: values["aws-access-key-id"]?.trim(),
		secretAccessKey: values["aws-secret-access-key"]?.trim(),
		awsRegion: values["aws-region"]?.trim(),
		awsSessionToken: values["aws-session-token"]?.trim(),
		libreUrl: values["libre-url"]?.trim(),
	};
}

/**
 * Validates raw CLI arguments and returns the initial base context.
 *
 * @param {Object} values - The unvalidated input arguments.
 * @returns {Omit<import('#core/types.jsdoc.mjs').CliContext, 'scopeId' | 'lockFilePath' | 'cacheFilePath' | 'dbFilePath' | 'namespacePath' | 'logger'>}
 */
function checkPreconditions(values) {
	assertCommand({ command: values.command });
	assertSafeIdentifier(
		values.namespace,
		"namespace",
		getModuleId(import.meta.filename)
	);

	if (values.tenant !== undefined) {
		assertSafeIdentifier(
			values.tenant,
			"tenant",
			getModuleId(import.meta.filename)
		);
	}

	assertProvider({ provider: values.provider });
	assertSourceLangInput(values);
	assertLocalesDirectory({ localesDirectory: values.localesDirectory });

	return {
		command: values.command,
		provider: values.provider,
		namespace: values.namespace,
		tenant: values.tenant,
		storageMode: values.storageMode,
		localesDirectory: values.localesDirectory,
		prefix: values.prefix,
		suffix: values.suffix,
		forceLanguageRefresh: values.forceLanguageRefresh,
		forceRetranslate: values.forceRetranslate,
		apiKey: values.apiKey,
		apiThrottleDelay: values.apiThrottleDelay,
		accessKeyId: values.accessKeyId,
		secretAccessKey: values.secretAccessKey,
		awsRegion: values.awsRegion,
		awsSessionToken: values.awsSessionToken,
		libreUrl: values.libreUrl,
	};
}

/**
 * Derives the resolved scope, file paths, and contextual services from the validated base context.
 *
 * @param {Omit<import('#core/types.jsdoc.mjs').CliContext, 'scope' | 'lockFilePath' | 'cacheFilePath' | 'dbFilePath' | 'logger'> & {
 *   localesDirectory: string,
 *   namespace: string,
 *   tenant?: string
 * }} baseContext
 * @returns {import('#core/types.jsdoc.mjs').CliContext}
 */

function enrichContext(baseContext) {
	const { provider } = baseContext;
	const scope = resolveScope(baseContext);
	const lockScopeName = `${scope.prefix}${scope.namespace}`;

	return {
		...baseContext,
		scope,
		lockFilePath: path.join(
			scope.localesDirectory,
			LOCKFILE_NAME(lockScopeName, provider)
		),
		cacheFilePath: path.join(
			scope.localesDirectory,
			LANGUAGES_CACHE_FILENAME(provider)
		),
		dbFilePath: path.join(scope.localesDirectory, DEFAULT_DB_FILENAME),
		logger: createScopedLogger({ scopeId: scope.id }),
	};
}

async function loadModule(command) {
	const normalizedCommand = command?.toLowerCase();
	const commandConfig = CLI_MODULES[normalizedCommand];

	if (!commandConfig) {
		throw new UnsupportedCommandError(
			getModuleId(import.meta.filename),
			`Unsupported CLI command: "${command}". Supported commands are: ${Object.keys(CLI_MODULES).join(", ")}`
		);
	}

	return await commandConfig[command]();
}
