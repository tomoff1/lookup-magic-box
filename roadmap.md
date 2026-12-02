# Roadmap — Pack Nouveautés LookupDB

## Mode Telegram pendant la pause — 30 novembre
- [x] Bot utilisable sans base : menus, recherches réservées à l’administrateur, clés API signées avec durée (/genapi, /verifapi)
- [x] API publique : clés signées acceptées, expiration et limite horaire (tests)
- [x] Page de pause du site avec bouton vers le bot
- [ ] Clé fournisseur Lookup2BZ en secret serveur — attend la clé du propriétaire ; sans elle, recherches et API de secours ne renvoient rien
- [ ] Essai réel dans Telegram après publication — nécessite le compte Telegram administrateur
- [ ] 11 correctifs de sécurité côté base — attendent la réactivation de Lovable Cloud

## Paiement inspiré de la vidéo — 28 novembre
- [x] Reprendre le parcours de paiement en étapes avec récapitulatif, sans modifier les packs ni les prix
- [x] Vérifier sur compte connecté les choix Litecoin/PayPal, les montants, la copie, le retour et l’affichage mobile/ordinateur (3 tests, aucune erreur)
- [ ] Vérifier l’envoi et la validation d’une commande réellement payée — nécessite un paiement réel ; aucune fausse commande envoyée
- [ ] Paiement crypto automatique OxaPay — le propriétaire n’a pas encore de compte marchand ; conserver Litecoin et PayPal en attendant

## Discord — 27 novembre
- [x] Ajouter l’adhésion volontaire au serveur principal et au secours, liée à une autorisation unique
- [x] Vérifier les refus, la révocation des autorisations et les parcours connectés (16 tests et écrans mobile/ordinateur)
- [ ] Ajout réel au secours — le bot relié n’est pas celui de l’application OAuth et n’a pas accès au secours ; nécessite le bon bot invité, puis l’autorisation Discord du membre
- [x] Connexion Discord seule : non disponible avec Lovable Cloud ; conserver les connexions existantes

## API de statut Lookup2Bz — 25 novembre
- [x] Relier la page Statut à l’API officielle, sans clé et sans exposer la configuration des sources
- [x] Vérifier les correspondances et les pannes (11 tests), puis la page publique mobile/ordinateur avec l’API réelle : aucun débordement ni erreur

## Google Search Console — 25 novembre
- [x] Relier le compte Google Search Console
- [x] Ajouter la balise de vérification et contrôler le sitemap de lookupdb.org
- [ ] Confirmer la balise publique — publication demandée, balise pas encore présente sur lookupdb.org au contrôle
- [ ] Vérifier la propriété Google, l’ajouter au compte et soumettre le sitemap — attend la balise publique ; réutiliser le token META existant

## Extension du 25 novembre
- [x] Ajouter et vérifier l’invitation volontaire au Discord de secours dans Mon compte → Discord & Telegram (compte temporaire, mobile/ordinateur, ouverture Discord)
- [x] Corriger le retour Discord après autorisation et annulation : réponse compatible avec la suppression du cookie ; retour connecté testé, succès couvert par test isolé
- [x] Vérifier les parcours voisins : départ Discord/Telegram, vérification d’adhésion, retour Google, accès Mon compte et fonctions de liaison ; aucune autre redirection serveur affectée
- [x] Relier Discord avec consentement et bonus unique vérifié (récompense testée, écran Discord atteint)
- [x] Mettre le lien de parrainage en évidence
- [x] Installation sur l'écran d'accueil (sans mode hors ligne)
- [x] Vérification gratuite de sa propre adresse après preuve de propriété
- [x] Statistiques publiques agrégées en direct
- [x] Cadeaux de crédits administrateur avec journal anti-doublon
- [x] Tickets privés et réponses administrateur
- [x] Mode clair/sombre persistant
- [x] Notifications Telegram personnelles facultatives et liaison sécurisée
- [x] Tests métier, vérification connectée tickets/cadeaux, contrôles mobile et métadonnées
- [ ] Vérification réelle du consentement Discord et réception Telegram — nécessite les comptes externes du membre
- [ ] Vérification réception du mail personnel — nécessite une adresse réelle et son lien reçu
- [ ] Publication pour activation sur les domaines et le bot — action du propriétaire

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