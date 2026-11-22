import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { computeFinalPrice, formatReferenceCode, getCreditPack } from "./payments";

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