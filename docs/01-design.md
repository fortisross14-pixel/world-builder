# Of Gods and Men: design

A god game on one tiny planet, in classical antiquity. You are the least of three gods. People live in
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

## Teachings: the deep layer

At levels 2, 3 and 5 you choose one of three Teachings. Each changes a rule for good and costs something, so
two games with the same domain play differently.

| Teaching | Gives | Costs |
|---|---|---|
| Spread the word | Rumour is 60% stronger | Faith fades a third faster |
| Keep the faith | Faith fades half as fast | New hearts are 15% harder to win |
| Tremble | Fear lasts twice as long and feeds you more | Kindness moves people 15% less |
| Be fruitful | Families grow much faster | They eat a tenth more |
| Build for the ages | Holy places cost 40% less | You hold 30 less essence |
| Every altar is mine | Rivals' followers who half believe in you pay essence too | Faith at your altars settles lower |
| Mercy first | Answered prayers move people half again as much | Bolts and storms cost 60% more |
| Work is prayer | Your followers farm, forge and build faster | Worship itself yields less |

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
| Rain | All | Ends drought, puts out fire |
| Heal | All | Cures the sick and hurt |
| Bolt | All | Punishes, or splits rock to free a dry spring |
| Bloom / Eden | Nature | Food and forest at once / a town of doubled harvests |
| Ward / Second Dawn | Life | Shields a town / raises the recent dead |
| Twister / Tempest | Storm | A funnel you steer / a field of lightning |
| Dream / Omen | Mind | Moves a few minds deeply / writes your sign on the sky for everyone alive |

You pick one domain at the start and a second at level 4.

## The Guardian

At level 3 a giant animal wakes to serve you. It is not controlled: it watches what you do and copies it. Stroke it
after a good deed, or slap it after a bad one, and it learns which to repeat.

## Goals (optional, play goes on after each)

- **Universal faith**: sacred ground in every town.
- **Supreme**: two thirds of all people follow you.
- **Guardian of the living**: 200 people alive, none of them hungry, with you as the leading god.

## Devices

Laptop first (checked at 1440 × 900), with mouse or trackpad and keyboard shortcuts. Premium casual: easy to pick
up, deep underneath. Touch works too.

## Art

Every model is made in Blender by script (`art/`): soft-edged toy forms, painted by hand-picked colours, with contact
shadow baked in. The hand and the Guardian are fused sculpts with bones. Followers wear the colour of their god.

## Decisions made on the brief's open questions

| Question | Choice |
|---|---|
| Start as custom god or unformed spirit? | Custom, in one short screen |
| Servant controlled or guided? | Guided, by praise and scolding |
| How many domains? | Two |
| Can gods die? | No. They are forgotten and can come back |
| Does victory end the game? | No |
| Reshape terrain? | Not yet |
