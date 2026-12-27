FROM node:22-bookworm-slim AS node
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM python:3.12-slim-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends libegl1 libgl1 libgomp1 libx11-6 && rm -rf /var/lib/apt/lists/*
COPY --from=node /usr/local/bin/node /usr/local/bin/node
WORKDIR /app
COPY reconstruction/requirements.txt reconstruction/
RUN pip install --no-cache-dir -r reconstruction/requirements.txt
COPY --from=node /app/node_modules node_modules
COPY package.json ./
COPY serveur serveur
COPY public public
COPY demo demo
COPY reconstruction reconstruction
RUN useradd -m volumenu && mkdir -p /donnees && chown volumenu /donnees
# numba garde ici le code compilé : le premier calcul prend 10 s de plus, pas les suivants
ENV NODE_ENV=production DONNEES=/donnees PYTHON=/usr/local/bin/python NUMBA_CACHE_DIR=/tmp/numba
USER volumenu
VOLUME /donnees
EXPOSE 3000
CMD ["node", "--disable-warning=ExperimentalWarning", "serveur/index.js"]
