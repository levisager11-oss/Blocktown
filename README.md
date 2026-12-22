# Blocktown

A city builder in 3D that runs in the browser, made for [Toki](https://playtoki.app). In English and German, for phones and computers.

Draw roads (straight or curved, one-way, with roundabouts, bridges over water and tunnels under hills), paint zones and watch buildings grow, keep the power and water running, the traffic moving and the citizens happy.

![Blocktown](public/cover.jpg)

## What is in the game

- **A guided first town:** new players tap *Start building* and get a town with sensible defaults (normal mode, a medium map) and a card with eight small steps: a street, houses, power, a side street, shops and industry, growing to a hamlet, water, a park. Each step pays a reward, marks on the map show where to tap, the right tool is picked, and buildings go up much faster until the first milestone. The guide can be skipped, and switched on or off for any new city.
- **Roads:** streets, avenues and highways at any angle, with curves. One-way streets and avenues (arrows show the way), roundabouts, tram avenues, and tunnels that run under hills at an even grade. Roads over water become bridges. A highway crosses every map; a town only grows on roads that lead to it. On a phone a drawn road gets handles to move its ends or bend it, and a check mark to build it.
- **Zones:** houses, apartments, shops, shopping centres, industry, offices, and farms, forestry, mining and oil on the right land. Buildings grow by themselves when the city wants them and get better (three levels) where the land is worth more.
- **Power, water and sewage** run along the roads by themselves. Wind, coal, sun and nuclear power; pumps, water towers, septic tanks, outlets and treatment plants.
- **Services:** clinics and hospitals, schools up to a university, police, fire brigade, rubbish, parks. Each reaches the plots around it.
- **Traffic:** every car, lorry and bus drives from a real building to a real building, takes the quickest way, keeps to its lane (a queue per lane), waits at traffic lights and gives way at roundabouts. Cars that wait too long take a detour or squeeze in, so a jam clears instead of locking up. Jams make people unhappy and businesses poorer.
- **Bus, tram and metro lines** the player draws stop by stop. Trams run on tram avenues and need a tram depot.
- **Education and jobs:** schools decide how well schooled people are; offices need educated workers, factories don't.
- **Goods:** farms, forests, mines and oil fields feed the factories, the factories feed the shops; the rest comes and goes by lorry over the highway.
- **Day and night, weather and four seasons:** rain, fog, storms, snow; they change how much wind and sun power there is, how much heating is needed and how fast traffic is.
- **Disasters:** fires (fire engines drive out), floods of low land, storm damage. Never in chill mode, and they can be switched off.
- **Money:** taxes per kind of zone, a budget per service, loans.
- **Three modes:** *Chill* (endless money, everything unlocked, nothing bad happens, no high scores), *Normal* (things unlock at milestones) and *Hard* (little money, more disasters, bankruptcy).
- **Maps** are made from a code (a number or a word): the same code gives the same land, so friends can build on the same map.
- **Landmarks:** twelve one-of-a-kind buildings that unlock with the milestones, from a city hall and a monument to a big wheel park, an arena, a TV tower, a harbour, a stadium, a cathedral, a sky tower, an opera house, an airport and a space centre. They bring tourists (an income of their own, and cars on the highway) and raise the land value around them. The arena and the stadium hold matches and the opera evening shows: crowds fill the roads for a few hours, tickets pay, and the whole city is happier for a day. Some add more: the city hall raises taxes a little, the cathedral and the opera cheer the city up, the space centre teaches like a university. The harbour and the airport need an avenue in front of them, and the airport a lot of flat land. The big wheel turns, ships sail in and out of the harbour, planes take off and land, and the rocket launches now and then.
- **City goals:** 17 goals from easy to hard (the target in the top bar), three shown at a time, each with a reward.
- **Share cities on Toki:** publish the open city (with a picture), browse New, Friends and Mine, visit a city as a copy in chill mode (keep the copy if you like), report others' cities and take down your own.
- **Interface:** made like a mobile game, phones first: a round build button opens a wheel of categories, each with a drawer of cards (with a picture of every building), a toolbar for the picked tool, big numbers at the top, sheets for the city, goals, money and transit. A battery saver (on by default on phones) keeps it at 30 pictures a second with the simplest graphics; while it is on, the graphics choice in the options is dimmed. In Toki's small game box on a phone (about 390 x 291) everything is a size smaller and the guide card is a single strip, so a band of map stays free between the top bar and the tools (the rules are in `style.css`, under `max-height: 420px`).
- **Advisor:** a small box that says what to do next and what is going wrong.
- **Toki:** saves (Toki keeps what the game stores in the browser), a city score as the main high-score list plus six more lists, 30 achievements, stats moments and shared cities ("creations"). All of it is set up in [`toki.json`](toki.json).

## Putting it on Toki

1. On Toki, open **Add game** and choose **From GitHub** with this repository.
2. Toki sees that the game has to be built first and offers to add a workflow (`.github/workflows/toki.yml`) with a pull request. Accept it.
3. From then on every push to the branch puts the new version live. Title, descriptions, cover, screenshots, high-score lists and achievements come from `toki.json`. Raise `version` there (and write `notes` for players) when there is something new.

## Working on it

```sh
npm install
npm run dev        # the game at http://localhost:5173
npm test           # the tests
npm run typecheck
npm run build      # the finished game in dist/
```

`dev.html` (only while developing: `http://localhost:5173/dev.html?bot=120&mode=chill&q=high`) shows a city without the interface, built by the automatic mayor from the tests. Handy for looking at the graphics. Add `&landmarks=1` for a row of every landmark next to the town, `?gallery=1` for every landmark up close, and `?roads=1` for the kinds of road. `?show=1` is the show town, laid out by hand in `src/showtown.ts`: it stands behind the start menu until the player has a city of their own. The game loads it packed from `public/showtown.txt`; after changing it, run `pack()` in the console of that page and save the text it returns there. `&hour=20`, `&season=3`, `&sky=clear`, `&white=1` (snow on the ground) and `&freeze=1` pick the moment.

In the browser, `window.blocktown` is the running game (its `city`, `view`, `ui`, `tools`), handy for driving it from Playwright.

## How the code is laid out

- `src/sim/` is the simulation. It knows nothing about the screen, so it can be tested on its own.
  - `defs.ts`: every road, zone and building with its numbers. **Change the balance of the game here.**
  - `terrain.ts`: the land from a seed. `roads.ts`: the road network and the rules for new roads. `lots.ts`: the plots along roads.
  - `city.ts`: one city and everything the player can do to it. `economy.ts`: power and water, people and jobs, happiness, growth, money, once a game hour.
  - `traffic.ts`: vehicles, their lanes, traffic lights and roundabouts, and how they find their way. `transit.ts`: bus, tram and metro lines. `maps.ts`: how far services reach, pollution, noise, land value.
  - `weather.ts`, `disasters.ts`, `progress.ts` (milestones, score, achievements), `save.ts` (a city packed small: Toki keeps at most 1 MB per game; old saves load as they are, new fields are optional).
  - `guide.ts`: the steps of the guided first town, their rewards, and where it suggests the first streets and the first wind turbine. `city.guide` is the step (-1: no guide).
  - `landmarks.ts`: tourists, matches at the arena and the stadium (`city.happening`), and the list of landmarks that stand. `goals.ts`: the city goals.
  - `share.ts`: a city packed (deflate, base64) for Toki's creations, and opened again as a copy in chill mode (`count.copy`: it never earns scores or achievements).
- `src/render/` draws the city with Three.js, as a model railway on a table: `view.ts` (camera, sun, sky, what each graphics level draws), `auto.ts` (picks the level from how fast the device draws), `board.ts` (the table, the frame and the little train round it), `land.ts`, `roadsMesh.ts`, `lotsMesh.ts`, `models/` and `blueprints.ts` (what every building looks like, put together from the shapes in `shapes.ts`), `paint.ts` (the one material of all models: windows, bricks, roof tiles, leaves), `pools.ts` (draws many copies of a shape at once), `post.ts` (glow, soft shadows, blurred edges), `fx.ts` (vehicles, people, rain, snow, flames), `drive.ts` (cars wait behind the line and steer round corners in the picture, without changing how traffic flows), `overlay.ts` (info views and tool previews), `anim.ts` (the moving parts of landmarks), `thumbs.ts` (the pictures on the building cards). Buildings and trees are drawn in chunks, so a phone only draws what it sees.
- `src/input/`: `controls.ts` (mouse, keys, touch) and `tools.ts` (the building tools).
- `src/ui/`: the interface as plain page elements. `guide.ts` is the card of the guided first town (it also moves the camera so the marks are clear of the interface: `View.fit`). Texts are in `texts.en.ts` and `texts.de.ts`, always both (a test checks). German is standard German and uses “ss” instead of “ß”.
- `src/audio/sound.ts`: all sounds are made in the browser, there are no sound files.
- `src/toki.ts`: sends scores, achievements and stats moments to Toki, and publishes, lists and opens shared cities. Outside Toki it does nothing (sharing is hidden).
- `tests/`: `bot.ts` is an automatic mayor that grows a city; `bot.test.ts` uses it to check the balance holds.

## Stats moments on Toki

The game tells Toki when a player gets somewhere (`toki.event`), so the game's stats page shows where players stop. Toki counts each once per player and day.

| Name | When |
| --- | --- |
| `city-founded` | A new city was started. |
| `guide-road` | Guided town, step 1 done: the first street. |
| `guide-homes` | Step 2: houses painted. |
| `guide-power` | Step 3: the first power plant. |
| `guide-street` | Step 4: a second street. |
| `guide-jobs` | Step 5: shops and industry painted. |
| `guide-hamlet` | Step 6: 120 citizens. |
| `guide-water` | Step 7: water and sewage. |
| `guide-done` | Step 8, the guide is finished (a park). |
| `guide-skipped` | The player skipped the guide. |
| `level-1`, `level-2`, `level-3`, `level-5`, `level-7`, `level-10` | Milestones reached: hamlet, village, big village, town, city, capital. |
| `landmark-built` | A landmark was placed. |
| `city-shared` | A city was published on Toki. |
| `city-visited` | A shared city was opened. |
| `bankrupt` | A city in hard mode went bankrupt. |

## Ideas for later

- Districts with their own rules, building together with friends through Toki's invites, tunnels and one-way roads, trams.
