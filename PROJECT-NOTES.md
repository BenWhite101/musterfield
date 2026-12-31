# Musterfield: project notes

Read this first in any new chat. `README.md` in the zip explains the code. This file covers where things stand and how we work.

## What it is

A lane card game where warriors from history fight over five roads. Next.js, React and strict TypeScript, with a pure rules engine. It's Ben's hobby project. He makes the art himself with an image tool, and mostly plays and tests on his Android phone, where the game gets about 360 by 646 pixels.

- **Live game (artifact):** https://claude.ai/artifact/KQVhrCqXwDKWhyk3BTPmu4 (private to Ben, one file, `index.html`)
- **Source:** `musterfield.zip`. The newest one is always the true copy.
- **GitHub:** https://github.com/BenWhite101/musterfield (public, so keep anything personal out of it). The history has the versions before flags, the easier Tam and the tall field.
- **Sister game:** Tidewrack, the original sea creature version. It's finished and separate, and it has its own artifact and zip.

## Where it stands (31 December 2026)

- 82 warriors: 60 standard and 22 legendary heroes. 20 gods.
- Modes: Normal (default), Weather (labelled as hard), Mythology (gods, with a favour every 4 turns) and Conquest (five battles, Easy and Normal).
- Flags: an extra rule with a switch on the home screen and on New match, off by default. Warriors plant flags to win and steal ground. It works in every mode. The rules are in `README.md`.
- Storm (part of Flags): if you've no empty space with your own flag left, you can storm any empty space your warriors reach, even under a rival's red flag, but never their back row. Hannibal, or anyone after calling Sun Wukong, can land on red at any time.
  - While a card is picked up, the red spaces it can take glow and carry a red "Storm" banner, in the same style as the flags and titles. Ben asked for it on 28 December 2026, because red spaces taking a card looked like a bug.
  - Keep the rule: without it, 53% of test matches were won by 15 or more, against about 20% with it.
  - The version before the banner is in `backups/2026-12-28-before-storm-label`.
- Tall field: a switch on New match for five rows instead of four, off by default. For Normal, Weather and Mythology, not Conquest. In Weather, rain muddies the middle three rows.
- Tutorials for the first three modes and for Flags, a Warriors gallery, music and sound, undo, replay, fireworks.
- Every character is in the detailed art style, and every card has a background. 237 tests pass.

- Clubman, Spear Thrower, Redcoat, Trebuchet and Cannon were added on 29 December 2026, from Ben's own picture. The version before is in `backups/2026-12-29-before-new-warriors`.
  - Trebuchet and Cannon are siege engines, which Ben wanted immovable, long range, strong, and with only 1 or 2 life. Nothing can move them once placed: not a push, a god or Saladin's ransom. They can still be hurt, routed, or captured by Cleopatra.
  - Each is in one Conquest army: Clubman with Boudica, Spear Thrower with Hannibal, Redcoat with Blackbeard, Cannon with Yi Sun-sin, Trebuchet with Lionheart.
- Scout, Torchbearer, Falconer and Fencer were added on 29 December 2026, because there were only five 1 coin cards and few cheap ones that reach diagonally. The version before is in `backups/2026-12-29-before-cheap-diagonals`.
  - They're in the Conquest armies of Genghis, Boudica, Marshal and Musashi.
  - Ben left the Poacher out for now: 1 coin, 2 strength, reaches both diagonals, 1 damage to a rival on either one.
  - Ben noticed their art looks a bit different. They have smaller heads, longer and more realistic faces, finer detail and duller colours than the rest.
- Redcoat: changed at Ben's ask on 29 December 2026. He reaches two spaces ahead and none at the sides, and moves up a space at the start of each of his commander's turns until someone's in the way. He kept his 2 damage when played, and lost the bonus for friends beside him. With Flags he takes the space he's standing on, but only plants the rest when he's played. The version before is in `backups/2026-12-29-before-marching-redcoat`.
- Opening hands: six cards each (`HAND` in `engine.ts`), plus the one drawn as each turn begins. Whoever goes first in Weather gets one more. Ben asked for it to go up from five on 29 December 2026. Going first still wins about half in every mode, and Conquest is as hard as before. The version before is in `backups/2026-12-29-before-bigger-hand`.
- Coin costs: changed on 29 December 2026, because nearly everyone cost 2 or 3. The version before is in `backups/2026-12-29-before-coin-changes`.
  - Up to 4 coin: Gladiator (same strength), Centurion (strength 5 to 7), Lancer and Knight (3 to 5). Down to 2 coin: Horse Archer and Shinobi. In Weather, Centurion now has 6 and Lancer 3.
  - The 60 standard warriors are now 7 at 1 coin, 24 at 2, 20 at 3 and 9 at 4.
  - In the basics tutorial, the Spear Thrower took the Musketeer's part, so the Centurion can still be afforded.
