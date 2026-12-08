export class SaveManager {
  constructor() {
    this.storageKey = 'temple_run_lost_kingdom_save_v1';
    this.data = this.load();
  }

  getDefaultData() {
    return {
      highScore: 0,
      bestDistance: 0,
      totalCoins: 0,
      selectedCharacter: 'drake',
      unlockedCharacters: ['drake'],
      upgrades: {
        magnet: 1,
        shield: 1,
        boost: 1,
        multiplier: 1,
        super_jump: 1
      },
      settings: {
        masterVolume: 0.8,
        musicVolume: 0.65,
        sfxVolume: 0.9,
        graphicsQuality: 'high'
      },
      missions: [
        { id: 'm1', text: 'Survive 500 meters into the ruins', target: 500, current: 0, reward: 200, completed: false, claimed: false },
        { id: 'm2', text: 'Gather 150 spectral tokens', target: 150, current: 0, reward: 250, completed: false, claimed: false },
        { id: 'm3', text: 'Escape through The Sunken Alley (450m)', target: 450, current: 0, reward: 300, completed: false, claimed: false },
        { id: 'm4', text: 'Use 2 survival wards in one run', target: 2, current: 0, reward: 350, completed: false, claimed: false },
        { id: 'm5', text: 'Evade a lethal stalker attack', target: 1, current: 0, reward: 400, completed: false, claimed: false }
      ]
    };
  }

  load() {
    try {
      const raw = localStorage.getItem(this.storageKey);
      if (!raw) return this.getDefaultData();
      const parsed = JSON.parse(raw);
      return Object.assign(this.getDefaultData(), parsed);
    } catch (e) {
      console.warn('Failed to load save data from localStorage, using defaults.', e);
      return this.getDefaultData();
    }
  }

  save() {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.data));
    } catch (e) {
      console.error('Failed to save to localStorage.', e);
    }
  }

  recordRun(score, distance, coinsCollected) {
    let isNewHighScore = false;
    if (score > this.data.highScore) {
      this.data.highScore = score;
      isNewHighScore = true;
    }
    if (distance > this.data.bestDistance) {
      this.data.bestDistance = Math.floor(distance);
    }
    this.data.totalCoins += coinsCollected;

    // Update Missions progress
    this.updateMissionProgress('m1', Math.floor(distance));
    this.updateMissionProgress('m2', coinsCollected);
    this.updateMissionProgress('m3', Math.floor(distance));

    this.save();
    return { isNewHighScore, totalCoins: this.data.totalCoins };
  }

  updateMissionProgress(missionId, amount) {
    const mission = this.data.missions.find(m => m.id === missionId);
    if (mission && !mission.completed) {
      mission.current = Math.max(mission.current, amount);
      if (mission.current >= mission.target) {
        mission.completed = true;
      }
    }
  }

  claimMissionReward(missionId) {
    const mission = this.data.missions.find(m => m.id === missionId);
    if (mission && mission.completed && !mission.claimed) {
      mission.claimed = true;
      this.data.totalCoins += mission.reward;
      this.save();
      return mission.reward;
    }
    return 0;
  }

  unlockCharacter(charId, cost) {
    if (this.data.totalCoins >= cost && !this.data.unlockedCharacters.includes(charId)) {
      this.data.totalCoins -= cost;
      this.data.unlockedCharacters.push(charId);
      this.data.selectedCharacter = charId;
      this.save();
      return true;
    }
    return false;
  }

  selectCharacter(charId) {
    if (this.data.unlockedCharacters.includes(charId)) {
      this.data.selectedCharacter = charId;
      this.save();
      return true;
    }
    return false;
  }

  upgradePowerUp(type, cost) {
    if (this.data.totalCoins >= cost) {
      const curLvl = this.data.upgrades[type] || 1;
      if (curLvl < 5) {
        this.data.totalCoins -= cost;
        this.data.upgrades[type] = curLvl + 1;
        this.save();
        return true;
      }
    }
    return false;
  }
}
