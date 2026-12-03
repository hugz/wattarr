// Contrôles automatiques de CHAQUE offre du catalogue (offres/*.js) et de ses grilles (tarifs/ ou CRE) : une nouvelle
// offre est vérifiée ici sans écrire de test. Lancer `node --test tests/` après l'avoir ajoutée.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CATALOGUE } from "../moteur/catalogue.js";
import { decoupage } from "../moteur/journalier.js";
import { lirePlage, plagesAu, repartition, verifierDefinition } from "../moteur/offres.js";
import { lireGrille, pourLaPuissance, puissances, verifierGrille } from "../moteur/tarifs.js";
import { HEURE, jour, JOUR_MS } from "../moteur/temps.js";
import { calendriers } from "../moteur/calcul.js";
import { FORMATS, lire } from "../moteur/formats/index.js";
import manuelles from "../tarifs/index.js";
import { sources } from "./aide.mjs";

const CALENDRIERS_CONNUS = Object.keys(calendriers());

/** Toutes les grilles de l'offre, une par puissance (CRE : copie de test ; sinon grille livrée avec l'app). */
function grilles(offre) {
  if (manuelles[offre]) return puissances(manuelles[offre]).map((k) => lireGrille(pourLaPuissance(manuelles[offre], k)));
  return [3, 6, 9, 12].map((k) => sources(offre, k)).filter(Boolean).map(lireGrille);
}

for (const [code, o] of CATALOGUE) {
  test(`${code} : définition cohérente`, () => {
    assert.deepEqual(verifierDefinition(o), []);
    assert.ok(o.nom && o.regles.length);
    for (const c of [o.couleur, ...Object.values(o.cadrans_detail).map((x) => x.couleur), ...Object.values(o.calendrier?.couleurs ?? {})]) {
      assert.match(c, /^#[0-9a-f]{6}$/);
    }
    if (o.calendrier) assert.ok(CALENDRIERS_CONNUS.includes(o.calendrier.nom), "calendrier sans source (moteur/calcul.js)");
    assert.equal(Boolean(o.cre), !manuelles[code], "une offre a soit un bloc `cre`, soit sa grille dans tarifs/index.js");
  });

  test(`${code} : grilles sans trou ni chevauchement, un prix par cadran, une source par période`, () => {
    const gs = grilles(code);
    assert.ok(gs.length, `aucune grille pour ${code}`);
    for (const g of gs) {
      assert.equal(g.offre, code);
      assert.deepEqual(verifierGrille(g), []);
      for (const p of g.periodes) {
        assert.deepEqual(Object.keys(p.kwh).sort(), [...o.cadrans].sort(), `${g.puissance_kva} kVA, ${p.debut}`);
        assert.ok(p.source, `${code} ${g.puissance_kva} kVA : période sans source`);
      }
    }
  });

  test(`${code} : chaque heure de l'année a un cadran, quelle que soit la valeur du calendrier`, () => {
    const hc = { plages: [lirePlage("22:30-06:30")], plages_ete: [lirePlage("02:00-07:00"), lirePlage("12:00-15:00")] };
    for (const valeur of o.calendrier ? o.calendrier.valeurs : [null]) {
      const cal = o.calendrier ? { [o.calendrier.nom]: { get: () => valeur } } : {};
      for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2027, 0, 1); t += 7 * HEURE) { // 7 : toutes les heures y passent
        const parts = repartition(o, t, cal, plagesAu(hc, Math.floor(t / JOUR_MS)));
        assert.ok(parts && Math.abs(parts.reduce((s, [, x]) => s + x, 0) - 1) < 1e-9, `${new Date(t).toISOString()} ${valeur}`);
        assert.ok(parts.every(([c]) => o.cadrans.includes(c)));
      }
    }
  });

  test(`${code} : frises de 0h à 24h`, () => {
    for (const fr of o.frises) {
      const cal = o.calendrier ? { [o.calendrier.nom]: new Map([[fr.jour - 1, fr.calendrier.veille], [fr.jour, fr.calendrier.jour]]) } : {};
      const morceaux = decoupage(code, fr.jour, cal, []);
      assert.equal(morceaux[0].debut, 0);
      assert.equal(morceaux.at(-1).fin, 1440);
      assert.ok(morceaux.every((m) => o.cadrans.includes(m.cadran)), fr.titre);
    }
  });
}

test("formats de fichier", () => {
  assert.equal(new Set(FORMATS.map((f) => f.code)).size, FORMATS.length);
  assert.equal(lire("rien;à;voir\n1;2;3"), null);
  assert.ok(jour(2026, 1, 1) > 0);
});
