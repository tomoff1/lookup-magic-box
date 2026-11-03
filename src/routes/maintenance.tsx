import { createFileRoute } from "@tanstack/react-router";
import { MaintenancePage } from "@/components/site/MaintenancePage";
import { useMaintenance } from "@/hooks/useMaintenance";

const description =
  "LookupDB est momentanément en cours de mise à jour. Suivez les annonces sur le serveur Discord officiel.";

export const Route = createFileRoute("/maintenance")({
  head: () => ({
    meta: [
      { title: "LookupDB — Site en cours de mise à jour" },
      { name: "description", content: description },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "LookupDB — Site en cours de mise à jour" },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MaintenanceRoute,
});

function MaintenanceRoute() {
  const { message, startedAt } = useMaintenance();
  return <MaintenancePage message={message} startedAt={startedAt} />;
}
