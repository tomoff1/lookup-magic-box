import { useState } from "react";
import { BookOpen, Copy, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

const EXAMPLES = {
  curl: (origin: string) =>
    `curl -X GET "${origin}/api/public/v1/search?type=email&query=exemple@domaine.fr" \\
  -H "X-API-Key: ldb_votre_cle_api"`,
  js: (origin: string) =>
    `const res = await fetch("${origin}/api/public/v1/search", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "X-API-Key": "ldb_votre_cle_api",
  },
  body: JSON.stringify({ type: "email", query: "exemple@domaine.fr" }),
});
const data = await res.json();`,
  python: (origin: string) =>
    `import requests

res = requests.post(
    "${origin}/api/public/v1/search",
    headers={"X-API-Key": "ldb_votre_cle_api"},
    json={"type": "email", "query": "exemple@domaine.fr"},
    timeout=30,
)
print(res.json())`,
} as const;

const SUPPORTED_TYPES = [
  "identite", "telephone", "email", "pseudo", "discord", "ip",
  "ulp", "plaque", "adresse", "advanced", "intelx", "domain",
  "fivem", "snapchat", "tiktok",
];

const STATUS_CODES = [
  { code: "200", label: "Succès — résultats renvoyés, 1 crédit débité." },
  { code: "400", label: "Paramètre manquant, type inconnu ou format invalide." },
  { code: "401", label: "Clé API absente, mal formée ou inconnue." },
  { code: "403", label: "Clé expirée ou coupée, type non autorisé pour cette clé, adresse IP non autorisée." },
  { code: "429", label: "Crédits du jour épuisés ou limite d'appels par minute atteinte." },
  { code: "502", label: "Toutes les sources ont échoué — crédit rendu." },
  { code: "503", label: "Aucun module actif pour ce type — aucun crédit débité." },
];

export function ApiDocsCard({ origin }: { origin: string }) {
  const [lang, setLang] = useState<keyof typeof EXAMPLES>("curl");
  const snippet = EXAMPLES[lang](origin);

  const copy = (text: string) => {
    void navigator.clipboard.writeText(text);
    toast.success("Code copié");
  };

  return (
    <div className="panel space-y-4 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <BookOpen className="size-4 text-primary" />
          <h3 className="text-sm font-semibold">Documentation d'intégration API v1</h3>
        </div>
        <div className="flex items-center gap-1">
          {(["curl", "js", "python"] as const).map((tab) => (
            <Button
              key={tab}
              type="button"
              size="sm"
              variant={lang === tab ? "hero" : "surface"}
              onClick={() => setLang(tab)}
            >
              {tab === "curl" ? "cURL" : tab === "js" ? "JavaScript" : "Python"}
            </Button>
          ))}
        </div>
      </div>

      <div className="relative rounded-md border border-border bg-background">
        <div className="flex items-center justify-between border-b border-border px-3 py-1.5 text-[11px] font-mono text-muted-foreground">
          <span>GET / POST {origin}/api/public/v1/search</span>
          <button
            type="button"
            onClick={() => copy(snippet)}
            className="inline-flex items-center gap-1 text-foreground hover:text-primary"
          >
            <Copy className="size-3.5" /> Copier
          </button>
        </div>
        <pre className="overflow-x-auto p-3 font-mono text-xs text-foreground">{snippet}</pre>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Types acceptés
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SUPPORTED_TYPES.map((t) => (
              <code key={t} className="rounded border border-border bg-background px-2 py-0.5 font-mono text-[11px]">
                {t}
              </code>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            Réponse JSON : <code className="font-mono">{"{ type, query, count, credits_left, results }"}</code>
          </p>
        </div>

        <div className="space-y-1.5">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Codes de réponse
          </div>
          <ul className="space-y-1 text-xs">
            {STATUS_CODES.map((s) => (
              <li key={s.code} className="flex items-baseline gap-2">
                <code className="rounded bg-background px-1.5 py-0.5 font-mono text-[11px] font-semibold">
                  {s.code}
                </code>
                <span className="text-muted-foreground">{s.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-md border border-border bg-background px-3 py-2 text-xs text-muted-foreground">
        <ShieldCheck className="size-4 shrink-0 text-primary" />
        <span>
          Seule l'empreinte sécurisée de la clé est enregistrée. Votre clé fournisseur reste invisible côté client.
        </span>
      </div>
    </div>
  );
}