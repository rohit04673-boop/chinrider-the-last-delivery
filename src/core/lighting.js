import * as THREE from 'three';

export const TIME_PRESETS = {
  day: {
    id: 'day',
    label: 'Day',
    skyTop: 0x2f69a8,
    skyMid: 0x89b7de,
    skyBottom: 0xdce9f2,
    sunColor: 0xfff3dc,
    sunIntensity: 2.8,
    sunPos: [95, 130, 75],
    hemiSky: 0xd8ecff,
    hemiGround: 0x564f47,
    hemiIntensity: 1.25,
    fogColor: 0xc2d5e5,
    fogNear: 75,
    fogFar: 320,
    exposure: 1.05,
    emissiveBoost: 0.15,
    streetLights: 0.0,
    headlightIntensity: 0.4
  },
  evening: {
    id: 'evening',
    label: 'Evening',
    skyTop: 0x2d4166,
    skyMid: 0x7c7b96,
    skyBottom: 0xd8a88d,
    sunColor: 0xffd2a6,
    sunIntensity: 2.2,
    sunPos: [-110, 62, 60],
    hemiSky: 0xbcc7e6,
    hemiGround: 0x453b3a,
    hemiIntensity: 0.95,
    fogColor: 0x8a7d8a,
    fogNear: 60,
    fogFar: 280,
    exposure: 1.08,
    emissiveBoost: 0.65,
    streetLights: 0.65,
    headlightIntensity: 1.6
  },
  sunset: {
    id: 'sunset',
    label: 'Sunset',
    skyTop: 0x1b2342,
    skyMid: 0x7b3e4f,
    skyBottom: 0xf19c5d,
    sunColor: 0xffa65c,
    sunIntensity: 2.75,
    sunPos: [-130, 34, -85],
    hemiSky: 0xffb88c,
    hemiGround: 0x332628,
    hemiIntensity: 0.95,
    fogColor: 0x7e4c4f,
    fogNear: 52,
    fogFar: 265,
    exposure: 1.12,
    emissiveBoost: 1.05,
    streetLights: 1.0,
    headlightIntensity: 2.8
  },
  night: {
    id: 'night',
    label: 'Night',
    skyTop: 0x050914,
    skyMid: 0x101c33,
    skyBottom: 0x232d45,
    sunColor: 0x9ec0f2,
    sunIntensity: 1.25,
    sunPos: [80, 110, -70],
    hemiSky: 0x526d9e,
    hemiGround: 0x26222c,
    hemiIntensity: 0.92,
    fogColor: 0x161f33,
    fogNear: 46,
    fogFar: 255,
    exposure: 1.32,
    emissiveBoost: 1.85,
    streetLights: 1.75,
    headlightIntensity: 5.5
  }
};

export class LightingManager {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.currentPreset = 'sunset';

