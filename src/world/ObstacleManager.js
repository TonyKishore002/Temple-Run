import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export class ObstacleManager {
  constructor(scene, textureGenerator) {
    this.scene = scene;
    this.textureGenerator = textureGenerator;
    this.activeObstacles = [];
    
    this.obstaclePool = {
      jump_hurdle: [],     // Hazard Barricade
      fallen_log: [],      // Fallen Utility Pole
      slide_arch: [],      // Hanging Wires & Sign
      swinging_blade: [],  // Swinging High-Voltage Cable
      lane_pillar: [],     // Destroyed Car Wreckage
      fire_vent: []        // Burning Oil Drum
    };

    this.laneWidth = 3.2;

    this.initGeometriesAndMaterials();
    this.prewarmPool();
  }

  initGeometriesAndMaterials() {
    // Horror City Materials
    this.metalMat = new THREE.MeshStandardMaterial({
      map: this.textureGenerator.createRustedMetalTexture(),
      roughness: 0.6,
      metalness: 0.75
    });

    this.woodPoleMat = new THREE.MeshStandardMaterial({
      color: 0x241d18,
      roughness: 0.88,
      metalness: 0.1
    });

    this.carMat = new THREE.MeshStandardMaterial({
      color: 0x362d26, // Weathered burnt-out rusted vehicle hull
      metalness: 0.45,
      roughness: 0.82
    });

    this.carChassisMat = new THREE.MeshStandardMaterial({
      color: 0x14181f, // Soot-blackened frame and chassis
      metalness: 0.6,
      roughness: 0.7
    });

    this.carTailLightMat = new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      emissive: 0x450a0a,
      emissiveIntensity: 0.5,
      roughness: 0.5
    });

    this.carGlassMat = new THREE.MeshStandardMaterial({
      color: 0x090e17,
      roughness: 0.25,
      metalness: 0.7,
      transparent: true,
      opacity: 0.7
    });

    this.hazardStripeMat = new THREE.MeshStandardMaterial({
      color: 0x6e5720, // Weathered grime-stained roadblock yellow
      roughness: 0.88,
      metalness: 0.15
    });

    this.fireMat = new THREE.MeshStandardMaterial({
      color: 0xff6600,
      emissive: 0xff4400,
      emissiveIntensity: 3.5,
      roughness: 0.2
    });

    // 1. HAZARD CONSTRUCTION BARRICADE (Jump Obstacle)
    const boardTop = new THREE.BoxGeometry(2.8, 0.45, 0.12);
    boardTop.translate(0, 0.65, 0);

    const legL = new THREE.BoxGeometry(0.14, 0.85, 0.8);
    legL.translate(-1.25, 0.42, 0);

    const legR = new THREE.BoxGeometry(0.14, 0.85, 0.8);
    legR.translate(1.25, 0.42, 0);

    const cleanBarricade = [boardTop, legL, legR].map(g => g.index ? g.toNonIndexed() : g);
    this.mergedBarricadeGeo = BufferGeometryUtils.mergeGeometries(cleanBarricade, false);

    // 2. FALLEN UTILITY TELEPHONE POLE (Jump Obstacle)
    const poleTrunk = new THREE.CylinderGeometry(0.28, 0.35, 2.9, 8);
    poleTrunk.rotateZ(Math.PI / 2);
    poleTrunk.translate(0, 0.28, 0);

    const crossArm = new THREE.BoxGeometry(0.16, 0.9, 0.16);
    crossArm.translate(-1.1, 0.42, 0);

    const cleanPole = [poleTrunk, crossArm].map(g => g.index ? g.toNonIndexed() : g);
    this.mergedPoleGeo = BufferGeometryUtils.mergeGeometries(cleanPole, false);

    // 3. HANGING UTILITY WIRES & COLLAPSED STREET SIGN (Slide Obstacle)
    const archTopGeo = new THREE.BoxGeometry(3.0, 0.55, 0.45);
    archTopGeo.translate(0, 2.15, 0);

    const hangingSign = new THREE.BoxGeometry(1.6, 0.6, 0.08);
    hangingSign.translate(0, 1.6, 0);

    const leftWire = new THREE.CylinderGeometry(0.04, 0.04, 2.8, 6);
    leftWire.translate(-1.3, 1.4, 0);

    const rightWire = new THREE.CylinderGeometry(0.04, 0.04, 2.8, 6);
    rightWire.translate(1.3, 1.4, 0);

    const cleanArch = [archTopGeo, hangingSign, leftWire, rightWire].map(g => g.index ? g.toNonIndexed() : g);
    this.mergedArchGeo = BufferGeometryUtils.mergeGeometries(cleanArch, false);

    // 4. DESTROYED CAR WRECKAGE (Dodge Lane-Switch Obstacle)
    const carChassis = new THREE.BoxGeometry(2.4, 0.85, 3.8);
    carChassis.translate(0, 0.5, 0);

    const carCabin = new THREE.BoxGeometry(2.0, 0.75, 2.0);
    carCabin.translate(0, 1.25, -0.2);

    const wheelFL = new THREE.CylinderGeometry(0.35, 0.35, 0.28, 8);
    wheelFL.rotateZ(Math.PI / 2);
    wheelFL.translate(-1.15, 0.35, 1.2);

    const wheelFR = wheelFL.clone();
    wheelFR.translate(2.3, 0, 0);

    const wheelBL = wheelFL.clone();
    wheelBL.translate(0, 0, -2.4);

    const wheelBR = wheelFR.clone();
    wheelBR.translate(0, 0, -2.4);

    const cleanCar = [carChassis, carCabin, wheelFL, wheelFR, wheelBL, wheelBR].map(g => g.index ? g.toNonIndexed() : g);
    this.mergedCarGeo = BufferGeometryUtils.mergeGeometries(cleanCar, false);

    // 4B. VICTORIAN HEARSE CARRIAGE (Dodge Lane Obstacle - Reference Image 2)
    const carrBody = new THREE.BoxGeometry(1.8, 1.6, 2.8);
    carrBody.translate(0, 1.35, -0.2);
    const carrRoof = new THREE.BoxGeometry(1.9, 0.2, 3.0);
    carrRoof.translate(0, 2.25, -0.2);
    const carrBench = new THREE.BoxGeometry(1.4, 0.4, 0.7);
    carrBench.translate(0, 1.05, 1.3);
    const carrWheelRearL = new THREE.TorusGeometry(0.75, 0.045, 6, 12);
    carrWheelRearL.rotateY(Math.PI / 2);
    carrWheelRearL.translate(-1.0, 0.75, -1.0);
    const carrWheelRearR = carrWheelRearL.clone();
    carrWheelRearR.translate(2.0, 0, 0);
    const carrWheelFrontL = new THREE.TorusGeometry(0.55, 0.04, 6, 12);
    carrWheelFrontL.rotateY(Math.PI / 2);
    carrWheelFrontL.translate(-1.0, 0.55, 1.1);
    const carrWheelFrontR = carrWheelFrontL.clone();
    carrWheelFrontR.translate(2.0, 0, 0);
    const cleanCarriage = [carrBody, carrRoof, carrBench, carrWheelRearL, carrWheelRearR, carrWheelFrontL, carrWheelFrontR].map(g => g.index ? g.toNonIndexed() : g);
    this.mergedCarriageGeo = BufferGeometryUtils.mergeGeometries(cleanCarriage, false);

    this.carriageMat = new THREE.MeshStandardMaterial({
      color: 0x161311,
      roughness: 0.65,
      metalness: 0.35
    });

    // 5. BURNING RUSTED OIL DRUM (Jump Obstacle)
    const drumBody = new THREE.CylinderGeometry(0.42, 0.42, 0.95, 8);
    drumBody.translate(0, 0.48, 0);
    this.drumGeo = drumBody;
    this.flameConeGeo = new THREE.ConeGeometry(0.3, 0.75, 6);
    this.flameConeGeo.translate(0, 1.2, 0);

    // 6. SWINGING HIGH-VOLTAGE LIVE CABLE (Pendulum Obstacle)
    this.axeRodGeo = new THREE.CylinderGeometry(0.04, 0.04, 3.4, 6);
    this.axeBladeGeo = new THREE.BoxGeometry(0.8, 0.6, 0.5); // Transformer box
  }

  prewarmPool() {
    const types = ['jump_hurdle', 'fallen_log', 'slide_arch', 'swinging_blade', 'lane_pillar', 'fire_vent'];
    types.forEach(type => {
      for (let i = 0; i < 4; i++) {
        const obs = this.createObstacleMesh(type);
        obs.visible = false;
        this.obstaclePool[type].push(obs);
      }
    });
  }

  createObstacleMesh(type) {
    let mesh;
    const boxCollider = new THREE.Box3();

    switch (type) {
      case 'jump_hurdle': {
        // Hazard Barricade
        mesh = new THREE.Mesh(this.mergedBarricadeGeo, this.hazardStripeMat);
        mesh.castShadow = true;
        mesh.actionRequired = 'jump';
        mesh.safeJumpHeight = 0.9;
        break;
      }

      case 'fallen_log': {
        // Fallen Utility Telephone Pole
        mesh = new THREE.Mesh(this.mergedPoleGeo, this.woodPoleMat);
        mesh.castShadow = true;
        mesh.actionRequired = 'jump';
        mesh.safeJumpHeight = 0.8;
        break;
      }

      case 'slide_arch': {
        // Low Overhead Wires & Sign
        mesh = new THREE.Mesh(this.mergedArchGeo, this.metalMat);
        mesh.castShadow = true;
        mesh.actionRequired = 'slide';
        mesh.safeSlideHeight = 0.8;
        break;
      }

      case 'lane_pillar': {
        // Abandoned Smashed Vehicle or Victorian Hearse Carriage (Reference Image 2!)
        const isCarriage = Math.random() < 0.55;
        const geo = isCarriage ? this.mergedCarriageGeo : this.mergedCarGeo;
        const mat = isCarriage ? this.carriageMat : this.carMat;
        mesh = new THREE.Mesh(geo, mat);
        mesh.castShadow = true;
        mesh.actionRequired = 'dodge';
        break;
      }

      case 'fire_vent': {
        // Flaming Rusted Oil Barrel
        mesh = new THREE.Group();
        const drum = new THREE.Mesh(this.drumGeo, this.metalMat);
        drum.castShadow = true;
        mesh.add(drum);

        const flame = new THREE.Mesh(this.flameConeGeo, this.fireMat);
        mesh.add(flame);

        mesh.actionRequired = 'jump';
        mesh.safeJumpHeight = 0.75;
        break;
      }

      case 'swinging_blade': {
        // Swinging Live Cable & Transformer
        mesh = new THREE.Group();
        const rod = new THREE.Mesh(this.axeRodGeo, this.metalMat);
        rod.position.y = 2.4;
        mesh.add(rod);

        const box = new THREE.Mesh(this.axeBladeGeo, this.metalMat);
        box.position.set(0, 1.0, 0);
        box.castShadow = true;
        mesh.add(box);

        mesh.isSwinging = true;
        mesh.swingTime = Math.random() * Math.PI * 2;
        mesh.actionRequired = 'slide';
        break;
      }
    }

    mesh.obstacleType = type;
    mesh.boxCollider = boxCollider;
    return mesh;
  }

  spawnObstaclePattern(zPos, biomeId, difficultyMultiplier = 1.0) {
    const availableLanes = [-1, 0, 1];
    const roll = Math.random();

    if (roll < 0.28) {
      const targetLanes = Math.random() < 0.5 ? [availableLanes[Math.floor(Math.random() * 3)]] : [-1, 1];
      targetLanes.forEach(lane => {
        this.spawnSingleObstacle('jump_hurdle', lane, zPos);
      });
    } else if (roll < 0.55) {
      const freeLane = availableLanes[Math.floor(Math.random() * 3)];
      availableLanes.forEach(lane => {
        if (lane !== freeLane) {
          this.spawnSingleObstacle('lane_pillar', lane, zPos);
        }
      });
    } else if (roll < 0.78) {
      const laneCount = Math.random() < 0.4 ? 3 : 2;
      for (let i = 0; i < laneCount; i++) {
        this.spawnSingleObstacle('slide_arch', availableLanes[i], zPos);
      }
    } else if (roll < 0.90) {
      const lane = availableLanes[Math.floor(Math.random() * 3)];
      this.spawnSingleObstacle('fallen_log', lane, zPos);
    } else {
      const type = (roll < 0.95) ? 'fire_vent' : 'swinging_blade';
      const lane = availableLanes[Math.floor(Math.random() * 3)];
      this.spawnSingleObstacle(type, lane, zPos);
    }
  }

  spawnSingleObstacle(type, laneIndex, zPos) {
    let obs = this.obstaclePool[type] && this.obstaclePool[type].pop();
    if (!obs) {
      obs = this.createObstacleMesh(type);
    }

    obs.laneIndex = laneIndex;
    obs.position.set(laneIndex * this.laneWidth, 0, zPos);
    obs.active = true;
    obs.visible = true;

    this.scene.add(obs);
    this.activeObstacles.push(obs);
    this.updateObstacleCollider(obs);
  }

  updateObstacleCollider(obs) {
    const halfW = 1.35;
    const halfD = 0.5;
    let minY = 0;
    let maxY = 2.5;

    if (obs.actionRequired === 'jump') {
      maxY = obs.safeJumpHeight || 0.85;
    } else if (obs.actionRequired === 'slide') {
      minY = obs.safeSlideHeight || 0.8;
      maxY = 3.0;
    }

    obs.boxCollider.min.set(
      obs.position.x - halfW,
      obs.position.y + minY,
      obs.position.z - halfD
    );
    obs.boxCollider.max.set(
      obs.position.x + halfW,
      obs.position.y + maxY,
      obs.position.z + halfD
    );
  }

  update(delta, playerPos) {
    for (let i = 0; i < this.activeObstacles.length; i++) {
      const obs = this.activeObstacles[i];
      if (obs.isSwinging) {
        obs.swingTime += delta * 3.5;
        obs.rotation.z = Math.sin(obs.swingTime) * 0.7;
        this.updateObstacleCollider(obs);
      }
    }

    if (playerPos) {
      for (let i = this.activeObstacles.length - 1; i >= 0; i--) {
        const obs = this.activeObstacles[i];
        if (obs.position.z > playerPos.z + 15) {
          this.scene.remove(obs);
          obs.active = false;
          obs.visible = false;
          this.activeObstacles.splice(i, 1);
          
          if (this.obstaclePool[obs.obstacleType]) {
            this.obstaclePool[obs.obstacleType].push(obs);
          }
        }
      }
    }
  }

  checkCollision(player) {
    if (player.isDead) return null;

    const pBox = player.collider;
    const pPos = player.position;

    for (let i = 0; i < this.activeObstacles.length; i++) {
      const obs = this.activeObstacles[i];
      if (!obs.active) continue;

      if (Math.abs(obs.position.z - pPos.z) > 1.8) continue;
      if (Math.abs(obs.position.x - pPos.x) > 1.6) continue;

      if (pBox.intersectsBox(obs.boxCollider)) {
        if (obs.actionRequired === 'jump' && player.position.y >= obs.safeJumpHeight - 0.1) {
          continue;
        }
        if (obs.actionRequired === 'slide' && player.isSliding) {
          continue;
        }

        return obs;
      }
    }

    return null;
  }

  getPooledCount() {
    let count = 0;
    for (const key of Object.keys(this.obstaclePool)) {
      count += this.obstaclePool[key].length;
    }
    return count;
  }

  clear() {
    for (const obs of this.activeObstacles) {
      this.scene.remove(obs);
      obs.active = false;
      obs.visible = false;
      if (this.obstaclePool[obs.obstacleType]) {
        this.obstaclePool[obs.obstacleType].push(obs);
      }
    }
    this.activeObstacles = [];
  }
}
