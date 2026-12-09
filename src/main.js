import * as THREE from 'three/webgpu';
import { loadTextures } from './render/textures.js';
import { createSky } from './render/sky.js';
import { createSun } from './render/sun.js';
import { createPlanet } from './render/planet.js';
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
  scene.add(sky.mesh, sun.sprite, sun.light, sun.ambient, planet.group);

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, CAMERA_NEAR, CAMERA_FAR);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  // temporary camera: it flies straight toward the planet (the ship comes in the next stage)
  let travelled = Number(params.get('at') ?? 0);
  const demoSpeed = Number(params.get('demo') ?? 400);
  const look = new THREE.Vector3(...PLANET_POSITION);


  if (params.has('seamview')) { planet.update = () => {}; planet.body.rotation.y = Number(params.get('seamview')) || Math.PI / 2; } // turn the seam toward the camera
  const timer = new THREE.Timer();
  renderer.setAnimationLoop((now) => {
    timer.update(now);
    const dt = Math.min(timer.getDelta(), 0.1);
    travelled += demoSpeed * dt;
    camera.position.set(0, 0, -travelled);
    camera.lookAt(look);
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
