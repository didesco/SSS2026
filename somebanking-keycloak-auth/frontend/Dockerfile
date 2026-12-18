FROM node:20-alpine AS builder
WORKDIR /app
RUN apk add --no-cache git && \
    git clone --branch develop --single-branch https://github.com/mmenapace/SomeBankingApp.git /repo && \
    cp -r /repo/frontend/* /app/ && \
    rm -rf /repo
RUN find src -type f -exec sed -i 's|http://127.0.0.1:8000|/api|g; s|http://localhost:8000|/api|g' {} +
RUN npm ci && npm run build
RUN mkdir -p /app/out && cp -r "$(dirname "$(find /app/dist -name "index.html" | head -n 1)")"/* /app/out/

FROM nginx:alpine
COPY --from=builder /app/out /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
