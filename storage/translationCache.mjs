import {
	TranslationDiscoveryError,
	TranslationLoadError,
} from "#errors/i18nErrors.mjs";
import getModuleId from "#utils/moduleId.mjs";

/** @type {Map<string, import('#core/types.jsdoc.mjs').CachedTranslationStore>} */
const globalStores = new Map();

/**
 * Wraps any runtime translation reader (file-based or SQLite) in an in-memory cache
 * with Promise deduplication to prevent concurrent duplicate reads.
 *
 * @param {import('#core/types.jsdoc.mjs').RawTranslationReader} reader - The underlying storage reader instance.
 * @param {(() => void) | undefined} [onClose] - Optional callback invoked when `close()` is called.
 * @returns {import('#core/types.jsdoc.mjs').CachedTranslationStore} A cached translation store.
 */
export function createCachedStore(reader, onClose) {
	/** @type {Map<string, Promise<import('#core/types.jsdoc.mjs').FlatTranslations>>} */
	const translationCache = new Map();

	/** @type {Promise<import('#core/types.jsdoc.mjs').TranslationDiscovery> | null} */
	let discoveryCache = null;

	return {
		get(namespace, isoCode) {
			const cacheKey = `${namespace}:${isoCode}`;

			if (!translationCache.has(cacheKey)) {
				// promise sofort speichern, um bei gleichzeitigen anfragen race conditions zu vermeiden
				const loadPromise = Promise.resolve(
					reader.read(namespace, isoCode)
				).catch((error) => {
					// fehlgeschlagene ladevorgänge aus dem cache entfernen, damit nachfolgende aufrufe einen neuen versuch haben
					translationCache.delete(cacheKey);
					throw new TranslationLoadError(
						getModuleId(import.meta.filename),
						`Failed to load translations for namespace "${namespace}" and locale "${isoCode}".`,
						error
					);
				});
				translationCache.set(cacheKey, loadPromise);
			}

			return /** @type {Promise<import('#core/types.jsdoc.mjs').FlatTranslations>} */ (
				translationCache.get(cacheKey)
			);
		},

		discover() {
			if (!discoveryCache) {
				discoveryCache = Promise.resolve(reader.discover()).catch((error) => {
					discoveryCache = null;
					throw new TranslationDiscoveryError(
						getModuleId(import.meta.filename),
						"Translation discovery failed.",
						error
					);
				});
			}
			return discoveryCache;
		},

		/**
		 * Invalidates cached translations and resets the discovery cache so changes
		 * are picked up on next access.
		 *
		 * - Both `namespace` and `isoCode` provided: deletes only that specific entry.
		 * - Only `namespace` provided: deletes all cached locales for that namespace.
		 * - No arguments provided: clears the entire translation cache.
		 *
		 * Always clears the discovery cache so newly added or removed namespaces/locales
		 * are re-evaluated on the next `discover()` call.
		 *
		 * @param {string} [namespace] - The translation namespace to invalidate.
		 * @param {string} [isoCode] - The specific locale ISO code (e.g., 'en', 'de-DE').
		 */
		invalidate(namespace, isoCode) {
			if (namespace && isoCode) {
				translationCache.delete(`${namespace}:${isoCode}`);
			} else if (namespace) {
				for (const key of translationCache.keys()) {
					if (key.startsWith(`${namespace}:`)) {
						translationCache.delete(key);
					}
				}
			} else {
				translationCache.clear();
			}

			discoveryCache = null;
		},

		close() {
			translationCache.clear();
			discoveryCache = null;
			reader.close?.();
			onClose?.();
		},
	};
}

/**
 * Retrieves or initializes an app-wide singleton CachedTranslationStore by unique key.
 * Automatically removes the entry from `globalStores` when `store.close()` is invoked.
 *
 * @param {string} storeKey - Unique identifier for the storage source (e.g., resolved file or DB path).
 * @param {() => import('#core/types.jsdoc.mjs').RawTranslationReader} factory - Factory function invoked only once if the store does not exist yet.
 * @returns {import('#core/types.jsdoc.mjs').CachedTranslationStore} The shared app-wide translation store.
 */
export function getSharedStore(storeKey, factory) {
	if (!globalStores.has(storeKey)) {
		const store = createCachedStore(factory(), () => {
			globalStores.delete(storeKey);
		});
		globalStores.set(storeKey, store);
	}
	return /** @type {import('#core/types.jsdoc.mjs').CachedTranslationStore} */ (
		globalStores.get(storeKey)
	);
}
