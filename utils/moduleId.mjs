import path from "node:path";

/**
 * Normalizes an absolute file path to a compact, readable module identifier.
 * Works reliably across Linux, macOS, and Windows.
 *
 * @param {string} filename - The absolute path to the file (e.g., from `import.meta.filename`).
 * @returns {string} The formatted module ID (e.g., `"[services :: translation.js]"` or `"[UNKNOWN :: ???]"`).
 *
 * @example
 * getModuleId('/app/src/services/translation.js') // => "[services :: translation.js]"
 * getModuleId('index.js')                        // => "[index.js]"
 * getModuleId(null)                              // => "[UNKNOWN :: ???]"
 */
export default function getModuleId(filename) {
	if (!filename || typeof filename !== "string") {
		return "[UNKNOWN :: ???]";
	}

	const file = path.basename(filename);
	const folder = path.basename(path.dirname(filename));

	// Falls kein Ordner existiert (nur eine nackte Datei übergeben wurde)
	if (!folder || folder === "." || folder === "/") {
		return `[${file}]`;
	}

	return `[${folder} :: ${file}]`;
}
