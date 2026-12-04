// Wattarr dans le navigateur : l'état de l'écran, l'affichage, les actions du visiteur. Tout est calculé ici, dans le
// navigateur : le fichier déposé n'est envoyé nulle part.

import { analyser, charger, puissanceInferieure } from "../moteur/calcul.js";
import { amj, deIso, jourSemaine, moinsMois } from "../moteur/temps.js";
import * as assistant from "./assistant.js";
import { ajusterMois } from "./cartes.js";
import { alerte, bouton } from "./composants.js";
import { date as dateFr } from "./format.js";
import * as donnees from "./donnees.js";
import * as exemple from "./exemple.js";
import { ongletJour } from "./jour.js";
import { ongletMensuel } from "./mensuel.js";
import { ongletReglages } from "./reglages.js";
import * as stockage from "./stockage.js";
import { ongletSynthese } from "./synthese.js";
import * as tableau from "./tableau.js";
import { ongletTempo } from "./tempo.js";
import { ongletAnnuel } from "./annuel.js";
import { unAnPlusTot } from "../moteur/periodes.js";

const app = document.getElementById("app");
const PIED = '<footer class="pied"><a href="a-propos.html">À propos</a> · Vos données ne quittent pas votre ordinateur · '
  + '<a href="https://github.com/hugz/wattarr" rel="noopener">Code source</a> (licence MIT)</footer>';

const etat = {
  vue: "assistant", a: assistant.nouvelAssistant(), reglages: null, points: null, refus: false, exemple: false,
  periode: { choix: "365", nbMois: 3, annee: null, du: null, au: null, ouverte: false },
  offreA: null, offreB: null, onglet: "synthese", mensuelAutres: [], multiOuvert: false,
  semaine: null, jourChoisi: null, unite: "€", tri: {}, ouverts: {}, calendrier: null, vueAnnuel: "mois", uniteAnnuel: "kWh",
  d: null, communes: null, analyses: new Map(), graphiques: new Map(), erreur: null,
};

// --- Thème --------------------------------------------------------------------------------------------------

const clairDemande = matchMedia("(prefers-color-scheme: light)");

function appliquerTheme() {
  const t = stockage.theme();
  document.documentElement.dataset.theme = t === "appareil" ? (clairDemande.matches ? "clair" : "sombre") : t;
}
clairDemande.addEventListener("change", () => { appliquerTheme(); afficher(); });

// --- Données ------------------------------------------------------------------------------------------------

async function preparer() {
  const kva = etat.reglages.puissance_kva;
  const bas = puissanceInferieure(kva);
  try {
    const [communes, sources] = await Promise.all([donnees.communes(), donnees.grilles(bas ? [kva, bas] : [kva])]);
    etat.communes = communes;
    etat.d = charger(etat.reglages, etat.points, sources, communes.jours);
    etat.analyses.clear();
  } catch (e) {
    etat.erreur = e;
  }
  afficher();
}

function analyse(debut, fin) {
  const cle = `${debut}:${fin}`;
  if (!etat.analyses.has(cle)) {
    if (etat.analyses.size > 12) etat.analyses.clear();
    etat.analyses.set(cle, analyser(etat.d, debut, fin));
  }
  return etat.analyses.get(cle);
}

// --- Affichage ----------------------------------------------------------------------------------------------

