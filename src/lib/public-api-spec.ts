import { API_VERSION, DEFAULT_PAGE_LIMIT, ERROR_DESCRIPTIONS, ERROR_STATUS, MAX_PAGE_LIMIT, type ApiErrorCode } from "./public-api";

const err = { $ref: "#/components/schemas/Error" };
const errResp = (desc: string) => ({ description: desc, content: { "application/json": { schema: err } } });
const creditHeaders = {
  "X-Credits-Limit": { description: "Crédits par jour de la clé", schema: { type: "integer" } },
  "X-Credits-Remaining": { description: "Crédits restants aujourd'hui", schema: { type: "integer" } },
  "X-Credits-Reset": { description: "Remise à zéro (secondes epoch, minuit UTC)", schema: { type: "integer" } },
  "X-RateLimit-Limit": { description: "Appels autorisés par minute", schema: { type: "integer" } },
  "X-RateLimit-Remaining": { description: "Appels restants dans la minute", schema: { type: "integer" } },
  "X-Request-Id": { description: "Identifiant de la requête", schema: { type: "string" } },
};
const errorCodes = Object.keys(ERROR_STATUS) as ApiErrorCode[];

export function buildOpenApiSpec(origin: string) {
  return {
    openapi: "3.0.3",
    info: {
      title: "LookupDB API",
      version: API_VERSION,
      description:
        "Recherche dans les modules LookupDB. Chaque recherche lancée coûte 1 crédit ; les erreurs (clé, paramètre, module désactivé, sources en panne) ne coûtent rien. Doc lisible : " +
        origin + "/docs",
    },
    servers: [{ url: origin + "/api/public/v1" }],
    security: [{ bearer: [] }, { apiKey: [] }],
    components: {
      securitySchemes: {
        bearer: { type: "http", scheme: "bearer", description: "Authorization: Bearer ldb_…" },
        apiKey: { type: "apiKey", in: "header", name: "X-API-Key" },
      },
      schemas: {
        Error: {
          type: "object",
          required: ["success", "error", "code", "request_id"],
          properties: {
            success: { type: "boolean", enum: [false] },
            error: { type: "string" },
            code: { type: "string", enum: errorCodes },
            request_id: { type: "string" },
            credits_left: { type: "integer", description: "Solde quand la clé est connue" },
            hint: { type: "string" },
          },
        },
        Record: {
          type: "object",
          properties: {
            dataset: { type: "string", nullable: true, description: "Base d'origine de la fiche" },
            data: { type: "object", additionalProperties: true, description: "Champs en snake_case, sans point ; listes en tableaux" },
          },
        },
      },
    },
    paths: {
      "/search": {
        get: {
          summary: "Lancer une recherche (1 crédit)",
          parameters: [
            { name: "type", in: "query", required: true, schema: { type: "string" }, description: "Voir /types" },
            { name: "query", in: "query", required: true, schema: { type: "string", maxLength: 300 } },
            { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: MAX_PAGE_LIMIT, default: DEFAULT_PAGE_LIMIT } },
            { name: "offset", in: "query", schema: { type: "integer", minimum: 0, default: 0 } },
            { name: "format", in: "query", schema: { type: "string", enum: ["json", "flat"], default: "json" }, description: "flat = ancien format à clés pointées" },
          ],
          responses: {
            "200": {
              description: "Résultats",
              headers: creditHeaders,
              content: {
                "application/json": {
                  schema: {
                    type: "object",
                    properties: {
                      success: { type: "boolean" },
                      request_id: { type: "string" },
                      type: { type: "string" },
                      query: { type: "string" },
                      total: { type: "integer" },
                      count: { type: "integer" },
                      offset: { type: "integer" },
                      limit: { type: "integer" },
                      has_more: { type: "boolean" },
                      next_offset: { type: "integer", nullable: true },
                      credits_left: { type: "integer" },
                      sources: { type: "object", properties: { ok: { type: "integer" }, failed: { type: "integer" } } },
                      results: { type: "array", items: { $ref: "#/components/schemas/Record" } },
                    },
                  },
                },
              },
            },
            ...Object.fromEntries(
              [...new Set(errorCodes.map((c) => ERROR_STATUS[c]))].map((s) => [
                String(s),
                errResp(errorCodes.filter((c) => ERROR_STATUS[c] === s).map((c) => `${c} : ${ERROR_DESCRIPTIONS[c]}`).join(" | ")),
              ]),
            ),
          },
        },
        post: { summary: "Même chose en JSON : { type, query, limit, offset, format }", responses: { "200": { description: "Comme GET" } } },
      },
      "/me": { get: { summary: "Solde et état de la clé (gratuit)", responses: { "200": { description: "OK", headers: creditHeaders }, "401": errResp("UNAUTHORIZED") } } },
      "/usage": { get: { summary: "Appels des 7 derniers jours, par jour et par type (gratuit, clés permanentes)", responses: { "200": { description: "OK", headers: creditHeaders }, "401": errResp("UNAUTHORIZED") } } },
      "/types": { get: { summary: "Types de recherche, format attendu et disponibilité (sans clé)", security: [], responses: { "200": { description: "OK" } } } },
      "/health": { get: { summary: "État du service (sans clé)", security: [], responses: { "200": { description: "OK" } } } },
      "/openapi.json": { get: { summary: "Cette spécification (sans clé)", security: [], responses: { "200": { description: "OK" } } } },
    },
  };
}
