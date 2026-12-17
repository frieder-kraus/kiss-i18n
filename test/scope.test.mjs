import assert from "node:assert/strict";
import fsPromises from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, it } from "node:test";

import { resolveScope } from "#core/scope.mjs";
import { ValidationError } from "#errors/i18nErrors.mjs";
import { createDbReader, createDbStorage } from "#storage/dbStorage.mjs";
import { createFileReader, createFileStorage } from "#storage/fileStorage.mjs";

describe("resolveScope & Multi-Tenant Storage", () => {
	describe("Scope Resolution & Validation", () => {
		it("applies default localesDirectory ('locales') and namespace ('common') when omitted", () => {
			const scope = resolveScope();

			assert.strictEqual(scope.localesDirectory, "locales");
			assert.strictEqual(scope.namespace, "common");
			assert.strictEqual(scope.tenant, undefined);
			assert.strictEqual(scope.dbTenant, "");
			assert.strictEqual(scope.dir, path.join("locales", "common"));
			assert.strictEqual(scope.id, "common");
			assert.strictEqual(scope.prefix, "");
		});

		it("applies default localesDirectory ('locales') and namespace ('common') when omitted", () => {
			const scope = resolveScope();

			assert.strictEqual(scope.localesDirectory, "locales");
			assert.strictEqual(scope.namespace, "common");
			assert.strictEqual(scope.tenant, undefined);
			assert.strictEqual(scope.dbTenant, "");
			assert.strictEqual(scope.dir, path.join("locales", "common"));
			assert.strictEqual(scope.id, "common");
			assert.strictEqual(scope.prefix, "");
		});

		it("resolves tenant-isolated paths and prefixes when tenant is provided", () => {
			const scope = resolveScope({
				localesDirectory: "custom-locales",
				tenant: "portal",
				namespace: "auth",
			});

			assert.strictEqual(scope.tenant, "portal");
			assert.strictEqual(scope.dbTenant, "portal");
			assert.strictEqual(scope.namespace, "auth");
			assert.strictEqual(
				scope.dir,
				path.join("custom-locales", "portal", "auth")
			);
			assert.strictEqual(scope.id, "portal:auth");
			assert.strictEqual(scope.prefix, "portal_");
		});

		it("treats tenant: undefined cleanly as single-tenant (root) mode", () => {
			const scope = resolveScope({
				tenant: undefined,
				namespace: "dashboard",
			});

			assert.strictEqual(scope.tenant, undefined);
			assert.strictEqual(scope.dbTenant, "");
			assert.strictEqual(scope.id, "dashboard");
			assert.strictEqual(scope.prefix, "");
		});

		it("throws ValidationError for invalid tenant or namespace values", async (t) => {
			const invalidInputs = ["", "   ", "../evil", "a/b", null, 123];

			for (const invalid of invalidInputs) {
				await t.test(
					`rejects invalid tenant: ${JSON.stringify(invalid)}`,
					() => {
						assert.throws(
							() => resolveScope({ tenant: invalid }),
							ValidationError
						);
					}
				);

				await t.test(
					`rejects invalid namespace: ${JSON.stringify(invalid)}`,
					() => {
						assert.throws(
							() => resolveScope({ namespace: invalid }),
							ValidationError
						);
					}
				);
			}
		});

		it("returns pre-resolved scope instances as-is (direct or wrapped in config)", () => {
			const originalScope = resolveScope({
				localesDirectory: "custom-locales",
				tenant: "portal",
				namespace: "auth",
			});

			const directResult = resolveScope(originalScope);
			assert.strictEqual(directResult, originalScope);

			const wrappedResult = resolveScope({
				storageMode: "json",
				dbFilePath: "custom-locales/translations.db",
				scope: originalScope,
			});
			assert.strictEqual(wrappedResult, originalScope);
		});
	});

	describe("Storage Isolation (File & SQLite)", () => {
		it("isolates root namespaces and tenant namespaces cleanly in fileStorage & discover()", async (t) => {
			const tmpDir = await fsPromises.mkdtemp(
				path.join(os.tmpdir(), "kiss-i18n-file-")
			);
			// t.after() garantiert das Aufräumen selbst bei unerwarteten Abbrüchen
			t.after(() => fsPromises.rm(tmpDir, { recursive: true, force: true }));

			// 1. Single-App Root-Namespace ("common") schreiben
			const rootStorage = createFileStorage({
				localesDirectory: tmpDir,
				namespace: "common",
			});
			await rootStorage.write("de", { full: { title: "Root DE" } });

			// 2. Tenant-Namespace ("portal/common" & "portal/auth") schreiben
			const portalCommon = createFileStorage({
				localesDirectory: tmpDir,
				tenant: "portal",
				namespace: "common",
			});
			const portalAuth = createFileStorage({
				localesDirectory: tmpDir,
				tenant: "portal",
				namespace: "auth",
			});
			await portalCommon.write("de", { full: { title: "Portal DE" } });
			await portalAuth.write("en", { full: { login: "Portal Login" } });

			// 3. Root-Reader darf NUR "common" entdecken (nicht "portal"!)
			const rootReader = createFileReader({ localesDirectory: tmpDir });
			const rootDiscovery = await rootReader.discover();
			assert.deepStrictEqual(rootDiscovery.namespaces, ["common"]);
			assert.deepStrictEqual(await rootReader.read("common", "de"), {
				title: "Root DE",
			});

			// 4. Tenant-Reader darf NUR "auth" & "common" von "portal" entdecken
			const portalReader = createFileReader({
				localesDirectory: tmpDir,
				tenant: "portal",
			});
			const portalDiscovery = await portalReader.discover();
			assert.deepStrictEqual(portalDiscovery.namespaces, ["auth", "common"]);
			assert.deepStrictEqual(await portalReader.read("common", "de"), {
				title: "Portal DE",
			});
		});

		it("isolates root entries (tenant = '') and tenant entries in SQLite dbStorage", async (t) => {
			const tmpDir = await fsPromises.mkdtemp(
				path.join(os.tmpdir(), "kiss-i18n-db-")
			);
			const dbFilePath = path.join(tmpDir, "translations.db");

			let rootReader;
			let adminReader;

			t.after(async () => {
				rootReader?.close();
				adminReader?.close();
				await fsPromises.rm(tmpDir, { recursive: true, force: true });
			});

			// 1. ZUERST schreiben (dadurch wird die .db-Datei angelegt!)
			const rootDb = createDbStorage({ dbFilePath, namespace: "common" });
			rootDb.write("de", { upsert: { welcome: "Willkommen (Root)" } });

			const adminDb = createDbStorage({
				dbFilePath,
				tenant: "admin",
				namespace: "common",
			});
			adminDb.write("de", { upsert: { welcome: "Willkommen (Admin)" } });

			// 2. DANACH erst die Reader öffnen
			rootReader = createDbReader(dbFilePath);
			adminReader = createDbReader(dbFilePath, { tenant: "admin" });

			// 3. Getrennt auslesen & discovern
			assert.deepStrictEqual(rootReader.read("common", "de"), {
				welcome: "Willkommen (Root)",
			});
			assert.deepStrictEqual(adminReader.read("common", "de"), {
				welcome: "Willkommen (Admin)",
			});

			assert.deepStrictEqual(rootReader.discover().namespaces, ["common"]);
			assert.deepStrictEqual(adminReader.discover().namespaces, ["common"]);
		});
	});
});
