# Discord V2 — Arès

Module indépendant de Discord V1, dans la console de recherche et dans l’onglet
Administration → Discord V2. Aucun connecteur générique, accès API publique ou bot
Telegram n’est ajouté. Discord V1 et son tarif restent inchangés.

## Périmètre livré

Cette version consulte exclusivement le **compte Discord relié par OAuth** au
compte LOOKUPDB actif, après consentement explicite. Le navigateur ne choisit
jamais un identifiant cible. La réponse est limitée à l’identifiant, au pseudo,
au nom affiché, à la date de création, à l’avatar Discord et aux badges.

Source : documentation Arès externe v1.1.0 fournie par le propriétaire du projet,
route `GET https://arees.top/api/external/v1/users/{userId}/profile`.
Le propriétaire a confirmé l’autorisation du fournisseur pour cet usage et une
offre de 50 000 recherches. La limite initiale de 120 appels/minute correspond au
plan Pro de cette documentation ; la vérifier avec le contrat effectif.

Les archives de messages, relations, présences, PII, estimations d’âge, comptes
potentiellement liés et rapports ne sont pas intégrés. Une autorisation
supplémentaire devra être définie avant toute extension à d’autres comptes.
Un résultat protégé et un compte jamais observé restent indiscernables.

## Configuration et mise en service

1. Révoquer toute clé précédemment partagée en conversation et en générer une
   nouvelle dans Dashboard → API externe chez Arès.
2. Dans le **gestionnaire de secrets du backend Lovable Cloud**, enregistrer
   `DISCORD_V2_API_KEY`. Ne jamais utiliser un préfixe `VITE_`, un fichier suivi
   par Git ou la table `api_connectors` pour ce secret. Le lire côté serveur
   avec `process.env`; la présence seule de la clé est communiquée au panneau.
   Si Arès restreint les IP, autoriser l’adresse de sortie réelle du backend.
3. Appliquer `drizzle/migrations/0022_discord_v2.sql` via le mécanisme de migration
   du projet. Elle est enregistrée dans le journal Drizzle et n’altère aucune
   fonction existante. Les nouvelles tables et RPC sont réservées au rôle serveur.
4. Vérifier la connexion OAuth Discord existante et utiliser un compte de test
   autorisé. Le rôle serveur Supabase et les paramètres OAuth restent des secrets
   serveur gérés par l’hébergement.
5. Régler le tarif dans Administration → Discord V2 et activer le module après
   un test réel de bout en bout. Valeurs initiales : **désactivé**, **1 crédit**,
   **résultats vides gratuits**, **120 appels/minute**. Une modification de tarif
   invalide une confirmation client périmée avant tout débit ou appel fournisseur.

La connexion Lovable disponible pendant le développement ne trouvait pas le
projet indiqué dans le README. Aucun secret ni migration de production n’a donc
été configuré par cet environnement.

## Disponibilité, quotas et crédits

Arès ne documente **aucun endpoint de santé**. La documentation publique OpenAPI
ne prouve pas la disponibilité de la recherche. Le panneau actualise toutes les
30 secondes la configuration et les blocages connus, et affiche autrement
« disponibilité non vérifiée ». Il ne transforme pas un ancien succès en statut
en ligne et n’effectue aucune recherche de surveillance facturable.

Le backend respecte `Retry-After`, distingue `RATE_LIMITED` de `QUOTA_EXCEEDED`,
exploite les en-têtes de quota/rate limit et partage les pauses via la base entre
instances. Il n’effectue aucune nouvelle tentative automatique chez Arès.
Les règles de quota du fournisseur restent applicables, y compris si la clé est
utilisée par un autre projet.

Une transaction réserve les crédits et journalise la tentative avant l’appel.
Le tarif et la règle des résultats vides sont figés pour cette réservation.
Une seconde transaction finalise ou rembourse sans double débit/remboursement,
en revérifiant l’activation, le compte actif et l’identité Discord liée.
Les limites sont partagées (120/minute initialement), individuelles (3/minute)
et journalières selon la formule LOOKUPDB existante. Les tentatives fournisseur
remboursées restent comptées dans ce dernier quota afin de limiter les abus.

Une réservation abandonnée expire après deux minutes et est remboursée au
prochain accès au module ; aucun processus planifié n’est nécessaire. En cas de
réponse réseau perdue pendant la finalisation, le client doit actualiser son
solde : une réservation déjà finalisée n’est pas remboursée par l’expiration.
Les résultats ne sont pas conservés en base ni exportables par ce module.
Le registre d’idempotence, réservé au serveur, est conservé 30 jours puis purgé
au prochain accès ; les journaux existants ne contiennent pas l’ID cible V2.

## Vérification

Installation reproductible avec le verrou existant :

```sh
npm exec --yes --package bun@1.4.5 -- bun install --frozen-lockfile
./node_modules/.bin/vitest run
./node_modules/.bin/tsc --noEmit
npm run build
```

Tests PostgreSQL embarqués, sans accéder à la base de production :

```sh
npm install --prefix /tmp/lookupdb-db-tests --no-save @electric-sql/pglite@0.6.1
PGLITE_MODULE=/tmp/lookupdb-db-tests/node_modules/@electric-sql/pglite/dist/index.js node scripts/test-discord-v2-database.mjs
```

Les tests couvrent les erreurs fournisseur, la projection des champs, l’absence
de clé, le consentement, les contrôles d’administration, la réservation, les
doublons, les remboursements, l’expiration, les changements d’autorisation, les
quotas et la préservation de Discord V1. Les vérifications Chromium utilisent les
composants et styles réels avec des réponses serveur simulées, en 320/375/1440 px.

**Limite de validation :** aucun appel authentifié Arès n’a été réalisé avec une
nouvelle clé sécurisée. L’accès à l’OpenAPI publique a expiré sans réponse depuis
l’environnement de développement. Un appel réel sur le compte de test et la
validation du déploiement restent requis avant activation en production.
