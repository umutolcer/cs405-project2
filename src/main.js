import * as THREE from 'three/webgpu';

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

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x02030a);

  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 1, 30000);
  camera.position.set(0, 2, 8);

  // placeholder object, replaced by the real scene in the next stages
  const cube = new THREE.Mesh(
    new THREE.BoxGeometry(2, 2, 2),
    new THREE.MeshNormalMaterial(),
  );
  scene.add(cube);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  const timer = new THREE.Timer();
  renderer.setAnimationLoop((now) => {
    timer.update(now);
    const dt = Math.min(timer.getDelta(), 0.1);
    cube.rotation.y += dt;
    renderer.render(scene, camera);
  });
}

main().catch((error) => {
  console.error(error);
  showFatal(error.message ?? String(error));
});
