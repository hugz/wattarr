// Onglet « Comparaison N vs N-1 » : la période choisie (N) face aux mêmes dates un an plus tôt (N-1).
// En tête, le bandeau de la période comparée (choix rapides, liés au bouton de période de l'en-tête). Puis trois cartes :
// la consommation, le coût avec l'offre choisie (« Comparer »), et les deux en barres. Dessous, au choix : sur la
// mois par mois (par défaut ; en kWh ou en €, offre visible et modifiable) ou sur la période (indicateurs, toutes les offres).

import { CATALOGUE, nom } from "../moteur/catalogue.js";
import { cout, totalDe } from "../moteur/couts.js";
import { consommationParMois, heuresAttendues } from "../moteur/indicateurs.js";
import { amj, annee, cleMois, jour, moinsMois } from "../moteur/temps.js";
import { GAIN, PERTE, RESEAU } from "./cartes.js";
import { aideBulle, alerte, legende, liste, segments } from "./composants.js";
import * as f from "./format.js";
import { barresGroupees, ecarts, paires } from "./graphiques.js";
import { tableau } from "./mensuel.js";

const SEUIL_COUVERTURE = 0.95;

const sens = (e) => (e <= -0.005 ? "baisse" : e >= 0.005 ? "hausse" : "");
const pctEcart = (n, n1) => (n1 ? (n - n1) / n1 : null);
const couleurEcart = (e) => (e < -0.005 ? "vert" : e > 0.005 ? "rouge" : "");
/** Écart en kWh, arrondi au kWh (ou à `d` décimales), signé ; « 0 kWh » s'il s'arrondit à zéro. */
const ecartKwh = (x, d = 0) => { const r = Number(x.toFixed(d)); return f.signe(r, f.kwh(Math.abs(r), d)); };

/** Une carte du haut : la valeur de N en grand, l'écart avec N-1 (valeur et %), une phrase. */
function carte(question, valeur, ecart, pourcentage, phrase, couleur, classe = "") { // phrase : HTML
  return `<div class="en-carte ${classe}" style="border-top:4px solid ${couleur}">
  <div class="en-question">${f.esc(question)}</div>
  <div class="en-montant" style="color:${couleur}">${f.esc(valeur)}</div>
  <div class="en-montant en-ecart en-${sens(ecart.valeur)}">${f.esc(ecart.texte)}<small>${pourcentage === null ? "" : f.esc(f.ecartPct(pourcentage))}</small></div>
  <p class="en-phrase">${phrase}</p>
</div>`;
}

/** Années N proposées en choix rapide : celles dont l'année N-1 a au moins trois mois de mesures dans le fichier. */
function anneesComparables(d) {
  const r = [];
  for (let y = annee(d.dernier_jour); y > annee(d.premier_jour); y--) {
    const finN1 = Math.min(jour(y - 1, 12, 31), d.dernier_jour);
    if (finN1 - Math.max(jour(y - 1, 1, 1), d.premier_jour) + 1 >= 90) r.push(y); // au moins trois mois à comparer
  }
  return r;
}

/** Bandeau en tête de l'onglet : les choix rapides de la période et les deux périodes comparées. */
function bandeau(etat, d, a, [debut1, fin1], debutDemande) {
  const p = etat.periode;
  const choix = [["365", "365 derniers jours", p.choix === "365"],
    ...anneesComparables(d).map((y) => [`annee:${y}`, `${y} / ${y - 1}`, p.choix === "annee" && Number(p.annee) === y])];
  const autre = !choix.some(([, , actif]) => actif);
  const boutons = choix.map(([v, texte, actif]) => `<button type="button" class="${actif ? "choisi" : ""}" data-action="p-rapide" data-valeur="${v}" aria-pressed="${actif}">${f.esc(texte)}</button>`).join("")
    + `<button type="button" class="${autre ? "choisi" : ""}" data-action="p-rapide" data-valeur="autres" aria-pressed="${autre}">Autres dates…</button>`;
  const raccourcie = debutDemande !== null && debutDemande < a.debut
    ? `<p class="legende">N commence le ${f.date(a.debut)} et non le ${f.date(debutDemande)} : le fichier n'a pas de mesures un an plus tôt pour les jours d'avant. Les deux périodes comparent ainsi les mêmes jours.</p>` : "";
  return `<section class="periode-comparee"><div class="pc-titre">Période comparée</div><div class="pc-choix" role="group" aria-label="Période comparée">${boutons}</div>
    <div class="pc-periodes"><div class="pc-n"><b>N</b><span>${f.date(a.debut)} → ${f.date(a.fin)}</span></div><span class="pc-face">face à</span>
    <div class="pc-n1"><b>N-1</b><span>${f.date(debut1)} → ${f.date(fin1)}</span></div></div>${raccourcie}</section>`;
}

