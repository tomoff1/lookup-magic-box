import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { computeFinalPrice, evaluateOxapayPayment, formatReferenceCode, getCreditPack } from "./payments";

describe("payments rules", () => {
  it("applies 10% Litecoin discount and keeps full price for PayPal", () => {
    assert.equal(computeFinalPrice(2.0, "litecoin", 10), 1.8);
    assert.equal(computeFinalPrice(2.0, "paypal", 10), 2.0);
  });

  it("looks up valid packs and rejects unknown pack IDs", () => {
    const mini = getCreditPack("pack-10");
    assert.ok(mini);
    assert.equal(mini.credits, 10);
    assert.equal(mini.priceEur, 2.0);
    assert.equal(mini.apiAccess, false);
    const pro = getCreditPack("pack-200");
    assert.ok(pro);
    assert.equal(pro.apiAccess, true);
    assert.equal(getCreditPack("pack-fake"), undefined);
  });

  it("formats safe mandatory payment reference notes", () => {
    assert.equal(formatReferenceCode("Tomschen"), "lookupdb:Tomschen");
    assert.equal(formatReferenceCode("  user <script>  "), "lookupdb:userscript");
    assert.equal(formatReferenceCode(""), "lookupdb:membre");
  });
});
describe("paiement OxaPay automatique", () => {
  const order = { id: "o1", pack_name: "Pack Mini", credits: 10, amount_eur: 2, method: "oxapay" };
  const paid = { order_id: "o1", status: "Paid", amount: 2, currency: "EUR" };
  it("crédite seulement une facture payée, complète et liée à la commande", () => {
    assert.equal(evaluateOxapayPayment(order, paid), "paid");
    assert.equal(evaluateOxapayPayment(order, { ...paid, status: "paying" }), "waiting");
    assert.equal(evaluateOxapayPayment(order, { ...paid, status: "expired" }), "expired");
  });
  it("refuse une facture d'une autre commande, trop faible ou hors euros", () => {
    assert.equal(evaluateOxapayPayment(order, { ...paid, order_id: "o2" }), "mismatch");
    assert.equal(evaluateOxapayPayment(order, { ...paid, amount: 1 }), "mismatch");
    assert.equal(evaluateOxapayPayment(order, { ...paid, currency: "USD" }), "mismatch");
    assert.equal(evaluateOxapayPayment({ ...order, credits: 5000 }, paid), "mismatch");
  });
});
