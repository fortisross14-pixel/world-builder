# OF GODS AND MEN
## Functional Game Design — v0.1

**Genre:** God game, civilization simulation, indirect strategy and RPG progression  
**Format:** Single-player, stylized 3D world, playable on desktop, tablet and phone

## 1. Game concept

You begin as an insignificant deity in a world populated by autonomous mortals. Through miracles, guidance, religious institutions and the loyalty of your followers, you gradually become a powerful god.

The world develops whether or not you intervene. Villagers form families, build towns, discover technologies, establish countries, trade, fight and change their beliefs.

You do not own countries or directly control their inhabitants. Instead, you earn influence over them.

You can choose to protect a single highly devoted civilization, spread your religion across many different kingdoms, fight for supremacy against rival gods, form a pantheon or simply guide the development of civilization across centuries.

The game draws on the broader god-game genre while introducing its own central mechanic: persistent individual beliefs, religious competition and political influence within autonomous civilizations.

### Design pillars

- **Mortals are autonomous.** Their actions are influenced by gods, but also by their needs, personalities, politics and circumstances.
- **Every follower matters.** Turning a handful of mortals into devoted worshippers should be satisfying.
- **Faith is the source of divine power.** Temples, prayers, rituals and devotion fuel increasingly powerful interventions.
- **Religion is not nationality.** A country can contain many religions, and one god can be worshipped across many countries.
- **Develop your own god.** Combine divine domains, doctrines and playstyles instead of selecting a rigid character class.
- **Your actions shape history.** Followers, kingdoms and legendary individuals remember the consequences of your interventions.
- **Many strategies are viable.** A benevolent protector, feared deity, universal missionary god or patron of knowledge can all succeed.

## 2. The world and its population

Rather than simulating millions of inhabitants, the game takes place in a miniature world. Individual villagers are the fundamental building blocks of the simulation.

A kingdom of 300 inhabitants can feel like a powerful civilization. A new community of 15 converts can be strategically important.

| World element | Early game | Mature campaign |
|---|---:|---:|
| Total population | 100–150 | 2,500–4,000 |
| Settlements | 3–5 | 25–40 |
| Political entities | 2–3 tribes | 5–10 kingdoms |
| Active gods | 3–4 | 5–8 |
| Population per settlement | 15–40 | 50–300 |

These are proposed gameplay scales, not fixed requirements or realistic demographic figures. Start small and grow if the experience and performance permit it.

### The 3D world

The map should resemble a living miniature landscape: mountains, rivers, forests, fields, roads, villages, temples and castles. Use a stylized, readable low-poly aesthetic with an adjustable isometric camera.

At close zoom, players can see villagers working, walking, gathering at temples and reacting to miracles. At world zoom, players can see settlements, political borders, religious influence and the development of entire regions.

All mortals can exist as individuals without all of them being visible simultaneously. Distant settlements can be represented by their buildings and a smaller sample of inhabitants while their population continues to live and develop.

Real-time progression with pause and speed controls allows players to intervene actively or watch history unfold.

## 3. Individual mortals

Every villager has a persistent identity and a relatively simple personal life:

- Name, age, household and occupation.
- Health, happiness, wealth and safety.
- Personality and religious disposition.
- Home settlement, culture and nationality.
- Religious affiliation, devotion and fear.
- Important relationships and life events.

Villagers grow older, form families, work, migrate and die. Their societies evolve over generations.

Some mortals become particularly important: priests, prophets, rulers, sages, generals and champions. The player can inspect and follow their lives, inspire their decisions, bless them or empower them to serve as religious representatives.

### Example: Aldric, a farmer

Aldric lives in Oakwood. His crops are suffering from drought, his wife is expecting a child and the village is threatened by raiders.

He might primarily worship the god of nature but also pray to the god of war for protection and the god of life for the health of his family.

If you answer his prayer with rain, his devotion to you grows. If a rival god protects his village, that deity gains influence over him too.

Aldric is not simply a unit belonging to one religion forever. His beliefs change according to what he experiences.

## 4. Faith, worship and divine essence

Distinguish between belief, power and progression.

| Attribute | Function |
|---|---|
| Faith | How strongly mortals believe in a god. |
| Followers | Number of mortals identifying primarily with that god or religion. |
| Devotion | Intensity of individual worship. |
| Divine essence | Spendable divine energy, comparable to mana. |
| Divinity | Permanent progression used to unlock powers and domains. |
| Reverence | Respect, admiration and willing loyalty. |
| Fear | Obedience motivated by fear of divine punishment. |
| Influence | Ability to persuade mortals and political leaders. |

Essence is generated by worshippers, their devotion, ceremonies, priests, sacred sites and religious buildings. Its production should depend on both the number of followers and their strength of belief.

