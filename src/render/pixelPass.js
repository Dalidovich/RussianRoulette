import * as THREE from 'three';

const vertexShader = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const fragmentShader = `
uniform sampler2D tDiffuse;
uniform vec2 uResolution;
uniform float uLevels;
uniform float uRed;
uniform float uWhite;
uniform float uDark;
uniform float uTime;
uniform float uGlitch;
varying vec2 vUv;

float hash(float n) {
  return fract(sin(n) * 43758.5453);
}

float bayer(vec2 p) {
  int x = int(mod(p.x, 4.0));
  int y = int(mod(p.y, 4.0));
  int i = x + y * 4;
  float m[16];
  m[0]=0.0; m[1]=8.0; m[2]=2.0; m[3]=10.0;
  m[4]=12.0; m[5]=4.0; m[6]=14.0; m[7]=6.0;
  m[8]=3.0; m[9]=11.0; m[10]=1.0; m[11]=9.0;
  m[12]=15.0; m[13]=7.0; m[14]=13.0; m[15]=5.0;
  for (int k = 0; k < 16; k++) { if (k == i) return m[k] / 16.0 - 0.5; }
  return 0.0;
}

void main() {
  vec2 uv = vUv;
  float slice = floor(uv.y * 24.0);
  float tick = floor(uTime * 12.0);
  float tear = step(1.0 - uGlitch * 0.35, hash(slice * 7.13 + tick));
  uv.x += tear * (hash(slice + tick * 3.1) - 0.5) * 0.08 * uGlitch;
  vec2 px = floor(uv * uResolution);
  float split = uGlitch * 0.006 * (0.5 + tear);
  vec3 col = vec3(
    texture2D(tDiffuse, uv + vec2(split, 0.0)).r,
    texture2D(tDiffuse, uv).g,
    texture2D(tDiffuse, uv - vec2(split, 0.0)).b
  );
  vec2 c = vUv - 0.5;
  float vig = smoothstep(0.85, 0.25, length(c * vec2(1.1, 1.0)));
  float vigTop = smoothstep(0.85, 0.3, length(c * vec2(1.1, c.y > 0.0 ? 0.7 : 1.0)));
  col *= mix(0.45, 1.0, vigTop);
  col = mix(col, vec3(0.55, 0.02, 0.02) + col * 0.4, uRed * (0.6 + 0.4 * (1.0 - vig)));
  col = mix(col, vec3(1.0, 0.95, 0.85), uWhite);
  col *= 1.0 - uDark;
  float d = bayer(px) / uLevels;
  col = floor((col + d) * uLevels + 0.5) / uLevels;
  float scan = mod(px.y, 2.0) < 1.0 ? 1.0 : 0.94;
  col *= scan;
  gl_FragColor = vec4(col, 1.0);
}`;

export class PixelPass {
  constructor(renderer) {
    this.renderer = renderer;
    this.target = new THREE.WebGLRenderTarget(320, 180, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
    });
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: this.target.texture },
        uResolution: { value: new THREE.Vector2(320, 180) },
        uLevels: { value: 7 },
        uRed: { value: 0 },
        uWhite: { value: 0 },
        uDark: { value: 0 },
        uTime: { value: 0 },
        uGlitch: { value: 0 },
      },
      vertexShader,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
    });
    this.quadScene = new THREE.Scene();
    this.quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material));
  }

  setSize(width, height) {
    const targetHeight = 240;
    const scale = Math.max(1, Math.round(height / targetHeight));
    const w = Math.ceil(width / scale);
    const h = Math.ceil(height / scale);
    this.target.setSize(w, h);
    this.material.uniforms.uResolution.value.set(w, h);
    return { w, h };
  }

  get uniforms() {
    return this.material.uniforms;
  }

  render(scene, camera) {
    this.renderer.setRenderTarget(this.target);
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.quadScene, this.quadCamera);
  }
}
