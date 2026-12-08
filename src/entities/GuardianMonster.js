import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const ROAD_HALF_LIMIT = 4.0;

/**
 * Zombie & Midnight Stalker Pursuer Pack (Horror Chase System)
 * Unified chase controller managing the lead Midnight Stalker and
 * two flanking infected zombie pursuers with shared merged geometries,
 * spring-damped lane tracking, yaw steering, and fair chase-distance mechanics.
 */
export class GuardianMonster {
  constructor(scene, textureGenerator) {
    this.scene = scene;
    this.textureGenerator = textureGenerator;

    // Chase-Distance Tuning (positive offset = meters BEHIND the runner along +Z)
    this.defaultZOffset = 4.1;
    this.minChaseZOffset = 1.60;   // Closest non-lethal chase offset behind runner
    this.catchZOffset = 1.15;      // Final grab pose during Game Over
    this.maxZOffset = 5.3;         // Maximum fall-back distance during Speed Boost / Shield reprieve
    this.catchHitThreshold = 2.95; // Colliding while targetZOffset <= threshold triggers catch

    this.targetZOffset = this.defaultZOffset;
    this.currentZOffset = this.defaultZOffset;
    this.chaseVelocityZ = 0;

    this.laneX = 0;
    this.flankSign = 1;
    this.position = new THREE.Vector3(0, 0, this.defaultZOffset);

    // Movement & Threat State
    this.strideCycle = 0;
    this.isRoaring = false;
    this.roarTimer = 0;
    this.recoveryDelay = 0;
    this.isCatching = false;

    // Animation update throttling (URO) for distant background updates
    this.animSkip = false;

    // Build shared materials and merged zombie pack rigs
    this.mesh = new THREE.Group();
    this.pursuers = [];
    this.buildSharedResources();
    this.buildMonsterPack();
    this.scene.add(this.mesh);
  }

