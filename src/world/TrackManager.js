import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BIOMES } from './BiomeDefinitions.js';

export class TrackManager {
  constructor(scene, textureGenerator, obstacleManager, collectiblesManager) {
    this.scene = scene;
    this.textureGenerator = textureGenerator;
    this.obstacleManager = obstacleManager;
    this.collectiblesManager = collectiblesManager;

    this.segmentLength = 24.0;
    this.visibleSegments = 8; // Strictly bounded active environment sections
    this.activeSegments = [];

    // Categorized Object Pool for each Horror District
    this.segmentPool = {
      street_canyon: [],
      industrial_alley: [],
      gothic_square: [],
      ruined_suburb: [],
      quarantine_zone: []
    };

    this.currentZ = 12.0;
    this.distanceTraveled = 0;
    this.biomeIndex = 0;
    this.currentBiome = BIOMES[0];
    this.biomeDistance = 0;
    this.biomeChangeThreshold = 450.0;

    this.initGeometries();
    this.initMaterials();
    this.prewarmAllBiomes();
  }

  initGeometries() {
    const width = 11.2;
    const length = this.segmentLength;

    // --- 1. MASTER ULTRA-REALISTIC ABANDONED ASPHALT STREET ---
    // Modular roadway: seamless continuous asphalt bed, cracked concrete sidewalks,
    // broken curb stones, stormwater drainage grates, and roadside debris
    this.mergedTrackBaseGeo = this.buildModularRoadbed(width, length);
    this.mergedSidewalksGeo = this.buildModularSidewalks(width, length);
    this.mergedDebrisGeo = this.buildModularDebris(width, length);

    // --- 2. MASTER TOWERING ABANDONED BUILDING CANYON (REFERENCE IMAGE) ---
    // 24m tall dilapidated Victorian/Gothic tenement walls, arched windows,
    // architectural pilasters, fire escape balconies & overhead catenary wires!
    this.mergedBuildingCanyonGeo = this.buildModularBuildingCanyon(width, length);

    // --- 3. OVERHEAD COLLAPSED CATWALK / ARCH (DRAMATIC MOONLIGHT SHADOW CASTER) ---
    const bridgeBeam = new THREE.BoxGeometry(width + 3.8, 0.9, 2.2);
    bridgeBeam.translate(0, 7.2, 0);

    const bridgeRailingL = new THREE.BoxGeometry(0.2, 1.1, 2.2);
    bridgeRailingL.translate(-width / 2 - 1.2, 8.2, 0);

    const bridgeRailingR = new THREE.BoxGeometry(0.2, 1.1, 2.2);
    bridgeRailingR.translate(width / 2 + 1.2, 8.2, 0);

    const colL = new THREE.BoxGeometry(1.2, 8.5, 1.2);
    colL.translate(-width / 2 - 1.6, 3.8, 0);

    const colR = new THREE.BoxGeometry(1.2, 8.5, 1.2);
    colR.translate(width / 2 + 1.6, 3.8, 0);

    const cleanCatwalk = [bridgeBeam, bridgeRailingL, bridgeRailingR, colL, colR].map(g => g.index ? g.toNonIndexed() : g);
    this.overheadCatwalkGeo = BufferGeometryUtils.mergeGeometries(cleanCatwalk, false);

    // --- 3B. VICTORIAN GOTHIC ARCH BRIDGE (REFERENCE IMAGE 2) ---
    this.gothicBridgeGeo = this.buildGothicBridgeGeo(width);

    // --- 3C. SUSPENDED VICTORIAN TRAM / CABLE CAR & SEARCHLIGHT (REFERENCE IMAGE 2) ---
    this.victorianTramGeo = this.buildVictorianTramGeo(width);
    this.tramSearchlightLensGeo = this.buildTramSearchlightLensGeo();
    this.tramBeamGeo = this.buildTramBeamGeo();

    // --- 3D. VINTAGE VICTORIAN HEARSE CARRIAGE (REFERENCE IMAGE 2) ---
    this.victorianCarriageGeo = this.buildVictorianCarriageGeo();

    // --- 4. VINTAGE CAST-IRON STREET LAMP (FLICKERING AMBER GLOW) ---
    const pole = new THREE.CylinderGeometry(0.12, 0.18, 5.2, 8);
    pole.translate(0, 2.6, 0);

    const bracketArm = new THREE.BoxGeometry(0.9, 0.1, 0.1);
    bracketArm.translate(0.35, 4.9, 0);

    const lanternHousing = new THREE.BoxGeometry(0.45, 0.65, 0.45);
    lanternHousing.translate(0.75, 4.7, 0);

    const lampPedestal = new THREE.CylinderGeometry(0.32, 0.45, 0.6, 8);
    lampPedestal.translate(0, 0.3, 0);

    const cleanLamp = [pole, bracketArm, lanternHousing, lampPedestal].map(g => g.index ? g.toNonIndexed() : g);
    this.streetLampGeo = BufferGeometryUtils.mergeGeometries(cleanLamp, false);

    // Amber light bulb inside the lantern
    this.lampBulbGeo = new THREE.SphereGeometry(0.16, 8, 8);
    this.lampBulbGeo.translate(0.75, 4.7, 0);

    // --- 5. SUBTLE LOW-LYING GROUND MIST RIBBON ---
    this.groundMistGeo = new THREE.PlaneGeometry(width + 2.0, length);
    this.groundMistGeo.rotateX(-Math.PI / 2);
    this.groundMistGeo.translate(0, 0.12, 0);

    // --- 6. PROPS & DECORATIONS ---
    this.deadTreeTrunkGeo = new THREE.CylinderGeometry(0.35, 0.6, 8.5, 7);
    this.deadBranchGeo = new THREE.CylinderGeometry(0.12, 0.22, 4.2, 5);
    this.rubbleBlockGeo = new THREE.BoxGeometry(0.8, 0.6, 0.8);
    this.oilDrumGeo = new THREE.CylinderGeometry(0.38, 0.38, 1.05, 8);
  }

