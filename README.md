[![make.fun](https://make.fun/badge/rubiks-cube-solver-01-run-20261206.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/genmanera/makefun-rubiks-cube-solver/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/genmanera/makefun-rubiks-cube-solver/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206)

# Rubik's Cube solver

Entry for make.fun's [Build the best Rubik's Cube solver, 6 December 2026](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206) bounty ($150 USDC, 50 paid places).

One program (`main.ts`, Node 22, no dependencies) answers 10 scrambled 3x3x3 cubes with a move string each, as short as it can find in the half-turn metric. It is Herbert Kociemba's two-phase algorithm as the kit's baseline implements it (`twophase.mjs`, cubejs 1.3.2, MIT — see NOTICE), searched harder than the baseline in three ways, all deterministic (node budgets, never the wall clock):

1. every one of the 24 whole-cube relabellings is scanned for a first solution, and the shortest wins (the search treats U/D specially, so a different U/D finds a different length);
2. the search then keeps going in the best relabelling for shorter solutions, capped at phase-1 depth 12, where the useful solutions live;
3. the inverse cube is searched the same way, and its solutions invert back (the inverse explores a different tree and often finds a shorter solution than the cube itself).

## Results

| | Practice set (10 cubes) |
|---|---|
| This solver | **701,533** (solutions 16–20 moves, mean 19.1) |
| House baseline two-phase 1.0.0 | 585,405 (solutions 20–22 moves) |

Run locally on the practice set:

```sh
mkdir -p out && MAKEFUN_INPUT_DIR=<kit>/practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
```

About 20 seconds for the 10 cubes, well inside the 60-second wall budget; two runs write byte-identical outputs.