  buildSharedResources() {
    // Weathered corpse skin (pale gray-green moonlight visibility against dark asphalt)
    this.skinMat = new THREE.MeshStandardMaterial({
      color: 0x627366,
      roughness: 0.72,
      metalness: 0.10,
      emissive: 0x111a14,
      emissiveIntensity: 0.32
    });

    // Tattered weathered charcoal-olive zombie clothing catching moonlight rims
    this.coatMat = new THREE.MeshStandardMaterial({
      color: 0x26313a,
      roughness: 0.82,
      metalness: 0.18,
      emissive: 0x090e14,
      emissiveIntensity: 0.25
    });

    // Alpha Stalker darker worn trench mantle
    this.alphaCoatMat = new THREE.MeshStandardMaterial({
      color: 0x1e262f,
      roughness: 0.74,
      metalness: 0.24,
      emissive: 0x0b121b,
      emissiveIntensity: 0.28
    });

    // Pale moonlit spectral undead eyes (facing -Z toward runner)
    this.eyeMat = new THREE.MeshStandardMaterial({
      color: 0xdcf2ff,
      emissive: 0x9ac8eb,
      emissiveIntensity: 1.15,
      roughness: 0.2
    });

    // Shared bone-level merged geometries (keeps draw calls low on integrated GPUs)
    this.geometries = {};

    // Torso (sculpted tapered chest + hunched shoulders + spine + tattered strips)
    const chestGeo = new THREE.CylinderGeometry(0.36, 0.25, 1.08, 10);
    chestGeo.scale(1.18, 1.0, 0.72);
    const spineHump = new THREE.SphereGeometry(0.28, 8, 8);
    spineHump.scale(1.15, 0.9, 0.95);
    spineHump.translate(0, 0.34, 0.14);
    const collarRag = new THREE.CylinderGeometry(0.24, 0.34, 0.26, 8);
    collarRag.translate(0, 0.52, 0.02);
    const torsoParts = [chestGeo, spineHump, collarRag];
    for (let r = -0.28; r <= 0.28; r += 0.22) {
      const rib = new THREE.CylinderGeometry(0.34, 0.32, 0.07, 8);
      rib.scale(1.20, 1.0, 0.78);
      rib.translate(0, r, -0.02);
      torsoParts.push(rib);
    }
    for (let t = 0; t < 3; t++) {
      const strip = new THREE.BoxGeometry(0.13, 0.92, 0.05);
      strip.rotateX(0.22);
      strip.translate((t - 1) * 0.22, -0.56, 0.22);
      torsoParts.push(strip);
    }
    this.geometries.torso = BufferGeometryUtils.mergeGeometries(
      torsoParts.map(g => (g.index ? g.toNonIndexed() : g)),
      false
    );

    // Sculpted Organic Zombie Cranium + Exposed Neck + Sunken Cheeks/Brow (uses skinMat so head reads clearly!)
    const neck = new THREE.CylinderGeometry(0.14, 0.18, 0.32, 8);
    neck.rotateX(-0.25);
    neck.translate(0, -0.22, 0.04);
    const cranium = new THREE.SphereGeometry(0.26, 10, 8);
    cranium.scale(0.88, 1.12, 1.02);
    cranium.translate(0, 0.06, 0.0);
    const brow = new THREE.BoxGeometry(0.36, 0.09, 0.14);
    brow.translate(0, 0.11, -0.20);
    this.geometries.head = BufferGeometryUtils.mergeGeometries(
      [neck, cranium, brow].map(g => (g.index ? g.toNonIndexed() : g)),
      false
    );

    // Eyes (merged left & right facing -Z)
    const eyeL = new THREE.SphereGeometry(0.042, 6, 6);
    eyeL.translate(-0.11, 0.04, -0.24);
    const eyeR = new THREE.SphereGeometry(0.042, 6, 6);
    eyeR.translate(0.11, 0.04, -0.24);
    this.geometries.eyes = BufferGeometryUtils.mergeGeometries(
      [eyeL, eyeR].map(g => (g.index ? g.toNonIndexed() : g)),
      false
    );

    // Ragged disheveled hair / tattered hood cap on crown & back of cranium
    const hairBack = new THREE.CylinderGeometry(0.24, 0.21, 0.36, 8, 1, false, Math.PI * 0.65, Math.PI * 0.7);
    hairBack.scale(0.95, 1.0, 1.15);
    hairBack.translate(0, 0.14, 0.05);
    const tuft1 = new THREE.ConeGeometry(0.09, 0.24, 5);
    tuft1.rotateX(0.45);
    tuft1.translate(-0.10, 0.30, 0.12);
    const tuft2 = new THREE.ConeGeometry(0.10, 0.28, 5);
    tuft2.rotateX(0.32);
    tuft2.translate(0.08, 0.32, 0.10);
    const hairCap = new THREE.SphereGeometry(0.245, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.48);
    hairCap.scale(0.92, 1.02, 1.04);
    hairCap.translate(0, 0.11, 0.02);
    this.geometries.headHair = BufferGeometryUtils.mergeGeometries(
      [hairBack, tuft1, tuft2, hairCap].map(g => (g.index ? g.toNonIndexed() : g)),
      false
    );

    // Unhinged Jaw
    const jaw = new THREE.CylinderGeometry(0.14, 0.11, 0.22, 8);
    jaw.scale(1.1, 1.0, 1.3);
    jaw.translate(0, -0.08, -0.08);
    this.geometries.jaw = jaw;

    // Upper Arm (with shoulder hump)
    const upperArm = new THREE.CylinderGeometry(0.12, 0.10, 0.95, 6);
    upperArm.translate(0, -0.475, 0);
    const shoulder = new THREE.SphereGeometry(0.14, 6, 6);
    this.geometries.upperArm = BufferGeometryUtils.mergeGeometries(
      [upperArm, shoulder].map(g => (g.index ? g.toNonIndexed() : g)),
      false
    );

    // Forearm + Elongated Clawed Hand
    const fore = new THREE.CylinderGeometry(0.10, 0.08, 1.05, 6);
    fore.translate(0, -0.525, 0);
    const palm = new THREE.BoxGeometry(0.16, 0.16, 0.22);
    palm.translate(0, -1.08, -0.04);
    const forearmParts = [fore, palm];
    for (let f = -0.06; f <= 0.06; f += 0.06) {
      const claw = new THREE.ConeGeometry(0.032, 0.30, 4);
      claw.rotateX(Math.PI * 0.72);
      claw.translate(f, -1.20, -0.14);
      forearmParts.push(claw);
    }
    this.geometries.forearm = BufferGeometryUtils.mergeGeometries(
      forearmParts.map(g => (g.index ? g.toNonIndexed() : g)),
      false
    );

    // Thigh
    const thigh = new THREE.CylinderGeometry(0.15, 0.12, 0.92, 6);
    thigh.translate(0, -0.46, 0);
    this.geometries.thigh = thigh;

    // Calf + Forward Foot
    const calf = new THREE.CylinderGeometry(0.12, 0.085, 0.96, 6);
    calf.translate(0, -0.48, 0);
    const foot = new THREE.BoxGeometry(0.18, 0.13, 0.44);
    foot.translate(0, -0.90, -0.14);
    this.geometries.calf = BufferGeometryUtils.mergeGeometries(
      [calf, foot].map(g => (g.index ? g.toNonIndexed() : g)),
      false
    );
  }

