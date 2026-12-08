export class UIManager {
  constructor(saveManager, callbacks = {}) {
    this.saveManager = saveManager;
    this.callbacks = callbacks;
    this.root = document.getElementById('ui-root');

    this.currentScreen = 'main_menu';
    this.buildDOM();
    this.bindEvents();
    this.updateStatsDisplay();
  }

  buildDOM() {
    this.root.innerHTML = `
      <!-- MINIMAL INITIAL SCREEN (Single Element: START Button) -->
      <div id="screen-main-menu" class="minimal-start-overlay">
        <button id="btn-start-game" class="btn-minimal-start" aria-label="Start Game">
          START
        </button>
      </div>

      <!-- GAMEPLAY HUD (Clean Minimalist AAA Horror Interface) -->
      <div id="hud-overlay" style="display: none;">
        <div class="hud-top-bar">
          <div class="hud-top-left">
            <div class="hud-metrics">
              <div id="hud-score" class="hud-score">0</div>
              <div id="hud-distance" class="hud-distance">0 m</div>
            </div>
            <!-- Minimal Stalker Proximity Gauge -->
            <div id="hud-threat-meter" class="threat-meter">
              <span class="threat-icon">👁</span>
              <div class="threat-bar-container">
                <div id="threat-bar-fill" class="threat-bar-fill"></div>
              </div>
            </div>
          </div>

          <div class="hud-top-right">
            <div class="hud-coins">
              <span class="coin-icon">⚱</span>
              <span id="hud-coins-val">0</span>
            </div>
            <button id="hud-pause-btn" class="hud-pause-btn" aria-label="Pause">II</button>
          </div>
        </div>

        <!-- Active Survival Tools Tray -->
        <div id="powerup-tray" class="powerup-tray"></div>

        <!-- Elegant Location Subtitle (Bottom Screen Fade) -->
        <div id="biome-toast" class="biome-toast">
          <span id="biome-toast-text" class="biome-toast-text"></span>
        </div>
      </div>

      <!-- PAUSE MENU -->
      <div id="screen-pause" class="menu-overlay interactive-panel" style="display: none;">
        <div class="menu-panel pause-panel">
          <h2 class="menu-heading">PAUSED</h2>
          <div class="menu-nav-col">
            <button id="btn-resume" class="btn-horror">RESUME</button>
            <button id="btn-restart-pause" class="btn-stone">RESTART</button>
            <button id="btn-quit-main" class="btn-stone">MAIN MENU</button>
          </div>
        </div>
      </div>

      <!-- GAME OVER SCREEN (Minimal: Single Element TRY AGAIN Button) -->
      <div id="screen-game-over" class="minimal-game-over-overlay" style="display: none;">
        <button id="btn-retry" class="btn-minimal-retry" aria-label="Try Again">
          TRY AGAIN
        </button>
      </div>

      <!-- SURVIVORS MODAL -->
      <div id="modal-characters" class="menu-overlay interactive-panel" style="display: none;">
        <div class="menu-panel">
          <div class="modal-header">
            <h2 class="menu-heading">SURVIVORS</h2>
            <button id="btn-close-characters" class="btn-close">✕</button>
          </div>

          <div id="character-list" class="character-grid"></div>
        </div>
      </div>

      <!-- SANCTUARY MODAL -->
      <div id="modal-vault" class="menu-overlay interactive-panel" style="display: none;">
        <div class="menu-panel">
          <div class="modal-header">
            <h2 class="menu-heading">SANCTUARY</h2>
            <button id="btn-close-vault" class="btn-close">✕</button>
          </div>

          <div class="upgrades-list" id="vault-upgrades-list"></div>
        </div>
      </div>

      <!-- SURVIVAL LOG MODAL -->
      <div id="modal-missions" class="menu-overlay interactive-panel" style="display: none;">
        <div class="menu-panel">
          <div class="modal-header">
            <h2 class="menu-heading">SURVIVAL LOG</h2>
            <button id="btn-close-missions" class="btn-close">✕</button>
          </div>

          <div style="margin-top: 18px;" id="missions-container"></div>
        </div>
      </div>

      <!-- SETTINGS MODAL -->
      <div id="modal-settings" class="menu-overlay interactive-panel" style="display: none;">
        <div class="menu-panel" style="max-width: 480px;">
          <div class="modal-header">
            <h2 class="menu-heading">SETTINGS</h2>
            <button id="btn-close-settings" class="btn-close">✕</button>
          </div>

          <div style="display: flex; flex-direction: column; gap: 18px;">
            <div>
              <label class="setting-label">Graphics Quality</label>
              <div style="display: flex; gap: 8px;">
                <button id="btn-preset-low" class="btn-stone" style="flex: 1; padding: 8px 4px; font-size: 0.8rem;">LOW</button>
                <button id="btn-preset-med" class="btn-stone" style="flex: 1; padding: 8px 4px; font-size: 0.8rem;">MEDIUM</button>
                <button id="btn-preset-high" class="btn-stone" style="flex: 1; padding: 8px 4px; font-size: 0.8rem;">HIGH</button>
              </div>
              <div id="preset-desc" style="font-size: 0.75rem; color: #64748b; margin-top: 6px;">High: Full PBR, soft shadows, post-processing bloom.</div>
            </div>

            <div>
              <label style="display: flex; justify-content: space-between; align-items: center; font-size: 0.85rem; font-weight: 600; color: #cbd5e1;">
                <span>Performance Overlay (F3 / ~)</span>
                <input type="checkbox" id="check-stat-fps" style="width: 16px; height: 16px; cursor: pointer;">
              </label>
              <div style="font-size: 0.72rem; color: #64748b;">Displays live frame metrics and hardware utilization.</div>
            </div>

            <div>
              <label class="setting-label">Master Volume</label>
              <input type="range" id="slider-master-vol" min="0" max="1" step="0.05" value="0.8" style="width: 100%;">
            </div>
            <div>
              <label class="setting-label">Music Volume</label>
              <input type="range" id="slider-music-vol" min="0" max="1" step="0.05" value="0.65" style="width: 100%;">
            </div>
            <div>
              <label class="setting-label">SFX Volume</label>
              <input type="range" id="slider-sfx-vol" min="0" max="1" step="0.05" value="0.9" style="width: 100%;">
            </div>
          </div>
        </div>
      </div>
    `;
  }

  bindEvents() {
    const bindClick = (id, handler) => {
      const el = document.getElementById(id);
      if (el) el.onclick = handler;
    };

    // Minimal Initial Screen Start Button
    bindClick('btn-start-game', () => {
      if (this.callbacks.onStartGame) this.callbacks.onStartGame();
    });

    // Modals
    bindClick('btn-open-characters', () => this.showModal('characters'));
    bindClick('btn-close-characters', () => this.closeModals());

    bindClick('btn-open-vault', () => this.showModal('vault'));
    bindClick('btn-close-vault', () => this.closeModals());

    bindClick('btn-open-missions', () => this.showModal('missions'));
    bindClick('btn-close-missions', () => this.closeModals());

    bindClick('btn-open-settings', () => this.showModal('settings'));
    bindClick('btn-close-settings', () => this.closeModals());

    // Pause Menu
    bindClick('hud-pause-btn', () => {
      if (this.callbacks.onPause) this.callbacks.onPause();
    });
    bindClick('btn-resume', () => {
      if (this.callbacks.onResume) this.callbacks.onResume();
    });
    bindClick('btn-restart-pause', () => {
      if (this.callbacks.onRestart) this.callbacks.onRestart();
    });
    bindClick('btn-quit-main', () => {
      if (this.callbacks.onQuitToMain) this.callbacks.onQuitToMain();
    });

    // Game Over Menu
    bindClick('btn-retry', () => {
      if (this.callbacks.onStartGame) this.callbacks.onStartGame();
    });
    bindClick('btn-go-vault', () => {
      this.showModal('vault');
    });
    bindClick('btn-go-menu', () => {
      if (this.callbacks.onQuitToMain) this.callbacks.onQuitToMain();
    });

    // Volume Sliders
    const master = document.getElementById('slider-master-vol');
    const music = document.getElementById('slider-music-vol');
    const sfx = document.getElementById('slider-sfx-vol');

    if (master && music && sfx) {
      const updateVol = () => {
        if (this.callbacks.onVolumeChange) {
          this.callbacks.onVolumeChange(parseFloat(master.value), parseFloat(music.value), parseFloat(sfx.value));
        }
      };
      master.oninput = updateVol;
      music.oninput = updateVol;
      sfx.oninput = updateVol;
    }

    // Graphics Preset Buttons
    const btnLow = document.getElementById('btn-preset-low');
    const btnMed = document.getElementById('btn-preset-med');
    const btnHigh = document.getElementById('btn-preset-high');
    const presetDesc = document.getElementById('preset-desc');

    if (btnLow && btnMed && btnHigh && presetDesc) {
      const setPresetActive = (p) => {
        [btnLow, btnMed, btnHigh].forEach(b => {
          b.classList.remove('btn-gold');
          b.classList.add('btn-stone');
        });

        if (p === 'low') {
          btnLow.classList.add('btn-gold');
          presetDesc.textContent = 'Low: Minimal shadows, no bloom, clamped 1.0 resolution (Fastest 60 FPS fallback).';
        } else if (p === 'medium') {
          btnMed.classList.add('btn-gold');
          presetDesc.textContent = 'Medium: Balanced 1024 shadows, light bloom, 1.25x resolution.';
        } else {
          btnHigh.classList.add('btn-gold');
          presetDesc.textContent = 'High: Full PBR, 2048 PCF soft shadows, post-process bloom, maximum fidelity.';
        }

        if (this.callbacks.onGraphicsPresetChange) {
          this.callbacks.onGraphicsPresetChange(p);
        }
      };

      btnLow.onclick = () => setPresetActive('low');
      btnMed.onclick = () => setPresetActive('medium');
      btnHigh.onclick = () => setPresetActive('high');
      btnHigh.classList.add('btn-gold'); // default high
    }

    // Profiler Checkbox
    const checkFps = document.getElementById('check-stat-fps');
    if (checkFps) {
      checkFps.onchange = () => {
        if (this.callbacks.onToggleProfiler) {
          this.callbacks.onToggleProfiler(checkFps.checked);
        }
      };
    }
  }

  showScreen(screen) {
    this.currentScreen = screen;
    const mainMenu = document.getElementById('screen-main-menu');
    if (mainMenu) mainMenu.style.display = screen === 'main_menu' ? 'flex' : 'none';

    const hud = document.getElementById('hud-overlay');
    if (hud) hud.style.display = screen === 'playing' ? 'flex' : 'none';

    const pause = document.getElementById('screen-pause');
    if (pause) pause.style.display = screen === 'paused' ? 'flex' : 'none';

    const gameOver = document.getElementById('screen-game-over');
    if (gameOver) gameOver.style.display = screen === 'game_over' ? 'flex' : 'none';

    const topBar = document.getElementById('top-stats-bar');
    if (topBar) topBar.style.display = 'none';

    this.closeModals();
    this.updateStatsDisplay();
  }

  showModal(modalName) {
    this.closeModals();
    const el = document.getElementById(`modal-${modalName}`);
    if (el) el.style.display = 'flex';

    if (modalName === 'characters') this.renderCharacters();
    if (modalName === 'vault') this.renderVault();
    if (modalName === 'missions') this.renderMissions();
  }

  closeModals() {
    ['characters', 'vault', 'missions', 'settings'].forEach(name => {
      const el = document.getElementById(`modal-${name}`);
      if (el) el.style.display = 'none';
    });
    this.updateStatsDisplay();
  }

  updateStatsDisplay() {
    const data = this.saveManager.data;
    const coinsEl = document.getElementById('menu-total-coins');
    const scoreEl = document.getElementById('menu-high-score');
    if (coinsEl) coinsEl.textContent = data.totalCoins.toLocaleString();
    if (scoreEl) scoreEl.textContent = data.highScore.toLocaleString();
  }

  updateHUD(score, distance, coins, threatRatio, activePowerUps) {
    document.getElementById('hud-score').textContent = Math.floor(score).toLocaleString();
    document.getElementById('hud-distance').textContent = `${Math.floor(distance)} m`;
    document.getElementById('hud-coins-val').textContent = coins;

    // Threat meter (Guardian proximity)
    const fill = document.getElementById('threat-bar-fill');
    const meter = document.getElementById('hud-threat-meter');
    const pct = Math.min(100, Math.max(10, Math.floor(threatRatio * 100)));
    fill.style.width = `${pct}%`;

    if (threatRatio > 0.65) {
      meter.classList.add('threat-warning-pulse');
    } else {
      meter.classList.remove('threat-warning-pulse');
    }

    // Power-up Badges
    const tray = document.getElementById('powerup-tray');
    if (tray) {
      tray.innerHTML = '';
      activePowerUps.forEach(p => {
        const badge = document.createElement('div');
        badge.className = 'powerup-badge';
        const timeLeft = p.timer > 0 ? `${Math.ceil(p.timer)}s` : (p.charges > 0 ? `x${p.charges}` : 'ACTIVE');
        badge.innerHTML = `<span>${p.name}</span> <span style="color: #94a3b8; margin-left: auto; font-family: monospace;">${timeLeft}</span>`;
        tray.appendChild(badge);
      });
    }
  }

  showBiomeToast(biome) {
    // Large biome titles completely removed for clean minimal horror game HUD
    return;
  }

  showGameOver(score, distance, coins, isNewHighScore) {
    const scoreEl = document.getElementById('go-score');
    if (scoreEl) scoreEl.textContent = Math.floor(score).toLocaleString();
    const distEl = document.getElementById('go-distance');
    if (distEl) distEl.textContent = `${Math.floor(distance)}m`;
    const coinsEl = document.getElementById('go-coins');
    if (coinsEl) coinsEl.textContent = coins.toLocaleString();
    const bannerEl = document.getElementById('go-high-score-banner');
    if (bannerEl) bannerEl.style.display = isNewHighScore ? 'block' : 'none';
    this.showScreen('game_over');
  }

  renderCharacters() {
    const list = document.getElementById('character-list');
    if (!list) return;
    list.innerHTML = '';

    const roster = [
      { id: 'drake', name: 'Nathan Vance', perk: 'Field Medic (Standard)', cost: 0 },
      { id: 'elena', name: 'Elena Rostova', perk: '+15% Spectral Token Harvest', cost: 1500 },
      { id: 'kaelen', name: 'Kaelen Vance', perk: '+25% Ward Barrier Duration', cost: 3500 },
      { id: 'victor', name: 'Dr. Victor Cross', perk: '+30% Relic Pull Radius', cost: 6000 }
    ];

    const data = this.saveManager.data;

    roster.forEach(char => {
      const isUnlocked = data.unlockedCharacters.includes(char.id);
      const isSelected = data.selectedCharacter === char.id;

      const card = document.createElement('div');
      card.className = `character-card ${isSelected ? 'selected' : ''}`;

      let btnText = 'SELECT';
      let btnClass = 'btn-stone';
      if (isSelected) {
        btnText = 'EQUIPPED';
        btnClass = 'btn-gold';
      } else if (!isUnlocked) {
        btnText = `UNLOCK · ${char.cost} TOKENS`;
        btnClass = 'btn-stone';
      }

      card.innerHTML = `
        <div class="character-name">${char.name}</div>
        <div class="character-perk">${char.perk}</div>
        <button class="${btnClass}" style="width: 100%; padding: 8px 12px; font-size: 0.85rem;">${btnText}</button>
      `;

      card.querySelector('button').onclick = () => {
        if (isUnlocked) {
          this.saveManager.selectCharacter(char.id);
          if (this.callbacks.onCharacterChange) this.callbacks.onCharacterChange(char.id);
          this.renderCharacters();
        } else {
          if (this.saveManager.unlockCharacter(char.id, char.cost)) {
            if (this.callbacks.onCharacterChange) this.callbacks.onCharacterChange(char.id);
            this.renderCharacters();
            this.updateStatsDisplay();
          } else {
            alert('Insufficient tokens to unlock this survivor.');
          }
        }
      };

      list.appendChild(card);
    });
  }

  renderVault() {
    const list = document.getElementById('vault-upgrades-list');
    if (!list) return;
    list.innerHTML = '';

    const items = [
      { id: 'magnet', name: 'Relic Attractor', desc: 'Extends spectral token pull duration by +2s per tier', baseCost: 400 },
      { id: 'shield', name: 'Ward Barrier', desc: 'Increases protective barrier absorption time', baseCost: 600 },
      { id: 'boost', name: 'Adrenaline Surge', desc: 'Increases sprint speed and invulnerability window', baseCost: 500 },
      { id: 'multiplier', name: 'Spectral Surge', desc: 'Extends double-token multiplier duration', baseCost: 800 },
      { id: 'super_jump', name: 'Vaulting Leap', desc: 'Allows soaring above hazardous street wreckage', baseCost: 450 }
    ];

    const data = this.saveManager.data;

    items.forEach(item => {
      const curLvl = data.upgrades[item.id] || 1;
      const cost = item.baseCost * curLvl;
      const isMax = curLvl >= 5;

      const row = document.createElement('div');
      row.className = 'upgrade-row';

      let pips = '';
      for (let p = 1; p <= 5; p++) {
        pips += `<div class="level-pip ${p <= curLvl ? 'active' : ''}"></div>`;
      }

      row.innerHTML = `
        <div class="upgrade-info">
          <div>
            <div style="font-weight: 700; font-size: 1rem; color: #e2e8f0;">${item.name}</div>
            <div style="font-size: 0.8rem; color: #94a3b8; margin-top: 2px;">${item.desc}</div>
            <div class="upgrade-levels">${pips}</div>
          </div>
        </div>
        <div>
          ${isMax ? '<span style="color: #64748b; font-weight: 700; font-size: 0.85rem;">MAX TIER</span>' : 
            `<button class="btn-stone" style="padding: 7px 14px; font-size: 0.85rem;">UPGRADE · ${cost} TOKENS</button>`}
        </div>
      `;

      if (!isMax) {
        row.querySelector('button').onclick = () => {
          if (this.saveManager.upgradePowerUp(item.id, cost)) {
            this.renderVault();
            this.updateStatsDisplay();
          } else {
            alert('Insufficient tokens.');
          }
        };
      }

      list.appendChild(row);
    });
  }

  renderMissions() {
    const container = document.getElementById('missions-container');
    if (!container) return;
    container.innerHTML = '';

    const missions = this.saveManager.data.missions;

    missions.forEach(m => {
      const pct = Math.min(100, Math.floor((m.current / m.target) * 100));
      const div = document.createElement('div');
      div.className = 'mission-item';

      let btn = `<span style="font-size: 0.8rem; color: #64748b; font-family: monospace;">${m.current} / ${m.target}</span>`;
      if (m.completed && !m.claimed) {
        btn = `<button class="btn-gold" style="padding: 5px 12px; font-size: 0.8rem;">CLAIM · ${m.reward} TOKENS</button>`;
      } else if (m.claimed) {
        btn = `<span style="color: #94a3b8; font-weight: 700; font-size: 0.8rem;">COMPLETED</span>`;
      }

      div.innerHTML = `
        <div style="flex: 1; margin-right: 16px;">
          <div style="font-weight: 600; font-size: 0.9rem; color: #e2e8f0;">${m.text}</div>
          <div class="progress-track" style="margin-top: 6px;">
            <div class="progress-fill" style="width: ${pct}%;"></div>
          </div>
        </div>
        <div>${btn}</div>
      `;

      if (m.completed && !m.claimed) {
        div.querySelector('button').onclick = () => {
          this.saveManager.claimMissionReward(m.id);
          this.renderMissions();
          this.updateStatsDisplay();
        };
      }

      container.appendChild(div);
    });
  }
}