- Passing musters someone: Ben's idea, added on 30 December 2026. The first three times you pass in a match, you draw an extra card, in every mode. The version before is in `backups/2026-12-30-before-pass-to-muster`.
  - The Pass button counts down how many are left, and the pass that ends a match doesn't draw.
  - It's a small boost: a side with it beat one without about 53% of the time. Matches are no longer than before, going first still wins about half, and passing on purpose to collect cards loses more often.
  - 1 extra coin instead was tried and dropped: more passing, and going first won 54%.

- Camp art in Conquest: added on 30 December 2026, from Ben's own picture of camp props. The version before is in `backups/2026-12-30-before-camp-art`.
  - On the map, a tent and your hero mark where you are, a watchtower stands by each battle to come, and an open chest waits at the end. Once a battle is won, the hills and trees come back in its place.
  - The campfire sits under the New recruit cards. It's left out on very short screens.
  - Not used yet, from the same picture: supply cart, spiked barricade, barrel with shield and spears, map with compass, crates, signpost. Ideas for them: the map, signpost and barrel as menu pictures, and the barricade as a card that can't be moved and blocks a road.

- Long messages: since 31 December 2026, the panel under the field shrinks its words when there's a lot to say, and scrolls if that isn't enough, so the bottom button stays on screen at 360 by 646 (`useFit.ts`). Warriors who leave together share a sentence. Before, a big god move or 11 of the longer card descriptions pushed the button partly off. The version before is in `backups/2026-12-31-before-long-messages`.

## How to carry on

1. Unzip `musterfield.zip`, then `npm install`.
2. Make the change. Add or update tests for any rule.
3. `npm run typecheck`, `npm test`, `npm run standalone`, `npx next build`.
4. Look at it at 360 by 646. Nothing should overflow.
5. Update the live artifact with `dist/index.html`, using the same link so it isn't a second copy.
6. Send Ben a fresh `musterfield.zip`, without `node_modules`, `.next` or `dist`.
7. Commit the same change to GitHub, so it matches the zip.

For anything big, keep a copy of the version before it so Ben can go back.

`tools/` has the extras:

| Tool | What it's for |
| --- | --- |
| `card-balance.ts MODE GAMES SEED cards` | How often a side wins with a card in hand. 50% is fair, and most sit between 46 and 55 |
| `hero-balance.ts MODE GAMES SEED [heroes]` | The same for heroes |
| `conquest-difficulty.ts easy\|normal tam\|edda\|osric RUNS SEED [x]` | How often each standard of player finishes a conquest |
| `play-lessons.py`, `play-mythology.py`, `play-conquest.py` | Play the game through the real screen and report errors |
| `shots-conquest.py` | Screenshots of every Conquest screen |
| `cut-sheet.py` | Cuts a sheet of characters into see-through card pictures |
| `crop-scene.py` | Crops a picture into a card background |

Use at least 2,000 games a card before trusting a balance number. Small samples have been misleading (Guan Yu looked like 38% and was really 46%).

## What Ben likes

- Short, friendly, plain replies that fit a phone.
- An honest opinion on ideas and art, including what isn't working.
- The chaos of Mythology, and warriors being properly defeated or routed.
- Characters sitting level with the bottom of their card, so trim weapons that hang below the body.
- Original work. The real people from history are fine, but not characters from other games.

## Art

- **Style:** big heads, dark outlines, soft shading, real texture on metal, leather, cloth and fur. The newest 45 characters have white eyes with dark pupils. About 30 standard cards and most gods still have solid black eyes.
- **Characters:** a sheet on plain white with clear gaps, no text. Saved as 360 by 360 see-through WebP in `public/warriors/`.
- **Grass:** `public/field/grass.webp`, a quarter of Ben's grass picture from 29 December 2026, which repeats without a join. It's brightened from the original (brightness 1.25, colour 1.12), because Ben found it a bit dark. One tile covers two and a half spaces. Red flag ground got a stronger tint with it, because it looked like mud. The version before is in `backups/2026-12-29-before-new-grass`.
- **Camp props:** `public/camp/`, cut with `cut-sheet.py` and trimmed to their edges. They're used as backgrounds in `globals.css`.
- **Backgrounds:** landscape, 5:3, saved at 640 by 384 in `public/scenes/`.
- Ben has the full-size originals. The zip only holds card-size versions, plus the earlier drawings in `design/`.

## Balance now (Normal)