  buildModularRoadbed(width, length) {
    const roadWidth = width - 0.4;
    const roadBed = new THREE.BoxGeometry(roadWidth, 0.35, length);
    roadBed.translate(0, -0.175, 0); // Flat continuous surface at y = 0
    return roadBed;
  }

  buildModularSidewalks(width, length) {
    const geometries = [];
    const sidewalkWidth = 2.4;

    // Heavy Concrete Sidewalks on Both Sides (Raised +0.18m above roadway)
    const sidewalkLeft = new THREE.BoxGeometry(sidewalkWidth, 0.36, length);
    sidewalkLeft.translate(-width / 2 - sidewalkWidth / 2 + 0.2, 0.09, 0);
    geometries.push(sidewalkLeft);

    const sidewalkRight = new THREE.BoxGeometry(sidewalkWidth, 0.36, length);
    sidewalkRight.translate(width / 2 + sidewalkWidth / 2 - 0.2, 0.09, 0);
    geometries.push(sidewalkRight);

    // Broken, Weathered Curb Stones with Missing Chunks and Drains
    const curbW = 0.35;
    const curbH = 0.24;
    const curbBlockLen = 3.0;
    for (let z = -length / 2 + 1.5; z < length / 2; z += curbBlockLen) {
      if (Math.sin(z * 3.8) > -0.6) {
        const cL = new THREE.BoxGeometry(curbW, curbH, curbBlockLen - 0.12);
        cL.translate(-width / 2 + curbW / 2 + 0.15, 0.12, z);
        geometries.push(cL);
      }
      if (Math.cos(z * 4.1) > -0.6) {
        const cR = new THREE.BoxGeometry(curbW, curbH, curbBlockLen - 0.12);
        cR.translate(width / 2 - curbW / 2 - 0.15, 0.12, z);
        geometries.push(cR);
      }
    }

    // Street Storm Sewer Drains Dropping into the Dark
    const drainGrateL = new THREE.BoxGeometry(0.7, 0.04, 1.2);
    drainGrateL.translate(-width / 2 + 0.55, 0.02, -length * 0.25);
    geometries.push(drainGrateL);

    const drainGrateR = new THREE.BoxGeometry(0.7, 0.04, 1.2);
    drainGrateR.translate(width / 2 - 0.55, 0.02, length * 0.25);
    geometries.push(drainGrateR);

    // Dark Viaduct Foundations
    const drainButtress = new THREE.BoxGeometry(width + 4.0, 16.0, 3.6);
    const b1 = drainButtress.clone();
    b1.translate(0, -8.6, -6.0);
    const b2 = drainButtress.clone();
    b2.translate(0, -8.6, 6.0);
    geometries.push(b1, b2);

    const cleanGeos = geometries.map(g => g.index ? g.toNonIndexed() : g);
    return BufferGeometryUtils.mergeGeometries(cleanGeos, false);
  }

  buildModularDebris(width, length) {
    const geometries = [];

    // Tangled Utility Cables running along gutters (Reference Image!)
    const cableGeo = new THREE.CylinderGeometry(0.05, 0.05, length, 6);
    const cable1 = cableGeo.clone();
    cable1.translate(-width / 2 + 0.5, 0.04, 0);
    geometries.push(cable1);

    const cable2 = cableGeo.clone();
    cable2.translate(-width / 2 + 0.68, 0.05, 0);
    geometries.push(cable2);

    const cable3 = cableGeo.clone();
    cable3.translate(width / 2 - 0.52, 0.04, 0);
    geometries.push(cable3);

    // Corrugated sheet leaning against left curb
    const sheetGeo = new THREE.BoxGeometry(1.6, 0.04, 1.2);
    sheetGeo.rotateZ(0.35);
    sheetGeo.translate(-width / 2 + 0.95, 0.25, -4.5);
    geometries.push(sheetGeo);

    // Wooden pallet in right gutter
    const palletGeo = new THREE.BoxGeometry(1.1, 0.12, 1.4);
    palletGeo.rotateY(0.2);
    palletGeo.translate(width / 2 - 0.95, 0.06, 3.8);
    geometries.push(palletGeo);

    // Steel oil drums in gutter
    const drumGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.95, 8);
    const drum1 = drumGeo.clone();
    drum1.translate(-width / 2 + 0.85, 0.48, 6.2);
    geometries.push(drum1);

    const drum2 = drumGeo.clone();
    drum2.rotateZ(Math.PI / 2);
    drum2.translate(width / 2 - 0.95, 0.36, -7.0);
    geometries.push(drum2);

    // Piles of broken brick rubble in sidewalk corners
    const rubble1 = new THREE.BoxGeometry(0.65, 0.35, 0.8);
    rubble1.rotateY(0.4);
    rubble1.translate(-width / 2 - 0.6, 0.22, 2.5);
    geometries.push(rubble1);

    const rubble2 = new THREE.BoxGeometry(0.55, 0.28, 0.9);
    rubble2.rotateY(-0.3);
    rubble2.translate(width / 2 + 0.6, 0.20, -5.2);
    geometries.push(rubble2);

