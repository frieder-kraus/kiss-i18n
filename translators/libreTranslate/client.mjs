import { ConfigurationError } from "#errors/i18nErrors.mjs";
import { parseLibreTranslateCredentials } from "#libreTranslate/credentials.mjs";
import { assertOkResponse } from "#translators/utils/handleHttpError.mjs";

const clientRegistry = {};

/**
 * Returns a configured or cached instance of the LibreTranslate client.
 *
 * @param {import('#core/types.jsdoc.mjs').ProviderConfig} providerConfig - Base configuration required to connect to the translation provider.
 * @returns {import('#core/types.jsdoc.mjs').LibreTranslateClient} The LibreTranslate client instance.
 * @throws {import('#core/types.jsdoc.mjs').ConfigurationError} If the provided `libreUrl` is not a valid URL.
 */
export async function getLibreTranslateClient(providerConfig) {
	const { apiKey, libreUrl, provider, scopeId, logger } = providerConfig;
	const clientName = provider + ":" + scopeId;

	if (!clientRegistry[clientName]) {
		const resolved = await parseLibreTranslateCredentials({
			apiKey,
			libreUrl,
			scopeId,
			logger,
		});
		if (resolved.libreUrl) {
			try {
				new URL(resolved.libreUrl);
			} catch (error) {
				throw new ConfigurationError(
					"LibreTranslateClient",
					`The provided libreUrl "${resolved.libreUrl}" is not a valid URL.`,
					error
				);
			}
		}

		const clientOptions = {
			url: resolved.libreUrl || "https://libretranslate.com",
		};

		if (resolved.apiKey) {
			clientOptions.apiKey = resolved.apiKey;
		}

		clientRegistry[clientName] = createLibreTranslateClient(clientOptions);
	}

	return clientRegistry[clientName];
}

/**
 * Creates a native, functional LibreTranslate client instance.
 *
 * @param {Object} [clientOptions] - The options for the client.
 * @param {string} [clientOptions.url='https://libretranslate.com'] - The base URL of the LibreTranslate instance.
 * @param {string} [clientOptions.apiKey=''] - Optional API key if required by the host.
 * @returns {import('#core/types.jsdoc.mjs').LibreTranslateClient}  The configured client interface containing language fetching and translation methods.
 */
function createLibreTranslateClient(clientOptions) {
	/**
	 * Fetches the list of all translation languages supported by the server.
	 *
	 * @returns {Promise<import('#core/types.jsdoc.mjs').TranslationLanguage[]>} A promise that resolves to the raw list of supported languages.
	 *
	 */
	async function fetchLanguages() {
		const { url } = clientOptions;
		const response = await fetch(`${url}/languages`, {
			method: "GET",
			headers: { Accept: "application/json" },
		});

		await assertOkResponse(
			"LibreTranslateClient",
			response,
			(data) => data?.error
		);

		const languages = await response.json();
		return languages;
	}

	/**
	 * Translates a given text string from a source language to a target language.
	 *
	 * @param {string} text - The source text content to be translated.
	 * @param {Object} options - The translation routing configuration.
	 * @param {string} options.source - The ISO language code of the input text (e.g., 'en').
	 * @param {string} options.target - The ISO language code of the desired output (e.g., 'de').
	 * @returns {Promise<string>} A promise that resolves to the translated text string.
	 */
	async function translate(
		text,
		{ source, target, format = "text", ...restOptions }
	) {
		const { apiKey, url } = clientOptions;

		const body = {
			q: text,
			source,
			target,
			format,
			...restOptions,
		};

		if (apiKey) {
			body.api_key = apiKey;
		}

		const response = await fetch(`${url}/translate`, {
			method: "POST",
			body: JSON.stringify(body),
			headers: {
				"Content-Type": "application/json",
				Accept: "application/json",
			},
		});

		await assertOkResponse(
			"LibreTranslateClient",
			response,
			(data) => data?.error
		);

		return response;
	}

	return {
		fetchLanguages,
		translate,
	};
}
