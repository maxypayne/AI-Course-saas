# test-docker-node

Exemple de routing Node.js / Express.

Depuis ce dossier, avec Node.js 18 ou supérieur :

```sh
npm install
npm start
```

- http://localhost:3000/ : rend `pages/index.ejs` avec un bloc de Lorem ipsum et la variable `SECRET_KEY`.
- http://localhost:3000/autre : affiche un autre contenu généré dans `server.js`.

Les liens permettent de naviguer entre les deux routes.

Pour redémarrer automatiquement le serveur lors des modifications du code :

```sh
npm run dev
```

Le port peut être modifié avec la variable d'environnement `PORT`.

Pour préparer et démarrer la version de production :

```sh
npm run build
npm run start:prod
```

Le build utilise esbuild pour générer `dist/server.js` et copie les templates dans
`dist/pages/`. Les dépendances restent dans
`node_modules/` et doivent être installées pour lancer cette version.

Avec Docker, le build est exécuté pendant la construction de l'image :

Le Dockerfile utilise deux étapes : `builder` génère `dist/` avec esbuild,
puis `runtime` installe uniquement les dépendances de production et récupère
`dist/`. L'image finale contient également Lambda Web Adapter.

```sh
docker build -t test-docker-node .
docker run --rm -p 3000:3000 test-docker-node
```

Pour afficher une valeur de démonstration, créez un fichier `.env` contenant
`SECRET_KEY=valeur-de-demo`. Cette valeur sera visible par les visiteurs de la page.
`dotenv` charge automatiquement `.env` depuis le dossier courant au démarrage :

```sh
npm start
```

Avec Docker, injectez les variables au lancement du conteneur :

```sh
docker run --rm --env-file .env -p 4201:3000 test-docker-node
```

Pour AWS Lambda, le Dockerfile inclut Lambda Web Adapter : il transmet les
invocations à Express sur le port défini par `PORT` (3000 par défaut), puis renvoie
le corps et les en-têtes HTTP. Aucun handler supplémentaire n'est nécessaire.
La Function URL doit utiliser le mode `BUFFERED`, comme l'adaptateur.

Construisez une image pour une seule architecture, correspondant à celle de la
fonction (`linux/amd64` pour x86_64, `linux/arm64` pour arm64), avec
`--provenance=false --sbom=false`. Après l'envoi vers ECR, redéployez la nouvelle
image dans Lambda : déplacer le tag `latest` ne met pas la fonction à jour.

Configurez la valeur de démonstration `SECRET_KEY` dans les variables
d'environnement Lambda. Le fichier `.env` reste exclu de l'image.
