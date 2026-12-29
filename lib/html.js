'use strict';

const css = `
* { box-sizing: border-box; }
body { font-family: system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial, sans-serif; background: #f5f5f7; color: #222; margin: 0; padding: 24px; }
.container { max-width: 100%; margin: 0 auto; background: #fff; border-radius: 12px; padding: 28px; box-shadow: 0 2px 14px rgba(0,0,0,0.06); }
header h1 { margin: 0 0 16px 0; font-size: 24px; font-weight: 700; }
header { margin-bottom: 24px; border-bottom: 1px solid #e5e5e5; padding-bottom: 16px; }
.meta-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 10px 16px; margin-bottom: 8px; }
.meta-item { display: flex; flex-direction: column; gap: 4px; }
.meta-item strong { font-size: 11px; text-transform: uppercase; letter-spacing: 0.6px; color: #6b7280; font-weight: 700; }
.meta-item span { font-size: 15px; font-weight: 600; color: #111827; }
.meta-item span a { color: #2563eb; text-decoration: none; }
.meta-item span a:hover { text-decoration: underline; }
.section { margin-bottom: 22px; }
.section h2 { font-size: 16px; margin: 0 0 10px 0; color: #374151; }
.table-wrap { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: 12px; }
th { background: #f3f4f6; text-align: center; padding: 7px 5px; font-weight: 700; color: #374151; border-bottom: 2px solid #dcdce5; font-size: 11px; text-transform: uppercase; letter-spacing: 0.4px; white-space: nowrap; }
th.line-col { text-align: left; }
th.move-col { text-align: center; width: 68px; }
td { padding: 5px 5px; border-bottom: 1px solid #eee; vertical-align: top; }
tr:hover { background: #fafbfc; }
.rank { width: 40px; text-align: center; font-weight: 800; color: #6b7280; font-size: 12px; }
.move-cell { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11.5px; line-height: 1.3; text-align: center; padding: 3px 3px; }
.move-cell .dup { color: #cbd5e1; font-style: italic; }
.move-cell .black { color: #1f2937; }
.move-cell .white { color: #111827; font-weight: 600; }
/* Box around a move that is the first difference vs the line above and belongs to the selected side */
.move-cell .boxed { border: 2px solid #2563eb; border-radius: 3px; padding: 1px; display: inline-block; }
.count { width: 52px; text-align: center; font-weight: 800; color: #111827; font-size: 12px; }
.res { width: 38px; text-align: center; font-size: 11px; font-weight: 700; }
.res-w { color: #166534; }
.res-l { color: #b91c1c; }
.res-d { color: #6b7280; }
.fen { width: 200px; font-size: 9px; }
.fen code { background: #f3f4f6; padding: 2px 5px; border-radius: 3px; display: block; white-space: pre-wrap; word-break: break-all; color: #111827; }
.analyze { width: 68px; text-align: center; }
.analyze a { color: #2563eb; text-decoration: none; font-size: 11px; font-weight: 600; }
.analyze a:hover { text-decoration: underline; }
.note { margin-top: 12px; font-size: 13px; color: #6b7280; }
.note b { color: #111827; }
.empty { padding: 20px; text-align: center; color: #6b7280; }

@media print {
  body { background: #fff !important; padding: 0 !important; }
  .container { box-shadow: none !important; border: none !important; border-radius: 0 !important; padding: 0 !important; margin: 0 !important; width: 100% !important; }
  header { border-bottom: none !important; margin-bottom: 12px !important; padding-bottom: 8px !important; }
  .no-print, .analyze, .note { display: none !important; }
  table { font-size: 10px; }
  td, th { border-bottom: 1px solid #000 !important; padding: 4px 5px !important; background: #fff !important; }
  .move-cell .boxed { border: 2px solid #000 !important; }
  tr { page-break-inside: avoid; }
}
`;

