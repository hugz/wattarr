// L'heure de Paris calculée par moteur/temps.js, comparée à celle du navigateur (Intl), heure par heure de 2014 à 2035.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as t from "../moteur/temps.js";

const paris = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  hourCycle: "h23",
});

function parIntl(ms) {
  const p = Object.fromEntries(paris.formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return { jour: t.jour(+p.year, +p.month, +p.day), minute: +p.hour * 60 + +p.minute };
}

test("heure de Paris identique à Intl, chaque demi-heure de 2014 à 2035", () => {
  const debut = Date.UTC(2014, 0, 1);
  const fin = Date.UTC(2036, 0, 1);
  for (let ms = debut; ms < fin; ms += t.DEMI_HEURE) {
    const a = t.local(ms);
    const b = parIntl(ms);
    if (a.jour !== b.jour || a.minute !== b.minute) assert.fail(`${new Date(ms).toISOString()} : ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);
  }
});

test("jours, semaines, mois", () => {
  const n = t.jour(2026, 3, 29);
  assert.equal(t.iso(n), "2026-03-29");
  assert.equal(t.deIso("2026-03-29"), n);
  assert.equal(t.deIso("2026-02-30"), null);
  assert.equal(t.jourSemaine(n), 6); // dimanche
  assert.equal(t.jourSemaine(t.jour(2026, 12, 3)), 3); // jeudi
  assert.equal(t.iso(t.moinsMois(t.jour(2026, 5, 31), 3)), "2026-02-28");
  assert.equal(t.iso(t.moinsMois(t.jour(2026, 1, 15), 13)), "2024-12-15");
  assert.equal(t.cleMois(n), "2026-03");
});

test("changements d'heure : jours de 23 et 25 heures, heures en double ou absentes", () => {
  assert.equal(t.heuresDuJour(t.jour(2026, 3, 29)), 23);
  assert.equal(t.heuresDuJour(t.jour(2026, 10, 25)), 25);
  assert.equal(t.heuresDuJour(t.jour(2026, 6, 1)), 24);
  const ete = t.jour(2026, 3, 29);
  assert.equal(t.instant(ete, 2 * 60 + 30), null); // 2h30 n'existe pas
  const hiver = t.jour(2026, 10, 25);
  assert.equal(t.instant(hiver, 2 * 60, 0), Date.UTC(2026, 9, 25, 0)); // 2h, heure d'été
  assert.equal(t.instant(hiver, 2 * 60, 1), Date.UTC(2026, 9, 25, 1)); // 2h, heure d'hiver
  assert.equal(t.minuit(t.jour(2026, 7, 14)), Date.UTC(2026, 6, 13, 22));
});
