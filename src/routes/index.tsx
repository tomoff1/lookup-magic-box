import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Database, Lock, Search, Sparkles, Zap } from "lucide-react";
import orb from "@/assets/orb.png";
import { Button } from "@/components/ui/button";
import { SiteFooter, SiteHeader } from "@/components/site/SiteHeader";
import { SEARCH_TYPES } from "@/lib/search-types";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "LookupDB — Moteur de recherche OSINT multi-sources" },
      {
        name: "description",
        content:
          "Recherchez identité, téléphone, email, ULP, Discord ID, IP et plaques sur des milliards d