function escapeHtml(text) {
  if (text == null) return '';
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function generateHtml(result) {
  const { username, side, filterOpening, theory, scanned, matched, lines } = result;

  // theory counts plies, but table shows full moves
  const fullMoves = Math.ceil(theory / 2);

  // Build header cells: move numbers 1..fullMoves
  const headerMoves = [];
  for (let m = 1; m <= fullMoves; m++) headerMoves.push(`<th class="move-col">${m}</th>`);

  const rows =
    lines.length === 0
      ? `<tr><td colspan="${3 + fullMoves + 2}" class="empty">No matching lines found.</td></tr>`
      : lines
          .map((line, i) => {
            // Build full-move cells: white move on top, black move below
            const moveCells = [];
            const prevPlies = i > 0 ? lines[i - 1].plies : null;
            let diverged = false;
            for (let m = 0; m < fullMoves; m++) {
              const white = line.plies[m * 2];
              const black = line.plies[m * 2 + 1];
              const prevWhite = prevPlies ? prevPlies[m * 2] : null;
              // Find the first ply where this line differs from the line above it.
              let firstDiffPly = -1;
              if (i > 0 && prevPlies) {
                for (let p = 0; p < line.plies.length && p < prevPlies.length; p++) {
                  if (line.plies[p] !== prevPlies[p]) {
                    firstDiffPly = p;
                    break;
                  }
                }
              }
              const prevBlack = prevPlies ? prevPlies[m * 2 + 1] : null;
              const matchesPrev =
                !diverged &&
                prevWhite !== null && prevWhite === white &&
                (black === undefined || prevBlack !== null && prevBlack === black);
              // Box the move if it is the first difference vs the line above and belongs to selected side.
              const whitePlyIdx = m * 2;
              const blackPlyIdx = m * 2 + 1;
              const boxWhite = firstDiffPly === whitePlyIdx && side === 'white';
              const boxBlack = firstDiffPly === blackPlyIdx && side === 'black';

              if (matchesPrev) {
                moveCells.push(`<td class="move-cell"><div class="dup">&#8230;</div><div class="dup">&#8230;</div></td>`);
              } else {
                diverged = true;
                const wClass = boxWhite ? 'white boxed' : 'white';
                const wHtml = white ? `<div class="${wClass}">${escapeHtml(white)}</div>` : '<div class="dup">&#8230;</div>';
                const bClass = boxBlack ? 'black boxed' : 'black';
                const bHtml = black ? `<div class="${bClass}">${escapeHtml(black)}</div>` : '<div class="dup">&#8230;</div>';
              }
            }

            const fen = line.fen || '\u2014';
            const fenEsc = escapeHtml(fen);
            const lichess =
              line.fen && line.fen !== '\u2014' ? `https://lichess.org/analysis/${fen}` : '#';

            return `
      <tr>
        <td class="rank">${i + 1}</td>
        ${moveCells.join('')}
        <td class="count">${line.count}</td>
<td class="res res-w">${line.wins}</td>
        <td class="res res-l">${line.losses}</td>
        <td class="res res-d">${line.draws}</td>
        <td class="fen"><code>${fenEsc}</code></td>
        <td class="analyze no-print"><a href="${escapeHtml(lichess)}" target="_blank" rel="noopener">Lichess</a></td>
      </tr>
    `;
          })
          .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Repertoire — ${escapeHtml(username)} (${escapeHtml(side)})</title>
<style>${css}</style>
</head>
<body>
<div class="container">
  <header>
    <h1>Chess Opening Repertoire</h1>
    <div class="meta-grid">
      <div class="meta-item"><strong>Player</strong><span><a href="https://www.chess.com/member/${escapeHtml(username)}" target="_blank" rel="noopener">${escapeHtml(username)}</a></span></div>
      <div class="meta-item"><strong>Side</strong><span>${escapeHtml(side)}</span></div>
      <div class="meta-item"><strong>Opening filter</strong><span>${escapeHtml(filterOpening || '(none)')}</span></div>
      <div class="meta-item"><strong>Theory depth</strong><span>${theory} plies</span></div>
      <div class="meta-item"><strong>Games scanned</strong><span>${scanned}</span></div>
      <div class="meta-item"><strong>Games matched</strong><span>${matched}</span></div>
      <div class="meta-item"><strong>Unique lines</strong><span>${lines.length}</span></div>
    </div>
  </header>

  <div class="section">
    <h2>Opening theory table</h2>
    <p class="note no-print">
      <b>Each row is one complete line, ordered by frequency at each move (cascade).</b>
      Moves that match the previous line at the same position are shown as &#8230; up to the first difference;
      all remaining moves are shown after that.
      Results are from ${escapeHtml(username)}'s perspective (playing ${escapeHtml(side)}).
      Boxed moves represent plies where ${escapeHtml(side)} made the first deviation from the most common line.
      </p>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th class="rank">#</th>
            ${headerMoves.join('')}
            <th class="count">Games</th>
<th class="res">W</th>
            <th class="res">L</th>
            <th class="res">D</th>
            <th class="fen">Position (FEN)</th>
            <th class="analyze no-print">Lichess</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
  </div>
</div>
</body>
</html>`;
}

module.exports = { generateHtml };



