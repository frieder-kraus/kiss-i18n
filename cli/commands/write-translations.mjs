import crypto from "node:crypto";

import { renderValidationReport } from "#cli/utils/reporting/reportRenderer.mjs";
import {
	normalizeSource,
	normalizeTargets,
} from "#cliNormalizers/providerLanguagesNormalizer.mjs";
import { createCombinedValidationReport } from "#cliReporting/validationReportBuilder.mjs";
import { getListOfLanguages } from "#cliUtils/fetchLanguages.mjs";
import { STORAGE_TYPES } from "#constants/i18nConstants.mjs";
import { ValidationError } from "#errors/i18nErrors.mjs";
import { createFileStorage } from "#storage/fileStorage.mjs";
import { readHashes, writeHashes } from "#storage/hashStorage.mjs";
import { getStorageAdapter } from "#storage/storageFactory.mjs";
import { translate } from "#translators/translatorFactory.mjs";
import {
	maskPlaceholders,
	unmaskPlaceholders,
} from "#translatorUtils/interpolation.mjs";
import getModuleId from "#utils/moduleId.mjs";

const moduleId = getModuleId(import.meta.filename);

/**
 * Executes the translation workflow.
 *
 * @param {import('#core/types.jsdoc.mjs').CliContext} context
 * @param {import('#core/types.jsdoc.mjs').ParsedCliValues} values
 * @returns {import('#core/types.jsdoc.mjs').ValidationReport} A structured report containing the validation outcomes for source language, all target languages, and details regarding any conflicts between them.
 */
async function createValidationReport(context, values) {
	const { provider } = context;
	const fetchedLanguages = await getListOfLanguages(context);
	const normalizedSource = normalizeSource(values.sourceLang, fetchedLanguages);
	const normalizedTargets = normalizeTargets(
		values.targetLangs,
		fetchedLanguages
	);
	return createCombinedValidationReport({
		provider,
		normalizedSource,
		normalizedTargets,
		fetchedLanguages,
	});
}

/**
 * Checks if the validation report contains any invalid values.
 *
 * @param {import('#core/types.jsdoc.mjs').ValidationReport} validationReport A structured report containing the validation outcomes for source language, all target languages, and details regarding any conflicts between them.
 * @returns {boolean} True if any errors were found, otherwise false.
 */
function hasError(validationReport) {
	const { sourceLang, targetLangs, sourceTargetCollision } = validationReport;

	return (
		sourceLang == null ||
		sourceLang.reasonNotFound != null ||
		targetLangs == null ||
		targetLangs.some((lang) => lang.reasonNotFound != null) ||
		sourceTargetCollision != null
	);
}

/**
 * Generates a short deterministic SHA-256 hash for change detection.
 * @param {string} text
 * @returns {string}
 */
const hashText = (text) =>
	crypto.createHash("sha256").update(text).digest("hex").slice(0, 12);

/**
 * Executes the translation workflow.
 *
 * @param {import('#core/types.jsdoc.mjs').CliContext} context
 * @param {import('#core/types.jsdoc.mjs').ParsedCliValues} values
 * @returns {Promise<void>}
 */
