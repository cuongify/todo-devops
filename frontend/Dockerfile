# Stage 1 build
FROM node:24-alpine as build

WORKDIR /app

COPY package*.json .

RUN npm install

COPY . .

ENV CI=false

RUN npm run build

# stage 2 server bang nginx
FROM nginx:1.25-alpine

WORKDIR /app

COPY nginx.conf /etc/nginx/conf.d/default.conf

COPY --from=build /app/build /usr/share/nginx/html

# docker build -t todo-frontend:v0.1 ./frontend
# docker images | grep todo-