  buildMonsterPack() {
    // 1 Alpha Stalker Leader + 2 Flanking Zombies sharing pre-built geometries
    const configs = [
      {
        id: 'alpha',
        scaleX: 0.72,
        scaleY: 0.76,
        scaleZ: 0.72,
        coatMat: this.alphaCoatMat,
        baseFlankX: 0,
        zLag: 0.0,
        phaseOffset: 0.0,
        stiffness: 34.0,
        damping: 10.5,
        strideMul: 1.0,
        hunchLean: 0.28
      },
      {
        id: 'flank_left',
        scaleX: 0.62,
        scaleY: 0.62,
        scaleZ: 0.62,
        coatMat: this.coatMat,
        baseFlankX: -1.45,
        zLag: -0.15,
        phaseOffset: 2.1,
        stiffness: 24.0,
        damping: 9.0,
        strideMul: 1.08,
        hunchLean: 0.42
      },
      {
        id: 'flank_right',
        scaleX: 0.64,
        scaleY: 0.64,
        scaleZ: 0.64,
        coatMat: this.coatMat,
        baseFlankX: 1.45,
        zLag: 0.22,
        phaseOffset: 4.3,
        stiffness: 22.0,
        damping: 8.8,
        strideMul: 0.95,
        hunchLean: 0.38
      }
    ];

    configs.forEach((cfg) => {
      const pursuer = this.createZombieRig(cfg);
      this.pursuers.push(pursuer);
      this.mesh.add(pursuer.root);
    });
  }

  createZombieRig(cfg) {
    const root = new THREE.Group();
    const bodyRoot = new THREE.Group();
    bodyRoot.scale.set(cfg.scaleX, cfg.scaleY, cfg.scaleZ);
    root.add(bodyRoot);

    // Pelvis at hip height (legs touch y = 0)
    const pelvisY = 1.885;
    const torso = new THREE.Group();
    torso.position.y = pelvisY;
    bodyRoot.add(torso);

    const torsoMesh = new THREE.Mesh(this.geometries.torso, cfg.coatMat);
    torsoMesh.position.y = 0.55;
    torsoMesh.castShadow = true;
    torso.add(torsoMesh);

    // Head & Jaw
    const head = new THREE.Group();
    head.position.set(0, 1.32, -0.08);
    torso.add(head);

    const headMesh = new THREE.Mesh(this.geometries.head, this.skinMat);
    headMesh.castShadow = true;
    head.add(headMesh);

    const hairMesh = new THREE.Mesh(this.geometries.headHair, cfg.coatMat);
    hairMesh.castShadow = true;
    head.add(hairMesh);

    const eyesMesh = new THREE.Mesh(this.geometries.eyes, this.eyeMat);
    head.add(eyesMesh);

    const jaw = new THREE.Group();
    jaw.position.set(0, -0.22, -0.06);
    head.add(jaw);

    const jawMesh = new THREE.Mesh(this.geometries.jaw, this.skinMat);
    jawMesh.castShadow = true;
    jaw.add(jawMesh);

    // Arms (exposed zombie skin forearms)
    const buildArm = (sideX) => {
      const arm = new THREE.Group();
      arm.position.set(sideX * 0.48, 0.95, -0.02);

      const upper = new THREE.Mesh(this.geometries.upperArm, cfg.coatMat);
      upper.castShadow = true;
      arm.add(upper);

      const forearm = new THREE.Group();
      forearm.position.y = -0.95;
      arm.add(forearm);

      const foreMesh = new THREE.Mesh(this.geometries.forearm, this.skinMat);
      foreMesh.castShadow = true;
      forearm.add(foreMesh);

      arm.forearm = forearm;
      torso.add(arm);
      return arm;
    };

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);

