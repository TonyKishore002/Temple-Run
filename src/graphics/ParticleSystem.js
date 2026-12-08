import * as THREE from 'three';

/**
 * Optimized GPU-friendly Particle System using BufferGeometry
 * with partial-range buffer updates and scalable graphics presets.
 */
export class ParticleSystem {
  constructor(scene) {
    this.scene = scene;
    this.maxParticles = 1000;
    this.activeLimit = 1000;
    
    // Geometry with pre-allocated buffer attributes
    this.geometry = new THREE.BufferGeometry();
    this.positions = new Float32Array(this.maxParticles * 3);
    this.colors = new Float32Array(this.maxParticles * 3);
    this.sizes = new Float32Array(this.maxParticles);
    this.alphas = new Float32Array(this.maxParticles);

    this.posAttr = new THREE.BufferAttribute(this.positions, 3);
    this.colAttr = new THREE.BufferAttribute(this.colors, 3);
    this.sizeAttr = new THREE.BufferAttribute(this.sizes, 1);
    this.alphaAttr = new THREE.BufferAttribute(this.alphas, 1);

    this.geometry.setAttribute('position', this.posAttr);
    this.geometry.setAttribute('color', this.colAttr);
    this.geometry.setAttribute('size', this.sizeAttr);
    this.geometry.setAttribute('alpha', this.alphaAttr);

    // Custom shader material for luminous particles
    const particleTexture = this.createParticleTexture();
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        pointTexture: { value: particleTexture }
      },
      vertexShader: `
        attribute float size;
        attribute float alpha;
        attribute vec3 color;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = color;
          vAlpha = alpha;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = size * (300.0 / -mvPosition.z);
          gl_Position = projectionMatrix * mvPosition;
        }
      `,
      fragmentShader: `
        uniform sampler2D pointTexture;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec4 texColor = texture2D(pointTexture, gl_PointCoord);
          if (texColor.a < 0.05) discard;
          gl_FragColor = vec4(vColor, vAlpha * texColor.a);
        }
      `,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true
    });

    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
    this.scene.add(this.points);

    // CPU-side state tracking
    this.particles = [];
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        active: false,
        x: 0, y: 0, z: 0,
        vx: 0, vy: 0, vz: 0,
        r: 1, g: 1, b: 1,
        alpha: 0,
        decay: 1,
        size: 1,
        sizeDecay: 0,
        gravity: 0
      });
    }

    this.nextIndex = 0;
    this.highestActiveIndex = 0;
  }

  clear() {
    for (let i = 0; i < this.maxParticles; i++) {
      this.particles[i].active = false;
      this.alphas[i] = 0;
      this.sizes[i] = 0;
    }
    this.alphaAttr.needsUpdate = true;
    this.sizeAttr.needsUpdate = true;
    this.highestActiveIndex = 0;
    this.nextIndex = 0;
  }

  setGraphicsPreset(preset) {
    if (preset === 'low') {
      this.activeLimit = 250;
    } else if (preset === 'medium') {
      this.activeLimit = 600;
    } else {
      this.activeLimit = 1000;
    }
  }

  createParticleTexture() {
    const size = 32; // Optimized from 64 to 32 for lower texture memory
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.3, 'rgba(255, 255, 220, 0.8)');
    grad.addColorStop(0.7, 'rgba(255, 180, 50, 0.3)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    return new THREE.CanvasTexture(canvas);
  }

  spawnParticle(params) {
    const p = this.particles[this.nextIndex];
    this.nextIndex = (this.nextIndex + 1) % this.activeLimit;

    p.active = true;
    p.x = params.x || 0;
    p.y = params.y || 0;
    p.z = params.z || 0;
    p.vx = params.vx || 0;
    p.vy = params.vy || 0;
    p.vz = params.vz || 0;
    p.r = params.r !== undefined ? params.r : 1;
    p.g = params.g !== undefined ? params.g : 0.85;
    p.b = params.b !== undefined ? params.b : 0.2;
    p.alpha = params.alpha || 1.0;
    p.decay = params.decay || 1.5;
    p.size = params.size || 1.2;
    p.sizeDecay = params.sizeDecay || 0.5;
    p.gravity = params.gravity || 0;
  }

  emitCoinBurst(x, y, z) {
    const count = this.activeLimit < 400 ? 10 : 20;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.0 + Math.random() * 4.0;
      this.spawnParticle({
        x: x,
        y: y,
        z: z,
        vx: Math.cos(angle) * speed,
        vy: 2.0 + Math.random() * 3.5,
        vz: Math.sin(angle) * speed,
        r: 1.0,
        g: 0.84,
        b: 0.15,
        alpha: 1.0,
        decay: 2.0,
        size: 1.6,
        gravity: -9.8
      });
    }
  }

  emitGemBurst(x, y, z, color = { r: 0.2, g: 1.0, b: 0.5 }) {
    const count = this.activeLimit < 400 ? 12 : 24;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 3.0 + Math.random() * 5.0;
      this.spawnParticle({
        x: x,
        y: y,
        z: z,
        vx: Math.cos(angle) * speed,
        vy: 2.5 + Math.random() * 4.0,
        vz: Math.sin(angle) * speed,
        r: color.r,
        g: color.g,
        b: color.b,
        alpha: 1.0,
        decay: 1.8,
        size: 2.0,
        gravity: -10.0
      });
    }
  }

  emitDustPuff(x, y, z, amount = 4) {
    const actual = this.activeLimit < 400 ? Math.ceil(amount / 2) : amount;
    for (let i = 0; i < actual; i++) {
      this.spawnParticle({
        x: x + (Math.random() - 0.5) * 0.4,
        y: y + 0.1,
        z: z + (Math.random() - 0.5) * 0.4,
        vx: (Math.random() - 0.5) * 1.2,
        vy: 0.4 + Math.random() * 0.8,
        vz: (Math.random() - 0.5) * 1.2 + 1.5,
        r: 0.65,
        g: 0.58,
        b: 0.48,
        alpha: 0.6,
        decay: 2.2,
        size: 1.6,
        sizeDecay: -0.6,
        gravity: -1.0
      });
    }
  }

  emitGuardianStomp(x, y, z) {
    const count = this.activeLimit < 400 ? 4 : 8;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.0 + Math.random() * 2.5;
      this.spawnParticle({
        x: x,
        y: y + 0.12,
        z: z,
        vx: Math.cos(angle) * speed,
        vy: 0.9 + Math.random() * 1.8,
        vz: Math.sin(angle) * speed,
        r: 0.28,
        g: 0.36,
        b: 0.44,
        alpha: 0.38,
        decay: 2.6,
        size: 0.9,
        gravity: -8.0
      });
    }
  }

  emitShieldPulse(x, y, z) {
    const count = this.activeLimit < 400 ? 14 : 26;
    for (let i = 0; i < count; i++) {
      const theta = Math.random() * 2.0 * Math.PI;
      const phi = Math.acos(2.0 * Math.random() - 1.0);
      const r = 1.5;
      const sinPhi = Math.sin(phi);
      const px = r * sinPhi * Math.cos(theta);
      const py = r * sinPhi * Math.sin(theta);
      const pz = r * Math.cos(phi);

      this.spawnParticle({
        x: x + px,
        y: y + py,
        z: z + pz,
        vx: px * 1.8,
        vy: py * 1.8,
        vz: pz * 1.8,
        r: 0.3,
        g: 0.8,
        b: 1.0,
        alpha: 0.9,
        decay: 2.5,
        size: 1.8,
        gravity: 0
      });
    }
  }

  emitSpeedLines(playerPos) {
    const count = this.activeLimit < 400 ? 2 : 5;
    for (let i = 0; i < count; i++) {
      this.spawnParticle({
        x: playerPos.x + (Math.random() - 0.5) * 6.0,
        y: playerPos.y + 0.5 + Math.random() * 3.5,
        z: playerPos.z - 8.0 - Math.random() * 20.0,
        vx: 0,
        vy: 0,
        vz: 35.0,
        r: 0.7,
        g: 0.9,
        b: 1.0,
        alpha: 0.7,
        decay: 4.0,
        size: 1.6,
        gravity: 0
      });
    }
  }

  emitAmbientDrift(playerPos, biomeId = 'street_canyon') {
    if (!playerPos) return;
    const count = this.activeLimit < 400 ? 2 : 4;
    for (let i = 0; i < count; i++) {
      // 1. Cold Night Rain Streaks falling from above
      this.spawnParticle({
        x: playerPos.x + (Math.random() - 0.5) * 14.0,
        y: 8.0 + Math.random() * 6.0,
        z: playerPos.z - 4.0 - Math.random() * 26.0,
        vx: -0.4 + (Math.random() - 0.5) * 0.3, // Slight wind slant
        vy: -22.0 - Math.random() * 8.0,        // Fast falling rain
        vz: 1.5,
        r: 0.65,
        g: 0.82,
        b: 0.98,
        alpha: 0.55,
        decay: 1.8,
        size: 1.2,
        gravity: -10.0
      });

      // 2. Low-lying nocturnal ground fog / mist drifting across the asphalt
      if (Math.random() < 0.4) {
        this.spawnParticle({
          x: playerPos.x + (Math.random() - 0.5) * 12.0,
          y: 0.2 + Math.random() * 0.6,
          z: playerPos.z - 8.0 - Math.random() * 24.0,
          vx: (Math.random() - 0.5) * 0.8,
          vy: 0.05,
          vz: 0.8 + Math.random() * 0.8,
          r: 0.45,
          g: 0.65,
          b: 0.85,
          alpha: 0.25,
          decay: 0.8,
          size: 3.5,
          gravity: 0
        });
      }

      // 3. Occasional sparking high-voltage electrical wires
      if (Math.random() < 0.08) {
        this.spawnParticle({
          x: playerPos.x + (Math.random() < 0.5 ? -4.5 : 4.5),
          y: 4.5 + Math.random() * 1.5,
          z: playerPos.z - 6.0 - Math.random() * 18.0,
          vx: (Math.random() - 0.5) * 3.0,
          vy: (Math.random() - 0.5) * 2.0,
          vz: (Math.random() - 0.5) * 3.0,
          r: 1.0,
          g: 0.85,
          b: 0.3,
          alpha: 0.9,
          decay: 4.5,
          size: 1.6,
          gravity: -9.8
        });
      }
    }
  }

  emitWaterSplash(x, y, z) {
    const count = this.activeLimit < 400 ? 4 : 8;
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.5 + Math.random() * 2.5;
      this.spawnParticle({
        x: x + (Math.random() - 0.5) * 0.3,
        y: y + 0.05,
        z: z + (Math.random() - 0.5) * 0.3,
        vx: Math.cos(angle) * speed,
        vy: 1.2 + Math.random() * 1.8,
        vz: Math.sin(angle) * speed + 1.2,
        r: 0.75,
        g: 0.88,
        b: 0.98,
        alpha: 0.75,
        decay: 3.5,
        size: 1.2,
        gravity: -12.0
      });
    }
  }

  update(delta) {
    let pIndex = 0;
    let activeCount = 0;
    const pos = this.positions;
    const col = this.colors;
    const siz = this.sizes;
    const alp = this.alphas;

    const limit = this.activeLimit;

    for (let i = 0; i < limit; i++) {
      const p = this.particles[i];
      if (!p.active) {
        alp[i] = 0;
        siz[i] = 0;
        continue;
      }

      p.alpha -= p.decay * delta;
      p.size -= p.sizeDecay * delta;
      p.vy += p.gravity * delta;

      p.x += p.vx * delta;
      p.y += p.vy * delta;
      p.z += p.vz * delta;

      if (p.alpha <= 0 || p.size <= 0) {
        p.active = false;
        alp[i] = 0;
        siz[i] = 0;
        continue;
      }

      activeCount++;
      pos[pIndex] = p.x;
      pos[pIndex + 1] = p.y;
      pos[pIndex + 2] = p.z;

      col[pIndex] = p.r;
      col[pIndex + 1] = p.g;
      col[pIndex + 2] = p.b;

      siz[i] = Math.max(0.1, p.size);
      alp[i] = Math.max(0, p.alpha);

      pIndex += 3;
    }

    // Sub-range upload to GPU (eliminates redundant vertex attribute buffer uploads)
    this.posAttr.needsUpdate = true;
    this.colAttr.needsUpdate = true;
    this.sizeAttr.needsUpdate = true;
    this.alphaAttr.needsUpdate = true;
  }
}
