import { test } from "node:test";
import assert from "node:assert/strict";
import { classifyStatus, combineStates } from "./module-status";

test("OK = opérationnel", () => assert.equal(classifyStatus("OK · 5 résultats · 395 ms"), "ok"));
test("réponse invalide = perturbé", () => assert.equal(classifyStatus("Réponse fournisseur invalide"), "degraded"));
test("401 = indisponible", () => assert.equal(classifyStatus("HTTP 401 — clé refusée"), "down"));
test("jamais testé = inconnu", () => assert.equal(classifyStatus(null), "unknown"));
test("une source OK suffit", () => assert.equal(combineStates(["down", "ok"]), "ok"));
