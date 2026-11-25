import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { requireActiveAccount } from "./account-auth";
import {
  publicReviewsResponseSchema,
  reviewInputSchema,
  type AdminReviewRow,
  type MyReview,
  type PublicReviewsData,
} from "./reviews";
import type { Database } from "@/integrations/supabase/types";

function createPublicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? "";
  return createClient<Database>(process.env["SUPABASE_URL"] ?? "", key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

export const getPublicMemberReviews = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) =>
    z.object({ limit: z.number().int().min(1).max(24).default(6) }).parse(input ?? {}),
  )
  .handler(async ({ data }): Promise<PublicReviewsData> => {
    const client = createPublicClient();
    const { data: raw, error } = await client.rpc("public_member_reviews", { _limit: data.limit });
    if (error) throw new Error("Impossible de charger les avis");
    return publicReviewsResponseSchema.parse(raw);
  });

export const getMyMemberReview = createServerFn({ method: "GET" })
  .middleware([requireActiveAccount])
  .handler(async ({ context }): Promise<MyReview | null> => {
    const { data, error } = await context.supabase
      .from("member_reviews")
      .select("id,rating,comment,is_approved,updated_at")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) throw new Error("Impossible de charger votre avis");
    return data;
  });

export const saveMyMemberReview = createServerFn({ method: "POST" })
  .middleware([requireActiveAccount])
  .inputValidator((input: unknown) => reviewInputSchema.parse(input))
  .handler(async ({ data, context }): Promise<MyReview> => {
    const { data: row, error } = await context.supabase
      .from("member_reviews")
      .upsert(
        {
          user_id: context.userId,
          rating: data.rating,
          comment: data.comment,
          is_approved: false,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" },
      )
      .select("id,rating,comment,is_approved,updated_at")
      .single();
    if (error || !row) throw new Error("Impossible d'enregistrer votre avis");
    return row;
  });

export const deleteMyMemberReview = createServerFn({ method: "POST" })
  .middleware([requireActiveAccount])
  .handler(async ({ context }) => {
    const { error } = await context.supabase.from("member_reviews").delete().eq("user_id", context.userId);
    if (error) throw new Error("Impossible de supprimer votre avis");
    return { ok: true };
  });

export const listAdminMemberReviews = createServerFn({ method: "GET" })
  .middleware([requireActiveAccount])
  .handler(async ({ context }): Promise<AdminReviewRow[]> => {
    const { data: allowed, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || !allowed) throw new Error("Accès refusé");

    const { data, error } = await context.supabase
      .from("member_reviews")
      .select("id,user_id,rating,comment,is_approved,created_at,updated_at,profiles(username,display_name,plan)")
      .order("is_approved", { ascending: true })
      .order("updated_at", { ascending: false })
      .limit(100);
    if (error) throw new Error("Impossible de charger les avis membres");

    return (data ?? []).map((row) => {
      const prof = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
      const rawName = prof?.username?.trim() || prof?.display_name?.trim() || "Membre LookupDB";
      const author = rawName.includes("@") ? "Membre LookupDB" : rawName;
      return {
        id: row.id,
        user_id: row.user_id,
        author,
        plan: prof?.plan ?? "decouverte",
        rating: row.rating,
        comment: row.comment,
        is_approved: row.is_approved,
        created_at: row.created_at,
        updated_at: row.updated_at,
      };
    });
  });

export const moderateMemberReview = createServerFn({ method: "POST" })
  .middleware([requireActiveAccount])
  .inputValidator((input: unknown) =>
    z.object({ id: z.string().uuid(), action: z.enum(["approve", "hide", "delete"]) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: allowed, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || !allowed) throw new Error("Accès refusé");

    if (data.action === "delete") {
      const { error } = await context.supabase.from("member_reviews").delete().eq("id", data.id);
      if (error) throw new Error("Impossible de supprimer l'avis");
      return { ok: true };
    }

    const { error } = await context.supabase
      .from("member_reviews")
      .update({ is_approved: data.action === "approve", updated_at: new Date().toISOString() })
      .eq("id", data.id);
    if (error) throw new Error("Impossible de mettre à jour l'avis");
    return { ok: true };
  });