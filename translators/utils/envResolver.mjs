/**
 * Resolves a scoped environment variable with a 3-step fallback cascade:
 * 1. `<BASE_KEY>_<TENANT>_<NAMESPACE>` (e.g., `DEEPL_API_KEY_PORTAL_COMMON`)
 * 2. `<BASE_KEY>_<TENANT>` (e.g., `DEEPL_API_KEY_PORTAL`, only if a tenant is active)
 * 3. `<BASE_KEY>` (e.g., `DEEPL_API_KEY`)
 *
 * @param {string} baseKey - Base environment variable name (e.g., "DEEPL_API_KEY").
 * @param {import('#core/scope.mjs').ResolvedScope | string} scopeOrId - Resolved scope object or scope ID string (`"<tenant>:<namespace>"` or `"<namespace>"`).
 * @param {NodeJS.ProcessEnv} [env=process.env] - Environment object (injectable for unit tests).
 * @returns {string | undefined}
 */
export function resolveScopedEnv(baseKey, scopeOrId, env = process.env) {
	const toEnvSuffix = (str) => str.toUpperCase().replace(/[^A-Z0-9]/g, "_");

	const scopeId = typeof scopeOrId === "string" ? scopeOrId : scopeOrId.id;
	const tenant =
		typeof scopeOrId === "string"
			? scopeOrId.includes(":")
				? scopeOrId.split(":")[0]
				: undefined
			: scopeOrId.tenant;

	const candidates = [
		`${baseKey}_${toEnvSuffix(scopeId)}`,
		...(tenant ? [`${baseKey}_${toEnvSuffix(tenant)}`] : []),
		baseKey,
	];

	for (const key of candidates) {
		const value = env[key];
		if (typeof value === "string" && value.trim() !== "") {
			return value.trim();
		}
	}

	return undefined;
}
