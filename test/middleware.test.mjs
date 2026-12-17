import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { createI18nMiddleware, createTranslator } from "kiss-i18n";

import { createMockStore } from "./helpers/mockStore.mjs";

/**
 * Hilfsfunktion zur Simulation eines HTTP-Requests durch die Middleware.
 */
function runMiddleware(middleware, reqOverrides = {}) {
	return new Promise((resolve, reject) => {
		const cookiesSet = {};
		const req = {
			method: "GET",
			url: "/",
			headers: {},
			query: {},
			cookies: {},
			session: {},
			...reqOverrides,
			// Falls reqOverrides headers enthält, mergen wir sie sauber statt sie komplett zu überschreiben
		};

		const res = {
			locals: {},
			cookiesSet,
			cookie(name, val, opts) {
				cookiesSet[name] = { val, opts };
			},
		};

		let nextCalled = false;
		middleware(req, res, (err) => {
			nextCalled = true;
			if (err) return reject(err);
			resolve({ req, res, nextCalled });
		});
	});
}

describe("i18nMiddleware", () => {
	const store = createMockStore({
		common: {
			de: { welcome: "Willkommen" },
			"en-GB": { welcome: "Welcome (UK)" },
		},
		auth: {
			de: { login: "Einloggen" },
			"en-GB": { login: "Log in (UK)" },
		},
	});

	let translator;

	// Spart das wiederholte Erstellen in jedem einzelnen Test
	beforeEach(async () => {
		translator = await createTranslator({
			store,
			defaultNamespace: "common",
			fallbackLocale: "en-GB",
		});
	});

	it("matches regional client locale to base server locale (de-AT -> de)", async () => {
		const middleware = createI18nMiddleware(translator);

		const { req, nextCalled } = await runMiddleware(middleware, {
			headers: { "accept-language": "de-AT" },
		});

		assert.strictEqual(nextCalled, true);
		assert.strictEqual(req.locale, "de");
		assert.strictEqual(await req.t("welcome"), "Willkommen");
	});

	it("matches base client locale to regional server locale (en -> en-GB)", async () => {
		// Eigener Translator, da fallbackLocale hier bewusst "de" sein muss
		const customTranslator = await createTranslator({
			store,
			fallbackLocale: "de",
		});
		const middleware = createI18nMiddleware(customTranslator);

		const { req } = await runMiddleware(middleware, {
			headers: { "accept-language": "en" },
		});

		assert.strictEqual(req.locale, "en-GB");
		assert.strictEqual(await req.t("welcome"), "Welcome (UK)");
	});

	it("falls back deterministically to fallbackLocale when requested locale is unsupported", async () => {
		const middleware = createI18nMiddleware(translator);

		const { req } = await runMiddleware(middleware, {
			headers: { "accept-language": "ja-JP" },
		});

		assert.strictEqual(req.locale, "en-GB");
	});

	it("prioritizes query/cookie/session over Accept-Language header", async () => {
		const middleware = createI18nMiddleware(translator);

		const { req } = await runMiddleware(middleware, {
			headers: { "accept-language": "en-GB" },
			cookies: { kiss_i18n: "de" },
		});

		assert.strictEqual(req.locale, "de");
		assert.strictEqual(await req.t("welcome"), "Willkommen");
	});

	it("binds custom namespace configured in middleware options", async () => {
		const middleware = createI18nMiddleware(translator, {
			namespace: "auth",
		});

		const { req } = await runMiddleware(middleware, {
			headers: { "accept-language": "de" },
		});

		assert.strictEqual(await req.t("login"), "Einloggen");
	});

	it("updates request state, session and cookie via req.setLocale() and ignores unsupported locales", async () => {
		const middleware = createI18nMiddleware(translator);

		const { req, res } = await runMiddleware(middleware);
		assert.strictEqual(req.locale, "en-GB");

		// 1. Gültige Sprache setzen
		const applied = req.setLocale("de-CH");
		assert.strictEqual(applied, true);
		assert.strictEqual(req.locale, "de");
		assert.strictEqual(await req.t("welcome"), "Willkommen");
		assert.strictEqual(req.session.kiss_i18n, "de");
		assert.strictEqual(res.cookiesSet.kiss_i18n.val, "de");

		// 2. Ungültige Sprache darf aktuellen Zustand nicht zerstören
		const rejected = req.setLocale("fr-FR");
		assert.strictEqual(rejected, false);
		assert.strictEqual(req.locale, "de");
	});

	it("works safely when req.session or res.cookie are unavailable (stateless requests)", async () => {
		const middleware = createI18nMiddleware(translator);

		const { req } = await runMiddleware(middleware, {
			session: undefined, // z.B. API ohne express-session
		});

		assert.doesNotThrow(() => req.setLocale("de"));
		assert.strictEqual(req.locale, "de");
	});

	it("isolates cookies and sessions between tenants using `tenant`", async () => {
		const portalMiddleware = createI18nMiddleware(translator, {
			tenant: "portal",
		});
		const adminMiddleware = createI18nMiddleware(translator, {
			tenant: "admin",
		});

		const sharedSession = {};

		const portalRun = await runMiddleware(portalMiddleware, {
			session: sharedSession,
		});
		portalRun.req.setLocale("de");

		const adminRun = await runMiddleware(adminMiddleware, {
			session: sharedSession,
		});

		assert.strictEqual(sharedSession.portal_kiss_i18n, "de");
		assert.strictEqual(adminRun.req.locale, "en-GB");
	});

	it("rejects empty string for `tenant` in middleware options", () => {
		assert.throws(() => createI18nMiddleware(translator, { tenant: "" }), {
			name: "ValidationError",
			message: /tenant.*non-empty string/,
		});
	});

	describe("Locale Detection & Quality Weights (localeDetector)", () => {
		it("respects Accept-Language quality weights (q-factors) in descending order", async () => {
			const middleware = createI18nMiddleware(translator);

			// Browser schickt Englisch zuerst, aber Deutsch hat höhere Gewichtung (q=0.9 > q=0.8)
			const { req } = await runMiddleware(middleware, {
				headers: {
					"accept-language": "fr-CH, en-US;q=0.8, de-DE;q=0.9",
				},
			});

			assert.strictEqual(req.locale, "de");
		});

		it("prioritizes query parameters (default `lang` and custom `queryParam`) over session, cookie, and header", async (t) => {
			await t.test("detects locale via default ?lang=de", async () => {
				const middleware = createI18nMiddleware(translator);

				const { req } = await runMiddleware(middleware, {
					query: { lang: "de" },
					session: { kiss_i18n: "en-GB" },
					cookies: { kiss_i18n: "en-GB" },
					headers: { "accept-language": "en-GB" },
				});

				assert.strictEqual(req.locale, "de");
			});

			await t.test(
				"detects locale via custom queryParam (?locale=de)",
				async () => {
					const middleware = createI18nMiddleware(translator, {
						queryParam: "locale",
					});

					const { req } = await runMiddleware(middleware, {
						query: { locale: "de" },
						session: { kiss_i18n: "en-GB" },
						cookies: { kiss_i18n: "en-GB" },
						headers: { "accept-language": "en-GB" },
					});

					assert.strictEqual(req.locale, "de");
				}
			);
		});

		it("ignores unsupported locales in query/cookie and falls through to valid lower-priority sources", async () => {
			const middleware = createI18nMiddleware(translator);

			// Query & Cookie enthalten nicht unterstützte Sprachen ('ja', 'es') -> Header ('de') muss greifen
			const { req } = await runMiddleware(middleware, {
				query: { lang: "ja" },
				cookies: { kiss_i18n: "es" },
				headers: { "accept-language": "de" },
			});

			assert.strictEqual(req.locale, "de");
		});

		it("handles malformed, empty, or missing Accept-Language headers gracefully", async () => {
			const middleware = createI18nMiddleware(translator);

			const malformedHeaders = ["", "   ", "*", ";;;q=abc", "en;q=2.5, , "];

			for (const headerVal of malformedHeaders) {
				const { req } = await runMiddleware(middleware, {
					headers: { "accept-language": headerVal },
				});

				assert.strictEqual(req.locale, "en-GB");
			}
		});
	});
});