    const cleanGeos = geometries.map(g => g.index ? g.toNonIndexed() : g);
    return BufferGeometryUtils.mergeGeometries(cleanGeos, false);
  }

  buildModularBuildingCanyon(width, length) {
    const geometries = [];
    const halfW = width / 2;
    const bldDepth = 9.0;

    // Asymmetrical Building Facades with Variable Heights and Depths!
    // Left side: 2 distinct building facades
    const leftBld1 = new THREE.BoxGeometry(bldDepth, 24.0, length * 0.52);
    leftBld1.translate(-halfW - 2.2 - bldDepth / 2, 11.0, -length * 0.24);
    geometries.push(leftBld1);

    const leftBld2 = new THREE.BoxGeometry(bldDepth + 1.2, 32.0, length * 0.48);
    leftBld2.translate(-halfW - 2.8 - (bldDepth + 1.2) / 2, 15.0, length * 0.26);
    geometries.push(leftBld2);

    // Right side: 2 distinct building facades with contrasting heights
    const rightBld1 = new THREE.BoxGeometry(bldDepth + 0.8, 30.0, length * 0.46);
    rightBld1.translate(halfW + 2.6 + (bldDepth + 0.8) / 2, 14.0, -length * 0.27);
    geometries.push(rightBld1);

    const rightBld2 = new THREE.BoxGeometry(bldDepth, 22.0, length * 0.54);
    rightBld2.translate(halfW + 2.0 + bldDepth / 2, 10.0, length * 0.23);
    geometries.push(rightBld2);

    // Heavy Gothic Architectural Pilasters & Columns
    const colGeo = new THREE.BoxGeometry(0.75, 28.0, 0.95);
    for (let pz of [-8.5, 0.0, 8.5]) {
      const colL = colGeo.clone();
      colL.translate(-halfW - 2.1, 13.0, pz);
      geometries.push(colL);

      const colR = colGeo.clone();
      colR.translate(halfW + 2.1, 13.0, pz);
      geometries.push(colR);
    }

    // Horizontal Cornices & Heavy Ledges
    const corniceGeo = new THREE.BoxGeometry(0.8, 0.55, length);
    for (let hy of [7.0, 14.0, 21.0]) {
      const cL = corniceGeo.clone();
      cL.translate(-halfW - 2.15, hy, 0);
      geometries.push(cL);

      const cR = corniceGeo.clone();
      cR.translate(halfW + 2.15, hy, 0);
      geometries.push(cR);
    }

    // Fire Escape Structures (Metal balconies and diagonal staircases)
    const balconyFloor = new THREE.BoxGeometry(1.6, 0.12, 4.2);
    const balconyRailing = new THREE.BoxGeometry(0.08, 0.95, 4.2);
    const stairDiagonal = new THREE.BoxGeometry(0.65, 0.12, 5.0);
    stairDiagonal.rotateX(0.52);

    // Left fire escape
    const bfL = balconyFloor.clone();
    bfL.translate(-halfW - 1.4, 7.5, -4.0);
    geometries.push(bfL);

    const brL = balconyRailing.clone();
    brL.translate(-halfW - 0.62, 8.0, -4.0);
    geometries.push(brL);

    const stL = stairDiagonal.clone();
    stL.translate(-halfW - 1.4, 10.2, -4.0);
    geometries.push(stL);

    // Right fire escape (upper level)
    const bfR = balconyFloor.clone();
    bfR.translate(halfW + 1.4, 14.0, 4.5);
    geometries.push(bfR);

    const brR = balconyRailing.clone();
    brR.translate(halfW + 0.62, 14.5, 4.5);
    geometries.push(brR);

    // Victorian Storefront Shop Signboards & Overhanging Awnings (Reference Image 2!)
    const signGeoL = new THREE.BoxGeometry(0.18, 0.8, 5.2);
    signGeoL.translate(-halfW - 1.85, 4.6, 2.2);
    geometries.push(signGeoL);

    const awningGeoL = new THREE.BoxGeometry(1.25, 0.12, 5.4);
    awningGeoL.rotateZ(0.35);
    awningGeoL.translate(-halfW - 1.35, 4.05, 2.2);
    geometries.push(awningGeoL);

    const signGeoR = new THREE.BoxGeometry(0.18, 0.8, 5.2);
    signGeoR.translate(halfW + 1.85, 4.6, -3.6);
    geometries.push(signGeoR);

    const awningGeoR = new THREE.BoxGeometry(1.25, 0.12, 5.4);
    awningGeoR.rotateZ(-0.35);
    awningGeoR.translate(halfW + 1.35, 4.05, -3.6);
    geometries.push(awningGeoR);

    // Drooping Catenary Overhead Wires (Drooping across the street canyon)
    const wireSegments = 8;
    for (let w = 0; w < 3; w++) {
      const wz = -length / 2 + 4.0 + w * 8.0;
      const wireGeos = [];
      const pStart = new THREE.Vector3(-halfW - 2.0, 16.0, wz);
      const pEnd = new THREE.Vector3(halfW + 2.0, 16.0, wz);

      for (let s = 0; s < wireSegments; s++) {
        const t1 = s / wireSegments;
        const t2 = (s + 1) / wireSegments;

        const x1 = THREE.MathUtils.lerp(pStart.x, pEnd.x, t1);
        const y1 = pStart.y - Math.sin(t1 * Math.PI) * 3.2;
        const x2 = THREE.MathUtils.lerp(pStart.x, pEnd.x, t2);
        const y2 = pStart.y - Math.sin(t2 * Math.PI) * 3.2;

        const segLen = Math.hypot(x2 - x1, y2 - y1);
        const wireSeg = new THREE.CylinderGeometry(0.035, 0.035, segLen, 4);
        wireSeg.rotateZ(-Math.atan2(x2 - x1, y2 - y1));
        wireSeg.translate((x1 + x2) / 2, (y1 + y2) / 2, wz);
        wireGeos.push(wireSeg);
      }
      geometries.push(...wireGeos);
    }

    const cleanGeos = geometries.map(g => g.index ? g.toNonIndexed() : g);
    return BufferGeometryUtils.mergeGeometries(cleanGeos, false);
  }

  buildGothicBridgeGeo(width) {
    const geometries = [];
    const span = width + 4.2;

    // Main bridge deck (at y = 8.5)
    const deck = new THREE.BoxGeometry(span, 0.95, 3.4);
    deck.translate(0, 8.5, 0);
    geometries.push(deck);

    // Under-arch gothic support arch
    const archUnder = new THREE.CylinderGeometry(span * 0.42, span * 0.42, 3.2, 16, 1, true, 0, Math.PI);
    archUnder.rotateZ(-Math.PI / 2);
    archUnder.rotateY(Math.PI / 2);
    archUnder.translate(0, 6.8, 0);
    geometries.push(archUnder);

    // Wrought Iron Gothic Balustrade Railings (Front & Back)
    for (let rz of [-1.55, 1.55]) {
      const railTop = new THREE.BoxGeometry(span, 0.14, 0.14);
      railTop.translate(0, 9.6, rz);
      geometries.push(railTop);

      // Vertical gothic balusters
      for (let bx = -span / 2 + 0.6; bx < span / 2; bx += 0.9) {
        const baluster = new THREE.BoxGeometry(0.08, 0.9, 0.08);
        baluster.translate(bx, 9.2, rz);
        geometries.push(baluster);
      }
    }

    // Heavy Stone Abutment Buttresses on the building facades
    const abutL = new THREE.BoxGeometry(1.6, 9.0, 3.8);
    abutL.translate(-span / 2 + 0.6, 4.5, 0);
    geometries.push(abutL);

    const abutR = new THREE.BoxGeometry(1.6, 9.0, 3.8);
    abutR.translate(span / 2 - 0.6, 4.5, 0);
    geometries.push(abutR);

    const clean = geometries.map(g => g.index ? g.toNonIndexed() : g);
    return BufferGeometryUtils.mergeGeometries(clean, false);
  }

  buildVictorianTramGeo(width) {
    const geometries = [];

    // Overhead Catenary Cable traversing high between buildings (at y = 18.2)
    const mainCable = new THREE.CylinderGeometry(0.07, 0.07, width + 6.0, 8);
    mainCable.rotateZ(Math.PI / 2);
    mainCable.translate(0, 18.2, 0);
    geometries.push(mainCable);

    // Suspension Pulley Frame & Carriage Hanger Arms (at y = 16.5)
    const hangerLeft = new THREE.BoxGeometry(0.16, 3.2, 0.22);
    hangerLeft.translate(-0.8, 16.6, 0);
    geometries.push(hangerLeft);

    const hangerRight = new THREE.BoxGeometry(0.16, 3.2, 0.22);
    hangerRight.translate(0.8, 16.6, 0);
    geometries.push(hangerRight);

    // Cable Pulley Wheels
    const wheel1 = new THREE.CylinderGeometry(0.3, 0.3, 0.18, 10);
    wheel1.rotateZ(Math.PI / 2);
    wheel1.translate(0, 18.2, -0.6);
    geometries.push(wheel1);

    const wheel2 = wheel1.clone();
    wheel2.translate(0, 0, 1.2);
    geometries.push(wheel2);

    // Main Victorian Tram Cabin Body (at y = 14.2)
    const tramBody = new THREE.BoxGeometry(3.2, 2.4, 4.8);
    tramBody.translate(0, 14.2, 0);
    geometries.push(tramBody);

    // Curved Upper Roof
    const tramRoof = new THREE.BoxGeometry(3.4, 0.35, 5.0);
    tramRoof.translate(0, 15.55, 0);
    geometries.push(tramRoof);

    // Lower Undercarriage Frame & Steps
    const undercarriage = new THREE.BoxGeometry(2.8, 0.45, 4.4);
    undercarriage.translate(0, 12.8, 0);
    geometries.push(undercarriage);

    // Front Searchlight Cowl / Housing (Tilted downward at -35 deg)
    const cowl = new THREE.CylinderGeometry(0.55, 0.42, 0.85, 12);
    cowl.rotateX(-Math.PI / 2 + 0.55); // Points down and forward
    cowl.translate(0, 13.5, -2.55);
    geometries.push(cowl);

    // Side window frames and moulding
    const trimSideL = new THREE.BoxGeometry(0.1, 0.9, 4.2);
    trimSideL.translate(-1.62, 14.3, 0);
    geometries.push(trimSideL);

    const trimSideR = new THREE.BoxGeometry(0.1, 0.9, 4.2);
    trimSideR.translate(1.62, 14.3, 0);
    geometries.push(trimSideR);

    const clean = geometries.map(g => g.index ? g.toNonIndexed() : g);
    return BufferGeometryUtils.mergeGeometries(clean, false);
  }

  buildTramSearchlightLensGeo() {
    const lens = new THREE.CylinderGeometry(0.44, 0.44, 0.12, 12);
    lens.rotateX(-Math.PI / 2 + 0.55);
    lens.translate(0, 13.35, -2.85);
    return lens;
  }

  buildTramBeamGeo() {
    const beam = new THREE.CylinderGeometry(0.48, 5.6, 22.0, 16, 1, true);
    beam.rotateX(-Math.PI / 2 + 0.55);
    // Beam extends diagonally from searchlight down onto the street
    beam.translate(0, 13.35 - 11.0 * Math.sin(0.55), -2.85 - 11.0 * Math.cos(0.55));
    return beam;
  }

  buildVictorianCarriageGeo() {
    const geometries = [];

    // Carriage Cabin Body (at y = 1.45)
    const body = new THREE.BoxGeometry(2.0, 1.7, 3.2);
    body.translate(0, 1.45, -0.3);
    geometries.push(body);

    // Curved Roof
    const roof = new THREE.BoxGeometry(2.1, 0.22, 3.4);
    roof.translate(0, 2.38, -0.3);
    geometries.push(roof);

    // Roof Luggage Rail
    const railL = new THREE.BoxGeometry(0.08, 0.28, 3.2);
    railL.translate(-0.95, 2.6, -0.3);
    geometries.push(railL);

    const railR = new THREE.BoxGeometry(0.08, 0.28, 3.2);
    railR.translate(0.95, 2.6, -0.3);
    geometries.push(railR);

    // Front Driver's Bench
    const driverBench = new THREE.BoxGeometry(1.6, 0.45, 0.8);
    driverBench.translate(0, 1.15, 1.5);
    geometries.push(driverBench);

    const driverSeatBack = new THREE.BoxGeometry(1.6, 0.55, 0.12);
    driverSeatBack.translate(0, 1.5, 1.15);
    geometries.push(driverSeatBack);

    // Footrest & Front Carriage Frame
    const frame = new THREE.BoxGeometry(1.7, 0.15, 4.4);
    frame.translate(0, 0.55, 0.2);
    geometries.push(frame);

    // Large Rear Spoked Wheels (Radius ~0.82)
    const wheelTorusRear = new THREE.TorusGeometry(0.82, 0.05, 6, 16);
    wheelTorusRear.rotateY(Math.PI / 2);

    const rearL = wheelTorusRear.clone();
    rearL.translate(-1.12, 0.82, -1.2);
    geometries.push(rearL);

    const rearR = wheelTorusRear.clone();
    rearR.translate(1.12, 0.82, -1.2);
    geometries.push(rearR);

    // Smaller Front Wheels (Radius ~0.62)
    const wheelTorusFront = new THREE.TorusGeometry(0.62, 0.045, 6, 16);
    wheelTorusFront.rotateY(Math.PI / 2);

    const frontL = wheelTorusFront.clone();
    frontL.translate(-1.12, 0.62, 1.4);
    geometries.push(frontL);

    const frontR = wheelTorusFront.clone();
    frontR.translate(1.12, 0.62, 1.4);
    geometries.push(frontR);

    // Wheel Spokes
    const spokeRear = new THREE.CylinderGeometry(0.025, 0.025, 1.6, 4);
    const spRL1 = spokeRear.clone(); spRL1.translate(-1.12, 0.82, -1.2); geometries.push(spRL1);
    const spRL2 = spokeRear.clone(); spRL2.rotateX(Math.PI / 2); spRL2.translate(-1.12, 0.82, -1.2); geometries.push(spRL2);
    const spRR1 = spokeRear.clone(); spRR1.translate(1.12, 0.82, -1.2); geometries.push(spRR1);
    const spRR2 = spokeRear.clone(); spRR2.rotateX(Math.PI / 2); spRR2.translate(1.12, 0.82, -1.2); geometries.push(spRR2);

    // Coach Lanterns on sides
    const lanternL = new THREE.BoxGeometry(0.24, 0.45, 0.24);
    lanternL.translate(-1.15, 1.8, 0.9);
    geometries.push(lanternL);

    const lanternR = new THREE.BoxGeometry(0.24, 0.45, 0.24);
    lanternR.translate(1.15, 1.8, 0.9);
    geometries.push(lanternR);

    const clean = geometries.map(g => g.index ? g.toNonIndexed() : g);
    return BufferGeometryUtils.mergeGeometries(clean, false);
  }

  initMaterials() {
    const tGen = this.textureGenerator;

    const asphaltNorm = tGen.createTrackNormalMap({ biome: 'asphalt' });
    const asphaltRough = tGen.createTrackRoughnessMap({ biome: 'asphalt' });
    const bldTex = tGen.createDecayedBrickFacadeTexture();
    const curbTex = tGen.createCurbMouldingTexture({ biome: 'concrete' });
    const metalTex = tGen.createRustedMetalTexture();

    this.materials = {
      // 1. Abandoned Wet Asphalt Street Roadway (Matte asphalt, glossy mirror puddles!)
      streetFloor: new THREE.MeshStandardMaterial({
        map: tGen.createUltraRealisticTrackTexture({ biome: 'street_canyon' }),
        normalMap: asphaltNorm,
        normalScale: new THREE.Vector2(0.9, 0.9),
        roughnessMap: asphaltRough,
        roughness: 0.48, // Allows wet puddle cores to achieve mirror sky reflections
        metalness: 0.16  // Physically accurate wet asphalt reflectance
      }),

      // 2. Dilapidated Tenement Building Facades
      buildingFacade: new THREE.MeshStandardMaterial({
        map: bldTex,
        normalMap: asphaltNorm,
        normalScale: new THREE.Vector2(0.65, 0.65),
        roughness: 0.92,
        metalness: 0.08
      }),

      // 3. Cracked Concrete Sidewalks & Curbs
      sidewalkConcrete: new THREE.MeshStandardMaterial({
        map: curbTex,
        normalMap: asphaltNorm,
        roughness: 0.88,
        metalness: 0.10
      }),

      // 4. Cast-Iron Street Lamp Structure
      streetLampIron: new THREE.MeshStandardMaterial({
        color: 0x14181d,
        roughness: 0.45,
        metalness: 0.82
      }),

      // 5. Flickering Sodium-Amber Lamp Bulb (Warm filament glow)
      streetLampBulb: new THREE.MeshStandardMaterial({
        color: 0xffaa33,
        emissive: 0xff8811,
        emissiveIntensity: 2.2,
        roughness: 0.2
      }),

      // 6. Low-Lying Cold Ground Mist
      groundMist: new THREE.MeshBasicMaterial({
        color: 0x3d5a73,
        transparent: true,
        opacity: 0.12,
        depthWrite: false,
        blending: THREE.NormalBlending
      }),

      // 7. Rusted Metal Debris & Barrels
      rustedMetal: new THREE.MeshStandardMaterial({
        map: metalTex,
        roughness: 0.65,
        metalness: 0.70
      }),

      // 8. Victorian Tram, Searchlight & Volumetric God Ray (Reference Image 2)
      victorianTram: new THREE.MeshStandardMaterial({
        color: 0x1a242e,
        roughness: 0.52,
        metalness: 0.78
      }),

      tramSearchlightLens: new THREE.MeshStandardMaterial({
        color: 0xfffaee,
        emissive: 0xffdf88,
        emissiveIntensity: 4.8,
        roughness: 0.1
      }),

      tramVolumetricBeam: (() => {
        const bCanvas = document.createElement('canvas');
        bCanvas.width = 64;
        bCanvas.height = 256;
        const bCtx = bCanvas.getContext('2d');
        const bGrad = bCtx.createLinearGradient(0, 0, 0, 256);
        bGrad.addColorStop(0, 'rgba(255, 248, 225, 0.55)');
        bGrad.addColorStop(0.25, 'rgba(215, 235, 255, 0.28)');
        bGrad.addColorStop(0.65, 'rgba(140, 180, 220, 0.10)');
        bGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
        bCtx.fillStyle = bGrad;
        bCtx.fillRect(0, 0, 64, 256);
        const bTex = new THREE.CanvasTexture(bCanvas);
        return new THREE.MeshBasicMaterial({
          map: bTex,
          transparent: true,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
          fog: false,
          opacity: 0.38
        });
      })(),

      // 9. Victorian Hearse Carriage (Reference Image 2)
      victorianCarriage: new THREE.MeshStandardMaterial({
        color: 0x120f0d,
        roughness: 0.68,
        metalness: 0.32
      }),

      // 10. Grand Gothic Arch Bridge (Reference Image 2)
      gothicBridge: new THREE.MeshStandardMaterial({
        map: bldTex,
        normalMap: asphaltNorm,
        roughness: 0.86,
        metalness: 0.12
      }),

      // Biome Variations
      alleyFloor: new THREE.MeshStandardMaterial({
        map: tGen.createUltraRealisticTrackTexture({ biome: 'industrial_alley' }),
        normalMap: asphaltNorm,
        normalScale: new THREE.Vector2(0.9, 0.9),
        roughnessMap: asphaltRough,
        roughness: 0.88,
        metalness: 0.05
      }),

      cathedralFloor: new THREE.MeshStandardMaterial({
        map: tGen.createUltraRealisticTrackTexture({ biome: 'gothic_square' }),
        normalMap: asphaltNorm,
        normalScale: new THREE.Vector2(0.8, 0.8),
        roughnessMap: asphaltRough,
        roughness: 0.86,
        metalness: 0.04
      }),

      suburbFloor: new THREE.MeshStandardMaterial({
        map: tGen.createUltraRealisticTrackTexture({ biome: 'ruined_suburb' }),
        normalMap: asphaltNorm,
        roughnessMap: asphaltRough,
        roughness: 0.92,
        metalness: 0.03
      }),

      quarantineFloor: new THREE.MeshStandardMaterial({
        map: tGen.createUltraRealisticTrackTexture({ biome: 'quarantine_zone' }),
        normalMap: asphaltNorm,
        roughnessMap: asphaltRough,
        roughness: 0.88,
        metalness: 0.06
      })
    };

    // Inject dynamic rain ripple normals and physical water sheen into asphalt roadways
    this.applyWetRoadShader(this.materials.streetFloor);
    this.applyWetRoadShader(this.materials.alleyFloor);
    this.applyWetRoadShader(this.materials.cathedralFloor);
    this.applyWetRoadShader(this.materials.suburbFloor);
    this.applyWetRoadShader(this.materials.quarantineFloor);
  }

  applyWetRoadShader(material) {
    if (!material) return;
    material.userData.uTime = { value: 0 };
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = material.userData.uTime;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <uv_pars_vertex>',
        `#include <uv_pars_vertex>
         varying vec2 vWorldUv;`
      );
      shader.vertexShader = shader.vertexShader.replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
         vWorldUv = (modelMatrix * vec4(transformed, 1.0)).xz;`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <roughnessmap_pars_fragment>',
        `#include <roughnessmap_pars_fragment>
         uniform float uTime;
         varying vec2 vWorldUv;`
      );
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
         #ifdef USE_ROUGHNESSMAP
           float rVal = texture2D(roughnessMap, vRoughnessMapUv).r;
           // Dynamic rain ripples and micro-vibrations across wet puddles
           if (rVal < 0.35) {
             vec2 rUv = vWorldUv * 3.5;
             float rip1 = sin(rUv.x * 5.5 + uTime * 6.5) * cos(rUv.y * 5.5 + uTime * 5.8);
             float rip2 = sin((rUv.x + rUv.y) * 8.2 - uTime * 8.4) * 0.7;
             float rip3 = cos((rUv.x - rUv.y) * 11.0 + uTime * 7.2) * 0.4;
             vec3 ripNorm = vec3((rip1 + rip2) * 0.045, (rip2 + rip3) * 0.045, 1.0);
             normal = normalize(normal + ripNorm * (1.0 - rVal * 2.6));
           }
         #endif`
      );
    };
  }

  prewarmAllBiomes() {
    BIOMES.forEach(biome => {
      this.segmentPool[biome.id] = [];
      for (let i = 0; i < 8; i++) {
        const seg = this.createSegmentMesh(biome, i);
        seg.visible = false;
        this.segmentPool[biome.id].push(seg);
      }
    });
  }

  createSegmentMesh(biome, segmentIndex = 0) {
    const group = new THREE.Group();
    group.biomeId = biome.id;

    // 1. Batched Asphalt Street Runway Mesh (Single Draw Call)
    let floorMat = this.materials.streetFloor;
    if (biome.id === 'industrial_alley') floorMat = this.materials.alleyFloor;
    else if (biome.id === 'gothic_square') floorMat = this.materials.cathedralFloor;
    else if (biome.id === 'ruined_suburb') floorMat = this.materials.suburbFloor;
    else if (biome.id === 'quarantine_zone') floorMat = this.materials.quarantineFloor;

    const baseMesh = new THREE.Mesh(this.mergedTrackBaseGeo, floorMat);
    baseMesh.receiveShadow = true;
    baseMesh.castShadow = true;
    group.add(baseMesh);

    // Concrete Sidewalks, Weathered Curbs & Storm Drains
    const sidewalkMesh = new THREE.Mesh(this.mergedSidewalksGeo, this.materials.sidewalkConcrete);
    sidewalkMesh.receiveShadow = true;
    sidewalkMesh.castShadow = true;
    group.add(sidewalkMesh);

    // Roadside Street Debris: Corrugated metal, pallets, oil drums & utility cables
    const debrisMesh = new THREE.Mesh(this.mergedDebrisGeo, this.materials.rustedMetal);
    debrisMesh.receiveShadow = true;
    debrisMesh.castShadow = true;
    group.add(debrisMesh);

    // 2. Towering Abandoned Building Canyon Walls (Reference Image!)
    const canyonMesh = new THREE.Mesh(this.mergedBuildingCanyonGeo, this.materials.buildingFacade);
    canyonMesh.receiveShadow = true;
    canyonMesh.castShadow = true;
    group.add(canyonMesh);

    // 3. Subtle Low-Lying Ground Fog Plane
    const groundMist = new THREE.Mesh(this.groundMistGeo, this.materials.groundMist);
    group.add(groundMist);

    // 4. Props Groups for 3-Level Distance LOD
    group.nearProps = new THREE.Group(); // Detailed streetlights, overhead catwalks
    group.midProps = new THREE.Group();  // Structural dead trees, phone poles
    group.add(group.nearProps);
    group.add(group.midProps);

    // 5. Keep references to animated streetlight bulbs for flickering
    group.streetLamps = [];

    this.buildBiomeProps(group, biome, segmentIndex);

    return group;
  }

  buildBiomeProps(group, biome, segmentIndex) {
    const halfW = 5.6;
    const length = this.segmentLength;

    // A. Overhead Gothic Architecture & Suspended Victorian Tram
    if (segmentIndex % 4 === 0) {
      // Grand Gothic Arch Bridge across street canyon
      const bridge = new THREE.Mesh(this.gothicBridgeGeo, this.materials.gothicBridge);
      bridge.position.set(0, 0, 0);
      bridge.castShadow = true;
      bridge.receiveShadow = true;
      group.nearProps.add(bridge);
    } else if (segmentIndex % 4 === 2) {
      // Suspended Victorian Aerial Tram Car with Dramatic Searchlight & Volumetric God Ray! (Reference Image 2)
      const tram = new THREE.Mesh(this.victorianTramGeo, this.materials.victorianTram);
      tram.position.set(0, 0, 0);
      tram.castShadow = true;
      group.nearProps.add(tram);

      const lens = new THREE.Mesh(this.tramSearchlightLensGeo, this.materials.tramSearchlightLens);
      lens.position.set(0, 0, 0);
      group.nearProps.add(lens);

      const beam = new THREE.Mesh(this.tramBeamGeo, this.materials.tramVolumetricBeam);
      beam.position.set(0, 0, 0);
      group.nearProps.add(beam);
    } else {
      // Atmospheric overhead collapsed beam & catwalk on intermediate segments
      const catwalk = new THREE.Mesh(this.overheadCatwalkGeo, this.materials.buildingFacade);
      catwalk.position.set(0, 0, 0);
      catwalk.castShadow = true;
      catwalk.receiveShadow = true;
      group.nearProps.add(catwalk);
    }

    // B. Vintage Victorian Hearse Carriage along Left Sidewalk (matching Reference Image 2!)
    if (segmentIndex % 3 === 1) {
      const carriage = new THREE.Mesh(this.victorianCarriageGeo, this.materials.victorianCarriage);
      carriage.position.set(-halfW - 0.7, 0.18, -2.0);
      carriage.rotation.y = 0.08;
      carriage.castShadow = true;
      carriage.receiveShadow = true;
      group.nearProps.add(carriage);

      // Carriage coach lantern bulb
      const cBulb = new THREE.Mesh(this.lampBulbGeo, this.materials.streetLampBulb);
      cBulb.scale.set(0.6, 0.6, 0.6);
      cBulb.position.set(-halfW - 0.7 - 1.15, 1.98, -1.1);
      group.nearProps.add(cBulb);
      group.streetLamps.push(cBulb);
    }

    // C. Flickering Vintage Cast-Iron Streetlights (Reference Image!)
    for (let bz of [-6.0, 6.0]) {
      // Left Streetlight
      const lampL = new THREE.Mesh(this.streetLampGeo, this.materials.streetLampIron);
      lampL.position.set(-halfW - 0.2, 0, bz);
      lampL.castShadow = true;
      group.nearProps.add(lampL);

      const bulbL = new THREE.Mesh(this.lampBulbGeo, this.materials.streetLampBulb);
      bulbL.position.set(-halfW - 0.2, 0, bz);
      group.nearProps.add(bulbL);
      group.streetLamps.push(bulbL);

      // Right Streetlight (Offset by 3m for natural staggered rhythm)
      const lampR = new THREE.Mesh(this.streetLampGeo, this.materials.streetLampIron);
      lampR.position.set(halfW + 0.2, 0, bz + 3.0);
      lampR.rotation.y = Math.PI;
      lampR.castShadow = true;
      group.nearProps.add(lampR);

      const bulbR = new THREE.Mesh(this.lampBulbGeo, this.materials.streetLampBulb);
      bulbR.position.set(halfW + 0.2, 0, bz + 3.0);
      bulbR.rotation.y = Math.PI;
      group.nearProps.add(bulbR);
      group.streetLamps.push(bulbR);
    }

    // C. Dead Trees with Twisted Branches along Sidewalks
    if (segmentIndex % 2 === 1) {
      const treeL = new THREE.Mesh(this.deadTreeTrunkGeo, this.materials.streetLampIron);
      treeL.position.set(-halfW - 1.8, 4.2, 0);
      treeL.castShadow = true;
      group.midProps.add(treeL);

      const treeR = new THREE.Mesh(this.deadTreeTrunkGeo, this.materials.streetLampIron);
      treeR.position.set(halfW + 1.8, 4.2, 2.5);
      treeR.castShadow = true;
      group.midProps.add(treeR);
    }
  }

  spawnSegment(zPos) {
    const biome = this.currentBiome;
    let segment;

    const pool = this.segmentPool[biome.id];
    if (pool && pool.length > 0) {
      segment = pool.pop();
    } else {
      segment = this.createSegmentMesh(biome, Math.floor(Math.abs(zPos / this.segmentLength)));
    }

    segment.position.set(0, 0, zPos);
    segment.visible = true;

    this.scene.add(segment);
    this.activeSegments.push(segment);

    if (Math.abs(zPos) > 55.0) {
      if (Math.random() < 0.65) {
        const obsZ = zPos + (Math.random() - 0.5) * (this.segmentLength * 0.4);
        this.obstacleManager.spawnObstaclePattern(obsZ, biome.id);
      }

      if (this.collectiblesManager) {
        this.collectiblesManager.spawnPattern(zPos, biome.id);
      }
    }
  }

  init() {
    this.currentZ = 12.0;
    this.distanceTraveled = 0;
    this.biomeIndex = 0;
    this.currentBiome = BIOMES[0];
    this.biomeDistance = 0;

    for (let i = 0; i < this.visibleSegments; i++) {
      this.spawnSegment(this.currentZ);
      this.currentZ -= this.segmentLength;
    }
  }

  update(delta, playerPos, onBiomeChange) {
    if (!playerPos) return;

    // Advance dynamic wet puddle ripple time
    this.roadTime = (this.roadTime || 0) + delta;
    if (this.materials.streetFloor && this.materials.streetFloor.userData.uTime) {
      this.materials.streetFloor.userData.uTime.value = this.roadTime;
    }

    this.distanceTraveled = Math.abs(playerPos.z);
    this.biomeDistance += delta * 25.0;

    if (this.biomeDistance >= this.biomeChangeThreshold) {
      this.biomeDistance = 0;
      this.biomeIndex = (this.biomeIndex + 1) % BIOMES.length;
      this.currentBiome = BIOMES[this.biomeIndex];
      if (onBiomeChange) onBiomeChange(this.currentBiome);
    }

    while (this.currentZ > playerPos.z - this.visibleSegments * this.segmentLength) {
      this.spawnSegment(this.currentZ);
      this.currentZ -= this.segmentLength;
    }

    // Distance LOD, Streetlight Flickering, and Seamless Object Recycling
    const pz = playerPos.z;
    const flickerTime = performance.now() * 0.005;

    for (let i = this.activeSegments.length - 1; i >= 0; i--) {
      const seg = this.activeSegments[i];
      const dist = Math.abs(seg.position.z - pz);

      // Eerie Streetlight Flickering & Occasional Malfunction
      if (seg.streetLamps && seg.streetLamps.length > 0 && dist < 70.0) {
        // Fast eerie electrical flicker
        const noise = Math.sin(flickerTime * 12.0 + i * 7.0) * Math.cos(flickerTime * 23.0 + i * 3.0);
        const isDim = noise < -0.45;
        const lampIntensity = isDim ? 0.35 : (2.8 + noise * 0.6);

        for (let lamp of seg.streetLamps) {
          lamp.material.emissiveIntensity = lampIntensity;
          lamp.visible = !isDim || (Math.random() > 0.3);
        }
      }

      // Distance-based LOD
      if (dist < 48.0) {
        seg.nearProps.visible = true;
        seg.midProps.visible = true;
      } else if (dist < 92.0) {
        seg.nearProps.visible = false;
        seg.midProps.visible = true;
      } else {
        seg.nearProps.visible = false;
        seg.midProps.visible = false;
      }

      // Seamless Recycling behind player
      if (seg.position.z > pz + this.segmentLength * 1.2) {
        this.scene.remove(seg);
        seg.visible = false;
        this.activeSegments.splice(i, 1);

        if (this.segmentPool[seg.biomeId]) {
          this.segmentPool[seg.biomeId].push(seg);
        }
      }
    }
  }

  getPooledSegmentCount() {
    let total = 0;
    for (const key of Object.keys(this.segmentPool)) {
      total += this.segmentPool[key].length;
    }
    return total;
  }

  clear() {
    for (const seg of this.activeSegments) {
      this.scene.remove(seg);
      seg.visible = false;
      if (this.segmentPool[seg.biomeId]) {
        this.segmentPool[seg.biomeId].push(seg);
      }
    }
    this.activeSegments = [];
  }
}
