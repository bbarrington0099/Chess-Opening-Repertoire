'use strict';

/**
 * Parse a filterOpening string into per-ply segments.
 * Segments are separated by ".". An empty segment (from "..") means "any move".
 *
 * Examples:
 *   "b3..Bb2" -> ["b3", null, "Bb2"]
 *   "d4.d5"   -> ["d4", "d5"]
 *   "e4.c6"   -> ["e4", "c6"]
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

module.exports = { parseFilterOpening, matchesOpening };
