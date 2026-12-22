# Of Gods and Men: design

A god game on one tiny planet, in classical antiquity. You arrive as an unknown power, in a world that has never prayed. People live in
whitewashed towns with temples, forges and ox carts, and rumour of your miracles travels by road and beacon fire. The full brief is in
[00-original-brief.md](00-original-brief.md); this page says how it became a game.

## The idea in one breath

**Reach down with your hand, do something impossible, and watch the news of it travel.**

## Pillars

| Pillar | What it means in play |
|---|---|
| The hand is the game | You grab the planet to move it. You pick up people, carts, trees, rocks and falling stars, and throw them. No menu is needed to help or to harm. |
| Miracles need an audience | Only people who see a miracle are moved by it. Then rumour carries it through town, and a beacon tower carries it to the other towns. |
| Need beats spectacle | Rain on a drought wins hearts. Rain on wet fields wins shrugs. Repeating yourself wears off. |
| Mortals decide | You ask a town to build a temple. They weigh it up, and tell you why they said no. |
| Kind or cruel both work | Love and fear are separate. Fear is quick, fades fast and makes people miserable. |
| One planet, seen whole | Zoom from orbit to one person's street with no loading and no map screen. |

## How the ancient world works

| Thing | What it does |
|---|---|
| Rumour | Witnesses tell others; the story reaches people who were not there |
| Beacon tower | Its fire carries news to every other town |
| Spring and aqueduct | Gives the town water. Without it the forge slows, the healer struggles and people are unhappy |
| Ox carts and caravans | Carry grain, settlers and missionaries along the roads. You can lift a stranded one out of a ditch |
| Archon | One persuaded archon makes a town far easier to ask |

## Arrival: a slow start

Nobody believes in anything. You choose your first tome, and its first page is your **one small gift**:
light rain, a small catch, courage, a light touch and so on. Most people shrug at it. Somebody, somewhere, needs exactly that.

- **Small troubles** belong to one person: a dry field, an empty pot, a fever, a heavy heart, someone stranded, a fallen roof.
  They pray to nobody, so you find them only by coming close. The right gift wins that person for life, and their family listens.
- **Whole towns cry out** (drought, fire, falling star) only once a few people are known to be heard, and mostly about things you can answer.
- **Stones** are piled up by the first four believers in a town, without being asked.
- **Ilune arrives** once about 16 people follow you, **Korvan** later. They preach at home and in the town that listens least to you.

## The twenty tomes

Ten basic tomes, each with one advanced partner: Might/Titans, Sky/Tempest, Harvest/Eden, Stone/Earthquake, Sea/Deluge,
Healing/Rebirth, Mind/Prophecy, War/Conquest, Faith/Temples, Crown/Empire.

- **Start:** one basic tome, with only its first and weakest page. That page always fits somebody's trouble in the first towns.
- **More tomes:** a god may hold a second at 6 followers, then at 22, 42, 62, 82 and 100. Seven is the most. The best following ever counts, so losing people never closes a tome.
- **Advanced tomes** open once four pages of the partner are known, and use a place like any other: deep or wide.
- **For ever:** a tome once chosen cannot be swapped.
- **Pages:** 7 or 8 in a basic tome, 5 in an advanced one, laid out as a small tree and paid for with **Insight**. A page is a miracle,
  a request (something asked of a town or ruler), or a lasting blessing that works on the people who follow you.
  A blessing in a town is as strong as the share of its people who follow the god who knows it (`boon` in `tome.ts`).
- **Rivals** follow the same rules, and the Tome shows which they hold.
- **Insight** comes from helping someone (1) or helping in a new way (2), answering prayers (4), finding towns (1) and ruins (2), finished shrines (5 and up)
  and being worshipped. The Tome screen lists these. What an apostle does alone earns none.
- **Essence** starts at 10 and grows by half a point a month until people worship you.

The full list of pages is `src/sim/tome.ts`; that file is the only place to edit names, costs and layout.

## Words and apostles

