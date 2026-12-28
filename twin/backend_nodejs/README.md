# Digital Twin — atelier Express et TypeScript

Ce dossier est un **squelette à compléter**, adapté de `saas/week2/day2.md`.
Le backend Python, le frontend et `twin/data` restent inchangés.
Aucune infrastructure AWS n'a été déployée.

## Commencer

1. Lire [Day 2 — Node.js et Terraform](../../saas/week2/day2-nodejs.md).
2. Garder [les services expliqués simplement](docs/services-aws.md) à côté du cours.
3. Après les exercices Node.js, suivre [Terraform pas à pas](docs/terraform-pas-a-pas.md).

Depuis la racine `Ai Courses` :

```bash
cd twin/backend_nodejs
npm ci
cp .env.example .env
npm run dev
```

Arrêter le serveur Python s'il utilise déjà le port 8000. Ne pas écraser un `.env`
déjà personnalisé. `/health` fonctionne sans clé OpenAI ; `/chat` renvoie **501**
tant que N5 n'est pas implémenté. C'est intentionnel : aucune réponse IA n'est simulée.

## Ce qui est fourni et ce que tu écris

| Fourni et fonctionnel | À compléter par toi |
|---|---|
| TypeScript strict, Express 5, `Router`, contrôleurs | N1 : lire `twin/data` |
| Validation JSON, UUID, limites de taille | N2 : construire le contexte système |
| `/`, `/health`, erreurs JSON | N3 : mémoire locale |
| Adaptateur Lambda, script de packaging | N4 : appel OpenAI |
| Extraction locale PDF → texte | N5 : orchestration du chat |
| Tests du contrat HTTP de base | N6 : stockage S3 |
| Variables/provider Terraform, fichiers d'exercices | N7 : clé via Secrets Manager ; T1–T7 : ressources AWS |

Les fichiers `.tf` contiennent les consignes, **pas une infrastructure complète**.
`terraform validate` peut réussir alors que toutes les ressources restent à écrire.
Les tests fournis ne prouvent pas non plus que le chat fonctionne : ils vérifient
le socle HTTP, la validation et l'adaptateur Lambda.

## Commandes

| Commande | Utilité |
|---|---|
| `npm run dev` | Serveur local avec rechargement et `.env` |
| `npm run typecheck` | Vérification TypeScript, sans produire de JavaScript |
| `npm test` | Compilation puis tests locaux, sans AWS/OpenAI |
| `npm run build && npm start` | Exécuter le JavaScript compilé |
| `npm run extract:linkedin` | Lire `../data/linkedin.pdf`, écrire `../data/linkedin.txt` |
| `npm run package:lambda` | Créer `.build/lambda.zip`, sans déployer |

Le PDF est traité seulement sur ta machine. Relis le texte extrait avant de
l'inclure dans un prompt ou un package. Le script d'extraction écrit le fichier
`linkedin.txt` : sauvegarde-le d'abord si tu l'as déjà corrigé à la main.

## Organisation

```text
src/
  app.ts                 assemble Express, middlewares, Router et erreurs
  server.ts              écoute sur localhost:8000
  lambda.ts              expose le handler AWS
  config.ts              lit et vérifie la configuration
  types.ts               contrats TypeScript
  routes/                associe URL + méthode à un contrôleur
  controllers/           traduit HTTP vers les services
  services/              données, contexte, OpenAI, orchestration
  storage/               même contrat, stockage local ou S3
  middleware/            validation et erreurs
scripts/                 extraction du PDF et packaging
test/                    vérification du socle HTTP
terraform/               squelette Terraform à compléter
docs/                    explications des services et atelier Terraform
```

Version cible : Node.js 22, comme la version installée sur cette machine.
Les versions exactes des dépendances sont conservées dans `package-lock.json`.
Exécuter les commandes Node depuis ce dossier pour résoudre correctement les chemins.

### Si le proxy npm d'entreprise n'est pas accessible

La configuration npm utilisateur de cette machine pointe vers un proxy d'entreprise.
Pour cet atelier personnel, l'installation a été vérifiée via le registre public,
sans modifier cette configuration. Si `npm ci` échoue avec `ENOTFOUND` sur ce proxy :

```bash
npm ci --userconfig=/dev/null --registry=https://registry.npmjs.org
```

Cette option ignore le `.npmrc` utilisateur uniquement pour cette commande. Toutes
les dépendances de cet atelier sont publiques ; aucun accès au registre privé n'est requis.

## Limites de l'atelier

L'API cible reprend la démonstration publique du cours, sans comptes utilisateurs.
Un UUID de session est un identifiant difficile à deviner, **pas une authentification**.
Ne pas y stocker de conversations confidentielles. Deux messages simultanés d'une
même session peuvent écraser leurs historiques avec le stockage JSON simplifié.
L'application doit envoyer une seule requête à la fois par session ; le frontend
actuel désactive déjà le bouton pendant l'appel. Une version multiutilisateur
demanderait authentification, autorisation par session et contrôle de concurrence.
