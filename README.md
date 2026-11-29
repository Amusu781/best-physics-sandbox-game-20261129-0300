# Crumbleworks — a physics sandbox in the workshop yard

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Amusu781/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Amusu781/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Build with beams, balls, wheels, ropes and springs in a workshop yard, then
smash it, roll it, and fly it through seven challenges — bridge a ditch for
the cart, stack a tower to the line, wreck the fortress with three bombs,
guide a falling egg into its nest, race a wind-blown vehicle to the flag,
shelter the lantern through the quake, and free-build with the whole yard.

The game runs from static files under `game/` with no network requests and
no build step: serve it (`node serve.ts`) and open http://localhost:8080.
Its physics engine is written from scratch in plain JavaScript — gravity,
circles and rectangles, collisions, joints that snap under strain, bombs,
fans and magnets — and its sounds are synthesised with WebAudio.
