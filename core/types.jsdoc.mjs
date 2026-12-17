/**
 * @typedef {Object} ParseArgsConfigEntry
 * @property {"string" | "boolean"} type - The data type of the argument.
 * @property {string} [short] - The single-character short flag alias.
 * @property {boolean} [multiple] - Whether the argument can be provided multiple times.
 * @property {any} [default] - The default fallback value.
 */

/**
 * Defines the configuration options and argument schemas accepted by the language fetch CLI command.
 * Used to configure the argument parser (e.g., parseArgs).
 * @typedef {Object} CliOptions
 * @property {ParseArgsConfigEntry} command
 * @property {ParseArgsConfigEntry} provider
 * @property {ParseArgsConfigEntry} ["source-lang"]
 * @property {ParseArgsConfigEntry} ["target-langs"]
 * @property {ParseArgsConfigEntry} ["all-sources"]
 * @property {ParseArgsConfigEntry} ["all-targets"]
 * @property {ParseArgsConfigEntry} [force]
 * @property {ParseArgsConfigEntry} ["api-key"]
 * @property {ParseArgsConfigEntry} ["api-throttle-delay"]
 * @property {ParseArgsConfigEntry} [namespace]
 * @property {ParseArgsConfigEntry} [tenant]
 * @property {ParseArgsConfigEntry} ["storage-mode"]
 * @property {ParseArgsConfigEntry} ["locales-directory"]
 * @property {ParseArgsConfigEntry} [prefix]
 * @property {ParseArgsConfigEntry} [suffix]
 * @property {ParseArgsConfigEntry} ["aws-access-key-id"]
 * @property {ParseArgsConfigEntry} ["aws-secret-access-key"]
 * @property  {ParseArgsConfigEntry} ["aws-region"]
 * @property {ParseArgsConfigEntry} ["aws-session-token"]
 * @property {ParseArgsConfigEntry} ["libre-url"]
 */

/**
 * Represents the parsed command-line argument values provided by the user
 * when running the language fetch script.
 * @typedef {Object} ParsedCliValues
 * @property {'languages' | 'translate'} command - The action to execute ('languages' to list supported languages, 'translate' to run translation).
 * @property {string} provider - The translation service provider (e.g., 'aws', 'deepl', 'google', 'libretranslate').
 * @property {string} ["source-lang"] - The specific source language ISO code to inspect or use as a base filter (e.g., 'de').
 * @property {string[]} ["target-langs"] - An array of specific target language ISO codes to process or query.
 * @property {boolean} [force=false] - Bypass caches or existing state. In 'languages' mode, forces a fresh API fetch of supported languages; in 'translate' mode, forces re-translation of all keys, overwriting existing target entries. Defaults to false.
 * @property {string} ["api-key"] - The API authentication key supplied directly via the command line interface (used for DeepL, Google, LibreTranslate Cloud).
 * @property {string} [apiThrottleDelay] - The API throttling delay in milliseconds.
 * @property {string} [namespace="common"] - The functional namespace identifier used to locate namespace-specific translations.
 * @property {string} [tenant] - Optional tenant identifier for multi-tenant isolation (applies to both file and database storage).
 * @property {string} ["storage-mode"]="json" - The persistence mechanism or strategy used for translations.
 * @property {string} ["locales-directory"]="locales" - The relative path or directory name of the root translations folder.
 * @property {string} [prefix="{{"] - Defines the opening delimiter for dynamic variables within translation strings (e.g., '{{' in 'Hello {{name}}').
 * @property {string} [suffix="}}"] - Defines the closing delimiter for dynamic variables within translation strings (e.g., '}}' in 'Hello {{name}}').
 * @property {string} ["aws-access-key-id"] - The AWS Access Key ID supplied via the command line interface.
 * @property {string} ["aws-secret-access-key"] - The AWS Secret Access Key supplied via the command line interface.
 * @property {string} ["aws-region"] - The specific AWS geographic region to target (e.g., 'eu-central-1') supplied via the command line interface.
 * @property {string} ["aws-session-token"] - Temporary AWS session token required when using STS temporary credentials ("ASIA...").
 * @property {string} ["libre-url"] - The custom server URL for a self-hosted LibreTranslate instance.
 */

