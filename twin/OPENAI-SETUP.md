# Utiliser OpenAI pour le twin

Le backend utilise l'API Responses d'OpenAI avec `gpt-4o-mini` par défaut.
Le frontend et la mémoire S3 conservent le même fonctionnement.
Le contexte et les messages du chat sont envoyés à OpenAI ; `store=False`
désactive le stockage des réponses par l'API, sans remplacer les politiques
de conservation de données applicables à ton compte OpenAI.

## En local

La clé existante dans `backend/.env` est conservée. Le modèle est configurable :

```dotenv
OPENAI_API_KEY=<ta clé API OpenAI>
OPENAI_MODEL=gpt-4o-mini
```

La clé ne doit pas être partagée dans le chat, le frontend ou Git.
La facturation de l'API est distincte de celle de ChatGPT ; vérifier l'accès
au modèle et le solde/la facturation sur la plateforme API OpenAI.

```bash
cd backend
uv sync
uv run python server.py
```

## Sur AWS

Terraform crée le secret **twin-dev-openai-api-key** (pour l'environnement dev)
et autorise uniquement sa lecture au rôle Lambda. La valeur de la clé reste
hors du code, du ZIP et du state Terraform. L'ancienne politique d'accès
Bedrock sera détachée lors de l'application du plan.

1. Utiliser des identifiants AWS valides et démarrer Docker.
2. Depuis `twin`, reconstruire le package si le code a changé :

   ```bash
   export AWS_PROFILE=twin
   aws sts get-caller-identity
   cd backend
   uv run deploy.py
   cd ../terraform
   terraform init
   terraform workspace list
   ```

3. Sélectionner le workspace du déploiement existant (normalement `dev`),
   examiner puis appliquer le plan :

   ```bash
   terraform workspace select dev
   terraform plan -out=openai.tfplan
   terraform apply openai.tfplan
   ```

   L'identité de déploiement doit pouvoir gérer le secret et la politique IAM
   du rôle. Si le secret du même nom existe déjà, l'importer dans Terraform
   plutôt que le supprimer. Le frontend n'a pas besoin d'être redéployé.

4. Dans **AWS Secrets Manager**, région **Paris**, ouvrir
   **twin-dev-openai-api-key** puis définir sa valeur via **Retrieve secret
   value / Set secret value / Edit**, selon le bouton affiché. Utiliser
   soit la clé seule en texte brut, soit le format clé/valeur :

   ```json
   {"OPENAI_API_KEY": "<ta clé API OpenAI>"}
   ```

   Il faut renseigner le secret après sa création par Terraform. Tant qu'il
   n'a pas de valeur, `/chat` échoue ; `/health` reste accessible. Ne pas
   enregistrer la clé dans `terraform.tfvars`.

5. Vérifier `/health`, puis envoyer un message sur le site. `/health` affiche
   `ai_provider: openai` et `openai_model: gpt-4o-mini` sans appel payant.
   `/chat` effectue un appel OpenAI et vérifie aussi la mémoire S3.

   ```bash
   aws logs tail /aws/lambda/twin-dev-api --since 15m --region eu-west-3 --profile twin
   ```

Le client conserve la clé en cache dans chaque instance Lambda. Après une
rotation ultérieure, redémarrer les instances par une mise à jour de la
configuration Lambda ou un redéploiement.

Les instructions Bedrock de `week2/day3*.md` restent des documents de cours
historiques ; elles ne décrivent plus le fournisseur actif du projet.

Références : [API Responses](https://developers.openai.com/api/docs/guides/text),
[facturation API](https://help.openai.com/en/articles/9039756-billing-settings-in-chatgpt-vs-platform).
