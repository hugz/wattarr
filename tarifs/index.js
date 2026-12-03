// Grilles saisies à la main (offres sans bloc `cre`) : une ligne par offre (tarifs/<code>.js), toutes puissances dans
// le même fichier. Les grilles des tarifs réglementés viennent de la CRE (outils/maj-donnees.mjs → donnees/tarifs/).
import zen_estival from "./zen_estival.js";
import ejp from "./ejp.js";
import zen_week_end from "./zen_week_end.js";
import zen_week_end_hc from "./zen_week_end_hc.js";
import zen_week_end_plus from "./zen_week_end_plus.js";
import zen_week_end_plus_hc from "./zen_week_end_plus_hc.js";

export default { zen_estival, ejp, zen_week_end, zen_week_end_hc, zen_week_end_plus, zen_week_end_plus_hc };