/**
 * Represents the immutable, validated scope object returned by `resolveScope()`.
 * Encapsulates directory paths, identifiers, and prefixes for single-app or multi-tenant execution.
 *
 * @typedef {Object} ResolvedScope
 * @property {string} localesDirectory - The root directory path for translations (defaults to `"locales"`).
 * @property {string | undefined} tenant - The active tenant identifier, or `undefined` when running in single-app mode.
 * @property {string} dbTenant - Normalized tenant identifier for SQLite queries (`""` when no tenant is active).
 * @property {string} namespace - The active translation namespace (defaults to `"common"`).
 * @property {string} dir - The resolved directory path for the active namespace's translation files (`<localesDirectory>/[<tenant>/]<namespace>`).
 * @property {string} id - The resolved technical scope identifier (`"<tenant>:<namespace>"` or `"<namespace>"`), used for client registration, logs, and instance isolation.
 * @property {string} prefix - Cookie/session key prefix (`"<tenant>_"` or `""`).
 */

/**
 * The shared execution context holding configuration and state for fetching, translating, and persisting language files.
 * Combines the parsed input values with runtime instances (like API clients) to orchestrate fetching available languages.
 * @typedef {Object} CliContext
 * @property {'languages' | 'translate'} command - The action to execute ('languages' to list supported languages, 'translate' to run translation).
 * @property {string} provider - The translation service provider (e.g., 'aws', 'deepl', 'google', 'libretranslate').
 * @property {string} [sourceLang] - The specific source language ISO code to inspect or use as a base filter.
 * @property {string[]} [targetLangs] - An array of specific target language ISO codes to process or query.
 * @property {boolean} forceLanguageRefresh - If true, forces a fresh fetch of supported languages from the remote translation API. If false, leverages the local JSON file cache state.
 * @property {boolean} forceRetranslate - If true, ignores existing target translations and forces re-translation of all source keys. If false, only missing keys are translated.
 * @property {string} apiKey - The API authentication key supplied directly via the command line interface (used for DeepL, Google, LibreTranslate Cloud).
 * @property {number} apiThrottleDelay - The API throttling delay in milliseconds.
 * @property {ResolvedScope} scope - The resolved, immutable scope object containing `localesDirectory`, `tenant`, `dbTenant`, `namespace`, `dir`, `id`, and `prefix`.
 * @property {string} storageMode - The persistence mechanism or strategy used for translations.
 * @property {string} prefix - Defines the opening delimiter for dynamic variables within translation strings (e.g., '{{' in 'Hello {{name}}').
 * @property {string} suffix - Defines the closing delimiter for dynamic variables within translation strings (e.g., '}}' in 'Hello {{name}}').
 * @property {string} accessKeyId - The AWS Access Key ID mapped from the CLI or environment configuration.
 * @property {string} secretAccessKey - The AWS Secret Access Key mapped from the CLI or environment configuration.
 * @property {string} awsRegion - The specific AWS region mapped from the CLI options (if omitted, the AWS SDK will resolve the region automatically via its provider chain).
 * @property {string} awsSessionToken - Temporary AWS session token required when using STS temporary credentials ("ASIA...").
 * @property {string} libreUrl - The custom server URL for a self-hosted LibreTranslate instance mapped from the CLI options.
 * @property {string} cacheFilePath - The full path to the file used to cache provider specific language lists. Both the file name and the path are determined programmatically and cannot be configured by the user.
 * @property {string} lockFilePath - The current path to the .lock file (`.${scope.namespace}-${provider}.lock`). This file name is determined programmatically and cannot be configured by the user.
 * @property {string} dbFilePath - The current path to the translations.db file inside `scope.localesDirectory`. This file name is determined programmatically and cannot be configured by the user.
 * @property {ScopedLogger} logger - Pre-configured logger function bound to the current tenant and namespace scope (`scope.id`).
 */