function vueTableau() {
  if (etat.erreur) return alerte("erreur", `Calcul impossible : ${etat.erreur.message}`);
  const d = etat.d;
  if (!d) {
    preparer();
    return '<p class="legende" style="text-align:center;padding-top:30vh">Calcul des tarifs en cours…</p>';
  }
  if (!d.heures.length) {
    return alerte("erreur", "Le fichier déposé ne contient aucune mesure exploitable.") + bouton("Déposer un autre fichier", "modifier");
  }
  if (d.grilles.size < 2) {
    return alerte("erreur", `Moins de deux grilles tarifaires à ${d.reglages.puissance_kva} kVA : impossible de comparer (données publiques indisponibles ?).`)
      + bouton("Modifier les réglages ou le fichier", "modifier");
  }
  const [debut, fin] = tableau.bornes(etat.periode, d);
  const a = analyse(debut, fin);
  if (a.offres.length < 2) {
    return tableau.entete(etat, d, a) + alerte("erreur", `Moins de deux offres ont des prix sur toute cette période à ${d.reglages.puissance_kva} kVA : choisir une période plus courte (bouton de la période, en haut).`);
  }
  tableau.choisirOffres(etat, a);
  const oa = etat.offreA, ob = etat.offreB;
  if (etat.onglet === "tempo" && !a.tempo) etat.onglet = "synthese";
  const graphique = (id, fn) => etat.graphiques.set(id, fn);
  let contenu;
  if (etat.onglet === "mensuel") contenu = ongletMensuel(etat, a, oa, ob, graphique);
  else if (etat.onglet === "jour") contenu = ongletJour(etat, d, oa, ob, graphique);
  else if (etat.onglet === "tempo") contenu = ongletTempo(etat, a, graphique);
  else if (etat.onglet === "annuel") {
    // N-1 = mêmes dates un an plus tôt. Si elle commence avant le fichier, N commence un an après le début du fichier :
    // les deux années comparent alors les mêmes jours.
    let aN = a, n1 = unAnPlusTot([a.debut, a.fin]), a1 = null, raccourcie = false;
    if (n1[1] >= d.premier_jour) {
      if (n1[0] < d.premier_jour) {
        aN = analyse(moinsMois(d.premier_jour, -12), a.fin);
        n1 = unAnPlusTot([aN.debut, aN.fin]);
        raccourcie = true;
      }
      a1 = aN.offres.length ? analyse(n1[0], n1[1]) : null;
    }
    contenu = ongletAnnuel(etat, d, aN, a1, n1, aN.offres.includes(oa) ? oa : aN.offres[0], graphique, raccourcie ? a.debut : null);
  }
  else if (etat.onglet === "reglages") contenu = ongletReglages(etat, d, a, oa, etat.communes, stockage.theme());
  else contenu = ongletSynthese(a, d, oa, ob);
  const bandeau = etat.exemple ? alerte("info", `<b>Exemple</b> : la consommation réelle d'un foyer (${exemple.DESCRIPTION}), `
    + `du ${dateFr(d.premier_jour)} au ${dateFr(d.dernier_jour)}. Rien n'est gardé dans votre navigateur.`
    + `<div style="margin-top:.6rem">${bouton("Comparer avec mon fichier", "quitter-exemple", { type: "primaire", ico: "fichier" })}</div>`, "science") : "";
  return `${tableau.entete(etat, d, a)}${bandeau}${tableau.avertissements(d, a)}${tableau.barreOnglets(etat.onglet, Boolean(a.tempo))}
    <section class="vue" role="tabpanel">${contenu}</section>`;
}

function dessinerGraphiques() {
  for (const el of app.querySelectorAll("[data-graphique]")) {
    const fn = etat.graphiques.get(el.dataset.graphique);
    if (fn) el.innerHTML = fn(Math.max(280, el.clientWidth));
  }
  ajusterMois(app);
}

/** Sélecteur qui retrouve l'élément qui a le focus après un nouvel affichage (sinon le clavier perd sa place). */
function reperer(el) {
  if (!el || !app.contains(el)) return null;
  const v = (x) => CSS.escape(x);
  if (el.dataset.action) return `[data-action="${v(el.dataset.action)}"]` + (el.dataset.valeur !== undefined ? `[data-valeur="${v(el.dataset.valeur)}"]` : "");
  if (el.dataset.champ) return `[data-champ="${v(el.dataset.champ)}"]` + (el.type === "radio" || el.type === "checkbox" ? `[value="${v(el.value)}"]` : "");
  return null;
}

