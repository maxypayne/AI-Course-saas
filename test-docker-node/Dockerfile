# Étape 1 : construire le serveur et copier les templates EJS dans dist.
FROM node:24-slim AS builder
WORKDIR /app

COPY package*.json ./
RUN npm ci --loglevel=verbose --registry=https://registry.npmjs.org/

COPY server.js ./
COPY pages ./pages
RUN npm run build

# Étape 2 : exécuter l'application avec ses seules dépendances de production.
FROM node:24-slim AS runtime
WORKDIR /app

# Relie les invocations Lambda au serveur HTTP Express.
COPY --from=public.ecr.aws/awsguru/aws-lambda-adapter:1.1.0 /lambda-adapter /opt/extensions/lambda-adapter

ENV NODE_ENV=production
ENV PORT=3000

COPY package*.json ./
RUN npm i --registry=https://registry.npmjs.org/

COPY --from=builder /app/dist ./dist

EXPOSE 3000

CMD ["node", "dist/server.js"]
