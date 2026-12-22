# Spec: the browser game

## Goal

Take the 2024 Python game, a human against full-tree minimax on 3x3, and make it a game worth poking at: playable on a phone, with settings that change how the AI searches, and a view of what it is thinking. The Python version in the repository root stays as it is.

It has to work on its own page and inside the arcade of a portfolio site, which loads it only when somebody opens it.

## Settings, and why these

Every setting changes the game or the search. Nothing is decoration.

| Setting | Choices | Why it is here |
| --- | --- | --- |
| Board | 3x3, 4x4, 5x5, 7x7 | Each asks something different of minimax (below) |
| Level | Easy, Medium, Hard, Max | Changes how far ahead it looks, not how long it pretends to think |
| Who starts | You, AI | Moving first matters, and on 4x4 it decides the game |
| Skip hopeless moves | on, off | Alpha-beta pruning |
| Remember positions | on, off | Transposition table |

### Boards

- **3x3, three in a row.** The original. The search reaches the end of every game.
- **4x4, three in a row.** Whoever starts can force a win, so starting against Max is a puzzle with an answer. A test proves it.
- **5x5, four in a row.** Too big to finish from the start, small enough to finish later on.
- **7x7, five in a row.** Minimax runs out of time and has to rely on its estimate. This is where the limits of the idea show.

4x4 with four in a row was tried and dropped: almost every game is a draw.

### Levels

| Level | Looks ahead | Mistakes |
| --- | --- | --- |
| Easy | 1 move | A random square about 1 move in 3 |
| Medium | 2 moves | A random square about 1 move in 8 |
| Hard | 4 moves | None |
| Max | As far as it gets in 3 seconds | None |

Depth alone doesn't make an easy opponent: with a decent estimate, one move of lookahead already beats a careless player on 5x5. So the lower levels also slip, and the game says so when they do.

Looking deeper isn't always playing better. In short trial matches on 5x5, six moves ahead beat four moves ahead 10 to 6 with 10 draws, and on 7x7 nearly every game between the top levels was a draw. The estimate is simple, and past a point it matters more than depth.

## What the game may claim

- "Can't lose" appears only for Hard and Max on 3x3. A test plays both against every possible line of play, with every tied choice the AI could make.
- The opponents make the same claim only in lines kept for those two cases. A test checks the rest.
- Everywhere else it says how far it looked, and whether that reached the end of the game.

## Opponents

Each level is a character with its own face, voice and running joke, and it talks in a chat above the board.

| Level | Who | Voice |
| --- | --- | --- |
| Easy | Biscuit, a biscuit | Sunny and forgetful. Insults you by accident |
| Medium | Spike, a cactus | Cocky. Has read half a book on winning |
| Hard | Beatrix, an owl | Impeccable manners, used as a weapon |
| Max | Max, a machine in a crown | Contempt, with exact figures |

- **It reacts to what happened.** A win you walked past, a square you left open, a fork, a block, a hint, an undo. The words are picked by `src/banter.ts` from what the search and the board show, so a line that states a fact is true.
- **It calls your loss early.** "You lose in three moves" is said only when the search has proved it. A test plays games on from every call and checks that it is right and never late.
- **It knows when to be quiet.** An ordinary move gets a remark 4 times in 10. Take too long and it nags once, then falls asleep. Undo three times running and it dozes off too. It wakes when you move.
- **It can't handle losing.** Beat it and it melts down over several messages. Where it can't lose, a draw hurts just as much.
- **The ending.** The opponent takes over the board and poses, or falls apart, with Rematch and See the board.
- **House rules for the jokes.** They are about the moves, never about who the player is, and clean enough for anyone's screen. No line comes round again until its whole set has been told.

## Playing

- Tap, click, or arrow keys and Enter. Every square is a button with a spoken name.
- New game, Undo (back to your last turn) and Hint (the engine looks at your side for up to a second).
- **Show scores** writes the AI's own score on every square it turned down.
- **Compare** searches one position four ways: plain, pruning, memory, both. The answers have to match, and only the amount of work changes.
- Settings are remembered. The tally of wins lasts until the game is closed.
- Changing the board or who starts begins a new game. Changing the level or the search applies from the AI's next move.

## How it is built

```
src/engine/position.ts   board, lines, estimate and hashing, updated move by move
src/engine/table.ts      transposition table
src/engine/search.ts     minimax, alpha-beta, iterative deepening
src/engine/think.ts      levels, hints and the comparison, on top of search
src/engine/client.ts     runs think in a worker, cancels it, and copes without one
src/opponents.ts         the four characters and every line they say
src/banter.ts            what there is to remark on, and which line fits
src/conversation.ts      typing pauses, and one message after another
src/patience.ts          how long they wait for you before nodding off
src/game.ts              the rules of a match, as pure functions over a list of moves
src/settings.ts          the choices above, and reading them back from storage
src/ui/                  view, words, drawing, sound
src/arcade.ts            mount(), the only thing a host page touches
```

- Pure logic never touches the page. The view never searches.
- A game is its rules plus its list of moves, so undo is dropping moves and nothing can fall out of step.
- No runtime dependencies.

## Embedding

`npm run build:arcade` makes `dist-arcade/arcade.js`, one ES module with no imports, with the worker and styles inside, and `arcade.d.ts` beside it.

- `mount(element, host)` fills the element, inside its own shadow root, and returns `setPaused`, `setSound` and `destroy`.
- Works from 320 x 480 to 1200 x 800 and follows size changes.
- Off until asked: no work on import, no sound, no network, nothing listening outside its element.
- Under 40 KB gzipped, checked by a test.

## Its own page

Every change to `web/` on `main` goes to <https://cpoooo.github.io/tic-tac-toe-minimax-ai-game/> once all the tests pass. The steps are in `.github/workflows/web.yml`.

- **One game, not two.** The page plays the same `arcade.js` a host page takes, instead of bundling the game again.
- **It checks itself.** After publishing, it downloads every file from the live page and compares it with the one it built.
- **It compares with the portfolio.** It says whether the portfolio carries this version. A difference is a warning and not a failure, because the portfolio takes a new version when it chooses to.
- **The picture for shared links** is `public/social.png`. `npm run social` draws it again from the game's own faces.

GitHub Pages has to be on, with GitHub Actions as its source. Until then the publishing step says so and does nothing.

## Acceptance checks

Engine
- [x] Plain minimax on an empty 3x3 board looks at exactly 549,945 positions and scores all nine openings as draws.
- [x] All four combinations of pruning and memory give every move the same score, on every board.
- [x] Hard and Max never lose on 3x3 against every possible line of play, moving first or second.
- [x] The starter wins 4x4 by force.
- [x] The search stops on time and leaves the board as it found it.

Game, on a phone and a desktop
- [x] A whole game can be played by touch, by mouse and by keyboard.
- [x] Every setting changes what it says it changes, and survives closing the game.
- [x] Undo, Hint, Show scores and Compare work, and undo during thinking cancels the thinking.
- [x] The opponent's face and all of its newest line show while you play, down to 320 x 480.
- [x] Nothing scrolls sideways at 320 px, and every control is at least 44 px.
- [x] Closing removes everything, and opening again works.

Its own page
- [x] It plays the very file a host page takes.
- [x] A shared link shows a title, a line and a 1200 x 630 picture.

## Left out

- **AI against AI and two players on one screen.** Neither shows more of the search.
- **Online play and leaderboards.** They need a server, and the game should cost nothing to host.
- **A learned opponent.** It would be stronger on 7x7, and it wouldn't be minimax.
