import { writeFileSync, mkdirSync } from 'fs';
import { join } from 'path';

const ARTIFACT_DIR = 'C:/Users/Tony K/.gemini/antigravity/brain/40f49e36-51ea-44a8-9af5-90ff0d7cd475/screenshots';
try {
  mkdirSync(ARTIFACT_DIR, { recursive: true });
} catch (e) {}

async function runVisualVerification() {
  console.log('Connecting to Chrome target on port 9222...');
  const listRes = await fetch('http://localhost:9222/json');
  const targets = await listRes.json();
  const pageTarget = targets.find(t => t.type === 'page' && (t.url.includes('localhost:4173') || t.url.includes('localhost:3000')));

  if (!pageTarget) {
    console.error('Target page not found:', targets);
    process.exit(1);
  }

  const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
  let id = 1;
  const runtimeErrors = [];

  const send = (method, params = {}) => {
    const msgId = id++;
    ws.send(JSON.stringify({ id: msgId, method, params }));
    return new Promise((resolve) => {
      const handler = (event) => {
        const data = JSON.parse(event.data);
        if (data.id === msgId) {
          ws.removeEventListener('message', handler);
          resolve(data.result);
        }
      };
      ws.addEventListener('message', handler);
    });
  };

  const evalVal = async (expression) => {
    const res = await send('Runtime.evaluate', { expression, returnByValue: true });
    if (res && res.exceptionDetails) {
      runtimeErrors.push(JSON.stringify(res.exceptionDetails));
    }
    return res && res.result ? res.result.value : (res ? res.value : undefined);
  };

  const captureScreenshot = async (name) => {
    const res = await send('Page.captureScreenshot', { format: 'png' });
    if (res && res.data) {
      const filePath = join(ARTIFACT_DIR, `${name}.png`);
      writeFileSync(filePath, Buffer.from(res.data, 'base64'));
      console.log(`[SCREENSHOT SAVED]: ${filePath}`);
      return filePath;
    }
    console.error(`Failed to capture screenshot: ${name}`);
    return null;
  };

  const assertCheck = (cond, label, details = {}) => {
    if (!cond) {
      console.error(`[FAIL] ${label}`, JSON.stringify(details));
      runtimeErrors.push(`Assertion failed: ${label} ${JSON.stringify(details)}`);
    } else {
      console.log(`[PASS] ${label}`, Object.keys(details).length ? JSON.stringify(details) : '');
    }
  };

  ws.onopen = async () => {
    console.log('WebSocket connected. Initializing Runtime & Page domains...');
    await send('Runtime.enable');
    await send('Page.enable');

    ws.addEventListener('message', (event) => {
      const data = JSON.parse(event.data);
      if (data.method === 'Runtime.exceptionThrown') {
        const msg = JSON.stringify(data.params.exceptionDetails);
        console.error('[BROWSER EXCEPTION]:', msg);
        runtimeErrors.push(msg);
      }
      if (data.method === 'Runtime.consoleAPICalled') {
        const txt = data.params.args.map(a => a.value || a.description).join(' ');
        if (data.params.type === 'error') {
          console.error('[BROWSER CONSOLE ERROR]:', txt);
          runtimeErrors.push(txt);
        } else {
          console.log('[BROWSER CONSOLE]:', data.params.type, txt);
        }
      }
    });

    // Wait for game readiness
    for (let i = 0; i < 40; i++) {
      const ready = await evalVal('Boolean(window.__GAME__ && window.__GAME__.renderer)');
      if (ready) {
        console.log('Game instance detected and ready.');
        break;
      }
      await new Promise(r => setTimeout(r, 250));
    }

    // Warmup shaders / PMREM / textures
    await new Promise(r => setTimeout(r, 2500));

    // TEST 0: START-only Menu Check
    const menuCheck = await evalVal(`(() => {
      const menu = document.getElementById('screen-main-menu');
      const btn = document.getElementById('btn-start-game');
      return {
        menuDisplay: menu ? getComputedStyle(menu).display : null,
        menuChildren: menu ? menu.children.length : 0,
        btnText: btn ? btn.textContent.trim() : null
      };
    })()`);
    assertCheck(
      menuCheck && menuCheck.menuDisplay === 'flex' && menuCheck.menuChildren === 1 && menuCheck.btnText === 'START',
      'START-only initial screen preserved',
      menuCheck
    );
    await captureScreenshot('01_main_menu');

    // Start game via START button
    await evalVal(`(() => {
      document.getElementById('btn-start-game').click();
      window.__GAME__.invulnerableTimer = 999; // keep clear during movement/box inspection first
    })()`);
    await new Promise(r => setTimeout(r, 2200));

    // TEST 1: Zombies pursue behind runner during normal running
    const packBaseline = await evalVal(`(() => {
      const g = window.__GAME__;
      return {
        state: g.state,
        playerZ: +g.player.position.z.toFixed(2),
        playerX: +g.player.position.x.toFixed(2),
        zOffset: +g.guardian.currentZOffset.toFixed(2),
        threat: +g.guardian.getThreatRatio().toFixed(2),
        pursuers: g.guardian.pursuers.map(p => ({
          id: p.cfg.id,
          x: +p.posX.toFixed(2),
          z: +p.posZ.toFixed(2),
          behindRunner: p.posZ > g.player.position.z
        }))
      };
    })()`);
    assertCheck(
      packBaseline && packBaseline.state === 'PLAYING' && packBaseline.pursuers.length === 3 &&
      packBaseline.pursuers.every(p => p.behindRunner && Math.abs(p.x) <= 4.05),
      'Zombie pack actively pursuing behind runner inside road bounds',
      packBaseline
    );
    await captureScreenshot('02_zombie_pack_chase');

    // Move to LEFT lane and check zombie smooth lane following
    await evalVal(`window.__GAME__.handleMoveLeft();`);
    await new Promise(r => setTimeout(r, 750));
    const packLeft = await evalVal(`(() => {
      const g = window.__GAME__;
      return {
        playerX: +g.player.position.x.toFixed(2),
        alphaX: +g.guardian.pursuers[0].posX.toFixed(2),
        alphaYaw: +g.guardian.pursuers[0].yaw.toFixed(3),
        allOnRoad: g.guardian.pursuers.every(p => Math.abs(p.posX) <= 4.05 && p.posZ > g.player.position.z)
      };
    })()`);
    assertCheck(
      packLeft && packLeft.playerX < -2.8 && packLeft.alphaX < -0.5 && packLeft.allOnRoad,
      'Zombies steer smoothly into left lane following runner',
      packLeft
    );
    await captureScreenshot('03_zombie_lane_follow_left');

    // Move to RIGHT lane (+3.2) and check road clamping + turning
    await evalVal(`window.__GAME__.handleMoveRight(); window.__GAME__.handleMoveRight();`);
    await new Promise(r => setTimeout(r, 850));
    const packRight = await evalVal(`(() => {
      const g = window.__GAME__;
      return {
        playerX: +g.player.position.x.toFixed(2),
        alphaX: +g.guardian.pursuers[0].posX.toFixed(2),
        flankRX: +g.guardian.pursuers[2].posX.toFixed(2),
        allOnRoad: g.guardian.pursuers.every(p => Math.abs(p.posX) <= 4.05 && p.posZ > g.player.position.z)
      };
    })()`);
    assertCheck(
      packRight && packRight.playerX > 2.8 && packRight.alphaX > 0.5 && packRight.allOnRoad,
      'Zombies track right lane while respecting road boundaries',
      packRight
    );
    await captureScreenshot('04_zombie_lane_follow_right');

    // Return to center lane for Power Box visual & collection test
    await evalVal(`(() => {
      const g = window.__GAME__;
      g.handleMoveLeft();
      g.obstacles.clear();
      // Spawn visible glowing Power Boxes ahead in lanes so we can inspect glow clearly and collect center one
      const pz = g.player.position.z;
      g.collectibles.spawnPowerUpPickup('shield', 0, 1.18, pz - 16);
      g.collectibles.spawnPowerUpPickup('boost', -1, 1.18, pz - 20);
      g.collectibles.spawnPowerUpPickup('super_jump', 1, 1.18, pz - 22);
    })()`);
    await new Promise(r => setTimeout(r, 380));

    // TEST 4: Power Boxes Glow Structure & Active Scene Check
    const boxCheck = await evalVal(`(() => {
      const g = window.__GAME__;
      return g.collectibles.activePowerUpPickups.map(p => ({
        type: p.powerUpType,
        children: p.children.length,
        hasCoreEmissive: p.children[0] && p.children[0].material.emissiveIntensity > 1.5,
        y: +p.position.y.toFixed(3),
        rotY: +p.rotation.y.toFixed(2)
      }));
    })()`);
    assertCheck(
      boxCheck && boxCheck.length >= 3 && boxCheck.every(b => b.children === 4 && b.hasCoreEmissive),
      'Power Boxes render with emissive core, crate frame, outer shell, and glow halo',
      boxCheck
    );
    await captureScreenshot('05_glowing_power_boxes');

    // Wait for player to run into the Shield Power Box at z - 16
    await new Promise(r => setTimeout(r, 650));
    const powerCollected = await evalVal(`(() => {
      const g = window.__GAME__;
      return {
        hasShield: g.powerUps.hasShield(),
        shieldMeshVisible: g.player.shieldMesh ? g.player.shieldMesh.visible : false,
        activeBadges: g.powerUps.getActiveList().map(p => p.name),
        remainingBoxes: g.collectibles.activePowerUpPickups.length
      };
    })()`);
    assertCheck(
      powerCollected && powerCollected.hasShield && powerCollected.shieldMeshVisible,
      'Collecting glowing Power Box triggers existing power-up behavior & shield effect',
      powerCollected
    );
    await captureScreenshot('06_power_box_collected');

    // TEST 2: Real Obstacle Collision -> Stumble + Zombie Surge -> Recovery / Catch
    // Reset shield & invuln cleanly, trigger real collision against a jump_hurdle
    await evalVal(`(() => {
      const g = window.__GAME__;
      g.powerUps.reset();
      g.player.setShieldActive(false);
      g.invulnerableTimer = 0;
      g.obstacles.clear();
      g.guardian.normalizeDistance();
      g.guardian.currentZOffset = g.guardian.defaultZOffset;
      // Place hurdle right in front of player in their lane
      g.obstacles.spawnSingleObstacle('jump_hurdle', g.player.currentLane, g.player.position.z - 6.0);
    })()`);
    const beforeHitZ = await evalVal(`+window.__GAME__.guardian.currentZOffset.toFixed(2)`);
    await new Promise(r => setTimeout(r, 650));
    const afterHit1 = await evalVal(`(() => {
      const g = window.__GAME__;
      return {
        state: g.state,
        isDead: g.player.isDead,
        isStumbling: g.player.isStumbling,
        targetZOffset: +g.guardian.targetZOffset.toFixed(2),
        currentZOffset: +g.guardian.currentZOffset.toFixed(2),
        threatRatio: +g.guardian.getThreatRatio().toFixed(2),
        alphaBehindRunner: g.guardian.pursuers[0].posZ > g.player.position.z
      };
    })()`);
    assertCheck(
      afterHit1 && afterHit1.state === 'PLAYING' && !afterHit1.isDead &&
      afterHit1.currentZOffset < beforeHitZ - 0.5 && afterHit1.threatRatio > 0.5 && afterHit1.alphaBehindRunner,
      'First obstacle collision causes stumble & zombie surge closer (not instant unfair death)',
      { beforeHitZ, afterHit1 }
    );
    await captureScreenshot('07_zombie_surge_collision');

    // Verify Speed Boost / Clean Running pushes zombies back out again
    await evalVal(`(() => {
      const g = window.__GAME__;
      g.obstacles.clear();
      g.invulnerableTimer = 999;
      g.onPowerUpCollected('boost');
    })()`);
    await new Promise(r => setTimeout(r, 1500));
    const afterBoostRecovery = await evalVal(`(() => {
      const g = window.__GAME__;
      return {
        isBoosting: g.powerUps.isBoostActive(),
        targetZOffset: +g.guardian.targetZOffset.toFixed(2),
        currentZOffset: +g.guardian.currentZOffset.toFixed(2),
        threatRatio: +g.guardian.getThreatRatio().toFixed(2)
      };
    })()`);
    assertCheck(
      afterBoostRecovery && afterBoostRecovery.currentZOffset > afterHit1.currentZOffset + 1.0 &&
      afterBoostRecovery.threatRatio < afterHit1.threatRatio,
      'Power-up boost & clean running push chasing zombies back to safe distance',
      afterBoostRecovery
    );

    // TEST 3: Second obstacle hit while zombies are close catches runner & triggers existing Game Over flow
    await evalVal(`(() => {
      const g = window.__GAME__;
      g.powerUps.reset();
      g.invulnerableTimer = 0;
      g.obstacles.clear();
      // Put zombies in close danger state (as after stumble) and hit an obstacle
      g.guardian.surgeForward();
      g.guardian.currentZOffset = 2.6;
      g.obstacles.spawnSingleObstacle('jump_hurdle', g.player.currentLane, g.player.position.z - 6.0);
    })()`);
    await new Promise(r => setTimeout(r, 550));
    const caughtCheck = await evalVal(`(() => {
      const g = window.__GAME__;
      return {
        state: g.state,
        isDead: g.player.isDead,
        isCatching: g.guardian.isCatching
      };
    })()`);
    assertCheck(
      caughtCheck && caughtCheck.state === 'GAME_OVER' && caughtCheck.isDead && caughtCheck.isCatching,
      'Getting caught by zombies on close collision triggers existing Game Over flow',
      caughtCheck
    );

    // Wait for 1.5s death collapse + TRY AGAIN screen
    await new Promise(r => setTimeout(r, 1700));
    const gameOverCheck = await evalVal(`(() => {
      const go = document.getElementById('screen-game-over');
      const retry = document.getElementById('btn-retry');
      return {
        gameOverDisplay: go ? getComputedStyle(go).display : null,
        gameOverChildren: go ? go.children.length : 0,
        retryText: retry ? retry.textContent.trim() : null
      };
    })()`);
    assertCheck(
      gameOverCheck && gameOverCheck.gameOverDisplay === 'flex' &&
      gameOverCheck.gameOverChildren === 1 && gameOverCheck.retryText === 'TRY AGAIN',
      'TRY AGAIN-only game-over screen preserved',
      gameOverCheck
    );
    await captureScreenshot('08_zombie_catch_game_over');

    // TEST 6: Restart resets chase and power-box state cleanly
    await evalVal(`document.getElementById('btn-retry').click();`);
    await new Promise(r => setTimeout(r, 1600));
    const restartCheck = await evalVal(`(() => {
      const g = window.__GAME__;
      return {
        state: g.state,
        isDead: g.player.isDead,
        isCatching: g.guardian.isCatching,
        currentZOffset: +g.guardian.currentZOffset.toFixed(2),
        activePowerUps: g.powerUps.getActiveList().length,
        coins: g.runCoins,
        distance: Math.floor(g.distance),
        gameOverDisplay: getComputedStyle(document.getElementById('screen-game-over')).display
      };
    })()`);
    assertCheck(
      restartCheck && restartCheck.state === 'PLAYING' && !restartCheck.isDead &&
      !restartCheck.isCatching && restartCheck.currentZOffset >= 3.8 &&
      restartCheck.activePowerUps === 0 && restartCheck.gameOverDisplay === 'none',
      'Restarting resets chase distance, death, and power-box states cleanly',
      restartCheck
    );
    await captureScreenshot('09_restart_resumed_clean');

    // TEST 7: Performance Telemetry Check
    const telemetry = await evalVal(`(() => {
      const g = window.__GAME__;
      const r = g.renderer.renderer;
      return {
        fps: g.profiler.fps,
        min1PercentLow: g.profiler.min1PercentLow,
        frameTime: g.profiler.frameTime,
        drawCalls: r.info.render.calls,
        triangles: r.info.render.triangles,
        geometries: r.info.memory.geometries,
        textures: r.info.memory.textures,
        gpuRenderMs: +g.profiler.timings.render.toFixed(2),
        gameplayMs: +g.profiler.timings.gameplay.toFixed(2),
        heapMB: performance.memory ? (performance.memory.usedJSHeapSize / 1048576).toFixed(1) : 'N/A'
      };
    })()`);
    console.log('=== VERIFICATION TELEMETRY ===');
    console.log(JSON.stringify(telemetry, null, 2));

    assertCheck(runtimeErrors.length === 0, 'Zero runtime exceptions or console errors during gameplay', {
      errorCount: runtimeErrors.length,
      runtimeErrors
    });

    ws.close();
    process.exit(runtimeErrors.length === 0 ? 0 : 1);
  };
}

runVisualVerification().catch(err => {
  console.error('Error during verification:', err);
  process.exit(1);
});
