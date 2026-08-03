import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const runLookup = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) =>
    z
      .object({
        type: z.enum([
          "all",
          "identite",
          "telephone",
          "email",
          "pseudo",
          "discord",
          "ip",
          "ulp",
          "plaque",
          "adresse",
        ]),
        query: z.string().trim().min(2, "Requête trop courte").max(200, "Requête trop longue"),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("credits, banned")
      .eq("id", userId)
      .maybeSingle();

    if (profileError) throw new Error(profileError.message);
    if (!profile) throw new Error("Profil introuvable.");
    if (profile.banned) throw new Error("Votre compte est suspendu.");
    if (profile.credits < 1) throw new Error("Crédits épuisés. Rechargez votre compte.");

    // Connecteurs API réels configurés par l'admin.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    
    const queryBuilder = supabaseAdmin.from("api_connectors").select("*").eq("active", true);
    const { data: connectors, error: connectorsError } = 
      data.type === "all"
        ? await queryBuilder
        : await queryBuilder.in("category", [data.type, "all"]);

    if (connectorsError) throw new Error("Erreur lors de la récupération des connecteurs.");
    if (!connectors || connectors.length === 0) {
      throw new Error(`Aucun connecteur API configuré pour le type: ${data.type}`);
    }

    const { callConnector } = await import("./connector-runtime");
    const connectorStats: Record<string, string> = {};
    
    const liveResults = await Promise.all(
      connectors.map(async (c) => {
        const res = await callConnector(c as any, data.query);
        connectorStats[c.name] = res.status;
        
        // Update last status in DB
        await supabaseAdmin
          .from("api_connectors")
          .update({ last_status: res.status, last_called_at: new Date().toISOString() })
          .eq("id", c.id);
          
        return res.records;
      }),
    );
    
    const liveRecords = liveResults.flat();

    const dossier = {
      query: data.query,
      type: data.type,
      records: liveRecords,
      scannedSources: connectors.length,
      connectorStats,
    };

    // Charge le crédit seulement si on a pu interroger des sources.
    const { error: creditError } = await supabase
      .from("profiles")
      .update({ credits: profile.credits - 1 })
      .eq("id", userId);
      
    if (creditError) throw new Error(creditError.message);

    await supabase.from("search_logs").insert({
      user_id: userId,
      search_type: data.type,
      query: data.query,
      result_count: dossier.records.length,
      credits_used: 1,
    });

    return { ...dossier, creditsLeft: profile.credits - 1 };
  });

export const getMyAccount = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;

    const [profileRes, rolesRes, logsRes] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", userId),
      supabase
        .from("search_logs")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(25),
    ]);

    return {
      profile: profileRes.data,
      roles: (rolesRes.data ?? []).map((r) => r.role),
      isAdmin: (rolesRes.data ?? []).some((r) => r.role === "admin"),
      logs: logsRes.data ?? [],
    };
  });

export const getSources = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("data_sources")
      .select("*")
      .order("entries_count", { ascending: false });
    return data ?? [];
  });
