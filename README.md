# TEMPLE RUN: CURSE OF THE LOST KINGDOM
### AAA 3D Endless Runner Game & Unreal Engine 5 Project

![Temple Run: Curse of the Lost Kingdom](https://img.shields.io/badge/Status-Fully%20Playable-gold?style=for-the-badge)
![Three.js WebGL](https://img.shields.io/badge/Engine-Three.js%20%2F%20PBR%20WebGL-blue?style=for-the-badge)
![Unreal Engine 5](https://img.shields.io/badge/Unreal%20Engine-5.4%20C%2B%2B%20Architecture-black?style=for-the-badge)

---

## 🎮 PLAY THE GAME NOW

The game is running live at:
### 👉 **[http://localhost:3000/](http://localhost:3000/)**

You can also double-click **`run-game.bat`** in the project folder at any time to launch the server and open the game in your default browser.

---

## 1. GAME CONCEPT & STORY

The player is an ancient treasure hunter who infiltrates a forgotten subterranean temple and steals a mysterious golden idol. The moment the relic is removed from its pedestal, **The Ancient Stone Guardian** awakens with an earth-shattering roar and relentlessly pursues the player through perilous ancient ruins, treacherous rope bridges, dense tropical jungles, collapsing volcanic caverns, and the mythical Lost Golden City.

The objective is to survive as long as possible, collect ancient gold coins and mystical gems, navigate deadly traps, activate ancient power-ups, and stay ahead of the furious guardian beast.

---

## 2. KEY FEATURES & SYSTEMS

### 🌟 Graphics & Rendering Quality
- **High-Resolution Procedural PBR Textures**: Stone slabs with ancient glyphs, burnished gold with Mayan engravings, weathered wooden bridge planks, molten lava crusts with blinding emission, mossy rainforest bark, and faceted amethyst crystals.
- **Atmospheric Lighting & Global Illumination**: Dynamic directional sunlight, cascading shadows, flickering torch braziers, and warm character rim lighting.
- **Volumetric Fog & Biome Color Grading**: Dynamically lerps color, density, and atmosphere across biomes.
- **Niagara-Style GPU Particle Systems**: Golden coin collection burst sparkles, gem arpeggio sparkles, runner dust puffs, speed boost wind streaks, shield hexagonal pulse, and earth-shattering guardian stomp shockwaves.
- **Post-Processing Pipeline**: UnrealBloomPass with ACES Filmic Tone Mapping for luminous fire, glowing runes, and shimmering relics.

### 🏃‍♂️ Player Character & Procedural Skeletal Rig
- Articulated 3D treasure hunter model (adventurer fedora, leather jacket, canvas shirt, utility belt with idol, backpack with bedroll, cargo pants, and boots).
- Dynamic IK-style skeletal gait:
  - **Running**: Natural stride with torso bobbing, arm swinging, and shoulder counter-twists.
  - **Jumping**: High-velocity leap with knee tuck, arm sweep, and apex float.
  - **Sliding**: Athletic low knee slide under high obstacles with sparks and friction dust.
  - **Lane Banking**: Smooth lateral tilting and lean during quick lane shifts.
  - **Stumbling**: Flailing balance recovery when grazing obstacles.
  - **Defeat**: Ragdoll-style collapse upon capture or collision.

### 👹 The Terrifying Ancient Guardian
- Colossal 3.8-meter-tall ancient stone-and-magma golem chasing directly behind the player.
- Dynamic follow distance:
  - *Cruising Distance*: ~10–12 meters behind.
  - *Surge Distance*: When player trips or makes a mistake, the beast surges to ~4 meters, opening its stone jaw, roaring, and reaching out its giant stone fists!
  - *Earthquake Shockwaves*: Every heavy footstep causes real-time camera trauma and ground dust rings.

### 🌴 5 Interconnected Biomes
1. **The Forgotten Temple**: Ancient monolithic stone pillars, hieroglyphic walls, hanging bridges, and flaming wall braziers.
2. **The Overgrown Jungle**: Dense tropical forest canopy, giant gnarled roots, mossy flagstones, and cascading waterfalls.
3. **The Collapsing Mountain**: Perilous wooden plank bridges, narrow pathways over misty chasms, and falling rock debris.
4. **The Underground Kingdom**: Dark cavernous halls, glowing amethyst and sapphire crystals, and bubbling lava vents.
5. **The Lost Golden City**: Gilded palace walls, colossal golden pharaoh monuments, and opulent treasure chambers.

### ⚡ Power-Ups & Relics
1. **Coin Magnet (🧲)**: Draws all coins across all lanes towards the player with magnetic trails.
2. **Aegis Shield (🛡️)**: Translucent pulsating hexagonal force field that absorbs one fatal collision.
3. **Speed Boost (⚡)**: Blazing dash with camera FOV rush, motion blur streaks, and obstacle invincibility.
4. **Midas Multiplier (✨)**: Doubles the value of all collected gold coins.
5. **Super Jump (🪶)**: Extended high-altitude jump that lets you float over multiple hazards.
6. **Ankh of Rebirth (☥)**: Grants one automatic resurrection upon death.

### 🎶 Dynamic Tribal Audio Engine
- Built with the **Web Audio API** (zero external sound files needed, instant offline loading).
- Multi-track tribal percussion music: low taiko drums, djembe syncopation, wooden agogo shakers, and mystical flute pads.
- Dynamic tempo: rhythm accelerates from 130 BPM up to 168 BPM as player speed increases!
- Full SFX: footsteps, jumps, slides, rising pentatonic coin chimes, gem sparkles, guardian roars, and heavy impact crashes.

### 🏆 Progression, Store & Missions
- **Treasure Hunters**: 4 playable characters with distinct outfits and gameplay perks:
  - *Nathan Vance* (Master Archaeologist - Default)
  - *Elena Rostova* (+15% Ancient Gold Bonus)
  - *Kaelen Shadowfang* (+25% Shield Duration)
  - *Dr. Victor Cross* (+30% Magnet Radius)
- **The Temple Vault**: Upgrade power-up durations and potency using collected in-game gold.
- **Expedition Missions**: Daily goals with coin rewards (distance sprints, coin collecting, surviving stumbles).
- **Local Persistence**: Saves high scores, total gold wallet, unlocked characters, and upgrade levels in LocalStorage.

---

## ⌨️ CONTROLS

| Action | Keyboard | Touch / Mouse Drag |
|---|---|---|
| **Move Left** | `A` or `Left Arrow` | Swipe Left |
| **Move Right** | `D` or `Right Arrow` | Swipe Right |
| **Jump** | `W` or `Up Arrow` or `Space` | Swipe Up |
| **Slide** | `S` or `Down Arrow` | Swipe Down |
| **Pause / Resume** | `Escape` or `P` | Tap Pause Button |

---

## 🏗️ UNREAL ENGINE 5 C++ ARCHITECTURE

The folder `UnrealEngine_Source/` contains the complete **Unreal Engine 5.4+ C++ project**:

- **`TempleRunLostKingdom.uproject`**: UE5 project descriptor configured for Lumen, Nanite, Enhanced Input, and Niagara.
- **`Source/TempleRun/RunnerCharacter.h / .cpp`**: 3-lane movement, spring interpolation, jumping, sliding, power-up components, and input actions.
- **`Source/TempleRun/GuardianMonster.h / .cpp`**: Chasing AI, proximity dynamics, roar audio cues, and attack montages.
- **`Source/TempleRun/TrackManager.h / .cpp`**: Modular track piece spawning, pooling, and biome transitions.
- **`Source/TempleRun/ObstacleBase.h / .cpp`**: Obstacle hierarchy with collision resolution for jumps, slides, and dodges.
- **`Source/TempleRun/CoinCollectible.h / .cpp`**: Rotating coin actor with Niagara collection burst and magnet attraction.
- **`Source/TempleRun/RunnerSaveGame.h / .cpp`**: Local save game system for stats, coins, and unlocks.
- **`Source/TempleRun/RunnerGameMode.h / .cpp`**: Game loop, difficulty scaling, and score tracking.
- **`Config/DefaultEngine.ini`**: Configured with Lumen Global Illumination, Virtual Shadow Maps, and TSR.
