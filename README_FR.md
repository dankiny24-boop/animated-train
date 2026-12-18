# DDK Business V1 — kit de démarrage

## Ce que contient ce kit
- `index.html` : page d'accueil et présentation des abonnements.
- `styles.css` : identité visuelle noire et dorée, responsive.
- `app.js` : changement français/anglais et interactions de démonstration.
- `manifest.webmanifest` : base d'installation PWA.
- `supabase_schema.sql` : première structure de base de données (à exécuter seulement après création du projet Supabase).

## Important
Ceci est un prototype front-end. Il ne contient PAS encore :
- de création réelle de comptes ;
- de base de données connectée ;
- de paiements réels ou de renouvellement automatique ;
- de contenus vidéo protégés ;
- de tableau de bord administrateur sécurisé.

Ne demande pas aux utilisateurs d'envoyer leur mot de passe ou leurs informations bancaires dans un formulaire non sécurisé.

## Tester depuis un téléphone Android
1. Télécharge et décompresse le ZIP.
2. Ouvre https://replit.com/ dans Chrome et crée un compte.
3. Crée un projet web/HTML, CSS et JavaScript.
4. Ajoute les fichiers `index.html`, `styles.css`, `app.js` et `manifest.webmanifest`.
5. Lance le projet avec l'aperçu de Replit.
6. Teste les boutons, le changement FR/EN et l'affichage mobile.

Alternative : utiliser un dépôt GitHub et un hébergement statique compatible.

## Prochaine étape
Créer un projet Supabase, puis connecter l'authentification et la base de données. Garder les clés secrètes côté serveur ; ne jamais publier une clé `service_role` dans le navigateur.

## Règles de sécurité à respecter
- Activer Row Level Security (RLS) sur toutes les tables exposées.
- Vérifier les droits d'accès côté serveur.
- Confirmer les paiements avec un webhook signé du prestataire.
- Ne jamais activer un abonnement sur la seule base d'une capture d'écran.
- Prévoir consentement, politique de confidentialité, conditions d'utilisation et suppression de compte.
