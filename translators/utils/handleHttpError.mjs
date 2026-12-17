import { FetchingError } from "#errors/i18nErrors.mjs";

/**
 * Zentraler Helper für alle Provider-Adapter
 */
export async function assertOkResponse(moduleId, response, extractMessage) {
	if (response.ok) return;

	const rawText = (await response.text().catch(() => "")).trim();

	// Ignoriert leere Strings oder leere JSON-Objekte als Fallback-Text
	const isEmptyBody = !rawText || rawText === "{}";
	let apiMessage = isEmptyBody ? response.statusText : rawText;

	if (!isEmptyBody) {
		try {
			const json = JSON.parse(rawText);
			const extracted = extractMessage?.(json);
			if (extracted) {
				apiMessage = extracted;
			}
		} catch {
			// Kein valides JSON (z. B. HTML bei 502) -> apiMessage bleibt rawText
		}
	}

	const cause = new Error(
		`HTTP ${response.status} ${response.statusText}: ${apiMessage}`
	);
	cause.status = response.status;

	throw new FetchingError(
		moduleId,
		`Translation failed (${response.status}): ${apiMessage}`,
		cause
	);
}
