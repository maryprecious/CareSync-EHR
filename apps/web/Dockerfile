FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json tsconfig.base.json ./
COPY packages/shared/package.json packages/shared/tsconfig.json ./packages/shared/
COPY apps/web/package.json apps/web/tsconfig.json ./apps/web/

RUN npm install --workspace=@caresync/shared --workspace=@caresync/web

COPY packages/shared/src ./packages/shared/src
COPY apps/web ./apps/web

RUN npm --workspace=@caresync/shared run build
RUN npm --workspace=@caresync/web run build

FROM nginx:1.27-alpine
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80

