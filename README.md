# Sasquatch Simulator

A 3D browser game: goat-simulator chaos, but you are a terrifying, huggable Sasquatch loose in Pine Hollow. Super jumps, tree-smashing, camper yeeting, a dozen missions, 25 challenges, hats.

Live: https://sasquatchsimulator.pages.dev/

## Controls
| Key | Does |
| --- | --- |
| WASD, mouse | Move, look |
| Shift | Sprint (straight through trees) |
| Space | Jump, double jump. Hold C first for a mega leap |
| C | Belly slide at speed, Squatch Slam in mid-air |
| E / click | Talk, grab, throw / smash |
| F | Flip in the air, hug a held friend, flex |
| Q / R / T / G | Roar / go limp / dance / fart |
| Tab | Journal: missions, challenges, wardrobe, mutators |

Touch and gamepad are supported too. `?q=low` forces the light graphics mode, `?q=high` the full one.

## Code
Static site in `public/`, no build step. Everything visual and audible is generated in code; there are no model, texture or sound files.
- `js/main.js` game loop, camera, sky, scoring, missions flow
- `js/player.js` Sasquatch movement, abilities, animation, hats
- `js/creature.js` body builder: distance-field shapes to skinned mesh, plus shell fur
- `js/terrain.js` land, water, grass, trees, sky
- `js/world.js` places and props. New prop: add an entry to `CAT`, then call `this.prop(...)`
- `js/npc.js` campers and animals
- `js/missions.js` missions, challenges, mutators. New mission: add an entry to `MISSIONS`
- `js/audio.js` synthesised sound and music
- `vendor/` three.js 0.188 and Rapier 0.21, copied in so nothing loads from a CDN

## Deploy
Cloudflare Pages deploys every push to `main`. Framework preset: None. Build command: empty. Output directory: `public`.