A god with few followers should retain enough basic power to recover, but never enough to bypass the importance of worship.

### Tall versus wide religious expansion

Both approaches should be viable.

**A tall religion:** A small, deeply devoted population. It generates significant essence per person and is difficult for rivals to convert. Its main weakness is geographic concentration.

**A wide religion:** Thousands of occasional or moderately committed followers, spread across different kingdoms. It has greater reach and resilience but fewer intensely committed communities.

Illustrative example:

| | Tall religion | Wide religion |
|---|---:|---:|
| Followers | 100 | 400 |
| Essence per follower | 4 | 1 |
| Total essence per period | 400 | 400 |

Actual values need balancing. The principle is that a large religion should not automatically defeat a smaller but more devoted one.

Players may also develop a mixture: highly sacred centers supported by large numbers of secondary communities.

## 5. Converting mortals and settlements

Religious influence is earned through actions.

Suppose Greenhaven has 100 inhabitants, only 10 of whom worship you. A rival dominates the settlement.

You can:

1. Perform a miracle that addresses a local need.
2. Gain the attention and trust of directly affected villagers.
3. Allow news of your miracle to spread through the community.
4. Request construction of a shrine once enough support exists.
5. Establish a priest and regular ceremonies.
6. Develop a stable religious community.
7. Eventually become the dominant religion or influence the kingdom's official religion.

Conversion should depend on context rather than awarding a fixed number of followers per miracle. Rain during a drought has a much greater effect than rain when the soil is already saturated.

Factors include existing loyalty, whether the miracle was witnessed, personal need, compatibility with doctrine, local priests and rival activity.

Repeated miracles should have diminishing returns. Performing the same unnecessary miracle over and over should not be the best conversion strategy.

Mortals can worship multiple gods. The game should distinguish between primary followers and people who occasionally worship you. Every settlement displays its religious composition, devotion, recent conversions and competing gods.

## 6. Divine actions and indirect control

The player can intervene at different levels:

| Action type | Examples |
|---|---|
| Guidance | Encourage trade, charity, migration, education or growth. |
| Inspiration | Inspire a scholar, prophet, architect, king or general. |
| Religious request | Build a shrine, appoint a priest, organize a festival, send missionaries. |
| Blessing | Heal, protect, improve fertility, strengthen an army or bless a harvest. |
| Manifestation | Summon rain, restore forests, raise land, create a guardian. |
| Punishment | Withdraw protection, send an omen, curse or unleash destructive magic. |

You can target individuals, religious communities, settlements, regions and rulers.

### Can I simply order a town to build a temple?

Yes, you can request or command it, depending on your influence. But construction is a mortal project.

Villagers need labor, land, materials and sufficient religious support. If the settlement cannot afford it, the project may be delayed or rejected. A deeply devoted settlement is much more likely to prioritize your request.

The player can inspect progress, see missing resources and help through other actions. The game should clearly explain why a request was accepted or refused.

The same applies to political guidance. You can encourage a king to make peace, support your religion or expand his kingdom, but the decision remains his.

## 7. Religious infrastructure

Buildings are constructed by mortals. Each should expand religious gameplay rather than merely increase passive income.

| Building | Purpose |
|---|---|
| Shrine | Establishes an initial religious presence. |
| Temple | Generates essence, supports priests and regular worship. |
| Grand temple | Acts as an important regional center of worship. |
| Monastery | Develops devotion, religious scholarship and missionaries. |
| Divine monument | Expands divine influence and makes miracles more accessible. |
| Pilgrimage site | Attracts believers from distant towns. |
| Divine sanctuary | Supports legendary rituals and powerful manifestations. |

A fragmented religion can establish inexpensive shrines widely. A deeply devoted society might build a magnificent grand temple and attract pilgrims from all over the world.

### Religious reach

Temples and sacred sites extend your local sphere of influence. Inside this area, miracles are less expensive and religious requests more effective. Outside it, interventions remain possible but cost more or have reduced impact.

These spheres overlap. A contested village might sit within the influence of three different gods.

Religion and political territory are separate map layers.

## 8. Divine domains and powers

Create your own god by choosing an initial domain and developing additional specializations over time. One primary domain and a secondary domain, with a possible minor late-game specialization, would preserve distinct playstyles.

| Domain | Minor miracle | Major miracle | Legendary miracle |
|---|---|---|---|
| Nature | Bless crops | Restore forests | Transform a desert |
| Life | Heal a villager | Cure an epidemic | Resurrect a hero |
| War | Inspire courage | Bless an army | Summon a divine guardian |
| Knowledge | Inspire a scholar | Reveal a technology | Establish an age of enlightenment |
| Prosperity | Bless a merchant | Discover resources | Create a golden age |
| Order | Resolve a dispute | Mediate peace | Establish a sacred union |
| Elements | Summon wind or rain | Raise or reshape land | Create an island |
| Death | Speak with ancestors | Summon a spirit guardian | Open an underworld portal |
| Chaos | Create confusion | Invoke wild magic | Transform a region |

