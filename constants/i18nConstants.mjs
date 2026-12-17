/**
 * Enum-like lookup object for supported locale detection modes.
 * @type {import('#core/types.jsdoc.mjs').DetectionModeLookup}
 */
export const DETECTION_MODES = Object.freeze({
	query: "query",
	path: "path",
	session: "session",
	cookie: "cookie",
	header: "header",
});

/**
 * An array of all structurally allowed locale detection modes.
 * @type {readonly import('#core/types.jsdoc.mjs').DetectionMode[]}
 */
export const ALLOWED_DETECTION_MODES = Object.freeze(
	Object.values(DETECTION_MODES)
);

/**
 * The default execution order for the detection cascade.
 * @type {readonly import('#core/types.jsdoc.mjs').DetectionMode[]}
 */
export const DEFAULT_DETECTION_ORDER = Object.freeze([
	DETECTION_MODES.query,
	DETECTION_MODES.path,
	DETECTION_MODES.session,
	DETECTION_MODES.cookie,
	DETECTION_MODES.header,
]);

/**
 * Method names required by the `CachedTranslationStore` contract.
 * @type {readonly ["get", "discover", "invalidate", "close"]}
 */
export const REQUIRED_STORAGE_METHODS = Object.freeze([
	"get",
	"discover",
	"invalidate",
	"close",
]);

/**
 * Method names required by the `Translator` contract.
 * @type {readonly ["t", "resolveLocale", "createScopedT", "discover", "invalidate"]}
 */
export const REQUIRED_TRANSLATOR_METHODS = Object.freeze([
	"t",
	"resolveLocale",
	"createScopedT",
	"discover",
	"invalidate",
]);

/**
 * A lookup object mapping internal names to strict storage mode strings.
 * @type {Readonly<Record<import('#core/types.jsdoc.mjs').StorageMode, import('#core/types.jsdoc.mjs').StorageMode>>}
 */
export const STORAGE_TYPES = Object.freeze({
	json: "json",
	db: "db",
});

/**
 * The default fallback storage mode.
 * @type {import('#core/types.jsdoc.mjs').StorageMode}
 */
export const DEFAULT_STORAGE_MODE = "json";

/**
 * The cache validity (Time-To-Live) expressed in milliseconds.
 * @typedef {number} CacheTtlValue
 */
export const CACHE_TTL = 24 * 60 * 60 * 1000; // 24 Stunden Gültigkeit (Time-To-Live) in Millisekunden

/**
 * The available log levels mapped to their numerical priorities (see RFC 5424 or Winston).
 * @typedef {Object} LogLevelsMap
 * @property {'error'} 0 - Critical errors that disrupt normal operation or require immediate attention.
 * @property {'warn'} 1 - Warnings about unexpected behaviors that the system can safely tolerate.
 * @property {'info'} 2 - Standard runtime operational messages indicating normal system behavior.
 * @property {'debug'} 5 - High-verbosity log outputs used exclusively for deep troubleshooting during development.
 */
export const LOG_LEVELS = Object.freeze({
	0: "error",
	1: "warn",
	2: "info",
	5: "debug",
});

export const DEFAULT_LOG_LEVEL = 2;

/**
 * Matches standard BCP 47 / ISO locale tags:
 * - Language: 2-3 letters (e.g., "de", "en", "gsw")
 * - Optional Script: 4 letters (e.g., "zh-Hans", "sr-Latn")
 * - Optional Region: 2 letters or 3 digits (e.g., "en-US", "es-419")
 *
 * @type {RegExp}
 */
export const ISO_LOCALE_REGEX =
	/^[a-zA-Z]{2,3}(?:-[a-zA-Z]{4})?(?:-(?:[a-zA-Z]{2}|\d{3}))?$/;

/**
 * Strict allowlist pattern for structural identifiers such as `namespace`, `tenant`,
 * `scope`, and locale `isoCode` (e.g., "common", "en-US", "client_01").
 *
 * Permits only ASCII letters, digits, underscores, and hyphens to prevent
 * directory traversal (`..`, `/`, `\`), null-byte injection, and malformed cookie/SQL keys.
 *
 * @type {RegExp}
 */
export const SAFE_IDENTIFIER_PATTERN = /^[a-zA-Z0-9_-]+$/;

/**
 * Default SQLite database filename used by both the CLI (`--storage-mode db`)
 * and runtime readers (`getDbStore`).
 *
 * A single `translations.db` file seamlessly supports both single-app mode
 * (using {@link DEFAULT_TENANT}) and multi-tenant setups (isolating multiple
 * apps or tenants via the `tenant` column within the same database).
 *
 * @type {string}
 */
export const DEFAULT_DB_FILENAME = "translations.db";

/**
 * Default tenant identifier used when no explicit `tenant` option is provided.
 * Ensures zero-config compatibility in single-app mode while keeping the schema
 * ready for multi-tenant isolation within a shared {@link DEFAULT_DB_FILENAME}.
 *
 * @type {string}
 */
export const DEFAULT_TENANT = "default";
export const DEFAULT_NAMESPACE = "common";
export const DEFAULT_LOCALES_DIRECTORY = "locales";
export const DEFAULT_COOKIE_NAME = "kiss_i18n";
export const DEFAULT_COOKIE_OPTIONS = Object.freeze({
	maxAge: 365 * 24 * 60 * 60 * 1000, // 1 Jahr
	httpOnly: true,
	sameSite: "lax",
	path: "/",
});

export const DEFAULT_SESSION_KEY = DEFAULT_COOKIE_NAME;
export const DEFAULT_QUERY_PARAM = "lang";
export const DEFAULT_INTERPOLATION_PREFIX = "{{";
export const DEFAULT_INTERPOLATION_SUFFIX = "}}";
export const FALLBACK_LOCALE = "en";

export const LANGUAGES_CACHE_FILENAME = (provider) =>
	`.${provider}-languages-cache.json`;

export const LOCKFILE_NAME = (lockScopeName, provider) =>
	`.${lockScopeName}-${provider}-lock`;

export const HASHFILE_NAME = (isoCode) => `.${isoCode}.hashes.json`;

/**
 * Supported translation service providers.
 *
 * @enum {string}
 * @readonly
 */
export const ALLOWED_PROVIDERS = Object.freeze({
	DEEPL: "deepl",
	LIBRE: "libretranslate",
	AWS: "aws",
	GOOGLE: "google",
});

/**
 * Supported CLI commands.
 *
 * @enum {string}
 * @readonly
 */
export const ALLOWED_CLI_COMMANDS = Object.freeze({
	LANGUAGES: "languages",
	TRANSLATE: "translate",
});
