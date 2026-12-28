# Les services, expliqués simplement

Lis ce document avant de créer les ressources. Terraform organise l'infrastructure ;
Express exécute la logique de ton application. Ce sont deux responsabilités différentes.

## Le trajet d'une conversation

```mermaid
flowchart TD
  B[Navigateur] -->|1. Télécharger le site en HTTPS| CF[CloudFront]
  CF -->|Lecture autorisée par OAC| F[S3 privé : frontend]
  B -->|2. POST /chat en HTTPS| API[API Gateway HTTP API]
  API -->|Événement JSON| L[Lambda : Express et Router]
  L -->|Lire la clé| SM[Secrets Manager]
  L -->|Lire et écrire la conversation| M[S3 privé : mémoire]
  L -->|Demander une réponse| O[API OpenAI]
  L -->|Logs techniques| CW[CloudWatch]
```

Le navigateur appelle l'API directement. Le bucket frontend n'appelle jamais Lambda.
Le frontend ne reçoit ni la clé OpenAI, ni des identifiants AWS.

## Node.js, TypeScript, Express et Router

- **Node.js** exécute du JavaScript côté serveur. En local, il reste actif sur le port 8000.
- **TypeScript** vérifie les types avant l'exécution. Il ne valide pas les données JSON
  d'un visiteur : c'est le rôle du middleware `validateChat`.
- **Express** reçoit une requête HTTP et prépare sa réponse.
- **`Router`** est le carnet d'adresses de l'API : `POST /chat` va vers `postChat`.
- **Le contrôleur** lit les informations HTTP et appelle un service.
- **Le service** réalise une action métier, comme charger une conversation ou appeler OpenAI.
- **`serverless-http`** traduit un événement Lambda en requête Express, puis traduit la réponse.

`app.ts` définit l'application. `server.ts` ouvre un port en local. `lambda.ts` exporte
une fonction que Lambda invoque. Il ne faut pas appeler `app.listen()` dans le handler.

## AWS Lambda : exécuter ton code à la demande

Imagine un cuisinier appelé lorsqu'une commande arrive. Tu fournis le code et AWS
gère la machine d'exécution. Une invocation lance ton handler avec l'événement HTTP.
Une instance peut être réutilisée, mais ne constitue pas un stockage durable.

Dans cet atelier : runtime `nodejs22.x`, handler `index.handler`, archive ZIP,
256 Mo et timeout de 30 secondes comme point de départ. Le code distribué est du
JavaScript compilé, même si tu travailles en TypeScript.

Le stockage `/tmp` de Lambda est temporaire ; les conversations vont dans S3.
Un objet global peut garder un client OpenAI ou AWS entre deux invocations,
mais pas servir de mémoire fiable pour les visiteurs.