Powers can improve in range, duration, efficiency and versatility. Stronger powers should require meaningful progression, not just larger quantities of essence.

Possible god identities:

- Nature + Life: protector of fertility, agriculture and healing.
- War + Order: patron of disciplined kingdoms, conquest and justice.
- Knowledge + Prosperity: god of scholars, inventors and merchants.
- Death + War: feared deity of warriors and ancestors.
- Chaos + Elements: unpredictable god of storms and transformation.

The game should not force players to choose good or evil at character creation. Benevolence, fear and reputation emerge through their choices.

## 9. Religion, doctrines and institutions

Gods gradually establish teachings that shape their followers. Doctrines influence how mortals behave even while the player is not actively intervening.

Possible doctrines include:

- Sacred military service, pacifism or protection of the innocent.
- Missionary expansion or religious tolerance.
- Charity, equality, hierarchy or sacred monarchy.
- Preservation of nature or industrial development.
- Scientific discovery, scholarship or rejection of forbidden knowledge.
- Pilgrimages, ancestor worship and monastic traditions.
- Commercial prosperity or simplicity.

Limit the number of active doctrines, allow meaningful combinations and give each benefits and tradeoffs.

Mortals can disagree about doctrine. Different kingdoms may interpret the same god's teachings differently, leading to competing sects, schisms or reform movements.

The player can endorse a sect, reconcile competing interpretations or remain neutral.

## 10. Autonomous kingdoms and civilization development

Countries emerge from villages and tribes. They manage their own affairs: resources, construction, commerce, military defense, technological advancement, diplomacy, succession and expansion.

A simplified economy is sufficient initially: food, wood, stone, metal and wealth, with new goods appearing as technology advances.

Religion influences development but does not exclusively determine it.

| Example kingdom | Religious influence | Development tendency |
|---|---|---|
| Aeloria | Nature and Life | Agriculture, medicine, population growth |
| Draven | War and Order | Military discipline, fortifications, centralized authority |
| Bellaris | Knowledge and Prosperity | Trade, engineering, navigation, scholarship |

A god can support all three kingdoms simultaneously or adopt one as a chosen nation.

### Can I shape countries or create an empire?

Yes, indirectly. Inspire expansion, encourage alliances, bless armies, support reformers, help a chosen people develop technology and establish an official religion.

A ruler might declare a kingdom sacred to your god, giving your priests greater influence and access to resources. Another ruler might tolerate many religions or restrict your temple network.

Mortals can also turn against your wishes. Two kingdoms following you might fight over land, and you must decide whether to arbitrate, favor one or allow them to resolve their own dispute.

Conquering territory does not immediately convert its inhabitants. A victorious army might even adopt the religion of the conquered people.

## 11. Rival gods and pantheons

Rival gods are persistent AI characters with their own domains, personalities, religions, objectives and preferred strategies. They pursue followers, build institutions, perform miracles, cultivate champions and respond to threats.

Possible interactions:

- Convert followers through competing miracles.
- Establish temples or send prophets into another god's sphere.
- Counter a rival during a local crisis.
- Support opposing mortal powers.
- Negotiate religious coexistence or spheres of influence.
- Form alliances, pantheons and complementary religious systems.
- Challenge supernatural manifestations directly.

Rivals should operate under the same general essence, progression and targeting limitations as the player.

Not all gods must be defeated. Cooperation can be rewarding: a god of agriculture and a god of war might protect the same kingdom and share its worshippers.

A forgotten god may lose most of its power, become dormant or attempt a comeback.

## 12. Divine servants, prophets and champions

Important mortals can receive blessings and develop into legendary figures. Their lives, achievements and eventual deaths are recorded in the chronicle.

A champion might begin as a farmer's child and become a warrior whose accomplishments are remembered centuries later.

Gods could also develop supernatural servants according to their domains:

- Nature: forest guardian.
- War: divine titan.
- Life: celestial phoenix.
- Death: spectral guardian.
- Elements: storm elemental.
- Knowledge: arcane sphinx.

These beings may gain experience, protect settlements, perform divine tasks and confront rival supernatural creatures. They are an expansion of the god's identity, not a mandatory identical companion for every player.

## 13. Prayers, crises and meaningful decisions

Prayers provide actionable opportunities, rather than a constant stream of trivial requests.

**Example: The drought of Eldoria**

A queen and 1,850 inhabitants appeal to you after three years of drought. A rival deity offers help in exchange for their conversion.

You could:

