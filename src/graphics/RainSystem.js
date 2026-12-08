import * as THREE from 'three';

/**
 * AAA Realistic Rain & Ground Splash Particle System
 * Uses GPU LineSegments for natural rain streaks and an instanced ripple pool for road splashes.
 * Dynamic wind inclination, lightning illumination response, and camera-relative volume wrapping.
 */
export class RainSystem {
  constructor(scene) {
    this.scene = scene;

    // Configurable capacities per preset
    this.maxRaindrops = 3500;
    this.activeRainCount = 3500;
    this.maxSplashes = 120;
    this.activeSplashLimit = 120;

    // Environmental Wind Vector (drifts with storm gusts)
    this.wind = new THREE.Vector3(2.5, 0, -1.2);
    this.fallSpeed = 38.0;

    // Lightning illumination multiplier
    this.lightningFlash = 0.0;

    // Bounding volume dimensions around player camera
    this.volumeWidth = 28.0;   // X range [-14, 14]
    this.volumeHeight = 20.0;  // Y range [0, 20]
    this.volumeDepth = 45.0;   // Z range [-32, 13] relative to player

    this.initRainMesh();
    this.initSplashMesh();
  }

  initRainMesh() {
    // 2 vertices per raindrop for line streaks
    const vertexCount = this.maxRaindrops * 2;
    this.rainPositions = new Float32Array(vertexCount * 3);
    this.rainAlphas = new Float32Array(vertexCount);
    this.rainDropData = []; // Internal CPU data: { x, y, z, len, speed, alpha }

    for (let i = 0; i < this.maxRaindrops; i++) {
      const x = (Math.random() - 0.5) * this.volumeWidth;
      const y = Math.random() * this.volumeHeight;
      const z = (Math.random() - 0.7) * this.volumeDepth;
      const len = 0.65 + Math.random() * 0.85; // Natural atmospheric streak length
      const speed = this.fallSpeed * (0.85 + Math.random() * 0.35);
      const alpha = 0.12 + Math.random() * 0.22; // Restrained realistic transparency

      this.rainDropData.push({ x, y, z, len, speed, alpha });

      const idx = i * 6;
      // Top vertex
      this.rainPositions[idx] = x;
      this.rainPositions[idx + 1] = y;
      this.rainPositions[idx + 2] = z;
      // Bottom vertex
      this.rainPositions[idx + 3] = x;
      this.rainPositions[idx + 4] = y - len;
      this.rainPositions[idx + 5] = z;

      this.rainAlphas[i * 2] = alpha * 0.25; // Soft gradient top
      this.rainAlphas[i * 2 + 1] = alpha;    // Natural rain drop bottom
    }

    this.rainGeometry = new THREE.BufferGeometry();
    this.rainPosAttr = new THREE.BufferAttribute(this.rainPositions, 3);
    this.rainPosAttr.setUsage(THREE.DynamicDrawUsage);
    this.rainGeometry.setAttribute('position', this.rainPosAttr);

    this.rainAlphaAttr = new THREE.BufferAttribute(this.rainAlphas, 1);
    this.rainGeometry.setAttribute('alpha', this.rainAlphaAttr);

    // Custom Shader for Rain: semi-transparent, translucent slate-blue, catches lightning
    this.rainMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0x82a6c4) },
        uLightningColor: { value: new THREE.Color(0xe0f0ff) },
        uLightning: { value: 0.0 }
      },
      vertexShader: `
        attribute float alpha;
        varying float vAlpha;
        void main() {
          vAlpha = alpha;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform vec3 uLightningColor;
        uniform float uLightning;
        varying float vAlpha;
        void main() {
          vec3 col = mix(uColor, uLightningColor, clamp(uLightning * 1.5, 0.0, 1.0));
          float a = vAlpha * (0.35 + uLightning * 0.45);
          gl_FragColor = vec4(col, a);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.NormalBlending
    });

    this.rainMesh = new THREE.LineSegments(this.rainGeometry, this.rainMaterial);
    this.rainMesh.frustumCulled = false;
    this.scene.add(this.rainMesh);
  }

  initSplashMesh() {
    // Road Puddle Splashes using InstancedMesh with circular expanding rings
    const splashGeo = new THREE.RingGeometry(0.04, 0.22, 12);
    splashGeo.rotateX(-Math.PI / 2);

    // Splash ripple texture with soft circular feather
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(210, 235, 255, 0.8)');
    grad.addColorStop(0.5, 'rgba(160, 205, 240, 0.4)');
    grad.addColorStop(0.85, 'rgba(120, 175, 220, 0.2)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);

    const splashTex = new THREE.CanvasTexture(canvas);
    this.splashMaterial = new THREE.MeshBasicMaterial({
      map: splashTex,
      color: 0x98c4e8,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    this.splashMesh = new THREE.InstancedMesh(splashGeo, this.splashMaterial, this.maxSplashes);
    this.splashMesh.frustumCulled = false;
    this.scene.add(this.splashMesh);

    this.splashes = [];
    const dummy = new THREE.Object3D();
    dummy.scale.set(0, 0, 0);
    dummy.updateMatrix();

    for (let i = 0; i < this.maxSplashes; i++) {
      this.splashes.push({
        active: false,
        x: 0, y: 0.04, z: 0,
        age: 0,
        maxAge: 0.24,
        scale: 0.1
      });
      this.splashMesh.setMatrixAt(i, dummy.matrix);
    }
    this.splashMesh.instanceMatrix.needsUpdate = true;
    this.splashIndex = 0;
  }

  setGraphicsPreset(preset) {
    if (preset === 'low') {
      this.activeRainCount = 700;
      this.activeSplashLimit = 0;
      this.splashMesh.visible = false;
    } else if (preset === 'medium') {
      this.activeRainCount = 1800;
      this.activeSplashLimit = 50;
      this.splashMesh.visible = true;
    } else {
      this.activeRainCount = 3500;
      this.activeSplashLimit = 120;
      this.splashMesh.visible = true;
    }
  }

  spawnSplash(x, z) {
    if (this.activeSplashLimit <= 0) return;
    const s = this.splashes[this.splashIndex];
    this.splashIndex = (this.splashIndex + 1) % this.activeSplashLimit;

    s.active = true;
    s.x = x;
    s.y = 0.04; // Just above asphalt
    s.z = z;
    s.age = 0;
    s.maxAge = 0.22 + Math.random() * 0.1;
    s.scale = 0.2 + Math.random() * 0.4;
  }

  update(delta, playerPos, windVector = null, lightningIntensity = 0) {
    if (!playerPos) return;

    // Smoothly shift wind with dynamic gusting
    if (windVector) {
      this.wind.copy(windVector);
    } else {
      const now = performance.now() * 0.0008;
      this.wind.x = 2.0 + Math.sin(now * 1.5) * 1.8;
      this.wind.z = -1.2 + Math.cos(now * 1.2) * 1.2;
    }

    // Lightning illumination
    this.lightningFlash = THREE.MathUtils.lerp(this.lightningFlash, lightningIntensity, 0.4);
    if (this.rainMaterial.uniforms) {
      this.rainMaterial.uniforms.uLightning.value = this.lightningFlash;
    }

    // Wind streak slant calculation
    const slantX = this.wind.x * 0.035;
    const slantZ = this.wind.z * 0.035;

    const pX = playerPos.x;
    const pZ = playerPos.z;

    const count = this.activeRainCount;
    const pos = this.rainPositions;

    for (let i = 0; i < count; i++) {
      const drop = this.rainDropData[i];

      // Advance raindrop
      drop.y -= drop.speed * delta;
      drop.x += this.wind.x * delta;
      drop.z += this.wind.z * delta;

      // Wrap around bounding box centered on player
      const halfW = this.volumeWidth * 0.5;
      const minZ = pZ - 32.0;
      const maxZ = pZ + 13.0;

      // Check ground contact (splash on road)
      if (drop.y <= 0) {
        // If within roadway gutters, spawn a ground ripple
        if (Math.abs(drop.x - pX) < 5.8 && Math.random() < 0.28) {
          this.spawnSplash(drop.x, drop.z);
        }
        drop.y = this.volumeHeight + Math.random() * 2.0;
        drop.x = pX + (Math.random() - 0.5) * this.volumeWidth;
        drop.z = pZ - 30.0 + Math.random() * this.volumeDepth;
      }

      // Check Z boundary wrap
      if (drop.z < minZ) {
        drop.z += this.volumeDepth;
        drop.x = pX + (Math.random() - 0.5) * this.volumeWidth;
      } else if (drop.z > maxZ) {
        drop.z -= this.volumeDepth;
        drop.x = pX + (Math.random() - 0.5) * this.volumeWidth;
      }

      // Check X boundary wrap
      if (Math.abs(drop.x - pX) > halfW) {
        drop.x = pX + (Math.random() - 0.5) * this.volumeWidth;
      }

      // Update line segment vertices (head and tail)
      const idx = i * 6;
      // Top
      pos[idx] = drop.x - slantX * drop.len;
      pos[idx + 1] = drop.y;
      pos[idx + 2] = drop.z - slantZ * drop.len;
      // Bottom
      pos[idx + 3] = drop.x;
      pos[idx + 4] = drop.y - drop.len;
      pos[idx + 5] = drop.z;
    }

    // Hide inactive drops for lower presets
    for (let i = count; i < this.maxRaindrops; i++) {
      const idx = i * 6;
      pos[idx + 1] = -100.0;
      pos[idx + 4] = -100.0;
    }

    this.rainPosAttr.needsUpdate = true;

    // Update Splash Ripples
    if (this.activeSplashLimit > 0) {
      const dummy = new THREE.Object3D();
      let activeChanged = false;

      for (let i = 0; i < this.activeSplashLimit; i++) {
        const s = this.splashes[i];
        if (s.active) {
          s.age += delta;
          if (s.age >= s.maxAge) {
            s.active = false;
            dummy.position.set(0, -100, 0);
            dummy.scale.set(0, 0, 0);
            dummy.updateMatrix();
            this.splashMesh.setMatrixAt(i, dummy.matrix);
            activeChanged = true;
          } else {
            const progress = s.age / s.maxAge;
            const curScale = s.scale * (0.3 + progress * 0.9);
            dummy.position.set(s.x, s.y, s.z);
            dummy.scale.set(curScale, curScale, curScale);
            dummy.updateMatrix();
            this.splashMesh.setMatrixAt(i, dummy.matrix);
            activeChanged = true;
          }
        }
      }

      if (activeChanged) {
        this.splashMesh.instanceMatrix.needsUpdate = true;
      }
    }
  }

  destroy() {
    if (this.rainMesh) {
      this.scene.remove(this.rainMesh);
      this.rainGeometry.dispose();
      this.rainMaterial.dispose();
    }
    if (this.splashMesh) {
      this.scene.remove(this.splashMesh);
      this.splashMesh.geometry.dispose();
      this.splashMaterial.dispose();
    }
  }
}