    // Sky Dome Shader
    this.skyUniforms = {
      uTopColor: { value: new THREE.Color(0x1b2342) },
      uMidColor: { value: new THREE.Color(0x7b3e4f) },
      uBottomColor: { value: new THREE.Color(0xf19c5d) },
      uSunDir: { value: new THREE.Vector3(-0.7, 0.2, -0.5).normalize() },
      uSunColor: { value: new THREE.Color(0xffb86b) },
      uTime: { value: 0 }
    };

    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uBottomColor;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform float uTime;
        varying vec3 vWorldPosition;
        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash(i);
          float b = hash(i + vec2(1.0, 0.0));
          float c = hash(i + vec2(0.0, 1.0));
          float d = hash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        void main() {
          vec3 dir = normalize(vWorldPosition);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(uBottomColor, uMidColor, smoothstep(0.0, 0.28, h));
          col = mix(col, uTopColor, smoothstep(0.22, 0.85, h));

          // Sun disk & atmospheric glow
          float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
          col += uSunColor * pow(sunDot, 12.0) * 0.42;
          col += vec3(1.0, 0.95, 0.85) * smoothstep(0.996, 0.9992, sunDot) * 1.1;

          // Subtle drifting clouds
          if (dir.y > 0.04) {
            vec2 uv = dir.xz / (dir.y + 0.18) * 1.35 + vec2(uTime * 0.008, uTime * 0.003);
            float cl = noise(uv * 2.2) * 0.6 + noise(uv * 4.5) * 0.4;
            float cloudMask = smoothstep(0.56, 0.82, cl) * smoothstep(0.04, 0.25, dir.y);
            vec3 cloudCol = mix(uMidColor * 1.15, uSunColor * 1.05, pow(sunDot, 2.0) * 0.7);
            col = mix(col, cloudCol, cloudMask * 0.42);
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    this.skyDome = new THREE.Mesh(new THREE.SphereGeometry(380, 32, 20), skyMat);
    this.scene.add(this.skyDome);

    // Hemisphere bounce light
    this.hemiLight = new THREE.HemisphereLight(0xffb88c, 0x332628, 0.95);
    this.scene.add(this.hemiLight);

    // Opposite fill/bounce directional light so shadowed walls aren't flat
    this.fillLight = new THREE.DirectionalLight(0x88a8dc, 0.62);
    this.fillLight.position.set(80, 45, 90);
    this.scene.add(this.fillLight);

    // Key sun/moon directional light
    this.sunLight = new THREE.DirectionalLight(0xffa65c, 2.75);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 260;
    const d = 62;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.04;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Volumetric exponential atmospheric fog
    this.scene.fog = new THREE.FogExp2(0x7e4c4f, 0.0046);

    // Procedural PMREM Environment Map for realistic PBR metal/glass/visor reflections
    try {
      this.pmrem = new THREE.PMREMGenerator(this.renderer);
      this.pmrem.compileEquirectangularShader();
      this._envRT = null;
    } catch {}

    this.emissiveMaterials = [];
    this.streetLampMaterials = [];
    this.streetLampPools = [];

    this.applyPreset('sunset');
  }

  _updateEnvMap(preset) {
    if (!this.pmrem) return;
    const envScene = new THREE.Scene();
    const g = new THREE.SphereGeometry(20, 16, 12);
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        uTop: { value: new THREE.Color(preset.skyTop) },
        uMid: { value: new THREE.Color(preset.skyMid) },
        uBot: { value: new THREE.Color(preset.skyBottom) }
      },
      vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 uTop, uMid, uBot; varying vec3 vP; void main(){ float h = clamp(normalize(vP).y*0.5+0.5, 0.0, 1.0); vec3 c = mix(uBot, uMid, smoothstep(0.0, 0.55, h)); c = mix(c, uTop, smoothstep(0.45, 1.0, h)); gl_FragColor = vec4(c, 1.0); }`
    });
    envScene.add(new THREE.Mesh(g, m));
    if (this._envRT) this._envRT.dispose();
    this._envRT = this.pmrem.fromScene(envScene, 0.04);
    this.scene.environment = this._envRT.texture;
    g.dispose();
    m.dispose();
  }

  registerBuildingMaterial(mat) {
    this.emissiveMaterials.push(mat);
  }

  registerStreetLamp(bulbMat, poolMat) {
    if (bulbMat) this.streetLampMaterials.push(bulbMat);
    if (poolMat) this.streetLampPools.push(poolMat);
  }

  applyPreset(id) {
    const p = TIME_PRESETS[id] || TIME_PRESETS.sunset;
    this.currentPreset = p.id;

    this.skyUniforms.uTopColor.value.setHex(p.skyTop);
    this.skyUniforms.uMidColor.value.setHex(p.skyMid);
    this.skyUniforms.uBottomColor.value.setHex(p.skyBottom);
    this.skyUniforms.uSunColor.value.setHex(p.sunColor);
    this.skyUniforms.uSunDir.value.set(p.sunPos[0], p.sunPos[1], p.sunPos[2]).normalize();

    this.hemiLight.color.setHex(p.hemiSky);
    this.hemiLight.groundColor.setHex(p.hemiGround);
    this.hemiLight.intensity = p.hemiIntensity;

    this.fillLight.color.setHex(p.id === 'sunset' ? 0x7a96c4 : p.id === 'night' ? 0x4b6a9c : 0xc5d8f0);
    this.fillLight.intensity = p.id === 'night' ? 0.55 : 0.68;

    this.sunLight.color.setHex(p.sunColor);
    this.sunLight.intensity = p.sunIntensity;
    this.sunOffset = new THREE.Vector3(p.sunPos[0] * 0.5, p.sunPos[1] * 0.65, p.sunPos[2] * 0.5);

    this.scene.fog.color.setHex(p.fogColor);
    this.scene.fog.density = p.id === 'day' ? 0.0034 : p.id === 'evening' ? 0.0044 : p.id === 'sunset' ? 0.0046 : 0.0052;
    this.scene.background = new THREE.Color(p.fogColor);

    this.renderer.toneMappingExposure = p.exposure;
    this._updateEnvMap(p);

    for (const m of this.emissiveMaterials) {
      m.emissiveIntensity = p.emissiveBoost;
    }
    for (const m of this.streetLampMaterials) {
      m.emissiveIntensity = p.streetLights * 2.2;
    }
    for (const m of this.streetLampPools) {
      m.opacity = p.streetLights * 0.24;
    }
  }

  update(dt, focusPos) {
    this.skyUniforms.uTime.value += dt;
    if (focusPos && this.sunOffset) {
      this.sunLight.position.set(
        focusPos.x + this.sunOffset.x,
        this.sunOffset.y,
        focusPos.z + this.sunOffset.z
      );
      this.sunLight.target.position.set(focusPos.x, 0, focusPos.z);
      this.skyDome.position.set(focusPos.x, 0, focusPos.z);
    }
  }

  getPreset() {
    return TIME_PRESETS[this.currentPreset] || TIME_PRESETS.sunset;
  }

  setShadowQuality(enabled, mapSize) {
    this.sunLight.castShadow = enabled;
    if (enabled && this.sunLight.shadow.mapSize.x !== mapSize) {
      this.sunLight.shadow.mapSize.set(mapSize, mapSize);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    }
  }
}
