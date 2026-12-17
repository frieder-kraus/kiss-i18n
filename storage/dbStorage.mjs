import path from "node:path";
import { DatabaseSync } from "node:sqlite";

import { resolveScope } from "#core/scope.mjs";
import { DbStorageError } from "#errors/i18nErrors.mjs";
import { getSharedStore } from "#storage/translationCache.mjs";

/**
 * Creates a SQLite-based storage adapter using `resolveScope`.
 *
 * @param {import('#core/types.jsdoc.mjs').StorageConfig & { tenant?: string }} config
 * @returns {import('#core/types.jsdoc.mjs').StorageAdapter}
 */
export function createDbStorage(config) {
	const { dbFilePath, ...scopeOptions } = config;
	const scope = resolveScope(scopeOptions);
	const db = new DatabaseSync(dbFilePath, {
		timeout: 5000, // setzt PRAGMA busy_timeout = 5000
	});

	try {
		db.exec(`
			CREATE TABLE IF NOT EXISTS translations (
				tenant TEXT NOT NULL DEFAULT '',
				namespace TEXT NOT NULL DEFAULT 'common',
				locale TEXT NOT NULL,
				key TEXT NOT NULL,
				value TEXT NOT NULL,
				PRIMARY KEY (tenant, namespace, locale, key)
			)
		`);
	} catch (error) {
		db.close();
		throw new DbStorageError(
			"DbStorage",
			`Failed to initialize database at "${dbFilePath}"`,
			error
		);
	}

	const selectStmt = db.prepare(
		"SELECT key, value FROM translations WHERE tenant = ? AND namespace = ? AND locale = ?"
	);

	const upsertStmt = db.prepare(`
		INSERT INTO translations (tenant, namespace, locale, key, value)
		VALUES (?, ?, ?, ?, ?)
		ON CONFLICT(tenant, namespace, locale, key) DO UPDATE SET value = excluded.value
		WHERE translations.value != excluded.value;
	`);

	const deleteStmt = db.prepare(
		"DELETE FROM translations WHERE tenant = ? AND namespace = ? AND locale = ? AND key = ?"
	);

	return {
		read(isoCode) {
			const rows = selectStmt.all(scope.dbTenant, scope.namespace, isoCode);
			return Object.fromEntries(rows.map((row) => [row.key, row.value]));
		},

		write(isoCode, { upsert = {}, remove = [] }) {
			db.exec("BEGIN TRANSACTION");
			try {
				for (const [key, value] of Object.entries(upsert)) {
					upsertStmt.run(scope.dbTenant, scope.namespace, isoCode, key, value);
				}
				for (const key of remove) {
					deleteStmt.run(scope.dbTenant, scope.namespace, isoCode, key);
				}
				db.exec("COMMIT");
			} catch (error) {
				try {
					db.exec("ROLLBACK");
				} catch (rollbackError) {
					throw new DbStorageError(
						"DbStorage",
						`Failed to write translations for scope "${scope.id}" and locale "${isoCode}" (rollback also failed: ${rollbackError.message})`,
						error
					);
				}

				throw new DbStorageError(
					"DbStorage",
					`Failed to write translations for scope "${scope.id}" and locale "${isoCode}"`,
					error
				);
			}
		},
		/**
		 * Optimizes database statistics, reclaims unused disk space if fragmented,
		 * and closes the database connection cleanly.
		 *
		 * @returns {void}
		 */
		close() {
			if (!db.isOpen) {
				return;
			}

			try {
				// Index-Statistiken aktualisieren
				db.exec("PRAGMA optimize;");

				// Leerstand durch manuelle Löschungen prüfen
				const [{ page_count }] = db.prepare("PRAGMA page_count;").all();
				const [{ freelist_count }] = db.prepare("PRAGMA freelist_count;").all();
				const [{ page_size }] = db.prepare("PRAGMA page_size;").all();

				const totalBytes = page_count * page_size;
				const freeRatio = page_count > 0 ? freelist_count / page_count : 0;

				// VACUUM nur ausführen, wenn:
				// - mind. 25 % der Datei durch manuelles Löschen leer stehen
				// - die DB kleiner als 250 MB ist
				if (freeRatio >= 0.25 && totalBytes <= 250 * 1024 * 1024) {
					db.exec("VACUUM;");
				}
			} catch (error) {
				throw new DbStorageError(
					"DbStorage",
					"Failed to optimize database before closing",
					error
				);
			} finally {
				if (db.isOpen) {
					db.close();
				}
			}
		},
	};
}

/**
 * Creates a long-lived, read-only SQLite translation reader scoped to an optional tenant.
 *
 * @param {string} dbFilePath
 * @param {{ tenant?: string } | string} [options={}]
 * @returns {import('#core/types.jsdoc.mjs').DbTranslationReader}
 */
export function createDbReader(dbFilePath, options = {}) {
	const normalizedOptions =
		typeof options === "string" ? { tenant: options } : options;

	const scope = resolveScope(normalizedOptions);
	const db = new DatabaseSync(dbFilePath, { readOnly: true });

	const selectStmt = db.prepare(
		"SELECT key, value FROM translations WHERE tenant = ? AND namespace = ? AND locale = ?"
	);

	const discoverStmt = db.prepare(
		"SELECT DISTINCT namespace, locale FROM translations WHERE tenant = ? ORDER BY namespace, locale"
	);

	return {
		read(namespace, isoCode) {
			const rows = selectStmt.all(scope.dbTenant, namespace, isoCode);
			return Object.fromEntries(rows.map((row) => [row.key, row.value]));
		},

		discover() {
			const rows = discoverStmt.all(scope.dbTenant);
			const namespacesSet = new Set();
			const localesSet = new Set();
			/** @type {Record<string, string[]>} */
			const available = {};

			for (const { namespace, locale } of rows) {
				namespacesSet.add(namespace);
				localesSet.add(locale);
				available[namespace] ??= [];
				available[namespace].push(locale);
			}

			return {
				namespaces: [...namespacesSet],
				locales: [...localesSet].sort(),
				available,
			};
		},

		close() {
			db.close();
		},
	};
}

/**
 * Returns the tenant-scoped cached store backed by SQLite.
 *
 * @param {string} dbFilePath
 * @param {{ tenant?: string }} [options={}]
 * @returns {import('#core/types.jsdoc.mjs').CachedTranslationStore}
 */
export function getDbStore(dbFilePath, options = {}) {
	const resolvedPath = path.resolve(dbFilePath);
	const scope = resolveScope(options);

	return getSharedStore(`db:${resolvedPath}:${scope.dbTenant}`, () =>
		createDbReader(resolvedPath, options)
	);
}
