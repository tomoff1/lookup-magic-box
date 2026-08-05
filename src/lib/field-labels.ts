const LABELS: Record<string, string> = {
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
  username: "Identifiant",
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
