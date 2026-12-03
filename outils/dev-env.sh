# Environnement de développement de Wattarr (à charger avec : source outils/dev-env.sh)
#
# Node.js (tests, construction du site, mise à jour des tarifs) est installé dans /tmp/wattarr-dev, hors du dossier
# du projet. Si /tmp est vidé, ce script le réinstalle tout seul (archive officielle, empreinte vérifiée). L'image
# Docker n'utilise pas ce dossier.

NODE_VERSION=v26.13.0
DEV=/tmp/wattarr-dev
export PATH=$DEV/node-$NODE_VERSION-linux-x64/bin:$PATH

if ! command -v node >/dev/null 2>&1 || [ "$(node --version)" != "$NODE_VERSION" ]; then
  echo "Node.js absent : installation de la version $NODE_VERSION dans $DEV"
  mkdir -p "$DEV"
  base=https://nodejs.org/dist/$NODE_VERSION
  archive=node-$NODE_VERSION-linux-x64.tar.gz
  curl -sSfL -o "$DEV/$archive" "$base/$archive" \
    && curl -sSfL -o "$DEV/SHASUMS256.txt" "$base/SHASUMS256.txt" \
    && (cd "$DEV" && grep " $archive\$" SHASUMS256.txt | sha256sum -c - >/dev/null) \
    && tar -xzf "$DEV/$archive" -C "$DEV" \
    && rm -f "$DEV/$archive" \
    && echo "Node.js installé" || echo "ÉCHEC de l'installation de Node.js"
fi
