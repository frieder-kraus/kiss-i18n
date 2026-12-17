import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, it } from "node:test";

import { createDbStorage } from "#storage/dbStorage.mjs";

describe("dbStorage (CLI writer & maintenance)", () => {
	const tempDirs = [];

	function createTempDbPath() {
		const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kiss-i18n-test-"));
		tempDirs.push(dir);
		return path.join(dir, "translations.sqlite");
	}

	afterEach(() => {
		for (const dir of tempDirs.splice(0)) {
			fs.rmSync(dir, { recursive: true, force: true });
		}
	});

	it("reclaims disk space via VACUUM when >= 25% of pages are free", () => {
		const dbFilePath = createTempDbPath();
		const store = createDbStorage({
			dbFilePath,
			tenant: "t1",
			namespace: "common",
		});

		// 1. Viele Daten schreiben, damit die Datei spürbar wächst
		const bulk = {};
		for (let i = 0; i < 500; i++) {
			bulk[`key_${i}`] = "Ein etwas längerer Übersetzungstext ".repeat(10);
		}
		store.write("de", { upsert: bulk, remove: [] });

		const sizeBeforeDelete = fs.statSync(dbFilePath).size;

		// 2. Fast alle Daten wieder löschen (> 25 % Leerstand erzeugen)
		const keysToRemove = Object.keys(bulk).slice(0, 450);
		store.write("de", { upsert: {}, remove: keysToRemove });

		// 3. close() muss jetzt PRAGMA optimize + VACUUM auslösen
		store.close();

		const sizeAfterVacuum = fs.statSync(dbFilePath).size;
		assert.ok(
			sizeAfterVacuum < sizeBeforeDelete,
			`Expected DB size (${sizeAfterVacuum}) to shrink below ${sizeBeforeDelete}`
		);
	});

	it("throws DbStorageError when initializing or writing to a read-only database", () => {
		const dbFilePath = createTempDbPath();

		// Vorbereitete DB anlegen und schreibschützen
		const initStore = createDbStorage({
			dbFilePath,
			tenant: "t1",
			namespace: "common",
		});
		initStore.close();

		fs.chmodSync(dbFilePath, 0o444);

		assert.throws(
			() => {
				const store = createDbStorage({
					dbFilePath,
					tenant: "t1",
					namespace: "common",
				});
				try {
					store.write("de", { upsert: { hello: "Hallo" }, remove: [] });
				} finally {
					store.close();
				}
			},
			(err) => err.name === "DbStorageError"
		);
	});
});
