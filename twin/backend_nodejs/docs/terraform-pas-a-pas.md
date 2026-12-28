# Apprendre Terraform en construisant l'infrastructure du Twin

Ce document est un **atelier**, pas une procédure à lancer intégralement maintenant.
Tu as demandé une préparation sans déploiement. Les fichiers de `../terraform`
contiennent un provider, des variables, des valeurs calculées et les TODO T1 à T7.
**Ils ne créent encore aucune ressource AWS.** C'est à toi de compléter les blocs.

Prérequis : terminer N1 à N7 du [guide Node.js](../../../saas/week2/day2-nodejs.md),
comprendre [les services](services-aws.md), disposer d'AWS CLI et d'une identité
autorisée à créer les ressources de cet atelier. Pour la lecture et la validation
locale, aucune clé OpenAI ni connexion à ton compte AWS n'est nécessaire.

## 1. Comprendre les mots avant les commandes

Terraform est déclaratif : tu décris **ce que tu veux obtenir**. Il calcule ensuite
les appels AWS nécessaires. Tu n'écris pas une suite de clics console.

| Terme | Sens dans cet atelier |
|---|---|
| `provider` | Plugin qui sait appeler AWS |
| `resource` | Objet que Terraform crée et gère, comme un bucket |
| `data` | Lecture d'une information existante, sans en devenir propriétaire |
| `variable` | Paramètre d'entrée : région, nom, suffixe |
| `locals` | Valeurs calculées à partir des paramètres |
| `output` | Valeur utile à retrouver : URL API, nom de bucket |
| State / état | Correspondance entre tes adresses Terraform et les vrais objets AWS |
| Plan | Différence calculée entre l'état désiré et l'existant |
| Module | Dossier de fichiers Terraform ; ce dossier constitue le module racine |

Dans `resource "aws_s3_bucket" "memory"`, le type est `aws_s3_bucket` et le nom local
est `memory`. `aws_s3_bucket.memory.id` est une référence à l'objet créé ; `memory`
n'est pas nécessairement son nom réel chez AWS.

Tous les `.tf` du dossier sont lus ensemble : l'ordre alphabétique des fichiers
ne décide pas l'ordre de création. Une référence à une ressource crée normalement
une dépendance implicite. `depends_on` sert aux dépendances que les références
ne peuvent pas exprimer, par exemple attendre l'attachement des droits IAM.

## 2. Initialiser le bon dossier

Depuis la racine `Ai Courses` :

```bash
cd twin/backend_nodejs/terraform
cp terraform.tfvars.example terraform.tfvars
terraform init -backend=false
terraform fmt -recursive
terraform validate
```

Ne remplace pas un `terraform.tfvars` déjà personnalisé. Choisis un `bucket_suffix`
en minuscules, chiffres et tirets, de 3 à 16 caractères. Le nom final doit rester
unique mondialement ; aucun suffixe ne garantit sa disponibilité avant création.

`init` installe les providers et écrit `.terraform.lock.hcl`. `-backend=false`
permet ici de préparer les plugins sans initialiser un backend distant. Le module
utilise pour l'instant l'état local par défaut. Lors du déploiement, lancer `terraform init`.
Garder `.terraform.lock.hcl` dans Git, mais pas `.terraform/`, les `.tfstate`, `.tfplan`
ou le fichier personnel `terraform.tfvars`.

Le provider AWS 6.75.0 déjà présent dans le dépôt a été réutilisé pour les contrôles
locaux. Sur ta machine, un `terraform init` normal utilise le registre et le verrou
fourni. Ne copier aucune clé AWS dans `versions.tf`.

**Point de contrôle** : un `validate` vert confirme la syntaxe et les références,
pas l'existence des ressources ni le bon fonctionnement de l'application. À ce
stade, un plan ne construira rien : les blocs métier sont encore des commentaires.

## 3. Identifier les fichiers et l'ordre des exercices

