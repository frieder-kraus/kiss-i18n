import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { ValidationError } from "#errors/i18nErrors.mjs";
import { assertSafeIdentifier } from "#utils/assertions.mjs";

describe("assertSafeIdentifier", () => {
	const moduleId = "test-suite";

	it("accepts valid alphanumeric identifiers with hyphens and underscores", async (t) => {
		const validValues = ["common", "auth-service", "tenant_01", "en-US", "A1"];

		for (const value of validValues) {
			await t.test(`accepts ${JSON.stringify(value)}`, () => {
				assert.doesNotThrow(() =>
					assertSafeIdentifier(value, "namespace", moduleId)
				);
			});
		}
	});

	it("rejects empty, whitespace-only, or non-string values", async (t) => {
		const invalidValues = ["", "   ", "\t\n", null, undefined, 123, {}, []];

		for (const invalid of invalidValues) {
			await t.test(`rejects ${JSON.stringify(invalid)}`, () => {
				assert.throws(
					() => assertSafeIdentifier(invalid, "tenant", moduleId),
					(err) => {
						assert.ok(err instanceof ValidationError);
						assert.match(err.message, /tenant/);
						return true;
					}
				);
			});
		}
	});

	it("blocks path traversal, surrounding whitespace, and special characters", async (t) => {
		const maliciousInputs = [
			"../secret",
			"..\\secret",
			"auth/login",
			"tenant.name",
			"scope with space",
			" padded ",
			"admin;DROP TABLE",
			"null\0byte",
		];

		for (const input of maliciousInputs) {
			await t.test(`blocks ${JSON.stringify(input)}`, () => {
				assert.throws(
					() => assertSafeIdentifier(input, "namespace", moduleId),
					(err) => {
						assert.ok(err instanceof ValidationError);
						assert.match(err.message, /Invalid namespace/);
						return true;
					}
				);
			});
		}
	});
});
