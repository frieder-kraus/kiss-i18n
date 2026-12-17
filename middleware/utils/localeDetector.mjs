import {
	DETECTION_MODES,
	ISO_LOCALE_REGEX,
} from "#constants/i18nConstants.mjs";
import { localeParser } from "#middlewareUtils/localeParser.mjs";

/**
 * Dynamically detects the locale based on the configured priority order.
 *
 * @param {import('#core/types.jsdoc.mjs').I18nRequest} request - The incoming HTTP request.
 * @param {string[]} order - Ordered list of detection modes (e.g., `[MODES.url, MODES.cookie, MODES.header]`).
 * @param {object} [options={}] - Optional configuration settings for individual detection modes.
 * @param {string} [options.cookieName] - Name of the HTTP cookie used to persist and detect the user's preferred locale.
 * @param {string} [options.sessionKey] - Property key on `request.session` storing the user's locale.
 * @param {string} [options.queryParam] - The query parameter name to inspect.
 * @param {(isoCode: string) => boolean} [options.isSupported] - Predicate verifying whether a detected locale is supported.
 * @returns {string|null} The detected language ISO code (e.g., "de", "en-US", "zh-Hant"), or `null` if none matched.
 */
export default function detectLocale(request, order, options = {}) {
	const isSupported = options.isSupported ?? (() => true);
	const normalizedOptions = { ...options, isSupported };

	for (const mode of order) {
		const detector = DETECTORS[mode];
		if (!detector) {
			throw new Error(`Unexpected mode: ${mode}`);
		}

		const isoCode = detector(request, normalizedOptions);

		if (isoCode && isSupported(isoCode)) {
			return isoCode;
		}
	}

	return null;
}

/**
 * Internal helper to manually parse the raw `Cookie` header if no `cookie-parser` middleware is present.
 *
 * @param {import('#core/types.jsdoc.mjs').I18nRequest} request - The incoming HTTP request.
 * @param {string} cookieName - Name of the HTTP cookie used to persist and detect the user's preferred locale.
 * @returns {string|null} The decoded cookie value, or `null` if not found or invalid.
 */
function parseRawCookieHeader(request, cookieName) {
	const rawCookieHeader = request?.headers?.cookie;
	if (!rawCookieHeader || typeof rawCookieHeader !== "string") {
		return null;
	}

	const cookies = rawCookieHeader.split(";");

	for (const cookie of cookies) {
		const separatorIndex = cookie.indexOf("=");
		if (separatorIndex === -1) continue;

		const key = cookie.slice(0, separatorIndex).trim();
		const value = cookie.slice(separatorIndex + 1).trim();

		if (key === cookieName && value) {
			try {
				const decodedValue = decodeURIComponent(value).trim();
				if (decodedValue.length > 0) {
					return decodedValue;
				}
			} catch {
				// Ungültiges URI-Encoding im Cookie ignorieren
				return null;
			}
		}
	}
	return null;
}

/**
 * Extracts the ISO locale code from signed cookies, standard cookies, or the raw `Cookie` header.
 *
 * @param {import('#core/types.jsdoc.mjs').I18nRequest} request - The incoming HTTP request.
 * @param {string} cookieName - Name of the HTTP cookie used to persist and detect the user's preferred locale.
 * @returns {string|null} The detected ISO locale string, or `null` if the cookie is missing or invalid.
 */
function getIsoCodeFromCookie(request, cookieName) {
	if (request?.signedCookies && typeof request.signedCookies === "object") {
		const signedLocale = request.signedCookies[cookieName];
		if (typeof signedLocale === "string" && signedLocale.trim().length > 0) {
			return signedLocale.trim();
		}
	}

	if (request?.cookies && typeof request.cookies === "object") {
		const normalLocale = request.cookies[cookieName];
		if (typeof normalLocale === "string" && normalLocale.trim().length > 0) {
			return normalLocale.trim();
		}
	}

	return parseRawCookieHeader(request, cookieName);
}

