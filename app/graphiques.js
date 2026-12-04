// Graphiques en SVG, dessinés à la largeur réelle de leur place (app/main.js les redessine quand elle change).
// Couleurs fixes par entité, identiques partout : chaque offre et ses cadrans ont la couleur de leur définition ;
// heures creuses plus claires ; écart négatif (facture plus basse) en vert, positif en rouge. Nombres à la française.
// Survol : attribut data-info (bulle d'information, app/main.js).

import { esc, nombre } from "./format.js";
import { GAIN, PERTE } from "./cartes.js";

const MARGE = { gauche: 58, droite: 8, haut: 10 };

/** Graduations « rondes » couvrant [min, max] : {bas, haut, pas, valeurs}. */
export function graduations(min, max, n = 5) {
  if (min === max) max = min + 1;
  const brut = (max - min) / n;
  let pas = 10 ** Math.floor(Math.log10(brut));
  const r = brut / pas;
  pas *= r >= 7.5 ? 10 : r >= 3.5 ? 5 : r >= 1.5 ? 2 : 1;
  const bas = Math.floor(min / pas + 1e-9) * pas;
  const haut = Math.ceil(max / pas - 1e-9) * pas;
  const valeurs = [];
  for (let v = bas; v <= haut + pas / 1000; v += pas) valeurs.push(Math.round(v / pas) * pas);
  return { bas, haut, pas, valeurs };
}

const decimalesDu = (pas) => (pas >= 1 ? 0 : Math.min(4, Math.ceil(-Math.log10(pas))));

/** Rectangle aux coins arrondis du côté de sa valeur (en haut si positif, en bas si négatif). */
function barre(x, y, l, h, r, versLeHaut, attributs) {
  if (h <= 0.5 || l <= 0) return "";
  r = Math.min(r, l / 2, h);
  const d = versLeHaut
    ? `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + l - r}Q${x + l},${y} ${x + l},${y + r}V${y + h}Z`
    : `M${x},${y}V${y + h - r}Q${x},${y + h} ${x + r},${y + h}H${x + l - r}Q${x + l},${y + h} ${x + l},${y + h - r}V${y}Z`;
  return `<path d="${d}" ${attributs}/>`;
}

function axeY(g, y, largeur, titre, hauteurZone, { masquerNegatifs = false } = {}) {
  const dec = decimalesDu(g.pas);
  const lignes = g.valeurs.filter((v) => !(masquerNegatifs && v < 0)).map((v) => {
    const yy = y(v).toFixed(1);
    return `<line class="grille" x1="${MARGE.gauche}" x2="${largeur - MARGE.droite}" y1="${yy}" y2="${yy}"/>`
      + `<text x="${MARGE.gauche - 8}" y="${yy}" text-anchor="end" dominant-baseline="middle">${nombre(v, dec)}</text>`;
  }).join("");
  const milieu = MARGE.haut + hauteurZone / 2;
  return `<g class="axe">${lignes}<text transform="translate(12 ${milieu}) rotate(-90)" text-anchor="middle" font-size="12">${esc(titre)}</text></g>`;
}

function libellesX(categories, xCentre, y0) {
  return `<g class="axe">${categories.map((c, i) => c.lignes.map((l, k) => `<text x="${xCentre(i).toFixed(1)}" y="${y0 + 14 + k * 13}"`
    + ` text-anchor="middle">${esc(l)}</text>`).join("")).join("")}</g>`;
}

/** Barres groupées : une catégorie (mois) par groupe, une barre par série (offre).
 * categories : [{lignes: ["janv.", "2026"]}] ; series : [{nom, couleur, valeurs: [], infos: []}]. */
export function barresGroupees(largeur, { categories, series, titreY, hauteur = 320 }) {
  const lignesMax = Math.max(1, ...categories.map((c) => c.lignes.length));
  const zone = hauteur - MARGE.haut - 14 - lignesMax * 13;
  const max = Math.max(0, ...series.flatMap((s) => s.valeurs.filter((v) => v !== null)));
  const g = graduations(0, max || 1);
  const y = (v) => MARGE.haut + zone - (v / g.haut) * zone;
  const pas = (largeur - MARGE.gauche - MARGE.droite) / categories.length;
  const lg = (pas * 0.8) / series.length;
  const xCentre = (i) => MARGE.gauche + pas * (i + 0.5);
  let barres = "";
  categories.forEach((_, i) => series.forEach((s, k) => {
    const v = s.valeurs[i];
    if (v === null || v === undefined) return;
    const x = MARGE.gauche + pas * i + pas * 0.1 + k * lg;
    barres += barre(x + 0.5, y(v), lg - 1, y(0) - y(v), 4, true, `fill="${s.couleur}" data-info="${esc(s.infos[i])}"`);
  }));
  return `<svg class="graphique" width="${largeur}" height="${hauteur}" viewBox="0 0 ${largeur} ${hauteur}" role="img">`
    + `${axeY(g, y, largeur, titreY, zone)}${barres}${libellesX(categories, xCentre, MARGE.haut + zone)}</svg>`;
}

