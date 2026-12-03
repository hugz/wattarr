// Mêmes montants que Wattarr v1 (Python), au centime près et bien mieux : tests/reference.json donne, pour quatre
// consommations inventées, ce que calculait la v1 (coûts mois par mois et cadran par cadran, indicateurs, Tempo,
// puissance inférieure, jour par jour). Données publiques identiques (tests/donnees/).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { analyser, charger } from "../moteur/calcul.js";
import { courbeDuTexte } from "../moteur/formats/index.js";
import { jours as joursConso } from "../moteur/journalier.js";
import { lire as lireReglages } from "../moteur/reglages.js";
import { deIso, iso } from "../moteur/temps.js";
import { jours, sources } from "./aide.mjs";

const REFERENCE = JSON.parse(readFileSync(new URL("./reference.json", import.meta.url), "utf-8"));
const PRECISION = 1e-9; // €, kWh : les mêmes additions, dans le même ordre

function proche(a, b, ou) {
  if (Math.abs(a - b) > PRECISION * Math.max(1, Math.abs(b))) assert.fail(`${ou} : ${a} au lieu de ${b}`);
}

function memeCout(c, ref, ou) {
  proche(c.abonnement, ref.abonnement, `${ou} abonnement`);
  assert.deepEqual([...c.postes.keys()], Object.keys(ref.postes), `${ou} cadrans`);
  for (const [k, [kwh, euros]] of Object.entries(ref.postes)) {
    proche(c.postes.get(k).kwh, kwh, `${ou} ${k} kWh`);
    proche(c.postes.get(k).euros, euros, `${ou} ${k} €`);
  }
}

for (const s of REFERENCE) {
  test(`même calcul que la v1 : ${s.nom}`, () => {
    const r = lireReglages(JSON.stringify(s.reglages));
    const points = JSON.stringify(s.courbe) && courbeDuTexte(JSON.stringify(s.courbe));
    const d = charger(r, points, sources, jours());
    assert.equal(iso(d.premier_jour), s.premier_jour);
    assert.equal(iso(d.dernier_jour), s.dernier_jour);
    assert.deepEqual([...d.grilles.keys()].sort(), s.grilles);
    assert.deepEqual([...d.grilles_bas.keys()].sort(), s.grilles_bas);
    assert.deepEqual(d.avertissements, s.avertissements);
    for (const [lib, ref] of Object.entries(s.analyses)) {
      const a = analyser(d, deIso(ref.demande[0]), deIso(ref.demande[1]));
      const ou = `${s.nom}, ${lib}`;
      assert.equal(iso(a.debut), ref.debut, ou);
      assert.equal(iso(a.fin), ref.fin, ou);
      assert.deepEqual(a.offres, ref.offres, ou);
      assert.deepEqual(Object.fromEntries([...a.retirees].map(([o, j]) => [o, [iso(j[0]), iso(j.at(-1)), j.length]])), ref.retirees, ou);
      assert.equal(a.sim.heures_retenues, ref.heures_retenues, ou);
      assert.equal(a.sim.heures_exclues, ref.heures_exclues, ou);
      assert.deepEqual(a.sim.problemes, ref.problemes, ou);
      assert.deepEqual([...a.sim.couts.keys()], Object.keys(ref.couts), ou);
      for (const [o, parMois] of Object.entries(ref.couts)) {
        assert.deepEqual([...a.sim.couts.get(o).keys()], Object.keys(parMois), `${ou} ${o} mois`);
        for (const [m, c] of Object.entries(parMois)) memeCout(a.sim.couts.get(o).get(m), c, `${ou} ${o} ${m}`);
      }
      for (const [o, t] of Object.entries(ref.totaux)) proche(a.cout(o), t, `${ou} total ${o}`);
      for (const k of ["kwh", "kwh_hc", "heures_mesurees", "heures_attendues"]) proche(a.energie[k], ref.energie[k], `${ou} ${k}`);
      if (ref.tempo === null) assert.equal(a.tempo, null, ou);
      else {
        assert.deepEqual(a.tempo.jours, ref.tempo.jours, ou);
        assert.deepEqual([...a.tempo.postes.keys()], Object.keys(ref.tempo.postes), ou);
        for (const [k, [kwh, e]] of Object.entries(ref.tempo.postes)) {
          proche(a.tempo.postes.get(k)[0], kwh, `${ou} tempo ${k}`);
          proche(a.tempo.postes.get(k)[1], e, `${ou} tempo ${k}`);
        }
        proche(a.tempo.rouge_kwh, ref.tempo.rouge_kwh, ou);
        proche(a.tempo.rouge_euros, ref.tempo.rouge_euros, ou);
      }
      assert.deepEqual(a.pointe, ref.pointe, `${ou} pointe`);
      assert.deepEqual([...a.economies_bas.keys()], Object.keys(ref.economies_bas), ou);
      for (const [o, e] of Object.entries(ref.economies_bas)) proche(a.economies_bas.get(o), e, `${ou} économie ${o}`);
    }
    for (const [cle, ref] of Object.entries(s.semaines)) {
      const [lundi, offre] = cle.split(" ");
      const n = deIso(lundi);
      const js = joursConso(d.heures, offre, d.grilles.get(offre), d.calendriers, n, n + 6, r.heures_creuses);
      assert.equal(js.length, ref.length);
      js.forEach((j, i) => {
        const rj = ref[i];
        const ou = `${s.nom}, ${offre}, ${rj.jour}`;
        assert.equal(iso(j.jour), rj.jour, ou);
        assert.equal(j.valeur, rj.valeur, ou);
        memeCout({ abonnement: j.abonnement, postes: j.postes }, { abonnement: rj.abonnement, postes: rj.postes }, ou);
        assert.deepEqual([j.heures, j.retenues, j.estimees], [rj.heures, rj.retenues, rj.estimees], ou);
        assert.equal(j.phases.length, rj.phases.length, `${ou} phases`);
        j.phases.forEach((p, k) => {
          const [deb, fin, cadran, kwh, euros] = rj.phases[k];
          assert.deepEqual([p.debut, p.fin, p.cadran], [deb, fin, cadran], `${ou} phase ${k}`);
          proche(p.kwh, kwh, `${ou} phase ${k} kWh`);
          proche(p.euros, euros, `${ou} phase ${k} €`);
        });
      });
    }
  });
}
