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

export const SEARCH_TYPES: SearchTypeDef