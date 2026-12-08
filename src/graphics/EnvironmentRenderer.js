import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { BIOMES } from '../world/BiomeDefinitions.js';
import { RainSystem } from './RainSystem.js';
import { AtmosphericFogSystem } from './AtmosphericFogSystem.js';
import { WindParticleSystem } from './WindParticleSystem.js';

export class EnvironmentRenderer {
  constructor(canvasContainer) {
    this.container = canvasContainer;
    this.currentPreset = 'high';
    
    // Scene setup
    this.scene = new THREE.Scene();
    this.currentBiome = BIOMES[0];
    this.scene.background = new THREE.Color(this.currentBiome.skyColor);
    this.scene.fog = new THREE.Fog(
      this.currentBiome.fogColor,
      this.currentBiome.fogNear,
      this.currentBiome.fogFar
    );

    // Camera setup (Third-person behind and slightly above character)
    this.baseFov = 65;
    this.camera = new THREE.PerspectiveCamera(
      this.baseFov,
      window.innerWidth / window.innerHeight,
      0.1,
      220 // Strict far plane for frustum culling
    );
    this.camera.position.set(0, 4.5, 7.5);
    this.cameraTarget = new THREE.Vector3(0, 1.8, 0);
    this.camera.lookAt(this.cameraTarget);

    // Renderer setup with PBR and AAA tone mapping
    this.renderer = new THREE.WebGLRenderer({
      antialias: false, // Tone mapping and FXAA handle edges; disable expensive 4x MSAA
      powerPreference: 'high-performance',
      stencil: false,
      depth: true
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.info.autoReset = false; // Accurate multi-pass draw call tracking
    this.container.appendChild(this.renderer.domElement);

    // Post-processing setup with Controlled Low-Bloom Pass (Preserves deep shadows & horror atmosphere!)
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    // Controlled subtle bloom: isolates bright streetlamp filaments and lightning without washing out the scene
    const bloomW = Math.max(320, Math.floor(window.innerWidth / 2));
    const bloomH = Math.max(240, Math.floor(window.innerHeight / 2));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(bloomW, bloomH),
      0.16, // Very restrained bloom strength (prevents whiteout!)
      0.18, // Tight radius
      0.88  // High threshold so only hot light filaments bloom
    );
    this.composer.addPass(this.bloomPass);

    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    // Lighting setup
    this.setupLighting();

    // Screen Shake / Camera Trauma
    this.trauma = 0;
    this.maxShakeAngle = 0.05;
    this.maxShakeOffset = 0.35;

    // Environmental Subsystems (Rain streaks, ground mist patches, wind debris)
    this.rainSystem = new RainSystem(this.scene);
    this.fogSystem = new AtmosphericFogSystem(this.scene);
    this.windParticles = new WindParticleSystem(this.scene);

    // Dynamic Environmental Wind Vector (gusts across street canyons)
    this.windVector = new THREE.Vector3(2.5, 0.2, -1.2);

    // Multi-pulse Lightning Strike Sequencer & Thunder Acoustic Timing
    this.lightningTimer = 7.0 + Math.random() * 9.0;
    this.isLightning = false;
    this.lightningPulses = [];
    this.lightningIntensity = 0.0;
    this.onLightningFlash = null; // Callback for delayed audio thunder

    // Camera Dynamics & Athletic Sprint Head Bob
    this.cameraBobCycle = 0;
    this.cameraBobY = 0;
    this.cameraBobX = 0;
    this.cameraPitchOffset = 0;

    // Biome transition lerp state
    this.targetBiome = this.currentBiome;
    this.biomeTransitionT = 1.0;

    // Apply default graphics preset
    this.applyGraphicsPreset('high');

    window.addEventListener('resize', this.onWindowResize.bind(this));
  }

  setupLighting() {
    this.ambientLight = new THREE.AmbientLight(
      this.currentBiome.ambientLight,
      this.currentBiome.ambientIntensity
    );
    this.scene.add(this.ambientLight);

    // Cold nocturnal hemisphere bounce light (cold dark night sky vs. damp ground)
    this.hemiLight = new THREE.HemisphereLight(0x22303e, 0x080b0f, 0.45);
    this.scene.add(this.hemiLight);

    // Controlled Moonlight Key Light: angled diagonally from high above
    // Soft, realistic lighting with PCF soft shadows
    this.sunLight = new THREE.DirectionalLight(
      this.currentBiome.sunLight,
      this.currentBiome.sunIntensity
    );
    this.sunLight.position.set(16, 52, -45);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 1.0;
    this.sunLight.shadow.camera.far = 130;
    this.sunLight.shadow.camera.left = -22;
    this.sunLight.shadow.camera.right = 22;
    this.sunLight.shadow.camera.top = 22;
    this.sunLight.shadow.camera.bottom = -22;
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Warm sodium-amber streetlamp curb lights (2 pooled lights casting warm localized ground pools)
    this.curbLightL = new THREE.PointLight(0xff9922, 3.2, 18.0, 1.4);
    this.scene.add(this.curbLightL);
    this.curbLightR = new THREE.PointLight(0xffaa33, 3.2, 18.0, 1.4);
    this.scene.add(this.curbLightR);

    // --- REALISTIC HORROR FULL MOON & CLOUD LAYERS (REFERENCE IMAGE) ---
    this.setupHorrorMoon();

    // Nocturnal Atmospheric PBR Environment Reflection Map
    this.setupEnvironmentMap();

    // Overhead Volumetric Mist God Ray (matches reference image spotlight cutting through fog)
    this.setupVolumetricLightBeam();
  }

  setupVolumetricLightBeam() {
    // Conical volumetric beam cutting diagonally down from overhead street bridge
    const beamGeo = new THREE.CylinderGeometry(0.6, 5.0, 26.0, 16, 1, true);
    beamGeo.translate(0, -13.0, 0);
    beamGeo.rotateX(-0.32); // Angled down and forward onto the wet asphalt

    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, 'rgba(235, 245, 255, 0.42)');
    grad.addColorStop(0.25, 'rgba(180, 215, 245, 0.22)');
    grad.addColorStop(0.70, 'rgba(120, 170, 215, 0.07)');
    grad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 256);

