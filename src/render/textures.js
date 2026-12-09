import * as THREE from 'three/webgpu';

// Colour maps hold colours that a person sees, so they are stored as sRGB and the
// GPU converts them to linear light when they are sampled.
// Data maps (normal, roughness/metalness) hold numbers, so they stay linear.
const COLOR = ['planet', 'planet_night', 'sky', 'asteroid_color', 'hull_color', 'hull_emissive', 'glow', 'explosion'];
const DATA = ['asteroid_normal', 'hull_normal', 'hull_orm'];

const FILES = {
  planet: 'planet.jpg',
  planet_night: 'planet_night.jpg',
  sky: 'sky.jpg',
  asteroid_color: 'asteroid_color.jpg',
  asteroid_normal: 'asteroid_normal.png',
  hull_color: 'hull_color.jpg',
  hull_normal: 'hull_normal.png',
  hull_orm: 'hull_orm.png',
  hull_emissive: 'hull_emissive.jpg',
  glow: 'glow.png',
  explosion: 'explosion.png',
};

export async function loadTextures(renderer) {
  const loader = new THREE.TextureLoader();
  const base = `${import.meta.env.BASE_URL}textures/`;
  const maxAniso = renderer.getMaxAnisotropy ? renderer.getMaxAnisotropy() : 8;
  const out = {};
  await Promise.all(Object.entries(FILES).map(async ([name, file]) => {
    const tex = await loader.loadAsync(base + file);
    tex.colorSpace = COLOR.includes(name) ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    // mipmaps: the textures of far objects (asteroids, planet) are minified a lot
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = Math.min(8, maxAniso);
    if (name.startsWith('asteroid') || name.startsWith('hull')) {
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    }
    if (name.startsWith('planet') || name === 'sky') {
      // equirectangular maps must wrap in u, otherwise the filter does not blend the
      // last column with the first one and a thin step shows at the seam
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
    }
    out[name] = tex;
  }));
  if (!DATA.every((n) => out[n].colorSpace === THREE.NoColorSpace)) throw new Error('data map in a colour space');
  return out;
}
