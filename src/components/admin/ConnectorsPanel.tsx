import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { Loader2, Plug, Trash2, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { SEARCH_TYPES } from "@/lib/search-types";
import { deleteConnector, listConnectors, saveConnector, testConnector } from "@/lib/admin.functions";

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
  const [testResult, setTestResult] = useState<string | null>(null);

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
      setError(e instanceof Error ? e.message : "Enregistrement impossible."),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => remove({ data: { id } }),
    onSuccess: invalidate,
  });

  const testMutation = useMutation({
    mutationFn: (id: string) => test({ data: { id, query: testQuery } }),
    onSuccess: (r) => {
      setTestResult(r.status);
      invalidate();
    },
    onError: (e: unknown) =>
      setTestResult(e instanceof Error ? e.message : "Test impossible."),
  });

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  return (
    <div className="mt-4 space-y-4">
      <div className="panel p-6">
        <div className="flex items-center gap-2">
          <Plug className="size-4 text-primary-glow" />
          <h2 className="text-lg font-semibold">
            {form.id ? "Modifier le connecteur" : "Ajouter un connecteur API"}
          </h2>
        </div>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Colle l'URL de ton API en utilisant <code className="font-mono text-primary-glow">{"{query}"}</code>{" "}
          à l'emplacement de la recherche. Exemple :{" "}
          <span className="font-mono text-xs">https://api.exemple.com/search?q={"{query}"}</span>
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>Nom affiché</Label>
            <Input value={form.name} maxLength={80} onChange={(e) => set("name", e.target.value)} placeholder="LeakCheck" />
          </div>
          <div className="space-y-2">
            <Label>Catégorie de recherche</Label>
            <select
              value={form.category}
              onChange={(e) => set("category", e.target.value)}
              className="h-10 w-full rounded-lg border border-input bg-surface px-3 text-sm"
            >
              <option value="all">Toutes les catégories</option>
              {SEARCH_TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label>URL de l'API</Label>
            <Input
              value={form.url_template}
              maxLength={1000}
              onChange={(e) => set("url_template", e.target.value)}
              placeholder="https://api.exemple.com/v1/search?query={query}"
              className="font-mono text-xs"
            />
          </div>
          <div className="space-y-2">
            <Label>Clé API</Label>
            <Input
              type="password"
              value={form.api_key}
              maxLength={500}
              onChange={(e) => set("api_key", e.target.value)}
              placeholder={form.id ? "Laisser vide pour conserver" : "sk_..."}
            />
          </div>
          <div className="space-y-2">
            <Label>Emplacement de la clé</Label>
            <select
              value={form.key_location}
              onChange={(e) => set("key_location", e.target.value as FormState["key_location"])}
              className="h-10 w-full rounded-lg border border-input bg-surface px-3 text-sm"
            >
              <option value="query">Paramètre d'URL</option>
              <option value="header">En-tête HTTP</option>
              <option value="bearer">Bearer token</option>
              <option value="none">Aucune / déjà dans l'URL</option>
            </select>
          </div>
          {(form.key_location === "query" || form.key_location === "header") && (
            <div className="space-y-2">
              <Label>Nom du paramètre / en-tête</Label>
              <Input
                value={form.key_param}
                maxLength={60}
                onChange={(e) => set("key_param", e.target.value)}
                placeholder={form.key_location === "header" ? "X-API-Key" : "key"}
                className="font-mono text-xs"
              />
            </div>
          )}
          <div className="space-y-2">
            <Label>Méthode</Label>
            <select
              value={form.method}
              onChange={(e) => set("method", e.target.value as "GET" | "POST")}
              className="h-10 w-full rounded-lg border border-input bg-surface px-3 text-sm"
            >
              <option value="GET">GET</option>
              <option value="POST">POST</option>
            </select>
          </div>
          <div className="space-y-2">
            <Label>Chemin des résultats (optionnel)</Label>
            <Input
              value={form.results_path}
              maxLength={120}
              onChange={(e) => set("results_path", e.target.value)}
              placeholder="data.results"
              className="font-mono text-xs"
            />
          </div>
          {form.method === "POST" && (
            <div className="space-y-2 sm:col-span-2">
              <Label>Corps JSON (optionnel)</Label>
              <Input
                value={form.body_template}
                maxLength={2000}
                onChange={(e) => set("body_template", e.target.value)}
                placeholder='{"query":"{raw_query}"}'
                className="font-mono text-xs"
              />
            </div>
          )}
        </div>

        {error && (
          <p className="mt-4 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}

        <div className="mt-5 flex gap-2">
          <Button
            variant="hero"
            disabled={saveMutation.isPending || !form.name || !form.url_template}
            onClick={() => saveMutation.mutate(form)}
          >
            {saveMutation.isPending && <Loader2 className="animate-spin" />}
            {form.id ? "Enregistrer" : "Ajouter le connecteur"}
          </Button>
          {form.id && (
            <Button variant="surface" onClick={() => setForm(EMPTY)}>
              Annuler
            </Button>
          )}
        </div>
      </div>

      <div className="panel p-5">
        <Label>Requête de test</Label>
        <div className="mt-2 flex gap-2">
          <Input
            value={testQuery}
            maxLength={200}
            onChange={(e) => setTestQuery(e.target.value)}
            className="font-mono text-xs"
          />
        </div>
        {testResult && (
          <p className="mt-3 font-mono text-xs text-muted-foreground">Résultat : {testResult}</p>
        )}
      </div>

      <div className="panel divide-y divide-border/60">
        {q.isLoading && (
          <div className="flex items-center justify-center p-8 text-sm text-muted-foreground">
            <Loader2 className="mr-2 animate-spin size-4" /> Chargement…
          </div>
        )}
        {(q.data ?? []).map((c) => (
          <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <div className="min-w-0">
              <div className="text-sm font-medium">
                {c.name}
                <span className="ml-2 rounded-full bg-primary/15 px-2 py-0.5 font-mono text-xs text-primary-glow">
                  {c.category}
                </span>
              </div>
              <div className="truncate font-mono text-xs text-muted-foreground">
                {c.method} {c.url_template}
              </div>
              {c.last_status && (
                <div className="mt-1 font-mono text-xs text-muted-foreground">
                  Dernier appel : {c.last_status}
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
              <Button variant="surface" size="sm" onClick={() => testMutation.mutate(c.id)}>
                <Zap className="size-3.5" /> Tester
              </Button>
              <Button
                variant="surface"
                size="sm"
                onClick={() =>
                  setForm({
                    ...EMPTY,
                    ...c,
                    api_key: "",
                    body_template: c.body_template ?? "",
                    results_path: c.results_path ?? "",
                  } as FormState)
                }
              >
                Éditer
              </Button>
              <Button variant="destructive" size="sm" onClick={() => deleteMutation.mutate(c.id)}>
                <Trash2 className="size-3.5" />
              </Button>
            </div>
          </div>
        ))}
        {q.data && q.data.length === 0 && (
          <div className="p-8 text-center text-sm text-muted-foreground">
            Aucun connecteur. Ajoute ta première API ci-dessus.
          </div>
        )}
      </div>
    </div>
  );
}
