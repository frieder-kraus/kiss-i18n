import {
	normalizeSource,
	normalizeTargets,
} from "#cliNormalizers/providerLanguagesNormalizer.mjs";
import {
	renderLanguageList,
	renderValidationReport,
} from "#cliReporting/reportRenderer.mjs";
import { createCombinedValidationReport } from "#cliReporting/validationReportBuilder.mjs";
import { evaluateLanguageArguments } from "#cliUtils/decisionMaker.mjs";
import { getListOfLanguages } from "#cliUtils/fetchLanguages.mjs";
import { UnexpectedStateError } from "#errors/i18nErrors.mjs";
import getModuleId from "#utils/moduleId.mjs";

export async function execute(context, values) {
	/** @type {import("#core/types.jsdoc.mjs").LanguageDecisions} */
	const { decisions } = evaluateLanguageArguments(values);
	const { provider, scope } = context;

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

	const languageSettings = {
		sourceLang: values.sourceLang,
		targetLangs: values.targetLangs,
		forceLanguageRefresh: context.forceLanguageRefresh,
		apiThrottleDelay: context.apiThrottleDelay,
		localesDirectory: scope.localesDirectory,
		cacheFilePath: context.cacheFilePath,
	};

	const langOptions = { ...providerConfig, ...languageSettings };

	if (decisions.showMasterList) {
		const fetchedLanguages = await getListOfLanguages(langOptions);
		console.log(renderLanguageList(fetchedLanguages, provider));
		process.exit(0);
	}

	if (decisions.validateCombination) {
		const fetchedLanguages = await getListOfLanguages(langOptions);
		const normalizedSource = normalizeSource(
			values.sourceLang,
			fetchedLanguages
		);
		const normalizedTargets = normalizeTargets(
			values.targetLangs,
			fetchedLanguages
		);
		const { validationReport } = createCombinedValidationReport({
			provider,
			normalizedSource,
			normalizedTargets,
			fetchedLanguages,
		});
		console.log(renderValidationReport(validationReport, provider));
		process.exit(0);
	}

	const moduleId = getModuleId(import.meta.filename);
	throw new UnexpectedStateError(
		moduleId,
		`Unreachable execution state reached: Neither 'showMasterList' nor 'validateCombination' was triggered (received: showMasterList=${decisions.showMasterList}, validateCombination=${decisions.validateCombination}).`
	);
}