function afficher() {
  const focus = reperer(document.activeElement);
  etat.graphiques.clear();
  app.innerHTML = `<div class="vue">${etat.vue === "assistant" ? assistant.vueAssistant(etat.a, etat.points !== null) : vueTableau()}</div>${PIED}`;
  for (const det of app.querySelectorAll("details[data-depliant]")) {
    if (etat.ouverts[det.dataset.depliant]) det.open = true;
  }
  dessinerGraphiques();
  if (focus) app.querySelector(focus)?.focus({ preventScroll: true });
}

// --- Actions ------------------------------------------------------------------------------------------------

function haut() {
  window.scrollTo({ top: 0 });
}

async function deposer(fichier) {
  if (!fichier) return;
  etat.a.fichier = assistant.verifier(fichier.name, new Uint8Array(await fichier.arrayBuffer()));
  afficher();
}

async function essayerExemple() {
  try {
    const r = await fetch(new URL(`../${exemple.FICHIER}`, import.meta.url));
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const v = assistant.verifier(exemple.FICHIER, new Uint8Array(await r.arrayBuffer()));
    if (v.erreur) throw new Error(v.erreur);
    Object.assign(etat, { exemple: true, reglages: exemple.REGLAGES, points: v.points, d: null, vue: "tableau", onglet: "synthese",
      semaine: null, jourChoisi: null, offreA: null, offreB: null });
  } catch (e) {
    etat.a.fichier = { erreur: `Exemple indisponible pour le moment (${e.message}).` };
  }
  afficher();
  haut();
}

/** Sortie de l'exemple : les données gardées du visiteur s'il y en a, sinon l'assistant. */
function quitterExemple() {
  const garde = stockage.lire();
  Object.assign(etat, { exemple: false, d: null, semaine: null, jourChoisi: null, offreA: null, offreB: null,
    reglages: garde?.reglages ?? null, points: garde?.points ?? null, vue: garde ? "tableau" : "assistant",
    a: assistant.nouvelAssistant(garde?.reglages ?? null) });
  if (!garde) etat.a.etape = 3;
  afficher();
  haut();
}

function terminer() {
  const { hc } = assistant.heuresCreusesSaisies(etat.a);
  const reglages = { puissance_kva: Number(etat.a.puissance), heures_creuses: hc, jour_choisi: etat.a.jour };
  const points = etat.a.fichier && !etat.a.fichier.erreur ? etat.a.fichier.points : etat.points;
  etat.refus = !stockage.ecrire(reglages, points);
  // toujours vers la Synthèse, quel que soit l'onglet ouvert avant de modifier les réglages
  Object.assign(etat, { reglages, points, d: null, vue: "tableau", onglet: "synthese", a: assistant.nouvelAssistant(), semaine: null,
    jourChoisi: null, exemple: false, calendrier: null });
  etat.periode.ouverte = false;
  afficher();
  haut();
}

