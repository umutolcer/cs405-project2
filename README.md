# Space Racer

CS405 Project 2: a 3D space-racer game made with **Three.js r187 (0.187.0), WebGPURenderer and TSL**.
You fly a spaceship to a target planet, shoot the asteroids on the way and try to arrive with at least one of your three lives left.

- GitHub repository: https://github.com/umutolcer/cs405-project2 (private)
- Report: `report.pdf` (screenshots of every part are in `screenshots/`)

## How to run

You need Node.js 20.19 or newer and a current Chrome or Edge (WebGPU).

```bash
npm install
npm run dev
```

Vite opens `http://localhost:5173/`. Click the page once if the keys do not react, then press **Enter**.

Other commands:

```bash
npm test             # unit tests: Bezier curves, collision tests, flight, intro path
npm run build        # production build into dist/
npm run textures     # draws all textures again (they are already in public/textures)
```

Debug options in the address (all optional):

| Address | Effect |
| --- | --- |
| `?autostart=1` | skip the start screen and play the intro |
| `?start=7000` | start the run 7000 m down the route (near the planet) |
| `?seam=naive` | draw the planet **without** the seam fix (see the report) |
| `?seamview=2.2` | freeze the planet at a rotation angle, to look at the texture seam |
| `?post=off` | draw without post-processing |

`window.game` and `window.flow` are available in the browser console.

## Controls

| Key | Action |
| --- | --- |
| Enter | start (start screen), skip the intro, restart after the game ended |
| A D or left / right arrow | steer left / right |
| Up / Down arrow | steer up / down |
| W / S | faster / slower. The speed stays between 45 and 120 m/s, the ship cannot stop |
| Space | fire the laser (limited fire rate, about 6 shots per second) |
| C | switch between chase view and cockpit view (animated along a Bezier curve) |
| P | pause |
| G | God mode: the game stops and a free camera is detached. Mouse drag = look, W A S D = move, Q / E = down / up, Shift = faster. G again flies the camera back along a Bezier curve and continues the game |
| R | restart without reloading the page |

## Rules

Reach the sphere around the planet (1.5 times its radius). Each asteroid you shoot gives one point. An asteroid that hits the ship costs one life and is destroyed; the ship blinks and cannot be hurt for 2 seconds. With no lives left the game is over. A full run takes about 100 seconds at the default speed (about 63 s at full speed, about 167 s at minimum speed).

## Techniques and where they are

