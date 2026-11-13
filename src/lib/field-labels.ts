const LABELS: Record<string, string> = {
  content: "Message",
  author: "Auteur",
  serverName: "Serveur",
  servername: "Serveur",
  serverId: "ID serveur",
  serverid: "ID serveur",
  channelName: "Salon",
  channelId: "ID salon",
  username: "Pseudo",
  display_name: "Nom affiché",
  displayName: "Nom affiché",
  avatar: "Avatar",
  messages: "Message",
  date: "Date",
  timestamp: "Date",
  id: "ID",
  nom: "Nom",
  prenom: "Prénom",
  prenoms: "Prénoms",
  date_naissance: "Date de naissance",
  lieu_naissance: "Lieu de naissance",
  genre: "Genre",
  sexe: "Sexe",
  organisme: "Organisme",
  situation: "Situation",
  email: "Email",
  courriel: "Email",
  telephone: "Téléphone",
  tel: "Téléphone",
  mobile: "Mobile",
  matricule: "Matricule",
  qualite: "Qualité",
  code_organisme: "Code organisme",
  nom_adresse_postale: "Destinataire",
  voie: "Adresse",
  adresse: "Adresse",
  cplt_adresse: "Complément d'adresse",
  code_postal: "Code postal",
  code_insee: "Code INSEE",
  commune: "Ville",
  cplt_commune: "Complément commune",
  pays: "Pays",
  ip: "Adresse IP",
  ip_address: "Adresse IP",
  ville: "Ville",
  region: "Région",
  fai: "Fournisseur d'accès",
  isp: "Fournisseur d'accès",
  password: "Mot de passe",
  pseudo: "Pseudo",
  discord_id: "ID Discord",
  plaque: "Plaque",
  immatriculation: "Immatriculation",
  marque: "Marque",
  modele: "Modèle",
  created_at: "Créé le",
  updated_at: "Mis à jour le",
  source: "Source",
  database: "Base",
};

const GROUPS: Record<string, string> = {
  allocataire: "Allocataire",
  adresse: "Adresse",
  conjoint: "Conjoint",
  enfant: "Enfant",
  vehicule: "Véhicule",
  proprietaire: "Propriétaire",
};

function humanize(part: string) {
  return part
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^./, (c) => c.toUpperCase());
}

/** Turns raw API keys like `adresse.voie` into readable labels like `Adresse — Rue`. */
export function formatFieldLabel(key: string): string {
  const parts = key.split(".");
  const leaf = parts[parts.length - 1];
  const leafLabel = LABELS[leaf] ?? humanize(leaf);
  if (parts.length === 1) return leafLabel;
  const groupKey = parts[0];
  const group = GROUPS[groupKey] ?? humanize(groupKey);
  if (group.toLowerCase() === leafLabel.toLowerCase()) return group;
  return `${group} — ${leafLabel}`;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?([+-]\d{2}:\d{2}|Z)?$/;

export function formatFieldValue(value: string): string {
  const v = (value ?? "").toString().trim();
  if (!v) return "";
  if (ISO_DATE.test(v)) {
    const d = new Date(v);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleDateString("fr-FR", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
    }
  }
  if (v === "true") return "Oui";
  if (v === "false") return "Non";
  return v;
}

/** Drops empty values and returns readable label/value pairs. */
export function formatFields(fields: Record<string, string>) {
  return Object.entries(fields)
    .map(([k, v]) => ({ key: k, label: formatFieldLabel(k), value: formatFieldValue(v) }))
    .filter((f) => f.value !== "");
}

const WRAPPERS = new Set(["remote", "data", "result", "results", "response", "payload", "items", "records", "hits"]);
const NOISE_KEYS = new Set(["query", "base", "disk_id", "diskid", "success", "status", "ok", "took", "error"]);

export interface FieldGroup {
  title: string;
  items: { key: string; label: string; value: string }[];
}

/**
 * Regroupe les champs d'une fiche par élément de liste (message 1, message 2…),
 * retire les enveloppes techniques (remote, data…) et les champs parasites.
 */
export function groupFields(fields: Record<string, string>): FieldGroup[] {
  const groups = new Map<string, FieldGroup>();
  const seenValues = new Set<string>();
  for (const [rawKey, rawValue] of Object.entries(fields)) {
    const value = formatFieldValue(rawValue);
    if (!value) continue;
    const parts = rawKey.split(".").filter((p, i) => !(i === 0 && WRAPPERS.has(p.toLowerCase())));
    const leaf = (parts[parts.length - 1] ?? rawKey).toLowerCase();
    if (NOISE_KEYS.has(leaf)) continue;
    let idx = -1;
    for (let i = parts.length - 2; i >= 0; i--) if (/^\d+$/.test(parts[i])) { idx = i; break; }
    let title = "";
    let rest = parts;
    if (idx >= 0) {
      const listName = parts.slice(0, idx).filter((p) => !WRAPPERS.has(p.toLowerCase())).pop();
      title = `${listName ? formatFieldLabel(listName) : "Élément"} #${parts[idx]}`;
      rest = parts.slice(idx + 1);
    }
    const label = formatFieldLabel(rest.join(".") || leaf);
    if (!title) {
      const dedupe = `${label}|${value}`;
      if (seenValues.has(dedupe)) continue;
      seenValues.add(dedupe);
    }
    const groupKey = title || "_";
    if (!groups.has(groupKey)) groups.set(groupKey, { title, items: [] });
    groups.get(groupKey)!.items.push({ key: rawKey, label, value });
  }
  const list = [...groups.values()];
  return [...list.filter((g) => !g.title), ...list.filter((g) => g.title)];
}
