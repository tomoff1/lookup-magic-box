import { test } from "node:test";
import assert from "node:assert/strict";
import { generateApiKey, hashApiKey, isWellFormedKey } from "./api-keys";
test("generates well-formed keys", () => assert.equal(isWellFormedKey(generateApiKey()), true));
test("rejects malformed keys", () => assert.equal(isWellFormedKey("abc"), false));
test("hash is stable and hides the key", async () => {
  const k = generateApiKey();
  assert.equal(await hashApiKey(k), await hashApiKey(k));
  assert.ok(!(await hashApiKey(k)).includes(k));
});
