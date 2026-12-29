# Chess.com Repertoire Builder

Build an opening repertoire from any Chess.com player's public games using a JSON config.

## Quick start

```bash
npm install
npm start          # uses config.json
node index.js --config config.json --output hikaru.html
```

## Config

Create a `config.json` (see `config.example.json`):

| Field | Required | Description |
|---|---|---|
| `username` | yes | Chess.com username |
| `side` | yes | `"white"` or `"black"` â€” the side the player was on |
| `filterOpening` | no | Opening move filter, plies separated by `.`. `..` = any single move. E.g. `b3..Bb2`, `d4.d5`, `e4.c6` |
| `depth` | no | Max number of recent games to fetch |
| `theory` | no | Theory depth in **plies** (half-moves, defaults to `10`). `theory: 10` shows up to 10 plies total. |
| `minGames` | no | Minimum games per line to include in the table. Lines with fewer games are dropped. Leave unset for no minimum. |

`filterOpening` examples:
- `b3..Bb2` â†’ 1.b3, any black reply, 2.Bb2 (Nimzo-Larsen Attack)
- `d4.d5` â†’ 1.d4 d5
- `e4.c6` â†’ 1.e4 c6 (Caro-Kann)

## Example configs

```json
// Hikaru Nimzo-Larsen as white
{ "username": "Hikaru", "side": "white", "filterOpening": "b3..Bb2", "depth": 10000, "theory": 10 }
```

```json
// Magnus 1.d4 d5 as white
{ "username": "MagnusCarlsen", "side": "white", "filterOpening": "d4.d5", "depth": 1000, "theory": 20 }
```

```json
// GothamChess Caro-Kann as black
{ "username": "GothamChess", "side": "black", "filterOpening": "e4.c6", "depth": 500, "theory": 7 }
```

## Output

`repertoire.html` (or `--output`) is a self-contained page with summary stats and an **opening theory table**:

- The player name links to their Chess.com profile.
- Each row is one complete line, with one column per **full move** from 1 to `ceil(theory / 2)`\r\n- Each cell shows the white move on top and the black move below it\r\n- `theory` counts **plies** (half-moves), so `theory: 10` shows up to 5 full moves\r\n- Rows are ordered by cascade frequency: lines sharing the same opening moves stay together, sorted by how often they were played\r\n- Moves that match the previous line at the same full-move position are shown as `…` up to the first difference; all remaining moves are shown after that\r\n- Each row shows games played and wins/losses/draws counts (from the configured player's perspective), the position FEN after the line, and a "Lichess" analyze link.
- A `@media print` style strips the page border/shadow so only the data prints.

## CLI

```
node index.js --config <file> [--output <file>] [--depth N] [--theory N] [--help]
```

## Notes

- Only public games are accessible via the Chess.com API.
- Large `depth` values fetch many monthly archives and are rate-limited (1 req/s with 429 backoff), so they can take several minutes.
- Moves are replayed with chess.js to derive the position (FEN) for each node.


## Browser version (no Node.js required)

Open `index.html` directly in your browser. It fetches games from the Chess.com API and builds the repertoire entirely client-side — no installation needed.

### Form fields

| Field | Description |
|---|---|
| **Chess.com Username** | The player whose public games will be analyzed (e.g. `Hikaru`, `MagnusCarlsen`, `GothamChess`) |
| **Side** | Toggle between White and Black — which side the player was on in the games |
| **Opening Filter** | Plies separated by periods. `..` = any move. Examples: `b3..Bb2`, `d4.d5`, `e4.c6`. Leave empty for all games. |
| **Depth** | Number of most recent games to scan (placeholder: `1000`) |
| **Theory Depth** | Plies (half-moves) per line (placeholder: `10` = ~5 full moves per side) |

Click **Generate Repertoire** to build the table. Use **Export to PDF / Print** to save or print the results.

## Node.js CLI version

```bash
npm install
node index.js --config config.json --output my_repertoire.html
```
