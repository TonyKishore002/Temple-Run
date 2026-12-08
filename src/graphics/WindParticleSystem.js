import * as THREE from 'three';

/**
 * AAA Wind-Blown Environmental Particle System (Instanced Leaves & Paper Scraps)
 * Real-time 3D aerodynamics: tumbling leaves, fluttering newspapers, dust motes
 * and turbulent gusts passing through streetlight cones and building alleyways.
 */
export class WindParticleSystem {
  constructor(scene) {
    this.scene = scene;

    this.maxLeaves = 90;
    this.activeLeafLimit = 90;
    this.maxPapers = 45;
    this.activePaperLimit = 45;

    this.wind = new THREE.Vector3(2.8, 0.4, -1.5);
    this.gustTimer = 0;
    this.gustStrength = 1.0;

    this.initLeaves();
    this.initPapers();
  }

  initLeaves() {
    // Curled leaf geometry: quad with central crease
    const leafGeo = new THREE.PlaneGeometry(0.18, 0.13, 2, 2);
    // Add subtle organic curve to the leaf geometry
    const pos = leafGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const z = (Math.abs(pos.getX(i)) > 0.05) ? 0.03 : 0.0;
      pos.setZ(i, z);
    }
    leafGeo.computeVertexNormals();

    this.leafMaterial = new THREE.MeshStandardMaterial({
      roughness: 0.85,
      metalness: 0.05,
      side: THREE.DoubleSide
    });

    this.leafMesh = new THREE.InstancedMesh(leafGeo, this.leafMaterial, this.maxLeaves);
    this.leafMesh.frustumCulled = false;
    this.scene.add(this.leafMesh);

    // Realistic decayed autumn and soot-covered leaf palette
    const leafPalette = [
      new THREE.Color('#4a2e16'),
      new THREE.Color('#3b2210'),
      new THREE.Color('#5a3a1e'),
      new THREE.Color('#2f3319'),
      new THREE.Color('#664120'),
      new THREE.Color('#281c14')
    ];

    this.leavesData = [];
    const dummy = new THREE.Object3D();

    for (let i = 0; i < this.maxLeaves; i++) {
      const col = leafPalette[i % leafPalette.length];
      this.leafMesh.setColorAt(i, col);

      const data = {
        x: (Math.random() - 0.5) * 14.0,
        y: 0.15 + Math.random() * 4.5,
        z: (Math.random() - 0.8) * 45.0,
        rotX: Math.random() * Math.PI * 2,
        rotY: Math.random() * Math.PI * 2,
        rotZ: Math.random() * Math.PI * 2,
        spinX: (Math.random() - 0.5) * 5.0,
        spinY: (Math.random() - 0.5) * 4.0,
        spinZ: (Math.random() - 0.5) * 6.0,
        flutterFreq: 3.0 + Math.random() * 4.0,
        weight: 0.65 + Math.random() * 0.7,
        scale: 0.75 + Math.random() * 0.5
      };

      this.leavesData.push(data);
      dummy.position.set(data.x, data.y, data.z);
      dummy.scale.set(data.scale, data.scale, data.scale);
      dummy.updateMatrix();
      this.leafMesh.setMatrixAt(i, dummy.matrix);
    }