/**
 * @typedef {Object} LanguageValidationResult
 * @property {string} originalValue - The language code as originally provided.
 * @property {string} normalizedValue - The standardized or fallback language code applied after normalization.
 * @property {boolean} isSupported - Indicates whether the language is supported by the translation service.
 * @property {string} reasonNotFound - The reason why the language is not supported (empty if supported).
 * @property {boolean} hasChanged - True if the code was automatically corrected or mapped (e.g., "en" to "EN-US").
 * @property {string} reasonHasChanged - The reason for the automatic modification or adjustment.
 */

/**
 * @typedef {Object} SourceTargetCollision
 * @property {string} sourceOriginalValue - The language code as originally provided.
 * @property {string} sourceNormalizedValue - The standardized or fallback language code applied after normalization.
 * @property {string} targetOriginalValue - The language code as originally provided.
 * @property {string} targetNormalizedValue - The standardized or fallback language code applied after normalization.
 * @property {string} collisionReason - The explanation of the collision (e.g., if source and target languages are identical).
 */

/**
 * Represents the comprehensive results of a translation validation process.
 * Contains validation outcomes for the source language, all target languages,
 * and details regarding any conflicts between them.
 *
 * @typedef {Object} ValidationReport
 * @property {LanguageValidationResult} sourceLang - The validation result for the source language.
 * @property {LanguageValidationResult[]} targetLangs - A list of validation results for the target languages.
 * @property {SourceTargetCollision} sourceTargetCollision - Details about any conflict between source and target languages.
 */

/**
 * Represents the resolved CLI execution path based on the provided language arguments.
 *
 * @typedef {Object} LanguageDecisions
 * @property {boolean} showMasterList - True when a provider is specified without a complete source/target pair (i.e., only provider, only source, or only targets). Triggers displaying the unified language list.
 * @property {boolean} validateCombination - True if both source language and target languages are specified. Triggers a cross-validation match.
 *
 * @remarks
 * All four providers (AWS, DeepL, Google, and LibreTranslate) are normalized in the background into a unified, symmetrical list format. Because of this normalization, granular display flags (such as separate source or target list toggles) are unnecessary, collapsing all list-retrieval queries into `showMasterList`.
 */

/**
 * @typedef {Object} WritePayload
 * @property {Record<string, string>} [full] - Complete flat key-value map of all valid translations (used by file-based adapter).
 * @property {Record<string, string>} upsert - Flat key-value map of newly added or updated translations (used by DB adapter).
 * @property {string[]} remove - List of obsolete translation keys to delete (used by DB adapters).
 */

/**

/**
 * Scope input options accepted by storage factories, readers, and middleware.
 * Can either be raw scope options (`localesDirectory`, `namespace`, `tenant`)
 * or a pre-resolved `ResolvedScope` object returned by `resolveScope()`.
 *
 * @typedef {Object} ScopeInput
 * @property {string} [localesDirectory="locales"] - Base directory path for translation files.
 * @property {string} [namespace="common"] - Functional namespace identifier.
 * @property {string} [tenant] - Optional tenant identifier for multi-tenant isolation.
 */

/**
 * Configuration for initializing a storage adapter (`createFileStorage` or `createDbStorage`).
 *
 * @typedef {ScopeInput & {
 *   storageMode?: 'json' | 'db' | string,
 *   dbFilePath?: string,
 *   scope?: import('#core/scope.mjs').ResolvedScope
 * }} StorageConfig
 */

