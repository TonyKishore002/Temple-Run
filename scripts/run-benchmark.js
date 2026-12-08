// Headless Automated Benchmark Runner for Temple Run
// Connects to Chrome DevTools Protocol to measure real-time performance metrics

async function runBenchmark() {
  console.log('Fetching Chrome targets on port 9222...');
  try {
    const listRes = await fetch('http://localhost:9222/json');
    const targets = await listRes.json();
    const pageTarget = targets.find(t => t.type === 'page' && t.url.includes('localhost:3000'));

    if (!pageTarget) {
      console.error('Target page not found. Targets:', targets);
      process.exit(1);
    }

    console.log('Connecting to WebSocket target:', pageTarget.webSocketDebuggerUrl);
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
      console.log('Connected! Enabling Runtime and starting game simulation...');
      await send('Runtime.enable');

      // Listen for console logs
      ws.addEventListener('message', (event) => {
        const data = JSON.parse(event.data);
        if (data.method === 'Runtime.consoleAPICalled') {
          const args = data.params.args.map(a => a.value).join(' ');
          if (args.includes('[PERF_DIAGNOSTIC]')) {
            console.log(args);
          }
        }
      });

      // Wait for window.__GAME__ to be ready
      for (let attempt = 0; attempt < 20; attempt++) {
        const readyRes = await send('Runtime.evaluate', {
          expression: 'Boolean(window.__GAME__ && window.__GAME__.renderer && window.__GAME__.renderer.renderer)',
          returnByValue: true
        });
        if (readyRes && readyRes.value) break;
        await new Promise(r => setTimeout(r, 250));
      }

      // Start the game
      await send('Runtime.evaluate', { expression: 'if (window.__GAME__) window.__GAME__.startGame()' });
      console.log('Game started! Simulating gameplay for 10 seconds...');

      // Simulate inputs during run
      const inputInterval = setInterval(async () => {
        await send('Runtime.evaluate', {
          expression: `
            if (window.__GAME__ && window.__GAME__.state === 'PLAYING') {
              const r = Math.random();
              if (r < 0.25) window.__GAME__.handleMoveLeft();
              else if (r < 0.5) window.__GAME__.handleMoveRight();
              else if (r < 0.75) window.__GAME__.handleJump();
              else window.__GAME__.handleSlide();
            }
          `
        });
      }, 700);

      setTimeout(async () => {
        clearInterval(inputInterval);
        console.log('Collecting final benchmark metrics...');

        const evalRes = await send('Runtime.evaluate', {
          expression: `
            (() => {
              const g = window.__GAME__;
              const rInfo = g.renderer.renderer.info;
              return {
                fps: g.profiler.fps,
                min1PercentLow: g.profiler.min1PercentLow,
                frameTime: g.profiler.frameTime,
                drawCalls: rInfo.render.calls,
                triangles: rInfo.render.triangles,
                geometries: rInfo.memory.geometries,
                textures: rInfo.memory.textures,
                timings: g.profiler.timings,
                distance: Math.floor(g.distance),
                coins: g.runCoins,
                instancedCoins: g.collectibles.getInstancedCoinCount(),
                pooledSegments: g.track.getPooledSegmentCount(),
                pooledObstacles: g.obstacles.getPooledCount()
              };
            })()
          `,
          returnByValue: true
        });

        console.log('=== BENCHMARK TELEMETRY RESULTS ===');
        const telemetry = evalRes.value || (evalRes.result && evalRes.result.value) || evalRes;
        console.log(JSON.stringify(telemetry, null, 2));
        ws.close();
        process.exit(0);
      }, 10000);
    };
  } catch (err) {
    console.error('Error during benchmark:', err);
    process.exit(1);
  }
}

runBenchmark();