- **Talk to them** works on anyone, with any tome, for no essence. Your voice needs 15 seconds between words, and each person needs time too.
- Out of trouble, most people shrug, about a quarter run, and about a fifth listen. In trouble they listen far more often.
- Words settle only a heavy heart, a doubt and a hard choice. Showing people the way is what Whisper, in the tome of Mind, is for.
- **Apostles** come from your own followers, from the very first one: one, then another for every 15 followers, up to twelve.
  They obey: preach or help people, in any town you have found. They walk there. Rivals hardly tempt them.
- An apostle is not a prophet. Prophets need the Prophecy tome and convert much faster.

## Prayers with many answers

- Sixteen kinds of small trouble (`src/sim/ways.ts`). Each has seven to ten answers from different tomes; tests hold every kind to at least six of the ten basic tomes.
- At least six people you can help are always out there. Golden sparks mark them from far away, gold labels from near.
- Towns' troubles take many answers too. Small powers add up: "35% settled".
- A new way to help earns 2 insight, a known one 1.
- Words alone settle only grief, doubt and a hard choice. Anyone else who listens prays to you by name, and minds if you never come.

## Your nature

- Two axes, good to evil and feared to friendly, moved only by deeds (`src/sim/soul.ts`). Letting someone go over deep water drowns them, and counts.
- Corners: Shepherd, Judge, Trickster, Tyrant. Each changes how people and rulers respond, and opens two rites, at 20 and at 50 both ways.

## Your faith

- One page (Y): towns and their people, why each follower believes, the faiths side by side, and followers over the years.
- Every convert remembers the reason (`Mortal.via`). Followers from older saves count as "Before anyone kept count".

## The middle game

- Founding a town (Crown tome) and a kingdom (Empire tome) both need 40 followers at your peak. Natural crowns and wars wait for a following of 25, or about seven years.
- The planet holds eight towns. A new one starts with about ten settlers.

## Realms

- After about three years a town's leader may be **crowned**, and a palace goes up. The style follows their character: league, republic, tyranny or kingdom.
- **Laws** follow the ruler's own belief: an official god (easier faith, cheaper holy places), or a ban (harder faith, no building).
- Towns warm or cool to each other by shared faith, laws, hunger and their rulers' tempers. Friends join by treaty; the enemies of three-town realms multiply. Miserable towns, or towns ruled against their faith, break away.
- **War** is fought on the ground by real townspeople, who walk the road and may die. You can carry soldiers off, scatter them, ward the town, hush the field, ask a believing ruler for peace, or ignore it.
- **Conquest does not convert.** The town keeps its gods, and may in time change its conqueror's.
- You never command a ruler. You ask, and only one who believes in you (or fears you) listens.

## Goals and ways

The game leads by the hand first and opens up later. Twelve first goals, one shown at a time: find a town, convert a person,
name a prophet, learn a page, six followers, a second tome, build a shrine, open it, answer a town, convert a town, spread,
go deep. Each one met stops the world and opens a window that says what happened and what comes next.

After that the player picks a way, and can change it: **the great temple** (wings and pilgrims), **the holy war** (soldiers and
battles), **the walled garden** (one closed, learned town that holds out) or **the living word** (prophets). A way gives five goals
and a small advantage. It closes nothing.

## Holy places

A shrine is stone until a holy object is carried in. The rock of faith is always offered; the others come from tomes held.
It costs essence and stays for good. Temples and grand temples grow wing by wing (gate, garden, pool, bell tower, scrolls, guard
house, dome, spire), each paid in essence and in the town's wood and stone. Open holy places draw pilgrims.

Prophets can be given one gift from each advanced tome held, and be named holy after winning people over.

## Towns, laws and renown