| Exercice | Fichier | Ce que tu dois produire |
|---|---|---|
| T1 | `storage.tf` | Deux buckets privés, blocage public, chiffrement, expiration mémoire |
| T2 | `iam.tf` | Rôle Lambda et permissions minimales |
| T3 | `secrets.tf` | Contenant Secrets Manager sans valeur secrète dans Terraform |
| T4 | `lambda.tf` | Logs et fonction Lambda utilisant le ZIP |
| T5 | `api.tf` | HTTP API, intégration, routes, stage, permission d'invocation |
| T6 | `frontend.tf` | OAC, distribution CloudFront, politique du bucket frontend |
| T7 | `outputs.tf` | URLs et identifiants pour tester et publier le frontend |

T2 référence des ressources de T3/T4. Il est donc normal qu'une référence soit
inconnue tant que tu n'as pas écrit ces blocs. Termine ce groupe avant d'attendre
un `validate` réussi. Ne remplace pas les références par des ARN copiés à la main
pour contourner cette erreur : les références sont précisément ce qu'on apprend.

## T1 — Construire les deux buckets

Premier bloc complet à écrire dans `storage.tf` :

```hcl
resource "aws_s3_bucket" "memory" {
  bucket        = local.memory_bucket_name
  force_destroy = false
}
```

Ajoute ensuite `aws_s3_bucket.frontend` avec `local.frontend_bucket_name`.
`force_destroy = false` signifie qu'une suppression échouera si le bucket contient
encore des objets : les données ne sont pas effacées implicitement.

Pour **chacun** des deux buckets, créer :

1. `aws_s3_bucket_public_access_block` : `bucket = ...id` et les quatre propriétés
   `block_public_acls`, `block_public_policy`, `ignore_public_acls`,
   `restrict_public_buckets` à `true`.
2. `aws_s3_bucket_server_side_encryption_configuration` : un bloc `rule` contenant
   `apply_server_side_encryption_by_default { sse_algorithm = "AES256" }`.

Pour la mémoire seulement, ajouter `aws_s3_bucket_lifecycle_configuration` :
une règle activée, un `filter` sur `prefix = "conversations/"`, et
`expiration { days = 30 }`. L'expiration est asynchrone, pas une suppression exacte
à la seconde. Pour cet atelier, ne pas activer le versioning ; sinon il faudrait
également gérer l'expiration des anciennes versions.

**Vérifier** : `terraform fmt`, puis `terraform validate`. Tu dois pouvoir expliquer
pourquoi les deux buckets sont privés même si le site sera public via CloudFront.

Référence : [ressource S3 bucket](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/s3_bucket).

## T2 — Donner un rôle à Lambda

Créer `aws_iam_role.lambda`, nom `${local.name}-lambda`.
Son `assume_role_policy` s'écrit avec `jsonencode` :

```hcl
assume_role_policy = jsonencode({
  Version = "2012-10-17"
  Statement = [{
    Effect    = "Allow"
    Principal = { Service = "lambda.amazonaws.com" }
    Action    = "sts:AssumeRole"
  }]
})
```

Cette politique permet au service Lambda d'utiliser le rôle. Elle ne donne aucun
accès S3. Ajoute une `aws_iam_role_policy.runtime`, rattachée au rôle, avec ces
statements séparés dans son `policy = jsonencode(...)` :

| Actions | Ressource | Pourquoi |
|---|---|---|
| `s3:GetObject`, `s3:PutObject` | `${aws_s3_bucket.memory.arn}/conversations/*` | Lire/écrire les messages |
| `s3:ListBucket` | `aws_s3_bucket.memory.arn` | Pouvoir distinguer une clé absente d'un refus |
| `logs:CreateLogStream`, `logs:PutLogEvents` | `${aws_cloudwatch_log_group.lambda.arn}:*` | Écrire les logs dans ce groupe |
| `secretsmanager:GetSecretValue` | `aws_secretsmanager_secret.openai.arn` | Lire uniquement la clé de ce projet |

`ListBucket` s'applique à l'ARN du bucket lui-même, sans `/*`. Ce droit permet
de lister des noms de clés dans ce bucket ; il ne donne pas le droit de lire
leur contenu. Les lectures/écritures d'objets restent limitées à `conversations/*`.

Le groupe de logs est créé par Terraform en T4, donc Lambda n'a pas besoin du droit
`CreateLogGroup`. Le bucket frontend n'apparaît pas dans le rôle : le backend n'a
aucune raison d'écrire le site.

