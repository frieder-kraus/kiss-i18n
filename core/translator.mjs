import {
	DEFAULT_INTERPOLATION_PREFIX,
	DEFAULT_INTERPOLATION_SUFFIX,
	DEFAULT_NAMESPACE,
	FALLBACK_LOCALE,
	ISO_LOCALE_REGEX,
	REQUIRED_STORAGE_METHODS,
} from "#constants/i18nConstants.mjs";
import { ValidationError } from "#errors/i18nErrors.mjs";
import {
	assertNonEmptyString,
	assertSafeIdentifier,
} from "#utils/assertions.mjs";
import getModuleId from "#utils/moduleId.mjs";

/**
 * Creates a configured, validated translator instance for resolving localized strings,
 * interpolating variables, and discovering available translations.
 *
 * Performs a fail-fast validation upon initialization to ensure the configured
 * `fallbackLocale` exists and is non-empty inside `defaultNamespace`.
 *
 * @param {import('#core/types.jsdoc.mjs').TranslatorOptions} rawOptions - Configuration options for the translator.
 * @returns {Promise<import('#core/types.jsdoc.mjs').Translator>} The initialized translator instance.
 * @throws {import('#core/types.jsdoc.mjs').ValidationError} If configuration is invalid or the fallback locale is missing/empty.
 */
export async function createTranslator(rawOptions = {}) {
	if (
		typeof rawOptions !== "object" ||
		rawOptions === null ||
		Array.isArray(rawOptions)
	) {
		throw new ValidationError(
			getModuleId(import.meta.filename),
			"Invalid configuration: options must be a plain object."
		);
	}

	const config = {
		store: rawOptions.store,
		fallbackLocale: rawOptions.fallbackLocale ?? FALLBACK_LOCALE,
		defaultNamespace: rawOptions.defaultNamespace ?? DEFAULT_NAMESPACE,
		prefix: rawOptions.prefix ?? DEFAULT_INTERPOLATION_PREFIX,
		suffix: rawOptions.suffix ?? DEFAULT_INTERPOLATION_SUFFIX,
	};

	assertOptions(config);

	const { store, fallbackLocale, defaultNamespace, prefix, suffix } = config;

	// FAIL-FAST: Sicherstellen, dass fallbackLocale im defaultNamespace existiert und nicht leer ist
	const resolvedFallbackLocale = await resolveAndValidateFallback(
		store,
		defaultNamespace,
		fallbackLocale
	);

	const hasCustomDelimiters =
		prefix !== DEFAULT_INTERPOLATION_PREFIX ||
		suffix !== DEFAULT_INTERPOLATION_SUFFIX;

	// wenn !hasCustomDelimiters, wird als komfort-funktion eine zweite capture group gesetzt,
	// falls anwender einfache geschweifte Klammern als delimiter verwenden { user.name }
	const interpolationPattern = new RegExp(
		hasCustomDelimiters
			? `${escapeRegex(prefix)}\\s*([\\w.-]+)\\s*${escapeRegex(suffix)}`
			: `${escapeRegex(prefix)}\\s*([\\w.-]+)\\s*${escapeRegex(suffix)}|\\{\\s*([\\w.-]+)\\s*\\}`,
		"g"
	);

	/**
	 * Translates a key for a given namespace and locale using a 4-step fallback cascade:
	 * 1. target namespace + target locale
	 * 2. target namespace + fallback locale
	 * 3. default namespace + target locale
	 * 4. default namespace + fallback locale
	 *
	 * @param {string} namespace - Translation namespace (e.g., "common", "auth").
	 * @param {string} isoCode - Target language ISO code (e.g., "de", "en").
	 * @param {string} key - Dot-notated flat translation key (e.g., "login.button").
	 * @param {import('#core/types.jsdoc.mjs').InterpolationParams} [params] - Optional placeholder variables.
	 * @returns {Promise<string>} The resolved translation, fallback translation, or the key itself if missing.
	 */
	async function t(namespace, isoCode, key, params) {
		// 1. Ziel-Namespace + Ziel-Sprache
		const translations = await store.get(namespace, isoCode);
		let value = translations[key];

		// 2. Ziel-Namespace + Fallback-Sprache
		if (value === undefined && resolvedFallbackLocale !== isoCode) {
			const fallbackTranslations = await store.get(
				namespace,
				resolvedFallbackLocale
			);
			value = fallbackTranslations[key];
		}

		// 3. Default-Namespace + Ziel-Sprache (falls abweichend vom Ziel-Namespace)
		if (value === undefined && namespace !== defaultNamespace) {
			const defaultNsTranslations = await store.get(defaultNamespace, isoCode);
			value = defaultNsTranslations[key];
		}

		// 4. Default-Namespace + Fallback-Sprache (garantiertes Sicherheitsnetz)
		if (
			value === undefined &&
			namespace !== defaultNamespace &&
			resolvedFallbackLocale !== isoCode
		) {
			const defaultFallbackTranslations = await store.get(
				defaultNamespace,
				resolvedFallbackLocale
			);
			value = defaultFallbackTranslations[key];
		}

		// Letzter Ausweg: Key zurückgeben, damit fehlende Übersetzungen nicht die UI zerschießen
		if (value === undefined) {
			return key;
		}

		return interpolate(value, params, interpolationPattern);
	}

	/**
	 * Creates a bound translation function fixed to a specific locale and namespace.
	 * Ideal for passing into components, templates, or request handlers.
	 *
	 * @param {string} isoCode - Target language ISO code.
	 * @param {string} [namespace] - Translation namespace (defaults to `defaultNamespace`).
	 * @returns {import('#core/types.jsdoc.mjs').ScopedT}
	 */
	function createScopedT(isoCode, namespace = defaultNamespace) {
		return (key, params) => t(namespace, isoCode, key, params);
	}

	return Object.freeze({
		get fallbackLocale() {
			return resolvedFallbackLocale;
		},
		get defaultNamespace() {
			return defaultNamespace;
		},
		t,
		createScopedT,
		resolveLocale: resolveLocaleMatch,
		discover: () => store.discover(),
		invalidate: (namespace, isoCode) => store.invalidate(namespace, isoCode),
	});
}

