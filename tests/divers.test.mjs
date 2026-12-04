// Lecture des fichiers (EDF, Enedis), calendriers, réglages, assistant, données de la CRE.
import { test } from "node:test";
import assert from "node:assert/strict";
import { analyser, calendriers, charger } from "../moteur/calcul.js";
import { joursFeries, paques } from "../moteur/calendrier.js";
import { CATALOGUE } from "../moteur/catalogue.js";
import { courbeDuTexte, courbeEnTexte, decoder, lire } from "../moteur/formats/index.js";
import { lireCourbe as lireEnedis } from "../moteur/formats/enedis.js";
import { cadranA, lirePlage, textePlage } from "../moteur/offres.js";
import * as rg from "../moteur/reglages.js";
import { DEMI_HEURE, deIso, instant, iso, jour, jourLocal, local } from "../moteur/temps.js";
import { lireTableau, verifier } from "../app/assistant.js";
import { derniereSemaineComplete } from "../app/jour.js";
import { grillesCre } from "../outils/maj-donnees.mjs";
import { jours, sources } from "./aide.mjs";

let graine = 1;
const hasard = () => ((graine = (graine * 16807) % 2147483647) / 2147483647);

/** Faux export EDF : un bloc par jour, heures de FIN de demi-heure décroissantes, « 00:00:00 » = minuit qui finit la
 * journée, en Latin-1 ; au passage à l'heure d'hiver, 02:00 et 02:30 deux fois. */
function edfCsv(premier, n) {
  const lignes = ["", "Récapitulatif de mes puissances atteintes en W", "", "Date et heure de relève par le distributeur;Puissance atteinte (W);Nature de la donnée", ""];
  for (let k = 0; k < n; k++) {
    const j = premier + k;
    const [a, m, d] = iso(j).split("-");
    lignes.push(`${d}/${m}/${a};;`);
    const fins = [];
    for (let t = instant(j, 0) + DEMI_HEURE; t <= instant(j + 1, 0); t += DEMI_HEURE) fins.push(local(t));
    for (const l of fins.reverse()) lignes.push(`${String(Math.floor(l.minute / 60)).padStart(2, "0")}:${String(l.minute % 60).padStart(2, "0")}:00;${Math.round(100 + 2300 * hasard())};Réelle`);
  }
  return new Uint8Array([...lignes.join("\n")].map((c) => c.charCodeAt(0) & 0xff)); // Latin-1
}

/** Faux export Enedis : horodate locale du DÉBUT de la demi-heure (malgré l'en-tête), croissante, UTF-8. */
function enedisCsv(premier, n, sans = []) {
  const lignes = ["Courbe de charge Linky (pas 30 min) - PRM 00000000000000", "Horodate fin de pas;Puissance moyenne (W)"];
  for (let k = 0; k < n; k++) {
    if (sans.includes(premier + k)) continue;
    for (let m = 0; m < 1440; m += 30) {
      if (instant(premier + k, m, 0) === null) continue; // heure qui n'existe pas
      lignes.push(`${iso(premier + k)}T${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}:00;${Math.round((100 + 2300 * hasard()) / 10) * 10}`);
    }
  }
  return new TextEncoder().encode(lignes.join("\n") + "\n");
}

test("fichier EDF : 48 demi-heures par jour, 50 au passage à l'heure d'hiver, rien d'inventé à l'heure d'été", () => {
  const debut = jour(2026, 10, 24);
  const v = verifier("mes-puissances-atteintes-30min.csv", edfCsv(debut, 3));
  assert.equal(v.erreur, null);
  assert.equal(v.format, "Espace client EDF");
  assert.deepEqual([iso(v.premier), iso(v.dernier), v.jours], ["2026-10-24", "2026-10-26", 3]);
  assert.equal(v.points.length, 48 + 50 + 48);
  assert.ok(v.points.every(([t], i) => i === 0 || t - v.points[i - 1][0] === DEMI_HEURE));
  const ete = lire(decoder(edfCsv(jour(2026, 3, 29), 1)));
  assert.equal(ete.points.length, 46);
});

test("fichier Enedis : horodate au début de la demi-heure, heure d'hiver en double ignorée, jour absent manquant", () => {
  const texte = new TextDecoder().decode(enedisCsv(jour(2026, 9, 1), 3));
  const r = lire(texte);
  assert.equal(r.format.code, "enedis");
  assert.equal(local(r.points[0][0]).minute, 30); // noté 00:00 = demi-heure qui finit à 00:30
  assert.equal(r.points[0][1], Number(texte.split("\n")[2].split(";")[1]));
  assert.equal(lireEnedis(new TextDecoder().decode(enedisCsv(jour(2026, 10, 25), 1))).length, 46);
  assert.equal(lireEnedis(new TextDecoder().decode(enedisCsv(jour(2026, 3, 29), 1))).length, 46);
  assert.equal(lireEnedis(new TextDecoder().decode(enedisCsv(jour(2026, 9, 1), 3, [jour(2026, 9, 2)]))).length, 96);
  assert.deepEqual(lireEnedis(decoder(edfCsv(jour(2026, 9, 1), 2))), []); // chacun ignore le fichier de l'autre
  assert.equal(lire(decoder(edfCsv(jour(2026, 9, 1), 2))).format.code, "edf");
  assert.match(verifier("export.zip", new Uint8Array([80, 75])).erreur, /zip/);
  assert.match(verifier("x.csv", new TextEncoder().encode("a;b\n1;2")).erreur, /Aucune mesure/);
});