On conserve Lambda avec un événement API Gateway pour reproduire le Day 2 et
comprendre l'adaptateur. Cette architecture ne nécessite ni VM EC2, ni conteneur Docker.
Les runtimes disponibles sont décrits dans la [documentation Lambda Node.js](https://docs.aws.amazon.com/lambda/latest/dg/lambda-nodejs.html).

## API Gateway HTTP API : la porte HTTPS

Ce service reçoit `POST /chat` depuis Internet, choisit une intégration et invoque
Lambda. Express choisit ensuite le contrôleur à l'intérieur de l'application.
Les deux niveaux de routage n'ont donc pas le même rôle.

Il apporte une URL HTTPS, la gestion CORS et des limites de débit. On garde le type
**HTTP API** du cours ; une REST API est une autre offre, avec d'autres fonctionnalités.
Une HTTP API est limitée à 30 secondes d'intégration : augmenter uniquement le timeout
Lambda ne résout pas un appel IA trop long. On limite l'appel OpenAI à 20 secondes,
sans répétition automatique, pour laisser du temps au stockage et à la réponse.

Voir les [quotas HTTP API](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-quotas.html).

## S3 : deux placards séparés

Un **bucket** contient des objets, identifiés par une **clé**. `conversations/abc.json`
est une clé ; le préfixe ressemble à un dossier, mais S3 n'est pas un disque classique.

| Bucket | Contenu | Qui peut y accéder ? |
|---|---|---|
| Mémoire | Un JSON par session | Le rôle de Lambda, sur le préfixe `conversations/` |
| Frontend | HTML, CSS, JS produits par Next.js | CloudFront en lecture via OAC |

Les deux buckets restent privés. Ils ne doivent pas contenir les mêmes données.
Le nom d'un bucket doit être unique mondialement : le suffixe Terraform sert à cela.
On configure le chiffrement SSE-S3 (`AES256`) et on prévoit une expiration des
conversations après 30 jours pour cet exercice.

S3 convient à ce petit atelier. Il ne fournit pas, avec un simple `GetObject` suivi
d'un `PutObject`, une transaction qui fusionne deux conversations concurrentes.
Une écriture peut remplacer l'autre. C'est une limite du modèle pédagogique.

## CloudFront : distribuer les fichiers du site

CloudFront est un CDN : il garde des copies des fichiers près des visiteurs et
leur fournit une URL HTTPS. Il ne lance pas Next.js et n'exécute pas ton backend.
Il faut donc un export **statique** du frontend (`out/`).

L'**Origin Access Control**, ou OAC, permet à CloudFront de signer ses demandes à S3.
La politique du bucket autorise seulement cette distribution. On utilise l'adresse
REST régionale du bucket, pas l'endpoint de site web S3, qui ne convient pas à OAC.
Voir [l'accès privé S3 depuis CloudFront](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html).

Une invalidation demande à CloudFront d'abandonner des copies en cache. Elle devient
utile après avoir remplacé des fichiers du site, surtout `index.html`.

## IAM : les badges d'accès

**Ton identité de déploiement** crée les ressources avec Terraform. **Le rôle de Lambda**
détermine ce que le code peut faire une fois lancé. Ce ne sont pas les mêmes droits.

Une relation de confiance dit « Lambda peut prendre ce rôle ». Une politique de permissions
dit « ce rôle peut lire et écrire ces objets S3 et lire ce secret précis ».
Le SDK AWS obtient automatiquement les identifiants temporaires du rôle dans Lambda.
Tu n'écris aucune clé d'accès AWS dans le code ou dans le package.

La permission `aws_lambda_permission` a encore un autre rôle : elle autorise
**API Gateway à invoquer Lambda**. Donner S3 au rôle ne donne pas cette permission.

## Secrets Manager : le coffre de la clé OpenAI

Il conserve la clé utilisée par Lambda. Terraform crée le contenant et expose son ARN,
c'est-à-dire son identifiant AWS. Tu remplis sa valeur séparément dans la console.
Le backend utilise `GetSecretValue` à l'exécution.

Pourquoi ne pas mettre la clé dans une variable Terraform `sensitive` ? Ce marquage
masque l'affichage ordinaire, mais n'empêche pas la valeur d'entrer dans le fichier
d'état. Le parcours évite de transmettre la valeur secrète à Terraform.
En local, `.env` suffit ; il ne doit ni être commité ni entrer dans le ZIP.

## CloudWatch : les journaux et mesures

Lambda envoie ses logs dans un **log group**, contenant des **log streams**.
La rétention limite combien de temps ils sont conservés. Ici, sept jours suffisent
pour l'apprentissage. Les métriques aident à observer erreurs, durée et invocations.

Les logs API Gateway montrent le statut et le temps de réponse côté entrée HTTP.
Ne pas y mettre le texte des conversations ou la clé OpenAI. `/health` confirme
seulement qu'Express répond ; il ne prouve pas qu'OpenAI ou S3 sont configurés.

## OpenAI : le service qui génère le texte

OpenAI reçoit le contexte du jumeau, quelques messages récents et la question.
L'appel est fait par le backend. Les fichiers personnels incorporés au prompt sont
donc envoyés à ce fournisseur lors des appels réels : choisis leur contenu en conséquence.
La facturation OpenAI est distincte de celle d'AWS.

## CORS, HTTPS et authentification

**HTTPS** protège le transport. **CORS** indique au navigateur quelles origines
peuvent lire les réponses. **L'authentification** identifie l'appelant.
Autoriser seulement ton domaine avec CORS n'empêche pas un appel depuis `curl`.

La cible du Day 2 est une démonstration publique. L'endpoint de consultation de session
reste accessible à qui connaît son UUID. Pour un vrai SaaS, ajouter une authentification
(par exemple un authorizer JWT), vérifier le propriétaire de chaque session et définir
des quotas par utilisateur. Un secret embarqué dans le frontend ne protège pas une API.

## Coûts et périmètre

Lambda facture l'exécution, API Gateway les requêtes, S3 les objets et accès,
CloudFront la distribution, CloudWatch les logs, Secrets Manager les secrets et accès.
Pas de montant mensuel garanti : trafic, région et conditions du compte changent le total.
Avant un déploiement réel, vérifier le [calculateur AWS](https://calculator.aws/) et
configurer une alerte de budget. Une alerte et les limites de débit ne sont pas un
plafond financier automatique.

Pas de VPC, NAT Gateway, EC2, ECR, Route 53 ou certificat ACM personnalisé dans cet
atelier. L'URL CloudFront fournie et l'URL API Gateway suffisent ; un domaine personnel
sera un exercice ultérieur.
