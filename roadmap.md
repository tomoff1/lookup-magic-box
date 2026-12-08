# Roadmap — Pack Nouveautés LookupDB

## Motifs de bannissement — 8 décembre
- [x] Saisie et confirmation d’un motif sur les trois accès de suspension du site
- [x] Motif et dates visibles dans la fiche du compte, uniquement par les administrateurs ; conservation après réactivation
- [x] Enregistrement atomique de la suspension et du motif, validation de longueur et protections testées ; 81 tests réussis
- [ ] Vérification dans l’écran administrateur avec le compte propriétaire — session propriétaire indisponible dans le contrôle automatisé

## Paiement OxaPay — 6 décembre
- [x] Clé marchand connectée, facture d'essai créée et relue chez OxaPay
- [x] Choix « Crypto · validation automatique » dans la commande, crédits ajoutés après confirmation relue chez OxaPay (tests des règles)
- [ ] Essai d'un vrai paiement après publication — non fait ; parcours non contrôlé dans le navigateur
- [ ] Textes d'accueil et de Tarifs qui citent encore seulement Litecoin et PayPal

## Clés API pro — 5 décembre
- [x] Limites par clé : types autorisés, adresses IP, appels par minute (essayé avec une clé de test, supprimée ensuite)
- [x] Suivi d'utilisation par clé (7 jours, par type, 20 derniers appels) sans enregistrer le texte recherché ; adresse /usage
- [x] Admin : régénérer une clé, crédits bonus du jour, message prêt à envoyer — écran non contrôlé avec le compte administrateur
- [x] Page /docs : vérification de clé, exemples JavaScript et Python, limites ; rubrique API à l'accueil et dans le menu (contrôlé sur téléphone)

## API publique corrigée — 4 décembre
- [x] Types désactivés : plus aucun crédit décompté, crédit rendu si toutes les sources échouent (testé avec une clé de test, supprimée ensuite)
- [x] Erreurs avec code, identifiant de requête et solde ; adresses solde, santé et types ; en-têtes de crédits
- [x] Page /docs et spécification OpenAPI ; résultats paginés, regroupés par base, sans points, accents réparés ; alias tiktok_contact
- [ ] Prévenir la personne qui utilise l'API du nouveau format (ancien format via format=flat) — action du propriétaire

## Refonte du menu et de la console de recherche — 4 décembre
- [x] Menu téléphone en tuiles rangées par rubriques, menu ordinateur allégé avec « Plus »
- [x] Recherche : barre en haut, modules rangés par famille, filtre de modules, boutons flottants réduits sur téléphone (contrôlé avec un compte de test, téléphone et ordinateur)

## Grosse mise à jour avant republication — 4 décembre
- [x] Référencement : corriger les 2 points en échec (règles robots et plan du site)
- [x] Référencement : adresse de référence et aperçu de partage sur toutes les pages publiques, données de prix sur Tarifs (contrôlé sur 8 pages)
- [x] Admin : centre d'actions (paiements, tickets, avis en attente) et panneau anti-abus des parrainages (5 tests) — écran non contrôlé avec le compte administrateur
- [x] Accueil : état réel des modules à la place des chiffres fixes
- [ ] Suspendre le compte aux 51 faux parrainages — décision du propriétaire, depuis Administration → Centre d'actions
- [x] 9 correctifs de sécurité côté base appliqués et contrôlés (droits des comptes suspendus, premier administrateur, parrainage, annonces)
- [x] Clé BrixHub exposée retirée du fichier du projet et des 2 passerelles désactivées qui la contenaient
- [ ] Régénérer la clé chez BrixHub — action du propriétaire : l'ancienne reste dans l'historique du projet
- [ ] Clés SeeKnow et ancienne clé Lookup2BZ encore visibles dans le même fichier — hors du point demandé, attend l'accord du propriétaire

## Mode Telegram pendant la pause — 30 novembre
- [x] Bot utilisable sans base : menus, recherches réservées à l’administrateur, clés API signées avec durée (/genapi, /verifapi)
- [x] API publique : clés signées acceptées, expiration et limite horaire (tests)
- [x] Page de pause du site avec bouton vers le bot
- [x] Clé fournisseur Lookup2BZ enregistrée en secret serveur
- [x] Page de pause : bouton Discord à la place de Telegram
- [ ] Essai réel dans Telegram après publication — nécessite le compte Telegram administrateur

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
- [x] Balise publique présente sur lookupdb.org, propriété validée et plan du site reçu par Google sans erreur (contrôle du 4 décembre)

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
## Mon empreinte Discord
- [x] Rubrique dans Mon compte → Discord & Telegram (compte relié uniquement, 1 analyse / 24 h)
- [ ] Contrôle avec un vrai compte Discord relié (à faire par le propriétaire)
