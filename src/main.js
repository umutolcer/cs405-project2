import * as THREE from 'three/webgpu';
import { loadTextures } from './render/textures.js';
import { createSky } from './render/sky.js';
import { createSun } from './render/sun.js';
import { createPlanet } from './render/planet.js';
import { Game } from './game/game.js';
import { Input } from './game/input.js';
import { CameraRig } from './camera/rig.js';
import { Flow } from './game/flow.js';
import { Hud } from './ui/hud.js';
import { Screens } from './ui/screens.js';
import { createPostProcessing } from './render/post.js';
import { CAMERA_NEAR, CAMERA_FAR } from './config.js';

const canvas = document.getElementById('game');

function showFatal(message) {
  const box = document.getElementById('fatal');
  box.hidden = false;
  box.textContent = message;
}

async function main() {
  if (!navigator.gpu) {
    showFatal('This browser has no WebGPU. Please use a current Chrome or Edge.');
    return;
  }

  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  await renderer.init();

  const textures = await loadTextures(renderer);
  const params = new URLSearchParams(location.search);

  const scene = new THREE.Scene();
  const sky = createSky(textures);
  const sun = createSun(textures);
  // ?seam=naive draws the planet without the seam fix, to compare (see the report)
  const planet = createPlanet(textures, sun.direction, { fixSeam: params.get('seam') !== 'naive' });
  scene.add(sky.mesh, sun.sprite, sun.light, sun.fill, sun.ambient, planet.group);

  // the sky texture also lights the metal parts of the ship (environment map)
  const env = textures.sky.clone();
  env.mapping = THREE.EquirectangularReflectionMapping;
  env.needsUpdate = true;
  scene.environment = env;
  scene.environmentIntensity = 1.2;

  const game = new Game(scene, textures);
  const { flight } = game;
  window.game = game; // handle for the browser console (debugging and the demo)

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, CAMERA_NEAR, CAMERA_FAR);
  const input = new Input();
  input.attachMouse(canvas);
  const rig = new CameraRig(camera);

  // debug: ?start=7400 puts the ship near the planet, ?seamview=1.0 turns the planet to a given angle
  const startZ = Number(params.get('start') ?? 0);
  game.reset(startZ);
  if (params.has('seamview')) { planet.update = () => {}; planet.body.rotation.y = Number(params.get('seamview')) || Math.PI / 2; }
  rig.snap(game.flight.position, game.flight.velocity);

  // bloom, vignette and the red hit flash; ?post=off draws the plain scene
  const post = params.get('post') === 'off' ? null : createPostProcessing(renderer, scene, camera);
  const hud = new Hud(document.getElementById('hud'));
  const screens = new Screens(document.getElementById('overlay'));
  const flow = new Flow({ game, rig, camera, input, hud, screens, startZ });
  window.flow = flow;
  if (params.has('autostart')) flow.restart();

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const timer = new THREE.Timer();
  renderer.setAnimationLoop((now) => {
    timer.update(now);
    const dt = Math.min(timer.getDelta(), 0.1);

    flow.update(dt);

    // the field of view opens a little with speed
    camera.fov = 60 + 10 * game.flight.throttle;
    camera.updateProjectionMatrix();

    sky.update(camera);
    sun.update(camera);
    planet.update(dt);
    if (post) {
      if (game.events.some((e) => e.type === 'hit')) post.hit();
      post.update(dt, game.flight.throttle);
      post.render();
    } else renderer.render(scene, camera);
    input.endFrame();
  });
}

main().catch((error) => {
  console.error(error);
  showFatal(error.message ?? String(error));
});
