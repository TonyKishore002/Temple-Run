import * as THREE from 'three';

export class PlayerCharacter {
  constructor(scene, textureGenerator, characterId = 'drake', particles = null) {
    this.scene = scene;
    this.textureGenerator = textureGenerator;
    this.characterId = characterId;
    this.particles = particles;

    // Movement & Lane System
    this.laneWidth = 3.2;
    this.currentLane = 0; // -1: Left, 0: Center, 1: Right
    this.targetX = 0;
    this.laneSwitchSpeed = 16.0;

    // Position & Physics
    this.position = new THREE.Vector3(0, 0, 0);
    this.velocity = new THREE.Vector3(0, 0, 0);
    this.baseSpeed = 22.0;
    this.currentSpeed = this.baseSpeed;
    this.maxSpeed = 48.0;

    // Jump & Slide State
    this.isGrounded = true;
    this.isJumping = false;
    this.isSliding = false;
    this.isDead = false;
    this.isStumbling = false;
    this.stumbleTimer = 0;

    this.jumpVelocity = 15.5;
    this.gravity = -44.0;
    this.slideDuration = 0.75;
    this.slideTimer = 0;

    // Lane Transition (Cubic Hermite S-Curve)
    this.startX = 0;
    this.laneProgress = 1.0;
    this.laneDuration = 0.16; // 160ms snappy transition

    // Input Buffering & Coyote Time
    this.jumpBufferTimer = 0;
    this.coyoteTimer = 0.09;

    // Weight Impact & Landing Knee-Flex Squash
    this.landingSquash = 0.0;

    // Smooth Pose Blending Factors (eliminates bone snapping)
    this.slideBlend = 0.0;
    this.jumpBlend = 0.0;
    this.stumbleBlend = 0.0;

    // Bounding Box Dimensions (aligned with world obstacles)
    this.hitboxHeight = 1.8;
    this.hitboxRadius = 0.55;

    // Animation & Procedural Rig
    this.runCycle = 0;
    this.leanAngle = 0;
    this.lastSineSwing = 0;

    // Build the Realistic 3D Character Model
    this.mesh = new THREE.Group();

    // Visual model parent group: rotated 180 degrees around local Y so character faces the road (away from camera)
    this.modelGroup = new THREE.Group();
    this.modelGroup.rotation.y = Math.PI;
    this.mesh.add(this.modelGroup);

    this.buildCharacterModel();
    this.scene.add(this.mesh);

    // Collision Box Helper
    this.collider = new THREE.Box3();
    this.updateCollider();

    // Audio & Environment Callbacks
    this.onStep = null;
    this.onLand = null;
    this.onJump = null;
    this.onSlide = null;
  }

