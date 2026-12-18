import {
	ALLOWED_DETECTION_MODES,
	DEFAULT_COOKIE_NAME,
	DEFAULT_COOKIE_OPTIONS,
	DEFAULT_DETECTION_ORDER,
	DEFAULT_QUERY_PARAM,
	DEFAULT_SESSION_KEY,
	REQUIRED_TRANSLATOR_METHODS,
} from "#constants/i18nConstants.mjs";
import { resolveScope } from "#core/scope.mjs";
import { MiddlewareError, ValidationError } from "#errors/i18nErrors.mjs";
import detectLocale from "#middlewareUtils/localeDetector.mjs";
import {
	assertNonEmptyString,
	assertSafeIdentifier,
} from "#utils/assertions.mjs";
import getModuleId from "#utils/moduleId.mjs";

/**
 * Framework-agnostic Node.js HTTP middleware (`(req, res, next)`) compatible with
 * Express, Connect, Polka, Restify, Fastify (`@fastify/middie`), and `node:http`.
 *
 * Detects and validates the request locale against `translator.discover()` and attaches
 * `req.locale`, `req.t`, `req.setLocale`, and `res.locals.t` / `res.locals.locale`.
 *
 * @param {import('#core/types.jsdoc.mjs').Translator} translator - Runtime translator instance returned by `createTranslator`.
 * @param {import('#core/types.jsdoc.mjs').MiddlewareOptions & { scope?: string }} [rawOptions] - Configuration options for the i18n middleware.
 * @returns {import('#core/types.jsdoc.mjs').I18nMiddleware}
 */
export function createI18nMiddleware(translator, rawOptions = {}) {
	assertTranslator(translator);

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

	// Löst tenant (optional) und namespace (Default: translator.defaultNamespace) einheitlich auf
	const scope = resolveScope({
		tenant: rawOptions.tenant,
		namespace: rawOptions.namespace ?? translator.defaultNamespace,
	});

	const config = {
		order: rawOptions.order ?? DEFAULT_DETECTION_ORDER,
		queryParam: rawOptions.queryParam ?? DEFAULT_QUERY_PARAM,
		cookieName:
			rawOptions.cookieName ?? `${scope.prefix}${DEFAULT_COOKIE_NAME}`,
		sessionKey:
			rawOptions.sessionKey ?? `${scope.prefix}${DEFAULT_SESSION_KEY}`,
		namespace: scope.namespace,
		cookieOptions: rawOptions.cookieOptions ?? {},
	};

	assertMiddlewareOptions(config);

	const {
		order,
		queryParam,
		cookieName,
		sessionKey,
		namespace,
		cookieOptions,
	} = config;

	return async (req, res, next) => {
		try {
			const { locales, available } = await translator.discover();

			// Nutzt die Sprachen des konfigurierten Namespace (falls vorhanden), sonst alle entdeckten Sprachen
			const supportedLocales =
				(namespace && available?.[namespace]?.length > 0
					? available[namespace]
					: locales) ?? [];

			// 1. Rohe Sprache vom Client erkennen (Query, Cookie, Session, Header)
			const detected = detectLocale(req, order, {
				cookieName,
				sessionKey,
				queryParam,
				isSupported: (isoCode) =>
					Boolean(translator.resolveLocale(isoCode, supportedLocales)),
			});

			// 2. Gegen unterstützte Sprachen matchen (inkl. en <-> en-GB) oder deterministisch auf fallbackLocale zurückfallen
			const locale =
				translator.resolveLocale(detected, supportedLocales) ??
				translator.fallbackLocale;

			// 3. Namespace sauber an createScopedT übergeben!
			const scopedT = translator.createScopedT(locale, namespace);

			req.locale = locale;
			req.t = scopedT;
			req.setLocale = (newLocale, options) =>
				applyLocale(
					req,
					res,
					{
						newLocale,
						supportedLocales,
						translator,
						namespace,
						cookieName,
						sessionKey,
						cookieOptions,
					},
					options
				);

			if (res.locals) {
				res.locals.locale = locale;
				res.locals.t = scopedT;
			}

			return next();
		} catch (error) {
			return next(
				new MiddlewareError(
					getModuleId(import.meta.filename),
					`Failed to resolve locale and initialize translator for request "${req.method} ${req.originalUrl ?? req.url}".`,
					error
				)
			);
		}
	};
}