export async function execute(context, values) {
	// validierung der eingaben und ggf. abbruch
	/** @type {import('#core/types.jsdoc.mjs').ValidationReport} */
	const { provider, logger } = context;
	const { validationReport } = await createValidationReport(context, values);

	if (hasError(validationReport)) {
		console.log(renderValidationReport(validationReport, provider));
		throw new ValidationError(
			moduleId,
			"Translation aborted due to invalid language configuration. See validation report above."
		);
	}

	console.log(renderValidationReport(validationReport, provider));

	const { scope, storageMode, dbFilePath, forceRetranslate } = context;

	logger({ moduleId, message: `Force retranslate: ${forceRetranslate}` });

	// einmaliger info log zur gewählten speicherstrategie
	const storageInfo =
		storageMode === STORAGE_TYPES.db
			? `db -> ${dbFilePath}`
			: `json -> ${scope.dir}`;

	logger({
		moduleId,
		message: `Syncing translations (storage: ${storageInfo})`,
	});

	// endlich! source language und target language(s) zur übersetzung nutzen
	const sourceLang = validationReport.sourceLang.normalizedValue;
	const targetLangs = validationReport.targetLangs.map(
		(lang) => lang.normalizedValue
	);

	const storageConfig = {
		storageMode: context.storageMode,
		dbFilePath,
		scope,
	};

	const providerConfig = {
		provider: context.provider,
		scopeId: scope.id,
		apiKey: context.apiKey,
		accessKeyId: context.accessKeyId,
		secretAccessKey: context.secretAccessKey,
		awsRegion: context.awsRegion,
		awsSessionToken: context.awsSessionToken,
		libreUrl: context.libreUrl,
		logger: context.logger,
	};

	const translationSettings = {
		sourceLang,
		targetLangs,
		forceRetranslate: context.forceRetranslate,
		apiThrottleDelay: context.apiThrottleDelay,
		prefix: context.prefix,
		suffix: context.suffix,
	};

	const translateOptions = { ...providerConfig, ...translationSettings };

	// source of Truth immer lokal aus dem JSON-File laden
	const sourceStorage = createFileStorage(storageConfig);
	const sourceEntries = await sourceStorage.read(sourceLang);
	const sourceKeys = Object.keys(sourceEntries);

	if (sourceKeys.length === 0) {
		throw new ValidationError(
			moduleId,
			`Source file for language "${sourceLang}" in scope "${scope.id}" is empty or does not exist.`
		);
	}

	// ziel-storage (json oder db) initialisieren
	const targetStorage = await getStorageAdapter(storageConfig);
	const sourceKeySet = new Set(sourceKeys);

	// Source-Sprache ebenfalls in die DB synchronisieren, damit die Datenbank
	// alle Sprachen inklusive Ausgangssprache enthält
	if (storageMode === STORAGE_TYPES.db) {
		const existingSourceEntries = await targetStorage.read(sourceLang);

		const upsert = {};
		for (const key of sourceKeys) {
			if (existingSourceEntries[key] !== sourceEntries[key]) {
				upsert[key] = sourceEntries[key];
			}
		}

		const remove = Object.keys(existingSourceEntries).filter(
			(key) => !sourceKeySet.has(key)
		);

		if (Object.keys(upsert).length > 0 || remove.length > 0) {
			await targetStorage.write(sourceLang, {
				full: sourceEntries, // nur aus symmetrie-gründen zu fileStorage übergeben; DB macht damit nix
				upsert,
				remove,
			});

			logger({
				moduleId,
				message: `[${scope.id}] ${sourceLang} (source): Synced ${Object.keys(upsert).length} key(s), removed ${remove.length} key(s).`,
			});
		} else {
			logger({
				moduleId,
				message: `[${scope.id}] ${sourceLang} (source): Already up to date.`,
			});
		}
	}

	// Sequenziell über alle Zielsprachen iterieren (verhindert Rate-Limits)
	for (const targetLang of targetLangs) {
		if (targetLang === sourceLang) {
			continue; // wird zwar über validationReport als fehler geworfen - trotzdem: quell datei nicht mit sich selbst übersetzen
		}

		// 1. Bestehende Ziel-Übersetzungen immer laden (für diff & remove)
		const existingEntries = await targetStorage.read(targetLang);

		const existingHashes = forceRetranslate
			? {}
			: await readHashes(storageConfig, targetLang);

		// 2. Keys ermitteln, die neu sind oder deren Quelltext sich geändert hat
		const keysToTranslate = sourceKeys.filter((key) => {
			if (forceRetranslate) return true;
			if (!(key in existingEntries)) return true;

			const currentSourceHash = hashText(sourceEntries[key]);
			return existingHashes[key] !== currentSourceHash;
		});

		// 3. Verwaiste Keys ermitteln (wichtig: .has() beim Set!)
		const remove = Object.keys(existingEntries).filter(
			(key) => !sourceKeySet.has(key)
		);

		if (keysToTranslate.length === 0 && remove.length === 0) {
			logger({
				moduleId,
				message: `[${scope.id}] ${sourceLang} -> ${targetLang}: Already up to date.`,
			});
			continue;
		}

		// API nur aufrufen, falls tatsächlich texte übersetzt werden müssen
		const translatedMap = new Map();

		if (keysToTranslate.length > 0) {
			logger({
				moduleId,
				message: `[${scope.id}] ${sourceLang} -> ${targetLang}: Translating ${keysToTranslate.length} key(s)...`,
			});

			const { prefix, suffix } = translateOptions;
			// Texte für den Batch-Call extrahieren und gleichzeitig interpolations-variablen maskieren
			const maskedTextsToTranslate = keysToTranslate.map((key) =>
				maskPlaceholders(sourceEntries[key], prefix, suffix)
			);

			const payload = {
				sourceText: maskedTextsToTranslate,
				sourceLanguageCode: sourceLang,
				targetLanguageCode: targetLang,
			};

			const maskedTranslatedTexts = await translate(translateOptions, payload);

			keysToTranslate.forEach((key, index) => {
				const rawTranslated = maskedTranslatedTexts?.[index]?.text;
				if (typeof rawTranslated !== "string") {
					logger({
						moduleId,
						message: `[${scope.id}] ${sourceLang} -> ${targetLang}: Missing translation for key "${key}", falling back to original text.`,
						level: 1,
					});
				}
				const translated = unmaskPlaceholders(rawTranslated, prefix, suffix);
				translatedMap.set(key, translated ?? sourceEntries[key]);
			});
		} else {
			logger({
				moduleId,
				message: `[${scope.id}] ${sourceLang} -> ${targetLang}: Removing obsolete keys (no API call needed)...`,
			});
		}

		// 4. Sowohl `full` (für JSON) als auch `upsert` (für DB) aufbauen
		const full = {};
		const updatedHashes = {};

		for (const key of sourceKeys) {
			full[key] = translatedMap.has(key)
				? translatedMap.get(key)
				: existingEntries[key];
			updatedHashes[key] = hashText(sourceEntries[key]);
		}

		const upsert = Object.fromEntries(translatedMap);

		// 5. Einheitlicher Aufruf für BEIDE Adapter: (isoCode, payload)
		await targetStorage.write(targetLang, { full, upsert, remove });
		await writeHashes(storageConfig, targetLang, updatedHashes);

		logger({
			moduleId,
			message: `[${scope.id}] ${sourceLang} -> ${targetLang}: Saved successfully.`,
		});
	}

	targetStorage?.close?.();
}
