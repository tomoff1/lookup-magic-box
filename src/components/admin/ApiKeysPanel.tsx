import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { KeyRound, Copy, Trash2, Power } from "lucide-react";
import { toast } from "sonner";
import { listApiKeys, createApiKey, updateApiKey } from "@/lib/api-keys.functions";

export function ApiKeysPanel() {
  const qc = useQueryClient();
  const list = useServerFn(listApiKeys);
  const create = useServerFn(createApiKey);
  const update = useServerFn(updateApiKey);
  const { data = [] } = useQuery({ queryKey: ["admin-api-keys"], queryFn: () => list() });
  const [name, setName] = useState("");
  const [credits, setCredits] = useState(100);
  const [newKey, setNewKey] = useState<string | null>(null);
  const origin = typeof window !== "undefined" ? window.location.origin : "https://lookupdb.org";
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-api-keys"] });
  const copy = (t: string) => { navigator.clipboard.writeText(t); toast.success("Copié"); };

  return (
    <div className="space-y-6">
      <div className="panel p-4 space-y-3">
        <h3 className="flex items-center gap-2 font-bold"><KeyRound className="h-4 w-4" /> Créer une clé API</h3>
        <div className="flex flex-wrap gap-2">
          <input className="flex-1 min-w-40 rounded border border-border bg-background px-3 py-2 text-sm" placeholder="Nom (ex : Client Paul)" value={name} onChange={(e) => setName(e.target.value)} />
          <input type="number" min={1} className="w-32 rounded border border-border bg-background px-3 py-2 text-sm" value={credits} onChange={(e) => setCredits(Number(e.target.value))} />
          <button className="rounded bg-primary px-4 py-2 text-sm font-bold text-primary-foreground" onClick={async () => {
            try { const r = await create({ data: { name, daily_credits: credits } }); setNewKey(r.key); setName(""); refresh(); }
            catch (e) { toast.error((e as Error).message); }
          }}>Créer</button>
        </div>
        <p className="text-xs text-muted-foreground">Le nombre = recherches autorisées par jour (recharge à minuit).</p>
        {newKey && (
          <div className="rounded border border-primary p-3 text-sm">
            <div className="font-bold">⚠️ Copie la clé maintenant, elle ne sera plus jamais affichée :</div>
            <div className="mt-2 flex items-center gap-2 font-mono break-all">{newKey}
              <button onClick={() => copy(newKey)} aria-label="Copier"><Copy className="h-4 w-4" /></button></div>
          </div>
        )}
      </div>

      <div className="panel p-4 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-left text-xs text-muted-foreground"><tr><th>Nom</th><th>Clé</th><th>Crédits</th><th>Utilisations</th><th>État</th><th /></tr></thead>
          <tbody>
            {data.map((k) => (
              <tr key={k.id} className="border-t border-border">
                <td className="py-2">{k.name}</td>
                <td className="font-mono">{k.key_prefix}…</td>
                <td>{k.credits}/{k.daily_credits}</td>
                <td>{k.total_calls}</td>
                <td>{k.active ? "🟢 Active" : "🔴 Coupée"}</td>
                <td className="flex gap-2 py-2">
                  <button aria-label="Activer ou couper" onClick={async () => { await update({ data: { id: k.id, active: !k.active } }); refresh(); }}><Power className="h-4 w-4" /></button>
                  <button aria-label="Supprimer" onClick={async () => { if (confirm("Supprimer cette clé ?")) { await update({ data: { id: k.id, remove: true } }); refresh(); } }}><Trash2 className="h-4 w-4 text-destructive" /></button>
                </td>
              </tr>
            ))}
            {!data.length && <tr><td colSpan={6} className="py-4 text-center text-muted-foreground">Aucune clé pour l'instant.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="panel p-4 space-y-2 text-sm">
        <h3 className="font-bold">📘 Tuto — utiliser une clé</h3>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Crée une clé ci-dessus et donne-la à la personne.</li>
          <li>Elle envoie ses recherches à cette adresse, avec la clé dans l'en-tête <code>X-API-Key</code>.</li>
          <li>Types possibles : identite, telephone, email, pseudo, discord, ip, plaque, adresse, domain, snapchat, tiktok…</li>
          <li>Chaque recherche retire 1 crédit. Tu peux couper la clé à tout moment avec ⏻.</li>
        </ol>
        <pre className="overflow-x-auto rounded bg-background p-3 text-xs">{`curl "${origin}/api/public/v1/search?type=email&query=test@gmail.com" \\
  -H "X-API-Key: ldb_ta_cle"`}</pre>
        <p className="text-xs text-muted-foreground">Réponse : {"{"} count, credits_left, results: [...] {"}"}. Ta clé Lookup2BZ n'est jamais visible.</p>
      </div>
    </div>
  );
}
