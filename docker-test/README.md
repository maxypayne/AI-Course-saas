# Angular Test

Petite application Angular sans SSR avec un compteur interactif.

## Développement

Depuis ce dossier :

```bash
npm ci
npm start
```

Ouvrir http://localhost:4200. Les modifications du code sont automatiquement prises en compte.

## Build de production

```bash
npm run build
```

Les fichiers statiques sont générés dans `dist/angular-test/browser/`.

## Docker : Node → build → Nginx

```bash
docker compose up --build -d
```

Ouvrir http://localhost:8080. Docker installe les dépendances et compile Angular dans une première étape Node. Il copie ensuite uniquement les fichiers compilés dans l’image finale Nginx.

Après une modification, relancer la même commande pour reconstruire et recréer le container.

Pour arrêter :

```bash
docker compose down
```

Sans Compose :

```bash
docker build -t angular-test .
docker run --rm -p 8080:80 angular-test
```
