import { STORAGE_TYPES } from "#constants/i18nConstants.mjs";
import { UnsupportedStorageError } from "#errors/i18nErrors.mjs";
import { createFileStorage } from "#storage/fileStorage.mjs";

/**
 * Returns the configured storage adapter instance based on `config.storageMode`.
 *
 * @param {import('#core/types.jsdoc.mjs').StorageConfig} config - Configuration for initializing a storage adapter.
 */
export async function getStorageAdapter(config) {
	const { storageMode } = config;
	switch (storageMode) {
		case STORAGE_TYPES.json: {
			return createFileStorage(config);
		}
		case STORAGE_TYPES.db: {
			const { createDbStorage } = await import("#storage/dbStorage.mjs");
			return createDbStorage(config);
		}
		default:
			throw new UnsupportedStorageError(
				"StorageFactory",
				`Unsupported storage mode: "${String(storageMode)}".`
			);
	}
}
