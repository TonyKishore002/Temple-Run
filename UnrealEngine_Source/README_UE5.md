# TEMPLE RUN: CURSE OF THE LOST KINGDOM - UNREAL ENGINE 5 PROJECT

This directory contains the production-ready **Unreal Engine 5 (5.4+) C++ Architecture & Configuration** for *Temple Run: Curse of the Lost Kingdom*.

## Project Architecture & Structure

```
UnrealEngine_Source/
├── TempleRunLostKingdom.uproject      # UE5 project file (EnhancedInput, Niagara, Lumen, Nanite enabled)
├── Source/
│   ├── TempleRun.Target.cs            # Game build target rules
│   ├── TempleRunEditor.Target.cs      # Editor build target rules
│   └── TempleRun/
│       ├── TempleRun.Build.cs         # Module dependencies (EnhancedInput, Niagara, UMG, Slate)
│       ├── TempleRun.h / .cpp         # Primary game module
│       ├── RunnerCharacter.h / .cpp   # 3-Lane movement, jump, slide, stumble, power-up systems
│       ├── GuardianMonster.h / .cpp   # AI chasing beast, proximity tracking, roar & attack hooks
│       ├── TrackManager.h / .cpp      # Procedural track piece spawning, pooling, 5 biomes
│       ├── ObstacleBase.h / .cpp      # Obstacle base class, collision triggers, jump/slide filters
│       ├── CoinCollectible.h / .cpp   # Rotating gold coin, magnet physics, Niagara VFX burst
│       ├── RunnerSaveGame.h / .cpp    # USaveGame: high scores, coins, unlocked characters
│       └── RunnerGameMode.h / .cpp    # Game loop, distance tracking, score multiplier, difficulty
└── Config/
    ├── DefaultEngine.ini              # Lumen GI, Lumen Reflections, Nanite, Virtual Shadow Maps, TSR
    ├── DefaultGame.ini                # Project metadata & settings
    └── DefaultInput.ini               # Enhanced Input configuration
```

## How to Open in Unreal Engine 5:
1. Ensure **Unreal Engine 5.3 or 5.4+** and **Visual Studio 2022** (with "Game Development with C++") are installed on your machine.
2. Right-click on `TempleRunLostKingdom.uproject` and select **"Generate Visual Studio project files"**.
3. Open the generated `TempleRunLostKingdom.sln` in Visual Studio and build `Development Editor | Win64`.
4. Double-click `TempleRunLostKingdom.uproject` to launch the Unreal Editor.