- Spend 80 essence to summon rain and immediately improve conditions.
- Spend 120 essence to inspire an irrigation system, providing a slower permanent solution.
- Spend 45 essence to inspire migration toward more fertile lands.
- Demand a ceremony or offering before helping.
- Remain silent and conserve power, risking the loss of faith.

Costs are illustrative.

The chosen action affects the mortal world, religious demographics and the future political relationship. The game shows the outcome and explains why people reacted as they did.

Other events could involve disease, religious persecution, invasions, disputed successions, natural disasters, technological breakthroughs, rival miracles or cultural disputes.

Avoid excessive mandatory notifications. Group ordinary requests, prioritize significant events and let priests handle routine religious administration as the player grows.

## 14. Progression and game phases

| Phase | Divine status | Gameplay priorities |
|---|---|---|
| Opening | Local spirit | Answer prayers, gain a few converts, establish a shrine |
| Early | Tribal deity | Establish a temple, unlock powers, achieve local dominance |
| Mid | Regional god | Spread religion, develop doctrine, inspire leaders, create champions |
| Late | Major deity | Influence kingdoms, manage religious competition, deal with schisms |
| Endgame | Great or transcendent deity | Shape empires, build pantheons and pursue divine supremacy |

Civilization progresses in parallel: tribes, agricultural villages, cities, kingdoms and empires. The exact ages and speed remain open for balancing.

Early prayers revolve around food, rain and protection. Later they involve diplomacy, justice, epidemics, wealth, technological advances, religious reform and the legitimacy of rulers.

Your goals can also change. You might begin by defending a village and eventually attempt to unite the world's religions, create a prosperous empire or defeat the other gods.

## 15. Victory and replayability

Potential victory paths:

- **Supreme deity:** lead the world in meaningful divine influence while maintaining worship.
- **Guardian:** preserve the prosperity and survival of a chosen culture across generations.
- **Universal faith:** establish lasting religious communities throughout many kingdoms.
- **Divine alliance:** build a stable dominant pantheon with cooperating gods.
- **Legendary deity:** reach the highest domain mastery and complete unique divine challenges.

Endings should be optional. After an achievement, the player may continue the campaign and watch their legacy evolve.

Different gods, cultures, starting locations, map seeds, AI personalities, domain combinations and emergent histories should make every playthrough different.

## 16. Information, interface and presentation

The world itself is the main screen. The player should be able to inspect a village or mortal and perform simple actions without navigating numerous nested menus.

Key screens and overlays:

- World: settlements, terrain, active miracles and prayers.
- Religion: followers, devotion, essence generation, temples and rival influence.
- God: progression, domains, powers, doctrines and servants.
- Kingdoms: rulers, political relations, religion and prosperity.
- Chronicle: major events, characters, religious conversions, births, deaths and conflicts.
- Map overlays: religion, political borders, population, prosperity and divine reach.

Miracles need strong audiovisual feedback: clouds and rain, crops visibly improving, worshippers gathering, blessings appearing and visible construction progress.

The main strategic information should be understandable at a glance. Before performing an action, show cost, affected area, likely results and important risks. Afterward, show what actually happened.

## 17. Recommended initial playable version

The first version should prove the core experience, not attempt to deliver the entire world simulation at once.

1. A small 3D world with 3–5 settlements and 60–150 autonomous villagers.
2. Villagers with basic needs, occupations, migration and changing religion.
3. Settlements able to construct buildings, produce resources and grow.
4. Divine essence and miracles with visible effects and conversion mechanics.
5. Shrines, temples, priests and indirect construction requests.
6. Two rival gods competing for the same population.
7. A basic divine progression system with a few distinct domains.
8. Settlement and individual inspection, religious overlays and a simple chronicle.

Then expand into autonomous kingdoms, more domains, doctrines, champions, pantheons, political influence, advanced eras and larger worlds.

### What makes the initial version successful?

It should already be fun to start with six believers, perform a miracle, convert a few villagers, encourage a shrine, watch it being built, establish a temple and defend your new religious community against a rival god.

That simple sequence should contain consequential decisions, visible progress and surprising outcomes before adding more advanced features.

## 18. Open design decisions

The following are proposed directions rather than final commitments:

- Whether the campaign begins with a custom god or a completely unformed spirit.
- Whether divine servants are controlled directly or guided like other followers.
- The number of domains a god can master.
- The final population scale and number of kingdoms.
- The exact speed of civilization progression and duration of a typical campaign.
- Whether a formal victory ends the campaign or simply unlocks an achievement.
- Whether gods can be permanently destroyed or only forgotten.
- The relative importance of political conflicts versus religious competition.
- Whether terrain can be dramatically reshaped or mainly altered through localized miracles.

**Core identity:** A living civilization simulation experienced from the perspective of a customizable god. The player owns no territory, but has the ability to shape its history through faith, miracles, institutions and the people who believe in them.
