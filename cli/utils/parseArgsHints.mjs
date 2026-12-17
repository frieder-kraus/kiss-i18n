/**
 * Evaluates parseArgs specific error codes and builds a rich, fully formatted
 * terminal message containing smart hints and alternative usage instructions.
 *
 * @param {Error & { code?: string }} error - The caught parsing error instance.
 * @returns {string|null} The completely compiled error hint layout, or null if the error is unknown.
 */
export function getParseArgsHint(error) {
	if (!error?.code) return null;

	let message = "";

	// fehlender wert (z. B. -k ohne API schlüssel oder --namespace ohne text oder boolean -force=yes)
	if (error.code === "ERR_PARSE_ARGS_INVALID_OPTION_VALUE") {
		message +=
			`\n[ERROR] ❌ CLI Parsing failed: ${error.message}\n` +
			`👉 Hint (Strings): Options like --namespace require a text value directly after them (e.g., --namespace core).\n` +
			`👉 Hint (Flags/Booleans): Flags like --force or --all-sources act as light switches.\n` +
			`   Do NOT append "=true" or values. Just type the flag to enable it (e.g., --force), or omit it to keep it disabled.\n`;
		return message;
	}

	// unbekannter schalter (z. B. --tippfehler)
	if (error.code === "ERR_PARSE_ARGS_UNKNOWN_OPTION") {
		message +=
			`\n[ERROR] ❌ Unknown option detected: ${error.message}\n` +
			`👉 Hint: Please check your spelling.\n`;
		return message;
	}

	// unerwartete freie argumente
	// wenn parseArgs options strict === true und allowPositionals === false (default!)
	if (error.code === "ERR_PARSE_ARGS_UNEXPECTED_POSITIONAL") {
		message +=
			`\n[ERROR] ❌ Unexpected arguments: ${error.message}\n` +
			`👉 Hint: This command does not accept standalone text inputs.\n`;
		return message;
	}

	return null;
}
