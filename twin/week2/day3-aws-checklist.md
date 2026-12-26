# Day 3 — étapes AWS pour ce projet

La migration locale utilise `global.amazon.nova-2-lite-v1:0` via Converse.
Le point d'entrée Bedrock et Lambda sont configurés à Paris (`eu-west-3`).
`DEFAULT_AWS_REGION` permet de changer uniquement la région Bedrock.
Le profil `global.` peut traiter les requêtes hors d'Europe. Pour rester dans
la géographie européenne, utiliser `eu.amazon.nova-2-lite-v1:0` dans
`terraform/terraform.tfvars` et les fichiers `.env` locaux.

## 1. Vérifier l'identité AWS

Le dernier contrôle du profil `twin` a renvoyé un jeton invalide.
Pour un utilisateur IAM avec des clés permanentes, configurer ses clés valides :

```bash
aws configure --profile twin
unset AWS_ACCESS_KEY_ID AWS_SECRET_ACCESS_KEY AWS_SESSION_TOKEN
export AWS_PROFILE=twin
aws sts get-caller-identity
```

Vérifier le compte et l'ARN avant de déployer. Avec IAM Identity Center,
renouveler plutôt la connexion avec `aws sso login --profile twin`.
Ne pas copier de clés dans Terraform, le code ou les variables Lambda :
Lambda utilise son rôle d'exécution.

## 2. Vérifier les permissions

Utiliser une identité administratrice autorisée pour gérer IAM ; le compte
root demandé par l'ancien passage du cours n'est pas nécessaire.

Dans **Lambda → twin-dev-api → Configuration → Permissions**, ouvrir
le rôle `twin-dev-lambda-role`.

La configuration Terraform du projet attache déjà :

- `AWSLambdaBasicExecutionRole` pour les logs ;
- `AmazonBedrockFullAccess` pour Bedrock ;
- `AmazonS3FullAccess` pour la mémoire.

Ces politiques sont larges et correspondent au montage du cours. Vérifier
qu'elles sont réellement attachées au rôle déployé. Ne pas les attacher à
l'utilisateur en pensant que cela donne des droits à Lambda.
Une politique personnalisée plus restrictive doit autoriser `bedrock:InvokeModel`
sur le profil d'inférence et ses modèles de destination.

Pour déployer avec Terraform, l'identité locale doit aussi pouvoir gérer les
ressources du projet, notamment créer/modifier les rôles, attacher leurs politiques
et passer le rôle Lambda (`iam:PassRole`). `IAMReadOnlyAccess` seul ne suffit pas
et explique l'erreur `iam:CreateRole` rencontrée précédemment. Faire accorder
ces droits sur les ressources `twin-dev-*` par l'administrateur du compte.

## 3. Vérifier Bedrock

Dans la console **Amazon Bedrock**, région **Paris**, ouvrir le catalogue et
tester **Amazon Nova 2 Lite** dans le playground avec l'inférence globale.
Cela teste les droits de l'utilisateur de la console, pas ceux du rôle Lambda.

Les anciennes instructions « Request model access » ne sont pas une étape
systématique pour Nova. En cas de quota insuffisant, consulter **Service Quotas
→ Amazon Bedrock** dans la région du client Bedrock. Si une stratégie AWS
Organizations interdit les régions de destination, demander à l'administrateur
de vérifier les restrictions de l'inférence interrégionale.

## 4. Déployer le package et la configuration

Le projet utilise déjà Terraform : préférer ce chemin aux mises à jour manuelles
de la console, qui risquent d'être remplacées au prochain `apply`.

Depuis `twin`, avec Docker démarré, reconstruire le ZIP si le code a changé :

```bash
cd backend
uv run deploy.py
cd ../terraform
terraform init
terraform workspace list
```

Sélectionner le workspace qui contient le déploiement existant. Le script
`scripts/deploy.sh dev twin` utilise `dev` ; ne pas créer un workspace vide
si les ressources existantes sont dans un autre workspace.

```bash
terraform workspace select dev
terraform plan -out=day3.tfplan
# Vérifier le plan, en particulier le compte, la Lambda et toute suppression.
terraform apply day3.tfplan
```

Le plan doit mettre à jour le code Lambda et ses variables :

```text
BEDROCK_MODEL_ID=global.amazon.nova-2-lite-v1:0
DEFAULT_AWS_REGION=eu-west-3
USE_S3=true
S3_BUCKET=<bucket mémoire existant>
CORS_ORIGINS=<URL CloudFront existante>
```

Le frontend n'a pas besoin d'être reconstruit pour cette migration backend.
Ne pas remplacer toutes les variables dans la console par les seules variables
Bedrock : S3 et CORS restent nécessaires. `OPENAI_API_KEY` n'est plus utilisée.

## 5. Tester après déploiement

```bash
curl -sS https://uqxh8cy4w0.execute-api.eu-west-3.amazonaws.com/health
curl -sS -X POST \
  https://uqxh8cy4w0.execute-api.eu-west-3.amazonaws.com/chat \
  -H 'Content-Type: application/json' \
  -d '{"message":"Bonjour, présente-toi en une phrase."}'
```

`/health` doit afficher le modèle et la région ; il ne fait pas d'inférence.
Seul `/chat` vérifie réellement Bedrock et la sauvegarde S3. Tester ensuite
une conversation sur le site CloudFront.

En cas d'erreur :

```bash
aws logs tail /aws/lambda/twin-dev-api \
  --since 15m --region eu-west-3 --profile twin
```

- 403 : droits Bedrock du rôle Lambda, accès au modèle ou restriction Organizations.
- 400 : requête, identifiant du modèle ou région incompatible ; lire les logs.
- 429 : quota Bedrock ou limitation API Gateway.
- 503 : indisponibilité Bedrock temporaire.
- 500 : regarder la trace CloudWatch, notamment S3 et le démarrage Lambda.

## 6. Monitoring et budget

Dans CloudWatch à Paris, consulter le groupe `/aws/lambda/twin-dev-api` et les
métriques Lambda `Invocations`, `Duration`, `Errors`, `Throttles`.
Les erreurs HTTP gérées par FastAPI ne font pas forcément augmenter `Lambda Errors` :
consulter aussi les logs et les erreurs API Gateway.

Consulter les métriques `AWS/Bedrock` : `Invocations`, `InvocationLatency`,
`InputTokenCount`, `OutputTokenCount`. Le tableau de bord du cours est optionnel.
Utiliser des droits CloudWatch en lecture pour consulter ; des droits d'écriture
supplémentaires sont nécessaires pour créer un tableau de bord.

Dans **Billing → Budgets**, créer si souhaité un budget mensuel (le cours propose
10 USD) et une notification à 80 % vers ton email. Une alerte de budget ne bloque
pas automatiquement les dépenses. Examiner aussi Cost Explorer après utilisation.
DynamoDB n'est pas nécessaire pour Day 3 : la mémoire actuelle utilise S3.

## Références vérifiées

- [Nova 2 Lite : profils, régions et capacités](https://docs.aws.amazon.com/bedrock/latest/userguide/model-card-amazon-nova-2-lite.html)
- [Accès aux modèles Bedrock](https://docs.aws.amazon.com/bedrock/latest/userguide/model-access.html)
- [Permissions des profils d'inférence](https://docs.aws.amazon.com/bedrock/latest/userguide/inference-profiles-prereq.html)

Les accès et quotas propres au compte restent à vérifier avec des identifiants
valides. Les modifications locales ne constituent pas un déploiement AWS.
