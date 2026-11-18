import type { ComponentType } from "react";
import {
  AtSign,
  Bitcoin,
  Building2,
  Car,
  CreditCard,
  Fingerprint,
  Gamepad2,
  Ghost,
  Globe,
  Globe2,
  IdCard,
  KeyRound,
  Landmark,
  Phone,
  Pickaxe,
  ScanSearch,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  User,
  Video,
} from "lucide-react";
import {
  SiDiscord,
  SiGithub,
  SiReddit,
  SiRoblox,
  SiSnapchat,
  SiSteam,
  SiTiktok,
  SiTwitch,
  SiYoutube,
} from "react-icons/si";

export const SEARCH_TYPE_IDS = [
  "all",
  "identite",
  "telephone",
  "email",
  "pseudo",
  "discord",
  "ip",
  "ulp",
  "plaque",
  "adresse",
  "advanced",
  "intelx",
  "domain",
  "fivem",
  "snapchat",
  "tiktok",
  "roblox",
  "minecraft",
  "steam",
  "twitch",
  "reddit",
  "youtube",
  "xbox",
  "github",
  "medal",
  "iban",
  "bic",
  "siren",
  "vin",
  "imei",
  "nir",
  "crypto",
] as const;

export type SearchTypeId = (typeof SEARCH_TYPE_IDS)[number];

export interface SearchTypeDef {
  id: SearchTypeId;
  label: string;
  placeholder: string;
  hint: string;
  icon: ComponentType<{ className?: string }>;
}

export const SEARCH_TYPES: SearchTypeDef[] = [
  { id: "all", label: "Recherche ALL", placeholder: "nom, email, IP, pseudo…", hint: "Toutes les bases en même temps", icon: Globe2 },
  { id: "identite", label: "Identité", placeholder: "Jean Dupont", hint: "Nom + prénom", icon: User },
  { id: "telephone", label: "Téléphone", placeholder: "0612345678", hint: "Sans +33 ni espace", icon: Phone },
  { id: "email", label: "Email", placeholder: "cible@exemple.com", hint: "Adresse email", icon: AtSign },
  { id: "pseudo", label: "Pseudo", placeholder: "@target_handle", hint: "Twitter, IG, Telegram…", icon: Fingerprint },
  { id: "discord", label: "Discord ID", placeholder: "372116843129933824", hint: "Anciens pseudos, historique, Roblox lié", icon: SiDiscord },
  { id: "ip", label: "IP", placeholder: "185.199.108.153", hint: "Géolocalisation, ASN et abus", icon: Globe },
  { id: "domain", label: "Domaine", placeholder: "exemple.com", hint: "Informations liées au domaine", icon: Globe2 },
  { id: "advanced", label: "Advanced", placeholder: "Dupont", hint: "Recherche structurée multi-critères", icon: SlidersHorizontal },
  { id: "intelx", label: "IntelX", placeholder: "system_id", hint: "Recherche par system_id", icon: ScanSearch },
  { id: "fivem", label: "FiveM", placeholder: "username, license ou ID", hint: "ID, License, Username & IP", icon: Gamepad2 },
  { id: "roblox", label: "Roblox", placeholder: "builderman", hint: "Profil Roblox et Discord lié", icon: SiRoblox },
  { id: "minecraft", label: "Minecraft", placeholder: "Notch", hint: "Pseudo Minecraft", icon: Pickaxe },
  { id: "steam", label: "Steam", placeholder: "76561197960287930", hint: "SteamID64 (17 chiffres)", icon: SiSteam },
  { id: "xbox", label: "Xbox", placeholder: "Gamertag", hint: "Gamertag Xbox", icon: Gamepad2 },
  { id: "twitch", label: "Twitch", placeholder: "twitchdev", hint: "Pseudo Twitch", icon: SiTwitch },
  { id: "youtube", label: "YouTube", placeholder: "nom de chaîne", hint: "Chaîne YouTube", icon: SiYoutube },
  { id: "reddit", label: "Reddit", placeholder: "spez", hint: "Pseudo Reddit", icon: SiReddit },
  { id: "github", label: "GitHub", placeholder: "torvalds", hint: "Profil et emails GitHub", icon: SiGithub },
  { id: "medal", label: "Medal", placeholder: "pseudo Medal", hint: "Profil Medal.tv", icon: Video },
  { id: "snapchat", label: "Snapchat", placeholder: "username", hint: "Username et anciens usernames", icon: SiSnapchat },
  { id: "tiktok", label: "TikTok", placeholder: "email ou téléphone", hint: "Email ou numéro de téléphone", icon: SiTiktok },
  { id: "ulp", label: "Identifiant", placeholder: "identifiant ou email", hint: "Recherche par identifiant", icon: KeyRound },
  { id: "plaque", label: "Plaque", placeholder: "AB-123-CD", hint: "Immatriculation FR", icon: Car },
  { id: "vin", label: "VIN", placeholder: "WVWZZZ1JZXW000001", hint: "Numéro de châssis (17 caractères)", icon: Car },
  { id: "adresse", label: "Adresse", placeholder: "12 rue de Paris", hint: "Adresse postale", icon: IdCard },
  { id: "siren", label: "Entreprise", placeholder: "Danone ou 552032534", hint: "Nom ou numéro SIREN", icon: Building2 },
  { id: "iban", label: "IBAN", placeholder: "FR76…", hint: "Banque et pays d’un IBAN", icon: CreditCard },
  { id: "bic", label: "BIC", placeholder: "BNPAFRPPXXX", hint: "Code banque SWIFT", icon: Landmark },
  { id: "nir", label: "N° Sécu", placeholder: "1 85 05 78 006 084", hint: "Décodage du numéro de sécurité sociale", icon: ShieldCheck },
  { id: "imei", label: "IMEI", placeholder: "490154203237518", hint: "Modèle du téléphone (15 chiffres)", icon: Smartphone },
  { id: "crypto", label: "Crypto", placeholder: "adresse BTC / ETH", hint: "Analyse d’une adresse crypto", icon: Bitcoin },
];

export function getSearchType(id: string): SearchTypeDef | undefined {
  return SEARCH_TYPES.find((t) => t.id === id);
}
