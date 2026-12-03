// Thème choisi, appliqué avant l'affichage (pour éviter un éclair de la mauvaise couleur) : sombre par défaut.
// Script classique, chargé dans <head> avant la feuille de style ; le reste de l'app suit (app/main.js).
(function () {
  try {
    var t = localStorage.getItem("wattarr-theme");
    if (t === "appareil") t = matchMedia("(prefers-color-scheme: light)").matches ? "clair" : "sombre";
    document.documentElement.dataset.theme = t === "clair" ? "clair" : "sombre";
  } catch (e) { /* stockage indisponible : sombre */ }
})();