/**
 * Resolves the configured `fallbackLocale` (e.g., "en") against the actual locales
 * available in `defaultNamespace` (e.g., ["de", "en-GB"] -> "en-GB") and verifies
 * that the resolved fallback resource is non-empty.
 *
 * @param {import('#core/types.jsdoc.mjs').CachedTranslationStore} store
 * @param {string} defaultNamespace
 * @param {string} requestedFallback
 * @returns {Promise<string>} The resolved, validated fallback locale code.
 * @throws {import('#core/types.jsdoc.mjs').ValidationError}
 */
async function resolveAndValidateFallback(
	store,
	defaultNamespace,
	requestedFallback
) {
	const discovery = await store.discover();
	const availableInDefaultNs = discovery.available?.[defaultNamespace] ?? [];

	const matchedFallback = resolveLocaleMatch(
		requestedFallback,
		availableInDefaultNs
	);

	if (!matchedFallback) {
		throw new ValidationError(
			getModuleId(import.meta.filename),
			`Fallback locale "${requestedFallback}" (or a matching language variant) was not found in default namespace "${defaultNamespace}". Available locales: [${availableInDefaultNs.join(", ") || "none"}].`
		);
	}

	const fallbackData = await store.get(defaultNamespace, matchedFallback);
	if (!fallbackData || Object.keys(fallbackData).length === 0) {
		throw new ValidationError(
			getModuleId(import.meta.filename),
			`Resolved fallback locale "${matchedFallback}" in default namespace "${defaultNamespace}" is empty.`
		);
	}

	return matchedFallback;
}

/**
 * Matches a requested locale (e.g., "en" or "de-AT") against available locales
 * (e.g., ["de", "en-GB"]) via exact match or BCP 47 primary language subtag (`Intl.Locale`).
 *
 * @param {string|null} requested
 * @param {string[]} availableLocales
 * @returns {string|null}
 */
function resolveLocaleMatch(requested, availableLocales) {
	if (!Array.isArray(availableLocales) || availableLocales.length === 0) {
		return null;
	}

	if (!requested || availableLocales.length === 0) {
		return null;
	}

	const exact = availableLocales.find(
		(loc) => loc.toLowerCase() === requested.toLowerCase()
	);
	if (exact) return exact;

	try {
		const targetLang = new Intl.Locale(requested).language;
		return (
			availableLocales.find((loc) => {
				try {
					return new Intl.Locale(loc).language === targetLang;
				} catch {
					return loc.split("-")[0].toLowerCase() === targetLang;
				}
			}) ?? null
		);
	} catch {
		const base = requested.split("-")[0].toLowerCase();
		return (
			availableLocales.find(
				(loc) => loc.split("-")[0].toLowerCase() === base
			) ?? null
		);
	}
}

/**
 * Escapes special regular expression characters in a string.
 * @param {string} str
 * @returns {string}
 */
