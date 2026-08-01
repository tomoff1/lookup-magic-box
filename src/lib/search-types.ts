import {
  AtSign,
  Car,
  Fingerprint,
  Globe,
  Globe2,
  IdCard,
  KeyRound,
  MessageSquare,
  Phone,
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
  | "adresse";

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
  { id: "telephone", label: "Téléphone", placeholder: "+33 6 12 34 56 78", hint: "Fixe ou mobile", icon: Phone },
  { id: "email", label: "Email", placeholder: "cible@exemple.com", hint: "Adresse email", icon: AtSign },
  { id: "pseudo", label: "Pseudo", placeholder: "@target_handle", hint: "Twitter, IG, Telegram…", icon: Fingerprint },
  { id: "discord", label: "Discord ID", placeholder: "372116843129933824", hint: "Snowflake ou tag#0001", icon: MessageSquare },
  { id: "ip", label: "IP / Domaine", placeholder: "185.199.108.153", hint: "IPv4/6 ou domaine", icon: Globe },
  { id: "ulp", label: "ULP / Combo", placeholder: "identifiant ou email", hint: "Combolists user:pass", icon: KeyRound },
  { id: "plaque", label: "Plaque", placeholder: "AB-123-CD", hint: "Immatriculation FR", icon: Car },
  { id: "adresse", label: "Adresse", placeholder: "12 rue de Paris", hint: "Adresse postale", icon: IdCard },
];

export function getSearchType(id: string): SearchTypeDef | undefined {
  return SEARCH_TYPES.find((t) => t.id === id);
}
