// Lecture du fichier `mes-puissances-atteintes-30min-*.csv` de l'espace client EDF : la courbe de charge du Linky
// (puissance moyenne en W par demi-heure).
//
// Particularités de la courbe :
// * un bloc par jour (« jj/mm/aaaa;; »), lignes en ordre DÉCROISSANT ; l'heure est celle de FIN de la demi-heure,
//   en heure locale ; « 00:00:00 » en tête de bloc est le minuit qui TERMINE la journée ;
// * au passage à l'heure d'hiver, 02:00 et 02:30 apparaissent deux fois ; au passage à l'heure d'été, ils manquent ;
// * quelques points à une heure irrégulière (ex. 09:09:06) s'ajoutent à la grille : ils sont ignorés (vérifié :
//   la courbe sans eux retrouve les index du Linky à l'arrondi près).

import { instant, jour } from "../temps.js";

function dateFr(texte) {
  const r = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texte.trim());
  if (!r) return null;
  const n = jour(+r[3], +r[2], +r[1]);
  const d = new Date(n * 86_400_000);
  return d.getUTCDate() === +r[1] && d.getUTCMonth() + 1 === +r[2] ? n : null;
}

/** Points [fin de demi-heure (instant UTC), W], triés ; et le nombre de points irréguliers ignorés. */
export function lireCourbe(texte) {
  const blocs = [];
  for (const ligne of texte.split(/\r?\n/)) {
    const champs = ligne.trim().split(";");
    const n = champs[0].length === 10 ? dateFr(champs[0]) : null;
    if (n !== null) blocs.push([n, []]);
    else if (blocs.length && (champs[0].match(/:/g) || []).length === 2 && champs.length > 1 && champs[1].trim()) {
      blocs.at(-1)[1].push([champs[0], champs[1]]);
    }
  }
  const points = [];
  let irreguliers = 0;
  for (const [n, lignes] of blocs) {
    const vues = new Map();
    for (const [heure, watts] of [...lignes].reverse()) { // ordre chronologique
      const [h, m, s] = heure.split(":").map(Number);
      if (s || m % 30) {
        irreguliers += 1;
        continue;
      }
      const date = h === 0 && m === 0 && s === 0 ? n + 1 : n;
      const pli = vues.get(heure) ?? 0; // 2e passage de 02:00/02:30 au changement d'heure = heure d'hiver
      vues.set(heure, pli + 1);
      const t = instant(date, h * 60 + m, Math.min(pli, 1));
      const w = Number(watts.trim().replace(",", "."));
      if (t !== null && Number.isFinite(w)) points.push([t, w]);
    }
  }
  points.sort((a, b) => a[0] - b[0]);
  return { points, irreguliers };
}
