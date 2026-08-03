import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Loader2, Plug, Trash2, Zap, AlertCircle, CheckCircle2, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { SEARCH_TYPES } from "@/lib/search-types";
import { deleteConnector, listConnectors, saveConnector, testConnector } from "@/lib/admin.functions";
import { formatDistanceToNow } from "date-fns";
import { fr } from "date-fns/locale";

type FormState = {
  id?: string;
  name: string;
  category: string;
  method: "GET" | "POST";
  url_template: string;
  api_key: string;
  key_location: "query" | "header" | "bearer" | "none";
  key_param: string;
  body_template: string;
  results_path: string;
  active: boolean;
};

const EMPTY: FormState = {
  name: "",
  category: "all",
  method: "GET",
  url_template: "",
  api_key: "",
  key_location: "query",
  key_param: "key",
  body_template: "",
  results_path: "",
  active: true,
};

export function ConnectorsPanel() {
  const queryClient = useQueryClient();
  const list = useServerFn(listConnectors);
  const save = useServerFn(saveConnector);
  const remove = useServerFn(deleteConnector);
  const test = useServerFn(testConnector);

  const [form, setForm] = useState<FormState>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [testQuery, setTestQuery] = useState("test@exemple.com");
  const [testResult, setTestResult] = useState<{status: string, success: boolean} | null>(null);

  const q = useQuery({ queryKey: ["connectors"], queryFn: () => list({}), retry: false });
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["connectors"] });

  const saveMutation = useMutation({
    mutationFn: (v: FormState) =>
      save({
        data: {
          ...v,
          api_key: v.api_key || null,
          body_template: v.body_template || null,
          results_path: v.results_path || null,
        },
      }),
    onSuccess: () => {
      setForm(EMPTY);
      setError(null);
      invalidate();
    },
    onError: (e: unknown) =>
      setError(e instanceof Error ? e.message : "Erreur lors de l'enregistrement."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => remove({ data: { id } }),
    onSuccess: invalidate,
  });

  const testMutation = useMutation({
    mutationFn: (id: string) => test({ data: { id, query: testQuery } }),
    onSuccess: (r) => {
      setTestResult({ status: r.status, success: r.status.startsWith("OK") });
      invalidate();
    },
    onError: (e: unknown) =>
      setTestResult({ status: e instanceof Error ? e.message : "Échec du test.", success: false }),
  });

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  return (
    <div className="mt-4 space-y-6">
      <div className="panel border-border/40 bg-surface/30 p-6 backdrop-blur-sm">
        <div className="flex items-center gap-3">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary-glow">
            <Plug className="size-4" />
          </div>
          <h2 className="text-lg font-bold tracking-tight">
            {form.id ? "Configuration de la Passerelle" : "Nouvelle Passerelle API"}
          </h2>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Configurez l'accès aux bases externes. Utilisez <code className="rounded bg-surface-lighter px-1 font-mono text-primary-glow">{"{query}"}</code> pour la recherche.
        </p>

        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          <div className="space-y-2">
            <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Nom du Connecteur</Label>
            <Input value={form.name} maxLength={80} onChange={(e) => set("name", e.target.value)} placeholder="ex: LeakCheck, Hunter.io" className="bg-surface/50" />
          </div>
          <div className="space-y-2">
            <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Secteur de Recherche</Label>
            <select
              value={form.category}
              onChange={(e) => set("category", e.target.value)}
              className="h-10 w-full rounded-lg border border-input bg-surface/50 px-3 text-sm focus:ring-1 focus:ring-primary/40 outline-none"
            >
              <option value="all">Global (Multi-bases)</option>
              {SEARCH_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Point de Terminaison (URL)</Label>
            <Input
              value={form.url_template}
              maxLength={1000}
              onChange={(e) => set("url_template", e.target.value)}
              placeholder="https://api.example.com/v1/search?q={query}"
              className="bg-surface/50 font-mono text-xs"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Clé d'Authentification</Label>
            <Input
              type="password"
              value={form.api_key}
              maxLength={500}
              onChange={(e) => set("api_key", e.target.value)}
              placeholder={form.id ? "•••••••••••• (Inchangé si vide)" : "sk_live_..."}
              className="bg-surface/50"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Méthode d'Auth</Label>
            <select
              value={form.key_location}
              onChange={(e) => set("key_location", e.target.value as FormState["key_location"])}
              className="h-10 w-full rounded-lg border border-input bg-surface/50 px-3 text-sm focus:ring-1 focus:ring-primary/40 outline-none"
            >
              <option value="query">URL Parameter (query)</option>
              <option value="header">HTTP Header</option>
              <option value="bearer">Bearer Token (Header)</option>
              <option value="none">Aucune / Inline URL</option>
            </select>
          </div>
          {form.key_location !== "bearer" && form.key_location !== "none" && (
            <div className="space-y-2">
              <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Nom du Paramètre / Header</Label>
              <Input
                value={form.key_param}
                maxLength={60}
                onChange={(e) => set("key_param", e.target.value)}
                placeholder={form.key_location === "header" ? "X-API-Key" : "key"}
                className="bg-surface/50 font-mono text-xs"
              />
            </div>
          )}
          <div className="space-y-2">
            <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Verbe HTTP</Label>
            <select
              value={form.method}
              onChange={(e) => set("method", e.target.value as "GET" | "POST")}
              className="h-10 w-full rounded-lg border border-input bg-surface/50 px-3 text-sm focus:ring-1 focus:ring-primary/40 outline-none"
            >
              <option value="GET">GET</option>
              <option value="POST">POST</option>
            </select>
          </div>
          <div className="space-y-2">
            <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Mapping des Résultats (JSON Path)</Label>
            <Input
              value={form.results_path}
              maxLength={120}
              onChange={(e) => set("results_path", e.target.value)}
              placeholder="data.results"
              className="bg-surface/50 font-mono text-xs"
            />
          </div>
          {form.method === "POST" && (
            <div className="space-y-2 sm:col-span-2">
              <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Payload JSON</Label>
              <Input
                value={form.body_template}
                maxLength={2000}
                onChange={(e) => set("body_template", e.target.value)}
                placeholder='{"search": "{query}"}'
                className="bg-surface/50 font-mono text-xs"
              />
            </div>
          )}
        </div>

        {error && (
          <div className="mt-6 flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            <AlertCircle className="size-4 shrink-0" />
            {error}
          </div>
        )}

        <div className="mt-8 flex items-center gap-3">
          <Button
            variant="hero"
            className="px-8 shadow-lg shadow-primary/20"
            disabled={saveMutation.isPending || !form.name || !form.url_template}
            onClick={() => saveMutation.mutate(form)}
          >
            {saveMutation.isPending ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Plug className="mr-2 size-4" />}
            {form.id ? "Enregistrer les modifications" : "Activer la Passerelle"}
          </Button>
          {form.id && (
            <Button variant="surface" onClick={() => setForm(EMPTY)}>
              Annuler
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-4">
          <div className="panel divide-y divide-border/40 overflow-hidden border-border/40">
            {q.isLoading && (
              <div className="flex items-center justify-center p-12 text-sm text-muted-foreground">
                <Loader2 className="mr-2 size-5 animate-spin text-primary-glow" /> Synchronisation des passerelles…
              </div>
            )}
            {(q.data ?? []).map((c) => (
              <div key={c.id} className="group relative flex flex-col gap-4 px-6 py-5 transition-colors hover:bg-surface/30 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex items-center gap-3">
                    <div className={`size-2 rounded-full ${c.active ? (c.last_status?.startsWith('OK') ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]' : 'bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.6)]') : 'bg-muted-foreground/30'}`} />
                    <span className="text-sm font-bold tracking-tight">{c.name}</span>
                    <span className="rounded-full bg-surface-lighter px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-widest text-muted-foreground opacity-60">
                      {c.category}
                    </span>
                  </div>
                  <div className="mt-1 truncate font-mono text-[10px] text-muted-foreground/60">
                    {c.method} • {c.url_template}
                  </div>
                  {c.last_status && (
                    <div className="mt-2 flex items-center gap-4 text-[10px] font-medium">
                      <div className="flex items-center gap-1.5 text-muted-foreground">
                        <Clock className="size-3" />
                        {c.last_called_at ? formatDistanceToNow(new Date(c.last_called_at), { addSuffix: true, locale: fr }) : 'Jamais appelé'}
                      </div>
                      <div className={`flex items-center gap-1 ${c.last_status.startsWith('OK') ? 'text-green-500/80' : 'text-destructive/80'}`}>
                        {c.last_status.startsWith('OK') ? <CheckCircle2 className="size-3" /> : <AlertCircle className="size-3" />}
                        {c.last_status}
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    checked={!!c.active}
                    onCheckedChange={(v) =>
                      saveMutation.mutate({
                        ...EMPTY,
                        ...c,
                        api_key: "",
                        body_template: c.body_template ?? "",
                        results_path: c.results_path ?? "",
                        active: v,
                      } as FormState)
                    }
                  />
                  <div className="h-4 w-px bg-border/40 mx-1" />
                  <Button variant="surface" size="sm" className="h-8 w-8 p-0" title="Éditer" onClick={() =>
                      setForm({
                        ...EMPTY,
                        ...c,
                        api_key: "",
                        body_template: c.body_template ?? "",
                        results_path: c.results_path ?? "",
                      } as FormState)
                    }>
                    <Zap className="size-3.5" />
                  </Button>
                  <Button variant="surface" size="sm" className="h-8 w-8 p-0 text-destructive hover:text-destructive" title="Supprimer" onClick={() => deleteMutation.mutate(c.id)}>
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            ))}
            {q.data && q.data.length === 0 && (
              <div className="p-12 text-center text-sm text-muted-foreground">
                Aucune passerelle configurée. Ajoutez votre premier point de sortie.
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="panel border-border/40 bg-surface/20 p-5">
            <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Test Rapide</h3>
            <div className="mt-4 space-y-3">
              <div className="space-y-1.5">
                <Label className="text-[9px] font-bold uppercase opacity-60">Entrée de Test</Label>
                <Input
                  value={testQuery}
                  onChange={(e) => setTestQuery(e.target.value)}
                  className="h-9 border-border/40 bg-surface/50 font-mono text-xs"
                />
              </div>
              
              <div className="grid grid-cols-2 gap-2">
                {(q.data ?? []).slice(0, 4).map(c => (
                  <Button 
                    key={c.id}
                    variant="surface" 
                    size="sm" 
                    className="h-8 justify-start px-2 text-[10px] font-bold"
                    disabled={testMutation.isPending}
                    onClick={() => testMutation.mutate(c.id)}
                  >
                    {testMutation.isPending && testMutation.variables === c.id ? <Loader2 className="mr-1.5 size-3 animate-spin" /> : <Zap className="mr-1.5 size-3" />}
                    {c.name}
                  </Button>
                ))}
              </div>

              {testResult && (
                <div className={`mt-4 rounded-lg border px-3 py-2.5 font-mono text-[10px] ${testResult.success ? 'border-green-500/20 bg-green-500/5 text-green-500' : 'border-destructive/20 bg-destructive/5 text-destructive'}`}>
                  <div className="flex items-center gap-2 font-bold uppercase tracking-wider mb-1">
                    {testResult.success ? <CheckCircle2 className="size-3" /> : <AlertCircle className="size-3" />}
                    {testResult.success ? 'Succès' : 'Erreur'}
                  </div>
                  {testResult.status}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
