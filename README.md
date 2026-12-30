# Musterfield

A lane card game where warriors from across history fight over five roads and the weather. Built with Next.js, React and TypeScript. It shares its engine design with Tidewrack, with its own warriors, art, wording and look.

New here? `PROJECT-NOTES.md` says where things stand and what to do next. `tools/` holds the balance checks, play-through robots and picture cutters.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
```

| Command | What it does |
| --- | --- |
| `npm test` | Rules engine tests, including full AI matches |
| `npm run typecheck` | TypeScript in strict mode |
| `npm run balance` | Commanders play each other in both modes, to check cards and turn order are fair |
| `npm run standalone` | Builds the whole game into one file, `dist/index.html` |

No accounts, keys or database needed. To deploy, push to GitHub and import the repo in Vercel.

## Two ways to win

- **Normal** (the default): the match ends when both commanders pass in a row, then each road is worth its total strength to whoever holds it.
- **Weather** (hard mode): rain turns the middle two rows to mud (three on a tall field). The battle lasts four days, each road you hold at the end of a day scores a point (two on the last), and the points add up.

## Where things live

- `src/game/types.ts` and `engine.ts`: the whole match is one `GameState`, and only `reduce()` changes it.
- `src/game/warriors.ts`: the 82 warriors, 22 of them legendary. Abilities are typed data. The main numbers are for Normal mode, and `weather` holds what changes in Weather mode.
- `src/game/changes.ts`: compares the board before and after a move, for the chips, map and summaries.
- `public/home/`: the logo, its lettering, and the title screen pictures, one for tall screens and one for wide.
- `public/field/grass.webp`: the painted grass on the field, 512 by 512. It joins up with itself on every side, and `.cell` in `globals.css` lays it across the whole field, so each space shows a different patch. Mythology tints the same picture for night.
- `public/warriors/`: warrior pictures as square, transparent WebP files. `src/components/portraits.ts` lists who has one.
- `src/game/cues.ts` decides which sounds a move makes, and `src/components/synth.ts` makes them. `src/components/music.ts` plays the background music live. There are no audio files.
- `src/game/battle.ts` works out what to animate after a move, and `src/components/Battle.tsx` draws it.
- `src/components/art.tsx`: drawings for anyone without a picture, built from shared parts such as `Body`, `Head`, `Hood` and `Sword`.
- `src/app/globals.css`: the look. The colours are variables at the top.

## Heroes

Before each match you pick a legendary warrior, and your rival gets a different one. `HeroPick.tsx` is the picker, and `newGame(seed, first, mode, heroes)` puts each hero in the opening hand. The other legendaries sit the match out. Anyone marked with `legend(...)` in `warriors.ts` turns up in the picker by themselves.

## Flags, the optional rule

Off by default. The switch is `MatchState.flags`, saved under `musterfield-flags`, and it only affects matches that haven't started. `GameState.flags` says whose flag is on each space, and only that side can deploy there. `raiseFlags` turns it on for a match, and a match without it plays by the old rules, where both sides can share a space.

- A warrior who has just been played plants flags on every empty space in reach, over a rival's (`plantFlags` in `engine.ts`).
- Flags outlive whoever planted them. Lose a warrior and the other side gets their space.
- Back rows never change hands.
- A side with no empty space of its own can storm any space its warriors reach. Without this, whoever got ahead on ground filled the board while the other side sat and passed: 53% of matches were won by 15 or more, against about 20% with it.
- On screen, any rival flag the card in hand can be played over gets `.storm` and the word Storm, whether that's from having no ground, Hannibal or Sun Wukong. Without it, red spaces taking a card looked like a bug.
- `GROUND` in `ai.ts` is how much the computer players value a space. Without flags they play exactly as they did before.

## The tall field, five rows

Off by default, with its switch on New match. It's `MatchState.tall`, saved under `musterfield-tall`, and `newGame(..., rows)` builds the board. It works in Normal, Weather and Mythology, with or without flags. Conquest and the lessons always have four rows.

- Nothing in a match says which kind of field it's on, because the board does: `rowsOf(board)`. That's why `step`, `reachCells`, `homeRow`, `isMuddy` and `targetCells` all take the board. Never count rows with `ROWS`, which is only the usual size.
- Weather still lasts four days, and rain muddies every row but the two back ones.
- Over 600 matches a mode between two Eddas, whoever went first won between 44% and 55%. Mythology runs longest, at about 49 turns against 37. Cards haven't been rebalanced for it.
- On screen, `.match.tall` sets `--deep: 5`. On short phones its tiles are a little wider than they are high.

## Homelands

Standard warriors stand in the time and place they come from. `src/game/eras.ts` says who goes where, and setting `ERA_SCENES` to `false` there brings back the plain patterned cards. The scenes are tinted with the colour of their kind, more strongly in Weather mode. Heroes from the same part of the world share a backdrop. `home` in `legend(home, ...)` picks it, and the scenes are landscape pictures (5:3) in `public/scenes`. The original purple ones are kept in `design/purple-scenes`. To add one: save `<name>.webp` there, add the name to `Homeland` in `types.ts`, and add a `.home-<name>` line in `globals.css`.

## Mythology mode

Normal's rules, plus gods. Each side picks one alongside their hero. Calling on a god is free, doesn't end your turn, and uses them up. Every four turns each (`FAVOUR_TURNS`), both sides are offered two more and keep one, or hold on to the god they have. You can only hold one.

- `src/game/gods.ts` is who they are: names, words, colours.
- `src/game/powers.ts` is what they do. `godTargets` lists what a god could be aimed at, and `invoke` does it. Keep the words in `gods.ts` true to it. Loki borrows whichever power was used last, so anything that asks what a god does should go through `powerOf`.
- `engine.ts` deals the favours and makes sure an offer is answered before anything else. Using a god resets the count of passes, so the match can't end before the other side has replied.
- `Favour.tsx` is everything on screen: your god beside your hand, the countdown, your rival's god, and the offers.

Over 4,000 matches between two Eddas, every starting god won between 43% and 58%, and whoever went first won about half.

## Attacks that keep going

Warriors with a `duel` strike at the start of each of their commander's turns, and a Priest heals at the same moment. That's a step of its own: when a turn begins with something due, `startTurn` sets `skirmish: true`, and the `SKIRMISH` action plays it out. The screen sends it by itself after a pause, so you can see what happened, and `settled(state)` does it straight away for the computer player and the tests. Any other action settles it first. Heavy warriors don't strike while bogged down.

Whoever has the `advance` ability, like the Redcoat, then moves up a space if it's empty. Everyone's blows land first, so he can step into the space of a rival who has just fallen.

## Defeat

Any warrior showing 0 leaves the field at the end of the move (`bury` in `engine.ts`), and the space opens up. If damage did it they're defeated, and if they still have strength of their own but are being held back they're routed. Heavy warriors bogged down in mud are the exception, and stay. Own strength can go below 0, so a friend's bonus only ever saves someone by as much as it's worth. Each loss is a `fell` event, which is what the screen, the sounds and Hades all read.

## Passing

Passing saves coin, and it's also how a match ends, so the two mustn't get mixed up. Normal and Mythology end when both sides have passed twice in a row (`LAST_PASS`), which means saving for a turn always gets you another one, even if your rival is ahead and would love to stop there. If nobody has a space or a god left, once each is enough.

The first three times a side passes in a match (`MUSTERS`), it also draws an extra card, in every mode. The pass that ends a match never does. `mustersLeft` says how many are left, for the button and the reducer alike, and `mustered` keeps the count.

## The tutorial

`src/game/lessons.ts` holds four lessons. Each is a real match on the real engine: a starting board, then a list of steps. A step is something the coach says plus what moves it on (`play`, `pass`, `inspect`, `invoke`, `favour`, or a `rival` move), or nothing for a Next button. Keep lines under 130 characters so they fit a small phone. `npm test` plays every lesson and checks what the coach claims, so a rule change can't quietly break one.

While a lesson is on the board your own match waits in `stash`, and comes back when you leave.

## The API

```
GET /api/warriors?kind=heavy&limit=5&offset=0
GET /api/warriors/viking
```

## Add a warrior

1. Add a line to `src/game/warriors.ts`.
   A small attack on top of a skill is `jab`, as in `{ ...w(...), jab: { amount: 1, at: [F] } }`. One that repeats every turn is `duel: { amount: 1 }`, or with `far: true` it reaches the first rival up the road. `turns: true` lets them hit the weaker rival beside them when nobody is ahead, `all: true` hits ahead, left and right together, and `diagonal: true` hits the weakest rival on any of the four diagonals. `rooted: true` is for siege engines: nothing can push, blow, swap or carry them off their space, though they can still be hurt, routed or captured.
2. Save a square, see-through picture as `public/warriors/<id>.webp` and add the id to `src/components/portraits.ts`. Until then they show as a silhouette.
   Give them a scene in `src/game/eras.ts`, a place in at least one army in `src/game/conquest.ts`, and if they shoot, add them to `SHOOTS` in `battle.ts` and to `ARCHERS` or `GUNS` in `cues.ts`.
3. Run `npm test` (update the count of 82) and `npm run balance`.

The first drawings of the 29 redrawn warriors are kept in `design/first-warriors/`, and those of the 17 redrawn heroes in `design/first-heroes/`. Copy any of them into `public/warriors/` to bring them back.

## Conquest

`src/game/conquest.ts` holds the whole campaign as plain data and pure functions: the 22 armies, the route, the five twists, the difficulty levels and what happens after each battle. A battle is an ordinary match that `newGame` starts from a `Muster` (who's in each army, plus any head start). `useMatch` keeps the campaign beside your own match, so neither gets in the way of the other, and saves it under `musterfield-conquest-v1`. To change how hard it is, edit `LEVELS`. The screens are in `src/components/Conquest.tsx`.
