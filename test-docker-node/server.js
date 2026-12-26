require('dotenv').config({ quiet: true });

const express = require('express');
const path = require('node:path');

const app = express();
const port = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'pages'));

// Première route : génère le HTML à partir du template EJS.
app.get('/', (req, res) => {
  res.render('index', { secretKey: process.env.SECRET_KEY || 'SECRET_KEY non définie' });
});

// Deuxième route : renvoie un contenu différent pour illustrer le routing.
app.get('/autre', (req, res) => {
  res.send(`<!DOCTYPE html>
<html lang="fr">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Une autre route</title>
  </head>
  <body>
    <h1>Bienvenue sur la deuxième route !</h1>
    <p>Cette page est générée directement par Express depuis la route /autre.</p>
    <a href="/">Retour au Lorem ipsum</a>
  </body>
</html>`);
});

app.listen(port, () => {
  console.log(`Serveur disponible sur http://localhost:${port}`);
});
