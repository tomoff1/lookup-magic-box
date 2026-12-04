import { createServerFn } from "@tanstack/react-start";
import { listPublicTypes, type PublicTypeInfo } from "./public-api";

export const getPublicApiTypes = createServerFn({ method: "GET" }).handler(async (): Promise<PublicTypeInfo[]> => {
  try {
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data } = await db.from("api_connectors").select("category").eq("active", true);
    return listPublicTypes((data ?? []).map((r) => String(r.category)));
  } catch {
    return listPublicTypes([]);
  }
});
