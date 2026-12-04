import { getSiteOrigin } from "@/lib/site-origin.functions";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Download, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteHeader, SiteFooter } from "@/components/site/SiteHeader";
import brandLogo from "@/assets/lookupdb-logo.png.asset.json";
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
export const Route = createFileRoute("/application")({ loader: () => getSiteOrigin(), head: ({ loaderData }) => ({
    meta: [
      { property: "og:url", content: (loaderData ?? "https://lookupdb.org") + "/application" },{ title: "LookupDB sur mon téléphone" }, { name: "description", content: "Ajoutez LookupDB à l’écran d’accueil de votre téléphone avec son icône officielle. Connexion internet requise." }, { property: "og:title", content: "LookupDB — Mon écran d’accueil" }, { property: "og:description", content: "Retrouvez LookupDB directement depuis l’écran d’accueil de votre téléphone." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }],
    links: [{ rel: "canonical", href: (loaderData ?? "https://lookupdb.org") + "/application" }],
  }), component: ApplicationPage });
function ApplicationPage() {
  const [prompt, setPrompt] = useState<InstallEvent | null>(null), [installed, setInstalled] = useState(false);
  useEffect(() => { setInstalled(window.matchMedia("(display-mode: standalone)").matches); const handler = (event: Event) => { event.preventDefault(); setPrompt(event as InstallEvent); }; const done = () => { setInstalled(true); setPrompt(null); }; window.addEventListener("beforeinstallprompt", handler); window.addEventListener("appinstalled", done); return () => { window.removeEventListener("beforeinstallprompt", handler); window.removeEventListener("appinstalled", done); }; }, []);
  return <div className="min-h-screen"><SiteHeader /><main className="mx-auto max-w-3xl px-5 py-12"><img src={brandLogo.url} width={80} height={80} alt="LookupDB" className="mb-6 rounded-lg" /><h1 className="text-3xl font-bold">LookupDB sur mon téléphone</h1><p className="mt-4 text-sm text-muted-foreground">Ton accès personnel depuis l’écran d’accueil. Une connexion internet reste nécessaire.</p><div className="my-8 border-y border-border py-6">{installed ? <p className="text-success">LookupDB est déjà ajouté à ton écran d’accueil.</p> : prompt ? <Button variant="hero" onClick={async () => { await prompt.prompt(); const result = await prompt.userChoice; if (result.outcome === "accepted") setInstalled(true); setPrompt(null); }}><Download className="size-4" />Installer LookupDB</Button> : <><h2 className="mb-4 flex items-center gap-2 font-semibold"><Smartphone className="size-5" />Ajouter l’icône</h2><p className="text-sm leading-relaxed"><strong>iPhone / iPad :</strong> ouvre le site dans Safari, puis Partager → Sur l’écran d’accueil.</p><p className="mt-4 text-sm leading-relaxed"><strong>Android :</strong> ouvre le site dans Chrome, puis le menu ⋮ → Ajouter à l’écran d’accueil.</p><p className="mt-4 text-xs text-muted-foreground">Le bouton d’installation dépend de ton navigateur. Utilise lookupdb.org directement.</p></>}</div></main><SiteFooter /></div>;
}