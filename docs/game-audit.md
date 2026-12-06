# GroupLore game audit

Snapshot taken 2026-12-06 from `main` at `922df38`. Numbers come straight from the game modules and the JSON prompt banks, not from marketing copy; rerun the method in [How this was measured](#how-this-was-measured) after content changes.

## Headline numbers

- **68 player-facing games** (69 modules; `engine-stub` is internal and hidden).
- **53 games have a prompt bank mapped; 15 do not.** Fourteen are procedural (cards, dice, boards, reflex) and one, **Liars Bar, has a bank its module never loads**, so only 52 actually read authored prompts.
- **Player floors are honest as of 2026-12-06.** Each game's `minPlayers` now matches the count it actually enforces; the three games that are unfair at two players declare 2 but carry a 3+ warning (see [Player-count integrity](#player-count-integrity)).
- **4 games support teams** (Codenames, Password, Blind Sketch, Hidden Grid). Codenames: Duet is a two-player co-op, not a team game. The other 63 are free-for-all or hidden-role.
- **54 of 68 cap out at 12 players**; 7 cap at 8, 2 at 10, 1 at 9, and 4 are small-table only (2-6).
- **46 prompt sources, 27,737 items, 412 validator errors.** Only **21% of items carry a difficulty tag** (5,925 of 27,737), and **26 of 46 banks carry none at all**.
- **Zero games offer a solo mode.** Nine games now require 3-5 players to start instead of letting the lobby start them at 2.
- **`docs/content-audit.md` is stale**: it was generated 2026-11-16 and reports roughly half the current item counts (for example Most Likely To 100 → 600 now).

## How this was measured

- Player range, modes and team support: read from each module's metadata (`minPlayers`, `maxPlayers`, `teams`, `modes`).
- Prompt bank mapping: traced each module's `require('../data/...')` call and cross-checked `src/server/games/bankStatus.js`.
- Items, tags and difficulty: counted from the JSON itself (`difficulty`, `tags`/`category`, `rating` fields).
- Bank health: `npm run validate:banks` (41 registered banks, 412 errors, 1 warning).
- "Fresh sessions" = floor(items ÷ draw), where draw is what one classic-mode session consumes. It is an estimate for turn-based games, not a promise.
- Rules depth is a three-band editorial rubric: **Light** = one decision per turn, **Medium** = 2-3 phases or private information, **Heavy** = role sheets, elimination, hidden state or bidding stacks. It describes rules overhead, not fun.

## Master table

| # | Game | Players | Teams | Modes | Rules depth | Est. session | Prompt bank | Items | Draw/session | Fresh sessions | Difficulty tagged | Main gaps |
| ---: | --- | :---: | :---: | --- | :---: | :---: | --- | ---: | ---: | ---: | ---: | --- |
| 1 | **Most Likely To** | 2-12 | — | Classic · Anonymous | Light | 5-10 min | mostLikelyTo.json | 600 | 5 | 120 | 8% | No catalogue tag; 10 validator errors, one stem repeats 91x; only 8% of items carry difficulty. |
| 2 | **Guess the Impostor** | 2-12 | — | Classic · Double Agent · Blind | Medium | 10-20 min | impostor.json | 500 | 3 | 166 | 10% | No catalogue tag; 4 stem errors; 10% difficulty tags; 2-player games leave one real player and one fake. |
| 3 | **5 Second Challenge** | 2-12 | — | Classic · Lightning · Marathon | Light | 5-10 min | fiveSecond.json | 600 | 8 | 75 | 8% | No catalogue tag; 6 validator errors; 8% difficulty tags. |
| 4 | **Overrated / Underrated** | 2-12 | — | Classic | Light | 5-10 min | overrated.json | 500 | 5 | 100 | 10% | No catalogue tag; single mode; 10% difficulty tags. |
| 5 | **Liars Bar** | 2-8 | — | Classic · Quick | Heavy | 20-40 min | liarsBar.json (unused) | 24 | — | — | 0% | Bank of 24 truth/lie prompts is never loaded by the card game, so 24 items are orphaned and the launch minimum can never be met. |
| 6 | **Cheat** | 2-8 | — | Classic · Quick | Heavy | 20-40 min | none (procedural) | — | — | — | n/a | No prompt bank; one procedural 52-card deck, so variety comes only from players. |
| 7 | **Skull Duel** | 2-6 | — | Classic · Quick | Heavy | 10-20 min | none (procedural) | — | — | — | n/a | No prompt bank; procedural deck; no content axis to expand. |
| 8 | **Blackjack Showdown** | 2-8 | — | Classic · Quick | Heavy | 20-40 min | none (procedural) | — | — | — | n/a | No prompt bank; procedural shoe; both modes run the same eight rounds. |
| 9 | **Higher / Lower** | 2-12 | — | Classic · Quick · Deck | Light | 5-10 min | higherLower.json | 500 | 6 | 83 | 10% | No catalogue tag; 9 validator errors, one stem repeats 49x; 10% difficulty. |
| 10 | **Avoid the Answer** | 2-12 | — | Classic · Blitz | Medium | 10-20 min | avoidTheAnswer.json | 500 | 4 | 125 | 10% | No catalogue tag; 10% difficulty tags; one 45s turn decides each round. |
| 11 | **Would You Rather** | 2-12 | — | Classic · Minority Rules | Light | 5-10 min | wouldYouRather.json | 800 | 6 | 133 | 6% | No catalogue tag; stem 'be able to make' repeats 96x and one near-dupe pair; 6% difficulty. |
| 12 | **Caption This** | 2-12 | — | Classic · Quick | Light | 5-10 min | captionThis.json | 500 | 4 | 125 | 10% | No catalogue tag; 10% difficulty tags; jokes depend on writing skill, not content tiers. |
| 13 | **Wavelength** | 2-12 | — | Classic · Quick | Medium | 10-20 min | wavelength.json | 500 | 4 | 125 | 5% | No catalogue tag; only 5% of spectra carry difficulty. |
| 14 | **Category Rush** | 2-12 | — | Classic · Speed | Light | 5-10 min | categoryRush.json | 500 | 5 | 100 | 10% | No catalogue tag; worst validator offender after bluff (16 errors, 57x one stem). |
| 15 | **Hive Mind** | 2-12 | — | Classic · Speed | Light | 5-10 min | hive.json | 500 | 5 | 100 | 0% | No catalogue tag; 3 stem errors; zero difficulty tags. |
| 16 | **Odd One Out** | 3-12 | — | Classic · Blind | Medium | 10-20 min | hive.json | 500 | 3 | 166 | 0% | No catalogue tag; shares hive.json with Hive Mind, so its prompts are not tailored; three players minimum. |
| 17 | **Bluff** | 2-12 | — | Classic · Quick | Medium | 10-20 min | bluff.json | 500 | 5 | 100 | 10% | No catalogue tag; 13 near-duplicates and 2 repeated stems; difficulty on 10%. |
| 18 | **Lie Detector** | 2-8 | — | Classic · Quick | Medium | 10-20 min | bluff.json | 500 | 5 | 100 | 10% | Shares bluff.json; no dedicated bank and only 10% difficulty tags. |
| 19 | **Grid Duel** | 2-2 | — | Connect 4 · Ultimate | Medium | 5-10 min | none (procedural) | — | — | — | n/a | No prompt bank; locked to exactly two players. |
| 20 | **Hidden Grid** | 2-4 | Yes | Classic · Blitz | Heavy | 10-20 min | none (procedural) | — | — | — | n/a | No prompt bank; 2-team mode exists but lobby has no Lock teams / Start gate yet. |
| 21 | **Codenames: Duet** | 2-2 | — | Standard · Tight | Medium | 10-20 min | codenames.json | 1,200 | 25 | 48 | 0% | Uses the 1,200-word Codenames list; 25 words per board; no difficulty tags on words. |
| 22 | **Hot Takes** | 2-12 | — | Classic · Slow Burn | Light | 5-10 min | hotTakes.json | 500 | 6 | 83 | 10% | No catalogue tag; 2 stem errors; 10% difficulty tags. |
| 23 | **Roast Battle** | 2-12 | — | Classic · Quick | Light | 10-20 min | roastBattle.json | 600 | 3 | 200 | 0% | Zero difficulty tags; comedy quality depends entirely on the players. |
| 24 | **Acronym Wars** | 2-12 | — | Classic · Speed | Light | 5-10 min | acronymWars.json | 500 | 5 | 100 | 18% | 7 validator errors; 'a ridiculous acronym for' repeats 94x; 18% difficulty. |
| 25 | **Pitch Perfect** | 2-12 | — | Classic · Quick | Light | 10-20 min | pitchPerfect.json | 500 | 4 | 125 | 10% | No catalogue tag; 10% difficulty tags; 4 products per session. |
| 26 | **Mad Libs Chaos** | 3-9 | — | Classic | Light | 10-20 min | madLibs.json | 249 | 3 | 83 | 0% | 249 stories, but missing from bankStatus so the catalogue cannot gate it; single mode; three players minimum. |
| 27 | **Two Truths, One Lie** | 2-12 | — | Classic · Rapid | Light | 10-20 min | twoTruths.json | 500 | 5 | 100 | 12% | Prompts are only seeds ('a skill nobody would guess'); 12% difficulty; modes differ mostly in timers. |
| 28 | **Fact or Fiction** | 2-12 | — | Classic · Sudden Death | Light | 10-20 min | factOrFiction.json | 1,500 | 10 | 150 | 0% | 1,500 facts but zero difficulty tags; 10-round default and 30-round sudden death. |
| 29 | **Fill the Blank** | 2-12 | — | Classic · Quick | Light | 20-40 min | fillTheBlank.json › prompts | 500 | 20 | 25 | 0% | 500 prompts + 1,500 answers, but zero difficulty tags; 20 rounds burns 20 prompts per game. |
| 30 | **Connections** | 2-12 | — | Race · Co-op · Daily | Medium | 10-20 min | connections.json | 500 | 1 | 500 | 0% | 500 boards, zero difficulty tags; one board per game, so difficulty is all-or-nothing. |
| 31 | **Survey Says** | 2-12 | — | Classic · Fast Money | Light | 10-20 min | surveySays.json | 224 | 8 | 28 | 0% | Only 224 items (28 sessions at 8/round) and zero difficulty tags. |
| 32 | **Scattergories** | 2-12 | — | Classic · Blitz | Light | 10-20 min | scattergories.json | 500 | 5 | 100 | 0% | 3 exact duplicate items; zero difficulty tags; letter+category draw is the only variation. |
| 33 | **Pattern Memory** | 2-12 | — | Classic · Relay | Light | 5-10 min | none (procedural) | — | — | — | n/a | No content bank; difficulty is level scaling only, with no selectable tier. |
| 34 | **Reaction Duel** | 2-12 | — | Classic · Sudden | Light | 5-10 min | none (procedural) | — | — | — | n/a | No content; both modes differ only in round count and wait window. |
| 35 | **Story Chain** | 2-12 | — | Classic · Short | Light | 10-20 min | storyChain.json | 500 | 1 | 500 | 10% | One starter per game; 10% difficulty; no length or tone modes. |
| 36 | **Password** | 4-12 | Yes | Classic · Speed | Medium | 10-20 min | password.json | 1,000 | 10 | 100 | 100% | Best-tagged bank (1,000 words, 100% difficulty); two teams of 2+ required. |
| 37 | **Boggle Rush** | 2-12 | — | Classic · Big | Medium | 10-20 min | none (procedural) | — | — | — | n/a | No bank; grids generated from a 610-word dictionary; no difficulty selection. |
| 38 | **Buzzer Trivia** | 2-12 | — | Classic · Lightning | Medium | 10-20 min | buzzerTrivia.json | 2,500 | 10 | 250 | 100% | 2,500 items, 3 missing a rating; deepest trivia bank, 10 rounds by default. |
| 39 | **Liar's Dice** | 2-8 | — | Classic · Fast | Heavy | 10-20 min | none (procedural) | — | — | — | n/a | No bank; procedural dice and bids. |
| 40 | **Blur Guess** | 2-12 | — | Classic · Hard · Daily | Light | 10-20 min | blur/manifest.json | 150 | 8 | 18 | 0% | 150 images with no difficulty, tags or rating; 18 sessions at 8/round. |
| 41 | **Codenames** | 2-12 | Yes | Classic · Speed | Heavy | 20-40 min | codenames.json | 1,200 | 25 | 48 | 0% | 1,200 words but zero difficulty tags; 25 words per board; 2 teams only. |
| 42 | **Blind Sketch** | 2-12 | Yes | Classic · Custom Word · Hard | Medium | 20-40 min | blindSketch.json | 1,500 | 6 | 250 | 100% | 1,500 words, fully difficulty-tagged; 2-team structure only, no free-for-all variant. |
| 43 | **Duel Bracket** | 4-8 | — | Classic · Round Robin | Medium | 20-40 min | none (procedural) | — | — | — | n/a | No prompt bank; reuses duel mini-games; four players minimum. |
| 44 | **Chameleon** | 4-12 | — | Classic · Quick | Medium | 10-20 min | modesContent.json › chameleon | 500 | 3 | 166 | 0% | 500 topics with no difficulty, tags or rating; four players minimum. |
| 45 | **Spyfall** | 4-12 | — | Classic · Blitz | Medium | 20-40 min | modesContent.json › spyfall | 500 | 3 | 166 | 0% | 500 locations with no metadata; 3-minute rounds; four players minimum. |
| 46 | **Closest Wins** | 2-12 | — | Classic · Bet | Light | 10-20 min | modesContent.json › closestWins | 500 | 8 | 62 | 0% | 500 numeric questions with no metadata; 8 rounds per game. |
| 47 | **Timeline** | 2-12 | — | Classic · Micro | Light | 10-20 min | modesContent.json › timeline | 500 | 6 | 83 | 0% | 500 sets with no metadata; 6 rounds per game. |
| 48 | **Rank It** | 2-12 | — | Classic · Speed | Light | 10-20 min | modesContent.json › rankIt | 500 | 6 | 83 | 0% | 500 sets, one duplicate; no metadata; 6 rounds. |
| 49 | **Speed Trivia** | 2-12 | — | Classic · Marathon | Light | 10-20 min | buzzerTrivia.json | 2,500 | 12 | 208 | 100% | Shares the 2,500-item buzzer bank; 12-25 rounds makes it the fastest content drain. |
| 50 | **Flag Rush** | 2-12 | — | Classic · Sprint | Light | 5-10 min | modesContent.json › flag | 500 | 15 | 33 | 0% | 500 flags with no difficulty, tags or rating; 15-20 rounds. |
| 51 | **Emoji Decode** | 2-12 | — | Classic · Speed | Light | 10-20 min | modesContent.json › emoji | 600 | 12 | 50 | 0% | 600 puzzles with no difficulty, tags or rating; 12 rounds. |
| 52 | **Just One** | 3-12 | — | Classic · Quick | Medium | 10-20 min | modesContent.json › justOne | 800 | 13 | 61 | 0% | 800 words with no metadata; three players minimum. |
| 53 | **Split or Steal** | 2-12 | — | Classic · Sudden Death | Light | 5-10 min | none (procedural) | — | — | — | n/a | No content; three negotiation rounds; no team or tournament mode. |
| 54 | **Auction Bluff** | 2-12 | — | Classic · Short | Medium | 10-20 min | modesContent.json › auction | 500 | 8 | 62 | 0% | 500 lots with no difficulty/tags/rating; 8 rounds. |
| 55 | **Bomb Party** | 2-12 | — | Classic · Quick | Light | 5-10 min | boggleWords.json | 610 | — | — | 0% | Uses boggleWords (610) only as a dictionary; no prompt depth or metadata. |
| 56 | **Word Chain** | 2-12 | — | Classic · Sprint | Light | 5-10 min | boggleWords.json | 610 | — | — | 0% | Same 610-word dictionary; no metadata; turn-based with no difficulty ramp. |
| 57 | **Type Race** | 2-12 | — | Classic · Quick | Light | 10-20 min | typing.json | 500 | 3 | 166 | 0% | 500 passages with no tags or rating; 3 races per game. |
| 58 | **Wordle Race** | 2-12 | — | Classic · Blitz | Medium | 20-40 min | boggleWords.json | 610 | 3 | 203 | 0% | 610 dictionary words used as answers; no metadata; 2-3 rounds. |
| 59 | **Hot Potato** | 2-12 | — | Classic · Quick | Light | 5-10 min | none (procedural) | — | — | — | n/a | No content; fuse timing only, so replay value is social not authored. |
| 60 | **The Mind** | 2-8 | — | Classic · Short | Medium | 20-40 min | none (procedural) | — | — | — | n/a | No content; 100-card deck; no player-count scaling beyond 2-8. |
| 61 | **Draw & Guess** | 2-12 | — | Classic · Quick | Medium | 20-40 min | blindSketch.json | 1,500 | 3 | 500 | 100% | Shares 1,500-word blind-sketch bank; fully difficulty-tagged. |
| 62 | **Draw Telephone** | 2-10 | — | Classic · Quick | Medium | 20-40 min | blindSketch.json | 1,500 | 3 | 500 | 100% | Shares the blind-sketch bank; capped at 10 players and has no team scoring. |
| 63 | **Bad Artist** | 2-12 | — | Classic · Quick | Light | 20-40 min | badArtist.json | 500 | 3 | 166 | 0% | 500 scenes with no difficulty, tags or rating. |
| 64 | **Werewolf** | 5-12 | — | Classic · Quick | Heavy | 20-40 min | none (procedural) | — | — | — | n/a | No bank; five players minimum (the role split ended the game instantly below that); no narrator/role-card content. |
| 65 | **Resistance** | 5-10 | — | Classic · Quick | Heavy | 20-40 min | none (procedural) | — | — | — | n/a | No bank; five players minimum; no mission or role variants. |
| 66 | **Undercover** | 2-12 | — | Classic · Quick | Medium | 10-20 min | undercover.json | 120 | 3 | 40 | 0% | Only 120 word pairs (~40 sessions) and zero difficulty tags; lobby warns below 3 players. |
| 67 | **Impostor Artist** | 2-12 | — | Classic · Quick | Medium | 10-20 min | impostorArtist.json | 100 | 3 | 33 | 100% | 100 words (~33 sessions), fully difficulty-tagged; lobby warns below 3 players. |
| 68 | **Impostor Dance** | 2-12 | — | Classic · Quick | Medium | 10-20 min | danceMoves.json | 60 | 3 | 20 | 0% | Only 60 moves (~20 sessions) and zero difficulty tags; lobby warns below 3 players. |

## Findings

### 1. Bank mapping defects

- **Liars Bar's bank is orphaned.** `liarsBar.json` holds 24 truth-or-lie prompts, but `liarsBar.js` is a card game that never imports it. `bankStatus` still reports it as required and the validator scores it against a 150-item launch minimum it can never meet, while the lobby's own gate (one item) passes on 24 unusable entries. Either wire the prompts into a mode or delete the file and the mapping.
- **Mad Libs is missing from `bankStatus.js`.** The module loads `madLibs.json` (249 stories) directly, so `bankStatus("mad-libs")` returns `required: false`. The game can never be marked "coming soon" even if the bank is emptied.
- **The audit tooling is blind to `modesContent.json`.** `scripts/audit-banks.ts` and `scripts/validate-banks.ts` report 0 items for Chameleon, Spyfall, Closest Wins, Timeline, Rank It, Flag Rush, Emoji Decode, Just One and Auction Bluff, even though each has 500-800 items. Nine banks are effectively unaudited.
- **`docs/content-audit.md` is stale** (2026-11-16) and understates every expanded bank by 2-6x.

### 2. Content depth and duplication

- **412 validator errors across 41 banks**, almost all stem repetition and near-duplicates:
  - Most Likely To: 10 errors; "who would turn a" appears 91 times in 600.
  - Category Rush: 16 errors; "things you might see" appears 57 times in 500.
  - Bluff: 15 errors, including 13 near-duplicate pairs.
  - Higher / Lower: 9 errors; "best at making a" appears 49 times.
  - Acronym Wars: 7 errors; "a ridiculous acronym for" appears 94 times.
  - Scattergories: 3 exact duplicate texts (9 duplicate category sets by content); Rank It: 1 duplicate prompt.
  - Would You Rather: "be able to make" appears 96 times in 800.
- **The pattern is mechanical**: most expanded banks pad with a small number of sentence stems. Players will notice within two sessions. Deduplicating and varying stems matters more than adding raw count.
- **Ten games support fewer than 60 sessions of fresh content**: Blur Guess 18, Impostor Dance 20, Fill the Blank 25, Survey Says 28, Impostor Artist 33, Flag Rush 33, Undercover 40, Codenames and Codenames: Duet 48, Emoji Decode 50. Everything else clears 60.

### 3. Player-count integrity

Nine games hard-blocked below 3-5 players and three more (Undercover, Impostor Artist, Impostor Dance) are fair only from 3 players because one player is always the odd one out. All twelve declared a 2-player floor. The nine hard-blocked games now declare their real floor, so the lobby refuses them below it; the three odd-one-out games keep a 2-player floor and show a "needs 3+" warning in the lobby.

| Game | Declared (fixed) | Enforced / practical minimum | What happened at 2 |
| --- | :---: | :---: | --- |
| Werewolf | 5 | 5 | Role split was 1 wolf + 1 seer, so the win check fired immediately |
| Resistance | 5 | 5 | `activePlayers < 5` ended the game |
| Spyfall | 4 | 4 | `activePlayers < 4` ended the game |
| Chameleon | 4 | 4 | `activePlayers < 4` ended the game |
| Password | 4 | 4 | Needs two teams with 2+ each |
| Duel Bracket | 4 | 4 | `activePlayers < 4` ended the game |
| Just One | 3 | 3 | `activePlayers < 3` ended the game |
| Odd One Out | 3 | 3 | `activePlayers < 3` ended the game |
| Mad Libs Chaos | 3 | 3 | `activePlayers < 3` ended the game |
| Undercover / Impostor Artist / Impostor Dance | 2 + 3+ warning | 3 | Playable at 2 but one player is always the odd one out |

### 4. Metadata and catalogue gaps

- **14 games have no `tag` field at all**: Most Likely To, Guess the Impostor, 5 Second Challenge, Overrated / Underrated, Higher / Lower, Avoid the Answer, Would You Rather, Caption This, Wavelength, Category Rush, Hive Mind, Odd One Out, Bluff, Hot Takes. They cannot be filtered by category and render without a genre badge.
- **26 of 46 banks have zero difficulty tags**, including all nine `modesContent` sub-banks, Codenames, Connections, Fact or Fiction, Fill the Blank, Survey Says, Scattergories, Undercover, Impostor Dance, Bad Artist, Type Race and the word lists.
- **13 banks have no tags or per-item rating**: the nine `modesContent` sub-banks, Bad Artist, Type Race, Blur Guess (no rating) and the Boggle dictionary. Content filtering and "family vs spicy" selection silently cannot work for those games.
- **Blur Guess's 150 images have no difficulty, tags or rating**, despite being the only visual-identification game.
- **Codenames' 1,200 words are untagged by difficulty**, which is the single cheapest quality win available: the word list already exists and a three-tier split would let the lobby offer an easy board.

### 5. Structural gaps

- **Team play is almost absent.** Only Codenames, Password, Blind Sketch and Hidden Grid have real team structures. Party staples such as Survey Says, Charades-style drawing and trivia are all individual scoring.
- **No game has a solo or practice mode**, which matters for onboarding and for the daily/async surfaces.
- **Two games have a single mode** (Overrated / Underrated, Mad Libs Chaos); several others have modes that differ only by timer.
- **Hidden Grid's 2v2 mode has no lobby gate**: teams are split automatically, but there is no "Lock teams / Start game" step, so 3-4 player lobbies can start with an unintended split.
- **Scoring is per-game only.** No cross-session series, best-of-three, or tournament wrapper exists outside Duel Bracket's own bracket.
- **Difficulty is not exposed at the lobby level.** There is no way to ask a game for "easy / normal / hard" prompts even when a bank has fully tagged difficulties (Password, Blind Sketch, Buzzer Trivia, Impostor Artist).

### 6. Content ratings

Most banks are tagged `family`. Only Most Likely To, Hot Takes, Roast Battle and Liars Bar are `teen`, and nothing shipped is `mature` or NSFW. The `ALLOW_NSFW_CONTENT` and `MAX_CONTENT_RATING` switches therefore have almost nothing to act on — the mature end of the catalogue is effectively empty.

## Prioritised recommendations

1. ~~**Fix the player floors first.**~~ **Done 2026-12-06.** `minPlayers` is raised for Werewolf (5), Resistance (5), Spyfall (4), Chameleon (4), Password (4), Duel Bracket (4), Just One (3), Odd One Out (3) and Mad Libs (3); Undercover, Impostor Artist and Impostor Dance keep a 2-player floor and carry a `recommendedPlayers: 3` lobby warning.
2. **Repair the bank plumbing.** Remove or wire up `liarsBar.json`, add `mad-libs` to `bankStatus`, and teach both audit scripts about `modesContent.json`. Until then every content number for nine games is wrong.
3. **Deduplicate before expanding.** Run the validator as a gate in CI and clear the 412 errors, starting with Bluff, Category Rush, Most Likely To and Acronym Wars, where a handful of stems dominate hundreds of items.
4. **Backfill difficulty tags on the 26 untagged banks.** The field already exists; a three-tier pass unlocks lobby difficulty selection, better daily puzzles and honest "easy/hard" modes.
5. **Add tags/ratings to the nine `modesContent` banks, Bad Artist, Type Race and Blur Guess.** Without them the content-filter switches and category badges do nothing for 13 games.
6. **Deepen the five thin banks** (Blur Guess, Impostor Dance, Survey Says, Impostor Artist, Undercover) to at least 40-50 sessions of fresh content, prioritising Blur Guess because images are expensive to add later.
7. **Give the 14 tagless games a `tag`** so the catalogue filters and game cards are consistent.
8. **Add a second team game in the trivia/party family** and a solo/practice path; the catalogue is wide but structurally homogeneous.

## Appendix: method reproducibility

From the project root:

```bash
npm run validate:banks            # bank health
npm run audit:banks               # rewrites docs/content-audit.md from its own TARGETS list
node --experimental-strip-types scripts/audit-banks.ts
```

The master table was generated from the game registry (`src/server/games/index.js`), the module metadata and direct JSON counts. Re-run after any bank change; the item counts here will drift within weeks.
