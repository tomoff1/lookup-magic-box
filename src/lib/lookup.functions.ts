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
          "advanced",
          "intelx",
          "domain",
          "fivem",
          "snapchat",
          "tiktok",
        ]),
        query: z.string().trim().min(2, "Requête trop courte").max(200, "Requête trop longue"),
      })
      .parse(input),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    // Contrôle de cohérence entre le module choisi et la valeur saisie :
    // aucune API n'est appelée et aucun crédit débité si le format est faux.
    const { validateQuery } = await import("./query-validation");
    const check = validateQuery(data.type, data.query);
    if (!check.ok) throw new Error(`${check.message} Aucun crédit n’a été utilisé.`);
    data = { ...data, query: check.value };

    // Recharge quotidienne automatique (24 h) avant tout contrôle de crédits.
    {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.rpc("refresh_daily_credits", { _user_id: userId });
    }

    const { data: profileRow, error: profileError } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();

    if (profileError) {
      console.error("Profile lookup failed", profileError);
      throw new Error("Impossible de vérifier votre compte.");
    }
    if (!profileRow) throw new Error("Profil introuvable.");
    const profile = profileRow as typeof profileRow & { daily_limit?: number; plan?: string };
    if (profile.banned) throw new Error("Votre compte est suspendu.");
    if (profile.credits < 1) throw new Error("Crédits épuisés. Rechargez votre compte.");

    // Quota journalier par utilisateur (protège le quota global des API).
    const dailyLimit = profile.daily_limit ?? 25;
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);
    const { count: usedToday } = await supabase
      .from("search_logs")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("created_at", startOfDay.toISOString());

    if ((usedToday ?? 0) >= dailyLimit) {
      throw new Error(
        `Quota journalier atteint (${dailyLimit} recherches / jour sur la formule ${profile.plan ?? "Découverte"}). Passez à une formule supérieure pour continuer aujourd’hui.`,
      );
    }


    // Connecteurs API réels configurés par l'admin.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    
    const queryBuilder = supabaseAdmin.from("api_connectors").select("*").eq("active", true);
    const { data: connectors, error: connectorsError } =
      data.type === "all"
        ? await queryBuilder.eq("category", "all")
        : await queryBuilder.eq("category", data.type);

    if (connectorsError) throw new Error("Erreur lors de la récupération des connecteurs.");
    if (!connectors || connectors.length === 0) {
      throw new Error("Aucune API active pour ce type de recherche. Aucun crédit n’a été utilisé.");
    }

const typeMapping: Record<string, string> = { identite: "name", telephone: "phone", email: "mail", pseudo: "username", discord: "discord", ip: "ip", ulp: "ulp", plaque: "plate", adresse: "address", advanced: "advanced", intelx: "intelx", domain: "domain", fivem: "fivem", snapchat: "snapchat", tiktok: "tiktok" };
    const { callConnector } = await import("./connector-runtime");
    const liveResults = await Promise.all(
      connectors.map(async (c) => {
        const res = await callConnector(c as never, data.query, typeMapping[data.type] || data.type);
        
        // Update last status in DB
        await supabaseAdmin
          .from("api_connectors")
          .update({
            last_status: res.status,
            last_called_at: new Date().toISOString(),
            ...(res.status === "Module non inclus dans l’accès de cette clé API" ||
            res.status === "Redirection inattendue du fournisseur"
              ? { active: false }
              : {}),
          })
          .eq("id", c.id);
          
        return { name: c.name, records: res.records, ok: res.ok, status: res.status, latencyMs: res.latencyMs };
      }),
    );
    const operationalSources = liveResults.filter((result) => result.ok);
    if (operationalSources.length === 0) {
      const details = liveResults.map((result) => `${result.name}: ${result.status}`).join(" · ");
      throw new Error(`Les API sont indisponibles. Aucun crédit n’a été utilisé. ${details}`);
    }
    const seen = new Set<string>();
    const liveRecords = operationalSources.flatMap((result) => result.records).filter((record) => {
      const fingerprint = JSON.stringify([record.source, record.fields]);
      if (seen.has(fingerprint)) return false;
      seen.add(fingerprint);
      return true;
    });

    const dossier = {
      query: data.query,
      type: data.type,
      records: liveRecords,
      scannedSources: operationalSources.length,
      totalSources: connectors.length,
      sourceStatuses: liveResults.map(({ name, ok, status, latencyMs }) => ({ name, ok, status, latencyMs })),
    };

    // Débit et journalisation atomiques côté serveur : aucune falsification ou
    // recherche concurrente ne peut contourner les crédits et le quota.
    const { data: consumptionRows, error: creditError } = await supabaseAdmin.rpc(
      "consume_lookup_credit",
      {
        _user_id: userId,
        _search_type: data.type,
        _query: data.query,
        _result_count: dossier.records.length,
      },
    );
    if (creditError) {
      console.error("Atomic credit consumption failed", creditError);
      const knownMessage = creditError.message.includes("Quota journalier")
        ? "Quota journalier atteint."
        : creditError.message.includes("Crédits épuisés")
          ? "Crédits épuisés. Rechargez votre compte."
          : creditError.message.includes("suspendu")
            ? "Votre compte est suspendu."
            : "Impossible de valider la consommation du crédit.";
      throw new Error(knownMessage);
    }
    const consumption = consumptionRows?.[0];
    if (!consumption) throw new Error("Impossible de valider la consommation du crédit.");

    return {
      ...dossier,
      creditsLeft: consumption.credits_left,
      dailyLimit: consumption.daily_limit,
      dailyLeft: consumption.daily_left,
    };
  });

export const getMyAccount = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;

    // Recharge quotidienne automatique avant lecture du solde.
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.rpc("refresh_daily_credits", { _user_id: userId });
    } catch (e) {
      console.error("refresh_daily_credits failed", e);
    }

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

export const getAvailableTypes = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("api_connectors")
      .select("category,last_status")
      .eq("active", true)
      .neq("last_status", "Module non inclus dans l’accès de cette clé API")
      .neq("last_status", "Redirection inattendue du fournisseur");
    return Array.from(new Set((data ?? []).map((row) => row.category as string)));
  });
