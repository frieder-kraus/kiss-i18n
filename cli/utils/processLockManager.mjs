import fs from "node:fs";

import { LockAcquisitionError, Rethrow } from "#errors/i18nErrors.mjs";
import getModuleId from "#utils/moduleId.mjs";

const moduleId = getModuleId(import.meta.filename);

export const sigintHandler = () => process.exit(130);
export const sigtermHandler = () => process.exit(143);

/**
 * Executes a CLI callback function securely wrapped inside a file-system process lock.
 *
 * This wrapper ensures mutual exclusion for the given context. If the lock is successfully
 * acquired, OS termination signals (SIGINT, SIGTERM, exit) are bound to a cleanup routine.
 * Once the callback finishes (or fails), the lock file is automatically removed and
 * the process listeners are detached.
 *
 * @async
 *
 * @param {Object} payload -
 * @param {import('#core/types.jsdoc.mjs').CliContext} context - The operational state and execution context.
 * @param {function(import('#core/types.jsdoc.mjs').CliContext): Promise<void>|void} callback - The core CLI logic to execute.
 * @throws {import('#core/types.jsdoc.mjs').LockAcquisitionError} Throws if the lock cannot be acquired because another instance is active.
 * @throws {Error} Re-throws any error originating from the callback execution or underlying system failures.
 * @returns {Promise<void>}
 */
export async function runWithProcessLock(context, callback) {
	let isLocked = false;

	try {
		acquireLock(context);
		isLocked = true;

		process.on("exit", () => cleanup(context));

		await callback(); // fachlichen job machen
	} catch (error) {
		if (!isLocked) {
			throw new LockAcquisitionError(
				moduleId,
				"Critical failure during lock acquisition",
				error
			);
		}

		// fehler aus dem Callback rethrowen
		// damit die CLI scripte sie passend verarbeiten können (z.B. ArgumentsError in i18n-deepl-info.mjs).
		throw error;
	}
}

/**
 * Checks if a process with the given PID is currently active.
 *
 * @private
 * @param {number} pid - The process ID to check.
 * @returns {boolean} True if the process is running, false otherwise.
 */
function isProcessRunning(pid) {
	if (isNaN(pid)) return false;
	try {
		process.kill(pid, 0);
		return true; // es gibt einen prozess mit pid (parameter 0 beendet prozess NICHT!)
	} catch (error) {
		return error.code !== "ESRCH"; // code: ESRCH - No such process).
	}
}

/**
 * Attempts to acquire an atomic process lock to prevent concurrent executions.
 *
 * Creates the locales directory if it does not exist, checks for a stale lock file
 * from a terminated process, and safely writes the current process ID (PID) using
 * the exclusive 'wx' flag to prevent race conditions.
 *
 * @param {import('#core/types.jsdoc.mjs').CliContext} context - The operational state and execution context.
 * @throws {import('#core/types.jsdoc.mjs').LockAcquisitionError} If another active process holds the lock or if a race condition occurs.
 * @returns {void}
 */
function acquireLock(context) {
	const { lockFilePath, localesDirectory, logger } = context;

	logger({
		moduleId,
		message: `Acquiring process lock at: ${lockFilePath}`,
	});

	if (!fs.existsSync(localesDirectory)) {
		fs.mkdirSync(localesDirectory, { recursive: true });
	}

	if (fs.existsSync(lockFilePath)) {
		const savedPid = parseInt(fs.readFileSync(lockFilePath, "utf8"), 10);

		if (isProcessRunning(savedPid)) {
			throw new LockAcquisitionError(
				moduleId,
				`Critical failure during locked execution. A process with PID ${savedPid} is already running.`
			);
		}

		// WICHTIG: zuerst eine mögliche file leiche beseitigen (löschen)!
		// exception durch parallele löschversuche konkurrierender prozesse abfangen durch verwendung von rmSync
		try {
			fs.rmSync(lockFilePath, { force: true });
		} catch {
			// ignorieren: wenn löschen fehlschlägt (weil leiche schon weg), dann ist das recht so!
		}
	}

	// ATOMARER SCHREIBVERSUCH
	// das 'wx' flag garantiert JETZT, dass ab dieser zeile nur EIN prozess gewinnt.
	try {
		fs.writeFileSync(lockFilePath, process.pid.toString(), { flag: "wx" });
	} catch (error) {
		if (error.code === "EEXIST") {
			// ein parallel gestarteter prozess war um millisekunden schneller beim schreibzugriff
			throw new LockAcquisitionError(
				moduleId,
				`Critical failure during locked execution. Another parallel process just acquired the lock.`
			);
		}
		throw new Rethrow(moduleId, error); // andere fehler (z.b. dateirechte) weiter werfen
	}
}

/**
 * Safely releases the process lock during script shutdown.
 *
 * Checks if the lock file exists and ensures it belongs to the current process
 * by validating the stored process ID (PID) before deleting it. Non-fatal errors
 * are logged instead of thrown to avoid interrupting the shutdown sequence.
 *
 * @param {import('#core/types.jsdoc.mjs').CliContext} context - The operational state and execution context.
 * @returns {void}
 */
export function cleanup(context) {
	const { lockFilePath, logger } = context;

	try {
		if (fs.existsSync(lockFilePath)) {
			// absichern: nicht das lock eines anderen prozesses zu löschen!
			const savedPid = parseInt(fs.readFileSync(lockFilePath, "utf8"), 10);

			if (savedPid === process.pid) {
				fs.unlinkSync(lockFilePath);
				logger({
					moduleId,
					message: "Process lock successfully released.",
				});
			}
		}
	} catch (error) {
		logger({
			moduleId,
			message:
				"Failed to cleanly release the process lock, but execution will continue to shutdown.",
			level: 0,
			error,
		});
	}
}
