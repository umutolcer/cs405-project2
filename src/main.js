import * as THREE from 'three/webgpu';
import { loadTextures } from './render/textures.js';
import { createSky } from './render/sky.js';
import { createSun } from './render/sun.js';
import { createPlanet } from './render/planet.js';
import { createShip } from './game/ship.js';
import { Flight } from './game/flight.js';
import { Input } from './game/input.js';
import { CameraRig } from './camera/rig.js';
import {
  CAMERA_NEAR, CAMERA_FAR, PLANET_POSITION, WIN_RADIUS,
} from './config.js';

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

  const ship = createShip(textures);
  scene.add(ship.root);

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, CAMERA_NEAR, CAMERA_FAR);
  const input = new Input();
  const flight = new Flight();
  const rig = new CameraRig(camera);

  // debug: ?start=7400 puts the ship near the planet, ?seamview=1.0 turns the planet to a given angle
  flight.reset(Number(params.get('start') ?? 0));
  if (params.has('seamview')) { planet.update = () => {}; planet.body.rotation.y = Number(params.get('seamview')) || Math.PI / 2; }
  rig.snap(flight.position, flight.velocity);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const planetCenter = new THREE.Vector3(...PLANET_POSITION);
  let elapsed = 0;
  let arrived = false;

  const timer = new THREE.Timer();
  renderer.setAnimationLoop((now) => {
    timer.update(now);
    const dt = Math.min(timer.getDelta(), 0.1);
    elapsed += dt;

    flight.update(dt, input);
    ship.root.position.copy(flight.position);
    ship.lean(dt, flight.steerX, flight.steerY);
    ship.update(dt, elapsed, flight.steerX, 0.35 + 0.65 * flight.throttle);

    // the field of view opens a little with speed
    camera.fov = 60 + 10 * flight.throttle;
    camera.updateProjectionMatrix();
    rig.update(dt, flight.position, flight.velocity);

    if (!arrived && flight.position.distanceTo(planetCenter) < WIN_RADIUS) {
      arrived = true;
      console.log('arrived at the planet after', elapsed.toFixed(1), 's');
    }

    sky.update(camera);
    sun.update(camera);
    planet.update(dt);
    renderer.render(scene, camera);
    input.endFrame();
  });
}

main().catch((error) => {
  console.error(error);
  showFatal(error.message ?? String(error));
});