/**
 * Extracts and validates the ISO locale code from a query parameter in the request URL
 * without mutating the request object.
 *
 * @param {import('#core/types.jsdoc.mjs').I18nRequest} request - The incoming HTTP request.
 * @param {string} [paramName="lang"] - The query parameter name to inspect.
 * @returns {string|null} The detected ISO locale code (e.g., `"de"`, `"en-US"`), or `null` if missing or invalid.
 */
function getIsoCodeFromQuery(request, paramName = "lang") {
	let rawValue = request?.query?.[paramName];
	if (Array.isArray(rawValue)) rawValue = rawValue[0];

	if (
		typeof rawValue !== "string" &&
		typeof request?.url === "string" &&
		request.url.includes("?")
	) {
		try {
			const parsed = new URL(request.url, "http://localhost");
			rawValue = parsed.searchParams.get(paramName) ?? undefined;
		} catch {
			return null;
		}
	}

	const trimmed = typeof rawValue === "string" ? rawValue.trim() : "";
	if (trimmed && ISO_LOCALE_REGEX.test(trimmed)) {
		return trimmed;
	}

	return null;
}

/**
 * Extracts the ISO locale code from the first structural segment of the request URL path.
 * Validates the segment against an ISO locale pattern to avoid false positives on regular routes (e.g., `/about`).
 *
 * @param {import('#core/types.jsdoc.mjs').I18nRequest} request - The incoming HTTP request.
 * @returns {string|null} The detected ISO locale code (e.g., `"de"`, `"en-US"`), or `null` if none matched.
 */
function getIsoCodeFromPath(request) {
	const urlPath = request?.path;
	if (!urlPath || typeof urlPath !== "string") return null;

	const firstSegment = urlPath
		.split("/")
		.find((segment) => segment.trim().length > 0)
		?.trim();

	// nur zurückgeben, wenn es tatsächlich wie ein ISO-Code aussieht (nicht "/about")
	if (firstSegment && ISO_LOCALE_REGEX.test(firstSegment)) {
		return firstSegment;
	}

	return null;
}

/**
 * Extracts the ISO locale code from the persistent server-side Express session.
 *
 * @param {import('#core/types.jsdoc.mjs').I18nRequest} request - The incoming HTTP request.
 * @param {string} [sessionKey] - Property key on `request.session` storing the user's locale.
 * @returns {string|null} The detected ISO locale code, or null if not found/invalid.
 */
function getIsoCodeFromSession(request, sessionKey) {
	const locale = request?.session?.[sessionKey];

	if (typeof locale === "string" && locale.trim().length > 0) {
		return locale.trim();
	}

	return null;
}

/**
 * Mapping of detection modes to their corresponding resolver functions.
 *
 * @type {Record<string, (request: import('#core/types.jsdoc.mjs').I18nRequest, options: { cookieName?: string, sessionKey?: string, queryParam?: string, paramName?: string, isSupported: (isoCode: string) => boolean }) => string|null>}
 */
const DETECTORS = {
	[DETECTION_MODES.header]: (req, { isSupported }) => {
		const rawHeader = req?.headers?.["accept-language"];
		if (!rawHeader) return null;

		const sortedList =
			localeParser.getAcceptedLanguagesSortedByUserPreference(rawHeader);

		for (const lang of sortedList) {
			if (isSupported(lang)) {
				return lang;
			}
		}

		return null;
	},
	[DETECTION_MODES.cookie]: (req, { cookieName }) =>
		getIsoCodeFromCookie(req, cookieName),
	[DETECTION_MODES.query]: (req, { queryParam, paramName }) =>
		getIsoCodeFromQuery(req, queryParam ?? paramName),
	[DETECTION_MODES.path]: (req) => getIsoCodeFromPath(req),
	[DETECTION_MODES.session]: (req, { sessionKey }) =>
		getIsoCodeFromSession(req, sessionKey),
};
