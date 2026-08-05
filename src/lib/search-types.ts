import {
  AtSign,
  Car,
  Fingerprint,
  Gamepad2,
  Ghost,
  Globe,
  Globe2,
  IdCard,
  KeyRound,
  MessageSquare,
  Music2,
  Phone,
  ScanSearch,
  SlidersHorizontal,
  User,
  type LucideIcon,
} from "lucide-react";

export type SearchTypeId =
  | "all"
  | "identite"
  | "telephone"
  | "email"
  | "pseudo"
  | "discord"
  | "ip"
  | "ulp"
  | "plaque"
  | "adresse"
  | "advanced"
  | "intelx"
  | "domain"
  | "fivem"
  | "snapchat"
  | "tiktok";

export interface SearchTypeDef {
  id: SearchTypeId;
  label: string;
  placeholder: string;
  hint: string;
  icon: LucideIcon;
}

export const SEARCH_TYPES: SearchTypeDef[] = [
  { id: "all", label: "Recherche ALL", placeholder: "nom, email, IP, pseudo…", hint: "Toutes les bases en même temps", icon: Globe2 },
  { id: "identite", label: "Identité", placeholder: "Jean Dupont", hint: "Nom + prénom", icon: User },
  { id: "telephone", label: "Téléphone", placeholder: "0612345678", hint: "Sans +33 ni espace", icon: Phone },
  { id: "email", label: "Email", placeholder: "cible@exemple.com", hint: "Adresse email", icon: AtSign },
  { id: "pseudo", label: "Pseudo", placeholder: "@target_handle", hint: "Twitter, IG, Telegram…", icon: Fingerprint },
  { id: "discord", label: "Discord ID", placeholder: "372116843129933824", hint: "Snowflake ou tag#0001", icon: MessageSquare },
  { id: "ip", label: "IP", placeholder: "185.199.108.153", hint: "Géolocalisation, ASN et abus", icon: Globe },
  { id: "domain", label: "Domaine", placeholder: "exemple.com", hint: "DNS, MX, sous-domaines", icon: Globe2 },
  { id: "advanced", label: "Advanced", placeholder: "Dupont", hint: "Recherche structurée multi-critères", icon: SlidersHorizontal },
  { id: "intelx", label: "IntelX", placeholder: "system_id", hint: "Recherche par system_id", icon: ScanSearch },
  { id: "fivem", label: "FiveM", placeholder: "username, license ou ID", hint: "ID, License, Username & IP", icon: Gamepad2 },
  { id: "snapchat", label: "Snapchat", placeholder: "username", hint: "Username et anciens usernames", icon: Ghost },
  { id: "tiktok", label: "TikTok", placeholder: "email ou téléphone", hint: "Email ou numéro de téléphone", icon: Music2 },
  { id: "ulp", label: "ULP / Combo", placeholder: "identifiant ou email", hint: "Combolists user:pass", icon: KeyRound },
  { id: "plaque", label: "Plaque", placeholder: "AB-123-CD", hint: "Immatriculation FR", icon: Car },
  { id: "adresse", label: "Adresse", placeholder: "12 rue de Paris", hint: "Adresse postale", icon: IdCard },
];

export function getSearchType(id: string): SearchTypeDef | undefined {
  return SEARCH_TYPES.find((t) => t.id === id);
}
