# Roadmap — Pack Nouveautés LookupDB

## Extension du 25 novembre
- [ ] Relier Discord avec consentement et bonus unique vérifié
- [ ] Mettre le lien de parrainage en évidence
- [ ] Installation sur l'écran d'accueil (sans mode hors ligne)
- [ ] Vérification gratuite de sa propre adresse après preuve de propriété
- [ ] Statistiques publiques agrégées en direct
- [ ] Cadeaux de crédits administrateur avec journal anti-doublon
- [ ] Tickets privés et réponses administrateur
- [ ] Mode clair/sombre persistant
- [ ] Notifications Telegram personnelles facultatives et liaison sécurisée
- [ ] Tests, vérification connectée, métadonnées et enregistrement

## 1. Base de données & logique métier
- [x] Migration SQL : table `user_loyalty` (favoris modules, série de connexion quotidienne, dernier jour réclamé, meilleur record), RPC `claim_daily_streak` (bonus crédits idempotent par jour Paris), RPC `public_weekly_leaderboard` (pseudo uniquement, aucune donnée privée), RPC `public_announcements_feed` (fil d'actualité public)
- [x] Tests unitaires pour niveaux/badges, bonus de série et export TXT/CSV (`src/lib/loyalty.test.ts`)

## 2. Console de recherche (`/recherche`)
- [x] Épingler / désépingler des modules favoris (affichés en haut de la grille)
- [x] Export des résultats en `.txt` (format lisible type bot Telegram) en plus de `.csv` et `.json`
- [x] Lien rapide entre l'historique récent, les dossiers sauvegardés et le bonus de connexion du jour

## 3. Compte & fidélité (`/compte`)
- [x] Statistiques perso enrichies : crédits dépensés, total de recherches, module le plus utilisé
- [x] Niveaux & badges débloquables (Affichés sur le profil et l'onglet Aperçu)
- [x] Bonus de connexion quotidienne (série en cours, calendrier de paliers, réclamation 1 clic)
- [x] Export `.txt`, `.csv` et `.json` sur les dossiers sauvegardés

## 4. Communauté (pages publiques)
- [x] Page `/classement` : top chercheurs de la semaine (podium + top 20, pseudo + niveau uniquement, aucune donnée privée)
- [x] Page `/actualites` : fil d'actualité public des annonces admin
- [x] Navigation (`SiteHeader`, `SiteFooter`, `sitemap.xml`)

## 5. Administration (`/admin`)
- [x] Graphique visuel des recherches par module (barres verticales + barres de progression avec pourcentages)
- [x] Alerte Telegram si un module tombe + notification de rétablissement + bouton « Vérifier les modules maintenant » dans Paiements & Alertes

## 6. Vérification & livraison
- [x] Tests Vitest passent (15/15)
- [x] Build propre (`build-errors.log`)
- [x] Vérification Playwright effectuée (mode maintenance actif en base, routes SSR vérifiées)
- [x] Mise à jour `AGENTS.md` et commit git