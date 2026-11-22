import type { Localized } from "../i18n";

/** Provinces and territories, in the guide's order of Confederation-era listing (east → west, then north). */
export const PROVINCES: { code: string; name: Localized; capital: Localized; territory?: boolean }[] = [
  { code: "NL", name: { en: "Newfoundland and Labrador", fr: "Terre-Neuve-et-Labrador" }, capital: { en: "St. John’s", fr: "St. John’s" } },
  { code: "PE", name: { en: "Prince Edward Island", fr: "Île-du-Prince-Édouard" }, capital: { en: "Charlottetown", fr: "Charlottetown" } },
  { code: "NS", name: { en: "Nova Scotia", fr: "Nouvelle-Écosse" }, capital: { en: "Halifax", fr: "Halifax" } },
  { code: "NB", name: { en: "New Brunswick", fr: "Nouveau-Brunswick" }, capital: { en: "Fredericton", fr: "Fredericton" } },
  { code: "QC", name: { en: "Quebec", fr: "Québec" }, capital: { en: "Québec City", fr: "Québec" } },
  { code: "ON", name: { en: "Ontario", fr: "Ontario" }, capital: { en: "Toronto", fr: "Toronto" } },
  { code: "MB", name: { en: "Manitoba", fr: "Manitoba" }, capital: { en: "Winnipeg", fr: "Winnipeg" } },
  { code: "SK", name: { en: "Saskatchewan", fr: "Saskatchewan" }, capital: { en: "Regina", fr: "Regina" } },
  { code: "AB", name: { en: "Alberta", fr: "Alberta" }, capital: { en: "Edmonton", fr: "Edmonton" } },
  { code: "BC", name: { en: "British Columbia", fr: "Colombie-Britannique" }, capital: { en: "Victoria", fr: "Victoria" } },
  { code: "YT", name: { en: "Yukon", fr: "Yukon" }, capital: { en: "Whitehorse", fr: "Whitehorse" }, territory: true },
  { code: "NT", name: { en: "Northwest Territories", fr: "Territoires du Nord-Ouest" }, capital: { en: "Yellowknife", fr: "Yellowknife" }, territory: true },
  { code: "NU", name: { en: "Nunavut", fr: "Nunavut" }, capital: { en: "Iqaluit", fr: "Iqaluit" }, territory: true },
];
