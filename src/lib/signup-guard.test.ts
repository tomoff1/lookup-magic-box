import { describe, expect, it } from "vitest";
import { evaluateSignupGuard, MAX_SIGNUPS_PER_IP_24H, MIN_FORM_FILL_MS } from "./signup-guard";

const validInput = {
  email: "alice@gmail.com",
  honeypot: "",
  elapsedMs: MIN_FORM_FILL_MS + 500,
  challengeA: 4,
  challengeB: 3,
  challengeAnswer: 7,
};

describe("evaluateSignupGuard", () => {
  it("accepts a real email within IP limit and valid anti-bot checks", () => {
    expect(evaluateSignupGuard({ ...validInput, recentCountForIp: MAX_SIGNUPS_PER_IP_24H - 1 })).toEqual({
      allowed: true,
      domain: "gmail.com",
    });
  });

  it("blocks pseudo @lookupdb.local signups to stop automated fake accounts", () => {
    const res = evaluateSignupGuard({ ...validInput, email: "analyste_01@lookupdb.local" });
    expect(res.allowed).toBe(false);
    if (!res.allowed) expect(res.reason).toBe("pseudo_signup_disabled");
  });

  it("blocks disposable email domains and their subdomains", () => {
    const res1 = evaluateSignupGuard({ ...validInput, email: "fake@yopmail.com" });
    expect(res1.allowed).toBe(false);
    if (!res1.allowed) expect(res1.reason).toBe("disposable_email");

    const res2 = evaluateSignupGuard({ ...validInput, email: "fake@sub.temp-mail.org" });
    expect(res2.allowed).toBe(false);
    if (!res2.allowed) expect(res2.reason).toBe("disposable_email");

    const res3 = evaluateSignupGuard({ ...validInput, email: "riyilo2046@bankours.com" });
    expect(res3.allowed).toBe(false);
    if (!res3.allowed) expect(res3.reason).toBe("disposable_email");
  });

  it("blocks repeated signups from the same IP over the 24h limit", () => {
    const res = evaluateSignupGuard({ ...validInput, recentCountForIp: MAX_SIGNUPS_PER_IP_24H });
    expect(res.allowed).toBe(false);
    if (!res.allowed) expect(res.reason).toBe("ip_rate_limit");
  });

  it("blocks honeypot, too-fast submissions, and wrong anti-bot answers", () => {
    const hp = evaluateSignupGuard({ ...validInput, honeypot: "http://spam.test" });
    expect(hp.allowed).toBe(false);
    if (!hp.allowed) expect(hp.reason).toBe("honeypot");

    const fast = evaluateSignupGuard({ ...validInput, elapsedMs: 300 });
    expect(fast.allowed).toBe(false);
    if (!fast.allowed) expect(fast.reason).toBe("too_fast");

    const wrong = evaluateSignupGuard({ ...validInput, challengeAnswer: 99 });
    expect(wrong.allowed).toBe(false);
    if (!wrong.allowed) expect(wrong.reason).toBe("challenge_failed");
  });
});