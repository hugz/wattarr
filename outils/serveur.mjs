// Sert le site de Wattarr et tient ses données publiques à jour (outils/maj-donnees.mjs au démarrage, puis toutes
// les 6 heures). C'est tout ce que fait l'image Docker : un hébergeur de pages statiques ferait aussi bien, avec une
// tâche planifiée qui lance la mise à jour.
//
// Le navigateur fait tout le calcul : ce serveur ne reçoit jamais les données des visiteurs, il ne fait que donner des
// fichiers (page, code, icônes, grilles, calendriers). Ses journaux ne gardent pas l'adresse des visiteurs.
//
//   node outils/serveur.mjs [--donnees /donnees] [--port 8080]

import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { mettreAJour } from "./maj-donnees.mjs";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const INTERVALLE = 6 * 3600 * 1000;
// Seuls ces fichiers et dossiers du dépôt sont publiés (jamais tests/, outils/, .git…)
const PUBLICS = new Set(["index.html", "a-propos.html", "LICENSE", "app", "moteur", "offres", "tarifs", "css", "assets", "exemple"]);
const TYPES = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

const option = (nom, defaut) => {
  const i = process.argv.indexOf(nom);
  return i > 0 ? process.argv[i + 1] : defaut;
};
const DONNEES = option("--donnees", process.env.WATTARR_DONNEES || join(RACINE, "donnees"));
const PORT = Number(option("--port", 8080));

const journal = (texte) => console.log(`${new Date().toISOString()} ${texte}`);

/** Fichier à servir pour un chemin d'URL, ou null (hors des dossiers publiés). */
function fichier(chemin) {
  let p;
  try {
    p = decodeURIComponent(chemin.split("?")[0]);
  } catch {
    return null;
  }
  if (p === "/") p = "/index.html";
  const morceaux = normalize(p).split(/[\\/]+/).filter(Boolean);
  if (!morceaux.length || morceaux.some((m) => m === ".." || m.startsWith("."))) return null;
  if (morceaux[0] === "donnees") return join(DONNEES, ...morceaux.slice(1));
  return PUBLICS.has(morceaux[0]) ? join(RACINE, ...morceaux) : null;
}

const serveur = createServer(async (req, res) => {
  const entetes = { "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer",
    "Content-Security-Policy": "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" };
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { ...entetes, Allow: "GET, HEAD" }).end();
    return;
  }
  const f = fichier(req.url);
  let info = null;
  try {
    if (f && (f === DONNEES || f.startsWith(DONNEES + sep) || f.startsWith(RACINE))) info = await stat(f);
  } catch {
    info = null;
  }
  if (!info || !info.isFile()) {
    res.writeHead(404, { ...entetes, "Content-Type": "text/plain; charset=utf-8" }).end("Introuvable");
    journal(`404 ${req.url}`);
    return;
  }
  // Toujours revérifier (réponse « 304 » rapide si rien n'a changé) : une nouvelle version arrive tout de suite.
  const etag = `"${info.size.toString(36)}-${Math.floor(info.mtimeMs).toString(36)}"`;
  const commun = { ...entetes, "Cache-Control": "no-cache", ETag: etag, "Last-Modified": info.mtime.toUTCString() };
  if (req.headers["if-none-match"] === etag) {
    res.writeHead(304, commun).end();
    return;
  }
  res.writeHead(200, { ...commun, "Content-Type": TYPES[extname(f)] ?? "application/octet-stream", "Content-Length": info.size });
  if (req.method === "HEAD") res.end();
  else createReadStream(f).pipe(res);
});

async function maj() {
  try {
    const messages = await mettreAJour(DONNEES);
    journal(`mise à jour des données : ${messages.join(" ; ")}`);
  } catch (e) {
    journal(`mise à jour impossible : ${e.message} (données précédentes gardées)`);
  }
}

serveur.listen(PORT, () => journal(`Wattarr servi sur le port ${PORT} (données : ${DONNEES})`));
maj();
setInterval(maj, INTERVALLE);
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => serveur.close(() => process.exit(0)));
