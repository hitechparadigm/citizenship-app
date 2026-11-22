// Chapters follow the structure of "Discover Canada" (IRCC).
// Lesson text is ORIGINAL study notes (not copied from the guide).
// Body supports a tiny markdown subset: paragraphs, "- " bullets, **bold**.

export const chapters = [
  { id: "rights", order: 1, icon: "⚖️", title: { en: "Rights and Responsibilities", fr: "Droits et responsabilités" } },
  { id: "who", order: 2, icon: "🍁", title: { en: "Who We Are", fr: "Qui nous sommes" } },
  { id: "history", order: 3, icon: "📜", title: { en: "Canada's History", fr: "L'histoire du Canada" } },
  { id: "modern", order: 4, icon: "🏙️", title: { en: "Modern Canada", fr: "Le Canada moderne" } },
  { id: "government", order: 5, icon: "🏛️", title: { en: "How Canadians Govern Themselves", fr: "Le gouvernement" } },
  { id: "elections", order: 6, icon: "🗳️", title: { en: "Federal Elections", fr: "Les élections fédérales" } },
  { id: "justice", order: 7, icon: "👩‍⚖️", title: { en: "The Justice System", fr: "Le système judiciaire" } },
  { id: "symbols", order: 8, icon: "🏒", title: { en: "Canadian Symbols", fr: "Les symboles canadiens" } },
  { id: "economy", order: 9, icon: "💼", title: { en: "Canada's Economy", fr: "L'économie" } },
  { id: "regions", order: 10, icon: "🗺️", title: { en: "Canada's Regions", fr: "Les régions du Canada" } },
];

