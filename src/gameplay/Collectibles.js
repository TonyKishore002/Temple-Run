import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const _scratchVec = new THREE.Vector3();
const _dummy = new THREE.Object3D();

const POWER_UP_TYPES = ['magnet', 'shield', 'boost', 'multiplier', 'super_jump', 'resurrection'];

/**
 * High-Performance Collectibles System with Instanced Rendering
 * Renders all coins (40-100+) in a SINGLE draw call using THREE.InstancedMesh,
 * plus pooled glowing Power Boxes with shared emissive & outer halo resources.
 */
export class CollectiblesManager {
  constructor(scene, textureGenerator, particleSystem) {
    this.scene = scene;
    this.textureGenerator = textureGenerator;
    this.particleSystem = particleSystem;

    this.maxCoins = 120;
    this.coins = []; // Logical coin entities
    this.activeCoinCount = 0;

    this.activeGems = [];
    this.gemPool = {
      ruby: [],
      emerald: [],
      sapphire: []
    };

    this.activePowerUpPickups = [];
    this.powerUpPool = {
      magnet: [],
      shield: [],
      boost: [],
      multiplier: [],
      super_jump: [],
      resurrection: []
    };

    this.laneWidth = 3.2;
    this.globalCoinAngle = 0;
    this.glowTime = 0;

    this.initGeometriesAndMaterials();
    this.initInstancedMesh();
    this.prewarmPools();
  }