  buildCharacterModel() {
    // Survivor horror themes: realistic distressed field wear, dark palettes, wet weather gear
    const themes = {
      drake: {
        name: 'John Walker (Survivor)',
        jacket: '#1a2026',    // Dark distressed military field coat
        shirt: '#242a30',     // Weathered tactical undershirt
        pants: '#16191d',     // Charcoal tactical cargo trousers
        boots: '#0d0f12',     // Heavy muddy combat boots
        hat: '#181b20',       // Dark waterproof survivor hood
        skin: '#b8947e',      // Grim weathered survivor skin tone
        stubble: true,
        hair: 0x1a1512,       // Dark disheveled wet hair
        scarf: '#1c1f24',     // Tactical rain neck gaiter
        gloves: '#101316',    // Dark reinforced tactical gloves
        eyeColor: '#4a6075'   // Cold weary survivor gaze
      },
      elena: {
        name: 'Sarah Cross (Scout)',
        jacket: '#1c2422',    // Olive-charcoal survival jacket
        shirt: '#222827',     // Dark ripstop canvas
        pants: '#181c1b',     // Weathered combat trousers
        boots: '#0d100f',     // Mud-stained tactical boots
        hat: '#151c1a',       // Dark waterproof scout hood
        skin: '#c4a28c',      // Weathered pale complexion
        stubble: false,
        hair: 0x221a15,
        scarf: '#1b2220',
        gloves: '#101413',
        eyeColor: '#3a584a'
      },
      kaelen: {
        name: 'Reese Kane (Operator)',
        jacket: '#141618',    // Midnight urban assault parka
        shirt: '#1c1e22',     // Thermal tactical shirt
        pants: '#121416',     // Matte black operator cargo
        boots: '#0a0b0d',     // Heavy steel-toe combat boots
        hat: '#111315',       // Tactical storm balaclava hood
        skin: '#8a6248',      // Deep weathered bronze tone
        stubble: true,
        hair: 0x080808,
        scarf: '#141618',
        gloves: '#0a0c0e',
        eyeColor: '#524438'
      },
      victor: {
        name: 'Dr. Marcus Vance (Investigator)',
        jacket: '#221c18',    // Weathered distressed leather coat
        shirt: '#1a1816',     // Charcoal vest
        pants: '#171513',     // Dark heavy wool trousers
        boots: '#0e0c0b',     // Weathered leather boots
        hat: '#1c1714',       // Dark weathered leather rain hood
        skin: '#ba9880',      // Grizzled weathered skin tone
        stubble: true,
        hair: 0x3a3836,
        scarf: '#201a16',
        gloves: '#120f0d',
        eyeColor: '#4a5560'
      }
    };

    const c = themes[this.characterId] || themes.drake;

    // --- HIGH-FIDELITY PROCEDURAL PBR MATERIALS ---
    const skinTex = this.textureGenerator.createCharacterSkinTexture({ tone: c.skin, stubble: false });
    const faceTex = this.textureGenerator.createCharacterSkinTexture({ tone: c.skin, stubble: c.stubble });
    const skinNorm = this.textureGenerator.createSkinNormalTexture();

    const skinMat = new THREE.MeshStandardMaterial({
      map: skinTex,
      normalMap: skinNorm,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.62,
      metalness: 0.05
    });

    const faceMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      normalMap: skinNorm,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.58,
      metalness: 0.05
    });

    const eyeTex = this.textureGenerator.createCharacterEyeTexture({ color: c.eyeColor });
    const eyeMat = new THREE.MeshStandardMaterial({
      map: eyeTex,
      roughness: 0.12,
      metalness: 0.08
    });

    const jacketTex = this.textureGenerator.createCharacterLeatherTexture({ color: c.jacket });
    const leatherNorm = this.textureGenerator.createLeatherNormalTexture();
    const jacketMat = new THREE.MeshStandardMaterial({
      map: jacketTex,
      normalMap: leatherNorm,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: 0.65,
      metalness: 0.12
    });

    const shirtTex = this.textureGenerator.createCharacterFabricTexture({ color: c.shirt, type: 'canvas' });
    const fabricNorm = this.textureGenerator.createFabricNormalTexture();
    const shirtMat = new THREE.MeshStandardMaterial({
      map: shirtTex,
      normalMap: fabricNorm,
      normalScale: new THREE.Vector2(0.6, 0.6),
      roughness: 0.82,
      metalness: 0.02
    });

    const pantsTex = this.textureGenerator.createCharacterFabricTexture({ color: c.pants, type: 'cargo' });
    const pantsMat = new THREE.MeshStandardMaterial({
      map: pantsTex,
      normalMap: fabricNorm,
      normalScale: new THREE.Vector2(0.65, 0.65),
      roughness: 0.78,
      metalness: 0.05
    });

    const bootsTex = this.textureGenerator.createBootTexture({ color: c.boots });
    const bootsMat = new THREE.MeshStandardMaterial({
      map: bootsTex,
      normalMap: leatherNorm,
      normalScale: new THREE.Vector2(0.8, 0.8),
      roughness: 0.55,
      metalness: 0.22
    });

    const hatTex = this.textureGenerator.createCharacterLeatherTexture({ color: c.hat });
    const hatMat = new THREE.MeshStandardMaterial({
      map: hatTex,
      normalMap: leatherNorm,
      normalScale: new THREE.Vector2(0.6, 0.6),
      roughness: 0.72,
      metalness: 0.08
    });

    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      roughness: 0.28,
      metalness: 0.88
    });

    const idolTex = this.textureGenerator.createIdolTexture({ color: c.idol, eyeColor: c.idolEye });
    const idolMat = new THREE.MeshStandardMaterial({
      map: idolTex,
      roughness: 0.24,
      metalness: 0.92,
      emissive: c.idolEye || 0x221a10,
      emissiveIntensity: 0.35
    });

    const scarfTex = this.textureGenerator.createCharacterFabricTexture({ color: c.scarf, type: 'linen' });
    const scarfMat = new THREE.MeshStandardMaterial({
      map: scarfTex,
      normalMap: fabricNorm,
      roughness: 0.8,
      metalness: 0.02
    });

    const hairMat = new THREE.MeshStandardMaterial({
      color: c.hair,
      roughness: 0.84,
      metalness: 0.08
    });

    const gloveTex = this.textureGenerator.createCharacterLeatherTexture({ color: c.gloves });
    const gloveMat = new THREE.MeshStandardMaterial({
      map: gloveTex,
      normalMap: leatherNorm,
      roughness: 0.6,
      metalness: 0.18
    });

    // --- SKELETAL RIG & SCULPTED ANATOMY ---

    // 1. Root Pelvis
    this.pelvis = new THREE.Group();
    this.pelvis.position.y = 0.95;
    this.modelGroup.add(this.pelvis);

    // 2. Torso Group
    this.torso = new THREE.Group();
    this.pelvis.add(this.torso);

    // Sculpted Athletic Chest (V-Taper Chest & Back)
    const chestGeo = new THREE.CylinderGeometry(0.35, 0.28, 0.44, 14);
    chestGeo.scale(1.18, 1.0, 0.78);
    const chestMesh = new THREE.Mesh(chestGeo, jacketMat);
    chestMesh.position.y = 0.44;
    chestMesh.castShadow = true;
    this.torso.add(chestMesh);

    // Lower Abdomen & Waist
    const waistGeo = new THREE.CylinderGeometry(0.28, 0.25, 0.28, 14);
    waistGeo.scale(1.12, 1.0, 0.74);
    const waistMesh = new THREE.Mesh(waistGeo, shirtMat);
    waistMesh.position.y = 0.18;
    waistMesh.castShadow = true;
    this.torso.add(waistMesh);

    // Open Jacket Panels & Folded Lapels
    const leftLapelGeo = new THREE.BoxGeometry(0.12, 0.42, 0.05);
    const leftLapel = new THREE.Mesh(leftLapelGeo, jacketMat);
    leftLapel.position.set(-0.16, 0.44, 0.16);
    leftLapel.rotation.y = -0.25;
    leftLapel.rotation.z = -0.08;
    this.torso.add(leftLapel);

    const rightLapel = new THREE.Mesh(leftLapelGeo, jacketMat);
    rightLapel.position.set(0.16, 0.44, 0.16);
    rightLapel.rotation.y = 0.25;
    rightLapel.rotation.z = 0.08;
    this.torso.add(rightLapel);

    // Exposed Collarbone & V-Neck Shirt Center
    const vneckGeo = new THREE.BoxGeometry(0.18, 0.36, 0.04);
    const vneckMesh = new THREE.Mesh(vneckGeo, shirtMat);
    vneckMesh.position.set(0, 0.42, 0.145);
    this.torso.add(vneckMesh);

    const chestSkinGeo = new THREE.BoxGeometry(0.10, 0.14, 0.03);
    const chestSkinMesh = new THREE.Mesh(chestSkinGeo, skinMat);
    chestSkinMesh.position.set(0, 0.52, 0.15);
    this.torso.add(chestSkinMesh);

    // Shoulder Epaulets with Brass Button Studs
    const epauletGeo = new THREE.BoxGeometry(0.18, 0.03, 0.08);
    const leftEpaulet = new THREE.Mesh(epauletGeo, jacketMat);
    leftEpaulet.position.set(-0.32, 0.64, 0);
    leftEpaulet.rotation.z = -0.15;
    this.torso.add(leftEpaulet);

    const rightEpaulet = new THREE.Mesh(epauletGeo, jacketMat);
    rightEpaulet.position.set(0.32, 0.64, 0);
    rightEpaulet.rotation.z = 0.15;
    this.torso.add(rightEpaulet);

    const studGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.02, 8);
    const leftStud = new THREE.Mesh(studGeo, brassMat);
    leftStud.position.set(-0.36, 0.66, 0);
    this.torso.add(leftStud);

    const rightStud = new THREE.Mesh(studGeo, brassMat);
    rightStud.position.set(0.36, 0.66, 0);
    this.torso.add(rightStud);

    // Cross-Body Leather Bandolier / Harness with Brass Buckle
    const bandolierGeo = new THREE.BoxGeometry(0.07, 0.72, 0.025);
    const bandolierMesh = new THREE.Mesh(bandolierGeo, jacketMat);
    bandolierMesh.position.set(0.02, 0.42, 0.16);
    bandolierMesh.rotation.z = 0.55;
    this.torso.add(bandolierMesh);

    const bandolierBuckleGeo = new THREE.BoxGeometry(0.09, 0.06, 0.035);
    const bandolierBuckle = new THREE.Mesh(bandolierBuckleGeo, brassMat);
    bandolierBuckle.position.set(0.02, 0.42, 0.175);
    bandolierBuckle.rotation.z = 0.55;
    this.torso.add(bandolierBuckle);

    // Heavy Leather Utility Belt with Antique Brass Buckle
    const beltGeo = new THREE.CylinderGeometry(0.29, 0.29, 0.08, 16);
    beltGeo.scale(1.14, 1.0, 0.76);
    const beltMesh = new THREE.Mesh(beltGeo, jacketMat);
    beltMesh.position.y = 0.05;
    this.torso.add(beltMesh);

    const beltBuckleGeo = new THREE.BoxGeometry(0.13, 0.09, 0.04);
    const beltBuckle = new THREE.Mesh(beltBuckleGeo, brassMat);
    beltBuckle.position.set(0, 0.05, 0.22);
    this.torso.add(beltBuckle);

    // Dual Leather Utility Pouches on Left Hip
    const pouchGeo = new THREE.BoxGeometry(0.08, 0.12, 0.10);
    const pouch1 = new THREE.Mesh(pouchGeo, jacketMat);
    pouch1.position.set(-0.30, 0.05, 0.04);
    pouch1.castShadow = true;
    this.torso.add(pouch1);

    const pouch2 = new THREE.Mesh(pouchGeo, jacketMat);
    pouch2.position.set(-0.28, 0.05, -0.08);
    pouch2.castShadow = true;
    this.torso.add(pouch2);

    // Explorer Canteen Flask on Rear Hip
    const canteenGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.16, 12);
    const canteenMesh = new THREE.Mesh(canteenGeo, brassMat);
    canteenMesh.position.set(-0.16, 0.06, -0.22);
    canteenMesh.rotation.z = 0.2;
    this.torso.add(canteenMesh);

    // Tactical Survival Holster & Emergency Radio on Right Hip
    this.idolGroup = new THREE.Group();
    this.idolGroup.position.set(0.28, 0.04, 0.08);
    this.torso.add(this.idolGroup);

    const holsterGeo = new THREE.BoxGeometry(0.12, 0.18, 0.09);
    const holsterMesh = new THREE.Mesh(holsterGeo, bootsMat);
    holsterMesh.position.y = -0.06;
    holsterMesh.castShadow = true;
    this.idolGroup.add(holsterMesh);

    const radioAntennaGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.16, 6);
    const radioAntenna = new THREE.Mesh(radioAntennaGeo, brassMat);
    radioAntenna.position.set(0.03, 0.10, 0);
    this.idolGroup.add(radioAntenna);

    // Detailed Expedition Backpack
    const packGeo = new THREE.BoxGeometry(0.48, 0.54, 0.26);
    const packMesh = new THREE.Mesh(packGeo, jacketMat);
    packMesh.position.set(0, 0.42, -0.26);
    packMesh.castShadow = true;
    this.torso.add(packMesh);

    // Backpack Flap & Straps
    const flapGeo = new THREE.BoxGeometry(0.46, 0.16, 0.27);
    const flapMesh = new THREE.Mesh(flapGeo, jacketMat);
    flapMesh.position.set(0, 0.60, -0.26);
    this.torso.add(flapMesh);

    const packBuckleGeo = new THREE.BoxGeometry(0.04, 0.03, 0.02);
    const pBuckleL = new THREE.Mesh(packBuckleGeo, brassMat);
    pBuckleL.position.set(-0.14, 0.40, -0.40);
    this.torso.add(pBuckleL);

    const pBuckleR = new THREE.Mesh(packBuckleGeo, brassMat);
    pBuckleR.position.set(0.14, 0.40, -0.40);
    this.torso.add(pBuckleR);

    // Survival Horror Chest Flashlight
    const flashlightCyl = new THREE.CylinderGeometry(0.045, 0.055, 0.16, 8);
    flashlightCyl.rotateX(Math.PI / 2);
    const flashlightMesh = new THREE.Mesh(flashlightCyl, new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.25 }));
    flashlightMesh.position.set(0.16, 0.38, 0.18);
    this.torso.add(flashlightMesh);

    const lensGeo = new THREE.CircleGeometry(0.045, 8);
    const lensMesh = new THREE.Mesh(lensGeo, new THREE.MeshBasicMaterial({ color: 0xe0f2fe }));
    lensMesh.position.set(0.16, 0.38, 0.26);
    this.torso.add(lensMesh);

    this.flashlight = new THREE.SpotLight(0xdbeafe, 3.2, 28, Math.PI / 5.5, 0.55, 1.8);
    this.flashlight.position.set(0.16, 0.38, 0.27);
    this.flashlightTarget = new THREE.Object3D();
    this.flashlightTarget.position.set(0, 0.2, -18);
    this.mesh.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;
    this.torso.add(this.flashlight);

    // Rolled Sleeping Mat / Survival Bedroll on Top of Backpack
    const bedrollGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.58, 12);
    const bedrollMat = new THREE.MeshStandardMaterial({
      map: this.textureGenerator.createCharacterFabricTexture({ color: '#445533', type: 'canvas' }),
      roughness: 0.9
    });
    const bedrollMesh = new THREE.Mesh(bedrollGeo, bedrollMat);
    bedrollMesh.rotation.z = Math.PI / 2;
    bedrollMesh.position.set(0, 0.74, -0.25);
    bedrollMesh.castShadow = true;
    this.torso.add(bedrollMesh);

    // Cinch straps around bedroll
    const cinchGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.04, 12);
    const cinchL = new THREE.Mesh(cinchGeo, jacketMat);
    cinchL.rotation.z = Math.PI / 2;
    cinchL.position.set(-0.18, 0.74, -0.25);
    this.torso.add(cinchL);

    const cinchR = new THREE.Mesh(cinchGeo, jacketMat);
    cinchR.rotation.z = Math.PI / 2;
    cinchR.position.set(0.18, 0.74, -0.25);
    this.torso.add(cinchR);

    // 3. Neck & Sculpted Head
    this.neck = new THREE.Group();
    this.neck.position.y = 0.68;
    this.torso.add(this.neck);

    // Muscular Neck
    const neckGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.18, 12);
    const neckMesh = new THREE.Mesh(neckGeo, skinMat);
    neckMesh.position.y = 0.08;
    neckMesh.castShadow = true;
    this.neck.add(neckMesh);

    // Explorer Desert Scarf (Shemagh / Neckerchief)
    const scarfRingGeo = new THREE.TorusGeometry(0.16, 0.055, 8, 16);
    scarfRingGeo.rotateX(Math.PI / 2);
    const scarfRing = new THREE.Mesh(scarfRingGeo, scarfMat);
    scarfRing.position.y = 0.02;
    this.neck.add(scarfRing);

    // Dynamic Trailing Scarf Tails (Flutter in wind)
    this.scarfLeft = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.36, 0.015), scarfMat);
    this.scarfLeft.position.set(-0.06, -0.16, -0.16);
    this.neck.add(this.scarfLeft);

    this.scarfRight = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.42, 0.015), scarfMat);
    this.scarfRight.position.set(0.06, -0.19, -0.16);
    this.neck.add(this.scarfRight);

    // Head Base Group
    this.head = new THREE.Group();
    this.head.position.y = 0.22;
    this.neck.add(this.head);

    // Sculpted Cranium
    const craniumGeo = new THREE.SphereGeometry(0.175, 16, 14);
    craniumGeo.scale(0.96, 1.15, 1.05);
    const craniumMesh = new THREE.Mesh(craniumGeo, faceMat);
    craniumMesh.castShadow = true;
    this.head.add(craniumMesh);

    // Sculpted Jawline & Chin
    const jawGeo = new THREE.BoxGeometry(0.22, 0.16, 0.20);
    const jawMesh = new THREE.Mesh(jawGeo, faceMat);
    jawMesh.position.set(0, -0.06, 0.06);
    jawMesh.castShadow = true;
    this.head.add(jawMesh);

    // Sculpted Brow Ridge
    const browGeo = new THREE.BoxGeometry(0.24, 0.04, 0.06);
    const browMesh = new THREE.Mesh(browGeo, faceMat);
    browMesh.position.set(0, 0.06, 0.17);
    browMesh.rotation.x = 0.15;
    this.head.add(browMesh);

    // 3D Realistic Eyeballs with Iris Textures
    const eyeGeo = new THREE.SphereGeometry(0.036, 12, 10);
    const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    leftEye.position.set(-0.068, 0.02, 0.165);
    leftEye.rotation.y = -Math.PI / 2; // Look forward
    this.head.add(leftEye);

    const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    rightEye.position.set(0.068, 0.02, 0.165);
    rightEye.rotation.y = -Math.PI / 2;
    this.head.add(rightEye);

    // Sculpted Nose
    const noseBridgeGeo = new THREE.CylinderGeometry(0.018, 0.028, 0.08, 8);
    const noseBridge = new THREE.Mesh(noseBridgeGeo, faceMat);
    noseBridge.position.set(0, 0.0, 0.20);
    noseBridge.rotation.x = 0.25;
    this.head.add(noseBridge);

    const noseTipGeo = new THREE.SphereGeometry(0.028, 8, 8);
    const noseTip = new THREE.Mesh(noseTipGeo, faceMat);
    noseTip.position.set(0, -0.035, 0.205);
    this.head.add(noseTip);

    // Sculpted Lips
    const lipsGeo = new THREE.BoxGeometry(0.10, 0.025, 0.03);
    const lipsMat = new THREE.MeshStandardMaterial({
      color: 0xb5786a,
      roughness: 0.5
    });
    const lips = new THREE.Mesh(lipsGeo, lipsMat);
    lips.position.set(0, -0.09, 0.17);
    this.head.add(lips);

    // Sculpted Ears
    const earGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.07, 8);
    const leftEar = new THREE.Mesh(earGeo, skinMat);
    leftEar.position.set(-0.17, 0.01, -0.01);
    leftEar.rotation.z = 0.25;
    this.head.add(leftEar);

    const rightEar = new THREE.Mesh(earGeo, skinMat);
    rightEar.position.set(0.17, 0.01, -0.01);
    rightEar.rotation.z = -0.25;
    this.head.add(rightEar);

    // Hair Strands (Sideburns & Nape Framing)
    const hairSideGeo = new THREE.BoxGeometry(0.04, 0.14, 0.08);
    const hairL = new THREE.Mesh(hairSideGeo, hairMat);
    hairL.position.set(-0.165, 0.02, 0.05);
    this.head.add(hairL);

    const hairR = new THREE.Mesh(hairSideGeo, hairMat);
    hairR.position.set(0.165, 0.02, 0.05);
    this.head.add(hairR);

    const hairBackGeo = new THREE.BoxGeometry(0.24, 0.16, 0.08);
    const hairBack = new THREE.Mesh(hairBackGeo, hairMat);
    hairBack.position.set(0, -0.02, -0.14);
    this.head.add(hairBack);

    // --- REALISTIC SURVIVOR STORM HOOD & TACTICAL HEADGEAR ---
    this.hatGroup = new THREE.Group();
    this.hatGroup.position.set(0, 0.12, -0.03);
    this.head.add(this.hatGroup);

    // Weatherproof Rain Hood (Draped back naturally around head & neck)
    const hoodCowlGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.28, 16);
    hoodCowlGeo.scale(1.05, 1.0, 1.15);
    const hoodCowl = new THREE.Mesh(hoodCowlGeo, jacketMat);
    hoodCowl.position.set(0, 0.04, -0.04);
    hoodCowl.castShadow = true;
    this.hatGroup.add(hoodCowl);

    // Weathered Hood Rim / Fold
    const hoodRimGeo = new THREE.TorusGeometry(0.26, 0.04, 8, 20);
    hoodRimGeo.rotateX(Math.PI / 2.3);
    const hoodRim = new THREE.Mesh(hoodRimGeo, jacketMat);
    hoodRim.position.set(0, 0.14, 0.06);
    hoodRim.castShadow = true;
    this.hatGroup.add(hoodRim);

    // Tactical Survivor Goggles (Strap & lenses resting on brow)
    const goggleStrapGeo = new THREE.CylinderGeometry(0.245, 0.245, 0.035, 16);
    goggleStrapGeo.scale(1.02, 1.0, 1.12);
    const goggleStrapMat = new THREE.MeshStandardMaterial({
      color: 0x111417,
      roughness: 0.8
    });
    const goggleStrap = new THREE.Mesh(goggleStrapGeo, goggleStrapMat);
    goggleStrap.position.set(0, 0.08, 0);
    this.hatGroup.add(goggleStrap);

    const goggleLensGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.03, 10);
    goggleLensGeo.rotateX(Math.PI / 2);
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.1,
      metalness: 0.95
    });

    const lensL = new THREE.Mesh(goggleLensGeo, lensMat);
    lensL.position.set(-0.08, 0.08, 0.23);
    this.hatGroup.add(lensL);

    const lensR = new THREE.Mesh(goggleLensGeo, lensMat);
    lensR.position.set(0.08, 0.08, 0.23);
    this.hatGroup.add(lensR);

    // 4. Arms (Left & Right Anatomical Arms with Tactical Gloves)
    this.leftArm = this.buildArm(jacketMat, skinMat, gloveMat, brassMat, true);
    this.leftArm.position.set(-0.40, 0.60, 0);
    this.torso.add(this.leftArm);

    this.rightArm = this.buildArm(jacketMat, skinMat, gloveMat, brassMat, false);
    this.rightArm.position.set(0.40, 0.60, 0);
    this.torso.add(this.rightArm);

    // 5. Legs (Left & Right Muscular Legs with Cargo Pants & Boots)
    this.leftLeg = this.buildLeg(pantsMat, bootsMat, jacketMat, brassMat, true);
    this.leftLeg.position.set(-0.20, 0, 0);
    this.pelvis.add(this.leftLeg);

    this.rightLeg = this.buildLeg(pantsMat, bootsMat, jacketMat, brassMat, false);
    this.rightLeg.position.set(0.20, 0, 0);
    this.pelvis.add(this.rightLeg);

    // Energy Shield Visual (Translucent Hexagonal Sphere)
    const shieldGeo = new THREE.SphereGeometry(1.4, 16, 12);
    this.shieldMat = new THREE.MeshStandardMaterial({
      color: 0x44ddff,
      transparent: true,
      opacity: 0,
      roughness: 0.2,
      metalness: 0.1,
      emissive: 0x0099ff,
      emissiveIntensity: 0.5,
      wireframe: true
    });
    this.shieldMesh = new THREE.Mesh(shieldGeo, this.shieldMat);
    this.shieldMesh.position.y = 0.9;
    this.shieldMesh.visible = false; // Strictly hidden when inactive
    this.mesh.add(this.shieldMesh);
  }

  buildArm(jacketMat, skinMat, gloveMat, brassMat, isLeft) {
    const armGroup = new THREE.Group();

    // Smooth Deltoid Muscle Cap
    const deltoidGeo = new THREE.SphereGeometry(0.125, 10, 10);
    deltoidGeo.scale(1.0, 1.2, 1.0);
    const deltoidMesh = new THREE.Mesh(deltoidGeo, jacketMat);
    deltoidMesh.position.y = -0.06;
    deltoidMesh.castShadow = true;
    armGroup.add(deltoidMesh);

    // Bicep / Upper Arm (Rolled-up leather sleeve)
    const upperArmGeo = new THREE.CylinderGeometry(0.095, 0.085, 0.32, 12);
    const upperArmMesh = new THREE.Mesh(upperArmGeo, jacketMat);
    upperArmMesh.position.y = -0.22;
    upperArmMesh.castShadow = true;
    armGroup.add(upperArmMesh);

    // Rolled Sleeve Leather Cuff
    const cuffGeo = new THREE.CylinderGeometry(0.105, 0.105, 0.05, 12);
    const cuffMesh = new THREE.Mesh(cuffGeo, jacketMat);
    cuffMesh.position.y = -0.37;
    armGroup.add(cuffMesh);

    // Elbow & Forearm Group
    const forearmGroup = new THREE.Group();
    forearmGroup.position.y = -0.40;
    armGroup.add(forearmGroup);

    // Muscular Forearm (Exposed sun-tanned skin)
    const foreGeo = new THREE.CylinderGeometry(0.085, 0.072, 0.34, 12);
    const foreMesh = new THREE.Mesh(foreGeo, skinMat);
    foreMesh.position.y = -0.17;
    foreMesh.castShadow = true;
    forearmGroup.add(foreMesh);

    // Leather Survival Watch / Compass on Left Wrist
    if (isLeft) {
      const strapGeo = new THREE.CylinderGeometry(0.078, 0.078, 0.04, 12);
      const strapMesh = new THREE.Mesh(strapGeo, jacketMat);
      strapMesh.position.y = -0.28;
      forearmGroup.add(strapMesh);

      const compassGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.015, 10);
      compassGeo.rotateX(Math.PI / 2);
      const compassMesh = new THREE.Mesh(compassGeo, brassMat);
      compassMesh.position.set(0, -0.28, 0.08);
      forearmGroup.add(compassMesh);
    }

    // Hand Group: Tactical Fingerless Gloves & Fingers
    const handGroup = new THREE.Group();
    handGroup.position.y = -0.36;
    forearmGroup.add(handGroup);

    // Glove Body (Palm & Back of Hand)
    const palmGeo = new THREE.BoxGeometry(0.11, 0.11, 0.06);
    const palmMesh = new THREE.Mesh(palmGeo, gloveMat);
    palmMesh.position.y = -0.055;
    palmMesh.castShadow = true;
    handGroup.add(palmMesh);

    // Brass Knuckle Protector Studs
    const knuckleGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.01, 8);
    knuckleGeo.rotateX(Math.PI / 2);
    for (let k = -0.035; k <= 0.035; k += 0.024) {
      const kStud = new THREE.Mesh(knuckleGeo, brassMat);
      kStud.position.set(k, -0.09, 0.032);
      handGroup.add(kStud);
    }

    // Sculpted Thumb
    const thumbGeo = new THREE.BoxGeometry(0.03, 0.06, 0.03);
    const thumbMesh = new THREE.Mesh(thumbGeo, skinMat);
    thumbMesh.position.set(isLeft ? 0.06 : -0.06, -0.06, 0.03);
    thumbMesh.rotation.z = isLeft ? -0.4 : 0.4;
    handGroup.add(thumbMesh);

    // Sculpted Fingers (Natural sprint grip curvature)
    const fingerGeo = new THREE.BoxGeometry(0.022, 0.07, 0.025);
    for (let f = 0; f < 4; f++) {
      const fX = -0.033 + f * 0.022;
      const fingerMesh = new THREE.Mesh(fingerGeo, skinMat);
      fingerMesh.position.set(fX, -0.13, 0.01);
      fingerMesh.rotation.x = -0.3; // Curled athletic sprint grip
      handGroup.add(fingerMesh);
    }

    armGroup.forearm = forearmGroup;
    return armGroup;
  }

  buildLeg(pantsMat, bootsMat, jacketMat, brassMat, isLeft) {
    const legGroup = new THREE.Group();

    // Muscular Thigh (Textured Cargo Pants)
    const thighGeo = new THREE.CylinderGeometry(0.14, 0.115, 0.46, 12);
    const thighMesh = new THREE.Mesh(thighGeo, pantsMat);
    thighMesh.position.y = -0.23;
    thighMesh.castShadow = true;
    legGroup.add(thighMesh);

    // Side Cargo Pocket with Button Flap
    const cargoPocketGeo = new THREE.BoxGeometry(0.06, 0.15, 0.12);
    const cargoPocket = new THREE.Mesh(cargoPocketGeo, pantsMat);
    cargoPocket.position.set(isLeft ? -0.14 : 0.14, -0.22, 0.0);
    cargoPocket.castShadow = true;
    legGroup.add(cargoPocket);

    // Drop-Leg Tactical Sidearm Holster on Right Thigh
    if (!isLeft) {
      const holsterGeo = new THREE.BoxGeometry(0.07, 0.20, 0.10);
      const holsterMesh = new THREE.Mesh(holsterGeo, jacketMat);
      holsterMesh.position.set(0.15, -0.25, 0.02);
      legGroup.add(holsterMesh);

      // Dual leg straps
      const strapGeo = new THREE.CylinderGeometry(0.132, 0.132, 0.025, 12);
      const strap1 = new THREE.Mesh(strapGeo, jacketMat);
      strap1.position.y = -0.18;
      legGroup.add(strap1);

      const strap2 = new THREE.Mesh(strapGeo, jacketMat);
      strap2.position.y = -0.31;
      legGroup.add(strap2);

      // Holstered Sidearm Grip
      const gripGeo = new THREE.BoxGeometry(0.035, 0.08, 0.04);
      const gripMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.4, metalness: 0.8 });
      const gripMesh = new THREE.Mesh(gripGeo, gripMat);
      gripMesh.position.set(0.16, -0.13, 0.04);
      gripMesh.rotation.x = -0.4;
      legGroup.add(gripMesh);
    }

    // Knee Group
    const calfGroup = new THREE.Group();
    calfGroup.position.y = -0.46;
    legGroup.add(calfGroup);

    // Reinforced Leather / Canvas Knee Pad
    const kneepadGeo = new THREE.BoxGeometry(0.14, 0.14, 0.05);
    const kneepadMesh = new THREE.Mesh(kneepadGeo, jacketMat);
    kneepadMesh.position.set(0, -0.04, 0.11);
    kneepadMesh.rotation.x = 0.15;
    calfGroup.add(kneepadMesh);

    // Muscular Calf Taper
    const calfGeo = new THREE.CylinderGeometry(0.115, 0.09, 0.42, 12);
    const calfMesh = new THREE.Mesh(calfGeo, pantsMat);
    calfMesh.position.y = -0.21;
    calfMesh.castShadow = true;
    calfGroup.add(calfMesh);

    // Heavy-Duty Explorer Combat Boot
    const bootGroup = new THREE.Group();
    bootGroup.position.set(0, -0.38, 0.04);
    calfGroup.add(bootGroup);

    // Lug-Tread Sole with Deep Grooves & Distinct Heel
    const soleGeo = new THREE.BoxGeometry(0.23, 0.06, 0.38);
    const soleMat = new THREE.MeshStandardMaterial({
      color: 0x0c0907,
      roughness: 0.9,
      metalness: 0.1
    });
    const soleMesh = new THREE.Mesh(soleGeo, soleMat);
    soleMesh.position.y = -0.08;
    soleMesh.castShadow = true;
    bootGroup.add(soleMesh);

    // Boot Upper with Tongue, Laces, and Brass Eyelets
    const bootUpperGeo = new THREE.BoxGeometry(0.21, 0.18, 0.34);
    const bootUpperMesh = new THREE.Mesh(bootUpperGeo, bootsMat);
    bootUpperMesh.position.set(0, 0.02, 0.02);
    bootUpperMesh.castShadow = true;
    bootGroup.add(bootUpperMesh);

    // Folded Leather Boot Collar around Ankle
    const bootCollarGeo = new THREE.CylinderGeometry(0.11, 0.10, 0.06, 12);
    const bootCollar = new THREE.Mesh(bootCollarGeo, bootsMat);
    bootCollar.position.y = 0.12;
    bootGroup.add(bootCollar);

    legGroup.calf = calfGroup;
    legGroup.boot = bootGroup;
    return legGroup;
  }

  moveLeft() {
    if (this.currentLane > -1 && !this.isDead) {
      this.currentLane--;
      this.startX = this.position.x;
      this.targetX = this.currentLane * this.laneWidth;
      this.laneProgress = 0.0;
      this.laneDuration = 0.16; // 160ms snappy transition
      return true;
    }
    return false;
  }

  moveRight() {
    if (this.currentLane < 1 && !this.isDead) {
      this.currentLane++;
      this.startX = this.position.x;
      this.targetX = this.currentLane * this.laneWidth;
      this.laneProgress = 0.0;
      this.laneDuration = 0.16; // 160ms snappy transition
      return true;
    }
    return false;
  }

  jump(isSuperJump = false) {
    if (this.isDead) return false;

    // Slide-cancel into jump: immediate responsive cancellation
    if (this.isSliding) {
      this.isSliding = false;
      this.slideTimer = 0;
    }

    const canJump = this.isGrounded || this.coyoteTimer > 0;
    if (canJump) {
      this.isGrounded = false;
      this.isJumping = true;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.velocity.y = isSuperJump ? this.jumpVelocity * 1.55 : this.jumpVelocity;

      // Jump dust explosion
      if (this.particles) {
        this.particles.emitDustPuff(this.position.x, 0.1, this.position.z, 6);
      }
      if (typeof this.onJump === 'function') {
        this.onJump();
      }
      return true;
    } else {
      // Input buffering: store jump request for execution on touchdown
      this.jumpBufferTimer = 0.14;
      return false;
    }
  }

  slide() {
    if (this.isDead) return false;

    if (!this.isGrounded) {
      this.velocity.y = -38.0; // Responsive fast fall into slide
    }
    this.isSliding = true;
    this.slideTimer = this.slideDuration;

    // Slide initial dust blast
    if (this.particles) {
      this.particles.emitDustPuff(this.position.x, 0.1, this.position.z, 8);
    }
    if (typeof this.onSlide === 'function') {
      this.onSlide();
    }
    return true;
  }

  stumble() {
    this.isStumbling = true;
    this.stumbleTimer = 0.8;
  }

  setShieldActive(active) {
    if (this.shieldMesh) {
      this.shieldMesh.visible = active;
    }
    if (this.shieldMat) {
      this.shieldMat.opacity = active ? 0.75 : 0;
    }
  }

  update(delta, speedMultiplier = 1.0) {
    if (this.isDead) {
      // Death ragdoll-like collapse
      this.mesh.rotation.x += (Math.PI / 2.2 - this.mesh.rotation.x) * 8.0 * delta;
      this.mesh.position.y += (0.15 - this.mesh.position.y) * 6.0 * delta;
      return;
    }

    // Input Buffering & Coyote Time Decays
    if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer -= delta;
    }
    if (!this.isGrounded) {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - delta);
    } else {
      this.coyoteTimer = 0.09; // 90ms coyote window after losing contact
    }

    // Landing Knee-Flex Squash Recovery
    if (this.landingSquash > 0) {
      this.landingSquash = Math.max(0, this.landingSquash - delta * 8.5);
    }

    // Forward Run Velocity
    const effectiveSpeed = this.currentSpeed * speedMultiplier;
    this.position.z -= effectiveSpeed * delta;

    // Smooth Lane Shift (Cubic Hermite S-Curve / Smoothstep: 3t^2 - 2t^3)
    if (this.laneProgress < 1.0) {
      this.laneProgress = Math.min(1.0, this.laneProgress + delta / this.laneDuration);
      const t = this.laneProgress;
      const smoothT = t * t * (3.0 - 2.0 * t);
      this.position.x = this.startX + (this.targetX - this.startX) * smoothT;
      if (this.laneProgress >= 1.0) {
        this.position.x = this.targetX;
      }
    }

    // Dynamic Lateral Velocity Banking (Lean angle tracks actual dx/dt)
    const lateralDist = this.targetX - this.position.x;
    const lateralVel = lateralDist * (1.0 - this.laneProgress * 0.5) * 5.0;
    const targetLean = THREE.MathUtils.clamp(-lateralVel * 0.12, -0.34, 0.34);
    this.leanAngle += (targetLean - this.leanAngle) * 16.0 * delta;

    // Slide Timer
    if (this.isSliding) {
      this.slideTimer -= delta;
      if (this.slideTimer <= 0) {
        this.isSliding = false;
        this.slideTimer = 0;
      }
      // Continuous slide dust
      if (this.particles && Math.random() < 0.6) {
        this.particles.emitDustPuff(this.position.x, 0.05, this.position.z + 0.3, 1);
      }
    }

    // Stumble Timer
    if (this.isStumbling) {
      this.stumbleTimer -= delta;
      if (this.stumbleTimer <= 0) {
        this.isStumbling = false;
      }
    }

    // Vertical Jump & Gravity
    if (!this.isGrounded) {
      this.velocity.y += this.gravity * delta;
      this.position.y += this.velocity.y * delta;

      if (this.position.y <= 0) {
        this.position.y = 0;
        this.velocity.y = 0;
        this.isGrounded = true;
        this.isJumping = false;
        this.landingSquash = 1.0; // Trigger landing knee-flex compression!

        // Landing impact dust puff
        if (this.particles) {
          this.particles.emitDustPuff(this.position.x, 0.05, this.position.z, 5);
        }
        if (typeof this.onLand === 'function') {
          this.onLand();
        }

        // Execute buffered jump if user pressed jump within buffer window!
        if (this.jumpBufferTimer > 0) {
          this.jumpBufferTimer = 0;
          this.jump();
        }
      }
    }

    // Update Mesh Transform
    this.mesh.position.copy(this.position);
    this.mesh.rotation.z = this.leanAngle;

    // Shield rotation animation
    if (this.shieldMesh && this.shieldMat.opacity > 0) {
      this.shieldMesh.rotation.y += delta * 2.5;
      this.shieldMesh.rotation.x += delta * 1.5;
    }

    // Update Hitbox / Collider
    this.updateCollider();

    // Procedural Skeletal Animations & Secondary Motion
    this.animateBones(delta, effectiveSpeed);
  }

  animateBones(delta, speed) {
    const strideFreq = Math.min(24.0, speed * 0.7);
    this.runCycle += delta * strideFreq;
    const currentSwing = Math.sin(this.runCycle);

    // Dynamic Footfall Dust Particle Triggers
    if (this.particles && this.isGrounded && !this.isSliding) {
      // Step contact when sine crosses zero
      if ((this.lastSineSwing < 0 && currentSwing >= 0) || (this.lastSineSwing > 0 && currentSwing <= 0)) {
        const footX = this.position.x + (currentSwing >= 0 ? 0.2 : -0.2);
        this.particles.emitDustPuff(footX, 0.05, this.position.z + 0.1, 2);
        if (typeof this.onStep === 'function') {
          this.onStep();
        }
      }
    }
    this.lastSineSwing = currentSwing;

    // Secondary Cloth & Relic Physics
    if (this.scarfLeft && this.scarfRight) {
      const flutter = Math.sin(this.runCycle * 2.6) * 0.22;
      const windPush = Math.min(0.8, (speed / 40.0) * 0.5);
      this.scarfLeft.rotation.x = 0.45 + flutter + windPush;
      this.scarfRight.rotation.x = 0.38 - flutter + windPush;
      this.scarfLeft.rotation.z = Math.sin(this.runCycle * 1.8) * 0.12;
      this.scarfRight.rotation.z = -Math.sin(this.runCycle * 1.8) * 0.12;
    }

    if (this.idolGroup) {
      this.idolGroup.rotation.z = -0.25 + Math.sin(this.runCycle) * 0.18;
      this.idolGroup.rotation.x = Math.cos(this.runCycle) * 0.22;
    }

    // --- CONTINUOUS POSE BLENDING (NO SNAPPING) ---
    const targetSlide = this.isSliding ? 1.0 : 0.0;
    this.slideBlend += (targetSlide - this.slideBlend) * Math.min(1.0, 14.0 * delta);

    const targetJump = !this.isGrounded ? 1.0 : 0.0;
    this.jumpBlend += (targetJump - this.jumpBlend) * Math.min(1.0, 16.0 * delta);

    const targetStumble = this.isStumbling ? 1.0 : 0.0;
    this.stumbleBlend += (targetStumble - this.stumbleBlend) * Math.min(1.0, 12.0 * delta);

    const runBlend = Math.max(0, 1.0 - this.slideBlend - this.jumpBlend);

    // 1. Sprint Pose Calculation
    const sprintPelvisY = 0.95 + Math.abs(currentSwing) * 0.08;
    const sprintPelvisRotZ = currentSwing * 0.04;
    const sprintPelvisRotY = -currentSwing * 0.08;

    const sprintTorsoRotX = 0.24;
    const sprintTorsoRotY = currentSwing * 0.15;
    const sprintTorsoRotZ = -currentSwing * 0.03;

    const legSwing = currentSwing * 0.96;
    const sprintLegLRotX = legSwing;
    const sprintLegRRotX = -legSwing;
    const sprintCalfLRotX = Math.max(0, -legSwing * 1.35);
    const sprintCalfRRotX = Math.max(0, legSwing * 1.35);

    const sprintArmLRotX = -legSwing * 1.15;
    const sprintArmRRotX = legSwing * 1.15;
    const sprintArmLRotY = -currentSwing * 0.12;
    const sprintArmRRotY = -currentSwing * 0.12;
    const sprintForearmLRotX = -0.72 - Math.max(0, legSwing * 0.42);
    const sprintForearmRRotX = -0.72 - Math.max(0, -legSwing * 0.42);

    const sprintNeckRotX = -0.16;
    const sprintNeckRotY = -currentSwing * 0.07;

    // 2. Slide Pose Calculation
    const slidePelvisY = 0.35;
    const slideTorsoRotX = -0.72;
    const slideTorsoRotY = 0.1;
    const slideLegLRotX = -1.25;
    const slideLegRRotX = -1.15;
    const slideCalfLRotX = 0.4;
    const slideCalfRRotX = 0.5;
    const slideArmLRotX = 0.95;
    const slideArmRRotX = 0.85;
    const slideForearmRotX = -0.55;
    const slideNeckRotX = 0.65;

    // 3. Jump Pose Calculation
    const jumpProgress = Math.max(-1, Math.min(1, this.velocity.y / this.jumpVelocity));
    const jumpPelvisY = 0.95;
    const jumpTorsoRotX = 0.16;
    const jumpLegLRotX = -0.65 - jumpProgress * 0.3;
    const jumpLegRRotX = 0.55 - jumpProgress * 0.2;
    const jumpCalfLRotX = 0.85;
    const jumpCalfRRotX = 0.95;
    const jumpArmLRotX = -0.85 + jumpProgress * 0.4;
    const jumpArmRRotX = -0.85 + jumpProgress * 0.4;
    const jumpForearmRotX = -0.4;
    const jumpNeckRotX = -0.18;

    // 4. Landing Compression Squash (Knee-flex absorption)
    const squashPelvisDrop = this.landingSquash * 0.16;
    const squashKneeBend = this.landingSquash * 0.35;

    // 5. Blended Bone Transforms
    let curPelvisY = sprintPelvisY * runBlend + slidePelvisY * this.slideBlend + jumpPelvisY * this.jumpBlend - squashPelvisDrop;
    this.pelvis.position.y = curPelvisY;
    this.pelvis.rotation.z = sprintPelvisRotZ * runBlend;
    this.pelvis.rotation.y = sprintPelvisRotY * runBlend;

    this.torso.rotation.x = sprintTorsoRotX * runBlend + slideTorsoRotX * this.slideBlend + jumpTorsoRotX * this.jumpBlend;
    this.torso.rotation.y = sprintTorsoRotY * runBlend + slideTorsoRotY * this.slideBlend;
    this.torso.rotation.z = sprintTorsoRotZ * runBlend;

    this.leftLeg.rotation.x = sprintLegLRotX * runBlend + slideLegLRotX * this.slideBlend + jumpLegLRotX * this.jumpBlend;
    this.rightLeg.rotation.x = sprintLegRRotX * runBlend + slideLegRRotX * this.slideBlend + jumpLegRRotX * this.jumpBlend;
    this.leftLeg.calf.rotation.x = sprintCalfLRotX * runBlend + slideCalfLRotX * this.slideBlend + jumpCalfLRotX * this.jumpBlend + squashKneeBend;
    this.rightLeg.calf.rotation.x = sprintCalfRRotX * runBlend + slideCalfRRotX * this.slideBlend + jumpCalfRRotX * this.jumpBlend + squashKneeBend;

    this.leftArm.rotation.x = sprintArmLRotX * runBlend + slideArmLRotX * this.slideBlend + jumpArmLRotX * this.jumpBlend;
    this.rightArm.rotation.x = sprintArmRRotX * runBlend + slideArmRRotX * this.slideBlend + jumpArmRRotX * this.jumpBlend;
    this.leftArm.rotation.y = sprintArmLRotY * runBlend;
    this.rightArm.rotation.y = sprintArmRRotY * runBlend;

    this.leftArm.forearm.rotation.x = sprintForearmLRotX * runBlend + slideForearmRotX * this.slideBlend + jumpForearmRotX * this.jumpBlend;
    this.rightArm.forearm.rotation.x = sprintForearmRRotX * runBlend + slideForearmRotX * this.slideBlend + jumpForearmRotX * this.jumpBlend;

    this.neck.rotation.x = sprintNeckRotX * runBlend + slideNeckRotX * this.slideBlend + jumpNeckRotX * this.jumpBlend;
    this.neck.rotation.y = sprintNeckRotY * runBlend;

    if (this.leftLeg.boot && this.rightLeg.boot) {
      const bootRotX = (currentSwing * 0.22) * runBlend + (0.4) * this.slideBlend;
      this.leftLeg.boot.rotation.x = bootRotX;
      this.rightLeg.boot.rotation.x = -bootRotX;
    }

    // Stumble procedural overlay
    if (this.stumbleBlend > 0.01) {
      this.torso.rotation.x += this.stumbleBlend * 0.35;
      this.torso.rotation.y += Math.sin(this.stumbleTimer * 15) * 0.28 * this.stumbleBlend;
      this.leftArm.rotation.x += Math.sin(this.stumbleTimer * 20) * 1.1 * this.stumbleBlend;
      this.rightArm.rotation.x -= Math.sin(this.stumbleTimer * 20) * 1.1 * this.stumbleBlend;
    }
  }

  updateCollider() {
    const halfWidth = this.hitboxRadius;
    const currentHeight = this.isSliding ? 0.75 : this.hitboxHeight;
    const minY = this.position.y;
    const maxY = this.position.y + currentHeight;

    this.collider.min.set(
      this.position.x - halfWidth,
      minY,
      this.position.z - 0.45
    );
    this.collider.max.set(
      this.position.x + halfWidth,
      maxY,
      this.position.z + 0.45
    );
  }

  reset(startPosition = new THREE.Vector3(0, 0, 0)) {
    this.position.copy(startPosition);
    this.currentLane = 0;
    this.targetX = 0;
    this.startX = 0;
    this.laneProgress = 1.0;
    this.jumpBufferTimer = 0;
    this.coyoteTimer = 0.09;
    this.landingSquash = 0.0;
    this.slideBlend = 0.0;
    this.jumpBlend = 0.0;
    this.stumbleBlend = 0.0;
    this.velocity.set(0, 0, 0);
    this.currentSpeed = this.baseSpeed;
    this.isGrounded = true;
    this.isJumping = false;
    this.isSliding = false;
    this.slideTimer = 0;
    this.isDead = false;
    this.isStumbling = false;
    this.stumbleTimer = 0;
    this.leanAngle = 0;
    this.setShieldActive(false);
    this.mesh.rotation.set(0, 0, 0);
    if (this.modelGroup) {
      this.modelGroup.rotation.y = Math.PI;
    }
    this.mesh.position.copy(this.position);
    this.updateCollider();
  }
}
