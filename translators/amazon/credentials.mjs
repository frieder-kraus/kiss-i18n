import { assertPresent } from "#coreUtils/assertions.mjs";
import { ConfigurationError } from "#errors/i18nErrors.mjs";
import { resolveScopedEnv } from "#translatorUtils/envResolver.mjs";
import getModuleId from "#utils/moduleId.mjs";

/**
 * Resolves the AWS credentials and target region from CLI options or environment variables.
 *
 * @param {Object} wrapped - The mapped CamelCase configuration object.
 * @param {string} [wrapped.accessKeyId] - The AWS Access Key ID provided via CLI.
 * @param {string} [wrapped.secretAccessKey] - The AWS Secret Access Key provided via CLI.
 * @param {string} [wrapped.sessionToken] - The optional AWS Session Token provided via CLI.
 * @param {string} [wrapped.awsRegion] - The target AWS geographic region (e.g., 'eu-central-1') provided via CLI.
 * @param {string} wrapped.scopeId - Technical isolation key derived from tenant and namespace (e.g., `'auth'`, `'portal_auth'`).
 * @param  {import('#core/types.jsdoc.mjs').ScopedLogger} wrapped.logger - Pre-configured logger function bound to the current tenant and namespace scope.
 * @returns {Promise<{accessKeyId: string, secretAccessKey: string, sessionToken: string, region: string}>} Object containing all resolved AWS credentials and target region.
 * @throws {import('#core/types.jsdoc.mjs').ConfigurationError} If the provided `awsRegion` is syntactically invalid.
 */
export async function parseAwsCredentials(wrapped) {
	const {
		accessKeyId,
		secretAccessKey,
		awsRegion,
		sessionToken,
		scopeId,
		logger,
	} = wrapped;
	const resolved = {
		accessKeyId:
			accessKeyId || resolveScopedEnv("AWS_ACCESS_KEY_ID", scopeId) || "",
		secretAccessKey:
			secretAccessKey ||
			resolveScopedEnv("AWS_SECRET_ACCESS_KEY", scopeId) ||
			"",
		sessionToken:
			sessionToken || resolveScopedEnv("AWS_SESSION_TOKEN", scopeId) || "",
		region:
			awsRegion ||
			resolveScopedEnv("AWS_REGION", scopeId) ||
			resolveScopedEnv("AWS_DEFAULT_REGION", scopeId) ||
			"",
	};

	if (!resolved.sessionToken) {
		const message =
			"[INFO] No awsSessionToken provided. Using standard credential configuration.";

		const moduleId = getModuleId(import.meta.filename);
		logger({ moduleId, message });
	}

	assertPresent(resolved.accessKeyId, "Access Key ID", "AWS", "AwsClient");
	assertPresent(resolved.region, "Region", "AWS", "AwsClient");
	assertPresent(
		resolved.secretAccessKey,
		"Secret Access Key",
		"AWS",
		"AwsClient"
	);

	// Validierung: Wenn eine Region übergeben wurde, muss sie dem AWS-Format entsprechen
	const regionRegex = /^[a-z]{2,4}-[a-z]{4,10}-\d$/;
	if (!regionRegex.test(resolved.region)) {
		throw new ConfigurationError(
			"AwsClient",
			`The provided AWS region "${resolved.region}" is syntactically invalid.`
		);
	}

	return resolved;
}