/**
 * Base configuration required to connect to a translation provider.
 *
 * @typedef {Object} ProviderConfig
 * @property {string} provider - The translation service provider (e.g., 'aws', 'deepl', 'google', 'libretranslate').
 * @property {string} scopeId - The resolved technical scope identifier combining the active tenant (omitted if default) and the functional namespace (e.g., 'auth' or 'portal_auth'), used for client registration and instance isolation.
 * @property {string} [apiKey] - The API authentication key supplied directly via the command line interface (used for DeepL, Google, LibreTranslate Cloud).
 * @property {string} [accessKeyId] - The AWS Access Key ID mapped from the CLI or environment configuration.
 * @property {string} [secretAccessKey] - The AWS Secret Access Key mapped from the CLI or environment configuration.
 * @property {string} [awsRegion] - The specific AWS region mapped from the CLI options (if omitted, the AWS SDK will resolve the region automatically via its provider chain).
 * @property {string} [awsSessionToken] - Temporary AWS session token required when using STS temporary credentials ("ASIA...").
 * @property {string} [libreUrl] - The custom server URL for a self-hosted LibreTranslate instance mapped from the CLI options.
 * @property {ScopedLogger} logger - Pre-configured logger function bound to the current tenant and namespace scope.
 */

/**
 * @typedef {Object} LanguageSettings
 * @property {string} [sourceLang] - The specific source language ISO code to inspect or use as a base filter.
 * @property {string[]} [targetLangs] - An array of specific target language ISO codes to process or query.
 * @property {boolean} [forceLanguageRefresh] - If true, forces a fresh fetch of supported languages from the remote translation API. If false, leverages the local JSON file cache state.
 * @property {number} [apiThrottleDelay] - The API throttling delay in milliseconds.
 * @property {string} [localesDirectory] - Sets the relative path to the translations folder.
 * @property {string} cacheFilePath - The full path to the file used to cache provider specific language lists. Both the file name and the path are determined programmatically and cannot be configured by the user.
 */

/**
 * @typedef {Object} TranslationSettings
 * @property {string} sourceLang - The specific source language ISO code to inspect or use as a base filter.
 * @property {string[]} targetLangs - An array of specific target language ISO codes to process or query.
 * @property {boolean} [forceRetranslate] - If true, ignores existing target translations and forces re-translation of all source keys. If false, only missing keys are translated.
 * @property {number} [apiThrottleDelay] - The API throttling delay in milliseconds.
 * @property {string} prefix - Defines the opening delimiter for dynamic variables within translation strings (e.g., '{{' in 'Hello {{name}}').
 * @property {string} suffix - Defines the closing delimiter for dynamic variables within translation strings (e.g., '}}' in 'Hello {{name}}').
 */

/**
 * Options for fetching translations from an external translation provider.
 *
 * @typedef {ProviderConfig & TranslationSettings} TranslationFetchOptions
 */

/**
 * Options for fetching the language list from an external translation provider.
 *
 * @typedef {ProviderConfig & LanguageSettings} LanguageFetchOptions
 */

/**
 * Represents a structurally unified language object mapped across all supported translation services.
 * Currently aggregates and standardizes the language lists retrieved from the four core providers:
 * AWS Translate, DeepL, Google Cloud Translation and LibreTranslate.
 *
 * @typedef {Object} UnifiedLanguage
 * @property {string} code - The provider specific language code (e.g., 'en', 'de', "zh-Hant", "pt-BR").
 * @property {string} name - The human-readable name of the language (e.g., 'English', 'German').
 * @property {boolean} supportsSource - Indicates if the provider can use this language as an original source.
 * @property {boolean} supportsTarget - Indicates if the provider can translate text into this language.
 */

/**
 * @typedef {Object} UnifiedTranslationResponse
 * @property {UnifiedTranslationResult[]} translations - The array of unified translation results.
 */

/**
 * Represents a standardized translation result across all providers, modeled after the DeepL API schema.
 * @typedef {Object} UnifiedTranslationResult
 * @property {string} text - The actual translated text.
 * @property {string} detectedSourceLanguage - The ISO code of the language detected in the source text (e.g., 'en').
 */

/**
 * Payload containing the source text(s) and language codes required for a translation request.
 *
 * @typedef {Object} TranslationPayload
 * @property {string[]} sourceText - The source text or list of texts to be translated.
 * @property {string} sourceLanguageCode - The language code of the source text (e.g., "de").
 * @property {string} targetLanguageCode - The target language code for the translation (e.g., "en").
 */

/**
 * The allowed storage modes for the translation system.
 * @typedef {'json' | 'db'} StorageMode
 */