    const beamTex = new THREE.CanvasTexture(canvas);
    this.beamMat = new THREE.MeshBasicMaterial({
      map: beamTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
      opacity: 0.32
    });

    this.volumetricBeam = new THREE.Mesh(beamGeo, this.beamMat);
    this.volumetricBeam.position.set(0, 24, -38);
    this.scene.add(this.volumetricBeam);
  }

  setupEnvironmentMap() {
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      pmrem.compileEquirectangularShader();

      const canvas = document.createElement('canvas');
      canvas.width = 512;
      canvas.height = 256;
      const ctx = canvas.getContext('2d');

      // Nocturnal sky gradient matching the reference image:
      // High dark sky -> cold slate-blue atmospheric haze near horizon -> dark wet ground
      const skyGrad = ctx.createLinearGradient(0, 0, 0, 256);
      skyGrad.addColorStop(0.0, '#0a1017');
      skyGrad.addColorStop(0.35, '#172430');
      skyGrad.addColorStop(0.48, '#2d4152'); // Cold misty horizon glow
      skyGrad.addColorStop(0.50, '#11171f'); // Distant silhouetted cityscape horizon
      skyGrad.addColorStop(0.52, '#06080b'); // Dark asphalt reflection
      skyGrad.addColorStop(1.0, '#020305');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, 512, 256);

      // Moon specular source in the upper center
      const moonGlow = ctx.createRadialGradient(256, 80, 2, 256, 80, 80);
      moonGlow.addColorStop(0.0, 'rgba(230, 242, 255, 0.95)');
      moonGlow.addColorStop(0.2, 'rgba(175, 205, 230, 0.65)');
      moonGlow.addColorStop(0.5, 'rgba(85, 125, 160, 0.22)');
      moonGlow.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = moonGlow;
      ctx.fillRect(0, 0, 512, 180);

      const envTexture = new THREE.CanvasTexture(canvas);
      const envRT = pmrem.fromEquirectangular(envTexture);
      this.scene.environment = envRT.texture;
      pmrem.dispose();
      envTexture.dispose();
    } catch (e) {
      console.warn('Environment map setup skipped:', e);
    }
  }

  setupHorrorMoon() {
    // 1. Cratered Lunar Surface Texture
    const mCanvas = document.createElement('canvas');
    mCanvas.width = 256;
    mCanvas.height = 256;
    const mCtx = mCanvas.getContext('2d');

    // Cold slate-white lunar base
    mCtx.fillStyle = '#b8c9d9';
    mCtx.fillRect(0, 0, 256, 256);

    // Lunar Maria (Dark basalt plains)
    const mariaPaints = [
      { x: 90, y: 110, r: 65, col: '#5c6f80' },
      { x: 160, y: 90, r: 50, col: '#506374' },
      { x: 140, y: 165, r: 55, col: '#485868' },
      { x: 75, y: 180, r: 40, col: '#627688' }
    ];
    mariaPaints.forEach(m => {
      const g = mCtx.createRadialGradient(m.x, m.y, 4, m.x, m.y, m.r);
      g.addColorStop(0, m.col);
      g.addColorStop(0.7, m.col);
      g.addColorStop(1, 'rgba(184, 201, 217, 0)');
      mCtx.fillStyle = g;
      mCtx.beginPath();
      mCtx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      mCtx.fill();
    });

    // Impact Craters with Bright Ejecta Rims
    for (let c = 0; c < 24; c++) {
      const cx = Math.random() * 256;
      const cy = Math.random() * 256;
      const cr = 3 + Math.random() * 12;

      mCtx.fillStyle = '#3a4754';
      mCtx.beginPath();
      mCtx.arc(cx, cy, cr, 0, Math.PI * 2);
      mCtx.fill();

      mCtx.strokeStyle = 'rgba(235, 245, 255, 0.75)';
      mCtx.lineWidth = 1.5;
      mCtx.beginPath();
      mCtx.arc(cx - 0.5, cy - 0.5, cr, Math.PI * 0.7, Math.PI * 1.8);
      mCtx.stroke();
    }

    const moonTex = new THREE.CanvasTexture(mCanvas);

    // 2. 3D Moon Sphere (Realistic 8.5m radius)
    const moonGeo = new THREE.SphereGeometry(8.5, 24, 24);
    const moonMat = new THREE.MeshBasicMaterial({
      map: moonTex,
      fog: false
    });
    this.moonMesh = new THREE.Mesh(moonGeo, moonMat);
    this.moonMesh.position.set(0, 62, -150);
    this.scene.add(this.moonMesh);

    // 3. Subtle, Restrained Lunar Corona (Very soft, non-blinding feather)
    const haloGeo = new THREE.PlaneGeometry(28, 28);
    const haloCanvas = document.createElement('canvas');
    haloCanvas.width = 128;
    haloCanvas.height = 128;
    const hCtx = haloCanvas.getContext('2d');
    const hGrad = hCtx.createRadialGradient(64, 64, 18, 64, 64, 64);
    hGrad.addColorStop(0, 'rgba(180, 210, 235, 0.35)');
    hGrad.addColorStop(0.5, 'rgba(100, 145, 180, 0.12)');
    hGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    hCtx.fillStyle = hGrad;
    hCtx.fillRect(0, 0, 128, 128);

    const haloTexture = new THREE.CanvasTexture(haloCanvas);
    const haloMat = new THREE.MeshBasicMaterial({
      map: haloTexture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false
    });
    this.moonHalo = new THREE.Mesh(haloGeo, haloMat);
    this.moonHalo.position.set(0, 62, -149);
    this.scene.add(this.moonHalo);

    // 4. Drifting Ragged Dark Storm Clouds across the Moon
    const cloudGeo = new THREE.PlaneGeometry(38, 14);
    const cloudCanvas = document.createElement('canvas');
    cloudCanvas.width = 256;
    cloudCanvas.height = 128;
    const cCtx = cloudCanvas.getContext('2d');

    const cGrad = cCtx.createLinearGradient(0, 0, 0, 128);
    cGrad.addColorStop(0, 'rgba(6, 9, 12, 0)');
    cGrad.addColorStop(0.5, 'rgba(5, 8, 11, 0.72)');
    cGrad.addColorStop(1, 'rgba(6, 9, 12, 0)');
    cCtx.fillStyle = cGrad;
    cCtx.fillRect(0, 0, 256, 128);

    // Ragged cloud wisps
    cCtx.fillStyle = 'rgba(4, 6, 9, 0.85)';
    for (let w = 0; w < 12; w++) {
      cCtx.beginPath();
      cCtx.ellipse(30 + w * 18, 64 + (Math.sin(w) * 16), 28, 14, 0.1, 0, Math.PI * 2);
      cCtx.fill();
    }

    const cloudTex = new THREE.CanvasTexture(cloudCanvas);
    const cloudMat = new THREE.MeshBasicMaterial({
      map: cloudTex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      fog: false
    });

    this.cloudBand1 = new THREE.Mesh(cloudGeo, cloudMat);
    this.cloudBand1.position.set(-6, 60, -148);
    this.scene.add(this.cloudBand1);

    this.cloudBand2 = new THREE.Mesh(cloudGeo, cloudMat);
    this.cloudBand2.position.set(8, 65, -147);
    this.cloudBand2.scale.set(1.2, 0.8, 1.0);
    this.scene.add(this.cloudBand2);
  }

  applyGraphicsPreset(preset = 'high') {
    this.currentPreset = preset;

    if (this.rainSystem) this.rainSystem.setGraphicsPreset(preset);
    if (this.fogSystem) this.fogSystem.setGraphicsPreset(preset);
    if (this.windParticles) this.windParticles.setGraphicsPreset(preset);

    switch (preset) {
      case 'low':
        // Rock-solid 60 FPS fallback: direct render pass, shadows disabled, 1.0 pixel ratio
        this.renderer.setPixelRatio(1.0);
        this.renderer.shadowMap.enabled = false;
        this.sunLight.castShadow = false;
        this.bloomPass.enabled = false;
        this.scene.fog.far = 95;
        if (this.volumetricBeam) this.volumetricBeam.visible = false;
        break;

      case 'medium':
        // Balanced: 512 shadow map, lightweight bloom, 1.0 pixel ratio
        this.renderer.setPixelRatio(1.0);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.BasicShadowMap;
        this.sunLight.castShadow = true;
        this.sunLight.shadow.mapSize.set(512, 512);
        this.bloomPass.enabled = true;
        this.bloomPass.strength = 0.38;
        this.scene.fog.far = 115;
        if (this.volumetricBeam) this.volumetricBeam.visible = true;
        break;

      case 'high':
      default:
        // Full AAA Quality: 2048 PCF Soft Shadows, half-res Bloom, 1.25x pixel ratio
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFShadowMap;
        this.sunLight.castShadow = true;
        this.sunLight.shadow.mapSize.set(2048, 2048);
        this.bloomPass.enabled = true;
        this.bloomPass.strength = 0.5;
        this.scene.fog.far = 135;
        if (this.volumetricBeam) this.volumetricBeam.visible = true;
        break;
    }

    this.onWindowResize();
  }

  setBiome(biomeId) {
    const next = BIOMES.find(b => b.id === biomeId) || BIOMES[0];
    if (next.id !== this.currentBiome.id) {
      this.targetBiome = next;
      this.biomeTransitionT = 0.0;
    }
  }

  addTrauma(amount) {
    this.trauma = Math.min(1.0, this.trauma + amount);
  }

  triggerLightningStrike() {
    this.isLightning = true;
    this.lightningTimer = 7.0 + Math.random() * 11.0;

    // Realistic multi-stroke sequence (initial pre-discharge, main strike, return stroke)
    this.lightningPulses = [
      { start: 0.0, dur: 0.06, peak: 1.8 },
      { start: 0.09, dur: 0.04, peak: 1.2 },
      { start: 0.16, dur: 0.14, peak: 2.8 },
      { start: 0.34, dur: 0.07, peak: 0.85 }
    ];
    this.lightningElapsed = 0.0;

    // Acoustic speed-of-sound delay based on distance to flash (0.35s to 1.1s)
    const acousticDelay = 0.35 + Math.random() * 0.75;
    if (typeof this.onLightningFlash === 'function') {
      this.onLightningFlash(acousticDelay);
    }
  }

  updateLightning(delta) {
    if (!this.isLightning) {
      this.lightningIntensity = 0.0;
      return;
    }

    this.lightningElapsed += delta;
    let totalIntensity = 0.0;
    let anyActive = false;

    for (let i = 0; i < this.lightningPulses.length; i++) {
      const p = this.lightningPulses[i];
      if (this.lightningElapsed >= p.start && this.lightningElapsed <= (p.start + p.dur)) {
        anyActive = true;
        const progress = (this.lightningElapsed - p.start) / p.dur;
        // Fast attack, slightly slower decay
        const envelope = progress < 0.25 ? (progress / 0.25) : (1.0 - (progress - 0.25) / 0.75);
        totalIntensity += envelope * p.peak;
      } else if (this.lightningElapsed < p.start + p.dur) {
        anyActive = true;
      }
    }

    this.lightningIntensity = Math.min(3.2, totalIntensity);

    if (!anyActive || this.lightningElapsed > 0.55) {
      this.isLightning = false;
      this.lightningIntensity = 0.0;
      this.ambientLight.intensity = this.currentBiome.ambientIntensity;
      this.ambientLight.color.setHex(this.currentBiome.ambientLight);
      this.scene.fog.color.set(this.currentBiome.fogColor);
      return;
    }

    // Dynamic lightning illumination
    if (this.lightningIntensity > 0) {
      const flashColor = new THREE.Color(0xb0d8ff);
      this.ambientLight.color.lerp(flashColor, 0.7);
      this.ambientLight.intensity = this.currentBiome.ambientIntensity * (1.0 + this.lightningIntensity * 2.4);

      // Lighten the distant fog during strike
      this.scene.fog.color.lerpColors(
        new THREE.Color(this.currentBiome.fogColor),
        new THREE.Color(0x3a5570),
        Math.min(1.0, this.lightningIntensity * 0.45)
      );
    }
  }

  update(delta, playerPos, playerOrBoost = null, guardian = null, isSpeedBoosting = false) {
    let player = null;
    let boost = false;

    if (typeof playerOrBoost === 'boolean') {
      boost = playerOrBoost;
    } else {
      player = playerOrBoost;
      boost = Boolean(isSpeedBoosting);
    }

    // 1. Lerp Biome atmosphere
    if (this.biomeTransitionT < 1.0) {
      this.biomeTransitionT += delta * 0.4;
      if (this.biomeTransitionT >= 1.0) {
        this.biomeTransitionT = 1.0;
        this.currentBiome = this.targetBiome;
      }

      const t = this.biomeTransitionT;
      const cur = this.currentBiome;
      const tgt = this.targetBiome;

      this.scene.fog.color.lerpColors(new THREE.Color(cur.fogColor), new THREE.Color(tgt.fogColor), t);
      this.scene.fog.near = THREE.MathUtils.lerp(cur.fogNear, tgt.fogNear, t);
      this.scene.fog.far = THREE.MathUtils.lerp(cur.fogFar, tgt.fogFar, t);

      this.scene.background.lerpColors(new THREE.Color(cur.skyColor), new THREE.Color(tgt.skyColor), t);

      this.ambientLight.color.lerpColors(new THREE.Color(cur.ambientLight), new THREE.Color(tgt.ambientLight), t);
      this.ambientLight.intensity = THREE.MathUtils.lerp(cur.ambientIntensity, tgt.ambientIntensity, t);

      this.sunLight.color.lerpColors(new THREE.Color(cur.sunLight), new THREE.Color(tgt.sunLight), t);
      this.sunLight.intensity = THREE.MathUtils.lerp(cur.sunIntensity, tgt.sunIntensity, t);
    }

    // 2. Modulate Environmental Wind with Gusting & Alley Turbulence
    const now = performance.now();
    const gust = Math.sin(now * 0.0012) * 1.6 + Math.cos(now * 0.0028) * 0.8;
    this.windVector.x = 2.4 + gust;
    this.windVector.z = -1.2 + Math.sin(now * 0.0009) * 0.7;

    // 3. Multi-pulse Lightning & Thunder Timing
    this.lightningTimer -= delta;
    if (this.lightningTimer <= 0) {
      this.triggerLightningStrike();
    }
    this.updateLightning(delta);

    // 4. Stalker Threat Ratio Calculation
    let threatRatio = 0.0;
    if (guardian && typeof guardian.getThreatRatio === 'function') {
      threatRatio = guardian.getThreatRatio();
    } else if (guardian && typeof guardian.currentZOffset === 'number') {
      threatRatio = Math.max(0.0, Math.min(1.0, (5.0 - guardian.currentZOffset) / 3.85));
    }

    // 5. Update Environmental VFX Subsystems
    if (this.rainSystem && playerPos) {
      this.rainSystem.update(delta, playerPos, this.windVector, this.lightningIntensity);
    }
    if (this.fogSystem && playerPos) {
      this.fogSystem.setStalkerThreat(threatRatio);
      this.fogSystem.update(delta, playerPos, this.windVector, this.lightningIntensity);
    }
    if (this.windParticles && playerPos) {
      this.windParticles.update(delta, playerPos, this.windVector, boost);
    }

    // 6. Volumetric Light Beam Position & Shimmer
    if (this.volumetricBeam && playerPos) {
      this.volumetricBeam.position.set(playerPos.x * 0.35, 24, playerPos.z - 38);
      if (this.beamMat) {
        this.beamMat.opacity = 0.28 + Math.sin(now * 0.002) * 0.05 + this.lightningIntensity * 0.35;
      }
    }

    // 7. Follow Player with Camera, Head Bob & Dynamic Framing
    if (playerPos) {
      // Natural running head bob
      if (player && player.isGrounded && !player.isSliding && !player.isDead) {
        const strideSpeed = player.currentSpeed || 22.0;
        this.cameraBobCycle += delta * Math.min(22.0, strideSpeed * 0.75);
        this.cameraBobY = Math.sin(this.cameraBobCycle * 2.0) * 0.055;
        this.cameraBobX = Math.cos(this.cameraBobCycle) * 0.035;
      } else {
        this.cameraBobY += (0 - this.cameraBobY) * 6.0 * delta;
        this.cameraBobX += (0 - this.cameraBobX) * 6.0 * delta;
      }

      // Dynamic Pitch offset on slide or jump
      let targetPitch = 0;
      if (player && player.isSliding) {
        targetPitch = -0.32; // Camera dips slightly and angles forward
      } else if (player && !player.isGrounded) {
        targetPitch = 0.16;  // Camera elevates slightly to frame jump height
      }
      this.cameraPitchOffset += (targetPitch - this.cameraPitchOffset) * 8.0 * delta;

      const targetCamX = playerPos.x * 0.7 + this.cameraBobX;
      const targetCamY = playerPos.y + 3.8 + this.cameraBobY + (player && player.isSliding ? -0.35 : 0);
      const targetCamZ = playerPos.z + 8.2;

      // Rigid Z Tracking eliminates camera distance rubber-banding
      this.camera.position.z = targetCamZ;

      // Critically Damped Lateral & Vertical Following
      const dampX = Math.min(1.0, 14.0 * delta);
      const dampY = Math.min(1.0, 12.0 * delta);
      this.camera.position.x += (targetCamX - this.camera.position.x) * dampX;
      this.camera.position.y += (targetCamY - this.camera.position.y) * dampY;

      this.cameraTarget.x += (playerPos.x * 0.85 - this.cameraTarget.x) * dampX;
      this.cameraTarget.y += (playerPos.y + 1.2 + this.cameraPitchOffset - this.cameraTarget.y) * dampY;
      this.cameraTarget.z = playerPos.z - 7.0;

      // Stalker Proximity Tension Tremor (subtle psychological camera micro-vibration)
      if (threatRatio > 0.45) {
        const tremorAmount = (threatRatio - 0.45) * 0.028;
        const tremorTime = now * 0.035;
        this.camera.position.x += Math.sin(tremorTime * 1.9) * tremorAmount;
        this.camera.position.y += Math.cos(tremorTime * 2.3) * tremorAmount;
      }

      // Controlled moonlight: shines diagonally from high above across the street canyon
      this.sunLight.position.set(playerPos.x + 18, playerPos.y + 48, playerPos.z - 42);
      this.sunLight.target.position.set(playerPos.x * 0.5, playerPos.y, playerPos.z + 4);

      // Place active warm amber curb lights at the nearest streetlamp positions along the road
      const lampInterval = 12.0;
      const nearestLampZ = Math.floor((playerPos.z - 6.0) / lampInterval) * lampInterval;
      if (this.curbLightL) this.curbLightL.position.set(-5.6, 4.8, nearestLampZ);
      if (this.curbLightR) this.curbLightR.position.set(5.6, 4.8, nearestLampZ - 6.0);

      // Keep the realistic moon ahead as the ominous visual focal point
      if (this.moonMesh) {
        this.moonMesh.position.set(playerPos.x * 0.12, 62, playerPos.z - 150);
        this.moonHalo.position.set(playerPos.x * 0.12, 62, playerPos.z - 149);
        this.moonHalo.lookAt(this.camera.position);

        // Slowly drift storm clouds across the face of the moon
        if (this.cloudBand1) {
          this.cloudBand1.position.set(playerPos.x * 0.12 - 4 + Math.sin(now * 0.0003) * 5, 60, playerPos.z - 148);
        }
        if (this.cloudBand2) {
          this.cloudBand2.position.set(playerPos.x * 0.12 + 6 + Math.cos(now * 0.0002) * 6, 63, playerPos.z - 147);
        }
      }
    }

    // Dynamic FOV for speed boost
    const targetFov = boost ? 78 : this.baseFov;
    this.camera.fov += (targetFov - this.camera.fov) * 5.0 * delta;
    this.camera.updateProjectionMatrix();

    this.camera.lookAt(this.cameraTarget);

    // Camera Trauma / Shake (Applied after lookAt to preserve screen roll & shake)
    if (this.trauma > 0) {
      const shake = this.trauma * this.trauma;
      const time = performance.now() * 0.05;
      const offsetX = (Math.sin(time * 1.3) * this.maxShakeOffset) * shake;
      const offsetY = (Math.cos(time * 1.7) * this.maxShakeOffset) * shake;
      const roll = (Math.sin(time * 1.1) * this.maxShakeAngle) * shake;

      this.camera.position.x += offsetX;
      this.camera.position.y += offsetY;
      this.camera.rotation.z += roll;

      this.trauma = Math.max(0, this.trauma - delta * 1.4);
    }
  }

  render() {
    this.renderer.info.reset();
    if (this.bloomPass.enabled) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  destroy() {
    if (this.rainSystem) this.rainSystem.destroy();
    if (this.fogSystem) this.fogSystem.destroy();
    if (this.windParticles) this.windParticles.destroy();
    if (this.volumetricBeam) {
      this.scene.remove(this.volumetricBeam);
      this.volumetricBeam.geometry.dispose();
      if (this.beamMat) this.beamMat.dispose();
    }
    if (this.moonMesh) {
      this.scene.remove(this.moonMesh);
      this.moonMesh.geometry.dispose();
      this.moonMesh.material.dispose();
    }
    if (this.moonHalo) {
      this.scene.remove(this.moonHalo);
      this.moonHalo.geometry.dispose();
      this.moonHalo.material.dispose();
    }
  }

  onWindowResize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    this.composer.setSize(width, height);

    if (this.bloomPass) {
      this.bloomPass.setSize(
        Math.max(320, Math.floor(width / 2)),
        Math.max(240, Math.floor(height / 2))
      );
    }
  }
}
