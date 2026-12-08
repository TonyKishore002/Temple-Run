/**
 * Senior AAA Performance Profiler & Subsystem Telemetry
 * Measures CPU subsystem frame times, GPU rendering submission,
 * draw calls, polygon density, memory footprint, and frame stability (1% lows).
 */
export class PerformanceMonitor {
  constructor(renderer) {
    this.renderer = renderer;
    this.fps = 60;
    this.frameTime = 16.6;
    this.frameCount = 0;
    this.lastTime = performance.now();
    this.lastLogTime = performance.now();
    this.fpsHistory = [];
    this.historySize = 60;
    this.min1PercentLow = 60;
    this.warmupSamples = 4; // Ignore startup shader compile spikes for accurate 1% low measurement

    // Subsystem timings in milliseconds
    this.timings = {
      gameplay: 0,
      physics: 0,
      environment: 0,
      particles: 0,
      render: 0
    };

    // Budgets for 60 FPS (16.67ms total)
    this.budgets = {
      gameplay: 2.0,
      physics: 1.0,
      environment: 1.5,
      particles: 1.0,
      render: 8.0,
      total: 16.67
    };

    this.isVisible = false; // Hidden by default during normal gameplay
    this.domElement = null;

    this.buildDOM();
    this.bindShortcuts();
  }

  buildDOM() {
    this.domElement = document.createElement('div');
    this.domElement.id = 'perf-overlay';
    this.domElement.style.cssText = `
      position: absolute;
      bottom: 12px;
      right: 12px;
      background: rgba(8, 10, 14, 0.94);
      border: 1px solid rgba(148, 163, 184, 0.25);
      border-radius: 6px;
      padding: 10px 14px;
      font-family: 'Consolas', 'Courier New', monospace;
      font-size: 11px;
      color: #e2e8f0;
      z-index: 9999;
      pointer-events: none;
      display: none;
      flex-direction: column;
      gap: 3px;
      box-shadow: 0 4px 20px rgba(0,0,0,0.85);
      backdrop-filter: blur(6px);
      line-height: 1.35;
      min-width: 260px;
    `;

    document.body.appendChild(this.domElement);
  }

  bindShortcuts() {
    window.addEventListener('keydown', (e) => {
      if (e.key === 'F3' || e.code === 'Backquote') {
        this.toggle();
      }
    });
  }

  toggle() {
    this.isVisible = !this.isVisible;
    if (this.domElement) {
      this.domElement.style.display = this.isVisible ? 'flex' : 'none';
    }
  }

  startMeasure() {
    return performance.now();
  }

  endMeasure(start) {
    return performance.now() - start;
  }

  recordSubsystem(name, ms) {
    if (this.timings[name] !== undefined) {
      // Exponential moving average for stable display
      this.timings[name] = this.timings[name] * 0.8 + ms * 0.2;
    }
  }

  update(activeStats = {}) {
    this.frameCount++;
    const now = performance.now();
    const elapsed = now - this.lastTime;

    if (elapsed >= 500) {
      this.fps = Math.round((this.frameCount * 1000) / elapsed);
      this.frameTime = (elapsed / this.frameCount).toFixed(1);
      this.frameCount = 0;
      this.lastTime = now;

      if (this.warmupSamples > 0) {
        this.warmupSamples--;
      } else {
        this.fpsHistory.push(this.fps);
        if (this.fpsHistory.length > this.historySize) {
          this.fpsHistory.shift();
        }

        const sorted = [...this.fpsHistory].sort((a, b) => a - b);
        const lowIndex = Math.max(0, Math.floor(sorted.length * 0.05));
        this.min1PercentLow = sorted[lowIndex] || this.fps;
      }

      if (this.isVisible) {
        this.renderStats(activeStats);
      }

      // Diagnostic logging every 3 seconds
      if (now - this.lastLogTime >= 3000) {
        this.lastLogTime = now;
        const rInfo = this.renderer.renderer.info;
        console.log(
          `[PERF_DIAGNOSTIC] FPS: ${this.fps} (1% Low: ${this.min1PercentLow}) | FrameTime: ${this.frameTime}ms | ` +
          `DrawCalls: ${rInfo.render.calls} | Tris: ${rInfo.render.triangles} | ` +
          `Geoms: ${rInfo.memory.geometries} | Tex: ${rInfo.memory.textures} | ` +
          `GPURender: ${this.timings.render.toFixed(1)}ms`
        );
      }
    }
  }

