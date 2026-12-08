// Extended High-Speed Gameplay Benchmark (Phase 7 Verification)

async function runExtendedBenchmark() {
  console.log('Connecting to Chrome for 30-second extended stress test...');
  try {
    const listRes = await fetch('http://localhost:9222/json');
    const targets = await listRes.json();
    const pageTarget = targets.find(t => t.type === 'page' && t.url.includes('localhost:3000'));

    if (!pageTarget) {
      console.error('Target page not found.');
      process.exit(1);
    }

    const ws = new WebSocket(pageTarget.webSocketDebuggerUrl);
    let id = 1;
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

    ws.onopen = async () => {
      await send('Runtime.enable');
      await send('Runtime.evaluate', { expression: 'window.__GAME__.startGame()' });

      // Boost speed for extreme stress testing (50 m/s sprint)
      await send('Runtime.evaluate', { expression: 'window.__GAME__.player.currentSpeed = 45.0' });

      console.log('Stress test underway at 45 m/s high speed...');
      const telemetrySnapshots = [];

      // Sample every 5 seconds for 30 seconds
      let secondsElapsed = 0;
      const sampleInterval = setInterval(async () => {
        secondsElapsed += 5;
        const res = await send('Runtime.evaluate', {
          expression: `
            (() => {
              const g = window.__GAME__;
              const rInfo = g.renderer.renderer.info;
              const memMB = performance.memory ? (performance.memory.usedJSHeapSize / 1048576).toFixed(1) : 'N/A';
              return {
                time: '${secondsElapsed}s',
                fps: g.profiler.fps,
                min1PercentLow: g.profiler.min1PercentLow,
                frameTime: g.profiler.frameTime,
                drawCalls: rInfo.render.calls,
                triangles: rInfo.render.triangles,
                heapMB: memMB,
                distance: Math.floor(g.distance),
                currentBiome: g.track.currentBiome.name,
                pooledSegments: g.track.getPooledSegmentCount()
              };
            })()
          `,
          returnByValue: true
        });

        const snap = res.result.value;
        telemetrySnapshots.push(snap);
        console.log(`[STRESS_TEST ${snap.time}] Biome: ${snap.currentBiome} | Distance: ${snap.distance}m | FPS: ${snap.fps} | FrameTime: ${snap.frameTime}ms | Calls: ${snap.drawCalls} | Heap: ${snap.heapMB} MB`);

        if (secondsElapsed >= 30) {
          clearInterval(sampleInterval);
          console.log('\n=== EXTENDED STRESS TEST FINAL REPORT ===');
          console.table(telemetrySnapshots);
          ws.close();
          process.exit(0);
        }
      }, 5000);

      // Automated high-speed runner AI
      const aiInterval = setInterval(async () => {
        await send('Runtime.evaluate', {
          expression: `
            if (window.__GAME__ && window.__GAME__.state === 'PLAYING') {
              const r = Math.random();
              if (r < 0.3) window.__GAME__.handleMoveLeft();
              else if (r < 0.6) window.__GAME__.handleMoveRight();
              else if (r < 0.85) window.__GAME__.handleJump();
              else window.__GAME__.handleSlide();
            }
          `
        });
      }, 400);
    };
  } catch (e) {
    console.error('Error during stress test:', e);
    process.exit(1);
  }
}

runExtendedBenchmark();
