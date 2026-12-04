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
import { assertNotSelfGrant, loginAttemptIdentifier, loginAttemptKey } from "./account-access";
import { isOrderConsistentWithCatalog } from "./payments";

describe("séparation des pouvoirs et blocage de connexion", () => {
  test("un administrateur ne peut pas se créditer lui-même", () => {
    assert.throws(() => assertNotSelfGrant("admin", "admin"));
    assert.doesNotThrow(() => assertNotSelfGrant("admin", "membre"));
  });
  test("les échecs d'une autre origine ne bloquent pas le compte visé", () => {
    assert.notEqual(loginAttemptKey("a@b.fr", "aaaa1111"), loginAttemptKey("a@b.fr", "bbbb2222"));
    assert.equal(loginAttemptIdentifier(loginAttemptKey("A@B.fr", "aaaa1111")), "a@b.fr");
  });
  test("une commande aux crédits gonflés ou au prix cassé n'est pas validable", () => {
    assert.equal(isOrderConsistentWithCatalog({ pack_name: "Pack Mini", credits: 10, amount_eur: 1.8, method: "litecoin" }), true);
    assert.equal(isOrderConsistentWithCatalog({ pack_name: "Pack Mini", credits: 5000, amount_eur: 2, method: "paypal" }), false);
    assert.equal(isOrderConsistentWithCatalog({ pack_name: "Ultime", credits: 5000, amount_eur: 2, method: "paypal" }), false);
  });
});