function escapeRegex(str) {
	return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Resolves a dot-separated path (e.g., "user.name") safely on an object.
 * @param {Record<string, unknown>} obj
 * @param {string} path
 * @returns {unknown}
 */
function getNestedValue(obj, path) {
	return path.split(".").reduce((current, part) => {
		if (
			current !== null &&
			current !== undefined &&
			typeof current === "object" &&
			Object.prototype.hasOwnProperty.call(current, part)
		) {
			return /** @type {Record<string, unknown>} */ (current)[part];
		}
		return undefined;
	}, /** @type {unknown} */ (obj));
}

/**
 * Replaces placeholder variables in a template string with values from `params`.
 * Supports flat keys (e.g., `{{name}}`) and dot-separated nested paths (e.g., `{{user.name}}`).
 *
 * @param {string} template - Translation string containing placeholders.
 * @param {Record<string, unknown>} [params] - Key-value map of interpolation variables.
 * @param {RegExp} pattern - Compiled regex pattern matching placeholder delimiters (default or custom).
 * @returns {string}
 */
function interpolate(template, params, pattern) {
	if (!params) return template;

	return template.replace(pattern, (match, group1, group2) => {
		const key = group1 ?? group2;
		const value = getNestedValue(params, key);
		return value !== undefined &&
			value !== null &&
			typeof value !== "object" &&
			typeof value !== "function"
			? String(value)
			: match;
	});
}

/**
 * Asserts that the provided store object implements the required `CachedTranslationStore`
 * contract (`get`, `discover`, `invalidate`, `close`).
 *
 * @param {unknown} store - The store instance to validate.
 * @param {string} [optionName="store"] - The configuration property name used in error messages.
 * @throws {import('#core/types.jsdoc.mjs').ValidationError}
 */
function assertStore(store, optionName = "store") {
	if (typeof store !== "object" || store === null || Array.isArray(store)) {
		throw new ValidationError(
			getModuleId(import.meta.filename),
			`Invalid configuration: ${optionName} must be an object.`
		);
	}

	const missingMethods = REQUIRED_STORAGE_METHODS.filter(
		(method) => typeof store[method] !== "function"
	);

	if (missingMethods.length > 0) {
		throw new ValidationError(
			getModuleId(import.meta.filename),
			`Invalid configuration: ${optionName} is missing required method(s): ${missingMethods.join(", ")}.`
		);
	}
}

/**
 * Validates that both interpolation delimiters are non-empty strings.
 *
 * @param {{ interpolationPrefix: unknown, interpolationSuffix: unknown }} delimiters
 * @throws {import('#core/types.jsdoc.mjs').ValidationError}
 */
function assertDelimiters({ interpolationPrefix, interpolationSuffix }) {
	if (
		typeof interpolationPrefix !== "string" ||
		interpolationPrefix.trim() === ""
	) {
		throw new ValidationError(
			getModuleId(import.meta.filename),
			"Invalid configuration: opening delimiter sequence must be a non-empty string."
		);
	}

	if (
		typeof interpolationSuffix !== "string" ||
		interpolationSuffix.trim() === ""
	) {
		throw new ValidationError(
			getModuleId(import.meta.filename),
			"Invalid configuration: closing delimiter sequence must be a non-empty string."
		);
	}
}

/**
 * Validates all configuration options passed to `createTranslator`.
 *
 * @param {Record<string, unknown>} config
 * @throws {import('#core/types.jsdoc.mjs').ValidationError}
 */
function assertOptions(config = {}) {
	if (typeof config !== "object" || config === null || Array.isArray(config)) {
		throw new ValidationError(
			getModuleId(import.meta.filename),
			"Invalid configuration: options must be a plain object."
		);
	}

	assertStore(config.store);

	assertNonEmptyString(
		config.defaultNamespace,
		"defaultNamespace",
		getModuleId(import.meta.filename)
	);

	assertNonEmptyString(
		config.fallbackLocale,
		"fallbackLocale",
		getModuleId(import.meta.filename)
	);

	if (!ISO_LOCALE_REGEX.test(/** @type {string} */ (config.fallbackLocale))) {
		throw new ValidationError(
			getModuleId(import.meta.filename),
			`Invalid configuration: fallbackLocale "${config.fallbackLocale}" does not match a valid ISO locale format.`
		);
	}

	assertDelimiters({
		interpolationPrefix: config.prefix,
		interpolationSuffix: config.suffix,
	});

	assertSafeIdentifier(
		config.defaultNamespace,
		"defaultNamespace",
		getModuleId(import.meta.filename)
	);
}
