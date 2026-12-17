import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";

import { createTranslator } from "kiss-i18n";

import { ValidationError } from "#errors/i18nErrors.mjs";
import { createCachedStore } from "#storage/translationCache.mjs";

import { createMockStore } from "./helpers/mockStore.mjs";

describe("Translator", () => {
	describe("Initialization & Fail-Fast", () => {
		it("throws ValidationError if fallbackLocale is missing in defaultNamespace", async () => {
			const store = createMockStore({
				common: { de: { hello: "Hallo" } },
			});

			await assert.rejects(
				() =>
					createTranslator({
						store,
						defaultNamespace: "common",
						fallbackLocale: "en",
					}),
				(err) => {
					assert.ok(err instanceof ValidationError);
					assert.match(err.message, /Fallback locale "en".*was not found/);
					return true;
				}
			);
		});

		it("throws ValidationError if fallbackLocale exists in defaultNamespace but is empty", async () => {
			const store = createMockStore({
				common: { en: {} },
			});

			await assert.rejects(
				() =>
					createTranslator({
						store,
						defaultNamespace: "common",
						fallbackLocale: "en",
					}),
				(err) => {
					assert.ok(err instanceof ValidationError);
					assert.match(err.message, /is empty/);
					return true;
				}
			);
		});

		it("initializes successfully when fallbackLocale exists and is non-empty", async () => {
			const store = createMockStore({
				common: { en: { "app.title": "My App" } },
			});

			const translator = await createTranslator({
				store,
				defaultNamespace: "common",
				fallbackLocale: "en",
			});

			assert.strictEqual(translator.fallbackLocale, "en");
			assert.strictEqual(translator.defaultNamespace, "common");
		});
		it("resolves fallbackLocale to a matching regional variant if exact match is missing (en -> en-GB)", async () => {
			const store = createMockStore({
				common: {
					"en-GB": { "app.title": "My UK App" },
				},
			});

			const translator = await createTranslator({
				store,
				defaultNamespace: "common",
				fallbackLocale: "en",
			});

			assert.strictEqual(translator.fallbackLocale, "en-GB");
			assert.strictEqual(
				await translator.t("common", "fr", "app.title"),
				"My UK App"
			);
		});
		it("resolves regional fallbackLocale to its base language if exact match is missing (en-US -> en)", async () => {
			const store = createMockStore({
				common: {
					en: { "app.title": "My Base EN App" },
				},
			});

			const translator = await createTranslator({
				store,
				defaultNamespace: "common",
				fallbackLocale: "en-US",
			});

			assert.strictEqual(translator.fallbackLocale, "en");
			assert.strictEqual(
				await translator.t("common", "fr", "app.title"),
				"My Base EN App"
			);
		});
	});

	describe("4-Step Fallback Cascade", () => {
		const store = createMockStore({
			common: {
				en: {
					"only.default.en": "Default EN",
					"shared.key": "Shared Default EN",
					"precedence.key": "4: Default EN",
				},
				de: {
					"only.default.de": "Default DE",
					"precedence.key": "3: Default DE",
				},
			},
			auth: {
				en: {
					"login.title": "Sign In (EN)",
					"precedence.key": "2: Auth EN",
				},
				de: {
					"login.button": "Anmelden (DE)",
					"precedence.key": "1: Auth DE",
				},
			},
		});

		let translator;

		beforeEach(async () => {
			translator = await createTranslator({ store });
		});

		it("1. resolves from target namespace + target locale", async () => {
			const res = await translator.t("auth", "de", "login.button");
			assert.strictEqual(res, "Anmelden (DE)");
		});

		it("2. falls back to target namespace + fallbackLocale", async () => {
			const res = await translator.t("auth", "de", "login.title");
			assert.strictEqual(res, "Sign In (EN)");
		});

		it("3. falls back to defaultNamespace + target locale", async () => {
			const res = await translator.t("auth", "de", "only.default.de");
			assert.strictEqual(res, "Default DE");
		});

		it("4. falls back to defaultNamespace + fallbackLocale", async () => {
			const res = await translator.t("auth", "de", "only.default.en");
			assert.strictEqual(res, "Default EN");
		});

		it("5. returns raw key if missing across all fallback levels", async () => {
			const res = await translator.t("auth", "de", "completely.unknown.key");
			assert.strictEqual(res, "completely.unknown.key");
		});

		it("6. respects strict precedence when key exists on all levels", async () => {
			const res = await translator.t("auth", "de", "precedence.key");
			assert.strictEqual(res, "1: Auth DE");
		});
	});

	describe("Scoped Translator & Interpolation", () => {
		const store = createMockStore({
			common: {
				en: {
					greeting: "Hello {{user.name}}, you have {count} messages!",
					missingVar: "Hello {{user.name}}, role: {role}",
				},
			},
		});

		it("interpolates flat and nested variables via createScopedT", async () => {
			const translator = await createTranslator({ store });
			const t = translator.createScopedT("en", "common");

			const result = await t("greeting", {
				user: { name: "Anna" },
				count: 5,
			});

			assert.strictEqual(result, "Hello Anna, you have 5 messages!");
		});

		it("handles falsy values (0, false) and missing variables safely", async () => {
			const translator = await createTranslator({ store });
			const t = translator.createScopedT("en", "common");

			// 0 darf nicht als "fehlend" behandelt werden!
			const zeroResult = await t("greeting", {
				user: { name: "Max" },
				count: 0,
			});
			assert.strictEqual(zeroResult, "Hello Max, you have 0 messages!");

			// Fehlende Parameter dürfen nicht mit TypeError (z.B. bei user.name auf undefined) crashen
			await assert.doesNotReject(() => t("missingVar", {}));
		});
	});

	describe("Caching", () => {
		it("serves pre-warmed fallbackLocale from cache without hitting the underlying reader again", async () => {
			let readCount = 0;
			const mockReader = {
				async read(namespace, isoCode) {
					readCount++;
					const data = {
						common: {
							en: { welcome: "Welcome", goodbye: "Bye" },
							de: { welcome: "Willkommen", goodbye: "Tschüss" },
						},
					};
					return data[namespace]?.[isoCode] ?? {};
				},
				async discover() {
					return {
						namespaces: ["common"],
						locales: ["de", "en"],
						available: { common: ["de", "en"] },
					};
				},
			};

			const store = createCachedStore(mockReader);

			const translator = await createTranslator({
				store,
				defaultNamespace: "common",
				fallbackLocale: "en",
			});

			// Nach Pre-Warming beim Init zurücksetzen
			readCount = 0;

			// 1. Bereits gecachte fallbackLocale ('en') -> 0 Reader-Zugriffe!
			await translator.t("common", "en", "welcome");
			await translator.t("common", "en", "goodbye");
			assert.strictEqual(readCount, 0);

			// 2. Weitere Sprache ('de') -> exakt 1 Reader-Zugriff für beide Keys!
			await translator.t("common", "de", "welcome");
			await translator.t("common", "de", "goodbye");
			assert.strictEqual(readCount, 1);
		});
	});
});
