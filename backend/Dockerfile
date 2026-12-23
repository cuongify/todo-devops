# Get base image, node 18 slim
FROM node:24-alpine

# Thu muc lam viec
WORKDIR /app

# Copy cac dependency
COPY package*.json ./

# Cai dat thu vien bo qua cac thu vien o dev mode
RUN npm install --omit=dev

COPY . .

ENV NODE_ENV=production

EXPOSE 8000

CMD ["node", "server.js"]

## ** builde docker voi ten la todo-backen
## ** builde docker voi nhan tag la v0.1
# docker build -t todo-backend:v0.1 .