- **Renown** opens tomes. It adds up followers, devotion, your best town, holy works and deeds, and never falls. A tall god and a wide god both get there.
- **Characters:** a loyal town takes one of six (sanctuary, academy, fortress, merchant town, garden, capital). Each gives something and costs something.
- **Laws:** eight, some loved and some feared. Fear pays at once and builds resentment; enough of it and the town rises up.
- **Temples** come in three shapes with up to six wings. Some wings share a place, so no temple has them all.
- **Questions:** now and then a town asks for a judgement. Every answer pleases someone.
- **Legacies:** six ways for the story to end, and you can play on after each.
- **Hunger is slow:** farms get more hands, births wait, families move to where there is bread. Nobody dies of hunger while there is somewhere to go.

## Pace

Miracles answer a trouble only where a person would believe it: rain puts out a fire, a stone does not. Insight comes from new
ways of helping, from every fifth person helped, from goals and from town prayers. Page prices rise with every page known.

## The loop

1. **A prayer arrives**: drought, fire, sickness, a dry spring, a lost child, a stranded grain cart, a falling star.
2. **You answer** with a miracle, with your bare hand, or not at all. A rival may answer first.
3. **People change.** Their clothes take the colour of the god they follow, so conversion is visible in the street.
4. **Followers make essence**, which pays for miracles, and divinity, which unlocks more.
5. **You ask for a shrine**, then a temple. Sacred ground widens your reach and holds faith steady.
6. **Rivals push back** under the same rules, costs and limits as you.

## Belief

Each person holds a separate faith (0 to 100) and fear (0 to 100) for each god. They follow the god with the
highest `faith + 0.6 × fear`, if it is at least 20. Personality changes how easily they move: skeptics
resist, the devout hold on, the timid are quick to fear.

Essence per follower rises faster than faith does, so a few devoted people match a crowd of lukewarm ones.

## Miracles

| Miracle | Domain | Main use |
|---|---|---|
| Light rain, Sprout, Soothe, Whisper | One each | Tiny and cheap: one field, one tree, one person |
| Rain | Storm | Ends drought, puts out fire |
| Heal | Life | Cures the sick and hurt |
| Bolt | Storm | Punishes, or splits rock to free a dry spring |
| Raise stone | Nature | Building material out of bare ground |
| Bloom / Eden | Nature | Food and forest at once / a town of doubled harvests |
| Ward / Second Dawn | Life | Shields a town / raises the recent dead |
| Twister / Tempest | Storm | A funnel you steer / a field of lightning |
| Hush | Mind | Ends a battle with no winner |
| Dream / Omen | Mind | Moves a few minds deeply / writes your sign on the sky for everyone alive |

## The Guardian

With the Guardian page a giant animal wakes to serve you. It is not controlled: it watches what you do and copies it. Stroke it
after a good deed, or slap it after a bad one, and it learns which to repeat.

## Goals (optional, play goes on after each)

- **God of kings**: every realm keeps you as its official god.
- **Universal faith**: sacred ground in every town.
- **Supreme**: two thirds of all people follow you.
- **Guardian of the living**: 200 people alive, none of them hungry, with you as the leading god.

## Saves

Three worlds, autosaved every 30 seconds, each with a spare copy. They are compressed and kept in the browser's database (IndexedDB), because the
small `localStorage` allowance is shared by every game on the same site. Older worlds keep every power they had: `Sim.shelve` gives them each tome those pages belong to, however many that is.

## Devices

Laptop first (checked at 1440 × 900), with mouse or trackpad and keyboard shortcuts. Premium casual: easy to pick
up, deep underneath. Touch works too.

## Art

Every model is made in Blender by script (`art/`): soft-edged toy forms, painted by hand-picked colours, with contact
shadow baked in. The hand and the Guardian are fused sculpts with bones. Followers wear the colour of their god.

## Decisions made on the brief's open questions

| Question | Choice |
|---|---|
| Start as custom god or unformed spirit? | Both: a name and a colour, but no faith and one small gift |
| Servant controlled or guided? | Guided, by praise and scolding |
| How many domains? | All are open; your own is a third cheaper |
| Can gods die? | No. They are forgotten and can come back |
| Does victory end the game? | No |
| Reshape terrain? | Not yet |
