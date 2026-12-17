/**
 * Dynamically constructs a clean, human-readable terminal help layout from the active parseArgs configuration.
 *
 * @param {Record<string, any>} options - The raw parseArgs configurations schema registry object.
 * @returns {string} The fully built structural help layout text block.
 */
export function getPositionalsHints(options) {
	if (!options || typeof options !== "object") return "";

	let layout = "\n\nAvailable options and flags:\n\n";

	for (const [key, value] of Object.entries(options)) {
		const { short, type } = value;
		const defaultValue = value.default;

		const mainFlag = short ? `--${key}, -${short}` : `--${key}`;
		layout += `  ${mainFlag.padEnd(25)}`;

		if (type) {
			layout += ` (type: ${type})`;
		}

		if (defaultValue !== undefined) {
			layout += ` [default: ${JSON.stringify(defaultValue)}]`;
		}

		layout += "\n";
	}

	return layout + "\n";
}
