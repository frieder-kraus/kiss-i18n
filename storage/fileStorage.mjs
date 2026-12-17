import fsPromises from "node:fs/promises";
import path from "node:path";

import { resolveScope } from "#core/scope.mjs";
import { FileStorageError } from "#errors/i18nErrors.mjs";
import { getSharedStore } from "#storage/translationCache.mjs";
import { assertSafeIdentifier } from "#utils/assertions.mjs";
import { readJsonSafe, writeJsonFile } from "#utils/jsonFileUtils.mjs";
import getModuleId from "#utils/moduleId.mjs";
import { flattenObject, unflattenObject } from "#utils/objectUtils.mjs";

/**
 * Creates a file-based storage adapter using `resolveScope`.
 * Translation files: `<localesDirectory>/[<tenant>/]<namespace>/<isoCode>.json`
 *
 * @param {import('#core/types.jsdoc.mjs').StorageConfig & { tenant?: string }} [config={}]
 * @returns {import('#core/types.jsdoc.mjs').StorageAdapter}
 */
export function createFileStorage(config = {}) {
	const scope = resolveScope(config);

	/**
	 * Resolves and validates the absolute path for a translation file inside `scope.dir`.
	 * @param {string} isoCode
	 * @returns {string}
	 */
	const getFilePath = (isoCode) => {
		assertSafeIdentifier(isoCode, "isoCode", getModuleId(import.meta.filename));

		const targetPath = path.resolve(scope.dir, `${isoCode}.json`);
		const relativePath = path.relative(scope.dir, targetPath);

		if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
			throw new FileStorageError(
				"FileStorage",
				`Path traversal detected for "${scope.id}/${isoCode}"`
			);
		}

		return targetPath;
	};

	return {
		async read(isoCode) {
			const rawData = await readJsonSafe(getFilePath(isoCode));
			return flattenObject(rawData);
		},

		async write(isoCode, { full }) {
			const nestedData = unflattenObject(full);
			await writeJsonFile(getFilePath(isoCode), nestedData);
		},
	};
}

/**
 * Creates a raw, uncached file-based translation reader scoped to an optional tenant.
 *
 * @param {{ localesDirectory?: string, tenant?: string } | string} [options={}]
 * @returns {import('#core/types.jsdoc.mjs').RawTranslationReader}
 */
export function createFileReader(options = {}) {
	// Abwärtskompatibel, falls noch ein direkter String `localesDirectory` übergeben wird
	const normalizedOptions =
		typeof options === "string" ? { localesDirectory: options } : options;

	const baseScope = resolveScope(normalizedOptions);
	const tenantRootDir = baseScope.tenant
		? path.resolve(baseScope.localesDirectory, baseScope.tenant)
		: path.resolve(baseScope.localesDirectory);

	return {
		async read(namespace, isoCode) {
			const targetScope = resolveScope({
				localesDirectory: baseScope.localesDirectory,
				tenant: baseScope.tenant,
				namespace,
			});

			assertSafeIdentifier(
				isoCode,
				"isoCode",
				getModuleId(import.meta.filename)
			);

			const filePath = path.resolve(targetScope.dir, `${isoCode}.json`);
			const relativePath = path.relative(targetScope.dir, filePath);

			if (relativePath.startsWith("..") || path.isAbsolute(relativePath)) {
				throw new FileStorageError(
					"FileStorage",
					`Path traversal detected for "${targetScope.id}/${isoCode}"`
				);
			}

			const rawData = await readJsonSafe(filePath);
			return flattenObject(rawData);
		},

		async discover() {
			const namespacesSet = new Set();
			const localesSet = new Set();
			/** @type {Record<string, string[]>} */
			const available = {};

			let entries;
			try {
				entries = await fsPromises.readdir(tenantRootDir, {
					withFileTypes: true,
				});
			} catch (error) {
				if (error.code === "ENOENT") {
					return { namespaces: [], locales: [], available: {} };
				}
				throw new FileStorageError(
					"FileStorage",
					`Failed to read locales directory: ${tenantRootDir}`,
					error
				);
			}

			for (const entry of entries) {
				if (!entry.isDirectory() || entry.name.startsWith(".")) continue;

				const namespace = entry.name;
				const files = await fsPromises.readdir(
					path.join(tenantRootDir, namespace),
					{ withFileTypes: true }
				);

				const nsLocales = files
					.filter(
						(f) =>
							f.isFile() && !f.name.startsWith(".") && f.name.endsWith(".json")
					)
					.map((f) => f.name.slice(0, -5))
					.sort();

				if (nsLocales.length > 0) {
					namespacesSet.add(namespace);
					available[namespace] = nsLocales;
					for (const locale of nsLocales) localesSet.add(locale);
				}
			}

			return {
				namespaces: [...namespacesSet].sort(),
				locales: [...localesSet].sort(),
				available,
			};
		},
	};
}

/**
 * Returns the tenant-scoped cached singleton store backed by JSON files.
 *
 * @param {{ localesDirectory?: string, tenant?: string } | string} [options={}]
 * @returns {import('#core/types.jsdoc.mjs').CachedTranslationStore}
 */
export function getFileStore(options = {}) {
	const normalizedOptions =
		typeof options === "string" ? { localesDirectory: options } : options;

	const scope = resolveScope(normalizedOptions);
	const cacheKey = `file:${path.resolve(scope.localesDirectory)}:${scope.dbTenant}`;

	return getSharedStore(cacheKey, () => createFileReader(normalizedOptions));
}
