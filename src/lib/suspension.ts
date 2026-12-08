import { z } from "zod";

export const suspensionInput = z.object({
  userId: z.string().uuid(),
  banned: z.boolean(),
  reason: z.string().trim().max(500, "Le motif ne peut pas dépasser 500 caractères.").optional(),
}).superRefine((data, ctx) => {
  if (data.banned && !data.reason) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["reason"], message: "Indique pourquoi tu bannis ce compte." });
  }
});