**Vérifier** : expliquer la différence entre le rôle d'exécution et ton identité de
déploiement. Ne pas utiliser `AmazonS3FullAccess` comme raccourci pour cet exercice.

## T3 — Créer le contenant du secret

Créer `aws_secretsmanager_secret.openai` avec :

- `name = "${local.name}/openai-api-key"` ;
- une description ;
- `recovery_window_in_days = 7`, pour garder une période de récupération après suppression.

Ne pas créer de variable `openai_api_key`, ni de `aws_secretsmanager_secret_version`.
Après un futur `apply`, tu iras dans la console Secrets Manager pour définir la
valeur en **texte brut** : la clé seule, sans JSON ni guillemets supplémentaires.

Un secret sans valeur peut être créé correctement ; `/chat` échouera tant que tu ne
l'auras pas rempli. C'est volontaire : Terraform ne manipule pas le contenu secret.
Voir la [gestion des valeurs sensibles](https://developer.hashicorp.com/terraform/language/manage-sensitive-data).

## T4 — Décrire Lambda et ses logs

Depuis `backend_nodejs`, fabriquer d'abord l'archive avec `npm run package:lambda`.
Revenir dans `terraform` ensuite. `filebase64sha256` lit un fichier **local existant**
pendant le plan : il ne lance pas un build à ta place.

Créer `aws_cloudwatch_log_group.lambda` :

- `name = "/aws/lambda/${local.name}-api"` ;
- `retention_in_days = 7`.

Créer `aws_lambda_function.api` avec les champs suivants :

| Champ | Valeur |
|---|---|
| `function_name` | `"${local.name}-api"` |
| `role` | `aws_iam_role.lambda.arn` |
| `runtime` | `"nodejs22.x"` |
| `handler` | `"index.handler"` |
| `filename` | `local.lambda_zip_path` |
| `source_code_hash` | `filebase64sha256(local.lambda_zip_path)` |
| `architectures` | `["x86_64"]` |
| `memory_size` | `256` |
| `timeout` | `30` |
| `depends_on` | `[aws_iam_role_policy.runtime, aws_cloudwatch_log_group.lambda]` |

Dans `environment { variables = { ... } }`, fournir :

```hcl
USE_S3            = "true"
S3_BUCKET         = aws_s3_bucket.memory.id
DATA_DIR          = "./data"
OPENAI_MODEL      = var.openai_model
OPENAI_SECRET_ARN = aws_secretsmanager_secret.openai.arn
NODE_ENV          = "production"
```

Ne pas définir `AWS_REGION` : Lambda la fournit. Ne pas mettre la clé OpenAI ici.
Pas de `vpc_config` pour cet atelier : Lambda a besoin de joindre OpenAI sur Internet
et ne dépend d'aucune base privée. Une VPC ajoutée sans sortie Internet casserait cet accès.

**Vérifier** : l'archive existe et contient `index.cjs` à la racine ; les références
IAM/secret/logs sont résolues. Le ZIP n'est pas publié sur AWS par sa création locale.

## T5 — Mettre une HTTP API devant Express

Créer `aws_apigatewayv2_api.http` avec `name = "${local.name}-http"` et
`protocol_type = "HTTP"`. Son bloc `cors_configuration` contient :

- `allow_origins = [var.local_frontend_origin]` pour commencer ;
- `allow_methods = ["GET", "POST", "OPTIONS"]` ;
- `allow_headers = ["content-type"]` ;
- `max_age = 300`.

Créer `aws_apigatewayv2_integration.lambda` :

```hcl
api_id                 = aws_apigatewayv2_api.http.id
integration_type       = "AWS_PROXY"
integration_uri        = aws_lambda_function.api.invoke_arn
integration_method     = "POST"
payload_format_version = "2.0"
timeout_milliseconds   = 30000
```

`POST` ici décrit l'invocation de Lambda. Tes routes publiques peuvent tout à fait
être des `GET`.

Créer quatre `aws_apigatewayv2_route`, ou une seule ressource avec `for_each` sur
un `toset([...])`. Les `route_key` sont exactement :

```text
GET /
GET /health
POST /chat
GET /conversation/{sessionId}
```

Chaque route reçoit `api_id` et
`target = "integrations/${aws_apigatewayv2_integration.lambda.id}"`.
Le format `{sessionId}` est celui de Gateway ; `:sessionId` est celui d'Express.
Avec CORS configuré au niveau HTTP API, Gateway répond aux prérequêtes OPTIONS :
ne pas ajouter un second système CORS dans Lambda. `app.ts` s'en charge déjà.

Créer `aws_apigatewayv2_stage.live` : `name = "$default"`, `auto_deploy = true`,
`api_id`, puis `default_route_settings` avec `throttling_burst_limit = 5` et
`throttling_rate_limit = 2`. Ce sont des valeurs d'exercice, des limites de débit
approximatives et non un plafond de dépense.

Créer un groupe CloudWatch séparé pour les accès API, rétention sept jours.
Dans `access_log_settings`, renseigner son ARN comme `destination_arn` et utiliser
`jsonencode` pour un `format` minimal :

```hcl
format = jsonencode({
  requestId = "$context.requestId"
  route     = "$context.routeKey"
  status    = "$context.status"
})
```

Enfin créer `aws_lambda_permission.api` : `action = "lambda:InvokeFunction"`,
`function_name = aws_lambda_function.api.function_name`,
`principal = "apigateway.amazonaws.com"`, et
`source_arn = "${aws_apigatewayv2_api.http.execution_arn}/*/*"`.
Cette permission est limitée à cette API ; sans elle, le routage peut exister
alors que Lambda refuse l'invocation.

**Décision pédagogique explicite** : ces routes reproduisent la démo publique du
Day 2, sans authentification. CORS n'empêche pas des appels depuis un autre outil.
Ne déploie pas de données de conversation confidentielles. Une étape SaaS ultérieure
devra ajouter JWT et contrôle du propriétaire de session, pas simplement un UUID.

Références : [intégration HTTP API](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/apigatewayv2_integration)
et [stage](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/apigatewayv2_stage).

## T6 — Distribuer le frontend avec CloudFront

Créer `aws_cloudfront_origin_access_control.frontend` avec un nom propre au projet,
`origin_access_control_origin_type = "s3"`, `signing_behavior = "always"` et
`signing_protocol = "sigv4"`.

Créer `aws_cloudfront_distribution.frontend`. Champs à assembler :

| Bloc/champ | Contenu |
|---|---|
| `enabled` | `true` |
| `default_root_object` | `"index.html"` |
| `price_class` | `"PriceClass_100"` |
| `origin.domain_name` | `aws_s3_bucket.frontend.bucket_regional_domain_name` |
| `origin.origin_id` | `"frontend-s3"` |
| `origin.origin_access_control_id` | ID de l'OAC |
| `default_cache_behavior.target_origin_id` | `"frontend-s3"` |
| `default_cache_behavior.viewer_protocol_policy` | `"redirect-to-https"` |
| `default_cache_behavior.allowed_methods` | `["GET", "HEAD"]` |
| `default_cache_behavior.cached_methods` | `["GET", "HEAD"]` |
| `default_cache_behavior.compress` | `true` |
| `restrictions.geo_restriction.restriction_type` | `"none"` |
| `viewer_certificate.cloudfront_default_certificate` | `true` |

Pour le cache, récupérer la politique gérée avec
`data "aws_cloudfront_cache_policy" "optimized" { name = "Managed-CachingOptimized" }`,
puis référencer son ID dans `default_cache_behavior.cache_policy_id`.

Créer une `aws_s3_bucket_policy.frontend` avec une policy `jsonencode` : autoriser
`s3:GetObject` sur `${aws_s3_bucket.frontend.arn}/*`, principal
`{ Service = "cloudfront.amazonaws.com" }`, et condition
`StringEquals = { "AWS:SourceArn" = aws_cloudfront_distribution.frontend.arn }`.
Le blocage public S3 reste activé : cette politique autorise un service et une
distribution précis, pas le public.

Revenir au CORS de T5 et ajouter
`"https://${aws_cloudfront_distribution.frontend.domain_name}"` à `allow_origins`.
Pas de slash final. Cette référence ne crée pas de cycle : CloudFront dépend du
bucket frontend, pas de l'HTTP API dans cette architecture.

Le frontend actuel n'a qu'une route principale. `default_root_object` couvre `/`.
Si tu ajoutes `/about/` plus tard, il faudra une réécriture vers `/about/index.html`
(par exemple avec une CloudFront Function) : S3 REST ne résout pas les index de
sous-dossiers. Ne convertir pas toutes les erreurs en réponses 200 pour le cacher.

**Vérifier** : aucun endpoint S3 de type website, aucun `Principal = "*"` accordant
la lecture publique, et aucun certificat personnalisé requis pour l'URL CloudFront.
Voir [la distribution Terraform](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/cloudfront_distribution).

## T7 — Exposer les résultats

Dans `outputs.tf`, décommenter les sorties une fois les ressources correspondantes
créées. Les noms suggérés sont utilisés dans les commandes ci-dessous :
`api_url`, `frontend_url`, `frontend_bucket`, `memory_bucket`, `distribution_id`,
`openai_secret_arn`, `lambda_name`.

Un ARN de secret n'est pas sa valeur. Aucun output ne doit retourner la clé OpenAI.

## 4. Quand tu voudras réellement déployer

La préparation de cet atelier s'arrête avant cette section. Les commandes suivantes
sont pour ton futur déploiement volontaire, après les exercices.

### A. Choisir et vérifier l'identité AWS

Privilégier un profil AWS avec des identifiants temporaires, par exemple IAM Identity
Center/SSO si ton compte le propose. Utiliser un profil existant adapté à ton compte :

```bash
export AWS_PROFILE=ton-profil
aws sso login --profile "$AWS_PROFILE"   # Seulement si ce profil utilise SSO.
aws sts get-caller-identity
```

Vérifier le compte affiché avant toute création. Ne pas utiliser le compte root.
Une identité d'apprentissage doit avoir les droits de déploiement nécessaires
(S3, Lambda, API Gateway, CloudFront, CloudWatch Logs, Secrets Manager, gestion du
rôle et `iam:PassRole` limité à ce rôle). Le rôle d'exécution T2 ne suffit pas à
déployer. Sur un compte géré, ces droits viennent de l'administrateur du compte.

### B. Construire, planifier, lire, appliquer

Depuis `twin/backend_nodejs` :

```bash
npm test
npm run package:lambda
cd terraform
terraform init
terraform fmt -check
terraform validate
terraform plan -out=dev.tfplan
terraform show dev.tfplan
```

Lire chaque `+` (création), `~` (modification), `-` (suppression) et `-/+`
(remplacement). Vérifier région, noms, buckets privés, périmètre IAM, secrets
et rétention. Un plan peut lire AWS et nécessite donc un accès au compte ; il ne
crée pas les ressources déclarées.

Seulement après cette revue, si tu veux créer les ressources :

```bash
terraform apply dev.tfplan
```

**Attention au comportement** : appliquer un fichier de plan enregistré ne demande
pas une seconde confirmation interactive. La lecture du plan précédent est ton
étape de décision. Ne pas réutiliser un vieux plan après avoir changé les fichiers.

Remplir ensuite le secret dans Secrets Manager avec la clé comme texte brut.
Conserver `.tfstate` même si `apply` échoue partiellement : Terraform y enregistre
ce qui a déjà été créé et peut reprendre au plan suivant.

### C. Tester l'API avant de publier le frontend

Toujours depuis `terraform` :

```bash
TWIN_API_URL=$(terraform output -raw api_url)
curl "$TWIN_API_URL/health"
curl "$TWIN_API_URL/chat" \
  -H 'Content-Type: application/json' \
  -d '{"message":"Bonjour, présente-toi brièvement."}'
aws logs tail "/aws/lambda/$(terraform output -raw lambda_name)" \
  --since 10m --region eu-west-3
```

Le premier appel ne teste que la vie de l'application. Le second teste vraiment
le secret, OpenAI et S3, et peut être facturé. Reprendre le `session_id` reçu pour
une seconde question et vérifier l'objet `conversations/<UUID>.json` dans S3.

### D. Publier le frontend statique

Faire d'abord les modifications Next.js de la partie 5 du guide Node.js. Puis,
depuis `twin/backend_nodejs/terraform` :

```bash
TWIN_API_URL=$(terraform output -raw api_url)
TWIN_FRONTEND_BUCKET=$(terraform output -raw frontend_bucket)
TWIN_DISTRIBUTION_ID=$(terraform output -raw distribution_id)
cd ../../frontend
NEXT_PUBLIC_API_URL="$TWIN_API_URL" npm run build
test -f out/index.html
aws s3 sync out/ "s3://$TWIN_FRONTEND_BUCKET/" --region eu-west-3
aws cloudfront create-invalidation --distribution-id "$TWIN_DISTRIBUTION_ID" --paths '/*'
```

Le premier transfert n'utilise pas `--delete`. Lors d'une mise à jour, les anciens
fichiers resteront présents ; si tu veux les nettoyer, examiner d'abord un
`aws s3 sync ... --delete --dryrun` ciblé uniquement sur ce bucket frontend.

Terraform gère ici l'infrastructure, et AWS CLI transfère les fichiers du site.
Ce partage est volontaire : pas un `aws_s3_object` Terraform par fichier généré.
Ouvrir l'URL donnée par `frontend_url`, tester le chat puis les logs.

## 5. Mettre à jour et comprendre l'état

Après une modification backend ou de profil : reconstruire le ZIP, faire un nouveau
`plan`, puis appliquer ce plan après revue. `source_code_hash` fait détecter le changement.
Si tu modifies les données sans refaire le ZIP, Lambda conservera l'ancien contexte.

Après une modification frontend : refaire le build avec l'URL API, transférer puis
invalider le cache. Après une modification `.tf` : `fmt`, `validate`, `plan`, revue, `apply`.

Ne pas modifier à la fois une ressource dans la console et dans Terraform sans
comprendre l'écart : le plan peut vouloir annuler la modification manuelle.
Les ressources préexistantes ne sont pas automatiquement adoptées par Terraform.
Utiliser d'autres noms pour cet atelier ; l'import est un sujet distinct.

Le **state local** convient à un exercice en solo. Il peut contenir des informations
sensibles : ne pas le commiter, le partager publiquement ou le supprimer pour
« repartir à zéro ». Une suppression du state ne supprime pas les ressources AWS.
Pour travailler en équipe, prévoir ensuite un backend d'état S3 privé, chiffré,
versionné et verrouillé (`use_lockfile`), créé par une configuration d'amorçage
séparée. Ne pas réutiliser le bucket de conversations comme stockage de state.

## 6. Nettoyer quand l'atelier est terminé

La destruction est une action distincte. Sauvegarder d'abord les données souhaitées.
Depuis le dossier Terraform de **cet** atelier, vérifier le profil et l'état :

```bash
aws sts get-caller-identity
terraform state list
terraform plan -destroy -out=destroy.tfplan
terraform show destroy.tfplan
```

Les buckets ayant `force_destroy=false`, vider manuellement dans la console **les
deux buckets exacts de cet atelier**, après vérification des noms et sauvegarde.
Si tu as activé le versioning en dehors du parcours, supprimer aussi les versions
et marqueurs de suppression avant la destruction du bucket.

Seulement après avoir relu les suppressions et choisi de les exécuter :

```bash
terraform apply destroy.tfplan
```

CloudFront peut prendre du temps à se désactiver et à être supprimé. Secrets Manager
garde sa fenêtre de récupération de sept jours : un secret supprimé reste planifié
pour suppression, et son nom peut ne pas être réutilisable immédiatement.
Ne supprimer le state qu'après avoir compris et vérifié la fin du nettoyage.

## 7. Critères pour te corriger toi-même

- Tu peux expliquer chaque ressource sans lire son code.
- `validate` réussit avec tous les TODO Terraform remplacés par des blocs.
- Aucun secret, ZIP ou state n'est suivi dans Git ; le lockfile l'est.
- Les permissions runtime portent sur le bucket mémoire, son préfixe, un secret et les logs.
- L'API peut appeler Lambda grâce à une permission d'invocation explicite.
- CloudFront peut lire les objets, mais S3 refuse leur lecture anonyme directe.
- Le plan final est cohérent avec le schéma des services.
- Un chat réel conserve la conversation et les logs ne contiennent pas son texte.

Tu peux me demander une revue d'un seul exercice, par exemple « vérifie T2 sans
écrire T3 à ma place ». Le squelette est conçu pour avancer de cette manière.