/** Un écart par catégorie : négatif (facture plus basse) en vert, positif en rouge, montant au bout de la barre.
 * valeurs : [] ; textes : montants écrits ; infos : survol. */
export function ecarts(largeur, { categories, valeurs, textes, infos, titreY, hauteur = 280 }) {
  const lignesMax = Math.max(1, ...categories.map((c) => c.lignes.length));
  const zone = hauteur - MARGE.haut - 14 - lignesMax * 13 - 14;
  const bas0 = Math.min(0, ...valeurs);
  const haut0 = Math.max(0, ...valeurs);
  const marge = 0.16 * (haut0 - bas0 || 1); // place pour les montants écrits au bout des barres
  const g = graduations(bas0 - (bas0 < 0 ? marge : 0), haut0 + (haut0 > 0 ? marge : 0));
  const y = (v) => MARGE.haut + ((g.haut - v) / (g.haut - g.bas)) * zone;
  const pas = (largeur - MARGE.gauche - MARGE.droite) / categories.length;
  const xCentre = (i) => MARGE.gauche + pas * (i + 0.5);
  const lb = pas * 0.75;
  let barres = "";
  valeurs.forEach((v, i) => {
    const x = xCentre(i) - lb / 2;
    const positif = v > 0;
    barres += barre(x, positif ? y(v) : y(0), lb, Math.abs(y(v) - y(0)), 4, positif, `fill="${v <= 0 ? GAIN : PERTE}" data-info="${esc(infos[i])}"`);
    barres += `<text x="${xCentre(i).toFixed(1)}" y="${(positif ? y(v) - 6 : y(v) + 14).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="600">${esc(textes[i])}</text>`;
  });
  const zero = `<line class="zero" x1="${MARGE.gauche}" x2="${largeur - MARGE.droite}" y1="${y(0)}" y2="${y(0)}"/>`;
  return `<svg class="graphique" width="${largeur}" height="${hauteur}" viewBox="0 0 ${largeur} ${hauteur}" role="img">`
    + `${axeY(g, y, largeur, titreY, zone)}${barres}${zero}${libellesX(categories, xCentre, MARGE.haut + zone + 14)}</svg>`;
}

/** Barres simples, une couleur par barre (cadrans Tempo). */
export function barresSimples(largeur, { categories, valeurs, couleurs, infos, titreY, hauteur = 300 }) {
  const zone = hauteur - MARGE.haut - 28;
  const g = graduations(0, Math.max(0, ...valeurs) || 1);
  const y = (v) => MARGE.haut + zone - (v / g.haut) * zone;
  const pas = (largeur - MARGE.gauche - MARGE.droite) / categories.length;
  const xCentre = (i) => MARGE.gauche + pas * (i + 0.5);
  const barres = valeurs.map((v, i) => barre(xCentre(i) - pas * 0.38, y(v), pas * 0.76, y(0) - y(v), 4, true,
    `fill="${couleurs[i]}" data-info="${esc(infos[i])}"`)).join("");
  return `<svg class="graphique" width="${largeur}" height="${hauteur}" viewBox="0 0 ${largeur} ${hauteur}" role="img">`
    + `${axeY(g, y, largeur, titreY, zone)}${barres}${libellesX(categories, xCentre, MARGE.haut + zone)}</svg>`;
}

/** La semaine : une barre par jour, découpée de bas en haut (abonnement, heures creuses, heures pleines), le montant
 * au-dessus ; dessous, la date, l'écart avec l'autre offre et la pastille de la couleur Tempo. Clic : détail du jour.
 * jours : [{iso, date, valeur (null : aucune donnée), montant, parts: [{valeur, couleur, info}], ecart, ecartCouleur,
 * tempo, tempoNom}] ; choisi : iso du jour choisi. */