/**
 * Updates the active locale for the current request and optionally persists it
 * to the user's session and/or cookie.
 *
 * @param {import('#core/types.jsdoc.mjs').I18nRequest} req - The incoming HTTP request object.
 * @param {import('#core/types.jsdoc.mjs').I18nResponse} res - The outgoing HTTP response object.
 * @param {Object} context - The i18n context and middleware configuration.
 * @param {string} context.newLocale - The target locale code to apply (e.g., "de", "en", "fr").
 * @param {string[]} context.supportedLocales - List of valid locale codes allowed for this context.
 * @param {import('#core/types.jsdoc.mjs').Translator} context.translator - The translator instance.
 * @param {string} context.namespace - Active namespace bound to this middleware instance.
 * @param {string} [context.cookieName] - Name of the cookie used to store the locale.
 * @param {string} [context.sessionKey] - Key used to store the locale inside `req.session`.
 * @param {import('#core/types.jsdoc.mjs').I18nCookieOptions} [context.cookieOptions] - Custom cookie options overriding the defaults.
 * @param {import('#core/types.jsdoc.mjs').SetLocaleOptions} [options={}] - Optional behavior flags for this invocation.
 * @returns {boolean} `true` if the locale was valid and applied; `false` if `newLocale` is not supported.
 */
function applyLocale(
	req,
	res,
	{
		newLocale,
		supportedLocales,
		translator,
		namespace,
		cookieName,
		sessionKey,
		cookieOptions,
	},
	options = {}
) {
	const resolvedLocale = translator.resolveLocale(newLocale, supportedLocales);
	if (!resolvedLocale) {
		return false;
	}

	// 1. Aktuellen Request sofort aktualisieren (inkl. Namespace)
	const newScopedT = translator.createScopedT(resolvedLocale, namespace);
	req.locale = resolvedLocale;
	req.t = newScopedT;

	if (res.locals) {
		res.locals.locale = resolvedLocale;
		res.locals.t = newScopedT;
	}

	// 2. Session & Cookie synchron halten
	const { persist = true } = options;
	if (persist) {
		if (req.session && sessionKey) {
			req.session[sessionKey] = resolvedLocale;
		}
		if (typeof res.cookie === "function" && cookieName) {
			res.cookie(cookieName, resolvedLocale, {
				...DEFAULT_COOKIE_OPTIONS,
				...cookieOptions,
			});
		}
	}

	return true;
}

/**
 * Asserts that the provided translator implements the required `Translator` interface.
 *
 * @param {unknown} translator - The translator instance to validate.
 * @throws {import('#core/types.jsdoc.mjs').ValidationError} If `translator` is invalid.
 */
function assertTranslator(translator) {
	if (
		typeof translator !== "object" ||
		translator === null ||
		Array.isArray(translator)
	) {
		throw new ValidationError(
			getModuleId(import.meta.filename),
			"Invalid configuration: translator must be an object."
		);
	}

	const missingMethods = REQUIRED_TRANSLATOR_METHODS.filter(
		(method) => typeof translator[method] !== "function"
	);

	if (missingMethods.length > 0) {
		throw new ValidationError(
			getModuleId(import.meta.filename),
			`Invalid configuration: translator is missing required method(s): ${missingMethods.join(", ")}.`
		);
	}

	assertNonEmptyString(translator.fallbackLocale, "translator.fallbackLocale");
	assertNonEmptyString(
		translator.defaultNamespace,
		"translator.defaultNamespace"
	);
}

/**
 * Validates the normalized middleware configuration object.
 *
 * @param {import('#core/types.jsdoc.mjs').MiddlewareOptions & { scope?: string }} config
 */
function assertMiddlewareOptions(config) {
	if (!Array.isArray(config.order) || config.order.length === 0) {
		throw new ValidationError(
			getModuleId(import.meta.filename),
			"Invalid configuration: order must be a non-empty array."
		);
	}

	for (const mode of config.order) {
		if (!ALLOWED_DETECTION_MODES.includes(mode)) {
			throw new ValidationError(
				getModuleId(import.meta.filename),
				`Invalid configuration: unknown locale detection mode "${mode}".`
			);
		}
	}

	assertNonEmptyString(config.queryParam, "queryParam");
	assertNonEmptyString(config.cookieName, "cookieName");
	assertNonEmptyString(config.sessionKey, "sessionKey");

	if (config.namespace !== undefined) {
		assertNonEmptyString(config.namespace, "namespace");
		assertSafeIdentifier(
			config.namespace,
			"namespace",
			getModuleId(import.meta.filename)
		);
	}

	if (
		typeof config.cookieOptions !== "object" ||
		config.cookieOptions === null ||
		Array.isArray(config.cookieOptions)
	) {
		throw new ValidationError(
			getModuleId(import.meta.filename),
			"Invalid configuration: cookieOptions must be a plain object."
		);
	}
}