test("courbe gardée dans le navigateur : dates et watts seuls, relue à l'identique, trous compris", () => {
  const points = lire(decoder(edfCsv(jour(2026, 1, 5), 3))).points;
  const troue = [...points.slice(0, 10), ...points.slice(12)];
  const texte = courbeEnTexte(troue);
  assert.deepEqual(courbeDuTexte(texte), troue);
  assert.ok(!texte.includes("Réelle") && !texte.includes("PRM"));
  assert.equal(texte.match(/null/g).length, 2);
  assert.deepEqual(courbeDuTexte(courbeEnTexte([])), []);
});

test("jours fériés du Code du travail et Pâques", () => {
  assert.equal(iso(paques(2026)), "2026-04-05");
  assert.deepEqual([...joursFeries(2026)].sort((a, b) => a - b).map(iso), ["2026-01-01", "2026-04-06", "2026-05-01", "2026-05-08",
    "2026-05-14", "2026-05-25", "2026-07-14", "2026-08-15", "2026-11-01", "2026-11-11", "2026-12-25"]);
  const cal = calendriers({}, "ven");
  assert.equal(cal.week_end.get(jour(2026, 5, 14)), "reduit"); // Ascension
  assert.equal(cal.week_end.get(jour(2026, 5, 15)), "semaine");
  assert.equal(cal.week_end_plus.get(jour(2026, 5, 15)), "reduit"); // vendredi choisi
});

test("EJP : de 1h à 7h toujours prix normal ; un jour d'hiver inconnu est exclu pour toutes les offres", () => {
  const o = CATALOGUE.get("ejp");
  const n = jour(2026, 1, 15);
  const vide = { ejp: new Map() };
  assert.equal(cadranA(o, n, 3 * 60, vide, []), "normal");
  assert.equal(cadranA(o, n, 9 * 60, vide, []), null);
  assert.equal(cadranA(o, n, 30, { ejp: new Map([[n - 1, "pointe"]]) }, []), "pointe"); // de 0h à 1h : la veille
  const points = [];
  for (let t = instant(jour(2026, 11, 20), 0) + DEMI_HEURE; t <= instant(jour(2026, 11, 27), 0); t += DEMI_HEURE) points.push([t, 1000]);
  const j = jours();
  j.ejp = new Map([...j.ejp].filter(([k]) => k !== jour(2026, 11, 23)));
  const d = charger({ puissance_kva: 9, heures_creuses: null, jour_choisi: "mer" }, points, sources, j);
  const a = analyser(d, jour(2026, 11, 21), jour(2026, 11, 25));
  assert.ok(a.offres.includes("ejp"));
  assert.equal(a.sim.heures_exclues, 18); // 7h-24h du 23 et 0h-1h du 24
  assert.ok(a.sim.problemes.some((p) => p.startsWith("jour EJP inconnu pour 1 jour(s) (du 23/11/2026")));
});

test("réglages : aller-retour, jour choisi et puissance vérifiés", () => {
  const r = { puissance_kva: 6, heures_creuses: { plages: [lirePlage("00:30-06:30"), lirePlage("13:00-15:00")], plages_ete: [lirePlage("01:30-06:30")] }, jour_choisi: "ven" };
  assert.deepEqual(rg.lire(rg.ecrire(r)), r);
  assert.deepEqual(rg.lire(rg.ecrire({ ...r, heures_creuses: null })).heures_creuses, null);
  assert.throws(() => rg.lire('{"puissance_kva": 7}'));
  assert.throws(() => rg.lire('{"puissance_kva": 9, "jour_choisi": "dim"}'));
  assert.equal(textePlage(lirePlage("22h30-6h")), "22h30-6h");
  assert.throws(() => lirePlage("25:00-06:00"));
});

test("assistant : plages à la demi-heure, sans chevauchement ; passage de minuit", () => {
  assert.deepEqual(lireTableau([["22:00", "06:00"]]), { plages: [[1320, 360]], problemes: [] });
  assert.deepEqual(lireTableau([["23:00", "06:00"], ["05:00", "07:00"]]).problemes, ["Deux plages se chevauchent."]);
  assert.deepEqual(lireTableau([["10:00", "10:00"]]).problemes, ["10:00-10:00 : plage vide."]);
  assert.match(lireTableau([["10:15", "11:00"]]).problemes[0], /demi-heure/);
  assert.deepEqual(lireTableau([["", "06:00"]]).plages, []);
});

