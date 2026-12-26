# Node installe les dépendances et compile Angular.
FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json .npmrc ./
RUN npm ci --loglevel="verbose"
COPY . .
RUN npm run build

# L’image finale contient Nginx et les fichiers compilés.
FROM nginx:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist/angular-test/browser /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
