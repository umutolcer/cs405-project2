import * as THREE from 'three/webgpu';
import {
  pass, uniform, vec3, float, screenUV, length, smoothstep, mix,
} from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';

// Post-processing (several passes):
//   1. the scene is drawn into a texture (pass)
//   2. bloom: the bright parts (lasers, flames, explosions, the sun) are blurred and added back
//   3. a vignette that gets stronger with speed, and a red flash when the ship is hit
// The three effects are TSL nodes, combined in one output node.
export function createPostProcessing(renderer, scene, camera) {
  const pipeline = new THREE.RenderPipeline(renderer);

  const scenePass = pass(scene, camera);
  const sceneColor = scenePass.getTextureNode('output');

  const bloomPass = bloom(sceneColor, 0.55, 0.45, 0.82); // strength, radius, threshold
  const glowing = sceneColor.add(bloomPass);

  const flash = uniform(0);    // 1 right after a hit, fades to 0
  const speed = uniform(0);    // 0 at minimum speed, 1 at maximum speed

  // distance from the middle of the screen: 0 in the centre, about 0.7 in the corners
  const edge = length(screenUV.sub(0.5));
  const vignette = smoothstep(0.28, 0.78, edge);
  const darkened = glowing.rgb.mul(float(1).sub(vignette.mul(float(0.25).add(speed.mul(0.3)))));
  const red = vec3(1.0, 0.08, 0.05);
  const hit = mix(darkened, red, vignette.mul(flash).mul(0.75));
  pipeline.outputNode = hit.add(red.mul(flash.mul(0.08)));

  return {
    pipeline,
    render() { pipeline.render(); },
    hit() { flash.value = 1; },
    update(dt, throttle) {
      flash.value = Math.max(0, flash.value - dt * 1.8);
      speed.value = throttle;
    },
  };
}
