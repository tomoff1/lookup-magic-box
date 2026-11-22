# Roadmap — Pack Nouveautés LookupDB

## 1. Base de données & logique métier
- [ ] Migration SQL : table `user_loyalty` (favoris modules, série de connexion quotidienne, dernier jour réclamé, meilleur record), RPC `claim_login_streak` (bonus crédits idempotent par jour Paris), RPC `public_weekly_leaderboard` (pseudo uniquement, aucune donnée privée), RPC `public_announcements_feed` (fil d'actualité public)
- [ ] Tests unitaires pour niveaux/badges, bonus de série et export TXT/CSV

## 2. Console de recherche (`/recherche`)
- [ ] Épingler / désépingler des modules favoris (affichés en haut de la grille + onglet Favoris)
- [ ] Export des résultats en `.txt` (format lisible type bot Telegram) en plus de `.csv` et `.json`
- [ ] Lien rapide entre l'historique récent, les dossiers sauvegardés et le bonus de connexion du jour

## 3. Compte & fidélité (`/compte`)
- [ ] Statistiques perso enrichies : crédits dépensés, total de recherches, module le plus utilisé
- [ ] Niveaux & badges débloquables (Affichés sur le profil et l'onglet Aperçu/Fidélité)
- [ ] Bonus de connexion quotidienne (série en cours, calendrier de paliers, réclamation 1 clic)
- [ ] Export `.txt`, `.csv` et `.json` sur les dossiers sauvegardés

## 4. Communauté (pages publiques)
- [ ] Page `/classement` : top chercheurs de la semaine (podium + top 20, pseudo + niveau uniquement, aucune donnée privée)
- [ ] Page `/actualites` : fil d'actualité public des annonces admin
- [ ] Navigation (`SiteHeader`, `SiteFooter`, `sitemap.xml`)

## 5. Administration (`/admin`)
- [ ] Graphique visuel des recherches par module (barres verticales/horizontales avec couleurs et pourcentages)
- [ ] Alerte Telegram si un module tombe + notification de rétablissement + bouton « Vérifier les modules maintenant » dans Paiements & Alertes

## 6. Vérification & livraison
- [ ] Tests Vitest passent
- [ ] Build propre (`build-errors.log`)
- [ ] Vérification visuelle Playwright (pages publiques `/classement`, `/actualites`, accueil)
- [ ] Commit git + mise à jour `AGENTS.md`