import type { SearchTypeId } from "./search-types";

export interface DossierRecord {
  source: string;
  category: string;
  fields: Record<string, string>;
  confidence: number;
}

export interface Dossier {
  query: string;
  type: SearchTypeId;
  records: DossierRecord[];
  scannedSources: number;
}

interface SourceLite {
  name: string;
  category: string;
  entries_count: number;
}

// Deterministic pseudo-random so the demo dossier is stable per query.
function hash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}
function pick<T>(seed: number, arr: readonly T[]): T {
  return arr[seed % arr.length];
}

const FIRST = ["Antoine", "Sarah", "Nicolas", "Camille", "Julien", "Emma", "Lucas", "Manon", "Karim", "Yasmine"];
const LAST = ["Martin", "Bernard", "Dubois", "Petit", "Moreau", "Laurent", "Simon", "Michel", "Garcia", "Roux"];
const CITY = ["Paris", "Lyon", "Marseille", "Toulouse", "Nantes", "Bordeaux", "Lille", "Nice", "Rennes", "Strasbourg"];
const ISP = ["Orange", "Free", "SFR", "Bouygues", "OVH", "Scaleway"];

export function buildDossier(type: SearchTypeId, query: string, sources: SourceLite[]): Dossier {
  const seed = hash(`${type}:${query.toLowerCase()}`);
  const matching = sources.filter((s) => s.category === type);
  const pool = matching.length ? matching : sources;
  const count = 2 + (seed % 4);
  const records: DossierRecord[] = [];

  const first = pick(seed, FIRST);
  const last = pick(seed >> 3, LAST);
  const city = pick(seed >> 5, CITY);
  const isp = pick(seed >> 7, ISP);
  const year = 1965 + (seed % 40);
  const month = String(1 + (seed % 12)).padStart(2, "0");
  const day = String(1 + (seed % 27)).padStart(2, "0");
  const dob = `${day}/${month}/${year}`;

  for (let i = 0; i < count && i < pool.length; i++) {
    const src = pool[(seed + i) % pool.length];
    const confidence = 60 + ((seed >> (i + 1)) % 39);
    const fields: Record<string, string> = {};

    switch (type) {
      case "identite":
      case "adresse":
        fields["Nom"] = `${first} ${last}`;
        fields["Date de naissance"] = dob;
        fields["Ville"] = city;
        fields["Adresse"] = `${1 + (seed % 200)} rue ${pick(seed >> 4, LAST)}, ${city}`;
        break;
      case "telephone":
        fields["Numéro"] = query;
        fields["Titulaire"] = `${first} ${last}`;
        fields["Opérateur"] = pick(seed, ["Orange", "Free Mobile", "SFR", "Bouygues"]);
        fields["Ville de rattachement"] = city;
        break;
      case "email":
      case "ulp":
        fields["Email"] = query.includes("@") ? query : `${query}@${pick(seed, ["gmail.com", "outlook.fr", "proton.me"])}`;
        fields["Mot de passe (hash)"] = `$2b$10$${(seed.toString(36) + query).slice(0, 22)}`;
        fields["Fuite"] = pick(seed >> 2, ["Collection#1", "AntiPublic", "BreachForums 2024", "RaidForums"]);
        fields["Date"] = `${2019 + (seed % 6)}-${month}-${day}`;
        break;
      case "pseudo":
        fields["Handle"] = query.startsWith("@") ? query : `@${query}`;
        fields["Nom affiché"] = `${first} ${last}`;
        fields["Plateforme"] = src.name;
        fields["Followers"] = String(50 + (seed % 12000));
        break;
      case "discord":
        fields["User ID"] = /^\d{15,}$/.test(query) ? query : String(300000000000000000n + BigInt(seed));
        fields["Tag"] = `${first.toLowerCase()}${seed % 9999}`;
        fields["Serveurs communs"] = String(1 + (seed % 40));
        fields["Créé le"] = `${2015 + (seed % 10)}-${month}-${day}`;
        break;
      case "ip":
        fields["Adresse"] = query;
        fields["FAI"] = isp;
        fields["Pays"] = "France";
        fields["Ville"] = city;
        fields["ASN"] = `AS${1000 + (seed % 60000)}`;
        break;
      case "plaque":
        fields["Immatriculation"] = query.toUpperCase();
        fields["Marque / Modèle"] = pick(seed, ["Renault Clio", "Peugeot 208", "Citroën C3", "Volkswagen Golf", "BMW Série 1"]);
        fields["Année"] = String(2010 + (seed % 15));
        fields["Département"] = String(1 + (seed % 95)).padStart(2, "0");
        break;
    }

    records.push({ source: src.name, category: src.category, fields, confidence });
  }

  return { query, type, records, scannedSources: sources.length };
}
