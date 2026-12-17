/**
 * Halts the execution for the given amount of milliseconds.
 *
 * @param {number} ms - The time to sleep in milliseconds.
 * @returns {Promise<void>}
 */
export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
