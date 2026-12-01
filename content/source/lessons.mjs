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
  { id: "who-1", chapter: "who", order: 1, title: { en: "A strong, free country and its three founding peoples" }, body: { en:
`Canada is known around the world as a **strong and free country**, and Canadians are proud of their own identity.
**What makes Canada distinct:**
- It holds the **oldest continuous constitutional tradition in the world**.
- It is the **only constitutional monarchy in North America**.
- Its institutions are committed to **Peace, Order and Good Government**, words from the **British North America Act of 1867**.
- Canadians believe in **ordered liberty**, enterprise, hard work and fair play.
These values helped people build a prosperous society from the **Atlantic** coast to the **Pacific** and up to the **Arctic Circle**. Poets and songwriters have called Canada the **"Great Dominion."**
**Three founding peoples.** To understand what it means to be Canadian, you need to know the three founding peoples: **Aboriginal, French and British**.
**One country, many contributions.** **John Buchan, Lord Tweedsmuir**, was a popular Governor General (1935 to 1940). In 1937 he said that immigrant groups **should keep their individuality** and each add to the national character. They can learn from each other while holding on to their own traditions and also to the new loyalty that comes from their union. He is shown in the guide wearing a Blood (Kainai) headdress.
**Test tip:** remember "only constitutional monarchy in **North America**," the "**Great Dominion**," and the three founders: **Aboriginal, French, British**.` } },
  { id: "who-2", chapter: "who", order: 2, title: { en: "Aboriginal peoples: origins, rights and residential schools" }, body: { en:
`**Origins.** The ancestors of Aboriginal peoples are believed to have come from **Asia many thousands of years ago**. They were well settled here long before European explorers arrived. First Nations cultures were rooted in religious beliefs about their bond with the **Creator**, the natural world and one another.
**Rights.** **Aboriginal and treaty rights are in the Canadian Constitution.** Territorial rights were first guaranteed by the **Royal Proclamation of 1763**, issued by **King George III**. It set the basis for negotiating treaties with newcomers. Those treaties were not always respected.
**Residential schools.**
- From the **1800s until the 1980s**, the federal government placed many Aboriginal children in residential schools.
- The aim was to educate them and **assimilate** them into mainstream culture.
- The schools were poorly funded, students suffered hardship, and some were physically abused.
- Aboriginal languages and cultural practices were mostly forbidden.
- In **2008**, Ottawa **formally apologized** to the former students.
**Today.** Aboriginal peoples have renewed pride and confidence. They have achieved a great deal in agriculture, the environment, business and the arts.
**Test tip:** the ancestors came from **Asia**. The **Royal Proclamation of 1763** came first on territorial rights. The apology was in **2008**, and it was for **residential schools**.` } },
  { id: "who-3", chapter: "who", order: 3, title: { en: "First Nations, Inuit and Métis" }, body: { en:
`The term **Aboriginal peoples** now covers **three distinct groups: First Nations, Inuit and Métis**.
**First Nations**
- "Indian" is the older word for all Aboriginal people who are **not Inuit or Métis**.
- The term **"First Nations"** began to be used in the **1970s**.
- About **half** of First Nations people live on **reserve land**, in about **600 communities**. The other half live off reserve, mostly in cities.
**Inuit**
- **Inuit** means **"the people"** in **Inuktitut**.
- They live in small, scattered communities across the **Arctic**.
- Their knowledge of land, sea and wildlife let them adapt to one of the harshest environments on earth.
**Métis**
- The Métis are a **distinct people of mixed Aboriginal and European ancestry**.
- Most live in the **Prairie provinces**.
- They come from both French-speaking and English-speaking backgrounds.
- They speak their own dialect, **Michif**.
**Shares of the Aboriginal population:** about **65%** First Nations, **30%** Métis and **4%** Inuit.
**Test tip:** "First Nations" does **not** include the Inuit or Métis. Most Métis are on the **Prairies**, not the Atlantic provinces. Learn 65 / 30 / 4 and the figure **600**.` } },
  { id: "who-4", chapter: "who", order: 4, title: { en: "English and French: Canada's official languages" }, body: { en:
`Canadian society comes largely from the **English-speaking and French-speaking Christian civilizations** that settlers brought from Europe. **English and French** shape daily life for most people. They are Canada's **two official languages**.
**Services.** The federal government is **required by law** to offer services in English and French **across Canada**. The **Official Languages Act of 1969** guarantees this. It followed the Royal Commission on Bilingualism and Biculturalism, set up in 1963.
**Numbers (as given in the guide)**
- About **18 million Anglophones** (first language English).
- About **7 million Francophones** (first language French).
- Most Francophones live in **Quebec**. About **one million** live in **Ontario, New Brunswick and Manitoba**. A smaller number live in other provinces.
**Bilingual province.** **New Brunswick** is the **only officially bilingual province**. Quebec is not.
**Terms to know**
- **Anglophone:** a person whose first language is English.
- **Francophone:** a person whose first language is French.
**Test tip:** the official languages are English and French. The only officially bilingual province is **New Brunswick**. The **Official Languages Act (1969)** made English and French official at the federal level. Know the **18 million / 7 million** split and the three provinces with about one million Francophones outside Quebec.` } },
  { id: "who-5", chapter: "who", order: 5, title: { en: "Acadians and Quebecers" }, body: { en:
`**Acadians**
- They are the **descendants of French colonists** who began settling in what are now the **Maritime provinces** in **1604**.
- Between **1755 and 1763**, during the war between Britain and France, **more than two-thirds** of the Acadians were **deported** from their homeland.
- This ordeal is known as the **"Great Upheaval."**
- The Acadians survived and kept their own identity. Today Acadian culture is **flourishing** and is a lively part of French-speaking Canada.
**Quebecers**
- Quebecers are the people of **Quebec**, the vast majority of them French-speaking.
- Most are descendants of about **8,500 French settlers** from the **1600s and 1700s**.
- They keep a unique identity, culture and language.
- In **2006**, the **House of Commons** recognized that Quebecers form a **nation within a united Canada**.
**Anglo-Quebecers**
- About **one million** Anglo-Quebecers live in the province.
- Their heritage goes back about **250 years**.
- They are a lively part of Quebec society.
**Test tip:** link each number to its group: **1604** and **1755 to 1763** (Acadians), **8,500** settlers (Quebecers), **2006** (nation within a united Canada), **250 years** (Anglo-Quebecers). Quebec is **not** called an independent country.` } },
  { id: "who-6", chapter: "who", order: 6, title: { en: "English Canadians and becoming Canadian" }, body: { en:
`**Why "English Canadians"?** The basic way of life in English-speaking areas was set by **hundreds of thousands of English, Welsh, Scottish and Irish settlers, soldiers and migrants**. They arrived from the **1600s to the 20th century**. Generations of pioneers and builders of British origin, along with other groups, worked and endured hardship to lay the foundations of the country. This is why **Anglophones are generally called English Canadians**.
**Becoming Canadian.** Some newcomers come from places marked by war or conflict. That experience **does not justify bringing violent, extreme or hateful prejudices** to Canada.
Newcomers are expected to **embrace democratic principles such as the rule of law**.
**Black Loyalists.** In the **1780s**, people of African origin came to Canada from America. They were **escaped slaves and freed men and women**, and are called **Black Loyalists**. Olympian Marjorie Turner-Bailey of Nova Scotia is a descendant of this group.
**Test tip:** the reason for the name "English Canadians" is the way of life set by English, Welsh, Scottish and Irish settlers, not birthplace or a law. What newcomers must embrace is **democratic principles such as the rule of law**.` } },
  { id: "who-7", chapter: "who", order: 7, title: { en: "Diversity in Canada" }, body: { en:
`**Born in Canada.** Most Canadians **were born in Canada**, and this has been true **since the 1800s**. Canada is still called a **land of immigrants** because millions of newcomers over 200 years helped build and defend our way of life.
**Many groups, one identity.** The largest groups named in the guide are the English, French, Scottish, Irish, German, Italian, Chinese, Aboriginal, Ukrainian, Dutch, South Asian and Scandinavian. They live and work in peace. **Since the 1970s, most immigrants have come from Asian countries.**
**Languages.** Many non-official languages are spoken at home. After English, **Chinese languages** are the **second most spoken** at home in two of Canada's biggest cities. That is **13%** of people in Vancouver and **7%** in Toronto.
**Religion**
- Most Canadians identify as **Christian**.
- The **largest affiliation is Catholic**, followed by Protestant churches.
- The numbers of Muslims, Jews, Hindus, Sikhs, other faiths and people with no religion are growing.
- The state has traditionally partnered with faith communities on social welfare, schools, health care and refugee resettlement. It also protects religious freedom and freedom of conscience.
**Equality.** **Gay and lesbian Canadians** have **full protection and equal treatment under the law**, including **access to civil marriage**.
**Test tip:** most Canadians were **born in Canada**. Immigrants since the 1970s come mostly from **Asia**. The largest religious group is **Catholic**.` } },
  { id: "history-1", chapter: "history", order: 1, title: { en: "First peoples and the first Europeans" }, body: { en:
`Indigenous peoples (the guide says "Aboriginal peoples") lived in every region long before Europeans came. Their ancestors are believed to have come from Asia many thousands of years ago.
**Why "Indians"?** The first explorers thought they had reached the East Indies, so they used that name.
**Ways of life before and after contact:**
- The **Huron-Wendat** of the Great Lakes region, like the Iroquois, were **farmers and hunters**.
- The **Cree and Dene** of the Northwest were **hunter-gatherers**.
- The **Sioux** were **nomadic** and followed the **bison** herds on the Prairies.
- The **Inuit** lived off **Arctic wildlife**.
- On the **West Coast**, people preserved fish by **drying and smoking** it.
Groups often fought each other over land and resources. European diseases killed many Indigenous people, who had no immunity. In the first 200 years, Indigenous peoples and Europeans formed economic, religious and military bonds that laid the foundations of Canada.
**Royal Proclamation of 1763.** King George III's proclamation first guaranteed territorial rights. It set the **basis for negotiating treaties** with First Nations. These treaties were not always respected.
**The first Europeans**
- The **Vikings**, from Iceland, settled Greenland about **1,000 years ago**. They also reached **Labrador and Newfoundland**. Their site at **L'Anse aux Meadows** is a World Heritage site.
- In **1497**, **John Cabot** (an Italian living in England) was the **first to map Canada's Atlantic coast**. He claimed the land for England.
- Between **1534 and 1542**, **Jacques Cartier** made three voyages. He explored the **St. Lawrence River** and claimed land for **King Francis I of France**. He heard the Iroquoian word **kanata**, meaning **"village"**. By the 1550s, "Canada" appeared on maps.
**Test tip:** Match each people to its way of life, and remember that "Canada" comes from **kanata** (village).` } },
  { id: "history-2", chapter: "history", order: 2, title: { en: "New France and the struggle for a continent" }, body: { en:
`**Founding New France**
- In **1604**, **Pierre de Monts** and **Samuel de Champlain** founded the **first European settlement north of Florida**. It was first on **St. Croix Island**, then at **Port-Royal** in Acadia (now Nova Scotia).
- In **1608**, **Champlain** built a fortress at what is now **Québec City**. The colonists struggled with the harsh climate.
- Champlain allied the colony with the **Algonquin, Montagnais and Huron**, who were historic enemies of the **Iroquois**. The Iroquois (a confederation of five, later six, First Nations) fought the French for a century. They made **peace in 1701**.
**Fur trade.** The French and Indigenous peoples worked together in the fur trade, driven by European demand for **beaver pelts**. **Jean Talon, Bishop Laval and Count Frontenac** built a French empire from **Hudson Bay to the Gulf of Mexico**.
**Rivalry**
- In **1670**, King Charles II of England gave the **Hudson's Bay Company** exclusive trading rights over the Hudson Bay watershed. For about 100 years it competed with **Montreal-based traders**.
- Canoe travellers were called **voyageurs** and **coureurs des bois**. They formed strong alliances with First Nations.
- Two heroes: **Count Frontenac** refused to surrender Québec in **1690** ("My only reply will be from the mouths of my cannons!"). **Pierre Le Moyne, Sieur d'Iberville** won many victories over the English, from James Bay to Nevis.
**The British conquest**
- In **1759**, the British won the **Battle of the Plains of Abraham** at Québec City. This ended France's empire in America. Both commanders, **James Wolfe** and the **Marquis de Montcalm**, were killed.
- The colony was renamed the **Province of Quebec**. Its French-speaking Catholics were called **habitants** or **Canadiens**.
- The **Quebec Act of 1774** allowed **religious freedom** for Catholics and let them hold public office. It restored **French civil law** and kept British criminal law.
- **Sir Guy Carleton** (Lord Dorchester), Governor of Quebec, defended the Canadiens' rights and defeated an American invasion in **1775**.
**Test tip:** Know who founded what (1604 St. Croix, 1608 Québec) and that **both** generals died in 1759.` } },
  { id: "history-3", chapter: "history", order: 3, title: { en: "Loyalists, elected assemblies and the end of slavery" }, body: { en:
`**Loyalists**
- In **1776**, the 13 British colonies south of Quebec declared independence and formed the **United States**.
- More than **40,000 Loyalists** (people loyal to the Crown) fled the American Revolution. They settled in **Nova Scotia and Quebec**. They came from many origins and faiths, including Presbyterian, Anglican, Baptist, Methodist, Jewish, Quaker and Catholic.
- **Joseph Brant** led thousands of **Mohawk** Loyalists into Canada.
- About **3,000 Black Loyalists**, free and enslaved, also came. In **1792**, some Black Nova Scotians, given poor land, founded **Freetown, Sierra Leone**, in West Africa.
- Sir Guy Carleton supervised the Loyalist move in 1782–83.
**Democracy grows slowly**
- The first elected assembly met in **Halifax** in **1758**. PEI followed in 1773 and New Brunswick in 1785.
- The **Constitutional Act of 1791** split Quebec into **Upper Canada** (English, Protestant, Loyalist) and **Lower Canada** (French, Catholic). It gave both elected assemblies and made the name **Canada** official.
**Ending slavery**
- **John Graves Simcoe**, first Lieutenant Governor of Upper Canada, founded York (now Toronto). In **1793**, **Upper Canada** became the **first province in the Empire to move toward abolition**.
- Britain banned the slave trade in 1807 and abolished slavery across the Empire in **1833**.
- The **Underground Railroad** was a network that helped thousands of slaves escape from the United States to Canada.
- **Mary Ann Shadd Cary**, an anti-slavery activist, became the **first woman publisher in Canada** in 1853.
**Early economy.** The economy rested on **farming and exporting resources** such as **fur, fish and timber**. The Hudson's Bay Company posts Fort Garry (Winnipeg), Fort Edmonton, Fort Langley and Fort Victoria later became cities. The **Montreal Stock Exchange** opened in **1832**.
**Test tip:** 1793 is a move toward abolition in Upper Canada. **1833** is abolition across the whole Empire.` } },
  { id: "history-4", chapter: "history", order: 4, title: { en: "The War of 1812" }, body: { en:
`**Why the war began.** After the Battle of **Trafalgar** (1805), the Royal Navy ruled the seas while Britain fought Napoleon. This led to American resentment at British interference with their shipping. The Americans also thought Canada would be easy to conquer, so the United States invaded in **June 1812**. They were wrong.
**Who defended Canada.** British soldiers, Canadian volunteers (including French-Canadian militia) and First Nations, including the Shawnee led by **Chief Tecumseh**.
**Key people and events**
- **Major-General Sir Isaac Brock** captured **Detroit** in July 1812. He was killed at **Queenston Heights**, a battle the Americans lost.
- In 1813, **Lieutenant-Colonel Charles de Salaberry** and **460 soldiers**, mostly French Canadiens, turned back **4,000** Americans at **Châteauguay**.
- **Laura Secord** walked about **30 km (19 miles)** in 1813 to warn Lieutenant FitzGibbon of an American attack. Her courage helped win the **Battle of Beaver Dams**.
- **HMS Shannon**, a Royal Navy frigate, led the captured **USS Chesapeake** into Halifax harbour in 1813.
- In 1813, the Americans burned **Government House and the Parliament Buildings in York** (now Toronto).
- In **1814**, in retaliation, Major-General Robert Ross led an expedition from Nova Scotia that burned the **White House** and other buildings in **Washington, D.C.**
**After the war.** By 1814 the American attempt to conquer Canada had failed. Britain paid for defences: the Citadels at Halifax and Québec City, the Halifax drydock and Fort Henry at Kingston. The Duke of Wellington chose Bytown (Ottawa) as the end of the **Rideau Canal**, part of a network of forts against future invasion.
The war **ensured that Canada remained independent of the United States**. The present border is partly a result of it.
**Test tip:** The United States did **not** conquer Canada. Remember Brock, Tecumseh, Laura Secord and de Salaberry.` } },
  { id: "history-5", chapter: "history", order: 5, title: { en: "Responsible government and Confederation" }, body: { en:
`**Rebellions of 1837–38.** Reformers in Upper and Lower Canada felt progress toward full democracy was too slow. Armed rebellions near Montreal and in Toronto lacked public support and were defeated. Some rebels were hanged or exiled.
**Lord Durham**, an English reformer, reported on the rebellions. He recommended **uniting** Upper and Lower Canada and granting **responsible government**. He also said French Canadians should assimilate, which showed a lack of understanding of them.
**Responsible government.** The ministers of the Crown must have the **support of a majority of elected representatives** to govern. If the government loses a **confidence vote**, it must resign.
- **1840:** Upper and Lower Canada united as the **Province of Canada**.
- **Louis-Hippolyte La Fontaine** and **Robert Baldwin** worked toward it. **Joseph Howe** did the same in Nova Scotia.
- **Nova Scotia** was the **first colony** with full responsible government (**1847–48**).
- Lord Elgin introduced it in the Province of Canada in 1848–49. La Fontaine became its **first leader** in **1849** and championed French-language rights.
**Confederation (1864–67).** Representatives of Nova Scotia, New Brunswick and the Province of Canada, with British support, created a new country. They are the **Fathers of Confederation**. Some, such as **Étienne-Paschal Taché**, **George-Étienne Cartier** and **John A. Macdonald**, had been reformers or militia members.
- They set up **two levels of government**, federal and provincial. Each province elects its own legislature and controls areas such as **education and health**.
- The Province of Canada split into **Ontario and Quebec**. With **Nova Scotia and New Brunswick**, they formed the **Dominion of Canada**.
- **Sir Leonard Tilley** suggested "Dominion" in 1864.
- Britain passed the **British North America Act** (now the **Constitution Act, 1867**). Canada was born on **July 1, 1867**. Until 1982 the day was "Dominion Day", now **Canada Day**.
- **Sir John A. Macdonald** was the **first Prime Minister**. **Cartier** was the key architect from Quebec.
**Test tip:** Four original provinces: Ontario, Quebec, Nova Scotia, New Brunswick.` } },
  { id: "history-6", chapter: "history", order: 6, title: { en: "Expanding west: Riel, the Mounties and the railway" }, body: { en:
`**Provinces and territories join**
- **1870:** Manitoba and the Northwest Territories
- **1871:** British Columbia
- **1873:** Prince Edward Island
- **1880:** Arctic Islands transferred to the Northwest Territories
- **1898:** Yukon Territory
- **1905:** Alberta and Saskatchewan
- **1949:** Newfoundland and Labrador
- **1999:** Nunavut
**Challenge in the West.** In **1869**, Canada took over the vast North-West from the **Hudson's Bay Company**. The **12,000 Métis** of the Red River were not consulted. **Louis Riel** led an armed uprising and seized **Fort Garry**. In **1870**, Ottawa sent soldiers, Riel fled to the United States and Canada created **Manitoba**. Riel was elected to Parliament but never took his seat.
In **1885**, a second rebellion in present-day Saskatchewan began. **Gabriel Dumont** was the Métis' greatest military leader. Riel was tried and **executed for high treason**, which Quebec strongly opposed. Many see him as a hero and the **father of Manitoba**.
**The Mounties.** After the first uprising, Prime Minister Macdonald created the **North West Mounted Police** in **1873**, to **pacify the West and help negotiate with First Nations**. It became the **RCMP**. **Major-General Sir Sam Steele** came from its ranks.
**Railway from sea to sea.** British Columbia joined in 1871 after Ottawa promised a **railway to the West Coast**. On **November 7, 1885**, **Donald Smith (Lord Strathcona)** drove the **last spike** of the **Canadian Pacific Railway**. European and **Chinese** workers built it. The Chinese then faced discrimination, including the **Head Tax**. Ottawa apologized in **2006**. The railway made **settlement of the West** and national unity possible.
**Settling the Prairies.** From 1890 to 1914, a boom brought one million British and one million Americans. **Sir Wilfrid Laurier**, the **first French-Canadian Prime Minister since Confederation**, encouraged immigration to the West. Settlers included **170,000 Ukrainians**, **115,000 Poles** and many Germans, French, Norwegians and Swedes.
**Test tip:** Link each date to its province: Manitoba 1870, BC 1871, PEI 1873, Yukon 1898, Alberta and Saskatchewan 1905.` } },
  { id: "history-7", chapter: "history", order: 7, title: { en: "The First World War and Remembrance Day" }, body: { en:
`**South African (Boer) War.** From 1899 to 1902, over **7,000** Canadians volunteered and over 260 died. In 1900 they fought at **Paardeberg** and **Lillefontein**, victories that raised national pride.
**The First World War (1914–18)**
- Germany attacked Belgium and France in 1914 and Britain declared war. Canada formed the Canadian Expeditionary Force, later the **Canadian Corps**.
- **More than 600,000** Canadians served, mostly volunteers, from a population of eight million.
- In **April 1917**, the Corps captured **Vimy Ridge**. About 10,000 were killed or wounded. April 9 is **Vimy Day**.
- From **1914 to 1920**, Ottawa **interned** over 8,000 former Austro-Hungarian subjects, mainly **Ukrainian men**, as "**enemy aliens**" in 24 labour camps.
- **General Sir Arthur Currie** was **Canada's greatest soldier**. In the last hundred days of 1918 the Corps won the **Battle of Amiens** on **August 8**, which the Germans called "the black day of the German Army". Arras, Canal du Nord, Cambrai and Mons followed.
- The war ended with the **Armistice on November 11, 1918**. About **60,000** Canadians were killed and 170,000 wounded.
- More than 3,000 nurses, nicknamed **"Bluebirds"**, served in the Royal Canadian Army Medical Corps.
**Remembrance Day**
- Each **November 11**, Canadians remember the sacrifices of veterans and the fallen in all wars. They wear the **red poppy** and observe a **moment of silence** at the 11th hour of the 11th day of the 11th month.
- More than a million served and **110,000** gave their lives.
- Lieutenant-Colonel **John McCrae**, a Canadian medical officer, wrote the poem **"In Flanders Fields"** in 1915. It is often recited that day.
**Test tip:** Vimy Ridge belongs to the First World War (1917), not the Second. The poppy honours those who served and died.` } },
  { id: "history-8", chapter: "history", order: 8, title: { en: "Voting rights and the interwar years" }, body: { en:
`**Who could vote.** At Confederation, only **property-owning adult white men** could vote, which was common in democracies then. The effort of women to win the vote is the **women's suffrage movement**.
**Women win the vote**
- **Dr. Emily Stowe**, the **first woman to practise medicine in Canada**, founded the movement in Canada.
- **1916:** **Manitoba** was the **first province** to give women the vote.
- **1917:** the federal government of **Sir Robert Borden** gave the federal vote first to **nurses at the front**, then to **women related to men in active wartime service**.
- **1918:** **most women citizens aged 21 and over** could vote federally.
- **1921:** **Agnes Macphail**, a farmer and teacher, became the **first woman MP**.
- **1940:** **Quebec**, the **last province**, granted the vote, thanks to **Thérèse Casgrain** and others.
**Other groups.** Most Canadians of Asian descent had been denied the vote. The last of them, **Japanese Canadians**, won it in **1948**. **Aboriginal people** received it in **1960**. Today every citizen **over 18** may vote.
**Between the wars**
- After the First World War, the Empire became a free association of states, the **British Commonwealth of Nations**. Canada remains a leading member.
- The **1920s**, the "**Roaring Twenties**", were boom times with prosperity and low unemployment.
- The **stock market crash of 1929** led to the **Great Depression** (the "Dirty Thirties"), which lasted from **1929 to 1939**. Unemployment hit **27% in 1933**. Many businesses failed. Western farmers suffered most from low grain prices and drought.
- People demanded a **social safety net**: minimum wages, a standard work week and unemployment insurance.
- The **Bank of Canada** was created in **1934** as a central bank. It **manages the money supply and brings stability to the financial system**.
**Test tip:** Manitoba was first (1916) and Quebec last (1940). Women got the federal vote in 1917 (some) and 1918 (most).` } },
  { id: "history-9", chapter: "history", order: 9, title: { en: "The Second World War" }, body: { en:
`**Start and scale.** The war began in **1939** when Hitler's Germany invaded Poland. **More than one million** Canadians and Newfoundlanders served, from a population of 11.5 million. About **44,000** were killed.
**Early setbacks**
- **Hong Kong (1941):** an unsuccessful defence against Japan.
- **Dieppe (1942):** a failed raid on the French coast. Many Canadians were killed or captured.
**Air, sea and home front**
- The **RCAF** fought in the **Battle of Britain**. Under the **British Commonwealth Air Training Plan**, over **130,000** Allied air crew trained in Canada.
- The **Royal Canadian Navy** had its finest hour in the **Battle of the Atlantic**, protecting merchant convoys from submarines. By war's end Canada had the **third-largest navy** in the world.
- In the Pacific, Japan attacked a **lighthouse on Vancouver Island** and launched fire balloons. Japan surrendered on **August 14, 1945**.
- Canadians of Japanese origin were **forcibly relocated** and their property **sold without compensation**, though the military and RCMP saw little danger. Ottawa **apologized in 1988** and compensated victims.
**Liberation of Europe**
- Canadians took part in the liberation of **Italy** (1943–44).
- On **D-Day, June 6, 1944**, about **15,000** Canadian troops stormed and captured **Juno Beach** in Normandy. About one in ten Allied soldiers that day was Canadian.
- The Canadian Army liberated the **Netherlands** in 1944–45.
- Germany surrendered on **May 8, 1945**, ending six years of war in Europe.
**Phil Edwards**, born in British Guiana, was a track champion who won Olympic bronze medals for Canada (1928, 1932, 1936). He later served as an army captain and became a Montreal doctor.
**After the war.** The discovery of **oil in Alberta in 1947** began Canada's modern energy industry.
**Test tip:** Juno Beach = Canadians on D-Day; Netherlands = liberated by the Canadian Army; Hong Kong 1941 and Dieppe 1942 = setbacks.` } },
  { id: "modern-1", chapter: "modern", order: 1, title: { en: "Postwar prosperity and social programs" }, body: { en:
`**Trade and growth.** Postwar Canada had **record prosperity**.
- Restrictive trade policies from the Depression era were loosened by treaties such as the **General Agreement on Tariffs and Trade (GATT)**. It is now the **World Trade Organization (WTO)**.
- The discovery of **oil in Alberta in 1947** began Canada's **modern energy industry**.
- In **1951**, for the first time, **a majority of Canadians could afford adequate food, shelter and clothing**.
- From **1945 to 1970**, as Canada moved closer to the United States and other trading partners, it had **one of the strongest economies** among industrialized nations.
Today Canadians have one of the world's highest standards of living. It is kept up by hard work and by trade, especially with the **United States**.
**Social programs.** As wealth grew, so did the ability to pay for social assistance.
- The **Canada Health Act** ensures **common elements and a basic standard of coverage**.
- **Unemployment insurance** (now **employment insurance**) was brought in by the federal government in **1940**.
- **Old Age Security** was devised as early as **1927**.
- The **Canada and Quebec Pension Plans** began in **1965**.
- **Publicly funded education** is provided by the **provinces and territories**.
**Test tip:** match each date: **1927** Old Age Security, **1940** unemployment insurance, **1947** Alberta oil, **1951** adequate food, shelter and clothing, **1965** pension plans.` } },
  { id: "modern-2", chapter: "modern", order: 2, title: { en: "Canada on the world stage" }, body: { en:
`Like Australia, New Zealand and other countries, Canada gained its **autonomy gradually**. It became able to make major contributions abroad.
**The Cold War.** It began when several freed countries of eastern Europe joined a **Communist bloc** controlled by the **Soviet Union** under the dictator **Josef Stalin**. Canada responded by:
- joining other Western democracies to form **NATO**, the **North Atlantic Treaty Organization**, a **military alliance**
- joining the United States in **NORAD**, the North American Aerospace Defence Command
**The United Nations.** Canada joined international organizations such as the **United Nations (UN)**.
- It took part in the UN operation defending **South Korea** in the **Korean War (1950 to 1953)**. About **500 Canadians died** and **1,000 were wounded**.
- It has joined many **UN peacekeeping missions**, in places as varied as **Egypt, Cyprus and Haiti**.
- It has also joined other security operations, such as those in the **former Yugoslavia** and **Afghanistan**.
**Refugees.** Canada welcomed refugees from Communist oppression. About **37,000** escaped Soviet tyranny in **Hungary in 1956**. After the Communist victory in the **Vietnam War in 1975**, over **50,000** Vietnamese found refuge in Canada.
**Test tip:** NATO is the **military alliance**. The Korean War was a **UN** operation (1950 to 1953, 500 dead). Know **37,000** for Hungary and **over 50,000** for Vietnam.` } },
  { id: "modern-3", chapter: "modern", order: 3, title: { en: "Canada and Quebec" }, body: { en:
`French-Canadian society and culture **flourished** in the postwar years.
**The Quiet Revolution.** In the **1960s**, Quebec went through an era of **rapid change** known as the **Quiet Revolution**. Many Quebecers wanted to separate from Canada.
**Language and culture**
- In **1963**, Parliament set up the **Royal Commission on Bilingualism and Biculturalism**.
- It led to the **Official Languages Act (1969)**. The Act guarantees **French and English services** from the federal government across Canada.
- In **1970**, Canada helped found **La Francophonie**, an international association of French-speaking countries.
**Sovereignty votes**
- The movement for Quebec sovereignty grew stronger but was **defeated** in a Quebec **referendum in 1980**.
- In **1982**, after much negotiation, the **Constitution was amended without Quebec's agreement**.
- Sovereignty was **defeated again** in a second referendum in **1995**.
The place of Quebec within Canada is still a lively topic. It is part of the dynamic that keeps shaping the country.
**Test tip:** sovereignty lost **both** referendums, in **1980 and 1995**. Quebec did not vote for it in 1980. The **Quiet Revolution** was the 1960s change in Quebec. In 1982 the Constitution changed **without Quebec**.` } },
  { id: "modern-4", chapter: "modern", order: 4, title: { en: "A changing society" }, body: { en:
`Over more than 50 years, social values changed and Canada became a **more flexible and open society**. More people used wider **secondary and postsecondary education**, and more women joined the **professional work force**.
**The right to vote**
- Most Canadians of **Asian descent** had been denied the vote in federal and provincial elections.
- In **1948**, the **Japanese Canadians** were the **last of these groups** to win it.
- **Aboriginal people** were granted the vote in **1960**.
- Today **every citizen over 18** may vote.
**Multiculturalism.** The idea of multiculturalism, a result of 19th- and 20th-century immigration, gained **new energy**. By the **1960s**, **one-third of Canadians** had origins that were **neither British nor French**. They took pride in keeping their own culture within the Canadian fabric. Today diversity enriches Canadians' lives, especially in cities.
**Refugees.** Canada took in thousands of people fleeing Communist oppression, including about **37,000 Hungarians in 1956** and over **50,000 Vietnamese** after 1975.
**Test tip:** Japanese Canadians were the **last** group of Asian descent to gain the vote (**1948**). Aboriginal people voted from **1960**. By the 1960s, **one-third** of Canadians were neither British nor French in origin.` } },
  { id: "modern-5", chapter: "modern", order: 5, title: { en: "Arts and culture" }, body: { en:
`Canadian artists from all regions have a long record of achievement, at home and abroad.
**Literature and music**
- Writers in **English and French** have made major contributions. The guide names **Stephen Leacock, Louis Hémon, Sir Charles G.D. Roberts, Pauline Johnson, Émile Nelligan, Robertson Davies, Margaret Laurence and Mordecai Richler**.
- Musicians **Sir Ernest MacMillan** and **Healey Willan** won renown.
- **Joy Kogawa, Michael Ondaatje and Rohinton Mistry** have **diversified Canada's literary experience**.
**Visual arts**
- The **Group of Seven**, founded in **1920**, painted the rugged wilderness landscape.
- **Emily Carr** painted West Coast forests and Aboriginal artifacts.
- **Les Automatistes** of Quebec, notably **Jean-Paul Riopelle**, pioneered **modern abstract art** in the **1950s**.
- **Louis-Philippe Hébert** of Quebec was a celebrated **sculptor of historical figures**.
- **Kenojuak Ashevak** pioneered **modern Inuit art** with etchings, prints and soapstone sculptures.
**Performing arts and film.** Canada has regional theatres and world-renowned companies. The films of **Denys Arcand** are popular across the country and have won international awards. **Norman Jewison** and **Atom Egoyan** are other noted filmmakers.
**Test tip:** pair each artist with the field: Riopelle (abstract art), Hébert (sculptor), Ashevak (Inuit art), Arcand (film), Ondaatje (literature), Willan (music).` } },
  { id: "modern-6", chapter: "modern", order: 6, title: { en: "Sports and heroes" }, body: { en:
`Sports have flourished, and every province and territory has produced star athletes and Olympic medal winners.
**Sports facts**
- **James Naismith**, a Canadian, invented **basketball** in **1891**.
- **Ice hockey** is the national sport, and Canadian teams have dominated the world.
- In **1996**, **Donovan Bailey** became a world record sprinter and double Olympic gold medallist.
- **Chantal Petitclerc** became a world champion wheelchair racer and Paralympic gold medalist.
- **Wayne Gretzky**, one of the greatest hockey players ever, played for the **Edmonton Oilers** from **1979 to 1988**.
- Canadian football's championship trophy is the **Grey Cup**, given by Governor General Lord Grey in **1909**.
**Terry Fox.** In **1980**, **Terry Fox** of British Columbia, who lost his right leg to cancer at 18, began a cross-country run, the **"Marathon of Hope,"** to raise money for **cancer research**. He **did not finish** the run and died of cancer. Yearly fundraising events in his name continue. He became a hero to Canadians.
**Rick Hansen.** In **1985**, another British Columbian, **Rick Hansen**, went around the world in a wheelchair to raise money for **spinal cord research**.
**Test tip:** Terry Fox **began** his run in 1980 and did not complete it. He raised money for **cancer** research. Rick Hansen's cause was **spinal cord** research.` } },
  { id: "modern-7", chapter: "modern", order: 7, title: { en: "Discoveries, inventions and science" }, body: { en:
`Canadian advances in science and technology are world renowned. They have changed how the world communicates and does business.
**Inventions and inventors listed in the guide**
- **Alexander Graham Bell** got the idea of the **telephone** at his summer house in Canada.
- **Joseph-Armand Bombardier** invented the **snowmobile**.
- **Sir Sandford Fleming** invented the worldwide system of **standard time zones**.
- **Matthew Evans and Henry Woodward** invented the **first electric light bulb** and sold the patent to **Thomas Edison**, who commercialized it.
- **Reginald Fessenden** helped invent **radio** and sent the first wireless voice message.
- **Dr. Wilder Penfield** was a pioneering brain surgeon at McGill University.
- **Dr. John A. Hopps** invented the **first cardiac pacemaker**.
- **SPAR Aerospace and the National Research Council** invented the **Canadarm**, a robotic arm for use in space.
- **Mike Lazaridis and Jim Balsillie** of **Research In Motion (RIM)** gave us the **BlackBerry**.
- **Sir Frederick Banting and Charles Best** discovered **insulin**, which treats diabetes.
**Space and Nobel Prizes.** Since **1989**, the **Canadian Space Agency** and Canadian astronauts have taken part in space exploration. Nobel Prize winners include **Gerhard Herzberg**, John Polanyi, Sidney Altman, Richard E. Taylor, Michael Smith and Bertram Brockhouse.
**Test tip:** match each invention to its inventor. Bell did not invent the snowmobile.` } },
  { id: "government-1", chapter: "government", order: 1, title: { en: "Three key facts about Canada's government" }, body: { en:
`Canada's system of government rests on **three key facts**. Canada is a **federal state**, a **parliamentary democracy** and a **constitutional monarchy**.
**Parliamentary democracy.** Voters elect members to the **House of Commons** in Ottawa and to the **provincial and territorial legislatures**. These elected representatives have three jobs:
- **pass laws**
- **approve and monitor spending**
- **keep the government accountable**
**Confidence of the House.** Cabinet ministers answer to the elected representatives. They must keep the **"confidence of the House"**. If they lose a **non-confidence vote**, they must **resign**.
**The three branches of government.** Power is shared among the **executive**, the **legislative** and the **judicial** branches.
- **Executive:** the **Prime Minister and Cabinet**, who run the government.
- **Legislative:** **Parliament**, which makes federal laws.
- **Judicial:** the **courts**, which interpret the laws.
The branches work together, sometimes in **"creative tension"**. That balance helps **secure the rights and freedoms of Canadians**.
**Democracy and you.** Canadians aged **18 or more** have the right and the responsibility to take part in decisions that affect them. They do this by voting in federal, provincial or territorial, and municipal elections.
**Test tip:** remember the three key facts in the order federal state, parliamentary democracy, constitutional monarchy. The three branches are executive, legislative and judicial.` } },
  { id: "government-2", chapter: "government", order: 2, title: { en: "A federal state: who does what" }, body: { en:
`Canada has **federal, provincial, territorial and municipal** governments. Under **federalism**, power is divided **between the federal government and the provinces**.
The split was first set out in **1867** in the **British North America Act**, now called the **Constitution Act, 1867**.
**Federal government:** matters of **national and international concern**.
- **defence** and **foreign policy**
- **interprovincial trade and communications**
- **currency** and **navigation**
- **criminal law** (the Criminal Code applies across Canada)
- **citizenship**
**Provinces:**
- **municipal government**
- **education** and **health**
- **natural resources**
- **property and civil rights**
- **highways**
**Shared by both levels:** **agriculture** and **immigration**.
**Why federalism helps:** provinces can adopt **policies tailored to their own populations** and can **experiment with new ideas and policies**.
**Provinces and territories.** Canada has **10 provinces** and **3 northern territories**. Each province has its own **elected Legislative Assembly**. The territories have **small populations** and do not have the status of provinces. Their governments and assemblies still carry out **many of the same functions**.
**Test tip:** defence, currency, criminal law, citizenship and interprovincial trade are federal. Education, health, natural resources and highways are provincial.` } },
  { id: "government-3", chapter: "government", order: 3, title: { en: "The Sovereign and the constitutional monarchy" }, body: { en:
`Canada is a **constitutional monarchy**. The **Head of State** is a **hereditary Sovereign** (king or queen) who reigns according to the **Constitution** and the **rule of law**. The Sovereign is **not elected**.
The Sovereign is **part of Parliament**. The role is **non-partisan**. The Sovereign is the focus of **citizenship and allegiance**, a **symbol of Canadian sovereignty**, a **guardian of constitutional freedoms** and a reflection of our history.
**Head of State and Head of Government are different.** The Sovereign is Head of State. The **Prime Minister** is **Head of Government** and **actually directs the governing** of the country.
**Who represents the Sovereign**
- **Governor General:** represents the Sovereign in Canada. The Sovereign appoints the Governor General **on the Prime Minister's advice**, usually for **five years**.
- **Lieutenant Governor:** represents the Sovereign in each of the **ten provinces**. The **Governor General** appoints this person on the Prime Minister's advice, normally for **five years**.
- **Commissioner:** in the **three territories**, represents the **federal government** and has a **ceremonial** role.
**The Commonwealth.** The Sovereign is **Head of the Commonwealth**. This links Canada to **53 other nations** that cooperate on social, economic and cultural progress.
**Other constitutional monarchies** named in the guide: Denmark, Norway, Sweden, Australia, New Zealand, the Netherlands, Spain, Thailand, **Japan**, Jordan and Morocco. Canada is the **only constitutional monarchy in North America**.
**Note:** the guide speaks of Queen Elizabeth II. Since 2022 the Sovereign is **King Charles III**.
**Test tip:** the Sovereign is Head of State, the Prime Minister is Head of Government, and the Governor General is not elected.` } },
  { id: "government-4", chapter: "government", order: 4, title: { en: "Parliament and how a bill becomes law" }, body: { en:
`**Parliament has three parts:** the **Sovereign**, the **Senate** and the **House of Commons**.
**House of Commons.** It is the **representative chamber**. Its members are **MPs**, **elected by the people**, traditionally **every four years**.
**Senate.** Senators are **not elected**. The **Governor General appoints** them **on the Prime Minister's advice**, and they serve **until age 75**.
Both chambers **consider and review bills** (proposals for new laws). **No bill becomes law** until **both chambers pass it** and it receives **royal assent**. The **Governor General** gives royal assent **on behalf of the Sovereign**.
**How a bill becomes law**
- **First reading:** the bill is treated as read and is **printed**.
- **Second reading:** members **debate the principle** of the bill.
- **Committee stage:** committee members **study it clause by clause**.
- **Report stage:** members can make **other amendments**.
- **Third reading:** members **debate and vote**.
- **Senate:** the bill follows a **similar process**.
- **Royal assent:** given after **both Houses** pass the bill.
**Provincial legislatures** are made up of the **Lieutenant Governor** and the **elected Assembly**.
**Courts.** The **Supreme Court of Canada** has **nine judges**, appointed by the **Governor General**. The **Federal Court of Canada** and the **provincial courts** are also part of the judicial branch.
**Test tip:** Senators are appointed, not elected. A bill needs both chambers plus royal assent.` } },
  { id: "government-5", chapter: "government", order: 5, title: { en: "The Prime Minister, Cabinet and opposition" }, body: { en:
`**Forming a government.** After an election, the **Governor General** usually invites the **leader of the party with the most seats** in the House of Commons to form the government. That leader becomes the **Prime Minister**.
**Majority and minority**
- **Majority government:** the governing party holds **at least half** of the seats.
- **Minority government:** the governing party holds **less than half** of the seats, so it needs support from other parties.
**The Cabinet.** The **Prime Minister chooses the Cabinet ministers**, most of them from the House of Commons. The Prime Minister and the ministers together are the **Cabinet**.
- Ministers **run the federal departments**.
- The Cabinet makes important decisions, **prepares the budget** and **proposes most new laws**.
- **All MPs** can question its decisions.
The Prime Minister is responsible for the **operations and policy** of the government.
**Confidence.** The government stays in power while it has the **confidence of the majority of MPs**. A vote on a major issue such as the **budget** counts as a **confidence** matter. If **most MPs vote against** a major decision, the government is **defeated**. The Prime Minister then usually asks the **Governor General** to call an **election**.
**Opposition.** Parties not in power are **opposition parties**. Their role is to **oppose government proposals peacefully or try to improve them**. The opposition party with the **most MPs** is the **Official Opposition**, also called **His Majesty's Loyal Opposition** ("Her Majesty's" in the guide).
**Test tip:** the Prime Minister picks the Cabinet. Majority means at least half of the seats, and the Official Opposition is the largest opposition party.` } },
  { id: "government-6", chapter: "government", order: 6, title: { en: "Provincial, territorial and local government" }, body: { en:
`**Provinces and territories.** Each has an **elected legislature** that passes its laws. Its members have different titles depending on the province or territory:
- **MLA:** Member of the Legislative Assembly
- **MNA:** Member of the National Assembly (Quebec)
- **MPP:** Member of the Provincial Parliament (Ontario)
- **MHA:** Member of the House of Assembly (Newfoundland and Labrador)
The guide lists the four titles. It does not say which province uses which. The test does, so learn the pairs above. Most other provinces use MLA.
The **premier** leads a provincial government. The role is **similar to the Prime Minister's**. The **Lieutenant Governor** has a role **similar to the Governor General's**.
**Municipal government.** A **council** passes **by-laws**, which affect **only the local community**. The council usually includes a **mayor (or reeve)** and **councillors or aldermen**. Municipalities usually handle:
- **planning**, **streets and roads**
- **sanitation** (such as garbage removal) and **snow removal**
- **firefighting**, **ambulance** and other emergency services
- **recreation** facilities and **public transit**
- some **local health and social services**
Most major urban centres have **municipal police forces**.
**First Nations.** **Band chiefs and councillors** have major responsibilities on reserves, including **housing**, **schools** and other services. **Aboriginal organizations** speak for First Nations, Métis and Inuit people with governments.
**Test tip:** premier = provincial leader, mayor or reeve = municipal leader, and by-laws are municipal laws.` } },
  { id: "elections-1", chapter: "elections", order: 1, title: { en: "Voting and running in federal elections" }, body: { en:
`Canadians vote for the people who will represent them in the **House of Commons**. These members are **Members of Parliament (MPs)**. At each election, voters can re-elect the same MPs or choose new ones.
**Who can vote.** The right to vote is a **privilege of Canadian citizenship**. To vote in a federal election or referendum you must be:
- a **Canadian citizen**
- **at least 18 years old on voting day**
- on the **voters' list**
**Permanent residents cannot vote** in federal elections.
**Who can run.** **Canadian citizens aged 18 or older** may run for office. People who run are called **candidates**, and a riding can have many.
**Electoral districts.** Canada is divided into electoral districts, also called **ridings** or **constituencies**. Each is a geographic area. The guide says there are **308**. The number of seats has grown since then.
- Voters in each district elect **one MP**.
- Voters choose a **candidate and a party**.
- The candidate with the **most votes** becomes the MP.
- The MP represents the people of the district **and all Canadians**.
**When elections happen.** A law sets federal elections for the **third Monday in October, every four years** after the last general election. The **Prime Minister** may ask the **Governor General** to call an **earlier** election.
**Test tip:** voters must be citizens aged 18 or over on voting day. One MP is elected per riding, and the candidate with the most votes wins.` } },
  { id: "elections-2", chapter: "elections", order: 2, title: { en: "The voters' list and the voter information card" }, body: { en:
`**Elections Canada** is a **neutral agency of Parliament**. It runs federal elections and referendums. It makes the **voters' lists** from the **National Register of Electors**, a **permanent database** of citizens aged 18 or older who can vote.
**The voter information card.** Once an election is called, Elections Canada **mails a card** to each person in the Register. The card tells you:
- **when and where** you vote
- the **number to call** if you need an **interpreter** or other special services
**If something is missing.** Even if you chose not to be in the Register, or you got no card, you can **still be added to the voters' list at any time, including on election day**. If you get no card, **call your local elections office** to check that you are on the list. You can also call **Elections Canada** in Ottawa at **1-800-463-6868**.
**If you can't vote on election day.** You can vote at the **advance polls** or by **special ballot**. Dates and places are on your card.
**On election day**
- Go to the **polling station** on your card.
- **Bring the card** and **proof of your identity and address**.
**Test tip:** the card is mailed by Elections Canada. You can be added to the list on election day. Bring proof of identity and address.` } },
  { id: "elections-3", chapter: "elections", order: 3, title: { en: "Marking your ballot and the secret ballot" }, body: { en:
`**Steps at the polling station**
- You go **behind the screen** to mark your ballot.
- Mark an **"X" in the circle** next to the **name of your chosen candidate**. Do not write the name.
- **Fold** the ballot and hand it to the poll officials.
- The official **tears off the ballot number** and gives the ballot back. You put it in the **ballot box**.
- When the polls close, **every ballot is counted** and the results are made public. Election officers count the ballots **immediately after the polling stations close**. You can see results on **television**, in newspapers or on the **Elections Canada website**.
**The secret ballot.** Canadian law secures the right to a **secret ballot**. **No one can watch you vote** and **no one should look at how you voted**.
- You may **choose** to tell others how you voted.
- **No one has the right to insist** that you tell them. This includes **family members**, your **employer** and your **union representative**.
**Test tip:** your vote is secret. Mark an X in the circle. Nobody, including your employer, can force you to say how you voted.` } },
  { id: "elections-4", chapter: "elections", order: 4, title: { en: "After the election, and other levels of government" }, body: { en:
`**After a federal election.** The **Governor General** usually invites the **leader of the party with the most seats** in the House of Commons to form the government. That leader becomes the **Prime Minister**. The **Senate does not choose the Prime Minister**.
- **Majority government:** the governing party has **at least half** of the seats.
- **Minority government:** it has **less than half**.
**Confidence.** The government needs the **confidence of the majority of MPs**. A vote on a major issue such as the **budget** is a confidence matter. If a majority votes against it, the government is **defeated**. The Prime Minister then usually asks the Governor General to call an election.
**Opposition.** The opposition party with the **most MPs** is the **Official Opposition**. Opposition parties **peacefully oppose or try to improve** government proposals.
**Other elections.** Canadians also vote in **provincial, territorial and municipal** elections. These are held by **secret ballot**, but **the rules are not the same** as for federal elections. Find out the local rules so you can use your right to vote.
Voting is both a **right** and a **responsibility**.
**Municipal councils.** A council usually has a **mayor (or reeve)** and **councillors or aldermen**. It passes **by-laws** for the local community. Municipalities are normally responsible for **snow removal**, streets and roads, garbage removal, firefighting, emergency services, recreation and public transit.
**Test tip:** the leader of the party with the most seats becomes Prime Minister. Provincial and municipal votes are also secret, but their rules differ.` } },
  { id: "justice-1", chapter: "justice", order: 1, title: { en: "The rule of law, due process and the presumption of innocence" }, body: { en:
`Canada's justice system guarantees everyone **due process**. **Due process** means the **government must respect all the legal rights** a person has under the law.
**Presumption of innocence.** In criminal matters, everyone is **innocent until proven guilty**. An accused person has the right to be presumed innocent and to a fair hearing.
**The legal system's heritage.** It is based on:
- the **rule of law**
- **freedom under the law**
- **democratic principles**
- **due process**
**The rule of law.** The law applies to **everyone**, including **judges, politicians and the police**. **No one is above the law**, and that includes the government.
**Where Canadian law comes from.** Four sources:
- laws passed by **Parliament** and the **provincial legislatures**
- **English common law**
- the **civil code of France**
- the **unwritten constitution** inherited from **Great Britain**
**Equality.** Canadian law applies **equally to men and women**. Spousal abuse, **"honour killings"**, female genital mutilation, forced marriage and other gender-based violence are **crimes**, and they are **not tolerated**.
**Test tip:** innocent until proven guilty is the presumption of innocence. The civil code of France is one source of Canadian law.` } },
  { id: "justice-2", chapter: "justice", order: 2, title: { en: "Laws, courts and juries" }, body: { en:
`**Laws.** Canada is governed by an **organized system of laws**. Laws are **written rules** that guide people. **Elected representatives make them**. The **courts settle disputes** and the **police enforce** the laws. Laws aim to:
- provide **order** in society
- give a **peaceful way to settle disputes**
- express the **values and beliefs** of Canadians
**Lady Justice.** The **blindfolded** Lady Justice (the Scales of Justice) symbolizes that laws are applied **impartially**: **blind to all considerations but the facts**.
**Courts**
- The **Supreme Court of Canada** is the **highest court**.
- The **Federal Court of Canada** handles matters concerning the **federal government**.
- Most provinces have an **appeal court** and a **trial court**. The trial court is sometimes called the Court of Queen's Bench or the Supreme Court.
- **Provincial courts** hear **lesser offences**. There are also **family courts**, **traffic courts** and **small claims courts**.
**Small claims courts** deal with **civil cases involving small sums of money**. Use them to settle small money disputes.
**Juries.** The justice system relies on **impartial juries made up of citizens**. When called, **you are legally required to serve**. Serving is also a **privilege**.
**Test tip:** the Supreme Court is the highest court. The Federal Court handles federal matters. Small claims courts deal with small sums.` } },
  { id: "justice-3", chapter: "justice", order: 3, title: { en: "Police, legal aid and prisons" }, body: { en:
`**What the police do.** They **keep people safe** and **enforce the law**. You can ask them for help after an **accident**, a **theft**, an **assault**, if you **see a crime**, or if someone you know has **gone missing**. The police are there to help you.
**Types of police**
- **Royal Canadian Mounted Police (RCMP):** enforces **federal laws** across Canada. It is also the **provincial police** in all provinces and territories **except Ontario and Quebec**, and in some municipalities.
- **Provincial police forces:** only in **Ontario and Quebec**.
- **Municipal police departments:** in **all provinces**, and in most major urban centres.
**The police follow the law too.** Nobody is above the law, including the police. You may **question the police** about their **service or conduct**. Almost all forces have a **process** for bringing your concerns and seeking action.
**Getting legal help.** **Lawyers** can advise you on legal problems and act for you in court. If you **cannot pay**, most communities have **legal aid services**, **free or at low cost**.
**Prisons.** They play an essential role in **punishing criminals** and **deterring crime**.
**Test tip:** Ontario and Quebec have their own provincial police. The RCMP serves as provincial police elsewhere. You can question the police, and legal aid is free or low cost.` } },
  { id: "symbols-1", chapter: "symbols", order: 1, title: { en: "The Crown, flags and national colours" }, body: { en:
`Canada has many symbols: objects, events and people with a special meaning. Together they express our national identity.
**The Crown**
The Crown has stood for the state in Canada for about **400 years**. Canada has been a **constitutional monarchy in its own right since Confederation in 1867**, in Queen Victoria's reign. The Crown represents government as a whole: **Parliament, the legislatures, the courts, the police services and the Canadian Forces**. It is not only the monarchy in Britain.
**Note:** the guide names Queen Elizabeth II, Queen of Canada since 1952. Since 2022 the Sovereign is **King Charles III**.
**Flags**
- The current flag was **first raised in 1965**.
- Its **red-white-red** pattern comes from the flag of the **Royal Military College** in Kingston, founded in 1876.
- **Red and white** have been colours of **France and England since the Middle Ages**. They have been Canada's **national colours since 1921**.
- The **Canadian Red Ensign** was Canada's flag for about **100 years**, before the 1965 flag. Veterans have carried it officially since 2005.
- The **Union Jack** (Royal Union Flag) is Canada's **official Royal Flag**. It is flown on certain occasions.
- Each province and territory has its own flag, showing its own traditions.
**Test tip:** the flag dates from **1965**, the national colours from **1921**, and the Red Ensign came first. The Crown stands for all of government, not only the monarchy.` } },
  { id: "symbols-2", chapter: "symbols", order: 2, title: { en: "Maple leaf, fleur-de-lys, coat of arms and beaver" }, body: { en:
`**The maple leaf**
The maple leaf is Canada's **best-known symbol**. French Canadians adopted it as a symbol **in the 1700s**. It has been on Canadian uniforms and insignia since the **1850s**, and it is carved on the **headstones of fallen soldiers**, in Canada and overseas.
**The fleur-de-lys**
The lily flower, or fleur-de-lys, is said to have been taken by the French king in the year **496**. It was the symbol of French royalty for over **1,000 years**, including in the colony of New France. It returned at Confederation and appeared in the Canadian Red Ensign. In **1948** Quebec adopted its own flag, built on the **cross and the fleur-de-lys**.
**Coat of arms and motto**
After the First World War, Canada adopted an official coat of arms and a national motto to show national pride. The motto is **"A mari usque ad mare"**, Latin for **"from sea to sea"**. The arms hold symbols of **England, France, Scotland and Ireland**, plus **red maple leaves**. You can see them on dollar bills, government documents and public buildings.
**The beaver**
The beaver became a symbol of the **Hudson's Bay Company** centuries ago. In **1834** it became an emblem of the **St. Jean Baptiste Society**, a French-Canadian patriotic association. It appears on the **five-cent coin**, on the arms of **Saskatchewan and Alberta**, and on those of cities such as Montreal and Toronto.
**Test tip:** the motto means "from sea to sea", the maple leaf dates from the 1700s, and the beaver is on the five-cent coin.` } },
  { id: "symbols-3", chapter: "symbols", order: 3, title: { en: "The Parliament Buildings and provincial legislatures" }, body: { en:
`**The Parliament Buildings**
The towers, arches, sculptures and stained glass of the Parliament Buildings in Ottawa carry **French, English and Aboriginal traditions**. The style is **Gothic Revival**, which was popular in Queen Victoria's time. The buildings were finished in the **1860s**.
**Key dates**
- **1916:** an accidental fire destroyed the **Centre Block**. It was rebuilt in **1922**.
- The **Library** is the only part of the original building that remains.
- **1927:** the **Peace Tower** was completed, in memory of the **First World War**.
**The Memorial Chamber**
The Memorial Chamber inside the Peace Tower holds the **Books of Remembrance**. They list the names of **soldiers, sailors and airmen who died serving Canada**, whether in wars or while on duty.
**Provincial legislatures**
The provincial legislatures are architectural treasures.
- The **Quebec National Assembly** is in the **French Second Empire** style.
- The legislatures of the other provinces are **Baroque, Romanesque and neoclassical**. They reflect the **Greco-Roman heritage** of Western civilization, where democracy began.
**Test tip:** the Peace Tower honours the First World War, not the Second. The Library survived the 1916 fire. Quebec's legislature is French Second Empire.` } },
  { id: "symbols-4", chapter: "symbols", order: 4, title: { en: "Anthems and official languages" }, body: { en:
`**O Canada**
**"O Canada"** was proclaimed the **national anthem in 1980**. It was first sung in **Québec City in 1880**. English and French Canadians sing **different words** to it. The English version includes the line "The true North strong and free".
**The royal anthem**
The royal anthem is **"God Save the Queen (or King)"**. People can sing or play it on any occasion when they wish to honour the Sovereign. With a King on the throne, it is now "God Save the King".
**Official languages**
**English and French** are the two official languages and important symbols of identity. Anglophones and Francophones have lived together in "partnership and creative tension" for **more than 300 years**.
To become a citizen you need **adequate knowledge of English or French**. Adult applicants **aged 55 or over** are exempt.
Parliament passed the **Official Languages Act in 1969**. It has three main objectives:
- **establish equality** of French and English in Parliament, the Government of Canada and institutions covered by the Act
- **maintain and develop official language minority communities**
- **promote equality** of French and English in Canadian society
**Test tip:** the anthem is "O Canada" (1980), not "God Save the King", which is the royal anthem.` } },
  { id: "symbols-5", chapter: "symbols", order: 5, title: { en: "The Victoria Cross and the Order of Canada" }, body: { en:
`**The Victoria Cross (V.C.)**
The V.C. is the **highest honour available to Canadians**. It rewards the most outstanding bravery, a daring act of valour or self-sacrifice, or extreme devotion to duty **in the presence of the enemy**. It has gone to **96 Canadians since 1854**. It is not for science or other achievements.
- **Alexander Roberts Dunn**, born in present-day Toronto: **first Canadian** to receive it, at Balaclava (**Charge of the Light Brigade**, Crimean War, 1854).
- **William Hall**, an Able Seaman from Horton, **Nova Scotia**: the **first Black man** to receive it, at the Siege of Lucknow (1857).
- **Filip Konowal**, born in **Ukraine**: **Hill 70**, 1917. He was the first Canadian Corps member not born in the British Empire to receive it.
- **Billy Bishop**, a flying ace from **Owen Sound, Ontario**: First World War.
- **Paul Triquet**, of Cabano, **Quebec**: **Casa Berardi**, Italy, 1943.
- **Robert Hampton Gray**, a navy pilot born in Trail, B.C.: sank a Japanese warship in August 1945 and was the **last Canadian to receive the V.C.** to date.
**The Order of Canada**
Honours are official awards: orders, decorations and medals. After years of using British honours, Canada began its own system with the **Order of Canada in 1967**, the **100th anniversary of Confederation**. **Any citizen** may nominate a fellow citizen for these honours.
**Test tip:** know Dunn (first), Hall (first Black recipient), Konowal (Hill 70), Gray (last), and 1967 for the Order of Canada.` } },
  { id: "symbols-6", chapter: "symbols", order: 6, title: { en: "National public holidays and other important dates" }, body: { en:
`The guide lists these dates:
- **New Year's Day:** January 1
- **Sir John A. Macdonald Day:** **January 11**
- **Good Friday:** the Friday just before Easter Sunday
- **Easter Monday:** the Monday just after Easter Sunday
- **Vimy Day:** **April 9**
- **Victoria Day:** the **Monday before May 25**, the Sovereign's birthday
- **Fête nationale (Quebec):** **June 24**, the feast of St. John the Baptist (Saint-Jean-Baptiste)
- **Canada Day:** **July 1**
- **Labour Day:** the **first Monday of September**
- **Thanksgiving Day:** the **second Monday of October**
- **Remembrance Day:** **November 11**
- **Sir Wilfrid Laurier Day:** **November 20**
- **Christmas Day:** December 25
- **Boxing Day:** **December 26**
**What two of them remember**
**Vimy Day** recalls the Canadian Corps capture of **Vimy Ridge** in April 1917, in the First World War.
On **Remembrance Day** Canadians honour those who served and those who died in all of Canada's wars. They wear the **red poppy** and keep a moment of silence at the 11th hour of the 11th day of the 11th month.
**Test tip:** Thanksgiving is the second Monday of October, not a Thursday in November. Remembrance Day is November 11 and Canada Day is July 1.` } },
  { id: "symbols-7", chapter: "symbols", order: 7, title: { en: "Popular sports and trophies" }, body: { en:
`**Hockey**
Hockey is Canada's **most popular spectator sport** and is considered the **national winter sport**. **Ice hockey** was developed in Canada in the **1800s**. Many children play it in leagues, at school or on quiet streets (road or street hockey).
- The **National Hockey League** plays for the **Stanley Cup**, donated in **1892** by **Lord Stanley, the Governor General**.
- The **Clarkson Cup** is for **women's hockey**. Adrienne Clarkson, the 26th Governor General and the first of Asian origin, created it in 2005.
**Other sports**
- **Canadian football** is the **second most popular sport**. Teams in the **Canadian Football League (CFL)** compete for the **Grey Cup**, donated in **1909** by **Lord Grey, the Governor General**.
- **Curling** is a popular ice game that **Scottish pioneers** brought to Canada.
- **Lacrosse** is an ancient sport first played by **Aboriginal peoples**. It is the **official summer sport**.
- **Soccer** has the **most registered players** of any game in Canada.
- **Basketball** was invented in **1891** by a Canadian, **James Naismith**.
**Test tip:** winter sport = hockey, summer sport = lacrosse. Soccer has the most players, but hockey is the most popular to watch. Two cups were donated by Governors General: the Stanley Cup (1892) and the Grey Cup (1909).` } },
  { id: "symbols-8", chapter: "symbols", order: 8, title: { en: "Sports heroes" }, body: { en:
`Every province and territory has produced amateur and professional stars and Olympic medallists. In ice hockey, Canadian teams have dominated the world.
- **Paul Henderson** scored the **winning goal for Canada in 1972**, in the **Canada-Soviet Summit Series**. People call it "the goal heard around the world".
- **Wayne Gretzky**, one of the greatest hockey players ever, played for the **Edmonton Oilers** from 1979 to 1988.
- **Donovan Bailey** set a **world record** as a sprinter and won **two Olympic gold medals** at the **1996** Summer Games.
- **Chantal Petitclerc** became a world champion **wheelchair racer** and a Paralympic gold medallist.
- **Terry Fox**, a British Columbian, lost his right leg to cancer at 18. In **1980** he began a cross-country run, the **"Marathon of Hope"**, to raise money for **cancer research**. He did not finish and died of the disease, but yearly fundraising events in his name continue.
- **Rick Hansen**, also from British Columbia, went **around the world in a wheelchair in 1985** to raise money for **spinal cord research**.
**Test tip:** match the person to the event: Henderson = 1972 goal, Bailey = 1996 Olympics, Fox = Marathon of Hope (cancer, 1980), Hansen = wheelchair around the world (spinal cord, 1985).` } },
  { id: "symbols-9", chapter: "symbols", order: 9, title: { en: "Inventors, scientists and artists" }, body: { en:
`**Discoveries and inventions**
- **Alexander Graham Bell** had the idea of the **telephone** at his summer house in Canada.
- **Joseph-Armand Bombardier** invented the **snowmobile**.
- **Sir Sandford Fleming** invented the worldwide system of **standard time zones**.
- **Reginald Fessenden** helped invent **radio** and sent the **first wireless voice message** in the world.
- **Dr. Wilder Penfield**, a brain surgeon at McGill University in **Montreal**, was known as **"the greatest living Canadian"**.
- **Sir Frederick Banting** of Toronto and **Charles Best** discovered **insulin**, a hormone that treats **diabetes**. It has saved 16 million lives worldwide.
- Other examples: the first cardiac pacemaker (Dr. John A. Hopps), the Canadarm, and the BlackBerry.
**Visual arts**
- The **Group of Seven**, founded in **1920**, developed a style of painting that captures Canada's rugged **wilderness landscapes**.
- **Emily Carr** painted the **forests and Aboriginal artifacts of the West Coast**.
**Test tip:** match each person to the invention. Insulin treats diabetes and was found by Banting and Best. Fleming gave us time zones, Bombardier the snowmobile, Fessenden the first wireless voice message.` } },
  { id: "economy-1", chapter: "economy", order: 1, title: { en: "A trading nation" }, body: { en:
`Canada has always been a **trading nation**. **Commerce (trade)** remains the **engine of economic growth**. Canadians could **not maintain their standard of living** without trading with other nations.
**Free trade**
- In **1988**, Canada enacted **free trade with the United States**.
- In **1994**, **Mexico** became a partner in the broader **North American Free Trade Agreement (NAFTA)**.
- NAFTA covered over **444 million people** and more than **$1 trillion** in merchandise trade in **2008**.
**Size of the economy.** Canada has **one of the ten largest economies in the world**. It belongs to the **G8**, a group of leading industrialized countries: the **United States, Germany, the United Kingdom, Italy, France, Japan and Russia**, along with Canada.
**Note:** the guide dates from before later changes. Russia no longer takes part in the group, now often called the G7, and NAFTA was replaced by a new agreement in 2020. The test follows the guide.
**Test tip:** learn **1988** (free trade with the U.S.), **1994** (Mexico joins NAFTA), **ten largest economies**, **G8**, and "trade is the engine of growth."` } },
  { id: "economy-2", chapter: "economy", order: 2, title: { en: "The three main types of industry" }, body: { en:
`Canada's economy has **three main types of industries**.
**1. Service industries**
- They provide thousands of different jobs: transportation, education, health care, construction, **banking**, communications, retail services, tourism and government.
- **More than 75%** of working Canadians have jobs in services. This is the type that **employs the most people**.
**2. Manufacturing industries**
- They make products to sell in Canada and around the world.
- Examples: paper, high technology equipment, **aerospace technology**, **automobiles**, machinery, food and clothing.
- Our largest international trading partner is the **United States**.
**3. Natural resources industries**
- They include **forestry, fishing, agriculture, mining and energy**.
- They have played an important part in the country's history and development.
- Many areas still depend on developing natural resources, and a large share of Canada's exports are natural resources.
**Energy.** Canada exports billions of dollars of **energy products** each year. The guide pictures **oil pump jacks** in Alberta and a **hydro-electric dam** in Quebec. Oil in Alberta (1947) began the modern energy industry.
**Test tip:** sort the examples. **Banking** is a service. **Automobiles and aerospace** are manufacturing. **Forestry** is a natural resource.` } },
  { id: "economy-3", chapter: "economy", order: 3, title: { en: "Canada and the United States" }, body: { en:
`Canada has close relations with the **United States**. **Each is the other's largest trading partner.**
**Key facts**
- **More than three-quarters** of Canadian exports go to the U.S.
- The two countries have the **biggest bilateral trading relationship in the world**.
- Canada-U.S. supply chains are linked, and they compete with the rest of the world.
- Canada exports billions of dollars of **energy products**, industrial goods, machinery, equipment, automotive, agricultural, fishing and forestry products, and consumer goods.
**The border.** Millions of Canadians and Americans cross every year, safely. The border is traditionally known as **"the world's longest undefended border."**
**The Peace Arch.** At **Blaine, in the State of Washington**, the **Peace Arch** stands as a symbol of the **close ties and common interests** of the two countries. Its inscriptions read **"children of a common mother"** and **"brethren dwelling together in unity."**
**Why trade matters.** The guide says Canadians **could not maintain their standard of living** without trade with other nations.
**Test tip:** the United States is Canada's largest trading partner and gets **over three-quarters** of exports. Remember "world's **longest undefended border**" and the **Peace Arch** at Blaine.` } },
  { id: "regions-1", chapter: "regions", order: 1, title: { en: "Five regions, 13 capitals" }, body: { en:
`Canada has **ten provinces and three territories**. Each one has its own capital city. The guide groups them into **five regions**: the Atlantic provinces, Central Canada, the Prairie provinces, the West Coast and the North.
- **Atlantic provinces:** Newfoundland and Labrador (**St. John's**), Prince Edward Island (**Charlottetown**), Nova Scotia (**Halifax**), New Brunswick (**Fredericton**)
- **Central Canada:** Quebec (**Québec City**), Ontario (**Toronto**)
- **Prairie provinces:** Manitoba (**Winnipeg**), Saskatchewan (**Regina**), Alberta (**Edmonton**)
- **West Coast:** British Columbia (**Victoria**)
- **North (the three territories):** Nunavut (**Iqaluit**), Northwest Territories (**Yellowknife**), Yukon (**Whitehorse**)
The **capital of Canada** is **Ottawa**. It is not Toronto or Montreal.
**When the newer provinces and territories joined**
- **1905:** Alberta and Saskatchewan
- **1949:** Newfoundland and Labrador, the **last province** to join
- **1999:** Nunavut, the newest territory
**Capitals people mix up**
- Quebec's capital is Québec City, not Montreal.
- British Columbia's capital is Victoria, not Vancouver.
- Alberta's capital is Edmonton, not Calgary.
- Manitoba's capital is Winnipeg, and Regina is Saskatchewan's.
- New Brunswick's capital is Fredericton, and Halifax is Nova Scotia's.
**Test tip:** learn the 13 capitals and the five regions by name. Canada has 10 provinces and 3 territories.` } },
  { id: "regions-2", chapter: "regions", order: 2, title: { en: "Size, oceans, population and the national capital" }, body: { en:
`**Size and borders**
Canada is the **second largest country** in the world, at about **10 million square kilometres**. **Three oceans** touch it: the **Pacific** in the west, the **Atlantic** in the east and the **Arctic** to the north. The **United States** lies along the southern edge. Alaska, a U.S. state, is next to Yukon. Both countries are committed to a safe, secure and efficient border.
**Population**
Canada has about **34 million** people (the guide's figure). Most live in cities, but many live in small towns and rural areas.
**Ottawa, the capital**
- Ottawa stands on the **Ottawa River**.
- **Queen Victoria** chose it as the capital in **1857**.
- It is Canada's **fourth largest** metropolitan area.
- The **National Capital Region** covers **4,700 square kilometres** around Ottawa. It protects and improves the area's built heritage and natural environment.
- Ottawa's **Rideau Canal** was once a **military waterway**. Today it is a **tourist attraction** and, in winter, a **skateway**.
**Big cities to know**
- **Toronto** is Canada's **largest city** and main financial centre.
- **Montreal** is the **second largest** city. It is not the largest.
- The **Port of Vancouver** is Canada's largest and busiest port.
**Test tip:** Canada is second in size, borders three oceans, and its capital is Ottawa (since 1857), not Toronto.` } },
  { id: "regions-3", chapter: "regions", order: 3, title: { en: "Atlantic provinces: Newfoundland and Labrador, Prince Edward Island" }, body: { en:
`**The Atlantic provinces**
The four Atlantic provinces are **Newfoundland and Labrador, Prince Edward Island, Nova Scotia and New Brunswick**. Their coasts and natural resources (**fishing, farming, forestry and mining**) shaped Canada's history. The Atlantic Ocean brings **cool winters** and **cool, humid summers**.
**Newfoundland and Labrador** (capital: **St. John's**)
- The **most easterly point in North America**.
- It has its **own time zone**.
- It is the **oldest colony of the British Empire**, and it was a strategic prize in early Canadian history.
- It joined Canada in **1949**, the last province to do so.
- Known for **fisheries**, coastal fishing villages and a distinct culture. **Off-shore oil and gas** now supply a substantial part of its economy. **Labrador** has immense hydro-electric resources.
**Prince Edward Island** (capital: **Charlottetown**)
- The **smallest province**.
- Known for beaches, **red soil** and agriculture, especially **potatoes**.
- It is the **birthplace of Confederation**.
- The **Confederation Bridge**, one of the world's longest continuous multispan bridges, connects it to the mainland.
- ***Anne of Green Gables***, by **Lucy Maud Montgomery**, is set here. It tells of a red-headed orphan girl.
**Test tip:** the most easterly province with its own time zone is Newfoundland and Labrador. The smallest province is P.E.I.` } },
  { id: "regions-4", chapter: "regions", order: 4, title: { en: "Atlantic provinces: Nova Scotia and New Brunswick" }, body: { en:
`**Nova Scotia** (capital: **Halifax**)
- The **most populous Atlantic province**, with a rich history as the **gateway to Canada**.
- The **Bay of Fundy** has the **highest tides in the world**.
- Its identity is tied to **shipbuilding, fisheries and shipping**. It also has a long history of coal mining, forestry and agriculture, and today offshore oil and gas exploration.
- **Halifax** is Canada's **largest east coast port**, with deep, **ice-free** water. It matters for **Atlantic trade and defence** and holds Canada's **largest naval base**.
- Its **Celtic and Gaelic traditions** sustain a vibrant culture. The province hosts over 700 festivals a year, including the military tattoo in Halifax.
**New Brunswick** (capital: **Fredericton**)
- Lies in the **Appalachian Range** and was founded by the **United Empire Loyalists**.
- It has the second largest river system on North America's Atlantic coast, the **St. John River system** (also written Saint John River).
- Main industries: forestry, agriculture, fisheries, mining, food processing and tourism.
- **Saint John** is the largest city, port and manufacturing centre. **Moncton** is the principal **Francophone Acadian** centre. **Fredericton** is the historic capital.
- It is the **only officially bilingual province**. About **one-third** of its people live and work in French.
- Street festivals and traditional music keep its Loyalist and French heritage alive.
**Test tip:** Halifax is in Nova Scotia, not New Brunswick. New Brunswick is the only officially bilingual province, and Moncton is its Acadian centre.` } },
  { id: "regions-5", chapter: "regions", order: 5, title: { en: "Central Canada and Quebec" }, body: { en:
`**Central Canada**
**Quebec and Ontario** make up Central Canada. **More than half** of Canadians live in cities and towns near the **Great Lakes and the St. Lawrence River** in southern Quebec and Ontario. This is the **industrial and manufacturing heartland**. Winters are cold and summers warm and humid. Together the two provinces produce **more than three-quarters** of all Canadian manufactured goods.
**Quebec** (capital: **Québec City**)
- Nearly **eight million** people live there, mostly along or near the **St. Lawrence River**.
- **More than three-quarters** speak **French as their first language**.
- The **Canadian Shield** supplies resources for **forestry, energy and mining**.
- Quebec is Canada's main producer of **pulp and paper**. Its huge supply of fresh water makes it the **largest producer of hydro-electricity**.
- Quebecers lead in cutting-edge industries such as **pharmaceuticals and aeronautics**.
- Its films, music, literature and food have international standing, especially in **La Francophonie**, an association of French-speaking nations.
- **Montreal** is Canada's **second largest city** and the **second largest mainly French-speaking city in the world after Paris**. It is famous for its cultural diversity.
**Test tip:** Quebec's capital is Québec City, not Montreal. Quebec leads in hydro-electricity and pulp and paper. Ontario and Quebec together make over three-quarters of manufactured goods.` } },
  { id: "regions-6", chapter: "regions", order: 6, title: { en: "Ontario" }, body: { en:
`**Ontario** (capital: **Toronto**)
- More than **12 million** people live in Ontario. That is **more than one-third of all Canadians**, so it is Canada's most populous province.
- The large, culturally diverse population, the natural resources and the strategic location help build a **vital economy**.
- **Toronto** is **Canada's largest city** and its **main financial centre**.
- Many people work in **services or manufacturing**, which produce a large share of Canada's exports.
- The **Niagara region** is known for **vineyards, wines and fruit crops**.
- Ontario farmers raise dairy and beef cattle and poultry, and grow vegetables and grains.
- The province was founded by the **United Empire Loyalists**.
- It has the **largest French-speaking population outside Quebec**, and a proud history of preserving its language and culture.
**The Great Lakes**
**Five Great Lakes** lie between Ontario and the United States:
- Lake **Ontario**
- Lake **Erie**
- Lake **Huron**
- Lake **Michigan** (in the U.S.A.)
- Lake **Superior**, the **largest freshwater lake in the world**
**Test tip:** Toronto is Ontario's capital and Canada's largest city. Ontario has the most people of any province and the most French speakers outside Quebec. Remember all five Great Lakes, and that Superior is the biggest.` } },
  { id: "regions-7", chapter: "regions", order: 7, title: { en: "The Prairie provinces and Manitoba" }, body: { en:
`**The Prairie provinces**
**Manitoba, Saskatchewan and Alberta** are the Prairie provinces. They are rich in **energy resources** and have some of the **most fertile farmland in the world**. The region is mostly **dry**, with **cold winters and hot summers**.
**Manitoba** (capital: **Winnipeg**)
- Its economy rests on **agriculture, mining and hydro-electric power**.
- **Winnipeg** is the province's most populous city.
- Winnipeg's **Exchange District** contains **Portage and Main**, the **most famous street intersection in Canada**.
- **St. Boniface** is Winnipeg's **French Quarter**. With **45,000** Francophones, it is the **largest Francophone community in Western Canada**.
- Manitoba is an important centre of **Ukrainian culture**. About **14%** of its people report Ukrainian origins.
- It has the **largest Aboriginal population of any province**, at **over 15%**.
**Test tip:** Winnipeg is the capital of Manitoba (Regina is Saskatchewan's). Remember Portage and Main, St. Boniface, and Ukrainian culture at 14%.` } },
  { id: "regions-8", chapter: "regions", order: 8, title: { en: "Saskatchewan and Alberta" }, body: { en:
`**Saskatchewan** (capital: **Regina**)
- Once called the **"breadbasket of the world"** and the **"wheat province"**.
- It has **40% of Canada's arable land** and is the country's largest producer of **grains and oilseeds**.
- It has the **world's richest deposits of uranium and potash**. Potash goes into fertilizer. It also produces oil and natural gas.
- **Regina** is home to the **training academy of the RCMP** (Royal Canadian Mounted Police).
- **Saskatoon** is the **largest city** and the headquarters of the mining industry.
**Alberta** (capital: **Edmonton**)
- Alberta and Saskatchewan both joined Canada in **1905**.
- Alberta is the **most populous Prairie province**.
- It is named after **Princess Louise Caroline Alberta**, fourth daughter of Queen Victoria. **Lake Louise** in the Rocky Mountains is named for her too.
- It has five national parks, including **Banff National Park**, established in **1885**. The test calls Banff Canada's first national park.
- The **Badlands** hold some of the world's richest deposits of **dinosaur fossils**.
- Alberta is the **largest producer of oil and gas**. The **oil sands** in the north are a major energy source.
- Its vast **cattle ranches** make Canada a major beef producer.
**Test tip:** uranium and potash are Saskatchewan's, with 40% of arable land. Oil and gas, the oil sands and the most people among the Prairies point to Alberta. Edmonton is Alberta's capital, not Calgary.` } },
  { id: "regions-9", chapter: "regions", order: 9, title: { en: "British Columbia and the West Coast" }, body: { en:
`**British Columbia** (capital: **Victoria**)
British Columbia (B.C.) is known for its **majestic mountains** and as Canada's **Pacific gateway**. It lies on the **Pacific coast** and is Canada's **westernmost province**. About **four million** people live there. Warm airstreams from the Pacific give the coast a **temperate climate**.
- The **Port of Vancouver** is Canada's **largest and busiest port**. It is the **gateway to the Asia-Pacific** and handles billions of dollars in goods.
- About **one-half** of all goods made in B.C. are **forestry products**, such as lumber, newsprint, and pulp and paper. It is Canada's most valuable forestry industry.
- B.C. is also known for **mining** and **fishing**.
- The **Okanagan Valley** is known for **fruit orchards and wine**.
- It has Canada's **most extensive park system**, with about **600 provincial parks**.
- Large Asian communities make **Chinese and Punjabi** the most spoken languages in the cities after English.
- **Victoria**, the capital, is a **tourist centre** and the **headquarters of the navy's Pacific fleet**.
**Test tip:** the capital is Victoria, not Vancouver. Vancouver is the big port. B.C. has 600 parks, and about half of its goods are forestry products.` } },
  { id: "regions-10", chapter: "regions", order: 10, title: { en: "The North: land, climate and the Canadian Rangers" }, body: { en:
`**The three territories**
**Yukon, the Northwest Territories and Nunavut** hold **one-third of Canada's land mass**, yet only about **100,000** people live there. The mines produce **gold, lead, copper, diamonds and zinc**, and oil and gas deposits are being developed.
**Climate and land**
- The North is called the **"Land of the Midnight Sun"** because at the height of summer, daylight can last **up to 24 hours**.
- In winter the sun disappears and **darkness lasts about three months**.
- Winters are long and cold, and summers short and cool.
- Much of the North is **tundra**, a vast, rocky Arctic plain. Because of the cold, **no trees grow on the tundra** and the soil is **permanently frozen**.
- Some people still earn a living by **hunting, fishing and trapping**. **Inuit art** is sold across Canada and around the world.
**The Canadian Rangers**
The North brings challenges for **security and sovereignty**, with harsh weather in an isolated region. The **Canadian Rangers** play a key role. They are part of the **Canadian Forces Reserves (militia)**.
- They draw on **indigenous knowledge and experience**.
- They **patrol and protect the North**, travelling by **snowmobile** in winter and **all-terrain vehicle** in summer, from Resolute to the Magnetic North Pole.
- They **keep the flag flying in Canada's Arctic**.
**Test tip:** the three territories hold one-third of the land but only about 100,000 people, and darkness lasts about three months in winter.` } },
  { id: "regions-11", chapter: "regions", order: 11, title: { en: "Yukon, the Northwest Territories and Nunavut" }, body: { en:
`**Yukon** (capital: **Whitehorse**)
- Thousands of miners came during the **Gold Rush of the 1890s**. The poetry of **Robert W. Service** celebrates it. Mining is still a big part of the economy.
- The **White Pass and Yukon Railway** opened in 1900 from Skagway, Alaska, to Whitehorse. Today it is a tourist excursion.
- Yukon holds Canada's **coldest recorded temperature**, **-63°C**.
- **Mount Logan**, in Yukon, is **Canada's highest mountain**. It honours **Sir William Logan**, a world-famous **geologist** who founded the Geological Survey of Canada.
**Northwest Territories** (capital: **Yellowknife**)
- Formed in **1870** from Rupert's Land and the North-Western Territory.
- **Yellowknife** (about 20,000 people) is called the **"diamond capital of North America"**.
- More than half the people are Aboriginal (Dene, Inuit and Métis).
- The **Mackenzie River** is **4,200 km** long. It is the **second-longest river system in North America**, after the Mississippi.
**Nunavut** (capital: **Iqaluit**)
- **"Nunavut"** means **"our land"** in Inuktitut.
- It was created in **1999** from the **eastern part of the Northwest Territories**.
- **Iqaluit** was formerly **Frobisher Bay**, named for the English explorer Martin Frobisher.
- Its **19-member Legislative Assembly** chooses a premier and ministers **by consensus**.
- About **85%** of the people are **Inuit**. **Inuktitut** is an official language and the first language in schools.
**Test tip:** Whitehorse = Yukon, Yellowknife = N.W.T., Iqaluit = Nunavut. Know "our land", 1999, 85% Inuit, and the Mackenzie as second-longest.` } },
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
