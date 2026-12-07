// Rubik's Cube solver for make.fun's rubiks-cube-solver-01-run-20261206.
//
// One program answers 10 scrambled 3x3x3 cubes (54-letter facelet strings, Kociemba order) with a move string
// each, as short as it can find in the half-turn metric. It is Herbert Kociemba's two-phase algorithm as the
// kit's baseline implements it (twophase.mjs, cubejs 1.3.2, MIT), searched harder than the baseline in three
// ways, all deterministic (node budgets, never the wall clock):
//
//   1. every one of the 24 whole-cube relabellings is scanned for a first solution, and the shortest wins
//      (the search treats U/D specially, so a different U/D finds a different length);
//   2. the search then keeps going in the best relabelling for shorter solutions, capped at phase-1 depth
//      12, where the useful solutions live (deeper phase-1 trees only yield longer totals);
//   3. the inverse cube is searched the same way, and its solutions invert back (the inverse explores a
//      different tree and often finds a shorter solution than the cube itself).
//
// Local run on the practice set:
//   mkdir -p out && MAKEFUN_INPUT_DIR=practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
// Practice score 701,533 (baseline two-phase 1.0.0: 585,405), about 20 s for the 10 cubes.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';
import { rotations, rotationData, mapMovesBack, invertCube, invertMoves } from './rot.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Node budgets: the search counts nodes, never the clock, so two runs write the same bytes.
const SCAN_NODES = 5000000; // first-solution scan cap, per relabelling
const CONT_NODES = 15000000; // continued search, per cube per side (cube and its inverse)
const MAXD1 = 12; // phase-1 depth cap for the continued search

initTables();
const DATAS = rotations().map(rotationData);

/** First-solution scan over all 24 relabellings, shortest first: [{len, moves, ori}]. */
function scan(cube) {
  const out = [];
  for (let r = 0; r < 24; r++) {
    const rc = DATAS[r].relabel(cube);
    const { moves } = solve(rc, { maxLength: 22, first: true, nodes: SCAN_NODES });
    if (moves) out.push({ len: moves.length, moves: mapMovesBack(moves, DATAS[r].remap), ori: r });
  }
  out.sort((a, b) => a.len - b.len);
  return out;
}

/** Continued search in the best relabelling of a scan; the scan's best when it finds nothing shorter. */
function contBest(cube, scanned) {
  let best = scanned[0];
  const o = scanned[0].ori;
  const rc = DATAS[o].relabel(cube);
  const { moves } = solve(rc, { maxLength: 22, nodes: CONT_NODES, maxD1: MAXD1 });
  if (moves && moves.length < best.len) {
    const back = mapMovesBack(moves, DATAS[o].remap);
    if (cube.clone().apply(back).isSolved()) best = { len: back.length, moves: back, ori: o };
  }
  return best;
}

/** The shortest verified solution for one cube, or null when no search found any. */
function solveCube(cube) {
  let best = null;
  const scanned = scan(cube);
  if (scanned.length > 0) best = contBest(cube, scanned);
  const inv = invertCube(cube);
  const invScan = scan(inv);
  if (invScan.length > 0) {
    const cand = contBest(inv, invScan);
    const back = invertMoves(cand.moves);
    if (cube.clone().apply(back).isSolved() && (best === null || back.length < best.len)) {
      best = { len: back.length, moves: back };
    }
    if (best === null || invScan[0].len < best.len) {
      const back0 = invertMoves(invScan[0].moves);
      if (cube.clone().apply(back0).isSolved()) best = { len: back0.length, moves: back0 };
    }
  }
  return best;
}

for (const id of readdirSync(I).sort()) {
  const cube = Cube.fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  const best = solveCube(cube);
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (best ? best.moves : []).map(moveName).join(' ') + '\n');
}
