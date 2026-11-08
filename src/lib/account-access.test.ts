import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { assertActiveAccount, assertBanTarget, privateQueryKey } from "./account-access";

describe("confidentialité et suspensions", () => {
  test("un compte suspendu ne peut pas utiliser les actions protégées", () => {
    assert.throws(() => assertActiveAccount({ banned: true }), /suspendu/);
    assert.doesNotThrow(() => assertActiveAccount({ banned: false }));
  });
  test("un profil absent ne reçoit pas d’accès", () => {
    assert.throws(() => assertActiveAccount(null), /Profil introuvable/);
  });
  test("les historiques de deux comptes ne partagent pas leur clé", () => {
    assert.notDeepEqual(privateQueryKey("history", "alice", 0), privateQueryKey("history", "bob", 0));
  });
  test("un administrateur ne peut pas se suspendre lui-même", () => {
    assert.throws(() => assertBanTarget("admin", "admin", true));
    assert.doesNotThrow(() => assertBanTarget("admin", "other", true));
  });
});