# Image de Wattarr : un petit serveur Node qui sert le site et tient ses données publiques à jour (tarifs de la CRE,
# couleurs Tempo, jours EJP), au démarrage puis toutes les 6 h. Le calcul se fait dans le navigateur des visiteurs :
# leurs données n'arrivent jamais ici. Aucune dépendance à installer.

FROM node:26.13.0-alpine

ENV NODE_ENV=production \
    TZ=Europe/Paris \
    WATTARR_DONNEES=/donnees

WORKDIR /app

# Le site (publié tel quel) et les deux outils du serveur
COPY package.json index.html a-propos.html LICENSE ./
COPY app/ app/
COPY moteur/ moteur/
COPY offres/ offres/
COPY tarifs/ tarifs/
COPY css/ css/
COPY assets/ assets/
COPY exemple/ exemple/
COPY outils/maj-donnees.mjs outils/serveur.mjs outils/

# Dossier de données (volume) : grilles de la CRE, calendriers ; rien de personnel
RUN mkdir -p /donnees && chown node:node /donnees
USER node
VOLUME /donnees
EXPOSE 8080

HEALTHCHECK --interval=60s --timeout=10s --start-period=30s \
  CMD node -e "fetch('http://localhost:8080/').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))"

CMD ["node", "outils/serveur.mjs", "--donnees", "/donnees", "--port", "8080"]
