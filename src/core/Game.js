import * as THREE from 'three';
import { EnvironmentRenderer } from '../graphics/EnvironmentRenderer.js';
import { TextureGenerator } from '../graphics/TextureGenerator.js';
import { ParticleSystem } from '../graphics/ParticleSystem.js';
import { PlayerCharacter } from '../entities/PlayerCharacter.js';
import { GuardianMonster } from '../entities/GuardianMonster.js';
import { TrackManager } from '../world/TrackManager.js';
import { ObstacleManager } from '../world/ObstacleManager.js';
import { CollectiblesManager } from '../gameplay/Collectibles.js';
import { PowerUpManager } from '../gameplay/PowerUpManager.js';
import { SoundManager } from '../audio/SoundManager.js';
import { SaveManager } from './SaveManager.js';
import { InputManager } from './InputManager.js';
import { UIManager } from '../ui/UIManager.js';
import { PerformanceMonitor } from './PerformanceMonitor.js';

export class Game {
  constructor() {
    this.container = document.getElementById('canvas-container');

    // State
    this.state = 'MAIN_MENU'; // 'MAIN_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER'
    this.score = 0;
    this.distance = 0;
    this.runCoins = 0;
    this.invulnerableTimer = 0;
    this.hadCloseCall = false;
    this.gameOverTimeoutId = null;

    // Subsystems
    this.saveManager = new SaveManager();
    this.soundManager = new SoundManager();
    this.textureGenerator = new TextureGenerator();
    this.renderer = new EnvironmentRenderer(this.container);
    this.particles = new ParticleSystem(this.renderer.scene);
    this.powerUps = new PowerUpManager();
    this.profiler = new PerformanceMonitor(this.renderer);

    // Apply saved graphics preset
    const savedPreset = this.saveManager.data.settings.graphicsQuality || 'high';
    this.setGraphicsPreset(savedPreset);

    // Gameplay Entities
    const charId = this.saveManager.data.selectedCharacter || 'drake';
    this.player = new PlayerCharacter(this.renderer.scene, this.textureGenerator, charId, this.particles);
    this.guardian = new GuardianMonster(this.renderer.scene, this.textureGenerator);

    this.obstacles = new ObstacleManager(this.renderer.scene, this.textureGenerator);
    this.collectibles = new CollectiblesManager(this.renderer.scene, this.textureGenerator, this.particles);

    this.track = new TrackManager(
      this.renderer.scene,
      this.textureGenerator,
      this.obstacles,
      this.collectibles
    );

    // User Interface
    this.ui = new UIManager(this.saveManager, {
      onStartGame: () => this.startGame(),
      onPause: () => this.pauseGame(),
      onResume: () => this.resumeGame(),
      onRestart: () => this.restartGame(),
      onQuitToMain: () => this.quitToMainMenu(),
      onCharacterChange: (newCharId) => this.switchCharacter(newCharId),
      onVolumeChange: (m, mu, s) => this.soundManager.setVolumes(m, mu, s),
      onGraphicsPresetChange: (p) => this.setGraphicsPreset(p),
      onToggleProfiler: (v) => this.profiler.toggle()
    });

    // Controls
    this.input = new InputManager({
      onMoveLeft: () => this.handleMoveLeft(),
      onMoveRight: () => this.handleMoveRight(),
      onJump: () => this.handleJump(),
      onSlide: () => this.handleSlide(),
      onPauseToggle: () => this.togglePause()
    });

    // Wire Player Footstep / Puddle Splash Callbacks
    this.wirePlayerCallbacks();

    // Wire Multi-Pulse Lightning to Delayed Acoustic Thunder
    this.renderer.onLightningFlash = (delay) => {
      this.soundManager.playThunder(delay);
    };

    // Initialize initial track
    this.track.init();

    // Clock
    this.clock = new THREE.Clock();

    // Start loop
    this.animate = this.animate.bind(this);
    requestAnimationFrame(this.animate);
  }

  wirePlayerCallbacks() {
    if (!this.player) return;
    this.player.onStep = () => {
      // 35% chance of realistic wet asphalt puddle splash vs firm boot step
      if (Math.random() < 0.35) {
        this.soundManager.playPuddleSplash();
      } else {
        this.soundManager.playFootstep();
      }
    };
    this.player.onLand = () => {
      this.soundManager.playPuddleSplash();
      this.renderer.addTrauma(0.12);
    };
  }

