import { describe, expect, it } from "vitest";
import {
  evaluateSignupGuard,
  MAX_BLOCKED_ATTEMPTS_PER_IP_1H,
  MAX_SIGNUPS_PER_IP_1H,
  MIN_FORM_FILL_MS,
} from "./signup-guard";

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
    expect(evaluateSignupGuard({ ...validInput, recentCountForIp: MAX_SIGNUPS_PER_IP_1H - 1 })).toEqual({
      allowed: true,
      domain: "gmail.com",
    });
  });

  it("accepts pseudo @lookupdb.local signups within the 1h IP limit", () => {
    expect(
      evaluateSignupGuard({
        ...validInput,
        email: "analyste_01@lookupdb.local",
        recentCountForIp: MAX_SIGNUPS_PER_IP_1H - 1,
      }),
    ).toEqual({
      allowed: true,
      domain: "lookupdb.local",
    });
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

  it("blocks repeated signups or repeated blocked attempts from the same IP for 1 hour", () => {
    const res = evaluateSignupGuard({ ...validInput, recentCountForIp: MAX_SIGNUPS_PER_IP_1H });
    expect(res.allowed).toBe(false);
    if (!res.allowed) expect(res.reason).toBe("ip_rate_limit");

    const abuse = evaluateSignupGuard({ ...validInput, recentBlockedForIp: MAX_BLOCKED_ATTEMPTS_PER_IP_1H });
    expect(abuse.allowed).toBe(false);
    if (!abuse.allowed) expect(abuse.reason).toBe("ip_abuse_block");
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