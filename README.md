# Tic-tac-toe against minimax

A small game against an AI that thinks ahead and shows you what it's thinking.

**[Play it](https://cpoooo.github.io/tic-tac-toe-minimax-ai-game/)** (phone or computer, nothing to install)

![A 5x5 game against Max. Every empty square shows how the AI scored it](docs/images/browser.jpg)

On 3x3, the top two levels can't be beaten. A test plays them against every possible line of play. On the bigger boards the AI can't see to the end of the game, so there you have a chance. In the picture it has worked out that it's losing.

- **Four boards,** from 3x3 to 7x7.
- **Four opponents,** from a forgetful biscuit to a machine in a crown. They talk, and they don't take losing well.
- **Show scores** writes what the AI thought on every square.
- **Compare all four ways** runs the same position with and without its two shortcuts, so you can see how much work they save.

## How it works

The AI uses minimax: it tries every move, then every reply to that move, and so on, and picks the move whose worst outcome is best for it. On an empty 3x3 board that means looking at 549,945 positions.

Two shortcuts save most of that work without changing the answer:

- **Alpha-beta pruning** stops looking at a move once it's clearly worse than one already found.
- **A transposition table** remembers positions it has already worked out.

The search runs in the background, so the page never freezes. There are no runtime dependencies. The design, and why it has the settings it has, is in [`web/SPEC.md`](web/SPEC.md).

## Two versions

| Where | What |
| --- | --- |
| [`web/`](web) | The browser game above, in TypeScript |
| [`main.py`](main.py) | The 2024 original, in Python with Pygame. 3x3, and it never loses either |

<img src="docs/images/python.png" width="260" alt="The Python version, with three O's in a row and the board turned red">

## Run it yourself

```bash
git clone https://github.com/CPoooo/tic-tac-toe-minimax-ai-game.git
cd tic-tac-toe-minimax-ai-game
```

The browser version needs Node 22 or newer:

```bash
cd web
npm install
npm run dev
```

The Python version needs Python 3. Click a square to play, and press `r` for a new game:

```bash
pip install pygame
python main.py
```

`npm test` in `web/` runs the tests of the rules and the search. Before a change to the browser game goes live, GitHub also plays it on an iPhone-sized, an Android-sized and a desktop screen.
