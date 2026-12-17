import fs from "node:fs/promises";
import path from "node:path";

/**
 * Helper to read and parse a JSON file, returning `{}` if missing.
 * @param {string} filePath
 * @returns {Promise<Record<string, string>>}
 */
export async function readJsonSafe(filePath) {
	try {
		const content = await fs.readFile(filePath, "utf8");
		return JSON.parse(content);
	} catch (error) {
		if (error.code === "ENOENT") {
			return {};
		}
		throw error;
	}
}

/**
 * Helper to write an object formatted as JSON.
 * @param {string} filePath
 * @param {Record<string, any>} data
 * @returns {Promise<void>}
 */
export async function writeJsonFile(filePath, data) {
	await fs.mkdir(path.dirname(filePath), { recursive: true });
	const jsonContent = JSON.stringify(data, null, 2) + "\n";
	await fs.writeFile(filePath, jsonContent, "utf-8");
}