  setGraphicsPreset(preset) {
    if (this.renderer) this.renderer.applyGraphicsPreset(preset);
    if (this.particles) this.particles.setGraphicsPreset(preset);
    if (this.saveManager && this.saveManager.data.settings) {
      this.saveManager.data.settings.graphicsQuality = preset;
      this.saveManager.save();
    }
  }

  startGame() {
    if (this.gameOverTimeoutId) {
      clearTimeout(this.gameOverTimeoutId);
      this.gameOverTimeoutId = null;
    }

    this.soundManager.ensureContext();
    this.soundManager.startMusic();
    this.soundManager.startHorrorAmbience();

    this.state = 'PLAYING';
    this.score = 0;
    this.distance = 0;
    this.runCoins = 0;
    this.invulnerableTimer = 0;
    this.hadCloseCall = false;
    this.physicsAccumulator = 0;

    this.powerUps.reset();
    this.obstacles.clear();
    this.collectibles.clear();
    if (this.particles && typeof this.particles.clear === 'function') {
      this.particles.clear();
    }
    this.track.clear();
    this.track.init();

    this.player.reset(new THREE.Vector3(0, 0, 0));
    this.guardian.reset(this.player.position);

    if (this.renderer) {
      this.renderer.trauma = 0;
      this.renderer.cameraBobCycle = 0;
      this.renderer.cameraBobY = 0;
      this.renderer.cameraBobX = 0;
      this.renderer.cameraPitchOffset = 0;
      this.renderer.setBiome(this.track.currentBiome.id);
    }

    this.ui.showScreen('playing');
  }