/** Mois de N, chacun avec le même mois de N-1 : [{cle, cle1, libelle}]. */
function moisApparies(a) {
  const mois = [];
  for (let n = a.debut; n <= a.fin; n = moinsMois(n, -1)) {
    const cle = cleMois(n);
    if (!mois.some((m) => m.cle === cle)) mois.push({ cle, cle1: cleMois(moinsMois(n, 12)), libelle: f.mois(cle).split(" ")[0] });
  }
  if (!mois.some((m) => m.cle === cleMois(a.fin))) mois.push({ cle: cleMois(a.fin), cle1: cleMois(moinsMois(a.fin, 12)), libelle: f.mois(cleMois(a.fin)).split(" ")[0] });
  return mois;
}

/**
 * `a` : l'analyse de N ; `a1` : celle de N-1 (null si le fichier ne remonte pas jusque-là) ; `debut1`, `fin1` : N-1
 * demandée (avant d'être bornée aux données) ; `oa` : l'offre choisie.
 */
export function ongletAnnuel(etat, d, a, a1, [debut1, fin1], oa, graphique, debutDemande = null) {
  const intro = bandeau(etat, d, a, [debut1, fin1], debutDemande);
  const prix = alerte("info", "<b>Chaque période est chiffrée aux prix réellement en vigueur à ses dates</b>, pas avec un prix unique : "
    + "N avec les tarifs de N, N-1 avec ceux de N-1. L'écart en euros tient donc compte des changements de prix (baisses, hausses, "
    + "abonnement, jours rouges Tempo plus ou moins nombreux), et pas seulement de l'évolution de la consommation.");
  if (!a1) {
    return intro + alerte("info", `Le fichier ne remonte pas jusqu'à N-1 : ses mesures commencent le ${f.date(d.premier_jour)}. `
      + "Il faut un peu plus d'un an de données, ou une période plus récente (choix ci-dessus).");
  }
  const couverture1 = a1.energie.heures_mesurees / heuresAttendues(debut1, fin1);
  const avertissement = couverture1 < SEUIL_COUVERTURE
    ? alerte("attention", `Seulement ${f.pct(couverture1)} des heures de N-1 ont une mesure (le fichier commence le ${f.date(d.premier_jour)}) : les écarts sont surestimés. Une période plus courte et plus récente corrige cela.`)
    : "";

  // --- cartes du haut ---
  const kwh = a.energie.kwh, kwh1 = a1.energie.kwh;
  const offreComparable = a1.offres.includes(oa);
  const euros = a.cout(oa), euros1 = offreComparable ? a1.cout(oa) : null;
  const carteConso = carte("Consommation, N face à N-1", f.kwh(kwh),
    { valeur: kwh - kwh1, texte: ecartKwh(kwh - kwh1) }, pctEcart(kwh, kwh1),
    `Contre <b>${f.kwh(kwh1)}</b> un an plus tôt.`, "var(--bleu)", "en-conso-annuelle");
  const carteCout = offreComparable
    ? carte(`Coût en ${nom(oa)}, N face à N-1`, f.euros(euros, 0),
      { valeur: euros - euros1, texte: f.ecart(euros - euros1) }, pctEcart(euros, euros1),
      `Contre <b>${f.euros(euros1, 0)}</b> un an plus tôt. ${aideBulle("TTC, abonnement compris, aux prix de chaque date : l'écart mêle l'évolution de la consommation et celle des prix.")}`,
      CATALOGUE.get(oa).couleur)
    : `<div class="en-carte"><div class="en-question">Coût en ${f.esc(nom(oa))}</div><p class="en-phrase">Pas de prix de ${f.esc(nom(oa))} sur toute la période N-1 : choisir une autre offre (« Comparer », en haut).</p></div>`;

  const couleurOffre = CATALOGUE.get(oa).couleur;
  graphique("annuel-paires", (largeur) => paires(largeur, [
    { titre: "Consommation", n1: kwh1, n: kwh, couleur: "#4da3ff", ecart: pctEcart(kwh, kwh1),
      infos: [`N-1 (${f.date(debut1)} → ${f.date(fin1)}) : ${f.kwh(kwh1)}`, `N (${f.date(a.debut)} → ${f.date(a.fin)}) : ${f.kwh(kwh)}`] },
    ...(offreComparable ? [{ titre: `Coût ${nom(oa)}`, n1: euros1, n: euros, couleur: couleurOffre, ecart: pctEcart(euros, euros1),
      infos: [`N-1 (${f.date(debut1)} → ${f.date(fin1)}) : ${f.euros(euros1)}`, `N (${f.date(a.debut)} → ${f.date(a.fin)}) : ${f.euros(euros)}`] }] : []),
  ]));
  const carteBarres = `<div class="en-carte"><div class="en-question">N face à N-1</div><div data-graphique="annuel-paires"></div></div>`;

  const vue = etat.vueAnnuel ?? "mois";
  const choix = `<div class="titre-et-choix"><div style="width:16rem">${segments("vue-annuel", [["mois", "Mois par mois"], ["annee", "Sur la période"]], vue, "Présentation")}</div>`
    + (vue === "mois" ? `<div class="choix-unite">${liste("offre-annuel", "Offre", a.offres.filter((o) => a1.offres.includes(o)).map((o) => [o, nom(o)]), oa, { cache: true })}`
      + `<div style="width:13rem">${segments("unite-annuel", [["kWh", "kWh"], ["€", `€ ${nom(oa)}`]], etat.uniteAnnuel ?? "kWh", "Unité")}</div></div>` : "") + "</div>";
  const contenu = vue === "mois" ? moisParMois(etat, d, a, a1, oa, offreComparable, graphique) : surLAnnee(a, a1, oa, offreComparable);
  return `${prix}${intro}${avertissement}<div class="en"><div class="en-cartes trois">${carteConso}${carteCout}${carteBarres}</div></div>`
    + legende("Écarts : négatifs (vert) quand N est en dessous de N-1, positifs (rouge) au-dessus.") + `${choix}${contenu}`;
}