const actions = {
  "a-etape": (v) => { etat.a.etape = Number(v); afficher(); haut(); },
  "a-ajouter": (cle) => { etat.a[cle].push(["", ""]); afficher(); },
  "a-retirer": (v) => { const [cle, i] = v.split(":"); etat.a[cle].splice(Number(i), 1); afficher(); },
  "a-terminer": terminer,
  exemple: essayerExemple,
  "quitter-exemple": quitterExemple,
  onglet: (v) => { etat.onglet = v; etat.periode.ouverte = false; etat.calendrier = null; afficher(); },
  periode: () => { etat.periode.ouverte = !etat.periode.ouverte; etat.calendrier = null; afficher(); },
  inverser: () => { [etat.offreA, etat.offreB] = [etat.offreB, etat.offreA]; afficher(); },
  modifier: () => { etat.a = assistant.nouvelAssistant(etat.reglages); etat.vue = "assistant"; afficher(); haut(); },
  effacer: () => {
    stockage.effacer();
    Object.assign(etat, { reglages: null, points: null, d: null, vue: "assistant", a: assistant.nouvelAssistant(), refus: false });
    afficher();
    haut();
  },
  multi: () => { etat.multiOuvert = !etat.multiOuvert; afficher(); },
  "m-retirer": (o) => { etat.mensuelAutres = etat.mensuelAutres.filter((x) => x !== o); afficher(); },
  semaine: (v) => { etat.semaine = Math.max(etat.semaine - jourSemaine(etat.semaine) + Number(v), etat.d.premier_jour); afficher(); },
  jour: (v) => { etat.jourChoisi = v; afficher(); },
  unite: (v) => { etat.unite = v; afficher(); },
  "vue-annuel": (v) => { etat.vueAnnuel = v; afficher(); },
  "p-rapide": (v) => {
    if (v === "autres") { // le choix de période habituel, en haut
      etat.periode.ouverte = true;
      afficher();
      haut();
      return;
    }
    if (v === "365") etat.periode.choix = "365";
    else Object.assign(etat.periode, { choix: "annee", annee: Number(v.split(":")[1]) });
    afficher();
  },
  "unite-annuel": (v) => { etat.uniteAnnuel = v; afficher(); },
  "cal-ouvrir": (v) => {
    const [id, j] = v.split("|");
    const { a, m } = amj(deIso(j));
    etat.calendrier = etat.calendrier?.id === id ? null : { id, a, m };
    afficher();
    app.querySelector(".calendrier .choisi, .calendrier .cal-grille button:not(:disabled)")?.focus({ preventScroll: true });
  },
  "cal-mois": (v) => {
    const c = etat.calendrier;
    const total = c.a * 12 + c.m - 1 + Number(v);
    etat.calendrier = { ...c, a: Math.floor(total / 12), m: (total % 12) + 1 };
    afficher();
  },
  "cal-jour": (v) => {
    const [id, j] = v.split("|");
    etat.calendrier = null;
    champs[id](j);
  },
  trier: (v) => {
    const [id, k] = v.split(":");
    const t = etat.tri[id];
    etat.tri[id] = { colonne: Number(k), sens: t?.colonne === Number(k) ? -t.sens : 1 };
    afficher();
  },
};

const champs = {
  "a-puissance": (v) => { etat.a.puissance = Number(v); },
  "a-jour": (v) => { etat.a.jour = v; },
  "a-saison": (_, el) => { etat.a.saison = el.checked; afficher(); },
  "a-inconnues": (_, el) => { etat.a.inconnues = el.checked; afficher(); },
  "a-exemple": (v) => { assistant.appliquerExemple(etat.a, v); afficher(); },
  "a-plage": (v, el) => {
    const [cle, i, k] = el.dataset.valeur.split(":");
    etat.a[cle][Number(i)][Number(k)] = v;
    afficher();
  },
  "a-fichier": (_, el) => deposer(el.files[0]),
  "offre-a": (v) => { etat.offreA = v; afficher(); },
  "offre-annuel": (v) => { etat.offreA = v; afficher(); },
  "offre-b": (v) => { etat.offreB = v; afficher(); },
  "p-choix": (v) => { etat.periode.choix = v; afficher(); },
  "p-mois": (v) => { etat.periode.nbMois = Math.min(60, Math.max(1, Math.round(Number(v)) || 1)); afficher(); },
  "p-annee": (v) => { etat.periode.annee = Number(v); afficher(); },
  "p-du": (v) => { const n = deIso(v); if (n !== null) { etat.periode.du = n; afficher(); } },
  "p-au": (v) => { const n = deIso(v); if (n !== null) { etat.periode.au = n; afficher(); } },
  "m-offre": (v, el) => {
    etat.mensuelAutres = el.checked ? [...etat.mensuelAutres, v] : etat.mensuelAutres.filter((o) => o !== v);
    afficher();
  },
  "cal-mois": (v) => { etat.calendrier = { ...etat.calendrier, m: Number(v) }; afficher(); },
  "cal-annee": (v) => { etat.calendrier = { ...etat.calendrier, a: Number(v) }; afficher(); },
  "j-date": (v) => { const n = deIso(v); if (n !== null) { etat.semaine = Math.max(n - jourSemaine(n), etat.d.premier_jour); afficher(); } },
  theme: (v) => { stockage.choisirTheme(v); appliquerTheme(); afficher(); },
};

