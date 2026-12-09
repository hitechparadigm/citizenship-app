// "Your province" questions, generated from the published Who's who (Admin → Who's who) and the province list.
// The official guide covers Canada as a whole, but tests may include a question about where you live, so learners get
// a short set for their own province or territory. Because the names come from the published office-holders, the
// questions update by themselves when an admin edits Who's who and publishes.
import type { Content, Question } from "../types";
import type { Localized } from "../i18n";
import { PROVINCES } from "../data/provinces";

type Region = "atlantic" | "central" | "prairie" | "west" | "north";
const REGION: Record<string, Region> = { NL: "atlantic", PE: "atlantic", NS: "atlantic", NB: "atlantic", QC: "central", ON: "central", MB: "prairie", SK: "prairie", AB: "prairie", BC: "west", YT: "north", NT: "north", NU: "north" };
// The five regions as Discover Canada / Découvrir le Canada name them.
const REGION_NAME: Record<Region, { en: string; fr: string }> = {
  atlantic: { en: "the Atlantic Provinces", fr: "les provinces de l’Atlantique" },
  central: { en: "Central Canada", fr: "le Centre du Canada" },
  prairie: { en: "the Prairie Provinces", fr: "les provinces des Prairies" },
  west: { en: "the West Coast", fr: "la côte Ouest" },
  north: { en: "the Northern Territories", fr: "les territoires du Nord" },
};
// French needs the right preposition and article for each name.
const DE: Record<string, string> = { NL: "de Terre-Neuve-et-Labrador", PE: "de l’Île-du-Prince-Édouard", NS: "de la Nouvelle-Écosse", NB: "du Nouveau-Brunswick", QC: "du Québec", ON: "de l’Ontario", MB: "du Manitoba", SK: "de la Saskatchewan", AB: "de l’Alberta", BC: "de la Colombie-Britannique", YT: "du Yukon", NT: "des Territoires du Nord-Ouest", NU: "du Nunavut" };
// Legislature: the National Assembly (Quebec), the House of Assembly (Newfoundland and Labrador, Nova Scotia), else the Legislative Assembly.
const LEG = (code: string): "national" | "house" | "legislative" => (code === "QC" ? "national" : code === "NL" || code === "NS" ? "house" : "legislative");
const LEG_NAME = { national: { en: "the National Assembly", fr: "l’Assemblée nationale" }, house: { en: "the House of Assembly", fr: "la Chambre d’assemblée" }, legislative: { en: "the Legislative Assembly", fr: "l’Assemblée législative" }, commons: { en: "the House of Commons", fr: "la Chambre des communes" } };
// One economy or landmark fact per province, from the guide's "Canada's Regions" chapter (#20). Short noun phrases, like the
// options of a real exam question, so they work as both the right answer and as distractors for other provinces.
const FACT: Record<string, Localized> = {
  NL: { en: "Off-shore oil and gas, after a long history of fisheries", fr: "Le pétrole et le gaz extracôtiers, après une longue histoire de pêches" },
  PE: { en: "Red soil and potato farming", fr: "Le sol rouge et la culture de la pomme de terre" },
  NS: { en: "Shipbuilding, fisheries and offshore oil and gas", fr: "La construction navale, les pêches et le pétrole extracôtier" },
  NB: { en: "Forestry, fisheries and mining", fr: "La foresterie, les pêches et les mines" },
  QC: { en: "Hydro-electricity and pulp and paper", fr: "L’hydroélectricité et les pâtes et papiers" },
  ON: { en: "The Great Lakes and the Niagara region", fr: "Les Grands Lacs et la région du Niagara" },
  MB: { en: "Portage and Main, the most famous street intersection in Canada", fr: "L’angle de l’avenue Portage et de la rue Main, l’intersection la plus célèbre du Canada" },
  SK: { en: "The world’s richest deposits of uranium and potash", fr: "Les plus riches gisements d’uranium et de potasse au monde" },
  AB: { en: "Oil, gas and the oil sands", fr: "Le pétrole, le gaz et les sables bitumineux" },
  BC: { en: "Forestry products, about half of all goods made", fr: "Les produits forestiers, soit environ la moitié de sa production" },
  YT: { en: "Mount Logan, Canada’s highest mountain", fr: "Le mont Logan, la plus haute montagne du Canada" },
  NT: { en: "The diamond capital of North America", fr: "La capitale du diamant de l’Amérique du Nord" },
  NU: { en: "Inuktitut, an official language, and a population about 85% Inuit", fr: "L’inuktitut, langue officielle, et une population inuite d’environ 85 pour 100" },
};