  buildPowerBoxFrameGeo() {
    const parts = [];
    const span = 0.62;
    const bar = 0.068;
    const offset = span * 0.5 - bar * 0.5;

    // 4 vertical corner pillars
    const pillarGeo = new THREE.BoxGeometry(bar, span, bar);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const g = pillarGeo.clone();
        g.translate(sx * offset, 0, sz * offset);
        parts.push(g);
      }
    }

    // 4 X-axis horizontal bars (top/bottom front/back)
    const xBarGeo = new THREE.BoxGeometry(span, bar, bar);
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const g = xBarGeo.clone();
        g.translate(0, sy * offset, sz * offset);
        parts.push(g);
      }
    }

    // 4 Z-axis horizontal bars (top/bottom left/right)
    const zBarGeo = new THREE.BoxGeometry(bar, bar, span);
    for (const sy of [-1, 1]) {
      for (const sx of [-1, 1]) {
        const g = zBarGeo.clone();
        g.translate(sx * offset, sy * offset, 0);
        parts.push(g);
      }
    }

    const clean = parts.map(g => (g.index ? g.toNonIndexed() : g));
    return BufferGeometryUtils.mergeGeometries(clean, false);
  }

  createSoftGlowTexture() {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
    grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.92)');
    grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.45)');
    grad.addColorStop(0.62, 'rgba(255, 255, 255, 0.14)');
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    return new THREE.CanvasTexture(canvas);
  }

  initGeometriesAndMaterials() {
    this.coinGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.05, 12);
    this.gemGeo = new THREE.OctahedronGeometry(0.32, 0);

    // Glowing Power Box shared geometries
    this.powerBoxCoreGeo = new THREE.BoxGeometry(0.54, 0.54, 0.54);
    this.powerBoxFrameGeo = this.buildPowerBoxFrameGeo();
    this.powerBoxShellGeo = new THREE.BoxGeometry(0.74, 0.74, 0.74);
    this.powerBoxHaloTex = this.createSoftGlowTexture();

    // Dark gunmetal frame contrasts sharply against the luminous inner energy core
    this.powerBoxFrameMat = new THREE.MeshStandardMaterial({
      color: 0x161b22,
      roughness: 0.38,
      metalness: 0.84
    });

    // Weathered ancient cursed bronze relic (realistic metallic material with restrained glow)
    this.coinMat = new THREE.MeshStandardMaterial({
      map: this.textureGenerator.createOccultTokenTexture(),
      color: 0xa89078,
      emissive: 0x3d2814,
      emissiveIntensity: 0.25,
      roughness: 0.55,
      metalness: 0.82
    });

    this.gemConfigs = {
      ruby: {
        mat: new THREE.MeshStandardMaterial({
          color: 0xff1744,
          emissive: 0xd50000,
          emissiveIntensity: 2.2,
          roughness: 0.2,
          metalness: 0.4
        }),
        r: 1.0, g: 0.1, b: 0.2, val: 50
      },
      emerald: {
        mat: new THREE.MeshStandardMaterial({
          color: 0x00e676,
          emissive: 0x00c853,
          emissiveIntensity: 2.2,
          roughness: 0.2,
          metalness: 0.4
        }),
        r: 0.1, g: 1.0, b: 0.4, val: 100
      },
      sapphire: {
        mat: new THREE.MeshStandardMaterial({
          color: 0x2979ff,
          emissive: 0x0050d0,
          emissiveIntensity: 2.2,
          roughness: 0.2,
          metalness: 0.4
        }),
        r: 0.1, g: 0.4, b: 1.0, val: 150
      }
    };

    const pColors = {
      magnet: 0xffd54f,
      shield: 0x38e8ff,
      boost: 0xff8c2b,
      multiplier: 0xffee58,
      super_jump: 0x69ff47,
      resurrection: 0xff528b
    };

    this.powerUpMats = {};
    this.powerUpShellMats = {};
    this.powerUpHaloMats = {};
    const white = new THREE.Color(0xffffff);

    for (const [key, col] of Object.entries(pColors)) {
      const brightCore = new THREE.Color(col).lerp(white, 0.38);
      this.powerUpMats[key] = new THREE.MeshStandardMaterial({
        color: brightCore,
        emissive: col,
        emissiveIntensity: 2.45,
        roughness: 0.18,
        metalness: 0.10
      });

      this.powerUpShellMats[key] = new THREE.MeshBasicMaterial({
        color: col,
        transparent: true,
        opacity: 0.20,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: true
      });

      this.powerUpHaloMats[key] = new THREE.SpriteMaterial({
        map: this.powerBoxHaloTex,
        color: col,
        transparent: true,
        opacity: 0.30,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: true
      });
    }
  }

  createPowerBoxMesh(type) {
    const coreMat = this.powerUpMats[type] || this.powerUpMats.magnet;
    const shellMat = this.powerUpShellMats[type] || this.powerUpShellMats.magnet;
    const haloMat = this.powerUpHaloMats[type] || this.powerUpHaloMats.magnet;

    const group = new THREE.Group();

    const coreMesh = new THREE.Mesh(this.powerBoxCoreGeo, coreMat);
    group.add(coreMesh);

    const frameMesh = new THREE.Mesh(this.powerBoxFrameGeo, this.powerBoxFrameMat);
    frameMesh.castShadow = true;
    group.add(frameMesh);

    const shellMesh = new THREE.Mesh(this.powerBoxShellGeo, shellMat);
    group.add(shellMesh);

    const haloSprite = new THREE.Sprite(haloMat);
    haloSprite.scale.set(1.6, 1.6, 1.0);
    group.add(haloSprite);

    group.powerUpType = type;
    group.baseY = 1.2;
    group.age = 0;
    group.phaseOffset = 0;
    return group;
  }

  initInstancedMesh() {
    // Single draw call for all coins!
    this.coinInstancedMesh = new THREE.InstancedMesh(
      this.coinGeo,
      this.coinMat,
      this.maxCoins
    );
    this.coinInstancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.coinInstancedMesh.castShadow = true;
    this.coinInstancedMesh.frustumCulled = false;
    this.coinInstancedMesh.count = 0;
    this.scene.add(this.coinInstancedMesh);

    // Pre-allocate logical coins
    for (let i = 0; i < this.maxCoins; i++) {
      this.coins.push({
        active: false,
        x: 0,
        y: 0,
        z: 0,
        isMagnetized: false
      });
    }
  }

  prewarmPools() {
    ['ruby', 'emerald', 'sapphire'].forEach(type => {
      for (let i = 0; i < 4; i++) {
        const mesh = new THREE.Mesh(this.gemGeo, this.gemConfigs[type].mat);
        mesh.gemType = type;
        mesh.gemConfig = this.gemConfigs[type];
        mesh.visible = false;
        this.gemPool[type].push(mesh);
      }
    });

    POWER_UP_TYPES.forEach(type => {
      for (let i = 0; i < 2; i++) {
        const box = this.createPowerBoxMesh(type);
        box.visible = false;
        this.powerUpPool[type].push(box);
      }
    });
  }

  spawnCoin(laneIndex, y, z) {
    for (let i = 0; i < this.maxCoins; i++) {
      const c = this.coins[i];
      if (!c.active) {
        c.active = true;
        c.x = laneIndex * this.laneWidth;
        c.y = y;
        c.z = z;
        c.isMagnetized = false;
        return;
      }
    }
  }

  spawnGem(laneIndex, y, z, type = 'emerald') {
    const cfg = this.gemConfigs[type] || this.gemConfigs.emerald;
    let mesh = this.gemPool[type] && this.gemPool[type].pop();

    if (!mesh) {
      mesh = new THREE.Mesh(this.gemGeo, cfg.mat);
      mesh.gemType = type;
      mesh.gemConfig = cfg;
    }

    mesh.position.set(laneIndex * this.laneWidth, y, z);
    mesh.active = true;
    mesh.visible = true;

    this.scene.add(mesh);
    this.activeGems.push(mesh);
  }

  spawnPowerUpPickup(type, laneIndex, y, z) {
    let box = this.powerUpPool[type] && this.powerUpPool[type].pop();

    if (!box) {
      box = this.createPowerBoxMesh(type);
    }

    box.baseY = y;
    box.age = 0;
    box.phaseOffset = Math.abs(z * 0.17) % (Math.PI * 2);
    box.position.set(laneIndex * this.laneWidth, y, z);
    box.rotation.set(0, 0, 0);
    box.active = true;
    box.visible = true;

    this.scene.add(box);
    this.activePowerUpPickups.push(box);
  }

  spawnPattern(segmentZ, biomeId) {
    const lanes = [-1, 0, 1];
    const roll = Math.random();

    if (roll < 0.45) {
      const lane = lanes[Math.floor(Math.random() * 3)];
      for (let i = 0; i < 6; i++) {
        const cz = segmentZ - 8 + i * 2.8;
        this.spawnCoin(lane, 0.55, cz);
      }
    } else if (roll < 0.70) {
      const lane = lanes[Math.floor(Math.random() * 3)];
      for (let i = 0; i < 5; i++) {
        const cz = segmentZ - 6 + i * 2.8;
        const cy = 0.55 + Math.sin((i / 4) * Math.PI) * 1.6;
        this.spawnCoin(lane, cy, cz);
      }
    } else if (roll < 0.85) {
      const lane = lanes[Math.floor(Math.random() * 3)];
      const gemTypes = ['ruby', 'emerald', 'sapphire'];
      const gType = gemTypes[Math.floor(Math.random() * gemTypes.length)];
      this.spawnGem(lane, 1.2, segmentZ, gType);
    } else {
      const lane = lanes[Math.floor(Math.random() * 3)];
      const pType = POWER_UP_TYPES[Math.floor(Math.random() * POWER_UP_TYPES.length)];
      this.spawnPowerUpPickup(pType, lane, 1.18, segmentZ);
    }
  }

  update(delta, player, isMagnetActive, onCoinCollect, onGemCollect, onPowerUpCollect) {
    if (!player) return;

    const px = player.position.x;
    const py = player.position.y;
    const pz = player.position.z;
    const magnetRange = 14.0;

    this.globalCoinAngle += delta * 4.5;
    this.glowTime += delta;

    // Pulse emissive & halo brightness smoothly across shared Power Box materials (zero allocations)
    for (let i = 0; i < POWER_UP_TYPES.length; i++) {
      const type = POWER_UP_TYPES[i];
      const pulse = Math.sin(this.glowTime * 4.2 + i * 0.85);
      this.powerUpMats[type].emissiveIntensity = 2.45 + pulse * 0.45;
      this.powerUpShellMats[type].opacity = 0.19 + pulse * 0.05;
      this.powerUpHaloMats[type].opacity = 0.30 + pulse * 0.07;
    }

    // 1. Update Logical Coins & Build Instanced Matrix Buffer
    let renderedCount = 0;

    for (let i = 0; i < this.maxCoins; i++) {
      const coin = this.coins[i];
      if (!coin.active) continue;

      // Magnet pull
      if (isMagnetActive) {
        const dz = Math.abs(coin.z - pz);
        if (dz < magnetRange) {
          coin.isMagnetized = true;
          const lerpT = Math.min(1.0, delta * 12.0);
          coin.x += (px - coin.x) * lerpT;
          coin.y += (py + 0.8 - coin.y) * lerpT;
          coin.z += (pz - coin.z) * lerpT;
        }
      }

      // Proximity check with player
      const dz = Math.abs(coin.z - pz);
      if (dz < 1.6) {
        const dx = coin.x - px;
        const dy = coin.y - py;
        const distSq = dx * dx + dy * dy + dz * dz;

        if (distSq < 2.0) {
          // Collected!
          this.particleSystem.emitCoinBurst(coin.x, coin.y, coin.z);
          if (onCoinCollect) onCoinCollect();
          coin.active = false;
          continue;
        }
      }

      // Recycle passed coins
      if (coin.z > pz + 12) {
        coin.active = false;
        continue;
      }

      // Update transformation matrix in InstancedMesh
      _dummy.position.set(coin.x, coin.y, coin.z);
      _dummy.rotation.set(Math.PI / 2, 0, this.globalCoinAngle);
      _dummy.updateMatrix();

      this.coinInstancedMesh.setMatrixAt(renderedCount, _dummy.matrix);
      renderedCount++;
    }

    this.coinInstancedMesh.count = renderedCount;
    this.coinInstancedMesh.instanceMatrix.needsUpdate = true;
    this.activeCoinCount = renderedCount;

    // 2. Gems Update (Pooled)
    for (let i = this.activeGems.length - 1; i >= 0; i--) {
      const gem = this.activeGems[i];
      gem.rotation.y += delta * 3.0;

      const dz = Math.abs(gem.position.z - pz);
      if (dz < 1.8) {
        const distSq = gem.position.distanceToSquared(player.position);
        if (distSq < 2.56) {
          this.particleSystem.emitGemBurst(gem.position.x, gem.position.y, gem.position.z, gem.gemConfig);
          if (onGemCollect) onGemCollect(gem.gemConfig);

          this.scene.remove(gem);
          gem.active = false;
          gem.visible = false;
          this.activeGems.splice(i, 1);
          if (this.gemPool[gem.gemType]) this.gemPool[gem.gemType].push(gem);
          continue;
        }
      }

      if (gem.position.z > pz + 12) {
        this.scene.remove(gem);
        gem.active = false;
        gem.visible = false;
        this.activeGems.splice(i, 1);
        if (this.gemPool[gem.gemType]) this.gemPool[gem.gemType].push(gem);
      }
    }

    // 3. Glowing Power Boxes Update (Pooled)
    for (let i = this.activePowerUpPickups.length - 1; i >= 0; i--) {
      const pup = this.activePowerUpPickups[i];
      pup.age = (pup.age || 0) + delta;

      // Subtle hover & gentle rotation for clear silhouette at running speed
      const baseY = pup.baseY !== undefined ? pup.baseY : 1.18;
      pup.position.y = baseY + Math.sin(pup.age * 2.6 + (pup.phaseOffset || 0)) * 0.085;
      pup.rotation.y += delta * 1.55;
      pup.rotation.x = Math.sin(pup.age * 1.8 + (pup.phaseOffset || 0)) * 0.14;
      pup.rotation.z = Math.cos(pup.age * 1.4 + (pup.phaseOffset || 0)) * 0.10;

      const dz = Math.abs(pup.position.z - pz);
      if (dz < 1.8) {
        const distSq = pup.position.distanceToSquared(player.position);
        if (distSq < 2.56) {
          this.particleSystem.emitShieldPulse(pup.position.x, pup.position.y, pup.position.z);
          if (onPowerUpCollect) onPowerUpCollect(pup.powerUpType);

          this.scene.remove(pup);
          pup.active = false;
          pup.visible = false;
          this.activePowerUpPickups.splice(i, 1);
          if (this.powerUpPool[pup.powerUpType]) this.powerUpPool[pup.powerUpType].push(pup);
          continue;
        }
      }

      if (pup.position.z > pz + 12) {
        this.scene.remove(pup);
        pup.active = false;
        pup.visible = false;
        this.activePowerUpPickups.splice(i, 1);
        if (this.powerUpPool[pup.powerUpType]) this.powerUpPool[pup.powerUpType].push(pup);
      }
    }
  }

  getPooledCount() {
    let gems = 0;
    for (const k of Object.keys(this.gemPool)) gems += this.gemPool[k].length;
    let pups = 0;
    for (const k of Object.keys(this.powerUpPool)) pups += this.powerUpPool[k].length;
    return gems + pups;
  }

  getInstancedCoinCount() {
    return this.activeCoinCount;
  }

  clear() {
    this.glowTime = 0;

    for (let i = 0; i < this.maxCoins; i++) {
      this.coins[i].active = false;
    }
    this.coinInstancedMesh.count = 0;
    this.coinInstancedMesh.instanceMatrix.needsUpdate = true;
    this.activeCoinCount = 0;

    for (const g of this.activeGems) {
      this.scene.remove(g);
      g.active = false;
      g.visible = false;
      if (this.gemPool[g.gemType]) this.gemPool[g.gemType].push(g);
    }
    this.activeGems = [];

    for (const p of this.activePowerUpPickups) {
      this.scene.remove(p);
      p.active = false;
      p.visible = false;
      p.rotation.set(0, 0, 0);
      if (this.powerUpPool[p.powerUpType]) this.powerUpPool[p.powerUpType].push(p);
    }
    this.activePowerUpPickups = [];
  }
}