app.addEventListener("click", (e) => {
  const cible = e.target.closest("[data-action]");
  if (etat.calendrier && !e.target.closest(".champ-date")) { // clic hors du calendrier : il se ferme
    etat.calendrier = null;
    if (!cible) afficher();
  }
  if (!e.target.closest(".periode, .multi")) { // clic ailleurs : les petites fenêtres se ferment
    if (etat.periode.ouverte || etat.multiOuvert) {
      etat.periode.ouverte = false;
      etat.multiOuvert = false;
      if (!cible) afficher();
    }
  }
  if (cible && !cible.disabled && actions[cible.dataset.action]) actions[cible.dataset.action](cible.dataset.valeur, cible);
});

document.addEventListener("keydown", (e) => {
  const cible = e.target.closest?.('[role="button"][data-action]');
  if (cible && (e.key === "Enter" || e.key === " ")) {
    e.preventDefault();
    actions[cible.dataset.action]?.(cible.dataset.valeur, cible);
  }
  if (e.key === "Escape" && etat.calendrier) {
    etat.calendrier = null;
    afficher();
    return;
  }
  if (e.key === "Escape" && (etat.periode.ouverte || etat.multiOuvert)) {
    etat.periode.ouverte = false;
    etat.multiOuvert = false;
    afficher();
  }
});

app.addEventListener("change", (e) => {
  const el = e.target.closest("[data-champ]");
  if (el && champs[el.dataset.champ]) champs[el.dataset.champ](el.value, el);
});

app.addEventListener("toggle", (e) => {
  if (e.target.dataset?.depliant) etat.ouverts[e.target.dataset.depliant] = e.target.open;
}, true);

for (const type of ["dragenter", "dragover"]) {
  app.addEventListener(type, (e) => {
    const zone = e.target.closest("[data-depot]");
    if (zone) { e.preventDefault(); zone.classList.add("survol"); }
  });
}
app.addEventListener("dragleave", (e) => e.target.closest("[data-depot]")?.classList.remove("survol"));
app.addEventListener("drop", (e) => {
  if (e.target.closest("[data-depot]")) {
    e.preventDefault();
    deposer(e.dataTransfer.files[0]);
  }
});

// --- Bulle d'information (survol, toucher, clavier) ---------------------------------------------------------

const bulle = document.createElement("div");
bulle.id = "bulle";
bulle.setAttribute("role", "tooltip");
document.body.append(bulle);

function montrer(el, x, y) {
  bulle.textContent = el.getAttribute("data-info");
  bulle.classList.add("visible");
  const l = bulle.offsetWidth, h = bulle.offsetHeight;
  bulle.style.left = `${Math.min(Math.max(8, x + 14), innerWidth - l - 8)}px`;
  bulle.style.top = `${y + 18 + h > innerHeight ? y - h - 12 : y + 18}px`;
}
const cacher = () => bulle.classList.remove("visible");

document.addEventListener("pointermove", (e) => {
  const el = e.target.closest?.("[data-info]");
  if (el) montrer(el, e.clientX, e.clientY);
  else cacher();
});
document.addEventListener("focusin", (e) => {
  const el = e.target.closest?.("[data-info]");
  if (el) {
    const r = el.getBoundingClientRect();
    montrer(el, r.left, r.bottom - 10);
  }
});
document.addEventListener("focusout", cacher);
addEventListener("scroll", cacher, { passive: true });

let attente;
addEventListener("resize", () => {
  clearTimeout(attente);
  attente = setTimeout(dessinerGraphiques, 120);
});

// --- Démarrage ----------------------------------------------------------------------------------------------

appliquerTheme();
const garde = stockage.lire();
if (garde) {
  etat.reglages = garde.reglages;
  etat.points = garde.points;
  etat.vue = "tableau";
  const bas = puissanceInferieure(garde.reglages.puissance_kva);
  donnees.prechargement(bas ? [garde.reglages.puissance_kva, bas] : [garde.reglages.puissance_kva]);
} else {
  donnees.prechargement();
}
afficher();
