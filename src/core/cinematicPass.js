import * as THREE from 'three';

// Custom cinematic film pass: color grading (warm highlights, cool shadows),
// subtle vignette, radial speed motion blur, and ultra-fine anti-banding grain.
export const CinematicGradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uSpeedBlur: { value: 0 },
    uVignette: { value: 0.30 },
    uExposure: { value: 1.03 },
    uSaturation: { value: 1.04 },
    uContrast: { value: 1.06 },
    uShadowTint: { value: new THREE.Color(0.94, 0.97, 1.03) },
    uHighlightTint: { value: new THREE.Color(1.04, 1.01, 0.96) }
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uSpeedBlur;
    uniform float uVignette;
    uniform float uExposure;
    uniform float uSaturation;
    uniform float uContrast;
    uniform vec3 uShadowTint;
    uniform vec3 uHighlightTint;
    varying vec2 vUv;

    float rand(vec2 co) {
      return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 center = vUv - 0.5;
      float dist = length(center);

      // Subtle radial motion blur proportional to motorcycle speed
      vec3 col = texture2D(tDiffuse, vUv).rgb;
      if (uSpeedBlur > 0.01) {
        vec2 dir = center * uSpeedBlur * 0.022 * smoothstep(0.18, 0.72, dist);
        vec3 acc = col;
        acc += texture2D(tDiffuse, vUv - dir * 1.0).rgb;
        acc += texture2D(tDiffuse, vUv - dir * 2.0).rgb;
        acc += texture2D(tDiffuse, vUv - dir * 3.0).rgb;
        col = acc * 0.25;
      }

      // Exposure & contrast S-curve
      col *= uExposure;
      col = (col - 0.5) * uContrast + 0.5;
      col = max(col, vec3(0.0));

      // Split-tone cinematic color grading (cool shadows, warm highlights)
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      vec3 tint = mix(uShadowTint, uHighlightTint, smoothstep(0.15, 0.85, luma));
      col *= tint;

      // Saturation
      col = mix(vec3(luma), col, uSaturation);

      // Filmic vignette
      float vig = smoothstep(0.88, 0.28, dist * (0.95 + uVignette * 0.55));
      col *= mix(1.0 - uVignette, 1.0, vig);

      // Subtle 35mm grain (eliminates sky/fog banding)
      float grain = (rand(vUv * (uTime * 0.13 + 1.7)) - 0.5) * 0.018;
      col += grain;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `
};
