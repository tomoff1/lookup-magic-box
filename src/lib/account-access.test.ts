import { describe, expect, test } from "bun:test";
import { assertActiveAccount, assertBanTarget, privateQueryKey } from "./account-access";

describe("confidentialité et suspensions", () => {
  test("un compte suspendu ne peut pas utiliser les actions protégées", () => {
    expect(() => assertActiveAccount({ banned: true })).toThrow("suspendu");
    expect(() => assertActiveAccount({ banned: false })).not.toThrow();
  });
  test("un profil absent ne reçoit pas d’accès", () => {
    expect(() => assertActiveAccount(null)).toThrow("Profil introuvable");
  });
  test("les historiques de deux comptes ne partagent pas leur clé", () => {
    expect(privateQueryKey("history", "alice", 0)).not.toEqual(privateQueryKey("history", "bob", 0));
  });
  test("un administrateur ne peut pas se suspendre lui-même", () => {
    expect(() => assertBanTarget("admin", "admin", true)).toThrow();
    expect(() => assertBanTarget("admin", "other", true)).not.toThrow();
  });
});