// Runtime Translation Engine
export { createTranslator } from "#core/translator.mjs";

// App-Wide Singleton Stores (Cached & Deduplicated)
export { createDbReader, getDbStore } from "#storage/dbStorage.mjs";
export { createFileReader, getFileStore } from "#storage/fileStorage.mjs";
export {
	createCachedStore,
	getSharedStore,
} from "#storage/translationCache.mjs";

// HTTP Middleware
export { createI18nMiddleware } from "#middleware/i18nMiddleware.mjs";