/**
 * The allowed locale detection modes for the request cascade.
 * @typedef {'query' | 'path' | 'session' | 'cookie' | 'header' } DetectionMode
 */

/**
 * Flat key-value map of translations (e.g., `{ "auth.login.title": "Anmelden" }`).
 * @typedef {Record<string, string>} FlatTranslations
 */

/**
 * @typedef {Object} WriteDiffData
 * @property {FlatTranslations} [upsert] - Key-value pairs to insert or update.
 * @property {string[]} [remove] - Translation keys to delete.
 */

/**
 * @typedef {Object} WritePayload
 * @property {string} isoCode - The target language ISO code (e.g., "de", "en").
 * @property {WriteDiffData} data - Differential translation changes.
 */

/**
 * @typedef {Object} StorageAdapter
 * @property {(isoCode: string) => FlatTranslations} read - Reads all flat translations for a given locale.
 * @property {(isoCode: string, payload: WritePayload) => void} write - Persists differential translation changes atomically for a given locale.
 * @property {() => void} [close] - Optional cleanup hook to optimize resources and close connections.
 */

/**
 * Locale- and namespace-bound translation function returned by `translator.createScopedT(isoCode, namespace)`.
 * @typedef {(key: string, params?: InterpolationParams) => Promise<string>} ScopedT
 */

/**
 * Options for initializing a SQLite translation store via `getDbStore`.
 * @typedef {Object} DbStoreOptions
 * @property {string} [tenant] - Optional tenant identifier to isolate translations within a shared SQLite database.
 */

/**
 * Runtime translator instance returned by `await createTranslator(...)`.
 * @typedef {Object} Translator
 * @property {string} fallbackLocale - The resolved and validated fallback ISO locale code.
 * @property {string} defaultNamespace - The configured default namespace.
 * @property {(namespace: string, isoCode: string, key: string, params?: InterpolationParams) => Promise<string>} t - Translates a key for a given namespace and locale using the 4-step fallback cascade.
 * @property {(isoCode: string, namespace?: string) => ScopedT} createScopedT - Creates a bound translation function fixed to a specific locale and optional namespace.
 * @property {(requested: string | null, availableLocales: string[]) => string | null} resolveLocale - Matches a requested locale code against available locales via exact match or BCP-47 primary language subtag.
 * @property {() => Promise<TranslationDiscovery>} discover - Discovers and caches available namespaces and locales.
 * @property {(namespace?: string, isoCode?: string) => void} invalidate - Clears cached translations and discovery state.
 */

/**
 * Configuration options for initializing the runtime translator.
 * @typedef {Object} TranslatorOptions
 * @property {CachedTranslationStore} store - The shared translation store (`getDbStore` or `getFileStore`).
 * @property {string} [fallbackLocale="en"] - Required fallback ISO code validated at startup; used if a key is missing in the requested locale.
 * @property {string} [defaultNamespace="common"] - Default namespace used when calling `createScopedT` without an explicit namespace or as a final fallback namespace.
 * @property {string} [prefix="{{"] - Opening delimiter for interpolation variables (e.g., '{{' in 'Hello {{name}}'). When using defaults, single braces '{name}' are also supported.
 * @property {string} [suffix="}}"] - Closing delimiter for interpolation variables (e.g., '}}' in 'Hello {{name}}'). When using defaults, single braces '{name}' are also supported.
 */

/**
 * Framework-agnostic Node.js HTTP middleware (`(req, res, next)`) returned by `createI18nMiddleware`.
 * Compatible with Express, Connect, Polka, Restify, Fastify (`@fastify/middie`), and `node:http`.
 * @typedef {(req: I18nRequest, res: I18nResponse, next: (err?: unknown) => void) => Promise<void>} I18nMiddleware
 */

/**
 * @typedef {Object} FileTranslationReader
 * @property {(namespace: string, isoCode: string) => Promise<FlatTranslations>} read - Asynchronously reads and flattens translations for a given namespace and locale.
 * @property {() => Promise<TranslationDiscovery>} discover - Discovers available namespaces and locales on disk.
 */

