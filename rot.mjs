// Whole-cube relabelling and inversion for the two-phase search.
//
// The two-phase search treats U/D specially, so the same cube solved under a
// different choice of U/D (a whole-cube rotation) gives a different solution
// length; the shortest over all 24 rotations wins. A relabelling rotates the
// facelets and renames the colours by the same rotation, so the centres stay
// fixed and the result is an ordinary cube string. Solving the inverse cube
// explores yet another search tree; its solutions invert back.
//
// Pure: reads nothing but its arguments. Deterministic: fixed enumeration order.

import { Cube, FACES } from './cube.mjs';

// Facelet 3D data: for each of the 54 indices, [x,y,z] position and [nx,ny,nz] normal.
// From the net: U rows top->bottom = B->F, D rows = F->B, R cols = F->B, L cols = B->F,
// F cols = L->R, B cols = R->L; rows top->bottom = U->D (y +1 -> -1).
const FACELET = [];
{
  const defs = [
    ['U', [0, 1, 0], (r, c) => [c - 1, 1, r - 1]],
    ['R', [1, 0, 0], (r, c) => [1, 1 - r, 1 - c]],
    ['F', [0, 0, 1], (r, c) => [c - 1, 1 - r, 1]],
    ['D', [0, -1, 0], (r, c) => [c - 1, -1, 1 - r]],
    ['L', [-1, 0, 0], (r, c) => [-1, 1 - r, c - 1]],
    ['B', [0, 0, -1], (r, c) => [1 - c, 1 - r, -1]],
  ];
  for (let f = 0; f < 6; f++) {
    const [, n, pos] = defs[f];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) FACELET.push({ p: pos(r, c), n });
  }
}
const key = (p, n) => p.join(',') + '|' + n.join(',');
const BY_KEY = new Map(FACELET.map((fl, i) => [key(fl.p, fl.n), i]));

const matVec = (M, v) => [0, 1, 2].map((i) => M[i][0] * v[0] + M[i][1] * v[1] + M[i][2] * v[2]);
const det3 = (M) =>
  M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1]) -
  M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0]) +
  M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);

/** All 24 proper rotation matrices (signed permutation matrices, det +1), fixed order. */
export function rotations() {
  const out = [];
  const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  for (const p of perms) {
    for (const s0 of [1, -1]) for (const s1 of [1, -1]) for (const s2 of [1, -1]) {
      const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      M[0][p[0]] = s0; M[1][p[1]] = s1; M[2][p[2]] = s2;
      if (det3(M) === 1) out.push(M);
    }
  }
  return out;
}

/** Facelet permutation of a rotation: newStr[perm[i]] = oldStr[i]. */
export function faceletPerm(M) {
  const perm = new Array(54);
  for (let i = 0; i < 54; i++) {
    const p2 = matVec(M, FACELET[i].p);
    const n2 = matVec(M, FACELET[i].n);
    perm[i] = BY_KEY.get(key(p2, n2));
  }
  return perm;
}

export function rotateFacelets(s, perm) {
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[perm[i]] = s[i];
  return out.join('');
}

const NORMALS = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1] };
const BY_NORMAL = new Map(Object.entries(NORMALS).map(([k, v]) => [v.join(','), k]));

/**
 * Rotation data for M.
 * - relabel(cube): the cube with faces relabelled by M: rotate the facelets by M, then rename each colour
 *   X to the face X rotates to. Centres stay fixed, so the result parses as a normal cube string.
 * - remap: a move of face F in the relabelled frame is the move of face remap[F] (same power) in the
 *   original frame; remap[F] = the face whose colour rotates to F, i.e. M^-1(F).
 */
export function rotationData(M) {
  const perm = faceletPerm(M);
  const rename = {};
  const remap = {};
  for (const face of FACES) {
    const to = BY_NORMAL.get(matVec(M, NORMALS[face]).join(','));
    rename[face] = to;
    remap[to] = face;
  }
  const relabel = (cube) => {
    const s = cube.toFacelets();
    const rotated = rotateFacelets(s, perm);
    const renamed = Array.from(rotated, (ch) => rename[ch]).join('');
    return Cube.fromFacelets(renamed);
  };
  return { relabel, remap, perm, rename };
}

/** Moves in the relabelled frame as moves in the original frame (same power). */
export function mapMovesBack(moves, remap) {
  return moves.map((m) => {
    const face = FACES[(m / 3) | 0];
    const origFace = remap[face];
    return FACES.indexOf(origFace) * 3 + (m % 3);
  });
}

/** The inverse cube (cubie-level): C x Cinv and Cinv x C are solved. */
export function invertCube(cube) {
  const inv = new Cube();
  for (let i = 0; i < 8; i++) inv.cp[cube.cp[i]] = i;
  for (let i = 0; i < 8; i++) inv.co[cube.cp[i]] = (3 - cube.co[i]) % 3;
  for (let i = 0; i < 12; i++) inv.ep[cube.ep[i]] = i;
  for (let i = 0; i < 12; i++) inv.eo[cube.ep[i]] = (2 - cube.eo[i]) % 2;
  return inv;
}

/** Inverse of a move sequence: reversed, each move inverted (quarter <-> counter-quarter, half stays). */
export function invertMoves(moves) {
  return moves.slice().reverse().map((m) => ((m / 3) | 0) * 3 + (m % 3 === 0 ? 2 : m % 3 === 2 ? 0 : 1));
}
