import { describe, expect, it } from "vitest";
import { reviewInputSchema } from "./reviews";

describe("reviewInputSchema", () => {
  it("accepts a valid rating and trimmed comment", () => {
    const parsed = reviewInputSchema.parse({ rating: 5, comment: "  Super rapide et très clair !  " });
    expect(parsed).toEqual({ rating: 5, comment: "Super rapide et très clair !" });
  });

  it("rejects out-of-range or decimal ratings", () => {
    expect(reviewInputSchema.safeParse({ rating: 0, comment: "Commentaire assez long." }).success).toBe(false);
    expect(reviewInputSchema.safeParse({ rating: 6, comment: "Commentaire assez long." }).success).toBe(false);
    expect(reviewInputSchema.safeParse({ rating: 4.5, comment: "Commentaire assez long." }).success).toBe(false);
  });

  it("rejects comments shorter than 10 characters or longer than 400", () => {
    expect(reviewInputSchema.safeParse({ rating: 4, comment: "   Court  " }).success).toBe(false);
    expect(reviewInputSchema.safeParse({ rating: 4, comment: "a".repeat(401) }).success).toBe(false);
  });
});