test("dernière semaine complète : le lundi de la dernière semaine dont le dimanche a des données", () => {
  assert.equal(iso(derniereSemaineComplete(jour(2026, 1, 1), jour(2026, 10, 27))), "2026-10-19");
  assert.equal(iso(derniereSemaineComplete(jour(2026, 1, 1), jour(2026, 10, 25))), "2026-10-19");
  assert.equal(iso(derniereSemaineComplete(jour(2026, 10, 22), jour(2026, 10, 24))), "2026-10-22");
});

test("open data de la CRE : une grille par puissance, depuis 2022, prix TTC", () => {
  const csv = "﻿DATE_DEBUT;DATE_FIN;P_SOUSCRITE;PART_FIXE_HT;PART_FIXE_TTC;PART_VARIABLE_HT;PART_VARIABLE_TTC\n"
    + "01/08/2021;31/01/2022;6;100,00;120,123456;0,1;0,15\n"
    + "01/02/2022;;6;110,00;132,5;0,11;0,1740\n01/02/2022;;7;1;1;1;1\n01/02/2022;;9;140;165,1;0,11;0,1740\n";
  const g = grillesCre(csv, "base");
  assert.deepEqual(Object.keys(g).sort(), ["6", "9"]);
  assert.deepEqual(g[6].map((p) => [p.debut, p.fin, p.abonnement_an, p.kwh.base]), [["2022-02-01", null, 132.5, 0.174]]);
  assert.ok(g[6][0].source.startsWith("CRE, Option_Base.csv"));
  assert.equal(jourLocal(Date.UTC(2026, 0, 1)), deIso("2026-01-01"));
});

test("noms des fichiers publiés : aucun mot visé par les bloqueurs de publicité (sinon le site ne s'affiche plus)", async () => {
  const { readdirSync } = await import("node:fs");
  const fichiers = ["app", "moteur", "offres", "tarifs", "css", "assets", "exemple"].flatMap((d) => readdirSync(new URL(`../${d}/`, import.meta.url), { recursive: true }).map((f) => `${d}/${f}`));
  const interdits = /analy|stat|track|kpi|metric|pixel|beacon|telemetr|\bads?\b|advert|banner|\bpub|promo|sponsor|affiliat|counter|tag(s|manager)?\b/i;
  assert.deepEqual(fichiers.filter((f) => interdits.test(f)), []);
});

test("l'exemple de l'étape 3 : un fichier EDF lisible, sans renseignement personnel, avec des réglages valides", async () => {
  const { readFileSync } = await import("node:fs");
  const exemple = await import("../app/exemple.js");
  const octets = readFileSync(new URL(`../${exemple.FICHIER}`, import.meta.url));
  const v = verifier(exemple.FICHIER, octets);
  assert.equal(v.erreur, null);
  assert.equal(v.format, "Espace client EDF");
  assert.ok(v.jours > 365, "au moins un an, pour voir un été et un hiver");
  assert.deepEqual(rg.lire(rg.ecrire(exemple.REGLAGES)), exemple.REGLAGES);
  const texte = decoder(octets);
  assert.ok(!/[1-9]\d{13}/.test(texte), "aucun n° de compteur (PRM) dans le fichier");
  assert.ok(texte.split(/\r?\n/).every((l) => !l.trim() || /^(\d{2}\/\d{2}\/\d{4};;|\d{2}:\d{2}:\d{2};\d+;Réelle|R.capitulatif|Date et heure de rel.ve)/.test(l)),
    "seulement l'en-tête d'EDF et des mesures");
});

test("comparaison annuelle : même période un an plus tôt, consommation de chaque mois", async () => {
  const { unAnPlusTot } = await import("../moteur/periodes.js");
  const { consommationParMois, energie } = await import("../moteur/indicateurs.js");
  const { heuresDeLaCourbe } = await import("../moteur/conso.js");
  assert.deepEqual(unAnPlusTot([jour(2025, 12, 1), jour(2026, 11, 30)]).map(iso), ["2024-12-01", "2025-11-30"]);
  assert.deepEqual(unAnPlusTot([jour(2028, 2, 29), jour(2028, 3, 31)]).map(iso), ["2027-02-28", "2027-03-31"]);
  const heures = heuresDeLaCourbe(lire(decoder(edfCsv(jour(2026, 1, 30), 4))).points);
  const parMois = consommationParMois(heures, jour(2026, 1, 30), jour(2026, 2, 2));
  assert.deepEqual([...parMois.keys()], ["2026-01", "2026-02"]);
  const total = [...parMois.values()].reduce((s, x) => s + x, 0);
  assert.ok(Math.abs(total - energie(heures, jour(2026, 1, 30), jour(2026, 2, 2)).kwh) < 1e-9);
});
