import type { ComponentType } from "react";
import {
  AtSign,
  Bitcoin,
  Building2,
  Car,
  CreditCard,
  Fingerprint,
  Globe,
  Globe2,
  IdCard,
  KeyRound,
  Landmark,
  Phone,
  ScanSearch,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  User,
} from "lucide-react";
import {
  SiBitcoin,
  SiDiscord,
  SiFivem,
  SiGithub,
  SiReddit,
  SiRoblox,
  SiSnapchat,
  SiSteam,
  SiTiktok,
  SiTwitch,
  SiYoutube,
} from "react-icons/si";
import { MedalIcon, MinecraftIcon, XboxIcon } from "@/components/search/BrandIcons";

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

export type SearchCategoryId = "all" | "social" | "gaming" | "identity" | "finance";

export const SEARCH_CATEGORIES: { id: SearchCategoryId; label: string }[] = [
  { id: "all", label: "Tous" },
  { id: "social", label: "Réseaux" },
  { id: "gaming", label: "Gaming" },
  { id: "identity", label: "Identité & OSINT" },
  { id: "finance", label: "Finance & Tech" },
];

export interface SearchTypeDef {
  id: SearchTypeId;
  label: string;
  placeholder: string;
  hint: string;
  category: Exclude<SearchCategoryId, "all">;
  brandClass: string;
  icon: ComponentType<{ className?: string }>;
}

export const SEARCH_TYPES: SearchTypeDef[] = [
  { id: "all", label: "Recherche ALL", placeholder: "nom, email, IP, pseudo…", hint: "Toutes les bases en même temps", category: "identity", brandClass: "brand-osint", icon: Globe2 },
  { id: "identite", label: "Identité", placeholder: "Jean Dupont", hint: "Nom + prénom", category: "identity", brandClass: "brand-identity", icon: User },
  { id: "telephone", label: "Téléphone", placeholder: "0612345678", hint: "Sans +33 ni espace", category: "identity", brandClass: "brand-identity", icon: Phone },
  { id: "email", label: "Email", placeholder: "cible@exemple.com", hint: "Adresse email", category: "identity", brandClass: "brand-identity", icon: AtSign },
  { id: "pseudo", label: "Pseudo", placeholder: "@target_handle", hint: "Twitter, IG, Telegram…", category: "social", brandClass: "brand-osint", icon: Fingerprint },
  { id: "discord", label: "Discord ID", placeholder: "372116843129933824", hint: "Anciens pseudos, historique, Roblox lié", category: "social", brandClass: "brand-discord", icon: SiDiscord },
  { id: "snapchat", label: "Snapchat", placeholder: "username", hint: "Username et anciens usernames", category: "social", brandClass: "brand-snapchat", icon: SiSnapchat },
  { id: "tiktok", label: "TikTok", placeholder: "email ou téléphone", hint: "Email ou numéro de téléphone", category: "social", brandClass: "brand-tiktok", icon: SiTiktok },
  { id: "youtube", label: "YouTube", placeholder: "nom de chaîne", hint: "Chaîne YouTube", category: "social", brandClass: "brand-youtube", icon: SiYoutube },
  { id: "twitch", label: "Twitch", placeholder: "twitchdev", hint: "Pseudo Twitch", category: "social", brandClass: "brand-twitch", icon: SiTwitch },
  { id: "reddit", label: "Reddit", placeholder: "spez", hint: "Pseudo Reddit", category: "social", brandClass: "brand-reddit", icon: SiReddit },
  { id: "github", label: "GitHub", placeholder: "torvalds", hint: "Profil et emails GitHub", category: "social", brandClass: "brand-github", icon: SiGithub },
  { id: "fivem", label: "FiveM", placeholder: "username, license ou ID", hint: "ID, License, Username & IP", category: "gaming", brandClass: "brand-fivem", icon: SiFivem },
  { id: "roblox", label: "Roblox", placeholder: "builderman", hint: "Profil Roblox et Discord lié", category: "gaming", brandClass: "brand-roblox", icon: SiRoblox },
  { id: "minecraft", label: "Minecraft", placeholder: "Notch", hint: "Pseudo Minecraft", category: "gaming", brandClass: "brand-minecraft", icon: MinecraftIcon },
  { id: "steam", label: "Steam", placeholder: "76561197960287930", hint: "SteamID64 (17 chiffres)", category: "gaming", brandClass: "brand-steam", icon: SiSteam },
  { id: "xbox", label: "Xbox", placeholder: "Gamertag", hint: "Gamertag Xbox", category: "gaming", brandClass: "brand-xbox", icon: XboxIcon },
  { id: "medal", label: "Medal", placeholder: "pseudo Medal", hint: "Profil Medal.tv", category: "gaming", brandClass: "brand-medal", icon: MedalIcon },
  { id: "ip", label: "IP", placeholder: "185.199.108.153", hint: "Géolocalisation, ASN et abus", category: "finance", brandClass: "brand-osint", icon: Globe },
  { id: "domain", label: "Domaine", placeholder: "exemple.com", hint: "Informations liées au domaine", category: "finance", brandClass: "brand-osint", icon: Globe2 },
  { id: "advanced", label: "Advanced", placeholder: "Dupont", hint: "Recherche structurée multi-critères", category: "identity", brandClass: "brand-osint", icon: SlidersHorizontal },
  { id: "intelx", label: "IntelX", placeholder: "system_id", hint: "Recherche par system_id", category: "identity", brandClass: "brand-osint", icon: ScanSearch },
  { id: "ulp", label: "Identifiant", placeholder: "identifiant ou email", hint: "Recherche par identifiant", category: "identity", brandClass: "brand-identity", icon: KeyRound },
  { id: "plaque", label: "Plaque", placeholder: "AB-123-CD", hint: "Immatriculation FR", category: "identity", brandClass: "brand-identity", icon: Car },
  { id: "vin", label: "VIN", placeholder: "WVWZZZ1JZXW000001", hint: "Numéro de châssis (17 caractères)", category: "finance", brandClass: "brand-finance", icon: Car },
  { id: "adresse", label: "Adresse", placeholder: "12 rue de Paris", hint: "Adresse postale", category: "identity", brandClass: "brand-identity", icon: IdCard },
  { id: "siren", label: "Entreprise", placeholder: "Danone ou 552032534", hint: "Nom ou numéro SIREN", category: "finance", brandClass: "brand-finance", icon: Building2 },
  { id: "iban", label: "IBAN", placeholder: "FR76…", hint: "Banque et pays d’un IBAN", category: "finance", brandClass: "brand-finance", icon: CreditCard },
  { id: "bic", label: "BIC", placeholder: "BNPAFRPPXXX", hint: "Code banque SWIFT", category: "finance", brandClass: "brand-finance", icon: Landmark },
  { id: "nir", label: "N° Sécu", placeholder: "1 85 05 78 006 084", hint: "Décodage du numéro de sécurité sociale", category: "identity", brandClass: "brand-identity", icon: ShieldCheck },
  { id: "imei", label: "IMEI", placeholder: "490154203237518", hint: "Modèle du téléphone (15 chiffres)", category: "finance", brandClass: "brand-finance", icon: Smartphone },
  { id: "crypto", label: "Crypto", placeholder: "adresse BTC / ETH", hint: "Analyse d’une adresse crypto", category: "finance", brandClass: "brand-crypto", icon: SiBitcoin },
];

export function getSearchType(id: string): SearchTypeDef | undefined {
  return SEARCH_TYPES.find((t) => t.id === id);
}
