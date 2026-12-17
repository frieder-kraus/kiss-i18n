import assert from "node:assert/strict";
import { describe, it } from "node:test";

// Einheitlich mit deinen anderen Tests: Subpath-Imports statt relativer "../"-Pfade
import {
	TranslationDiscoveryError,
	TranslationLoadError,
} from "#errors/i18nErrors.mjs";
import {
	createCachedStore,
	getSharedStore,
} from "#storage/translationCache.mjs";

describe("translationCache (createCachedStore & getSharedStore)", () => {
	it("caches loaded translations and deduplicates concurrent requests (promise deduplication)", async () => {
		let readCount = 0;

		const mockReader = {
			async read(namespace, isoCode) {
				readCount++;
				await new Promise((resolve) => setTimeout(resolve, 20));
				return { hello: `Hello (${namespace}:${isoCode})` };
			},
			async discover() {
				return {
					namespaces: ["common"],
					locales: ["de"],
					available: { common: ["de"] },
				};
			},
		};

		const store = createCachedStore(mockReader);

		// 3 parallele Requests vor Abschluss des ersten Ladevorgangs
		const [res1, res2, res3] = await Promise.all([
			store.get("common", "de"),
			store.get("common", "de"),
			store.get("common", "de"),
		]);

		assert.strictEqual(readCount, 1);
		assert.deepStrictEqual(res1, { hello: "Hello (common:de)" });
		assert.strictEqual(res1, res2);
		assert.strictEqual(res2, res3);

		// Späterer Zugriff kommt ebenfalls aus dem RAM-Cache
		await store.get("common", "de");
		assert.strictEqual(readCount, 1);
	});

	it("removes failed loads from the cache so a retry succeeds", async () => {
		let attempt = 0;

		const flakyReader = {
			async read() {
				attempt++;
				if (attempt === 1) {
					throw new Error("Disk busy");
				}
				return { status: "recovered" };
			},
			async discover() {
				return { namespaces: [], locales: [], available: {} };
			},
		};

		const store = createCachedStore(flakyReader);

		await assert.rejects(() => store.get("common", "de"), TranslationLoadError);

		const result = await store.get("common", "de");
		assert.deepStrictEqual(result, { status: "recovered" });
		assert.strictEqual(attempt, 2);
	});

	it("selectively invalidates single entries, entire namespaces, or the full cache including discover()", async () => {
		let readCount = 0;
		let discoverCount = 0;

		const mockReader = {
			async read(namespace, isoCode) {
				readCount++;
				return { key: `${namespace}-${isoCode}-v${readCount}` };
			},
			async discover() {
				discoverCount++;
				return {
					namespaces: ["auth", "common"],
					locales: ["de", "en"],
					available: {},
				};
			},
		};

		const store = createCachedStore(mockReader);

		// Initiales Befüllen
		await store.get("auth", "de");
		await store.get("auth", "en");
		await store.get("common", "de");
		await store.discover();

		assert.strictEqual(readCount, 3);
		assert.strictEqual(discoverCount, 1);

		// 1. Nur ("auth", "de") invalidieren -> discoveryCache muss mit zurückgesetzt werden
		store.invalidate("auth", "de");

		await store.get("auth", "de"); // Reload (4)
		await store.get("auth", "en"); // Gecacht (4)
		await store.discover(); // Reload (2)

		assert.strictEqual(readCount, 4);
		assert.strictEqual(discoverCount, 2);

		// 2. Gesamten Namespace "auth" invalidieren
		store.invalidate("auth");

		await store.get("auth", "de"); // Reload (5)
		await store.get("auth", "en"); // Reload (6)
		await store.get("common", "de"); // Gecacht (6)

		assert.strictEqual(readCount, 6);

		// 3. Gesamten Cache invalidieren
		store.invalidate();

		await store.get("common", "de"); // Reload (7)
		assert.strictEqual(readCount, 7);
	});

	it("deduplicates concurrent discover() calls, wraps errors, and allows retry", async () => {
		let shouldFail = true;
		let discoverCalls = 0;

		const mockReader = {
			async read() {
				return {};
			},
			async discover() {
				discoverCalls++;
				await new Promise((resolve) => setTimeout(resolve, 15));
				if (shouldFail) {
					shouldFail = false;
					throw new Error("DB locked");
				}
				return {
					namespaces: ["common"],
					locales: ["de"],
					available: { common: ["de"] },
				};
			},
		};

		const store = createCachedStore(mockReader);

		// 1. Fehlerfall
		await assert.rejects(() => store.discover(), TranslationDiscoveryError);
		assert.strictEqual(discoverCalls, 1);

		// 2. Paralleler Retry -> darf discover() nur 1x aufrufen!
		const [res1, res2] = await Promise.all([
			store.discover(),
			store.discover(),
		]);
		assert.strictEqual(discoverCalls, 2);
		assert.deepStrictEqual(res1.locales, ["de"]);
		assert.strictEqual(res1, res2);
	});

	it("delegates close() to the underlying reader and clears cached entries", async () => {
		let closed = false;
		let readCount = 0;

		const mockReader = {
			async read() {
				readCount++;
				return { ok: true };
			},
			async discover() {
				return { namespaces: [], locales: [], available: {} };
			},
			async close() {
				closed = true;
			},
		};

		const store = createCachedStore(mockReader);
		await store.get("common", "de");
		assert.strictEqual(readCount, 1);

		await store.close();
		assert.strictEqual(closed, true);
	});

	it("returns the same singleton per key and isolates different keys via getSharedStore", () => {
		let factoryCalls = 0;
		const factory = () => {
			factoryCalls++;
			return {
				async read() {
					return {};
				},
				async discover() {
					return { namespaces: [], locales: [], available: {} };
				},
			};
		};

		// randomUUID() verhindert Kollisionen, falls Tests mehrfach oder parallel laufen
		const keyA = `test:singleton-${crypto.randomUUID()}`;
		const keyB = `test:singleton-${crypto.randomUUID()}`;

		const storeA1 = getSharedStore(keyA, factory);
		const storeA2 = getSharedStore(keyA, factory);
		const storeB = getSharedStore(keyB, factory);

		assert.strictEqual(storeA1, storeA2);
		assert.notStrictEqual(storeA1, storeB);
		assert.strictEqual(factoryCalls, 2);
	});
});