| ID | Technique | Code | Where you see it in the game |
| --- | --- | --- | --- |
| G1 | Ship, controls, speed limits | `src/game/flight.js` (`Flight.update`), `src/game/input.js`, controls text in `src/ui/screens.js` | start screen, W / S change the speed shown in the HUD |
| G2 | Target planet, win sphere | `src/render/planet.js` (`createPlanet`), `src/game/game.js` (`distanceToTarget`, `update`) | planet ahead from the start, it grows; win screen |
| G3 | 56 asteroids, different size / shape / colour, tumbling, drifting | `src/game/asteroids.js` (`Asteroids.reset`, `update`) | along the route |
| G4 | Laser, fire rate, explosion with fragments | `src/game/laser.js`, `src/game/particles.js` (`explode`), `src/math/collision.js` (`segmentSphere`) | Space |
| G5 | Collision, three lives, 2 s invulnerability with blinking | `src/game/game.js` (`collideShip`, `updateBlink`), `src/math/collision.js` (`sphereSphere`) | fly into a rock |
| G6, G7 | Score, HUD (lives, score, distance) | `src/game/game.js`, `src/ui/hud.js` | top corners |
| G8 | Game states start / intro / playing / paused / God / game over / win, restart | `src/game/flow.js` (`Flow`), `src/ui/screens.js` | Enter, P, G, R |
| T1 | UV mapped textures on ship and asteroids, sRGB for colour maps, linear for data maps | `src/render/textures.js` (`loadTextures`), `src/render/materials.js` (`hullMaterial`), `src/game/asteroids.js` | ship hull, rocks |
| T2 | Planet: equirectangular texture, spherical mapping from the object-space position in TSL, seam handling | `src/render/planet.js` (`sphUV`, `sphericalTexture`) | planet; try `?seam=naive&seamview=2.2&start=6800` |
| T3 | Sky sphere with stars and nebula, centred on the camera, no depth write | `src/render/sky.js` | background |
| T4 | Normal maps (craters on the rocks, panel grooves on the hull) | `src/game/asteroids.js` (`normalMap`), `src/render/materials.js` | rocks close to the ship |
| T5 | Mipmaps and anisotropic filtering on all textures | `src/render/textures.js` | far planet and rocks without sparkling |
| T6 | Textures that are not base colour: emissive map (ship lights), roughness / metalness map, alpha (laser head, explosion, glow sprites), emissive night lights of the planet | `src/render/materials.js`, `src/game/laser.js`, `src/game/particles.js`, `src/render/planet.js` | ship windows, explosions, city lights on the night side |
| S1 | Ship scene graph, 6 levels (ship, hull, wing, engine, flame, glow) with animated wings, engine rings and flames | `src/game/ship.js` (`createShip`, `update`, `lean`) | the ship |
| S2 | All game camera motion on cubic Beziers that I evaluate myself: (a) intro fly-in, piecewise, C1; (b) chase camera, position and look-at trail the ship; (c) cockpit view switch in the ship's local frame | `src/math/bezier.js`, `src/camera/intro.js`, `src/camera/rig.js` | intro, normal flight, C |
| S3 | Star as the light (directional light + sun sprite), PBR material, day / night boundary on the planet | `src/render/sun.js`, `src/render/planet.js`, `src/render/materials.js` | planet terminator |
| S4 | God mode: game clock stopped, free camera written by me, flight back along a Bezier | `src/camera/god.js`, `src/game/flow.js` (`enterGod`) | G |
| Extra 1 | Instancing: asteroids as one `InstancedMesh` with a per-instance attribute read in TSL; also the dust streaks and the rock fragments | `src/game/asteroids.js`, `src/game/dust.js`, `src/game/particles.js` | whole game |
| Extra 2 | Particle effects: explosions, sparks, fragments, engine exhaust | `src/game/particles.js` | shoot a rock |
| Extra 3 | Multi-pass post-processing: scene pass, bloom, vignette that grows with speed, red flash on a hit | `src/render/post.js` | lasers glow, red screen on a hit |
| Extra 4 | Environment mapping: the sky reflects in the cockpit glass and the hull | `src/main.js` (`scene.environment`), `src/render/materials.js` | ship from outside |

Written in TSL: the spherical mapping and the seam fix (`src/render/planet.js`), the atmosphere and the night lights of the planet, the flame and laser gradients, the per-instance rock colours and the post-processing chain.

## Project layout

```text
index.html, src/style.css      page, HUD and screen styles
src/main.js                    start-up, render loop
src/config.js                  all numbers of the game in one place
src/math/                      bezier.js (curves), collision.js (sphere tests)
src/game/                      game rules: flight, ship, asteroids, laser, particles, dust, flow (states)
src/camera/                    intro path, chase / cockpit rig, God camera
src/render/                    textures, materials, sky, sun, planet, post-processing
src/ui/                        HUD and screens
tools/make-textures.mjs        draws every texture with noise functions
public/textures/               the generated textures
tests/                         unit tests
screenshots/                   pictures used in the report
```

## Assets

All textures are generated by `tools/make-textures.mjs` (noise functions and drawing code written for this project), so no outside images or models are used and nothing needs a licence. The ship and the rocks are built from Three.js geometries in code.

| File | Content |
| --- | --- |
| `planet.jpg`, `planet_night.jpg` | planet colour map and city lights (equirectangular) |
| `sky.jpg` | stars and nebula (equirectangular) |
| `asteroid_color.jpg`, `asteroid_normal.png` | rock colour and crater normal map (tileable) |
| `hull_color.jpg`, `hull_normal.png`, `hull_orm.png`, `hull_emissive.jpg` | ship panels: colour, normal, occlusion / roughness / metalness, lights |
| `glow.png`, `explosion.png` | sprites with alpha |

Libraries: three 0.187.0 (MIT) and Vite (MIT) to run the game; jpeg-js and pngjs (development only, for the texture script).

## Reused code

None. I did not start from the lab code or the Week 9 race game; the game, the curve code, the collision tests and the cameras are written for this project.
