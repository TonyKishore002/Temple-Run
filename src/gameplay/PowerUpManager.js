export class PowerUpManager {
  constructor() {
    this.activePowerUps = {
      magnet: { active: false, timer: 0, duration: 10.0, name: 'Coin Magnet', icon: '🧲' },
      shield: { active: false, charges: 0, maxCharges: 1, name: 'Aegis Shield', icon: '🛡️' },
      boost: { active: false, timer: 0, duration: 6.0, name: 'Speed Boost', icon: '⚡' },
      multiplier: { active: false, timer: 0, duration: 12.0, name: '2x Multiplier', icon: '✨' },
      super_jump: { active: false, timer: 0, duration: 10.0, name: 'Super Jump', icon: '🪶' },
      resurrection: { active: false, count: 1, name: 'Ankh of Rebirth', icon: '☥' }
    };
  }

  activate(type, upgrades = {}) {
    const p = this.activePowerUps[type];
    if (!p) return;

    // Apply upgrade duration bonuses if present
    const bonusDuration = (upgrades[type] || 0) * 2.0;

    switch (type) {
      case 'magnet':
      case 'boost':
      case 'multiplier':
      case 'super_jump':
        p.active = true;
        p.timer = p.duration + bonusDuration;
        break;

      case 'shield':
        p.active = true;
        p.charges = 1;
        break;

      case 'resurrection':
        p.count = Math.min(3, (p.count || 0) + 1);
        p.active = true;
        break;
    }
  }

  hasShield() {
    return this.activePowerUps.shield.active && this.activePowerUps.shield.charges > 0;
  }

  consumeShield() {
    if (this.hasShield()) {
      this.activePowerUps.shield.charges--;
      if (this.activePowerUps.shield.charges <= 0) {
        this.activePowerUps.shield.active = false;
      }
      return true;
    }
    return false;
  }

  hasResurrection() {
    return this.activePowerUps.resurrection.count > 0;
  }

  consumeResurrection() {
    if (this.hasResurrection()) {
      this.activePowerUps.resurrection.count--;
      if (this.activePowerUps.resurrection.count <= 0) {
        this.activePowerUps.resurrection.active = false;
      }
      return true;
    }
    return false;
  }

  isMagnetActive() {
    return this.activePowerUps.magnet.active;
  }

  isBoostActive() {
    return this.activePowerUps.boost.active;
  }

  isMultiplierActive() {
    return this.activePowerUps.multiplier.active;
  }

  isSuperJumpActive() {
    return this.activePowerUps.super_jump.active;
  }

  update(delta) {
    for (const key of ['magnet', 'boost', 'multiplier', 'super_jump']) {
      const p = this.activePowerUps[key];
      if (p.active) {
        p.timer -= delta;
        if (p.timer <= 0) {
          p.active = false;
          p.timer = 0;
        }
      }
    }
  }

  getActiveList() {
    const list = [];
    for (const [key, p] of Object.entries(this.activePowerUps)) {
      if (p.active) {
        list.push({
          id: key,
          name: p.name,
          icon: p.icon,
          timer: p.timer || 0,
          duration: p.duration || 1,
          charges: p.charges || p.count || 0
        });
      }
    }
    return list;
  }

  reset() {
    for (const key of Object.keys(this.activePowerUps)) {
      this.activePowerUps[key].active = false;
      this.activePowerUps[key].timer = 0;
      if (key === 'shield') this.activePowerUps[key].charges = 0;
      if (key === 'resurrection') this.activePowerUps[key].count = 0;
    }
  }
}