// --- Sur l'année ----------------------------------------------------------------------------------------------

function surLAnnee(a, a1, oa, offreComparable) {
  const e = a.energie, e1 = a1.energie;
  const ligne = (libelle, v1, v, format, formatEcart, ecart = v === null || v1 === null ? null : v - v1) =>
    ({ libelle, v1, v, ecart, format, formatEcart });
  const lignes = [
    ligne("Consommation", e1.kwh, e.kwh, (x) => f.kwh(x), (x) => ecartKwh(x)),
    ligne("Heures mesurées par le Linky", e1.couverture, e.couverture, (x) => f.pct(x), (x) => f.signe(x, `${f.nombre(Math.abs(x) * 100, 1)} pts`)),
    ligne("Part en heures creuses (votre compteur)", e1.part_heures_creuses, e.part_heures_creuses, (x) => f.pct(x), (x) => f.signe(x, `${f.nombre(Math.abs(x) * 100, 1)} pts`)),
    ligne("Pointe (moyenne sur 30 min)", a1.pointe ? a1.pointe[1] / 1000 : null, a.pointe ? a.pointe[1] / 1000 : null, (x) => `${f.nombre(x, 1)} kW`, (x) => f.signe(x, `${f.nombre(Math.abs(x), 1)} kW`)),
  ];
  if (offreComparable) {
    lignes.push(ligne(`Prix moyen du kWh en ${nom(oa)}`, e1.kwh ? a1.cout(oa) / e1.kwh : null, e.kwh ? a.cout(oa) / e.kwh : null,
      (x) => f.euros(x, 4), (x) => f.signe(x, f.euros(Math.abs(x), 4))));
    lignes.push(ligne(`Coût en ${nom(oa)}`, a1.cout(oa), a.cout(oa), (x) => f.euros(x), (x) => f.ecart(x, 2)));
  }
  const indicateurs = `<div class="tableau-defile"><table class="tableau"><thead><tr><th>Indicateur</th><th>N-1</th><th>N</th><th>Écart</th></tr></thead><tbody>`
    + lignes.map((l) => `<tr><td>${f.esc(l.libelle)}</td><td>${l.v1 === null ? "—" : l.format(l.v1)}</td><td>${l.v === null ? "—" : l.format(l.v)}</td>`
      + `<td class="${l.libelle.startsWith("Heures mesurées") || l.ecart === null ? "" : couleurEcart(l.ecart)}">${l.ecart === null ? "—" : l.formatEcart(l.ecart)}</td></tr>`).join("")
    + "</tbody></table></div>";

  // toutes les offres chiffrées les deux années
  const offres = a.offres.filter((o) => a1.offres.includes(o));
  const min1 = Math.min(...offres.map((o) => a1.cout(o))), min = Math.min(...offres.map((o) => a.cout(o)));
  const meilleure1 = offres.find((o) => a1.cout(o) === min1), meilleure = offres.find((o) => a.cout(o) === min);
  const toutes = `<div class="tableau-defile"><table class="tableau"><thead><tr><th>Offre</th><th>N-1</th><th>N</th><th>Écart</th><th>Écart (%)</th></tr></thead><tbody>`
    + offres.map((o) => {
      const c1 = a1.cout(o), c = a.cout(o);
      return `<tr><td>${f.esc(nom(o))}</td><td class="${o === meilleure1 ? "min" : ""}">${f.euros(c1)}</td><td class="${o === meilleure ? "min" : ""}">${f.euros(c)}</td>`
        + `<td class="${couleurEcart(c - c1)}">${f.ecart(c - c1, 2)}</td><td class="${couleurEcart(c - c1)}">${f.ecartPct(pctEcart(c, c1))}</td></tr>`;
    }).join("") + "</tbody></table></div>";
  const absentes = a.offres.filter((o) => !a1.offres.includes(o));
  const changement = meilleure === meilleure1
    ? `<b>${f.esc(nom(meilleure))}</b> reste l'offre la moins chère.`
    : `L'offre la moins chère change : <b>${f.esc(nom(meilleure1))}</b> en N-1, <b>${f.esc(nom(meilleure))}</b> en N.`;
  return `<h4>Indicateurs</h4>${indicateurs}
    <h4>Toutes les offres</h4>${legende(changement)}${toutes}
    ${legende("Montants TTC, abonnement compris, aux prix de chaque date. Sur fond vert : l'offre la moins chère de l'année."
      + (absentes.length ? ` Sans prix sur toute la période N-1 : ${f.esc(f.liste(absentes.map(nom)))}.` : ""))}`;
}

