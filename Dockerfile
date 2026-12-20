# Taz Fitness - static Next.js export served by nginx over plain HTTP (port 80).
#
# The app is a browser-only build: no server code, no API keys, no database. The
# container only serves files, which is why the runtime image is nginx and not Node.
#
# Base path: the GitHub Pages build sets NEXT_PUBLIC_BASE_PATH=/taz-fitness. A SoloHost
# install runs on http://127.0.0.1:<port>, so the image must serve from the root. The
# build stage below pins it empty on purpose; do not pass a base path in.

# ---------- build ----------
FROM node:22-alpine AS build

WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# Deterministic install from the lockfile.
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
ENV NEXT_PUBLIC_BASE_PATH=""
RUN npm run build && test -f out/index.html

# ---------- runtime ----------
# Pinned to the same nginx stable line as the Taz Trading image, so both apps in
# Pi Desktop behave the same way.
FROM nginx:1.30.9-alpine

# The version the image reports about itself. The publish workflow passes the release
# version (for example 1.0.0). A plain local build says "dev", so an unversioned build
# never claims to be a published release.
ARG APP_VERSION=dev

LABEL org.opencontainers.image.title="Taz Fitness" \
      org.opencontainers.image.description="Training plans with the reason for every choice. Rule-based coach, no account, no server." \
      org.opencontainers.image.source="https://github.com/mtzyousif/taz-fitness" \
      org.opencontainers.image.version="${APP_VERSION}"

# Pi Desktop embeds this app in a webview. The stock nginx config sends no
# X-Frame-Options and no Content-Security-Policy, so the embed keeps working.
# Do not add framing headers here.
COPY --from=build /app/out /usr/share/nginx/html

EXPOSE 80