  pauseGame() {
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
      this.soundManager.stopHorrorAmbience();
      this.ui.showScreen('paused');
    }
  }

  resumeGame() {
    if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
      this.soundManager.startHorrorAmbience();
      this.ui.showScreen('playing');
    }
  }

  restartGame() {
    this.startGame();
  }

  quitToMainMenu() {
    if (this.gameOverTimeoutId) {
      clearTimeout(this.gameOverTimeoutId);
      this.gameOverTimeoutId = null;
    }
    this.state = 'MAIN_MENU';
    this.hadCloseCall = false;
    this.physicsAccumulator = 0;
    this.soundManager.stopMusic();
    this.soundManager.stopHorrorAmbience();
    this.soundManager.setStalkerTension(0);
    this.ui.showScreen('main_menu');
    this.player.reset(new THREE.Vector3(0, 0, 0));
    this.guardian.reset(this.player.position);
    this.obstacles.clear();
    this.collectibles.clear();
    this.track.clear();
    this.track.init();
  }

  switchCharacter(charId) {
    this.renderer.scene.remove(this.player.mesh);
    this.player = new PlayerCharacter(this.renderer.scene, this.textureGenerator, charId, this.particles);
    this.wirePlayerCallbacks();
    if (this.state === 'PLAYING') {
      this.player.reset(new THREE.Vector3(0, 0, -this.distance));
    }
  }

  togglePause() {
    if (this.state === 'PLAYING') this.pauseGame();
    else if (this.state === 'PAUSED') this.resumeGame();
  }

  handleMoveLeft() {
    if (this.state !== 'PLAYING') return;
    if (this.player.moveLeft()) {
      this.particles.emitDustPuff(this.player.position.x, this.player.position.y, this.player.position.z, 4);
    }
  }

  handleMoveRight() {
    if (this.state !== 'PLAYING') return;
    if (this.player.moveRight()) {
      this.particles.emitDustPuff(this.player.position.x, this.player.position.y, this.player.position.z, 4);
    }
  }

  handleJump() {
    if (this.state !== 'PLAYING') return;
    const isSuper = this.powerUps.isSuperJumpActive();
    if (this.player.jump(isSuper)) {
      this.soundManager.playJump();
      this.particles.emitDustPuff(this.player.position.x, this.player.position.y, this.player.position.z, 8);
    }
  }

  handleSlide() {
    if (this.state !== 'PLAYING') return;
    if (this.player.slide()) {
      this.soundManager.playSlide();
      this.particles.emitDustPuff(this.player.position.x, this.player.position.y, this.player.position.z, 10);
    }
  }

  onCoinCollected() {
    this.soundManager.playCoin();
    const multiplier = this.powerUps.isMultiplierActive() ? 2 : 1;
    this.runCoins += 1 * multiplier;
    this.score += 25 * multiplier;
  }

  onGemCollected(gemConfig) {
    this.soundManager.playGem();
    this.runCoins += gemConfig.val;
    this.score += gemConfig.val * 20;
  }

  onPowerUpCollected(type) {
    this.soundManager.playPowerUp();
    this.powerUps.activate(type, this.saveManager.data.upgrades);
    this.player.setShieldActive(this.powerUps.hasShield());
    if (type === 'boost' || type === 'shield' || type === 'resurrection') {
      this.guardian.pushBack(type === 'boost' ? 1.2 : 0.75);
    }
    this.saveManager.updateMissionProgress('m4', 1);
  }

  triggerGameOver() {
    if (this.state === 'GAME_OVER') return;

    this.state = 'GAME_OVER';
    this.soundManager.playCrash();
    this.soundManager.stopMusic();
    this.soundManager.stopHorrorAmbience();
    this.soundManager.setStalkerTension(0);

    this.player.isDead = true;
    this.guardian.catchPlayer();
    this.renderer.addTrauma(0.8);

    const result = this.saveManager.recordRun(this.score, this.distance, this.runCoins);

    if (this.gameOverTimeoutId) {
      clearTimeout(this.gameOverTimeoutId);
    }
    this.gameOverTimeoutId = setTimeout(() => {
      this.gameOverTimeoutId = null;
      if (this.state === 'GAME_OVER') {
        this.ui.showGameOver(this.score, this.distance, this.runCoins, result.isNewHighScore);
      }
    }, 1500);
  }

  animate() {
    requestAnimationFrame(this.animate);

    const rawDelta = this.clock.getDelta();
    const frameDelta = Math.min(0.05, rawDelta); // Clamp spikes from tab switching

    if (this.state === 'PLAYING') {
      // Fixed Timestep Simulation (60Hz / 16.666ms)
      this.physicsAccumulator = (this.physicsAccumulator || 0) + frameDelta;
      const FIXED_STEP = 1.0 / 60.0;
      const MAX_SUB_STEPS = 3;
      let steps = 0;

      while (this.physicsAccumulator >= FIXED_STEP && steps < MAX_SUB_STEPS) {
        this.stepSimulation(FIXED_STEP);
        this.physicsAccumulator -= FIXED_STEP;
        steps++;
      }
      if (this.physicsAccumulator > FIXED_STEP * 2.0) {
        this.physicsAccumulator = 0;
      }

      // Update Particles
      const tPartStart = this.profiler.startMeasure();
      this.particles.update(frameDelta);
      this.profiler.recordSubsystem('particles', this.profiler.endMeasure(tPartStart));

      // Update Environment Renderer & Camera Follow with Audio & Visual Subsystems
      this.renderer.update(
        frameDelta,
        this.player.position,
        this.player,
        this.guardian,
        this.powerUps.isBoostActive()
      );
    } else if (this.state === 'GAME_OVER') {
      // Animate death collapse and zombie catch lunge smoothly until TRY AGAIN overlay appears
      this.player.update(frameDelta, 0);
      this.guardian.update(frameDelta, this.player.position, 0, null);
      this.particles.update(frameDelta);
      this.renderer.update(
        frameDelta,
        this.player.position,
        this.player,
        this.guardian,
        false
      );
    } else if (this.state === 'MAIN_MENU') {
      const time = performance.now() * 0.0004;
      this.renderer.camera.position.x = Math.sin(time) * 4.0;
      this.renderer.camera.position.y = 5.0 + Math.cos(time * 0.7) * 1.0;
      this.renderer.camera.position.z = 10.0;
      this.renderer.camera.lookAt(0, 1.8, -5);

      this.particles.update(frameDelta);
    }

    // Render Scene with Bloom & Post-Processing
    const tRenderStart = this.profiler.startMeasure();
    this.renderer.render();
    this.profiler.recordSubsystem('render', this.profiler.endMeasure(tRenderStart));

    // Update Real-Time Performance Profiler
    if (this.profiler) {
      this.profiler.update({
        pooledSegments: this.track ? this.track.getPooledSegmentCount() : 0,
        pooledObstacles: this.obstacles ? this.obstacles.getPooledCount() : 0,
        instancedCoins: this.collectibles ? this.collectibles.getInstancedCoinCount() : 0
      });
    }
  }

  stepSimulation(delta) {
    // 1. Update Power-ups
    const tGameplayStart = this.profiler.startMeasure();
    this.powerUps.update(delta);
    this.player.setShieldActive(this.powerUps.hasShield());
    const isBoosting = this.powerUps.isBoostActive();
    const speedMult = isBoosting ? 2.2 : 1.0;

    // Invulnerability timer decay
    if (this.invulnerableTimer > 0) {
      this.invulnerableTimer -= delta;
    }

    // 2. Increase speed gradually
    this.player.currentSpeed = Math.min(this.player.maxSpeed, this.player.baseSpeed + (this.distance / 120.0));
    this.soundManager.setSpeed(this.player.currentSpeed * speedMult);

    // 3. Update Player
    this.player.update(delta, speedMult);
    this.distance = Math.abs(this.player.position.z);
    this.score += delta * 12.0 * speedMult * (this.powerUps.isMultiplierActive() ? 2 : 1);

    if (isBoosting) {
      this.particles.emitSpeedLines(this.player.position);
    } else if (Math.random() < 0.4) {
      this.particles.emitAmbientDrift(this.player.position, this.track.currentBiome.id);
    }

    // 4. Update Zombie Chase Pack
    if (isBoosting) {
      this.guardian.applyBoostEscape(delta);
    }
    this.guardian.update(delta, this.player.position, this.player.currentSpeed * speedMult, (footPos) => {
      this.soundManager.playGuardianStomp();
      const fx = footPos ? footPos.x : this.guardian.position.x;
      const fy = footPos ? footPos.y : this.guardian.position.y;
      const fz = footPos ? footPos.z : this.guardian.position.z;
      this.particles.emitGuardianStomp(fx, fy, fz);
      if (this.guardian.currentZOffset < 3.2) {
        this.renderer.addTrauma(0.14);
      }
    });
    this.profiler.recordSubsystem('gameplay', this.profiler.endMeasure(tGameplayStart));

    // 5. Update World & Track
    const tEnvStart = this.profiler.startMeasure();
    this.track.update(delta, this.player.position, (newBiome) => {
      this.renderer.setBiome(newBiome.id);
      this.ui.showBiomeToast(newBiome);
    });

    this.obstacles.update(delta, this.player.position);

    this.collectibles.update(
      delta,
      this.player,
      this.powerUps.isMagnetActive(),
      () => this.onCoinCollected(),
      (g) => this.onGemCollected(g),
      (p) => this.onPowerUpCollected(p)
    );
    this.profiler.recordSubsystem('environment', this.profiler.endMeasure(tEnvStart));

    // 6. Physics & Collision Check
    const tPhysStart = this.profiler.startMeasure();
    if (!isBoosting && this.invulnerableTimer <= 0) {
      const hitObstacle = this.obstacles.checkCollision(this.player);
      if (hitObstacle) {
        if (this.powerUps.hasShield()) {
          this.powerUps.consumeShield();
          this.player.setShieldActive(false);
          this.soundManager.playShieldBreak();
          this.particles.emitShieldPulse(this.player.position.x, this.player.position.y + 1, this.player.position.z);
          this.invulnerableTimer = 1.4;
          this.renderer.addTrauma(0.35);
          this.guardian.pushBack(1.1);
        } else if (this.powerUps.hasResurrection()) {
          this.powerUps.consumeResurrection();
          this.soundManager.playPowerUp();
          this.particles.emitShieldPulse(this.player.position.x, this.player.position.y + 1, this.player.position.z);
          this.invulnerableTimer = 2.0;
          this.renderer.addTrauma(0.4);
          this.guardian.pushBack(2.0);
        } else {
          const isHeavyBlock = hitObstacle.actionRequired === 'dodge';
          const isSideGraze = Math.abs(hitObstacle.position.x - this.player.position.x) > 0.85;
          const severity = isHeavyBlock ? (isSideGraze ? 0.55 : 0.85) : 0.50;

          const caught = this.guardian.onObstacleMistake(severity);
          if (caught) {
            this.triggerGameOver();
          } else {
            // Stumble forward while zombies close the distance behind the runner
            this.player.stumble();
            this.soundManager.playCrash();
            this.particles.emitDustPuff(this.player.position.x, this.player.position.y + 0.4, this.player.position.z, 10);
            this.invulnerableTimer = 1.05;
            this.renderer.addTrauma(0.45);
          }
        }
      }
    }
    this.profiler.recordSubsystem('physics', this.profiler.endMeasure(tPhysStart));

    // 7. Update HUD & Stalker Proximity Tension Audio
    const threatRatio = this.guardian.getThreatRatio();
    if (threatRatio >= 0.65) {
      this.hadCloseCall = true;
    } else if (this.hadCloseCall && threatRatio <= 0.25) {
      this.hadCloseCall = false;
      this.saveManager.updateMissionProgress('m5', 1);
    }
    this.soundManager.setStalkerTension(threatRatio);
    this.ui.updateHUD(
      this.score,
      this.distance,
      this.runCoins,
      threatRatio,
      this.powerUps.getActiveList()
    );
  }
}