/**
 * @typedef {Object} DbTranslationReader
 * @property {(namespace: string, isoCode: string) => FlatTranslations} read - Synchronously reads all flat translations for a given tenant, namespace and locale.
 * @property {() => TranslationDiscovery} discover - Discovers available namespaces and locales for the configured tenant.
 * @property {() => void} close - Closes the underlying SQLite database connection and releases file handles.
 */

/**
 * @typedef {Object} TranslationDiscovery
 * @property {string[]} namespaces - Sorted list of all unique namespaces found.
 * @property {string[]} locales - Sorted list of all unique language ISO codes found across all namespaces.
 * @property {Record<string, string[]>} available - Map of each namespace to its sorted list of available ISO codes.
 *
 * @example
 * {
 *   namespaces: ["auth", "common"],
 *   locales: ["de", "en", "fr"],
 *   available: {
 *     auth: ["de", "en"],
 *     common: ["de", "en", "fr"]
 *   }
 * }
 */

/**
 * Low-level, uncached runtime reader implemented by storage adapters (file or SQLite).
 * @typedef {Object} RawTranslationReader
 * @property {(namespace: string, isoCode: string) => FlatTranslations | Promise<FlatTranslations>} read - Reads all flat translations for a namespace and locale.
 * @property {() => TranslationDiscovery | Promise<TranslationDiscovery>} discover - Discovers available namespaces and locales.
 * @property {() => void} [close] - Optional cleanup method to release resources (e.g., DB connections).
 */

/**
 * App-wide cached translation store returned by `getFileStore` or `getDbStore`.
 * @typedef {Object} CachedTranslationStore
 * @property {(namespace: string, isoCode: string) => Promise<FlatTranslations>} get - Loads and caches translations for a namespace and locale.
 * @property {() => Promise<TranslationDiscovery>} discover - Discovers and caches available namespaces and locales.
 * @property {(namespace?: string, isoCode?: string) => void} invalidate - Clears cached entries (all, per namespace, or per namespace+locale).
 * @property {() => void} close - Clears cache and closes underlying storage resources.
 */

/**
 * Configuration options for customizing locale detection and fallback behavior in the i18n middleware.
 * @typedef {Object} MiddlewareOptions
 * @property {DetectionMode[]} [order] - Ordered list of detection strategies to determine the user's locale.
 * @property {string} [queryParam] - The query parameter name to inspect.
 * @property {string} [cookieName] - Name of the cookie storing the user's preferred locale for i18n.
 * @property {string} [sessionKey] - Session storage key holding the active browser language for i18n.
 * @property {string} [namespace] - Domain namespace bound to `req.t` and used to scope supported locales (defaults to `translator.defaultNamespace`).
 * @property {string} [scope] - Optional tenant/app prefix (`<scope>_`) automatically prepended to `cookieName` and `sessionKey` to isolate sub-apps.
 * @property {I18nCookieOptions} [cookieOptions] - Custom cookie options applied when persisting the locale via `req.setLocale()`.
 */

/**
 * Variables passed into a translation string for placeholder interpolation (e.g., `{ name: "Max", count: 3 }`).
 * Supports nested objects matching dot-notated placeholders (e.g., `{ user: { name: "Max" } }`).
 * @typedef {Record<string, unknown>} InterpolationParams
 */

/**
 * Generic HTTP cookie configuration options compatible with Express, Fastify,
 * and standard `Set-Cookie` serialization.
 *
 * @typedef {Object} I18nCookieOptions
 * @property {number} [maxAge] - Relative max age of the cookie in milliseconds (e.g., `31536000000` for 1 year).
 * @property {Date} [expires] - Explicit expiration date of the cookie in GMT/UTC.
 * @property {string} [path='/'] - Path scope for the cookie.
 * @property {string} [domain] - Domain name for the cookie.
 * @property {boolean} [secure] - Marks the cookie to be used with HTTPS only.
 * @property {boolean} [httpOnly] - Flags the cookie to be accessible only by the web server.
 * @property {boolean | 'lax' | 'strict' | 'none'} [sameSite] - Controls cross-site request behavior (`'lax'`, `'strict'`, `'none'`, or boolean).
 * @property {boolean} [signed] - Indicates whether the cookie should be signed (framework-specific).
 * @property {boolean} [partitioned] - Indicates that the cookie should be stored using partitioned storage (CHIPS).
 * @property {'low' | 'medium' | 'high'} [priority] - Specifies the cookie priority attribute.
 * @property {(val: string) => string} [encode] - Custom function used to encode the cookie value.
 */

