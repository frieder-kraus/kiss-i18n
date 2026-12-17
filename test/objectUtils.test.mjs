import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { unflattenObject } from "#utils/objectUtils.mjs";

describe("objectUtils.unflattenObject", () => {
	it("throws ValidationError on key path collisions (leaf vs. parent)", () => {
		assert.throws(
			() => unflattenObject({ user: "Benutzer", "user.name": "Name" }),
			(err) => err.name === "ValidationError"
		);
	});

	it("blocks prototype pollution segments", () => {
		for (const badKey of [
			"__proto__.polluted",
			"constructor.prototype",
			"a.prototype.b",
		]) {
			assert.throws(
				() => unflattenObject({ [badKey]: "evil" }),
				(err) => err.name === "ValidationError"
			);
		}
	});
});