- Weakest: Caesar, about 43%. Ben chose to leave him for now. Gladiator was the strongest at about 60%, until he went up to 4 coin.
- After the coin changes, Normal: all six changed cards sit between 48% and 54%. In Weather, 4 coin cards are rarely played (Centurion 46%, Lancer, Knight and Gladiator 45%), and Horse Archer is about 57%. Flags and the tall field play as before.
- After the coin changes, Conquest is a bit harder: a player as good as Edda finishes Easy about 53% of the time, down from about 62% (over 1,100 runs each), and Normal about 6%, down from 8% (500 runs, so may be chance).
- The five newest, over 1,600 matches each: Trebuchet 55%, Cannon 52%, Spear Thrower 50%, Clubman 48%, Redcoat 47% (marching too, over 2,400). In Weather the marching Redcoat is about 41%. On 4 strength he'd be 50% and 43%. In Weather the Spear Thrower is about 64%, level with the Viking. Conquest is about as hard as before.
- Scout 48%, Torchbearer 52%, Falconer 51%, Fencer 54%, over 1,200 matches each. In Weather, Scout 58% and Falconer 57%.
- At 4 coin the computer players hardly ever chose the siege engines, so they cost 3.
- Suggested fixes if he changes his mind: give Caesar's Legionaries 2 strength (49%).
- Tam was made easier on 28 December 2026: `wobble` in `src/game/ai.ts` went from 1.6 to 2.8. A player as good as the old Tam now beats him about 58% of the time in Normal and Mythology and 66% in Weather, up from about half. Edda, Osric and Conquest are unchanged. The version before is in `backups/2026-12-28-before-easier-tam`.
- Tam was made easier again on 30 December 2026, because Tam still seemed to find the best move every time. Tam now only spots 3 moves a turn, picked at random (`notices` in `src/game/ai.ts`), and 3 targets for a god. Tam plays the best move about 1 turn in 12, down from 1 in 5. A player as good as Tam was before this beats Tam about 70% of the time in Normal, 79% in Mythology and 91% in Weather, up from about half. Edda, Osric and Conquest are unchanged. For a gentler change, raise `notices`. The version before is in `backups/2026-12-30-before-forgetful-tam`.
- Conquest: a computer player as good as Osric finishes Normal about 1 time in 5. One as good as Edda finishes Easy about 5 times in 10. It's all in `LEVELS` in `src/game/conquest.ts`.
- Tall field on: going first wins about half in every mode. Mythology matches get long (about 49 turns, against 37). Cards haven't been rebalanced for it.
- Flags on: going first wins about half in Normal, about 20% of matches are won by 15 or more, and Conquest is as hard as before. Cards haven't been rebalanced for it.

## Card changes for later (not agreed, not built)

Ben pencilled these in on 28 December 2026. The game hasn't changed. Percentages are how often a computer player wins a Normal match with the card in hand, where 50% is fair. "Now" is about 1,600 matches a card, and each change about 2,000. Each was tried on its own, so test them together before adding them.

**Number fixes**

| Card | Change | Now | After |
| --- | --- | --- | --- |
| Herald | Strength 2 to 3 | 44% | 50% |
| Privateer | Strength 3 to 4 | 46% | 50% |
| Hussar | Strength 5 to 6 | 46% | 51% |

**Wide warriors**, who take two spaces side by side. Their full strength counts on both roads, and they're hurt and defeated as one warrior.

| Card | Change | Normal | Flags | Tall field |
| --- | --- | --- | --- | --- |
| War Elephant | 5 on each road, instead of 6 on one | 54% | 48% | 51% |
| Cannoneer | 3 on each road, instead of 3 on one | 47% | 47% | 49% |

- Wide is for feel more than fairness: none of the strongest cards are big ones.
- Only the rules were tried, in a test copy. It still needs the screen work, and testing with gods, Weather and Conquest.
- Also tried: Hussar wide at 5 on each road (54%, 52%, 55%). Field Surgeon on 3 strength only went from 44% to 46%. Steppe Archer on 3 strength and Sapper doing 3 damage didn't help.
- The test rules, scripts and raw numbers are in `balance-2026-12-28/` in the project files.

## Ideas, not started

- From the gameplay review: hero armies in Normal (they need balancing first), skipping turns when you can't do anything, and offering gods a bit less often.
- Conquest: a Hard difficulty, or one second chance on Normal.
- White eyes for the gods, then the remaining standard cards.
- War Elephant with a body, and the Drummer in a military hat.
- An earth-walled Dahomey palace background for the Agojie.
- A win record, two players on one phone, rivals with more personality, a "who's been defeated" list during a match, a deck builder, a turn limit for Mythology, Mansa Musa as a hero, vibration on Android.