export function semaine(largeur, { jours, choisi, titreY, avecDessous, couleurTexte, couleurPale, couleurFond }) {
  const zone = 300;
  const deuxLignes = (largeur - MARGE.gauche - MARGE.droite) / jours.length < 78;
  const dessous = (avecDessous ? 70 : 24) + (deuxLignes ? 12 : 0);
  const hauteur = MARGE.haut + 18 + zone + dessous;
  const max = Math.max(0.01, ...jours.map((j) => j.valeur ?? 0));
  const g = graduations(0, max * 1.05);
  const haut0 = MARGE.haut + 18;
  const y = (v) => haut0 + zone - (v / g.haut) * zone;
  const pas = (largeur - MARGE.gauche - MARGE.droite) / jours.length;
  const lb = pas * 0.7;
  const xCentre = (i) => MARGE.gauche + pas * (i + 0.5);
  let corps = "";
  jours.forEach((j, i) => {
    const estChoisi = j.iso === choisi;
    const x = xCentre(i) - lb / 2;
    let cumul = 0;
    let rects = "";
    for (const p of j.parts) {
      const y1 = y(cumul + p.valeur), y0 = y(cumul);
      if (y0 - y1 > 0.2) {
        rects += `<rect x="${x.toFixed(1)}" y="${y1.toFixed(1)}" width="${lb.toFixed(1)}" height="${(y0 - y1).toFixed(1)}" fill="${p.couleur}"`
          + ` stroke="${couleurFond}" stroke-width="1" data-info="${esc(p.info)}"/>`;
      }
      cumul += p.valeur;
    }
    if (j.valeur !== null) {
      const contour = estChoisi ? `<rect x="${x.toFixed(1)}" y="${y(cumul).toFixed(1)}" width="${lb.toFixed(1)}" height="${(y(0) - y(cumul)).toFixed(1)}"`
        + ` fill="none" stroke="${couleurTexte}" stroke-width="1.5" pointer-events="none"/>` : "";
      corps += `<g class="cliquable" data-action="jour" data-valeur="${j.iso}" opacity="${estChoisi || !choisi ? 1 : 0.4}">`
        + `<rect x="${(xCentre(i) - pas / 2).toFixed(1)}" y="${haut0}" width="${pas.toFixed(1)}" height="${zone + dessous}" fill="transparent"/>${rects}${contour}</g>`;
    }
    corps += `<text x="${xCentre(i).toFixed(1)}" y="${(y(j.valeur ?? 0) - 8).toFixed(1)}" text-anchor="middle" font-size="13"`
      + ` ${estChoisi ? `font-weight="700" fill="${couleurTexte}"` : `fill="${couleurPale}"`} pointer-events="none">${esc(j.montant)}</text>`;
    const yb = haut0 + zone;
    corps += pas < 78
      ? j.date.split(" ").map((l, k) => `<text x="${xCentre(i).toFixed(1)}" y="${yb + 14 + k * 13}" text-anchor="middle" font-size="12">${esc(l)}</text>`).join("")
      : `<text x="${xCentre(i).toFixed(1)}" y="${yb + 16}" text-anchor="middle" font-size="12">${esc(j.date)}</text>`;
    if (avecDessous) {
      const dy = deuxLignes ? 12 : 0;
      if (j.ecart) corps += `<text x="${xCentre(i).toFixed(1)}" y="${yb + 38 + dy}" text-anchor="middle" font-size="12" font-weight="600" fill="${j.ecartCouleur}">${esc(j.ecart)}</text>`;
      if (j.tempo) corps += `<circle cx="${xCentre(i).toFixed(1)}" cy="${yb + 58 + dy}" r="6" fill="${j.tempo}" data-info="${esc(`${j.date}\nTempo : ${j.tempoNom}`)}"/>`;
    }
  });
  const zero = `<line class="zero" x1="${MARGE.gauche}" x2="${largeur - MARGE.droite}" y1="${y(0)}" y2="${y(0)}"/>`;
  return `<svg class="graphique" width="${largeur}" height="${hauteur}" viewBox="0 0 ${largeur} ${hauteur}" role="img">`
    + `${axeY(g, y, largeur, titreY, zone + 18)}${zero}${corps}</svg>`;
}

/** Les écarts de la comparaison N / N-1 : une paire de barres verticales par grandeur (N-1 en gris, N en couleur),
 * chaque paire à sa propre échelle (kWh et € ne se comparent pas), l'écart en % dessous.
 * groupes : [{titre, n1, n, couleur, ecart (fraction ou null), infos: [N-1, N]}]. */
export function paires(largeur, groupes) {
  const hauteur = 190, haut = 26, zone = 118;
  const pas = largeur / groupes.length;
  const lb = Math.min(46, pas * 0.26);
  let corps = "";
  groupes.forEach((g, i) => {
    const max = Math.max(g.n1, g.n) || 1;
    const centre = pas * (i + 0.5);
    [[g.n1, "#8c8c8c", g.infos[0], "N-1"], [g.n, g.couleur, g.infos[1], "N"]].forEach(([v, c, info, lib], k) => {
      const h = (v / max) * zone;
      const x = centre + (k ? 4 : -4 - lb);
      corps += barre(x, haut + zone - h, lb, h, 4, true, `fill="${c}" data-info="${esc(info)}"`);
      corps += `<text x="${(x + lb / 2).toFixed(1)}" y="${haut + zone + 15}" text-anchor="middle" font-size="11" class="axe-texte">${lib}</text>`;
    });
    corps += `<text x="${centre.toFixed(1)}" y="14" text-anchor="middle" font-size="12" font-weight="600">${esc(g.titre)}</text>`;
    const e = g.ecart;
    const couleur = e === null || Math.abs(e) < 0.0005 ? "currentColor" : e < 0 ? GAIN : PERTE;
    const texte = e === null ? "—" : `${e < -0.0005 ? "−" : e > 0.0005 ? "+" : ""}${nombre(Math.abs(e) * 100, 1)}\u00a0%`;
    corps += `<text x="${centre.toFixed(1)}" y="${hauteur - 8}" text-anchor="middle" font-size="15" font-weight="700" fill="${couleur}">${texte}</text>`;
  });
  const sol = `<line class="zero" x1="0" x2="${largeur}" y1="${haut + zone}" y2="${haut + zone}"/>`;
  return `<svg class="graphique" width="${largeur}" height="${hauteur}" viewBox="0 0 ${largeur} ${hauteur}" role="img" aria-label="Écarts N face à N-1">${sol}${corps}</svg>`;
}
