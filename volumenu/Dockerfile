FROM node:22-bookworm-slim AS node
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

FROM ubuntu:24.04
RUN apt-get update && apt-get install -y --no-install-recommends \
      ca-certificates python3.12 python3.12-venv libstdc++6 libegl1 libgl1 libgomp1 libx11-6 libusb-1.0-0 \
    && rm -rf /var/lib/apt/lists/*
COPY --from=node /usr/local/bin/node /usr/local/bin/node
WORKDIR /app
COPY reconstruction/requirements.txt reconstruction/
RUN python3.12 -m venv /opt/python && /opt/python/bin/pip install --no-cache-dir -r reconstruction/requirements.txt
# une bibliothèque système oubliée doit bloquer la construction, pas le premier plat
RUN /opt/python/bin/python -c "import cv2, numba, open3d, PIL, pycolmap, trimesh, xatlas"
COPY --from=node /app/node_modules node_modules
COPY package.json ./
COPY serveur serveur
COPY public public
COPY demo demo
COPY reconstruction reconstruction
RUN useradd -m volumenu && mkdir -p /donnees && chown volumenu /donnees
# numba garde ici le code compilé : le premier calcul prend 10 s de plus, pas les suivants
ENV NODE_ENV=production DONNEES=/donnees PYTHON=/opt/python/bin/python NUMBA_CACHE_DIR=/tmp/numba
USER volumenu
VOLUME /donnees
EXPOSE 3000
CMD ["node", "--disable-warning=ExperimentalWarning", "serveur/index.js"]
