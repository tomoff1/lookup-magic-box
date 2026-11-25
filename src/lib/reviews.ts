import { z } from "zod";

export const reviewInputSchema = z.object({
  rating: z.number().int().min(1, "Choisissez une note entre 1 et 5.").max(5, "Choisissez une note entre 1 et 5."),
  comment: z
    .string()
    .trim()
    .min(10, "Votre avis doit contenir au moins 10 caractères.")
    .max(400, "Votre avis ne peut pas dépasser 400 caractères."),
});

export const publicReviewSchema = z.object({
  id: z.string().uuid(),
  author: z.string(),
  rating: z.number().int().min(1).max(5),
  comment: z.string(),
  verified_buyer: z.boolean(),
  created_at: z.string(),
});

export const publicReviewsResponseSchema = z.object({
  count: z.number().int().min(0),
  average: z.number().min(0).max(5),
  items: z.array(publicReviewSchema),
});

export type ReviewInput = z.infer<typeof reviewInputSchema>;
export type PublicReview = z.infer<typeof publicReviewSchema>;
export type PublicReviewsData = z.infer<typeof publicReviewsResponseSchema>;

export type MyReview = {
  id: string;
  rating: number;
  comment: string;
  is_approved: boolean;
  updated_at: string;
};

export type AdminReviewRow = {
  id: string;
  user_id: string;
  author: string;
  plan: string;
  rating: number;
  comment: string;
  is_approved: boolean;
  created_at: string;
  updated_at: string;
};