/**
 * Options passed to `req.setLocale()`.
 *
 * @typedef {Object} SetLocaleOptions
 * @property {boolean} [persist=true] - Whether to synchronize the locale to session and cookies.
 */

/**
 * @typedef {import('node:http').IncomingMessage & {
 *   query?: Record<string, unknown>;
 *   originalUrl?: string;
 *   cookies?: Record<string, string>;
 *   session?: Record<string, unknown>;
 *   locale?: string;
 *   t?: ScopedT;
 *   setLocale?: (newLocale: string, options?: SetLocaleOptions) => boolean;
 * }} I18nRequest
 */

/**
 * @typedef {import('node:http').ServerResponse & {
 *   locals?: Record<string, unknown>;
 *   cookie?: (name: string, val: string, options?: I18nCookieOptions) => unknown;
 * }} I18nResponse
 */

/**
 * @typedef {Error & { moduleId: string }} ModuleError
 */

/**
 * @template {string} [TName=string]
 * @typedef {new (moduleId: string, message: string, originalError?: unknown) => ModuleError & { name: TName }} ModuleErrorConstructor
 */

/** @typedef {ModuleError & { name: "ArgumentsError" }} ArgumentsError */
/** @typedef {ModuleError & { name: "ConfigurationError" }} ConfigurationError */
/** @typedef {ModuleError & { name: "DbStorageError" }} DbStorageError */
/** @typedef {ModuleError & { name: "FetchingError" }} FetchingError */
/** @typedef {ModuleError & { name: "FileStorageError" }} FileStorageError */
/** @typedef {ModuleError & { name: "LockAcquisitionError" }} LockAcquisitionError */
/** @typedef {ModuleError & { name: "MiddlewareError" }} MiddlewareError */
/** @typedef {ModuleError & { name: "ValidationError" }} ValidationError */
/** @typedef {ModuleError & { name: "UnexpectedStateError" }} UnexpectedStateError */
/** @typedef {ModuleError & { name: "UnsupportedCommandError" }} UnsupportedCommandError */
/** @typedef {ModuleError & { name: "UnsupportedProviderError" }} UnsupportedProviderError */
/** @typedef {ModuleError & { name: "UnsupportedStorageError" }} UnsupportedStorageError */
/** @typedef {ModuleError & { name: "TranslationDiscoveryError" }} TranslationDiscoveryError */
/** @typedef {ModuleError & { name: "TranslationLoadError" }} TranslationLoadError */

/**
 * Base context properties bound when creating a scoped logger.
 * @typedef {Object} ScopedLoggerBaseParams
 * @property {string} scopeId - Technical isolation key derived from tenant and namespace (e.g., `'auth'`, `'portal_auth'`).
 */

/**
 * Payload parameters passed when invoking the scoped logger.
 * @typedef {Object} ScopedLoggerCallParams
 * @property {string} moduleId - The unique identifier of the module triggering the log.
 * @property {string} message - The main log message text.
 * @property {number} level - The numeric log level (e.g., `0` for error, `1` for warn).
 * @property {Error | null} [error=null] - Optional error object to append a structured message and stack trace.
 */

/**
 * Complete log entry parameters combining bound context and call payload.
 * @typedef {ScopedLoggerBaseParams & ScopedLoggerCallParams} LogParams
 */

/**
 * Pre-configured logger function that automatically includes bound context properties.
 * @typedef {(params: ScopedLoggerCallParams & Partial<ScopedLoggerBaseParams>) => void} ScopedLogger
 */
