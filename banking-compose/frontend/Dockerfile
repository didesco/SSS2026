FROM node:20-alpine AS builder

WORKDIR /repo
RUN apk add --no-cache git && git clone -b main https://github.com/andreacasu7826/SSS2026.git .

WORKDIR /repo/frontend
RUN find src -type f -exec sed -i 's|http://127.0.0.1:8000|/api|g; s|http://localhost:8000|/api|g' {} +
RUN npm install && npm run build
RUN mkdir -p /repo/frontend/out && cp -r "$(dirname "$(find /repo/frontend/dist -name index.html | head -n 1)")"/* /repo/frontend/out/

FROM nginx:alpine

COPY --from=builder /repo/frontend/out /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
