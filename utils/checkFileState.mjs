import fs from "node:fs";
import fsPromises from "node:fs/promises";
import path from "node:path";

/**
 * Checks if a file exists asynchronously.
 * @param {string} filePath
 * @returns {Promise<boolean>}
 */
export async function fileExists(filePath) {
	try {
		await fsPromises.access(filePath, fsPromises.constants.F_OK);
		return true;
	} catch {
		return false;
	}
}

/**
 * Answers asynchronus if a locale file is present in the file system.
 *
 * @property {Object} wrapper - Object wrapper supplying the localesDirectory and isoCode.
 * @property {string} wrapper.localesDirectory - The path to the translations folder.
 * @property {string} wrapper.isoCode - The DeepL langauge code.
 * @returns {boolean} True if the certain locale file exists.
 */
export async function hasLocaleFile(wrapper) {
	const { localesDirectory, isoCode } = wrapper;
	const filePath = path.join(localesDirectory, isoCode, "common.json");
	return await fileExists(filePath);
}

/**
 * Answers if a locale file is present in the file system.
 *
 * @property {Object} wrapper - Object wrapper supplying the localesDirectory and isoCode.
 * @property {string} wrapper.localesDirectory - The path to the translations folder.
 * @property {string} wrapper.isoCode - The DeepL langauge code.
 * @returns {boolean} True if the certain locale file exists.
 */
export function hasLocaleFileSync(wrapper) {
	const { localesDirectory, isoCode } = wrapper;
	const filePath = path.join(localesDirectory, isoCode, "common.json");
	if (fs.existsSync(filePath)) return true;
	return false;
}
