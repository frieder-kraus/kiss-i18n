import path from "node:path";

import {
	DEFAULT_LOCALES_DIRECTORY,
	DEFAULT_NAMESPACE,
} from "#constants/i18nConstants.mjs";
import { ValidationError } from "#errors/i18nErrors.mjs";
import {
	assertNonEmptyString,
	assertSafeIdentifier,
} from "#utils/assertions.mjs";
import getModuleId from "#utils/moduleId.mjs";

const SCOPE_SYMBOL = Symbol.for("i18n.scope");

export function resolveScope(options = {}) {
	if (options && options[SCOPE_SYMBOL]) {
		return options;
	}

	if (options?.scope && options.scope[SCOPE_SYMBOL]) {
		return options.scope;
	}

	const moduleId = getModuleId(import.meta.filename);

	if (
		typeof options !== "object" ||
		options === null ||
		Array.isArray(options)
	) {
		throw new ValidationError(
			moduleId,
			"Invalid configuration: scope options must be a plain object."
		);
	}

	// Strikte Prüfung: NUR 'undefined' löst den Default aus, 'null' bleibt 'null'!
	const rawBaseDir =
		options.localesDirectory === undefined
			? DEFAULT_LOCALES_DIRECTORY
			: options.localesDirectory;

	const rawNamespace =
		options.namespace === undefined ? DEFAULT_NAMESPACE : options.namespace;

	const rawTenant = options.tenant;

	// Bei 'null' oder '""' knallt es hier sofort mit ValidationError!
	assertNonEmptyString(rawBaseDir, "localesDirectory", moduleId);
	assertNonEmptyString(rawNamespace, "namespace", moduleId);
	assertSafeIdentifier(rawNamespace, "namespace", moduleId);

	const localesDirectory = rawBaseDir.trim();
	const namespace = rawNamespace.trim();

	if (rawTenant !== undefined) {
		assertNonEmptyString(rawTenant, "tenant", moduleId);
		assertSafeIdentifier(rawTenant, "tenant", moduleId);

		const tenant = rawTenant.trim();
		return Object.freeze({
			[SCOPE_SYMBOL]: true,
			localesDirectory,
			tenant,
			dbTenant: tenant,
			namespace,
			dir: path.join(localesDirectory, tenant, namespace),
			id: `${tenant}:${namespace}`,
			prefix: `${tenant}_`, // -> "portal_kiss_i18n"
		});
	}

	return Object.freeze({
		[SCOPE_SYMBOL]: true,
		localesDirectory,
		tenant: undefined,
		dbTenant: "",
		namespace,
		dir: path.join(localesDirectory, namespace),
		id: namespace,
		prefix: "", // -> "kiss_i18n"
	});
}