    // Legs
    const buildLeg = (sideX) => {
      const leg = new THREE.Group();
      leg.position.set(sideX * 0.24, pelvisY, 0);

      const thigh = new THREE.Mesh(this.geometries.thigh, cfg.coatMat);
      thigh.castShadow = true;
      leg.add(thigh);

      const calf = new THREE.Group();
      calf.position.y = -0.92;
      leg.add(calf);

      const calfMesh = new THREE.Mesh(this.geometries.calf, this.skinMat);
      calfMesh.castShadow = true;
      calf.add(calfMesh);

      leg.calf = calf;
      bodyRoot.add(leg);
      return leg;
    };

    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);

    return {
      cfg,
      root,
      bodyRoot,
      torso,
      head,
      jaw,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      pelvisY,
      posX: cfg.baseFlankX,
      velX: 0,
      posZ: this.defaultZOffset + cfg.zLag,
      yaw: 0
    };
  }

  /**
   * Normalized proximity tension [0.0 = safe / far back, 1.0 = caught / grabbing].
   */
  getThreatRatio() {
    return THREE.MathUtils.clamp((5.0 - this.currentZOffset) / (5.0 - this.catchZOffset), 0.0, 1.0);
  }

  /**
   * Called when player stumbles or hits an obstacle without shield protection.
   * Returns true if the zombies were already close enough to catch the player.
   */
  onObstacleMistake(severity = 0.5) {
    if (this.isCatching) return true;

    // If zombies are already right behind the player, collision lets them grab you!
    if (this.targetZOffset <= this.catchHitThreshold || this.currentZOffset <= 2.35) {
      return true;
    }

    const closeDelta = THREE.MathUtils.lerp(1.5, 2.15, THREE.MathUtils.clamp(severity, 0, 1));
    this.targetZOffset = Math.max(this.minChaseZOffset, this.targetZOffset - closeDelta);
    this.isRoaring = true;
    this.roarTimer = 2.0;
    this.recoveryDelay = 1.8; // Hold threat close before clean running starts rebuilding distance
    return false;
  }

  /**
   * Pushes zombies back on shield break, resurrection, or defensive power-up.
   */
  pushBack(distance = 0.9) {
    if (this.isCatching) return;
    this.targetZOffset = Math.min(this.maxZOffset, this.targetZOffset + distance);
    this.recoveryDelay = 0;
  }

  /**
   * Called continuously while Speed Boost is active so the runner outruns the pack.
   */
  applyBoostEscape(delta) {
    if (this.isCatching) return;
    this.targetZOffset = Math.min(this.maxZOffset, this.targetZOffset + 1.8 * delta);
    this.recoveryDelay = 0;
  }

  surgeForward() {
    this.targetZOffset = Math.max(this.minChaseZOffset, Math.min(this.targetZOffset, 2.65));
    this.isRoaring = true;
    this.roarTimer = 2.0;
    this.recoveryDelay = 1.6;
  }

  fallBack() {
    this.targetZOffset = Math.min(this.maxZOffset, Math.max(this.defaultZOffset, this.targetZOffset + 1.0));
  }

  normalizeDistance() {
    this.targetZOffset = this.defaultZOffset;
  }

  catchPlayer() {
    this.isCatching = true;
    this.isRoaring = true;
    this.roarTimer = 3.0;
    this.targetZOffset = this.catchZOffset;
  }

  reset(playerPos) {
    const px = playerPos ? playerPos.x : 0;
    const pz = playerPos ? playerPos.z : 0;

    this.laneX = px;
    this.targetZOffset = this.defaultZOffset;
    this.currentZOffset = this.defaultZOffset;
    this.chaseVelocityZ = 0;
    this.isCatching = false;
    this.isRoaring = false;
    this.roarTimer = 0;
    this.recoveryDelay = 0;
    this.strideCycle = 0;

    this.position.set(px, 0, pz + this.currentZOffset);
    this.mesh.position.set(0, 0, 0);

    for (let i = 0; i < this.pursuers.length; i++) {
      const p = this.pursuers[i];
      p.posX = THREE.MathUtils.clamp(px + p.cfg.baseFlankX, -ROAD_HALF_LIMIT, ROAD_HALF_LIMIT);
      p.velX = 0;
      p.posZ = pz + this.defaultZOffset + p.cfg.zLag;
      p.yaw = 0;
      p.root.position.set(p.posX, 0, p.posZ);
      p.root.rotation.set(0, 0, 0);
    }
  }

  update(delta, playerPos, playerSpeed, onFootstep) {
    if (!playerPos || delta <= 0) return;

    // 1. Recovery timer & gradual distance opening during clean mistake-free running
    if (!this.isCatching) {
      if (this.recoveryDelay > 0) {
        this.recoveryDelay = Math.max(0, this.recoveryDelay - delta);
      } else if (this.targetZOffset < this.defaultZOffset) {
        this.targetZOffset = Math.min(this.defaultZOffset, this.targetZOffset + 0.22 * delta);
      } else if (this.targetZOffset > this.defaultZOffset) {
        this.targetZOffset = Math.max(this.defaultZOffset, this.targetZOffset - 0.18 * delta);
      }
    }

    if (this.isRoaring) {
      this.roarTimer -= delta;
      if (this.roarTimer <= 0) {
        this.isRoaring = false;
      }
    }

    // 2. Smooth acceleration/deceleration on Chase Z-Offset (critically damped, zero snapping)
    const minAllowedZ = this.isCatching ? this.catchZOffset : this.minChaseZOffset;
    const clampedTargetZ = THREE.MathUtils.clamp(this.targetZOffset, minAllowedZ, this.maxZOffset);
    const zDiff = clampedTargetZ - this.currentZOffset;
    const zStiff = zDiff < 0 ? 18.0 : 9.0;
    const zDamp = zDiff < 0 ? 7.5 : 5.5;
    this.chaseVelocityZ += (zDiff * zStiff - this.chaseVelocityZ * zDamp) * delta;
    this.currentZOffset += this.chaseVelocityZ * delta;
    this.currentZOffset = THREE.MathUtils.clamp(this.currentZOffset, minAllowedZ, this.maxZOffset);

    const threatRatio = this.getThreatRatio();
    // Converge pack tightly toward runner's lane when danger is high or catching
    const lockFactor = this.isCatching ? 1.0 : THREE.MathUtils.clamp((threatRatio - 0.35) / 0.55, 0.0, 1.0);

    // 3. Stride timing
    const effectiveSpeed = this.isCatching ? 18.0 : Math.max(14.0, playerSpeed);
    const strideFreq = Math.min(22.0, effectiveSpeed * 0.58);
    const prevStride = this.strideCycle;
    this.strideCycle += delta * strideFreq;

    if (!this.isCatching && Math.sin(this.strideCycle) > 0.95 && Math.sin(prevStride) <= 0.95) {
      if (onFootstep) onFootstep(this.position);
    }

    // Animation throttling only if distant
    this.animSkip = !this.animSkip;
    const animateDetail = !(this.animSkip && this.currentZOffset > 7.5);

    // 4. Update each zombie's smooth steering, road clamping, and gait
    for (let i = 0; i < this.pursuers.length; i++) {
      const p = this.pursuers[i];
      const cfg = p.cfg;

      // Target X steers toward the player's lane with organic flank spread that narrows on surge
      let desiredOffset;
      if (i === 0) {
        desiredOffset = THREE.MathUtils.clamp(-playerPos.x * 0.22, -0.75, 0.75) * (1.0 - lockFactor);
      } else {
        desiredOffset = cfg.baseFlankX * (1.0 - 0.38 * lockFactor);
      }

      const rawTargetX = playerPos.x + desiredOffset;
      const targetX = THREE.MathUtils.clamp(rawTargetX, -ROAD_HALF_LIMIT, ROAD_HALF_LIMIT);

      // Spring-damped lateral acceleration toward target lane
      const xAccel = (targetX - p.posX) * cfg.stiffness - p.velX * cfg.damping;
      p.velX += xAccel * delta;
      p.posX += p.velX * delta;
      p.posX = THREE.MathUtils.clamp(p.posX, -ROAD_HALF_LIMIT, ROAD_HALF_LIMIT);

      // Smooth Z tracking (strictly behind playerPos.z so zombies never pass through!)
      const zSpreadScale = 1.0 - 0.45 * lockFactor;
      const desiredZ = playerPos.z + Math.max(minAllowedZ, this.currentZOffset + cfg.zLag * zSpreadScale);
      const zBlendRate = Math.min(1.0, (i === 0 ? 18.0 : 12.0) * delta);
      p.posZ += (desiredZ - p.posZ) * zBlendRate;
      if (p.posZ < playerPos.z + minAllowedZ) {
        p.posZ = playerPos.z + minAllowedZ;
      }

      // Grounded on asphalt track (y = 0) so zombies don't levitate when runner jumps
      p.root.position.set(p.posX, 0, p.posZ);

      // Smooth yaw turning toward movement vector (-Z forward) + subtle turn lean
      const targetYaw = THREE.MathUtils.clamp(Math.atan2(-p.velX, Math.max(10.0, effectiveSpeed)), -0.42, 0.42);
      p.yaw += (targetYaw - p.yaw) * Math.min(1.0, 10.0 * delta);
      p.root.rotation.y = p.yaw;
      p.root.rotation.z = THREE.MathUtils.clamp(-p.velX * 0.022, -0.16, 0.16);

      if (i === 0) {
        this.laneX = p.posX;
        this.position.set(p.posX, 0, p.posZ);
      }

      if (animateDetail) {
        this.animatePursuerGait(p, this.strideCycle * cfg.strideMul + cfg.phaseOffset, threatRatio, playerPos);
      }
    }
  }

  animatePursuerGait(p, cycle, threatRatio, playerPos) {
    const sinC = Math.sin(cycle);
    const cosC = Math.cos(cycle);
    const cfg = p.cfg;
    const isAggro = this.isRoaring || this.isCatching || threatRatio > 0.65;

    // Look slightly toward runner's X + creepy feral head twitch
    const lookAngle = THREE.MathUtils.clamp(-(playerPos.x - p.posX) * 0.14, -0.35, 0.35);

    if (isAggro) {
      p.jaw.rotation.x = 0.45 + Math.sin(cycle * 2.6) * 0.22;
      p.head.rotation.x = -0.32 + Math.sin(cycle * 2.1) * 0.12;
      p.head.rotation.y = lookAngle + Math.sin(cycle * 3.2) * 0.14;
      p.head.rotation.z = Math.cos(cycle * 1.4) * 0.10;
    } else {
      p.jaw.rotation.x = 0.16 + Math.sin(cycle * 1.7) * 0.08;
      p.head.rotation.x = -0.18;
      p.head.rotation.y = lookAngle + Math.sin(cycle * 1.2) * 0.08;
      p.head.rotation.z = Math.sin(cycle * 0.9) * 0.08;
    }

    // Zombie stalking leg stride (forward drive & bent knee kickback)
    const legAmp = isAggro ? 0.96 : 0.82;
    p.leftLeg.rotation.x = sinC * legAmp;
    p.rightLeg.rotation.x = -sinC * legAmp;

    p.leftLeg.calf.rotation.x = Math.max(0.12, -sinC * 1.15);
    p.rightLeg.calf.rotation.x = Math.max(0.12, sinC * 1.15);

    // Outstretched grasping zombie arms reaching toward runner
    if (this.isCatching || this.isRoaring) {
      p.leftArm.rotation.x = -1.42 + sinC * 0.22;
      p.rightArm.rotation.x = -1.42 - sinC * 0.22;
      p.leftArm.forearm.rotation.x = -0.25;
      p.rightArm.forearm.rotation.x = -0.25;
    } else {
      const reachBias = -0.95 - threatRatio * 0.35;
      p.leftArm.rotation.x = reachBias - sinC * 0.45;
      p.rightArm.rotation.x = reachBias + sinC * 0.45;
      p.leftArm.forearm.rotation.x = -0.35 + Math.max(0, sinC * 0.32);
      p.rightArm.forearm.rotation.x = -0.35 + Math.max(0, -sinC * 0.32);
    }

    // Predatory hunched torso lean + stride hip sway
    p.torso.rotation.x = cfg.hunchLean + Math.abs(cosC) * 0.08 + threatRatio * 0.10;
    p.torso.rotation.y = sinC * 0.14;
    p.torso.rotation.z = cosC * 0.05;
    p.bodyRoot.position.y = Math.abs(cosC) * 0.12;
  }
}
