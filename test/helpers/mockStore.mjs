/**
 * Creates a lightweight in-memory-mock-store for isolated unit-tests.
 *
 * @param {Record<string, Record<string, Record<string, any>>>} mockData
 */
export function createMockStore(mockData = {}) {
	const calls = {
		get: [],
		invalidate: [],
		closeCount: 0,
	};

	return {
		/** Aufgezeichnete Aufrufe für Caching- oder Lifecycle-Assertions */
		calls,

		async get(namespace, isoCode) {
			calls.get.push({ namespace, isoCode });
			return mockData?.[namespace]?.[isoCode] ?? {};
		},

		async discover() {
			const namespaces = Object.keys(mockData);
			const localesSet = new Set();
			const available = {};

			for (const ns of namespaces) {
				const nsLocales = Object.keys(mockData[ns] ?? {});
				available[ns] = nsLocales;
				for (const loc of nsLocales) localesSet.add(loc);
			}

			return {
				namespaces,
				locales: [...localesSet].sort(),
				available,
			};
		},

		invalidate(namespace, isoCode) {
			calls.invalidate.push({ namespace, isoCode });
		},

		close() {
			calls.closeCount += 1;
		},
	};
}