/** Small deterministic shuffle, so a question's option order is stable for its id (stats and review stay consistent). */
function seeded(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; };
}
function mcq(id: string, chapter: string, code: string, prompt: Localized, right: Localized, wrong: Localized[], explanation: Localized): Question {
  const rnd = seeded(id);
  const pool = wrong.filter((w) => w.en !== right.en);
  const distract = pool.map((w) => [rnd(), w] as const).sort((a, b) => a[0] - b[0]).slice(0, 3).map((x) => x[1]);
  const options = [right, ...distract].map((o) => [rnd(), o] as const).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
  return { id, chapter, province: code, prompt, options, correct: options.indexOf(right), explanation };
}

/** The questions for one province or territory (empty if the code is unknown). Names need published Who's who data. */
export function provinceQuestions(c: Content, code: string | undefined): Question[] {
  const p = PROVINCES.find((x) => x.code === code);
  if (!p) return [];
  const terr = !!p.territory, de = DE[p.code], kindFr = terr ? `le territoire ${de}` : `la province ${de}`;
  const others = PROVINCES.filter((x) => x.code !== p.code);
  const off = c.officials, mine = off?.provinces?.[p.code], asOf = off?.asOf ?? "";
  const day = (loc: string) => { try { return new Date(asOf + "T12:00:00").toLocaleDateString(loc, { year: "numeric", month: "long", day: "numeric" }); } catch { return asOf; } };
  const asOfTxt = { en: asOf ? ` (as of ${day("en-CA")})` : "", fr: asOf ? ` (au ${day("fr-CA")})` : "" };
  const id = (k: string) => `prov-${p.code}-${k}`;
  const qs: Question[] = [];

  qs.push(mcq(id("capital"), "regions", p.code,
    { en: `What is the capital of ${p.name.en}?`, fr: `Quelle est la capitale ${de}?` },
    p.capital, others.map((x) => x.capital),
    { en: `${p.capital.en} is the capital of ${p.name.en}.`, fr: `${p.capital.fr} est la capitale ${de}.` }));

  qs.push(mcq(id("region"), "regions", p.code,
    { en: `Which region of Canada is ${p.name.en} part of?`, fr: `À quelle région du Canada appartient ${kindFr}?` },
    REGION_NAME[REGION[p.code]], Object.values(REGION_NAME),
    { en: `Discover Canada describes five regions; ${p.name.en} is in ${REGION_NAME[REGION[p.code]].en}.`, fr: `Découvrir le Canada décrit cinq régions; ${kindFr} fait partie ${REGION_NAME[REGION[p.code]].fr.replace(/^les /, "des ").replace(/^le /, "du ").replace(/^la /, "de la ")}.` }));

  qs.push(mcq(id("fact"), "regions", p.code,
    { en: `Which of these is true about ${p.name.en}?`, fr: `Lequel de ces faits est exact à propos ${de}?` },
    FACT[p.code], others.map((x) => FACT[x.code]),
    { en: `This is one of the facts Discover Canada's "Canada's Regions" chapter gives for ${p.name.en}.`, fr: `C’est un des faits donnés par le chapitre « Les régions du Canada » du guide à propos ${de}.` }));

  qs.push(mcq(id("head"), "government", p.code,
    { en: `Who is the head of the government of ${p.name.en}?`, fr: `Qui dirige le gouvernement ${de}?` },
    { en: "The Premier", fr: "Le premier ministre" },
    [{ en: "The Prime Minister of Canada", fr: "Le premier ministre du Canada" }, { en: terr ? "The Commissioner" : "The Lieutenant Governor", fr: terr ? "Le commissaire" : "Le lieutenant-gouverneur" }, { en: "The Governor General", fr: "Le gouverneur général" }, { en: "The mayor of the capital", fr: "Le maire de la capitale" }],
    { en: `In each province and territory, the Premier leads the government, much as the Prime Minister does federally.`, fr: `Dans chaque province et territoire, le premier ministre dirige le gouvernement, comme le premier ministre du Canada au fédéral.` }));

  qs.push(terr
    ? mcq(id("crownrole"), "government", p.code,
        { en: `Who represents the federal government in ${p.name.en} and plays a ceremonial role?`, fr: `Qui représente le gouvernement fédéral ${de === "des Territoires du Nord-Ouest" ? "dans les Territoires du Nord-Ouest" : "au " + p.name.fr} et joue un rôle protocolaire?` },
        { en: "The Commissioner", fr: "Le commissaire" },
        [{ en: "The Premier", fr: "Le premier ministre" }, { en: "The Lieutenant Governor", fr: "Le lieutenant-gouverneur" }, { en: "The Governor General", fr: "Le gouverneur général" }, { en: "The Speaker", fr: "Le président de l’Assemblée" }],
        { en: "In the three territories, the Commissioner represents the federal government and plays a ceremonial role.", fr: "Dans les trois territoires, le commissaire représente le gouvernement fédéral et joue un rôle protocolaire." })
    : mcq(id("crownrole"), "government", p.code,
        { en: `Who represents the Sovereign in ${p.name.en}?`, fr: `Qui représente le souverain ${p.code === "QC" ? "au Québec" : "dans " + kindFr.replace(/^la province /, "la province ")}?` },
        { en: "The Lieutenant Governor", fr: "Le lieutenant-gouverneur" },
        [{ en: "The Premier", fr: "Le premier ministre" }, { en: "The Governor General", fr: "Le gouverneur général" }, { en: "The Commissioner", fr: "Le commissaire" }, { en: "The Speaker", fr: "Le président de l’Assemblée" }],
        { en: "In each of the ten provinces, the Sovereign is represented by the Lieutenant Governor, appointed by the Governor General on the advice of the Prime Minister.", fr: "Dans chacune des dix provinces, le souverain est représenté par le lieutenant-gouverneur, nommé par le gouverneur général sur l’avis du premier ministre." }));

  qs.push(mcq(id("legislature"), "government", p.code,
    { en: `What is the elected legislature of ${p.name.en} called?`, fr: `Comment s’appelle l’assemblée élue ${de}?` },
    LEG_NAME[LEG(p.code)], [LEG_NAME.national, LEG_NAME.house, LEG_NAME.legislative, LEG_NAME.commons],
    { en: `${p.name.en}’s elected members sit in ${LEG_NAME[LEG(p.code)].en}. The House of Commons is the federal Parliament in Ottawa.`, fr: `Les élus ${de} siègent à ${LEG_NAME[LEG(p.code)].fr}. La Chambre des communes est le Parlement fédéral, à Ottawa.` }));

  // Names: only when Who's who has been published for this province.
  if (mine?.premier) {
    const names = others.map((x) => off!.provinces[x.code]?.premier).filter(Boolean).map((n) => ({ en: n!, fr: n! }));
    qs.push(mcq(id("premier"), "government", p.code,
      { en: `Who is the Premier of ${p.name.en}?`, fr: `Qui occupe la fonction de premier ministre ${de}?` },
      { en: mine.premier, fr: mine.premier }, names,
      { en: `${mine.premier} is the Premier of ${p.name.en}${asOfTxt.en}. Premiers change after elections — check again before your test.`, fr: `${mine.premier} occupe la fonction de premier ministre ${de}${asOfTxt.fr}. Cela change après une élection : vérifiez avant votre examen.` }));
  }
  if (mine?.crown) {
    const names = others.map((x) => off!.provinces[x.code]?.crown).filter(Boolean).map((n) => ({ en: n!, fr: n! }));
    qs.push(mcq(id("crown"), "government", p.code,
      terr ? { en: `Who is the Commissioner of ${p.name.en}?`, fr: `Qui occupe la fonction de commissaire ${de}?` } : { en: `Who is the Lieutenant Governor of ${p.name.en}?`, fr: `Qui occupe la fonction de lieutenant-gouverneur ${de}?` },
      { en: mine.crown, fr: mine.crown }, names,
      terr ? { en: `${mine.crown} is the Commissioner of ${p.name.en}${asOfTxt.en}.`, fr: `${mine.crown} occupe la fonction de commissaire ${de}${asOfTxt.fr}.` }
           : { en: `${mine.crown} is the Lieutenant Governor of ${p.name.en}${asOfTxt.en}, representing the King in the province.`, fr: `${mine.crown} occupe la fonction de lieutenant-gouverneur ${de}${asOfTxt.fr} et représente le roi dans la province.` }));
  }
  return qs;
}
