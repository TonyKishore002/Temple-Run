import * as THREE from 'three';

/**
 * AAA Ground-Level Mist & Layered Atmospheric Fog System
 * Simulates creeping low-lying river-valley mist across the wet asphalt
 * and building bases, driven by environmental wind gusts without expensive raymarching.
 */
export class AtmosphericFogSystem {
  constructor(scene) {
    this.scene = scene;

    this.maxPatches = 20;
    this.activePatchLimit = 20;

    this.fogGroup = new THREE.Group();
    this.scene.add(this.fogGroup);

    this.mistPatches = [];
    this.wind = new THREE.Vector3(1.8, 0, -0.8);
    this.stalkerMistFactor = 1.0;

    this.initMistTexture();
    this.initMistPlanes();
  }

  initMistTexture() {
    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Multi-layered soft procedural fractal cloud puff
    ctx.clearRect(0, 0, size, size);

    // Core soft elongated atmospheric gradient
    const centerGrad = ctx.createRadialGradient(128, 128, 20, 128, 128, 125);
    centerGrad.addColorStop(0, 'rgba(140, 175, 200, 0.16)');
    centerGrad.addColorStop(0.45, 'rgba(90, 130, 160, 0.08)');
    centerGrad.addColorStop(0.85, 'rgba(40, 70, 95, 0.02)');
    centerGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = centerGrad;
    ctx.beginPath();
    ctx.arc(128, 128, 125, 0, Math.PI * 2);
    ctx.fill();

    // Subtle atmospheric wisps
    for (let w = 0; w < 6; w++) {
      const ang = Math.random() * Math.PI * 2;
      const dist = 30 + Math.random() * 50;
      const wx = 128 + Math.cos(ang) * dist;
      const wy = 128 + Math.sin(ang) * dist;
      const wr = 45 + Math.random() * 45;

      const wGrad = ctx.createRadialGradient(wx, wy, 10, wx, wy, wr);
      wGrad.addColorStop(0, 'rgba(120, 160, 185, 0.08)');
      wGrad.addColorStop(0.7, 'rgba(70, 105, 130, 0.02)');
      wGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = wGrad;
      ctx.beginPath();
      ctx.arc(wx, wy, wr, 0, Math.PI * 2);
      ctx.fill();
    }

    this.mistTexture = new THREE.CanvasTexture(canvas);
    this.mistTexture.wrapS = THREE.ClampToEdgeWrapping;
    this.mistTexture.wrapT = THREE.ClampToEdgeWrapping;
  }

  initMistPlanes() {
    // Shared geometry for low-lying ground mist planes
    const planeGeo = new THREE.PlaneGeometry(16.0, 16.0);
    planeGeo.rotateX(-Math.PI / 2); // Horizontal ground hugging

    for (let i = 0; i < this.maxPatches; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.mistTexture,
        color: 0x182430, // Atmospheric nocturnal dark mist
        transparent: true,
        opacity: 0.05 + Math.random() * 0.04,
        depthWrite: false,
        blending: THREE.NormalBlending
      });

      const mesh = new THREE.Mesh(planeGeo, mat);
      mesh.frustumCulled = false;

      const patch = {
        mesh: mesh,
        material: mat,
        baseOpacity: mat.opacity,
        x: (Math.random() - 0.5) * 14.0,
        y: 0.15 + (i % 4) * 0.22, // Layered between 0.15m and 0.85m off asphalt
        z: -i * 6.0,
        scaleX: 1.2 + Math.random() * 1.5,
        scaleZ: 1.4 + Math.random() * 1.6,
        rotSpeed: (Math.random() - 0.5) * 0.04,
        driftSpeed: 0.8 + Math.random() * 0.6
      };

      mesh.position.set(patch.x, patch.y, patch.z);
      mesh.scale.set(patch.scaleX, 1.0, patch.scaleZ);
      mesh.rotation.y = Math.random() * Math.PI * 2;

      this.fogGroup.add(mesh);
      this.mistPatches.push(patch);
    }
  }

  setGraphicsPreset(preset) {
    if (preset === 'low') {
      this.activePatchLimit = 5;
    } else if (preset === 'medium') {
      this.activePatchLimit = 12;
    } else {
      this.activePatchLimit = 20;
    }

    for (let i = 0; i < this.maxPatches; i++) {
      this.mistPatches[i].mesh.visible = (i < this.activePatchLimit);
    }
  }

  setStalkerThreat(threatRatio) {
    // When stalker is very close (threatRatio > 0.6), mist thickens eerily
    this.stalkerMistFactor = 1.0 + threatRatio * 0.85;
  }

  update(delta, playerPos, windVector = null, lightningIntensity = 0) {
    if (!playerPos) return;

    if (windVector) {
      this.wind.copy(windVector);
    }

    const pZ = playerPos.z;
    const minZ = pZ - 75.0; // Ahead
    const maxZ = pZ + 12.0; // Behind camera

    for (let i = 0; i < this.activePatchLimit; i++) {
      const p = this.mistPatches[i];

      // Drift mist with wind and subtle rotation
      p.x += this.wind.x * p.driftSpeed * delta * 0.4;
      p.z += (this.wind.z * p.driftSpeed * 0.3) * delta;
      p.mesh.rotation.y += p.rotSpeed * delta;

      // Wrap around player window
      if (p.z > maxZ) {
        p.z = minZ + Math.random() * 8.0;
        p.x = (Math.random() - 0.5) * 12.0;
      } else if (p.z < minZ) {
        p.z = maxZ - Math.random() * 5.0;
        p.x = (Math.random() - 0.5) * 12.0;
      }

      if (Math.abs(p.x - playerPos.x) > 10.0) {
        p.x = playerPos.x + (Math.random() - 0.5) * 12.0;
      }

      p.mesh.position.set(p.x, p.y, p.z);

      // Light up during lightning bursts & scale with stalker threat
      const flashBoost = lightningIntensity * 0.15;
      const targetOp = (p.baseOpacity * this.stalkerMistFactor) + flashBoost;
      p.material.opacity = Math.min(0.18, targetOp);
    }
  }

  destroy() {
    this.scene.remove(this.fogGroup);
    this.mistPatches.forEach(p => {
      p.mesh.geometry.dispose();
      p.material.dispose();
    });
    if (this.mistTexture) this.mistTexture.dispose();
  }
}
