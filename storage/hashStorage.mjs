import path from "node:path";

import { HASHFILE_NAME } from "#constants/i18nConstants.mjs";
import { readJsonSafe, writeJsonFile } from "#utils/jsonFileUtils.mjs";

/**
 * Resolves the absolute path for a hidden target-language hash file.
 * @param {import('#core/types.jsdoc.mjs').StorageConfig} config - Configuration for initializing a storage adapter.
 * @param {string} isoCode
 * @returns {string}
 */
export function getHashFilePath(config, isoCode) {
	const { scope } = config;
	return path.resolve(scope.dir, HASHFILE_NAME(isoCode));
}

/**
 * Reads the stored translation hashes for a specific locale.
 *
 * @param {import('#core/types.jsdoc.mjs').StorageConfig} config - Configuration for initializing a storage adapter.
 * @param {string} isoCode
 * @returns {Promise<Record<string, string>>}
 */
export async function readHashes(config, isoCode) {
	return readJsonSafe(getHashFilePath(config, isoCode), {});
}

/**
 * Writes source-text hashes sorted alphabetically by key into `.{isoCode}.hashes.json`.
 *
 * @param {import('#core/types.jsdoc.mjs').StorageConfig} config - Configuration for initializing a storage adapter.
 * @param {string} isoCode - Target language ISO code.
 * @param {Record<string, string>} hashes - Key-hash map of the translated source texts.
 * @returns {Promise<void>}
 */
export async function writeHashes(config, isoCode, hashes) {
	// hashes bleiben flach, daher hier flach sortieren
	const sortedHashes = Object.keys(hashes)
		.sort()
		.reduce((acc, key) => {
			acc[key] = hashes[key];
			return acc;
		}, {});

	await writeJsonFile(getHashFilePath(config, isoCode), sortedHashes);
}
