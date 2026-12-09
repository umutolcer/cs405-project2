import * as THREE from 'three/webgpu';
import { loadTextures } from './render/textures.js';
import { createSky } from './render/sky.js';
import { createSun } from './render/sun.js';
import { createPlanet } from './render/planet.js';
import { createShip } from './game/ship.js';
import { CAMERA_NEAR, CAMERA_FAR, PLANET_POSITION } from './config.js';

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

  const scene = new THREE.Scene();
  const sky = createSky(textures);
  const sun = createSun(textures);
  const params = new URLSearchParams(location.search);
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

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // temporary camera: it flies straight toward the planet (the ship comes in the next stage)
  let travelled = Number(params.get('at') ?? 0);
  let elapsed = 0;
  const demoSpeed = Number(params.get('demo') ?? 400);
  const look = new THREE.Vector3(...PLANET_POSITION);


  if (params.has('seamview')) { planet.update = () => {}; planet.body.rotation.y = Number(params.get('seamview')) || Math.PI / 2; } // turn the seam toward the camera
  const timer = new THREE.Timer();
  renderer.setAnimationLoop((now) => {
    timer.update(now);
    const dt = Math.min(timer.getDelta(), 0.1);
    elapsed += dt;
    ship.update(dt, elapsed, Math.sin(elapsed), 0.6 + 0.3 * Math.sin(elapsed * 0.7));
    if (params.has('at')) {
      // flying toward the planet (used for the seam comparison)
      travelled += demoSpeed * dt;
      camera.position.set(0, 0, -travelled);
      camera.lookAt(look);
    } else {
      // look at the ship from the side while it turns slowly
      const a = Number(params.get('angle') ?? elapsed * 0.4);
      camera.position.set(Math.sin(a) * 13, 3.5, Math.cos(a) * 13);
      camera.lookAt(0, 0, 0);
    }
    sky.update(camera);
    sun.update(camera);
    planet.update(dt);
    renderer.render(scene, camera);
  });
}

main().catch((error) => {
  console.error(error);
  showFatal(error.message ?? String(error));
});
