'use strict';

/**
 * Parse a filterOpening string into per-ply segments.
 * Segments are separated by ".". An empty segment (from ".." or a leading ".")
 * means "any move" (wildcard).
 *
 * Examples:
 *   "b3..Bb2" -> ["b3", null, "Bb2"]
 *   "d4.d5"   -> ["d4", "d5"]
 *   "e4.c6"   -> ["e4", "c6"]
 *   ".Nf6"    -> [null, "Nf6"]          (any first move, then Nf6 by black)
 *   "..Nf3"   -> [null, null, "Nf3"]    (any two moves, then Nf3 by white)
 */
function parseFilterOpening(filter) {
  if (!filter) return [];
  return filter.split('.').map((seg) => (seg === '' ? null : seg));
}

/**
 * Check whether a game's SAN move list matches the opening filter.
 * Wildcard (null) segments match anything.
 */
function matchesOpening(sanMoves, filterSegments) {
  if (filterSegments.length === 0) return true;
  if (sanMoves.length < filterSegments.length) return false;
  for (let i = 0; i < filterSegments.length; i++) {
    const seg = filterSegments[i];
    if (seg === null) continue; // wildcard
    if (sanMoves[i] !== seg) return false;
  }
  return true;
}

// Characters allowed in a SAN move segment: piece letters, files, ranks,
// capture/check/checkmate/promotion/castling markers, and light annotations.
const SAN_SEGMENT_RE = /^[a-h1-8NBRQKx+#O=!?-]*$/;

/**
 * Validate an opening filter string without hitting the network.
 * Returns { valid: true, segments } or { valid: false, error }.
 * Empty string / undefined is valid (no filter).
 */
function validateFilterOpening(filter) {
  if (!filter) return { valid: true, segments: [] };
  const rawSegments = filter.split('.');
  const segments = [];
  for (const seg of rawSegments) {
    if (seg === '') {
      segments.push(null); // wildcard ("any move")
      continue;
    }
    if (!SAN_SEGMENT_RE.test(seg)) {
      return {
        valid: false,
        segments: null,
        error: `Invalid opening filter segment: "${seg}". Use SAN moves separated by "."; use "" (from "..") for "any move."`,
      };
    }
    segments.push(seg);
  }
  return { valid: true, segments };
}

module.exports = { parseFilterOpening, matchesOpening, validateFilterOpening };