export const lessons = [
  { id: "rights-1", chapter: "rights", order: 1, free: true, title: { en: "Where Canadian rights come from" }, body: { en:
`Canadian freedoms rest on centuries of tradition. Two big building blocks:

- **Magna Carta (1215)** — the English charter that started the idea that even rulers must obey the law.
- **The Charter of Rights and Freedoms (1982)** — added to the Constitution and begins by recognizing the supremacy of God and the rule of law.

The Constitution Act, 1867 describes the goal of **"Peace, Order and Good Government"**, a phrase worth remembering for the test.` } },
  { id: "rights-2", chapter: "rights", order: 2, title: { en: "Freedoms protected by the Charter" }, body: { en:
`The Charter protects **fundamental freedoms**:

- freedom of conscience and religion
- freedom of thought, belief, opinion and expression (including speech and the press)
- freedom of peaceful assembly
- freedom of association

It also protects **mobility rights** (live and work anywhere in Canada, leave and return freely), **Aboriginal peoples' rights**, **official language rights**, **minority language education rights** and **multiculturalism**.

**Habeas corpus** means a person who is detained can challenge that detention in court.` } },
  { id: "rights-3", chapter: "rights", order: 3, title: { en: "Responsibilities of citizens" }, body: { en:
`Rights come with responsibilities. Know this list:

- obeying the law
- taking responsibility for yourself and your family (getting a job, taking care of family)
- serving on a jury when called
- voting in elections
- helping others in the community (volunteering)
- protecting and enjoying our heritage and environment

Military service is **not** compulsory, but serving in the Canadian Forces, police or fire services is an honourable choice. Men and women are **equal** under the law.` } },
  { id: "who-1", chapter: "who", order: 1, title: { en: "Indigenous peoples, French and English" }, body: { en:
`Canada was built by three founding peoples: **Aboriginal, French and British**.

Indigenous peoples are recognized in three groups: **First Nations, Inuit and Métis**. "Inuit" means *the people* in Inuktitut. The Métis are a distinct people of mixed Indigenous and European ancestry.

From the 1800s until the 1980s many Indigenous children were placed in **residential schools**. In **2008** Ottawa formally apologized.

**English and French** are the official languages (Official Languages Act, **1969**). Acadians descend from French colonists who arrived in the Maritimes from **1604**; many were deported during the **Great Upheaval (1755–1763)**. In **2006** the House of Commons recognized that Quebecers form a nation within a united Canada.` } },
  { id: "history-1", chapter: "history", order: 1, title: { en: "Explorers and New France" }, body: { en:
`- **Vikings** reached Newfoundland about 1,000 years ago (L'Anse aux Meadows).
- **John Cabot** mapped the Atlantic shore in **1497**.
- **Jacques Cartier** made three voyages (1534–1542) up the St. Lawrence; the word *kanata* (village) became "Canada".
- **Samuel de Champlain** helped found the first European settlement north of Florida (1604) and founded **Quebec City in 1608**.
- The **Hudson's Bay Company** received trading rights in **1670**.
- In **1759** the British defeated the French at the **Plains of Abraham**.` } },
  { id: "history-2", chapter: "history", order: 2, title: { en: "From Loyalists to responsible government" }, body: { en:
`- **Quebec Act (1774):** religious freedom for Catholics, French civil law.
- **Loyalists:** more than 40,000 people loyal to the Crown came north after the American Revolution.
- **Constitutional Act (1791):** created Upper Canada (Ontario) and Lower Canada (Quebec).
- **1793:** Upper Canada moved to abolish slavery; slavery ended across the British Empire in **1833**.
- **War of 1812:** Sir Isaac Brock, Laura Secord and Charles de Salaberry defended Canada.
- **Responsible government:** Nova Scotia first (1847–48); ministers must keep the confidence of elected members.` } },
  { id: "history-3", chapter: "history", order: 3, title: { en: "Confederation and expansion" }, body: { en:
`On **July 1, 1867** Ontario, Quebec, Nova Scotia and New Brunswick formed the **Dominion of Canada**. Sir John A. Macdonald became the first Prime Minister; Sir Leonard Tilley suggested the word "Dominion".

Joining dates to remember: Manitoba and NWT **1870**, BC **1871**, PEI **1873**, Yukon **1898**, Alberta and Saskatchewan **1905**, Newfoundland and Labrador **1949**, Nunavut **1999**.

Louis Riel led the Métis and is seen as the founder of Manitoba. The NWMP (now RCMP) was created in **1873**. BC joined in 1871 after Ottawa promised a railway; **Donald Smith (Lord Strathcona)** drove the CPR's last spike on **November 7, 1885**. The railway was built by European and Chinese labour.` } },
  { id: "history-4", chapter: "history", order: 4, title: { en: "The World Wars" }, body: { en:
`- **Vimy Ridge (April 1917):** a defining Canadian victory; about 10,000 killed or wounded.
- **Women's vote:** Manitoba first (1916); Agnes Macphail first woman MP (1921).
- **D-Day, June 6, 1944:** Canadians captured **Juno Beach**.
- Canadians helped liberate **the Netherlands**.
- **Remembrance Day (November 11):** wear a poppy; John McCrae wrote *In Flanders Fields*.` } },
  { id: "modern-1", chapter: "modern", order: 1, title: { en: "Canada after 1945" }, body: { en:
`During the Cold War Canada helped form **NATO** with other Western democracies and joined the U.S. in **NORAD**. Canada joined the **United Nations** and took part in the **Korean War (1950–53)**, with 500 dead and 1,000 wounded, and in many UN peacekeeping missions. Quebec's **Quiet Revolution** in the 1960s brought rapid change. The Constitution was patriated with the Charter in **1982**. **Terry Fox** began his Marathon of Hope in 1980.` } },
  { id: "government-1", chapter: "government", order: 1, title: { en: "Parliament, the Crown and the PM" }, body: { en:
`Canada is a **federal state, a parliamentary democracy and a constitutional monarchy**.

- **Head of State:** the Sovereign (King Charles III), represented by the **Governor General** and, in provinces, by **Lieutenant Governors**. Territories have **Commissioners**.
- **Head of Government:** the **Prime Minister**, who chooses Cabinet ministers.
- **Parliament** = Sovereign + Senate + House of Commons.
- **Senators** are appointed on the PM's advice and serve until **75**.
- A bill needs **three readings** in both houses plus **Royal Assent**.
- Branches: **executive, legislative, judicial**.` } },
  { id: "government-2", chapter: "government", order: 2, title: { en: "Who does what" }, body: { en:
`- **Federal:** defence, foreign policy, currency, criminal law, citizenship, interprovincial trade.
- **Provincial:** education, health care, natural resources, property and civil rights, highways, municipal government.
- **Shared:** agriculture and immigration.
- **Municipal:** led by a mayor or reeve and councillors.

A party with at least half the seats forms a **majority government**.` } },
  { id: "elections-1", chapter: "elections", order: 1, title: { en: "Voting in federal elections" }, body: { en:
`- To vote you must be a **citizen**, **18 or older** on election day, and on the **voters' list**.
- Canada is divided into **ridings** (electoral districts); each elects one **MP**.
- The candidate with **the most votes** wins (first-past-the-post).
- Elections are held on the **third Monday in October every four years** unless called earlier.
- Voting is by **secret ballot**. Elections Canada mails a **voter information card**.` } },
  { id: "justice-1", chapter: "justice", order: 1, title: { en: "Courts and police" }, body: { en:
`Key principles: **rule of law**, **presumption of innocence**, and **due process**.

- The **Supreme Court of Canada** is the highest court.
- **Small claims court** handles disputes over small amounts.
- The **RCMP** enforces federal laws everywhere and acts as provincial police except in **Ontario** (OPP) and **Quebec** (Sûreté du Québec).` } },
  { id: "symbols-1", chapter: "symbols", order: 1, title: { en: "Symbols, holidays and sports" }, body: { en:
`- **Flag:** first raised in **1965**. **Anthem:** *O Canada* (proclaimed 1980).
- **Motto:** *A Mari Usque ad Mare* — from sea to sea.
- **Sports:** hockey (winter), lacrosse (summer). Lord Stanley donated the **Stanley Cup (1892)**.
- **Beaver** — fur-trade emblem. **Victoria Cross** — highest military honour.
- **Holidays:** Canada Day (July 1), Vimy Day (April 9), Remembrance Day (November 11).` } },
  { id: "economy-1", chapter: "economy", order: 1, title: { en: "How Canada earns its living" }, body: { en:
`Three main industries: **service**, **manufacturing** and **natural resources**. Most Canadians (over 75%) work in services. Canada has one of the **ten largest economies** in the world. Free trade with the U.S. began in **1988**; Mexico joined in **NAFTA** in **1994**. The **United States** is Canada's largest trading partner, buying over three-quarters of its exports.` } },
  { id: "regions-1", chapter: "regions", order: 1, title: { en: "Five regions, 13 capitals" }, body: { en:
`Regions: **Atlantic, Central, Prairie, West Coast, North**. Capital of Canada: **Ottawa** (chosen 1857).

Provinces and territories with their capitals:

- Newfoundland and Labrador — St. John's
- Prince Edward Island — Charlottetown
- Nova Scotia — Halifax
- New Brunswick — Fredericton (only officially bilingual province)
- Quebec — Quebec City
- Ontario — Toronto (over one-third of Canadians)
- Manitoba — Winnipeg
- Saskatchewan — Regina
- Alberta — Edmonton
- British Columbia — Victoria
- Yukon — Whitehorse
- Northwest Territories — Yellowknife
- Nunavut — Iqaluit ("Nunavut" = our land)` } },
];

export const glossary = [
  { term: "Confederation", def: "The union of provinces that created the Dominion of Canada on July 1, 1867." },
  { term: "Constitutional monarchy", def: "A system where the Sovereign is Head of State but governs according to a constitution." },
  { term: "Habeas corpus", def: "The right to challenge unlawful detention by the state." },
  { term: "Riding", def: "An electoral district; voters in each riding elect one MP." },
  { term: "Royal Assent", def: "The final step that turns a bill passed by Parliament into law." },
  { term: "Responsible government", def: "Ministers must have the confidence of the elected assembly to govern." },
  { term: "Loyalists", def: "People loyal to the Crown who left the U.S. after the American Revolution." },
  { term: "Métis", def: "A distinct people of mixed Indigenous and European ancestry." },
  { term: "Inuit", def: "Indigenous people of the Arctic; the word means 'the people'." },
  { term: "Premier", def: "Head of a provincial or territorial government." },
  { term: "Lieutenant Governor", def: "The Sovereign's representative in a province." },
  { term: "Commissioner", def: "Represents the federal government in a territory." },
  { term: "First-past-the-post", def: "Electoral system where the candidate with the most votes wins." },
  { term: "Rule of law", def: "Everyone, including government, must obey the law." },
];
