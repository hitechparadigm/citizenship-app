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
`Canadians' rights and responsibilities grew out of our history. Canadian law protects them, and they reflect the traditions, identity and values Canadians share.
**Canadian law has several sources:**
- laws passed by **Parliament** and the **provincial legislatures**
- **English common law**
- the **civil code of France**
- the **unwritten constitution** Canada inherited from **Great Britain**
Together they protect a tradition of **ordered liberty** about **800 years old**. It goes back to **Magna Carta**, signed in England in **1215** and also called the **Great Charter of Freedoms**.
**Habeas corpus** is the right to challenge **unlawful detention by the state**. It comes from **English common law**, not from the French civil code.
**The rule of law** is one of Canada's founding principles. Laws, not arbitrary decisions, govern both people and governments. **No person or group is above the law**, including the government.
**"Peace, Order and Good Government"** is a key phrase in Canada's first constitutional document, the **British North America Act of 1867** (today called the **Constitution Act, 1867**). Canada's institutions are committed to these three ideas.
**Test tip:** know the four sources of law, the year 1215, and that habeas corpus comes from English common law.` } },
  { id: "rights-2", chapter: "rights", order: 2, free: true, title: { en: "The Charter of Rights and Freedoms" }, body: { en:
`In **1982** the Constitution of Canada was changed to include the **Canadian Charter of Rights and Freedoms**. **Queen Elizabeth II** proclaimed the amended Constitution in **Ottawa**.
The Charter opens with these words: **"Whereas Canada is founded upon principles that recognize the supremacy of God and the rule of law."** They show how much religious traditions matter in Canadian society, and the dignity and worth of every person.
**Fundamental freedoms.** The Charter sums up four freedoms that are part of Canada's long tradition:
- freedom of **conscience and religion**
- freedom of **thought, belief, opinion and expression**, including freedom of **speech** and of the **press**
- freedom of **peaceful assembly**
- freedom of **association**
**Other important Charter rights:**
- **Mobility rights:** live and work anywhere in Canada, **enter and leave the country freely**, and **apply for a passport**.
- **Aboriginal peoples' rights:** the rights in the Charter do **not take away** from any **treaty or other rights** of Aboriginal peoples.
- **Official language rights** and **minority language educational rights:** **English and French have equal status** in Parliament and throughout the federal government.
- **Multiculturalism:** a basic part of Canada's heritage and identity. Canadians respect pluralism and work to live in harmony.
**Test tip:** the Charter dates from **1982**, not 1867. Not paying taxes is not a freedom.` } },
  { id: "rights-3", chapter: "rights", order: 3, free: true, title: { en: "Responsibilities of citizens" }, body: { en:
`In Canada, rights come with responsibilities. The guide lists six:
- **Obeying the law.** This follows from the rule of law: laws govern people and governments, and no one is above them.
- **Taking responsibility for yourself and your family.** Getting a job, caring for your family and working hard in line with your abilities are important Canadian values. Work brings personal dignity and self-respect, and it helps Canada prosper.
- **Serving on a jury.** When you are called, **the law requires you to serve**. It is not voluntary. The justice system depends on impartial juries made up of citizens, so serving is also a privilege.
- **Voting in elections.** Voting is both a **right and a responsibility**, in **federal, provincial or territorial, and local** elections.
- **Helping others in the community.** Millions of Canadians volunteer without pay. Examples: helping people in need, helping at your child's school, working at a **food bank** or other charity, or helping newcomers settle in. Volunteering also builds skills, friendships and contacts.
- **Protecting and enjoying our heritage and environment.** **Every citizen** has a part to play: **avoid waste and pollution**, and protect Canada's **natural, cultural and architectural heritage** for future generations. It is not only the government's job.
**Test tip:** jury duty is a legal requirement, and voting is both a right and a responsibility.` } },
  { id: "rights-4", chapter: "rights", order: 4, free: true, title: { en: "Defending Canada and equality" }, body: { en:
`**Defending Canada**
Canada has **no compulsory military service**. Joining the **regular Canadian Forces** (navy, army and air force) is still a noble way to serve the country and a good career.
Other ways to serve:
- the **part-time reserves**: navy reserve, militia and air reserve
- the **cadets**, where young people learn discipline, responsibility and skills
- the **Coast Guard**, or emergency services such as a **police force** or **fire department**
People who protect their community follow Canadians before them who made sacrifices for the country.
**The equality of women and men**
In Canada, **men and women are equal under the law**. Canada's openness does not extend to cultural practices that tolerate **spousal abuse**, **"honour killings"**, **female genital mutilation**, **forced marriage** or other gender-based violence. These are **crimes**, and Canada's criminal laws **punish them severely**.
**Test tip:** military service is not compulsory, and you can also serve in the Coast Guard, police or fire department.` } },
  { id: "rights-5", chapter: "rights", order: 5, free: true, title: { en: "The Oath of Citizenship" }, body: { en:
`At the citizenship ceremony, new citizens **take the Oath of Citizenship**, **sign the oath form** and receive their **citizenship certificate**.
**Why we swear to a person.** Canadians pledge loyalty to the **Sovereign** (the King or Queen), who represents all Canadians. They do not pledge loyalty to a document, a flag or a territory. In a constitutional monarchy, the Sovereign stands for all of these: Canada is personified by the Sovereign, and the Sovereign by Canada.
**The oath today:**
I swear (or affirm) that I will be faithful and bear true allegiance to **His Majesty King Charles the Third, King of Canada**, His Heirs and Successors, and that I will faithfully observe the laws of Canada, including the Constitution, which recognizes and affirms the **Aboriginal and treaty rights of First Nations, Inuit and Métis peoples**, and fulfil my duties as a Canadian citizen.
**Note:** printed copies of the guide still show the oath to Queen Elizabeth II. Since 2022 the Sovereign is **King Charles III**, and the oath names him.
**Test tip:** you can **swear or affirm**. The oath is to the **King of Canada**, not to the flag or the Constitution.` } },
  { id: "who-1", chapter: "who", order: 1, free: true, title: { en: "Indigenous peoples, French and English" }, body: { en:
`Canada was built by three founding peoples: **Aboriginal, French and British**.

Indigenous peoples are recognized in three groups: **First Nations, Inuit and Métis**. "Inuit" means *the people* in Inuktitut. The Métis are a distinct people of mixed Indigenous and European ancestry.

From the 1800s until the 1980s many Indigenous children were placed in **residential schools**. In **2008** Ottawa formally apologized.

**English and French** are the official languages (Official Languages Act, **1969**). Acadians descend from French colonists who arrived in the Maritimes from **1604**; many were deported during the **Great Upheaval (1755–1763)**. In **2006** the House of Commons recognized that Quebecers form a nation within a united Canada.` } },
  { id: "history-1", chapter: "history", order: 1, free: true, title: { en: "Explorers and New France" }, body: { en:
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
  { id: "modern-1", chapter: "modern", order: 1, free: true, title: { en: "Canada after 1945" }, body: { en:
`During the Cold War Canada helped form **NATO** with other Western democracies and joined the U.S. in **NORAD**. Canada joined the **United Nations** and took part in the **Korean War (1950–53)**, with 500 dead and 1,000 wounded, and in many UN peacekeeping missions. Quebec's **Quiet Revolution** in the 1960s brought rapid change. The Constitution was patriated with the Charter in **1982**. **Terry Fox** began his Marathon of Hope in 1980.` } },
  { id: "government-1", chapter: "government", order: 1, free: true, title: { en: "Parliament, the Crown and the PM" }, body: { en:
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
  { id: "elections-1", chapter: "elections", order: 1, free: true, title: { en: "Voting in federal elections" }, body: { en:
`- To vote you must be a **citizen**, **18 or older** on election day, and on the **voters' list**.
- Canada is divided into **ridings** (electoral districts); each elects one **MP**.
- The candidate with **the most votes** wins (first-past-the-post).
- Elections are held on the **third Monday in October every four years** unless called earlier.
- Voting is by **secret ballot**. Elections Canada mails a **voter information card**.` } },
  { id: "justice-1", chapter: "justice", order: 1, free: true, title: { en: "Courts and police" }, body: { en:
`Key principles: **rule of law**, **presumption of innocence**, and **due process**.

- The **Supreme Court of Canada** is the highest court.
- **Small claims court** handles disputes over small amounts.
- The **RCMP** enforces federal laws everywhere and acts as provincial police except in **Ontario** (OPP) and **Quebec** (Sûreté du Québec).` } },
  { id: "symbols-1", chapter: "symbols", order: 1, free: true, title: { en: "Symbols, holidays and sports" }, body: { en:
`- **Flag:** first raised in **1965**. **Anthem:** *O Canada* (proclaimed 1980).
- **Motto:** *A Mari Usque ad Mare* — from sea to sea.
- **Sports:** hockey (winter), lacrosse (summer). Lord Stanley donated the **Stanley Cup (1892)**.
- **Beaver** — fur-trade emblem. **Victoria Cross** — highest military honour.
- **Holidays:** Canada Day (July 1), Vimy Day (April 9), Remembrance Day (November 11).` } },
  { id: "economy-1", chapter: "economy", order: 1, free: true, title: { en: "How Canada earns its living" }, body: { en:
`Three main industries: **service**, **manufacturing** and **natural resources**. Most Canadians (over 75%) work in services. Canada has one of the **ten largest economies** in the world. Free trade with the U.S. began in **1988**; Mexico joined in **NAFTA** in **1994**. The **United States** is Canada's largest trading partner, buying over three-quarters of its exports.` } },
  { id: "regions-1", chapter: "regions", order: 1, free: true, title: { en: "Five regions, 13 capitals" }, body: { en:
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
