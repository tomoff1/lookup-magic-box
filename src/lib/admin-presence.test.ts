import { test } from "node:test";
import assert from "node:assert/strict";
import { parseAdminStatus, adminStatusText } from "./admin-presence";

test("le statut public ne transmet ni identifiant ni email", () => {
  assert.deepEqual(parseAdminStatus({ site: true, telegram: false, email: "private", user_id: "secret" }), { site: true, telegram: false });
});
test("seuls des booléens vrais représentent une présence vérifiée", () => {
  assert.deepEqual(parseAdminStatus({ site: "true", telegram: 1 }), { site: false, telegram: false });
});
test("le site et le bot conservent des statuts distincts", () => {
  assert.notEqual(adminStatusText({ site: true, telegram: false }, "fr"), adminStatusText({ site: false, telegram: true }, "fr"));
  assert.deepEqual(parseAdminStatus(null), { site: false, telegram: false });
});