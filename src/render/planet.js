import * as THREE from 'three/webgpu';
import {
  Fn, texture, positionLocal, normalize, atan, asin, vec2, vec3, float, fract, dFdx, dFdy, fwidth,
  select, PI, uniform, normalWorld, dot, smoothstep, mix, positionView, normalView, saturate, pow,
} from 'three/tsl';
import { PLANET_RADIUS, PLANET_POSITION } from '../config.js';

// Spherical (equirectangular) mapping computed from the object-space position.
// Because it uses positionLocal, the texture is glued to the planet when it rotates.
//   u = atan2(z, x) / 2pi + 0.5      longitude
//   v = asin(y) / pi + 0.5           latitude
export const sphUV = Fn(([p]) => {
  const n = normalize(p);
  const u = atan(n.z, n.x).div(PI.mul(2)).add(0.5);
  const v = asin(n.y).div(PI).add(0.5);
  return vec2(u, v);
});

// Sample an equirectangular texture at the spherical uv of the surface point.
// The problem at the seam: u jumps from 1 to 0 between two neighbouring pixels,
// so dFdx(u) is huge there and the GPU picks the smallest mip level, which draws a
// thin line of wrong colours. The fix: build a second u that has its jump on the
// opposite side of the planet, use the derivatives of whichever of the two is
// continuous at this pixel, and give them to the sampler as explicit gradients.
export function sphericalTexture(tex, position = positionLocal, fixSeam = true) {
  const uv = sphUV(position).toVar();
  if (!fixSeam) return texture(tex, uv); // plain sampling, only used to show the seam problem
  const u1 = uv.x;
  const u2 = fract(uv.x.add(0.5));
  const firstIsSmooth = fwidth(u1).lessThan(fwidth(u2));
  const dudx = select(firstIsSmooth, dFdx(u1), dFdx(u2));
  const dudy = select(firstIsSmooth, dFdy(u1), dFdy(u2));
  return texture(tex, uv).grad(vec2(dudx, dFdx(uv.y)), vec2(dudy, dFdy(uv.y)));
}

export function createPlanet(textures, sunDirection, { fixSeam = true } = {}) {
  const group = new THREE.Group();
  group.position.set(...PLANET_POSITION);

  const sun = uniform(sunDirection.clone());

  const material = new THREE.MeshStandardNodeMaterial();
  material.colorNode = sphericalTexture(textures.planet, positionLocal, fixSeam).rgb;
  material.roughnessNode = float(0.85);
  material.metalnessNode = float(0.0);
  // city lights on the night side: the part of the surface that does not face the star
  const facing = dot(normalWorld, sun);
  const night = float(1).sub(smoothstep(-0.08, 0.14, facing));
  material.emissiveNode = sphericalTexture(textures.planet_night, positionLocal, fixSeam).rgb.mul(night).mul(1.6);

  const body = new THREE.Mesh(new THREE.SphereGeometry(PLANET_RADIUS, 160, 80), material);
  group.add(body);

  // thin atmosphere: bright at the rim (fresnel), only on the side lit by the star
  const atmo = new THREE.MeshBasicNodeMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const viewDir = normalize(positionView.negate());
  const rim = pow(float(1).sub(saturate(dot(normalView, viewDir))), 3.0);
  const lit = smoothstep(-0.25, 0.35, dot(normalWorld, sun));
  atmo.colorNode = vec3(0.35, 0.6, 1.0).mul(rim).mul(lit).mul(1.3);
  atmo.opacityNode = float(1);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(PLANET_RADIUS * 1.045, 96, 48), atmo);
  group.add(shell);

  return {
    group,
    body,
    radius: PLANET_RADIUS,
    update(dt) { body.rotation.y += dt * 0.012; },
  };
}