  renderStats(stats) {
    if (!this.domElement) return;

    const rInfo = this.renderer.renderer.info;
    const calls = rInfo.render.calls;
    const triangles = rInfo.render.triangles.toLocaleString();
    const geometries = rInfo.memory.geometries;
    const textures = rInfo.memory.textures;

    let memText = 'N/A';
    if (performance.memory) {
      const usedMB = (performance.memory.usedJSHeapSize / 1048576).toFixed(1);
      memText = `${usedMB} MB`;
    }

    const fpsColor = this.fps >= 55 ? '#69f0ae' : (this.fps >= 30 ? '#ffd700' : '#ff5252');
    const targetIndicator = this.fps >= 55 ? '60 FPS LOCKED' : (this.fps >= 30 ? '30 FPS STABLE' : 'DROPS');

    const formatTiming = (val, budget) => {
      const col = val > budget ? '#ff5252' : '#a89a87';
      return `<span style="color: ${col};">${val.toFixed(2)}ms</span> <span style="color:#666;">/${budget}ms</span>`;
    };

    this.domElement.innerHTML = `
      <div style="display: flex; justify-content: space-between; gap: 10px; border-bottom: 1px solid #3d3226; padding-bottom: 3px;">
        <span style="font-weight: bold; color: ${fpsColor}; font-size: 13px;">STAT FPS: ${this.fps}</span>
        <span style="color: #a89a87;">${this.frameTime} ms [${targetIndicator}]</span>
      </div>
      <div style="display: flex; justify-content: space-between; color: #a89a87;">
        <span>1% LOW: <strong style="color: #fff;">${this.min1PercentLow} FPS</strong></span>
        <span>MEM: <strong style="color: #fff;">${memText}</strong></span>
      </div>
      <div style="border-top: 1px solid #2a2219; margin: 2px 0;"></div>
      <div style="color: #81c784; font-size: 10px; font-weight: bold;">SUB-SYSTEM FRAME BUDGETS:</div>
      <div style="display: flex; justify-content: space-between;"><span>• CPU Gameplay:</span> ${formatTiming(this.timings.gameplay, this.budgets.gameplay)}</div>
      <div style="display: flex; justify-content: space-between;"><span>• CPU Physics/Col:</span> ${formatTiming(this.timings.physics, this.budgets.physics)}</div>
      <div style="display: flex; justify-content: space-between;"><span>• CPU World/Pool:</span> ${formatTiming(this.timings.environment, this.budgets.environment)}</div>
      <div style="display: flex; justify-content: space-between;"><span>• CPU Particles:</span> ${formatTiming(this.timings.particles, this.budgets.particles)}</div>
      <div style="display: flex; justify-content: space-between;"><span>• GPU Render/Bloom:</span> ${formatTiming(this.timings.render, this.budgets.render)}</div>
      <div style="border-top: 1px solid #2a2219; margin: 2px 0;"></div>
      <div style="display: flex; justify-content: space-between;">
        <span>DRAWCALLS: <strong style="color: #fff;">${calls}</strong></span>
        <span>TRIS: <strong style="color: #fff;">${triangles}</strong></span>
      </div>
      <div style="display: flex; justify-content: space-between;">
        <span>GEOMS: <strong style="color: #fff;">${geometries}</strong> | TEX: <strong style="color: #fff;">${textures}</strong></span>
        <span>INSTANCES: <strong style="color: #69f0ae;">${stats.instancedCoins || 0}</strong></span>
      </div>
      <div style="font-size: 9px; color: #7c6225; margin-top: 3px;">Toggle profiler: [~] or [F3]</div>
    `;
  }
}
