// "Who's who" — the office-holders Discover Canada asks you to look up ("How much do you know about your government?").
// These change (elections, appointments), so after the first import they are edited in Admin → Who's who.
// Sources checked 2026-12-08: gg.ca, pm.gc.ca, canadaspremiers.ca (Council of the Federation), provincial government /
// lieutenant governor sites, party sites, commissioner.gov.nt.ca, commissioner.gov.nu.ca. Keep `asOf` current whenever
// you edit. Full re-check for issue #53: every federal and provincial/territorial entry confirmed against its official
// source (see the verification comment on #53 for each source URL and check date). Two changes: the NWT commissioner's
// name corrected (informal "Gerry" to the formal "Gerald" used on his official commission and in Public Accounts),
// and the Nunavut commissioner shown as vacant — Eva Aariak's term ended 2026-01-14 and the office has had no
// appointee since; Lew Phillip, Deputy Commissioner, has been acting (commissioner.gov.nu.ca lists him as "Hon. Lew
// Phillip").
export const officials = {
  asOf: "2026-12-08",
  federal: [
    { role: { en: "Head of State (the Sovereign)", fr: "Chef d’État (le souverain)" }, name: "King Charles III" , nameFr: "Le roi Charles III" },
    { role: { en: "Governor General", fr: "Gouverneure générale" }, name: "Louise Arbour" },
    { role: { en: "Prime Minister (Head of Government)", fr: "Premier ministre (chef du gouvernement)" }, name: "Mark Carney" },
    { role: { en: "Party in power", fr: "Parti au pouvoir" }, name: "Liberal Party of Canada", nameFr: "Parti libéral du Canada" },
    { role: { en: "Leader of the Opposition", fr: "Chef de l’Opposition officielle" }, name: "Pierre Poilievre" },
    { role: { en: "Official Opposition party", fr: "Parti de l’Opposition officielle" }, name: "Conservative Party of Canada", nameFr: "Parti conservateur du Canada" },
    { role: { en: "Leader, Bloc Québécois", fr: "Chef du Bloc Québécois" }, name: "Yves-François Blanchet" },
    { role: { en: "Leader, New Democratic Party", fr: "Chef du Nouveau Parti démocratique" }, name: "Avi Lewis" },
    { role: { en: "Leader, Green Party", fr: "Chef du Parti vert" }, name: "Mike Morrice" },
  ],
  // code → [premier, Lieutenant Governor (provinces) or Commissioner (territories)]
  provinces: {
    NL: { premier: "Tony Wakeham", crown: "Joan Marie Aylward" },
    PE: { premier: "Rob Lantz", crown: "Wassim Salamoun" },
    NS: { premier: "Tim Houston", crown: "Mike Savage" },
    NB: { premier: "Susan Holt", crown: "Louise Imbeault" },
    QC: { premier: "Paul St-Pierre Plamondon", crown: "Manon Jeannotte" },
    ON: { premier: "Doug Ford", crown: "Edith Dumont" },
    MB: { premier: "Wab Kinew", crown: "Anita Neville" },
    SK: { premier: "Scott Moe", crown: "Bernadette McIntyre" },
    AB: { premier: "Danielle Smith", crown: "Salma Lakhani" },
    BC: { premier: "Lorne Doerkson", crown: "Wendy Lisogar-Cocchia" },
    YT: { premier: "Currie Dixon", crown: "Adeline Webber" },
    NT: { premier: "R.J. Simpson", crown: "Gerald Kisoun" },
    NU: { premier: "John Main", crown: "Vacant (Lew Phillip, Deputy Commissioner, acting)" },
  },
};
