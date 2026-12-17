export function renderValidationReport(report, provider) {
	const bodyLines = [];
	const DIVIDER_PLACEHOLDER = "{{DIVIDER}}";

	// 1. DYNAMISCHE SPALTENBREITE FÜR ALLE SPRACHEN ERMITTELN
	const allEntries = [
		...(report.sourceLang ? [report.sourceLang] : []),
		...(report.targetLangs || []),
	];

	const padWidth = allEntries.reduce((max, item) => {
		const origLen = (item.originalValue || "").length;
		const normLen = (item.normalizedValue || "").length;
		return Math.max(max, origLen, normLen);
	}, 5);

	// 2. GEMEINSAME FORMATIERUNGS-FUNKTION FÜR SYMMETRIE
	const formatLangEntry = (label, entry) => {
		const status = entry.isSupported ? "✅ OK" : "❌ INVALID";
		const original = (entry.originalValue || "").padEnd(padWidth, " ");
		const normalized = (entry.normalizedValue || "").padEnd(padWidth, " ");

		bodyLines.push(`${label} ${original} ➔  ${normalized}  (${status})`);

		if (!entry.isSupported && entry.reasonNotFound) {
			bodyLines.push(`         ↳ [ERROR] ${entry.reasonNotFound}`);
		} else if (entry.isSupported && entry.reasonHasChanged) {
			bodyLines.push(`         ↳ [INFO] ${entry.reasonHasChanged}`);
		}
	};

	// 3. SOURCE LANGUAGE RENDERN
	if (report.sourceLang) {
		formatLangEntry("[Source]", report.sourceLang);
	}

	// 4. COLLISION (Eingerahmt & im gleichen 8-Zeichen-Raster)
	const collision = report.sourceTargetCollision;
	if (collision && collision.collisionReason) {
		bodyLines.push(DIVIDER_PLACEHOLDER);
		bodyLines.push(`[ERROR] ❌  ${collision.collisionReason}`);
		bodyLines.push(DIVIDER_PLACEHOLDER);
	}

	// 5. TARGET LANGUAGES RENDERN
	if (report.targetLangs && report.targetLangs.length > 0) {
		report.targetLangs.forEach((tgt) => {
			formatLangEntry("[Target]", tgt);
		});
	}

	// 6. DYNAMISCHE BREITE BERECHNEN
	const title = ` VALIDATION REPORT (${provider.toUpperCase()}) `;
	const minWidth = title.length + 6;
	const maxBodyWidth = bodyLines.reduce((max, line) => {
		if (line === DIVIDER_PLACEHOLDER) return max;
		return Math.max(max, line.length);
	}, 0);
	const totalWidth = Math.max(minWidth, maxBodyWidth);

	// 7. HEADER, FOOTER UND TRENNLINIEN FINALISIEREN
	const remainingSpace = totalWidth - title.length;
	const leftPad = Math.floor(remainingSpace / 2);
	const rightPad = remainingSpace - leftPad;

	const header = `${"=".repeat(leftPad)}${title}${"=".repeat(rightPad)}`;
	const footer = "=".repeat(totalWidth);
	const divider = "-".repeat(totalWidth);

	const finalBody = bodyLines
		.map((line) => (line === DIVIDER_PLACEHOLDER ? divider : line))
		.join("\n");

	return `\n${header}\n${finalBody}\n${footer}\n`;
}

/**
 * Renders a clean, structured list of unified languages with checkmarks and crosses.
 *
 * @param {UnifiedLanguage[]} languages - Array of unified languages to display.
 * @param {string} provider - Name of the current translation provider.
 */
export function renderLanguageList(languages, provider) {
	const codeWidth = languages.reduce(
		(max, lang) => Math.max(max, lang.code.length),
		0
	);
	const nameWidth = languages.reduce(
		(max, lang) => Math.max(max, lang.name.length),
		0
	);

	// zuerst alle Datenzeilen formatieren
	const bodyLines = languages.map((lang) => {
		const srcStatus = lang.supportSource ? "✅ Src" : "❌ Src";
		const tgtStatus = lang.supportTarget ? "✅ Tgt" : "❌ Tgt";

		const code = lang.code.padEnd(codeWidth, " ");
		const name = lang.name.padEnd(nameWidth, " ");

		return `[${code}] ➔  ${name}  [${srcStatus}]  [${tgtStatus}]`;
	});

	// texte für Header und Footer vorbereiten (mit mindestens 3 '=' pro Seite)
	const headerTitle = ` SUPPORTED LANGUAGES (${provider.toUpperCase()}) `;
	const footerText = ` (Total: ${languages.length})`;

	const minHeaderWidth = headerTitle.length + 6; // 3x '=' links + 3x '=' rechts
	const minFooterWidth = footerText.length + 3; // mindestens 3x '=' links
	const maxBodyWidth = bodyLines.reduce(
		(max, line) => Math.max(max, line.length),
		0
	);

	// gesamtbreite für alle drei Bereiche festlegen
	const totalWidth = Math.max(minHeaderWidth, minFooterWidth, maxBodyWidth);

	// header zentriert mit '=' auffüllen
	const remainingHeader = totalWidth - headerTitle.length;
	const leftEquals = Math.floor(remainingHeader / 2);
	const rightEquals = remainingHeader - leftEquals;
	const header = `\n${"=".repeat(leftEquals)}${headerTitle}${"=".repeat(rightEquals)}`;

	// footer linksbündig mit '=' auffüllen
	const footerEquals = totalWidth - footerText.length;
	const footer = `${"=".repeat(footerEquals)}${footerText}\n`;

	return [header, ...bodyLines, footer].join("\n");
}
