import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useUniverseStore } from '../store';

const PARTICLE_COUNT = 40000;

const vertexShader = `
uniform float uTime;
uniform float uSpeed;
uniform float uTurbulence;
uniform float uPointSize;
uniform vec3 uCursor;
uniform vec3 uColor1;
uniform vec3 uColor2;

attribute vec3 aRandoms;

varying vec3 vColor;
varying float vAlpha;

// Curl noise alternative - simple trigonometric displacement
vec3 snoiseVec3(vec3 x) {
  float s  = sin(x.x + uTime * uSpeed * 0.1);
  float c  = cos(x.y + uTime * uSpeed * 0.1);
  float s2 = sin(x.z + uTime * uSpeed * 0.1);
  return vec3(s * c, c * s2, s2 * s);
}

void main() {
  vec3 pos = position;
  
  // Base movement
  float timeOffset = uTime * uSpeed * 0.2 + aRandoms.x * 100.0;
  
  // Orbit around center
  float radius = length(pos.xy);
  float angle = atan(pos.y, pos.x) + timeOffset * 0.5 * (1.0 / (radius + 0.1));
  pos.x = cos(angle) * radius;
  pos.y = sin(angle) * radius;

  // Turbulence noise
  vec3 noise = snoiseVec3(pos * 0.5 * uTurbulence + timeOffset);
  pos += noise * uTurbulence * 0.5;

  // Local Cursor Repulsion/Attraction
  float dist = distance(pos, uCursor);
  if (dist < 3.0) {
    vec3 dir = normalize(pos - uCursor);
    float force = (3.0 - dist) / 3.0; // 0 to 1
    pos += dir * force * 1.5;
  }

  vec4 modelPosition = modelMatrix * vec4(pos, 1.0);
  vec4 viewPosition = viewMatrix * modelPosition;
  vec4 projectedPosition = projectionMatrix * viewPosition;

  gl_Position = projectedPosition;

  // Size attenuation
  gl_PointSize = uPointSize * aRandoms.y * (100.0 / -viewPosition.z);

  // Color mix based on distance to center and noise
  float d = length(pos) / 10.0;
  vColor = mix(uColor1, uColor2, smoothstep(0.0, 1.0, d + noise.x * 0.2));
  
  vAlpha = smoothstep(0.0, 0.2, aRandoms.z) * smoothstep(1.0, 0.8, d);
}
`;

const fragmentShader = `
varying vec3 vColor;
varying float vAlpha;

void main() {
  // Circular particle with soft edge
  float d = distance(gl_PointCoord, vec2(0.5));
  float alpha = smoothstep(0.5, 0.1, d) * vAlpha;
  
  if (alpha < 0.01) discard;

  gl_FragColor = vec4(vColor, alpha);
}
`;

export function Particles({ cursorRef }: { cursorRef: React.MutableRefObject<THREE.Vector3> }) {
  const materialRef = useRef<THREE.ShaderMaterial>(null);
  
  const tempColor1 = new THREE.Color();
  const tempColor2 = new THREE.Color();

  const config = useUniverseStore(state => state.config);

  const [positions, randoms] = useMemo(() => {
    const pos = new Float32Array(PARTICLE_COUNT * 3);
    const rand = new Float32Array(PARTICLE_COUNT * 3);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const i3 = i * 3;
      
      // Galaxy-like distribution
      const r = Math.pow(Math.random(), 1.5) * 15;
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.5) * Math.PI * 0.2; // mostly flat disk

      pos[i3] = r * Math.cos(theta) * Math.cos(phi);
      pos[i3 + 1] = r * Math.sin(theta) * Math.cos(phi);
      pos[i3 + 2] = r * Math.sin(phi) + (Math.random() - 0.5) * r * 0.2;

      rand[i3] = Math.random(); // time offset
      rand[i3 + 1] = Math.random() * 2.0 + 0.5; // size multiplier
      rand[i3 + 2] = Math.random(); // alpha randomness
    }
    return [pos, rand];
  }, []);

  useFrame((state) => {
    if (materialRef.current) {
      materialRef.current.uniforms.uTime.value = state.clock.getElapsedTime();
      materialRef.current.uniforms.uCursor.value.copy(cursorRef.current);
      
      // Smoothly interpolate configuration values for cinematic transitions
      materialRef.current.uniforms.uSpeed.value = THREE.MathUtils.lerp(
        materialRef.current.uniforms.uSpeed.value,
        config.speed,
        0.05
      );
      materialRef.current.uniforms.uTurbulence.value = THREE.MathUtils.lerp(
        materialRef.current.uniforms.uTurbulence.value,
        config.turbulence,
        0.05
      );
      materialRef.current.uniforms.uPointSize.value = THREE.MathUtils.lerp(
        materialRef.current.uniforms.uPointSize.value,
        config.pointSize,
        0.05
      );

      tempColor1.set(config.color1);
      tempColor2.set(config.color2);
      materialRef.current.uniforms.uColor1.value.lerp(tempColor1, 0.05);
      materialRef.current.uniforms.uColor2.value.lerp(tempColor2, 0.05);
    }
  });

  return (
    <points>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={PARTICLE_COUNT}
          array={positions}
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-aRandoms"
          count={PARTICLE_COUNT}
          array={randoms}
          itemSize={3}
        />
      </bufferGeometry>
      <shaderMaterial
        ref={materialRef}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        transparent={true}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        uniforms={{
          uTime: { value: 0 },
          uSpeed: { value: 1.0 },
          uTurbulence: { value: 1.0 },
          uPointSize: { value: 1.0 },
          uCursor: { value: new THREE.Vector3() },
          uColor1: { value: new THREE.Color() },
          uColor2: { value: new THREE.Color() },
        }}
      />
    </points>
  );
}
