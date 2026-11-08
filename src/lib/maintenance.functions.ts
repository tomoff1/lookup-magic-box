import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireActiveAccount as requireSupabaseAuth } from "@/lib/account-auth";

async function assertAdmin(supabase: any, userId: string) {
  const { data: isAdmin } = await supabase.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!isAdmin) throw new Error("Accès refusé.");
}

export const setMaintenanceMode = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        active: z.boolean(),
        message: z.string().trim().max(600).default(""),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    await assertAdmin(supabase, userId);

    const now = new Date().toISOString();
    const { error } = await supabase
      .from("site_settings")
      .update({
        maintenance_active: data.active,
        maintenance_message: data.message,
        maintenance_started_at: data.active ? now : null,
        updated_by: userId,
        updated_at: now,
      })
      .eq("id", 1);

    if (error) throw new Error(error.message);
    return { ok: true, active: data.active };
  });