    this.leafMesh.instanceMatrix.needsUpdate = true;
    if (this.leafMesh.instanceColor) this.leafMesh.instanceColor.needsUpdate = true;
  }

  initPapers() {
    // Fluttering discarded newsprint / warning notice scraps
    const paperGeo = new THREE.PlaneGeometry(0.24, 0.17, 2, 2);
    this.paperMaterial = new THREE.MeshStandardMaterial({
      roughness: 0.92,
      metalness: 0.02,
      side: THREE.DoubleSide
    });

    this.paperMesh = new THREE.InstancedMesh(paperGeo, this.paperMaterial, this.maxPapers);
    this.paperMesh.frustumCulled = false;
    this.scene.add(this.paperMesh);

    const paperPalette = [
      new THREE.Color('#948b7f'),
      new THREE.Color('#ad9e8e'),
      new THREE.Color('#787067'),
      new THREE.Color('#b5a695')
    ];

    this.papersData = [];
    const dummy = new THREE.Object3D();

    for (let i = 0; i < this.maxPapers; i++) {
      const col = paperPalette[i % paperPalette.length];
      this.paperMesh.setColorAt(i, col);

      const data = {
        x: (Math.random() - 0.5) * 14.0,
        y: 0.2 + Math.random() * 5.0,
        z: (Math.random() - 0.8) * 45.0,
        rotX: Math.random() * Math.PI * 2,
        rotY: Math.random() * Math.PI * 2,
        rotZ: Math.random() * Math.PI * 2,
        spinX: (Math.random() - 0.5) * 6.5,
        spinY: (Math.random() - 0.5) * 3.5,
        spinZ: (Math.random() - 0.5) * 8.0,
        flutterFreq: 4.5 + Math.random() * 5.0,
        weight: 0.45 + Math.random() * 0.55,
        scale: 0.85 + Math.random() * 0.45
      };

      this.papersData.push(data);
      dummy.position.set(data.x, data.y, data.z);
      dummy.scale.set(data.scale, data.scale, data.scale);
      dummy.updateMatrix();
      this.paperMesh.setMatrixAt(i, dummy.matrix);
    }

    this.paperMesh.instanceMatrix.needsUpdate = true;
    if (this.paperMesh.instanceColor) this.paperMesh.instanceColor.needsUpdate = true;
  }

  setGraphicsPreset(preset) {
    if (preset === 'low') {
      this.activeLeafLimit = 25;
      this.activePaperLimit = 12;
    } else if (preset === 'medium') {
      this.activeLeafLimit = 55;
      this.activePaperLimit = 28;
    } else {
      this.activeLeafLimit = 90;
      this.activePaperLimit = 45;
    }
  }

  update(delta, playerPos, windVector = null) {
    if (!playerPos) return;

    // Environmental gust modulation
    this.gustTimer += delta;
    this.gustStrength = 1.0 + Math.sin(this.gustTimer * 1.8) * 0.55 + Math.sin(this.gustTimer * 4.2) * 0.3;

    if (windVector) {
      this.wind.copy(windVector);
    } else {
      const now = performance.now() * 0.001;
      this.wind.x = (2.2 + Math.sin(now * 1.4) * 1.6) * this.gustStrength;
      this.wind.z = (-1.5 + Math.cos(now * 1.1) * 1.2) * this.gustStrength;
      this.wind.y = (0.2 + Math.sin(now * 2.5) * 0.5);
    }

    const dummy = new THREE.Object3D();
    const pX = playerPos.x;
    const pZ = playerPos.z;
    const minZ = pZ - 36.0;
    const maxZ = pZ + 12.0;
    const halfW = 8.5;

    // 1. Update Leaves
    for (let i = 0; i < this.maxLeaves; i++) {
      if (i >= this.activeLeafLimit) {
        dummy.position.set(0, -100, 0);
        dummy.updateMatrix();
        this.leafMesh.setMatrixAt(i, dummy.matrix);
        continue;
      }

      const l = this.leavesData[i];
      const flutter = Math.sin(this.gustTimer * l.flutterFreq + i) * 1.4;

      l.x += (this.wind.x * 0.8 + flutter * 0.4) * delta;
      l.y += (this.wind.y - l.weight * 1.8 + flutter * 0.5) * delta;
      l.z += (this.wind.z * 0.9) * delta;

      l.rotX += l.spinX * delta;
      l.rotY += l.spinY * delta;
      l.rotZ += l.spinZ * delta;

      // Ground or volume wrap
      if (l.y <= 0.08) {
        l.y = 0.08;
        // Occasional gust pickup
        if (Math.random() < 0.06 * this.gustStrength) {
          l.y = 1.0 + Math.random() * 3.5;
        }
      }

      if (l.z < minZ) {
        l.z += 48.0;
        l.x = pX + (Math.random() - 0.5) * 14.0;
        l.y = 0.5 + Math.random() * 4.0;
      } else if (l.z > maxZ) {
        l.z -= 48.0;
        l.x = pX + (Math.random() - 0.5) * 14.0;
        l.y = 0.5 + Math.random() * 4.0;
      }

      if (Math.abs(l.x - pX) > halfW) {
        l.x = pX + (Math.random() - 0.5) * 14.0;
      }

      dummy.position.set(l.x, l.y, l.z);
      dummy.rotation.set(l.rotX, l.rotY, l.rotZ);
      dummy.scale.set(l.scale, l.scale, l.scale);
      dummy.updateMatrix();
      this.leafMesh.setMatrixAt(i, dummy.matrix);
    }
    this.leafMesh.instanceMatrix.needsUpdate = true;

    // 2. Update Newspaper / Scrap Papers
    for (let i = 0; i < this.maxPapers; i++) {
      if (i >= this.activePaperLimit) {
        dummy.position.set(0, -100, 0);
        dummy.updateMatrix();
        this.paperMesh.setMatrixAt(i, dummy.matrix);
        continue;
      }

      const p = this.papersData[i];
      const flutter = Math.sin(this.gustTimer * p.flutterFreq + i * 2) * 2.2;

      p.x += (this.wind.x * 1.1 + flutter * 0.6) * delta;
      p.y += (this.wind.y * 1.2 - p.weight * 1.2 + flutter * 0.8) * delta;
      p.z += (this.wind.z * 1.1) * delta;

      p.rotX += p.spinX * delta;
      p.rotY += p.spinY * delta;
      p.rotZ += p.spinZ * delta;

      if (p.y <= 0.08) {
        p.y = 0.08;
        if (Math.random() < 0.08 * this.gustStrength) {
          p.y = 1.2 + Math.random() * 4.0;
        }
      }

      if (p.z < minZ) {
        p.z += 48.0;
        p.x = pX + (Math.random() - 0.5) * 14.0;
        p.y = 0.8 + Math.random() * 4.5;
      } else if (p.z > maxZ) {
        p.z -= 48.0;
        p.x = pX + (Math.random() - 0.5) * 14.0;
        p.y = 0.8 + Math.random() * 4.5;
      }

      if (Math.abs(p.x - pX) > halfW) {
        p.x = pX + (Math.random() - 0.5) * 14.0;
      }

      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(p.rotX, p.rotY, p.rotZ);
      dummy.scale.set(p.scale, p.scale, p.scale);
      dummy.updateMatrix();
      this.paperMesh.setMatrixAt(i, dummy.matrix);
    }
    this.paperMesh.instanceMatrix.needsUpdate = true;
  }

  destroy() {
    this.scene.remove(this.leafMesh);
    this.leafMesh.geometry.dispose();
    this.leafMaterial.dispose();

    this.scene.remove(this.paperMesh);
    this.paperMesh.geometry.dispose();
    this.paperMaterial.dispose();
  }
}
