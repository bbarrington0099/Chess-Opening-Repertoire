'use strict';

const { ChessComApi } = require('./api');
const {
  parseFilterOpening,
  matchesOpening,
  validateFilterOpening,
} = require('./moves');

// chess.js exports the constructor either directly or as a named export.
const ChessModule = require('chess.js');
const Chess = ChessModule.Chess || ChessModule;

/**
 * Extract SAN moves (half-moves/plies) from a Chess.com game object.
 */
function extractSanMoves(game) {
  if (game.pgn) {
    const chess = new Chess();
    try {
      chess.loadPgn(game.pgn);
      return chess.history({ verbose: false }) || [];
    } catch (e) {
      return [];
    }
  }
  return [];
}

/**
 * Normalize a Chess.com result string to win/loss/draw from the player's view.
 */
function normalizeResult(raw) {
  const r = String(raw == null ? '' : raw).toLowerCase();
  if (r === 'win') return 'win';
  if (r === 'loss') return 'loss';
  if (r === 'draw') return 'draw';
  // The player resigned / was checkmated / timed out / abandoned => they lost.
  if (
    ['resigned', 'checkmated', 'timeout', 'abandoned', 'disconnected'].includes(r)
  )
    return 'loss';
  // Stalemate / agreed / repetition / 50-move / insufficient / time-vs-insufficient / unknown => draw.
  return 'draw';
}

function recordResult(node, game, userSide) {
  const sideObj = userSide === 'white' ? game.white : game.black;
  const raw =
    sideObj && sideObj.result != null ? sideObj.result : game.result || '';
  const r = normalizeResult(raw);
  if (r === 'win') node.wins++;
  else if (r === 'loss') node.losses++;
  else node.draws++;
}

function makeNode(san, ply, fen) {
  return { san, ply, count: 0, wins: 0, losses: 0, draws: 0, fen, children: [] };
}

function sortTree(node) {
  node.children.sort((a, b) => b.count - a.count);
  node.children.forEach(sortTree);
}

/**
 * Depth-first traverse the sorted move tree and collect complete lines.
 * Each line is a path from the root to maxPly depth (or to a leaf if the
 * game ended earlier). Children are already sorted by count desc, so DFS
 * yields cascade order: most common first move, then its most common
 * replies, and so on down the line.
 */
function extractLines(node, maxPly, currentPlies, lines) {
  // Record a line when we reach theory depth or hit a leaf (game over).
  if (node.ply >= maxPly || node.children.length === 0) {
    if (currentPlies.length > 0) {
      lines.push({
        plies: [...currentPlies],
        count: node.count,
        wins: node.wins,
        losses: node.losses,
        draws: node.draws,
        fen: node.fen,
      });
    }
    return;
  }
  for (const child of node.children) {
    currentPlies.push(child.san);
    extractLines(child, maxPly, currentPlies, lines);
    currentPlies.pop();
  }
}

/**
 * Build a move tree (cascade) from a config object.
 *
 * Config:
 *   username   (string)  Chess.com username
 *   side       (string)  "white" | "black"
 *   filterOpening (string|null) e.g. "b3..Bb2", "d4.d5"
 *   depth      (number)  max recent games to fetch
 *   theory     (number)  theory depth in PLIES (half-moves, defaults to 10)
 *
 * Returns { username, side, filterOpening, theory, scanned, matched, root }
 * where root is the tree root node. Siblings at every level are sorted by
 * frequency descending (cascade).
 */
async function buildRepertoire(config) {
  const { username, side, filterOpening, depth, theory } = config;

  if (!username) throw new Error('config.username is required');
  if (!side || !['white', 'black'].includes(side)) {
    throw new Error('config.side must be "white" or "black"');
  }
  if (!depth || depth < 1) throw new Error('config.depth must be >= 1');

  const filterValidation = validateFilterOpening(filterOpening);
  if (!filterValidation.valid) {
    throw new Error(filterValidation.error);
  }
  const filterSegments = filterValidation.segments;
  // theory counts PLIES (half-moves).
  const maxPly = theory || 10;

  const api = new ChessComApi();
  console.log(`Fetching archives for ${username}...`);
  const archives = await api.getArchives(username);

  // Fetch archives newest-first until we have enough games.
  const allGames = [];
  for (const url of archives) {
    const data = await api.fetchArchive(url);
    const games = data.games || [];
    allGames.push(...games);
    process.stdout.write(
      `  ${url}: ${games.length} games (running total ${allGames.length})\n`
    );
    if (allGames.length >= depth) break;
  }

  // Most recent games first, then cap at depth.
  allGames.sort((a, b) => (b.end_time || 0) - (a.end_time || 0));
  const scannedGames = allGames.slice(0, depth);

  // Keep only games where the user played the requested side.
  const userLower = String(username).toLowerCase();
  const sideGames = scannedGames.filter((g) => {
    const p = side === 'white' ? g.white : g.black;
    return p && p.username && String(p.username).toLowerCase() === userLower;
  });

  // Keep only games that start with the requested opening.
  const matched = [];
  for (const g of sideGames) {
    const sanMoves = extractSanMoves(g);
    if (matchesOpening(sanMoves, filterSegments)) {
      matched.push({ game: g, sanMoves });
    }
  }

  // Build a tree of move sequences up to maxPly plies.
  // Games with malformed SAN (e.g. overly disambiguated "Qbb3" when there is
  // no queen on the b-file) are skipped so a single bad PGN doesn't abort
  // the whole repertoire build.
  const root = makeNode(null, 0, null);
  let skippedGames = 0;
  for (const { game, sanMoves } of matched) {
    const chess = new Chess();
    const positions = [chess.fen()];
    let gameValid = true;
    for (const san of sanMoves) {
      try {
        if (!chess.move(san)) break;
      } catch (e) {
        console.warn(
          `Skipping game due to invalid SAN '${san}' at FEN ${chess.fen()}. ` +
            `Move history so far: ${sanMoves.slice(0, sanMoves.indexOf(san)).join(', ')}`
        );
        gameValid = false;
        break;
      }
      positions.push(chess.fen());
    }
    if (!gameValid) {
      skippedGames++;
      continue;
    }

    let node = root;
    for (let ply = 1; ply <= maxPly && ply <= sanMoves.length; ply++) {
      const san = sanMoves[ply - 1];
      const fen = positions[ply];
      let child = node.children.find((c) => c.san === san);
      if (!child) {
        child = makeNode(san, ply, fen);
        node.children.push(child);
      }
      node = child;
      node.count++;
      recordResult(node, game, side);
    }

    // Aggregate stats at the root too (all matched games).
    root.count++;
    recordResult(root, game, side);
  }

  if (skippedGames > 0) {
    console.warn(`Skipped ${skippedGames} game(s) with invalid SAN notation.`);
  }

  // Cascade: sort siblings by frequency at every level.
  sortTree(root);

  // Extract complete lines in cascade order (DFS over sorted tree).
  const lines = [];
  for (const child of root.children) {
    extractLines(child, maxPly, [child.san], lines);
  }

  // Optional: keep only lines played at least minGames times.
  const minGames = config.minGames || 0;
  const filteredLines = minGames > 0 ? lines.filter((l) => l.count >= minGames) : lines;

  return {
    username,
    side,
    filterOpening,
    filterSegments,
    theory: maxPly,
    maxPly,
    scanned: scannedGames.length,
    matched: matched.length,
    root,
    lines: filteredLines,
  };
}

module.exports = { buildRepertoire, normalizeResult };
