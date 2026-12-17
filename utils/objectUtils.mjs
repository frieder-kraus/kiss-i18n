import { ValidationError } from "#errors/i18nErrors.mjs";
import getModuleId from "#utils/moduleId.mjs";

const moduleId = getModuleId(import.meta.filename);

/**
 * Flattens a nested object into dot-notation keys.
 * Example: { auth: { login: "Anmelden" } } -> { "auth.login": "Anmelden" }
 *
 * @param {Record<string, any>} obj
 * @param {string} [prefix='']
 * @returns {Record<string, string>}
 */
export function flattenObject(obj, prefix = "") {
	const result = {};

	for (const [key, value] of Object.entries(obj)) {
		const newKey = prefix ? `${prefix}.${key}` : key;

		if (value !== null && typeof value === "object" && !Array.isArray(value)) {
			Object.assign(result, flattenObject(value, newKey));
		} else {
			result[newKey] = String(value);
		}
	}

	return result;
}

/**
 * Rebuilds a nested object from dot-notation keys and detects key collisions
 * (e.g., when a key is used both as a string leaf and as a parent namespace).
 *
 * @param {Record<string, string>} flatObj - Flat key-value translation map using dot-notation.
 * @returns {Record<string, any>} Reconstructed nested translation object.
 * @throws {import('#core/types.jsdoc.mjs').ValidationError} If a key path collides (used as both a string value and a nested object) or contains unsafe prototype segments.
 */
export function unflattenObject(flatObj) {
	const result = {};
	const sortedKeys = Object.keys(flatObj).sort();

	for (const flatKey of sortedKeys) {
		const parts = flatKey.split(".");
		let current = result;

		for (let i = 0; i < parts.length; i++) {
			const part = parts[i];

			if (
				part === "__proto__" ||
				part === "constructor" ||
				part === "prototype"
			) {
				throw new ValidationError(
					moduleId,
					`Unsafe key segment "${part}" detected in translation key "${flatKey}".`
				);
			}

			const isLast = i === parts.length - 1;
			const currentPath = parts.slice(0, i + 1).join(".");

			if (isLast) {
				// Konflikt 1: Der Pfad existiert bereits als Objekt (z. B. "auth.login" kam zuerst, jetzt kommt "auth")
				if (current[part] !== undefined && typeof current[part] === "object") {
					throw new ValidationError(
						moduleId,
						`Translation key collision at "${flatKey}": "${currentPath}" is already used as a nested object.`
					);
				}
				current[part] = flatObj[flatKey];
			} else {
				// Konflikt 2: Der Pfad existiert bereits als Text-String (z. B. "auth" kam zuerst, jetzt kommt "auth.login")
				if (current[part] !== undefined && typeof current[part] !== "object") {
					throw new ValidationError(
						moduleId,
						`Translation key collision at "${flatKey}": "${currentPath}" is already defined as a string value.`
					);
				}
				current[part] = current[part] ?? {};
				current = current[part];
			}
		}
	}

	return result;
}