// --- Mois par mois --------------------------------------------------------------------------------------------

function moisParMois(etat, d, a, a1, oa, offreComparable, graphique) {
  const enKwh = (etat.uniteAnnuel ?? "kWh") === "kWh" || !offreComparable;
  const mois = moisApparies(a);
  const conso = consommationParMois(d.heures, a.debut, a.fin);
  const conso1 = consommationParMois(d.heures, a1.debut, a1.fin);
  const valeur = (sim, parMois, cle) => {
    if (enKwh) return parMois.has(cle) ? parMois.get(cle) : null;
    const c = sim.couts.get(oa)?.get(cle);
    return c ? totalDe(c) : null;
  };
  const v = mois.map((m) => valeur(a.sim, conso, m.cle));
  const v1 = mois.map((m) => valeur(a1.sim, conso1, m.cle1));
  const ecartsMois = v.map((x, i) => (x === null || v1[i] === null ? null : x - v1[i]));
  const format = (x) => (x === null ? "—" : enKwh ? f.kwh(x) : f.euros(x));
  const couleurN = enKwh ? "#4da3ff" : CATALOGUE.get(oa).couleur;
  const categories = mois.map((m) => ({ lignes: [m.libelle] }));
  graphique("annuel-mois", (largeur) => barresGroupees(largeur, {
    categories, titreY: enKwh ? "kWh" : "€ TTC", hauteur: 300,
    series: [
      { nom: "N-1", couleur: RESEAU, valeurs: v1, infos: mois.map((m, i) => `${f.mois(m.cle1)} (N-1) : ${format(v1[i])}`) },
      { nom: "N", couleur: couleurN, valeurs: v, infos: mois.map((m, i) => `${f.mois(m.cle)} (N) : ${format(v[i])}`) },
    ],
  }));
  const avecEcart = mois.map((m, i) => i).filter((i) => ecartsMois[i] !== null);
  graphique("annuel-ecarts", (largeur) => ecarts(largeur, {
    categories: avecEcart.map((i) => categories[i]), valeurs: avecEcart.map((i) => ecartsMois[i]), titreY: enKwh ? "kWh" : "€", hauteur: 260,
    textes: avecEcart.map((i) => { const x = Math.round(ecartsMois[i]); return `${x < 0 ? "−" : x > 0 ? "+" : ""}${f.nombre(Math.abs(x), 0)} ${enKwh ? "kWh" : "€"}`; }),
    infos: avecEcart.map((i) => `${f.mois(mois[i].cle)} face à ${f.mois(mois[i].cle1)} : ${enKwh ? ecartKwh(ecartsMois[i], 1) : f.ecart(ecartsMois[i], 2)}`),
  }));
  // tableau : les deux unités
  const kwhN = mois.map((m) => conso.get(m.cle) ?? null), kwhN1 = mois.map((m) => conso1.get(m.cle1) ?? null);
  const eur = (sim, o, cle) => { const c = sim.couts.get(o)?.get(cle); return c ? totalDe(c) : null; };
  const diff = (x, y) => (x === null || y === null ? null : x - y);
  const colonnes = [
    { titre: "Mois", valeurs: mois.map((m) => `${f.mois(m.cle1).split(" ")[0]} ${m.cle1.slice(0, 4)} → ${m.cle.slice(0, 4)}`), cle: mois.map((m) => m.cle) },
    { titre: "N-1", valeurs: kwhN1, format: (x) => (x === null ? "—" : f.kwh(x)) },
    { titre: "N", valeurs: kwhN, format: (x) => (x === null ? "—" : f.kwh(x)) },
    { titre: "Écart", valeurs: kwhN.map((x, i) => diff(x, kwhN1[i])), format: (x) => (x === null ? "—" : ecartKwh(x)), classe: (x) => (x === null || Math.abs(x) < 0.5 ? "" : couleurEcart(x)) },
  ];
  const groupes = [["", 1], ["Consommation", 3]];
  // l'offre comparée, puis l'offre « face à » de l'en-tête : N-1, N et écart pour chacune
  const ob = etat.offreB;
  for (const o of [oa, ob]) {
    if (!o || (o === ob && o === oa) || !a.offres.includes(o) || !a1.offres.includes(o)) continue;
    const vN = mois.map((m) => eur(a.sim, o, m.cle)), vN1 = mois.map((m) => eur(a1.sim, o, m.cle1));
    colonnes.push(
      { titre: "N-1", valeurs: vN1, format: (x) => (x === null ? "—" : f.euros(x)) },
      { titre: "N", valeurs: vN, format: (x) => (x === null ? "—" : f.euros(x)) },
      { titre: "Écart", valeurs: vN.map((x, i) => diff(x, vN1[i])), format: (x) => (x === null ? "—" : f.ecart(x, 2)), classe: (x) => (x === null ? "" : couleurEcart(x)) },
    );
    groupes.push([nom(o), 3]);
  }
  const totalEcart = ecartsMois.filter((x) => x !== null).reduce((s, x) => s + x, 0);
  return `<div class="legende-graphique"><span><i style="background:${RESEAU}"></i>N-1</span><span><i style="background:${couleurN}"></i>N</span></div>
    <div data-graphique="annuel-mois"></div>
    <h4>Écart de chaque mois, N face à N-1 : <span style="color:${totalEcart < -0.005 ? GAIN : totalEcart > 0.005 ? PERTE : "var(--doux)"}">${enKwh ? ecartKwh(totalEcart) : f.ecart(totalEcart, 2)}</span></h4>
    <div data-graphique="annuel-ecarts"></div>
    ${tableau("annuel", colonnes, mois.length, etat.tri.annuel, groupes)}
    ${legende(`Graphiques : ${enKwh ? "consommation mesurée par le Linky" : `coût en ${f.esc(nom(oa))}`}. Tableau : la consommation, puis le coût des deux offres choisies en haut (« Comparer » et « face à »), TTC et abonnement compris, aux prix de chaque date.`)}`;
}
