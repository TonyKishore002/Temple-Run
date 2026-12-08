import * as THREE from 'three';

/**
 * Procedural PBR Texture Generator
 * Generates high-resolution diffuse, normal, roughness, and emissive maps
 * on HTML5 canvases to eliminate external asset loading dependencies.
 */
export class TextureGenerator {
  constructor() {
    this.cache = new Map();
  }

  createStoneTexture(options = {}) {
    const key = `stone_${JSON.stringify(options)}`;
    if (this.cache.has(key)) return this.cache.get(key);

    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Base stone color
    const baseColor = options.baseColor || '#4a463e';
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, size, size);

    // Stone grain noise
    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const n = (Math.random() - 0.5) * 36;
      data[i] = Math.min(255, Math.max(0, data[i] + n));
      data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + n));
      data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + n));
    }
    ctx.putImageData(imgData, 0, 0);

    // Carved stone tiles / slabs
    ctx.strokeStyle = 'rgba(25, 20, 15, 0.6)';
    ctx.lineWidth = 4;
    const tileSize = 64;
    for (let x = 0; x <= size; x += tileSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.stroke();
    }
    for (let y = 0; y <= size; y += tileSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }

    // Ancient cracks
    ctx.strokeStyle = 'rgba(15, 12, 10, 0.7)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 16; i++) {
      let cx = Math.random() * size;
      let cy = Math.random() * size;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let j = 0; j < 5; j++) {
        cx += (Math.random() - 0.5) * 40;
        cy += (Math.random() - 0.5) * 40;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }

    // Moss / lichen patches
    if (options.moss !== false) {
      for (let i = 0; i < 18; i++) {
        const mx = Math.random() * size;
        const my = Math.random() * size;
        const mrad = 15 + Math.random() * 30;
        const grad = ctx.createRadialGradient(mx, my, 2, mx, my, mrad);
        grad.addColorStop(0, 'rgba(42, 68, 28, 0.75)');
        grad.addColorStop(0.6, 'rgba(32, 54, 20, 0.4)');
        grad.addColorStop(1, 'rgba(20, 40, 15, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(mx, my, mrad, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Ancient relief carvings / runes
    if (options.runes) {
      ctx.strokeStyle = 'rgba(180, 140, 50, 0.4)';
      ctx.lineWidth = 3;
      for (let r = 0; r < 6; r++) {
        const rx = 32 + (r % 3) * 160;
        const ry = 32 + Math.floor(r / 3) * 200;
        ctx.strokeRect(rx, ry, 60, 60);
        ctx.beginPath();
        ctx.arc(rx + 30, ry + 30, 20, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    this.cache.set(key, texture);
    return texture;
  }

  createGoldTexture() {
    const key = 'gold';
    if (this.cache.has(key)) return this.cache.get(key);

    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Rich metallic golden gradient
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#ffd700');
    grad.addColorStop(0.3, '#d4af37');
    grad.addColorStop(0.7, '#fff280');
    grad.addColorStop(1, '#aa7c11');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Ancient geometric engravings
    ctx.strokeStyle = 'rgba(120, 80, 10, 0.4)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const offset = i * 128;
      ctx.strokeRect(offset + 16, 16, 96, 96);
      ctx.strokeRect(offset + 32, 32, 64, 64);
      // Sunburst lines
      ctx.beginPath();
      ctx.moveTo(offset + 64, 40);
      ctx.lineTo(offset + 64, 88);
      ctx.moveTo(offset + 40, 64);
      ctx.lineTo(offset + 88, 64);
      ctx.stroke();
    }

    // Micro-scratches & antique specular noise
    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const n = (Math.random() - 0.5) * 25;
      data[i] = Math.min(255, Math.max(0, data[i] + n));
      data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + n));
      data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + n));
    }
    ctx.putImageData(imgData, 0, 0);

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    this.cache.set(key, texture);
    return texture;
  }

  createWoodPlankTexture() {
    const key = 'wood_plank';
    if (this.cache.has(key)) return this.cache.get(key);

    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Weathered dark timber base
    ctx.fillStyle = '#5c4033';
    ctx.fillRect(0, 0, size, size);

    // Planks
    const plankHeight = 64;
    for (let y = 0; y < size; y += plankHeight) {
      const plankGrad = ctx.createLinearGradient(0, y, 0, y + plankHeight);
      plankGrad.addColorStop(0, '#6d4c3d');
      plankGrad.addColorStop(0.5, '#543b2d');
      plankGrad.addColorStop(1, '#3a271d');
      ctx.fillStyle = plankGrad;
      ctx.fillRect(0, y + 2, size, plankHeight - 4);

      // Wood grain lines
      ctx.strokeStyle = 'rgba(30, 20, 10, 0.4)';
      ctx.lineWidth = 1.5;
      for (let g = 0; g < 6; g++) {
        const gy = y + 8 + g * 8 + (Math.random() - 0.5) * 4;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(size * 0.3, gy + (Math.random() - 0.5) * 10, size * 0.7, gy + (Math.random() - 0.5) * 10, size, gy);
        ctx.stroke();
      }

      // Iron nails / rivets on edges
      ctx.fillStyle = '#1e1c18';
      ctx.beginPath();
      ctx.arc(20, y + plankHeight / 2, 5, 0, Math.PI * 2);
      ctx.arc(size - 20, y + plankHeight / 2, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    this.cache.set(key, texture);
    return texture;
  }

  createLavaTexture() {
    const key = 'lava';
    if (this.cache.has(key)) return this.cache.get(key);

    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Volcanic crust background
    ctx.fillStyle = '#180702';
    ctx.fillRect(0, 0, size, size);

    // Molten veins
    for (let i = 0; i < 20; i++) {
      let x = Math.random() * size;
      let y = Math.random() * size;

      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let j = 0; j < 6; j++) {
        x += (Math.random() - 0.5) * 80;
        y += (Math.random() - 0.5) * 80;
        ctx.lineTo(x, y);
      }

      // Outer fire glow
      ctx.strokeStyle = 'rgba(255, 60, 0, 0.6)';
      ctx.lineWidth = 14;
      ctx.stroke();

      // Mid orange
      ctx.strokeStyle = 'rgba(255, 150, 0, 0.85)';
      ctx.lineWidth = 7;
      ctx.stroke();

      // Blinding yellow/white core
      ctx.strokeStyle = '#fff8cc';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    this.cache.set(key, texture);
    return texture;
  }

  createFoliageTexture() {
    const key = 'foliage';
    if (this.cache.has(key)) return this.cache.get(key);

    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, size, size);

    // Tropical Palm/Fern leaves
    for (let f = 0; f < 8; f++) {
      ctx.save();
      ctx.translate(size / 2, size / 2);
      ctx.rotate((f * Math.PI) / 4);

      const leafGrad = ctx.createLinearGradient(0, 0, 100, 0);
      leafGrad.addColorStop(0, '#1b4d1c');
      leafGrad.addColorStop(0.5, '#2e7d32');
      leafGrad.addColorStop(1, '#81c784');
      ctx.fillStyle = leafGrad;

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(50, -25, 110, 0);
      ctx.quadraticCurveTo(50, 25, 0, 0);
      ctx.fill();

      // Vein
      ctx.strokeStyle = '#a5d6a7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(105, 0);
      ctx.stroke();

      ctx.restore();
    }

    const texture = new THREE.CanvasTexture(canvas);
    this.cache.set(key, texture);
    return texture;
  }

  createTorchFireTexture() {
    const key = 'torch_fire';
    if (this.cache.has(key)) return this.cache.get(key);

    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    const grad = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(255, 255, 230, 1.0)');
    grad.addColorStop(0.2, 'rgba(255, 190, 40, 0.9)');
    grad.addColorStop(0.5, 'rgba(255, 70, 10, 0.6)');
    grad.addColorStop(0.8, 'rgba(180, 20, 0, 0.2)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');

    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const texture = new THREE.CanvasTexture(canvas);
    this.cache.set(key, texture);
    return texture;
  }

  createCoinNormalTexture() {
    const key = 'coin_normal';
    if (this.cache.has(key)) return this.cache.get(key);

    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Normal map flat blue base (128, 128, 255)
    ctx.fillStyle = '#8080ff';
    ctx.fillRect(0, 0, size, size);

    // Beveled coin ring
    ctx.strokeStyle = '#a0a0ff';
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 100, 0, Math.PI * 2);
    ctx.stroke();

    // Ancient Aztec skull / sun icon in center
    ctx.strokeStyle = '#c0c0ff';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 50, 0, Math.PI * 2);
    ctx.stroke();

    const texture = new THREE.CanvasTexture(canvas);
    this.cache.set(key, texture);
    return texture;
  }

  createCharacterSkinTexture(options = {}) {
    const key = `char_skin_${JSON.stringify(options)}`;
    if (this.cache.has(key)) return this.cache.get(key);

    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Base tone
    const baseTone = options.tone || '#dfb190';
    ctx.fillStyle = baseTone;
    ctx.fillRect(0, 0, size, size);

    // Subtle dermal tone gradients & warmth
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, 'rgba(255, 230, 215, 0.15)');
    grad.addColorStop(0.5, 'rgba(200, 100, 70, 0.08)');
    grad.addColorStop(1, 'rgba(150, 70, 40, 0.18)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Micro skin pore noise
    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const n = (Math.random() - 0.5) * 14;
      data[i] = Math.min(255, Math.max(0, data[i] + n));
      data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + n * 0.8));
      data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + n * 0.6));
    }
    ctx.putImageData(imgData, 0, 0);

    // Stubble / 5 o'clock shadow for rugged explorer
    if (options.stubble) {
      ctx.fillStyle = 'rgba(60, 45, 35, 0.07)';
      ctx.fillRect(0, size * 0.5, size, size * 0.5);
      for (let s = 0; s < 300; s++) {
        const sx = Math.random() * size;
        const sy = size * 0.5 + Math.random() * size * 0.5;
        ctx.fillStyle = 'rgba(50, 35, 25, 0.18)';
        ctx.fillRect(sx, sy, 1.5, 1.5);
      }
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    this.cache.set(key, texture);
    return texture;
  }

  createSkinNormalTexture() {
    const key = 'skin_normal';
    if (this.cache.has(key)) return this.cache.get(key);

    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Base normal map blue
    ctx.fillStyle = '#8080ff';
    ctx.fillRect(0, 0, size, size);

    // Micro pore noise
    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const nx = (Math.random() - 0.5) * 16;
      const ny = (Math.random() - 0.5) * 16;
      data[i] = Math.min(255, Math.max(0, 128 + nx));
      data[i + 1] = Math.min(255, Math.max(0, 128 + ny));
      data[i + 2] = 255;
    }
    ctx.putImageData(imgData, 0, 0);

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(4, 4);
    this.cache.set(key, texture);
    return texture;
  }

  createCharacterLeatherTexture(options = {}) {
    const key = `char_leather_${JSON.stringify(options)}`;
    if (this.cache.has(key)) return this.cache.get(key);

    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Base leather color
    const baseColor = options.color || '#4a3728';
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, size, size);

    // Weathered grain
    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const n = (Math.random() - 0.5) * 28;
      data[i] = Math.min(255, Math.max(0, data[i] + n));
      data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + n * 0.85));
      data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + n * 0.7));
    }
    ctx.putImageData(imgData, 0, 0);

    // Leather wrinkles & worn cracks
    ctx.strokeStyle = 'rgba(20, 12, 8, 0.45)';
    ctx.lineWidth = 1.5;
    for (let w = 0; w < 24; w++) {
      let wx = Math.random() * size;
      let wy = Math.random() * size;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      for (let s = 0; s < 4; s++) {
        wx += (Math.random() - 0.5) * 35;
        wy += (Math.random() - 0.5) * 35;
        ctx.lineTo(wx, wy);
      }
      ctx.stroke();
    }

    // Edge abrasion highlights
    ctx.strokeStyle = 'rgba(210, 170, 130, 0.25)';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, size - 8, size - 8);

    // Double stitching lines
    ctx.strokeStyle = 'rgba(220, 180, 120, 0.65)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.strokeRect(12, 12, size - 24, size - 24);
    ctx.setLineDash([]);

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    this.cache.set(key, texture);
    return texture;
  }

  createLeatherNormalTexture() {
    const key = 'leather_normal';
    if (this.cache.has(key)) return this.cache.get(key);

    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Base normal map blue
    ctx.fillStyle = '#8080ff';
    ctx.fillRect(0, 0, size, size);

    // Stitched groove
    ctx.strokeStyle = '#6060ff';
    ctx.lineWidth = 4;
    ctx.setLineDash([6, 5]);
    ctx.strokeRect(12, 12, size - 24, size - 24);
    ctx.setLineDash([]);

    // Leather cell grain
    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const nx = (Math.random() - 0.5) * 22;
      const ny = (Math.random() - 0.5) * 22;
      data[i] = Math.min(255, Math.max(0, data[i] + nx));
      data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + ny));
    }
    ctx.putImageData(imgData, 0, 0);

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(2, 2);
    this.cache.set(key, texture);
    return texture;
  }

  createCharacterFabricTexture(options = {}) {
    const key = `char_fabric_${JSON.stringify(options)}`;
    if (this.cache.has(key)) return this.cache.get(key);

    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Base cloth color
    const baseColor = options.color || '#2e3b4e';
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, size, size);

    // Diagonal twill weave pattern
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    for (let x = -size; x < size * 2; x += 6) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + size, size);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.12)';
    for (let x = size * 2; x > -size; x -= 6) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x - size, size);
      ctx.stroke();
    }

    // Fabric seams & cargo pocket flap borders
    ctx.strokeStyle = 'rgba(20, 20, 25, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(size / 2, 0);
    ctx.lineTo(size / 2, size);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(240, 220, 180, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(size / 2 - 3, 0);
    ctx.lineTo(size / 2 - 3, size);
    ctx.moveTo(size / 2 + 3, 0);
    ctx.lineTo(size / 2 + 3, size);
    ctx.stroke();
    ctx.setLineDash([]);

    // Subtle knee / elbow dust and wear
    const grad = ctx.createRadialGradient(size / 2, size * 0.7, 10, size / 2, size * 0.7, 120);
    grad.addColorStop(0, 'rgba(120, 100, 70, 0.25)');
    grad.addColorStop(0.6, 'rgba(100, 85, 60, 0.1)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    this.cache.set(key, texture);
    return texture;
  }

  createFabricNormalTexture() {
    const key = 'fabric_normal';
    if (this.cache.has(key)) return this.cache.get(key);

    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Base normal map blue
    ctx.fillStyle = '#8080ff';
    ctx.fillRect(0, 0, size, size);

    // Cross-weave ridges
    ctx.strokeStyle = '#9090ff';
    ctx.lineWidth = 1;
    for (let x = -size; x < size * 2; x += 4) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + size, size);
      ctx.stroke();
    }
    ctx.strokeStyle = '#7070ff';
    for (let x = size * 2; x > -size; x -= 4) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x - size, size);
      ctx.stroke();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(4, 4);
    this.cache.set(key, texture);
    return texture;
  }

  createIdolTexture(options = {}) {
    const key = `char_idol_${JSON.stringify(options)}`;
    if (this.cache.has(key)) return this.cache.get(key);

    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Rich antique gold base
    const grad = ctx.createRadialGradient(size / 2, size / 2, 20, size / 2, size / 2, size / 2);
    grad.addColorStop(0, '#ffe066');
    grad.addColorStop(0.4, '#d4af37');
    grad.addColorStop(0.8, '#aa820a');
    grad.addColorStop(1, '#664c00');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Aztec Sun-Face Relief Carving
    ctx.strokeStyle = 'rgba(80, 50, 0, 0.7)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 140, 0, Math.PI * 2);
    ctx.stroke();

    // Sun Rays
    for (let a = 0; a < 16; a++) {
      const angle = (a / 16) * Math.PI * 2;
      const x1 = size / 2 + Math.cos(angle) * 150;
      const y1 = size / 2 + Math.sin(angle) * 150;
      const x2 = size / 2 + Math.cos(angle) * 220;
      const y2 = size / 2 + Math.sin(angle) * 220;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    // Turquoise Inlaid Eyes
    const eyeGlow = options.eyeColor || '#00e5ff';
    ctx.fillStyle = eyeGlow;
    ctx.shadowColor = eyeGlow;
    ctx.shadowBlur = 12;
    ctx.beginPath();
    ctx.arc(size / 2 - 50, size / 2 - 20, 16, 0, Math.PI * 2);
    ctx.arc(size / 2 + 50, size / 2 - 20, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Frowning carved mouth
    ctx.strokeStyle = 'rgba(70, 40, 0, 0.85)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2 + 60, 45, Math.PI * 1.1, Math.PI * 1.9, false);
    ctx.stroke();

    const texture = new THREE.CanvasTexture(canvas);
    this.cache.set(key, texture);
    return texture;
  }

  createCharacterEyeTexture(options = {}) {
    const key = `char_eye_${JSON.stringify(options)}`;
    if (this.cache.has(key)) return this.cache.get(key);

    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Sclera (Eyeball white with subtle warm tint)
    ctx.fillStyle = '#f4ede6';
    ctx.fillRect(0, 0, size, size);

    // Micro blood vessels
    ctx.strokeStyle = 'rgba(200, 70, 70, 0.2)';
    ctx.lineWidth = 0.8;
    for (let v = 0; v < 8; v++) {
      ctx.beginPath();
      ctx.moveTo(Math.random() * size, Math.random() * size);
      ctx.lineTo(size / 2, size / 2);
      ctx.stroke();
    }

    // Dark Limbal Ring
    const irisColor = options.color || '#3b7ea1'; // Adventurer hazel/blue
    ctx.fillStyle = '#111822';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 42, 0, Math.PI * 2);
    ctx.fill();

    // Iris Gradient & Radial Fibers
    const irisGrad = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, 40);
    irisGrad.addColorStop(0, '#75c8ae');
    irisGrad.addColorStop(0.5, irisColor);
    irisGrad.addColorStop(1, '#1b3b4f');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 39, 0, Math.PI * 2);
    ctx.fill();

    // Pupil
    ctx.fillStyle = '#05070a';
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, 18, 0, Math.PI * 2);
    ctx.fill();

    // Specular Cornea Highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.beginPath();
    ctx.arc(size / 2 - 8, size / 2 - 8, 6, 0, Math.PI * 2);
    ctx.fill();

    const texture = new THREE.CanvasTexture(canvas);
    this.cache.set(key, texture);
    return texture;
  }

  createBootTexture(options = {}) {
    const key = `char_boot_${JSON.stringify(options)}`;
    if (this.cache.has(key)) return this.cache.get(key);

    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    const baseColor = options.color || '#1f1710';
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, size, size);

    // Boot sole lug treads at the bottom
    ctx.fillStyle = '#0d0a08';
    ctx.fillRect(0, size * 0.75, size, size * 0.25);
    ctx.fillStyle = '#2a221b';
    for (let t = 0; t < size; t += 32) {
      ctx.fillRect(t + 4, size * 0.78, 24, size * 0.2);
    }

    // Criss-cross boot laces
    ctx.strokeStyle = '#c8a060';
    ctx.lineWidth = 5;
    for (let l = 60; l < size * 0.7; l += 40) {
      // Left eyelet
      ctx.fillStyle = '#d4af37';
      ctx.beginPath();
      ctx.arc(size * 0.35, l, 6, 0, Math.PI * 2);
      ctx.arc(size * 0.65, l, 6, 0, Math.PI * 2);
      ctx.fill();

      // Cross laces
      ctx.beginPath();
      ctx.moveTo(size * 0.35, l);
      ctx.lineTo(size * 0.65, l + 30);
      ctx.moveTo(size * 0.65, l);
      ctx.lineTo(size * 0.35, l + 30);
      ctx.stroke();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    this.cache.set(key, texture);
    return texture;
  }

  /**
   * Ultra-Realistic Abandoned Street Asphalt PBR Diffuse Texture (1024x1024)
   * Photorealistic weathered asphalt matching the reference image:
   * Dark aged tarmac, aggregate grain, deep visible cracks, pothole fractures,
   * damaged yellow & white lane markings, reflective rain puddles, tire marks,
   * tangled utility cables along the gutters, and ambient curb shadowing.
   */
  /**
   * AAA ULTRA-REALISTIC ABANDONED RAIN-SOAKED ASPHALT ROADWAY
   * Faithfully recreated from the moonlit street canyon visual reference:
   * - Deep charcoal/black weathered asphalt with gritty aggregate pore noise
   * - Natural organic Perlin-contoured rain puddles with irregular boundaries
   * - Mud, silt, and wet decayed leaves clustered at puddle waterlines
   * - Deep procedural branching asphalt fractures with 3D light-facing bevels
   * - Weathered tar repair patches and chipped faded yellow lane dashes
   * - Absolutely NO repetitive polka-dot circles or painted bright discs!
   */
  createUltraRealisticTrackTexture(options = {}) {
    const biome = options.biome || 'street_canyon';
    const key = `track_ultra_${biome}_${JSON.stringify(options)}`;
    if (this.cache.has(key)) return this.cache.get(key);

    const size = 1024;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // 1. Deep Midnight Weathered Asphalt Base
    ctx.fillStyle = '#0f1216';
    ctx.fillRect(0, 0, size, size);

    // 2. Multi-Octave High-Frequency Aggregate & Bitumen Grit Noise
    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const n = (Math.random() - 0.5) * 32;
      data[i] = Math.min(255, Math.max(0, data[i] + n));
      data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + n * 0.95));
      data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + n * 1.05));
    }
    ctx.putImageData(imgData, 0, 0);

    // 3. Weathered Asphalt Wear & Tar Repair Patches (Irregular, organic)
    for (let p = 0; p < 6; p++) {
      const px = 120 + Math.random() * (size - 240);
      const py = 80 + Math.random() * (size - 160);
      const pw = 90 + Math.random() * 160;
      const ph = 50 + Math.random() * 110;

      ctx.fillStyle = 'rgba(8, 10, 13, 0.65)';
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px + pw * 0.9, py + (Math.random() - 0.5) * 15);
      ctx.lineTo(px + pw, py + ph * 0.85);
      ctx.lineTo(px + pw * 0.15, py + ph);
      ctx.closePath();
      ctx.fill();

      // Bitumen tar edge sealant
      ctx.strokeStyle = 'rgba(4, 5, 7, 0.85)';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // 4. Subtle Damp Tire Ruts in 3 Running Lanes
    const laneXPositions = [size * 0.22, size * 0.50, size * 0.78];
    laneXPositions.forEach(cx => {
      for (const offset of [-38, 38]) {
        const trackX = cx + offset;
        const rutGrad = ctx.createLinearGradient(trackX - 22, 0, trackX + 22, 0);
        rutGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
        rutGrad.addColorStop(0.5, 'rgba(6, 8, 10, 0.45)');
        rutGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = rutGrad;
        ctx.fillRect(trackX - 22, 0, 44, size);
      }
    });

    // 5. Weathered, Chipped Lane Markings (Faded, eroded, realistic)
    // Left & Right Curb white hazard lines (intermittent, chipped)
    ctx.strokeStyle = 'rgba(160, 175, 185, 0.22)';
    ctx.lineWidth = 6;
    ctx.setLineDash([40, 30, 90, 45]);
    ctx.beginPath();
    ctx.moveTo(size * 0.08, 0);
    ctx.lineTo(size * 0.08, size);
    ctx.moveTo(size * 0.92, 0);
    ctx.lineTo(size * 0.92, size);
    ctx.stroke();

    // Center dividers: Broken yellow dashed lines
    const div1 = size * 0.333;
    const div2 = size * 0.667;
    ctx.strokeStyle = 'rgba(180, 140, 40, 0.28)';
    ctx.lineWidth = 5;
    ctx.setLineDash([32, 50, 48, 38]);
    ctx.beginPath();
    ctx.moveTo(div1, 0);
    ctx.lineTo(div1, size);
    ctx.moveTo(div2, 0);
    ctx.lineTo(div2, size);
    ctx.stroke();
    ctx.setLineDash([]); // Reset dash

    // 6. Deep Fractal Branching Asphalt Cracks
    const crackSeeds = [
      { x: 180, y: 140, len: 180, angle: 0.8 },
      { x: 520, y: 380, len: 240, angle: -0.6 },
      { x: 780, y: 220, len: 190, angle: 1.2 },
      { x: 340, y: 720, len: 260, angle: -0.9 },
      { x: 860, y: 820, len: 210, angle: 0.4 }
    ];

    crackSeeds.forEach(seed => {
      let curX = seed.x;
      let curY = seed.y;
      const segments = 12;
      const pts = [{ x: curX, y: curY }];

      for (let s = 0; s < segments; s++) {
        const segDist = seed.len / segments;
        const ang = seed.angle + (Math.random() - 0.5) * 1.2;
        curX += Math.cos(ang) * segDist;
        curY += Math.sin(ang) * segDist;
        pts.push({ x: curX, y: curY });

        // Branching sub-fissure
        if (s % 4 === 2) {
          let bx = curX;
          let by = curY;
          ctx.strokeStyle = 'rgba(5, 7, 9, 0.85)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          for (let b = 0; b < 4; b++) {
            bx += (Math.random() - 0.5) * 28;
            by += (Math.random() - 0.3) * 28;
            ctx.lineTo(bx, by);
          }
          ctx.stroke();
        }
      }

      // 3D Highlight edge (facing ambient moonlight)
      ctx.strokeStyle = 'rgba(120, 150, 175, 0.24)';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(pts[0].x + 0.8, pts[0].y + 0.8);
      for (let s = 1; s < pts.length; s++) {
        ctx.lineTo(pts[s].x + 0.8, pts[s].y + 0.8);
      }
      ctx.stroke();

      // Deep dark fracture core
      ctx.strokeStyle = 'rgba(3, 4, 6, 0.95)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let s = 1; s < pts.length; s++) {
        ctx.lineTo(pts[s].x, pts[s].y);
      }
      ctx.stroke();
    });

    // 7. Organic Perlin-Contoured Rain Puddles with Natural Shapes
    // Defined as irregular multi-bezier organic water pools (NOT simple ellipses!)
    const organicPuddles = [
      {
        center: { x: size * 0.28, y: size * 0.32 },
        radiusX: 130, radiusY: 85,
        points: [
          [-1.0, 0.1], [-0.7, -0.8], [-0.1, -1.0], [0.6, -0.7],
          [1.0, -0.1], [0.8, 0.7], [0.1, 1.0], [-0.6, 0.8]
        ]
      },
      {
        center: { x: size * 0.74, y: size * 0.68 },
        radiusX: 150, radiusY: 95,
        points: [
          [-0.9, -0.2], [-0.5, -0.9], [0.2, -0.8], [0.8, -0.5],
          [1.0, 0.2], [0.6, 0.9], [-0.1, 0.95], [-0.8, 0.6]
        ]
      },
      {
        center: { x: size * 0.52, y: size * 0.88 },
        radiusX: 120, radiusY: 65,
        points: [
          [-1.0, 0.0], [-0.6, -0.8], [0.1, -0.9], [0.7, -0.6],
          [1.0, 0.1], [0.5, 0.8], [-0.2, 0.85], [-0.7, 0.5]
        ]
      }
    ];

    organicPuddles.forEach(p => {
      // A. Outer dark damp mud/silt ring
      ctx.fillStyle = 'rgba(6, 8, 11, 0.75)';
      ctx.beginPath();
      p.points.forEach((pt, idx) => {
        const px = p.center.x + pt[0] * p.radiusX * 1.35 + (Math.sin(idx * 2.3) * 12);
        const py = p.center.y + pt[1] * p.radiusY * 1.35 + (Math.cos(idx * 2.7) * 10);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fill();

      // B. Wet decayed organic autumn leaves clustered around water edge
      for (let l = 0; l < 16; l++) {
        const leafAng = Math.random() * Math.PI * 2;
        const lx = p.center.x + Math.cos(leafAng) * p.radiusX * (0.85 + Math.random() * 0.4);
        const ly = p.center.y + Math.sin(leafAng) * p.radiusY * (0.85 + Math.random() * 0.4);
        ctx.fillStyle = (l % 2 === 0) ? 'rgba(42, 26, 16, 0.85)' : 'rgba(30, 20, 12, 0.75)';
        ctx.beginPath();
        ctx.ellipse(lx, ly, 4 + Math.random() * 3, 2.5 + Math.random() * 2, Math.random() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }

      // C. Moonlit & Streetlight Reflective Water Body (Reflecting foggy night sky, cold moonlight and warm sodium curb lamps)
      const waterGrad = ctx.createLinearGradient(p.center.x - p.radiusX, p.center.y, p.center.x + p.radiusX, p.center.y);
      waterGrad.addColorStop(0.0, '#131e29');
      waterGrad.addColorStop(0.20, '#24323c'); // Subtle warm amber curb bounce
      waterGrad.addColorStop(0.40, '#223444');
      waterGrad.addColorStop(0.65, '#385268'); // Silvery moonlit sky reflection sheen
      waterGrad.addColorStop(0.85, '#233240');
      waterGrad.addColorStop(1.0, '#111922');
      ctx.fillStyle = waterGrad;
      ctx.beginPath();
      p.points.forEach((pt, idx) => {
        const px = p.center.x + pt[0] * p.radiusX;
        const py = p.center.y + pt[1] * p.radiusY;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fill();

      // D. Warm sodium streetlight reflection streak on puddle flank
      const lampGleam = ctx.createRadialGradient(
        p.center.x - p.radiusX * 0.45, p.center.y + p.radiusY * 0.15, 2,
        p.center.x - p.radiusX * 0.45, p.center.y + p.radiusY * 0.15, p.radiusX * 0.35
      );
      lampGleam.addColorStop(0.0, 'rgba(255, 175, 55, 0.40)');
      lampGleam.addColorStop(0.4, 'rgba(215, 125, 30, 0.18)');
      lampGleam.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = lampGleam;
      ctx.beginPath();
      ctx.arc(p.center.x - p.radiusX * 0.45, p.center.y + p.radiusY * 0.15, p.radiusX * 0.35, 0, Math.PI * 2);
      ctx.fill();

      // Subtle water ripple concentric caustic ring
      ctx.strokeStyle = 'rgba(155, 195, 225, 0.42)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(p.center.x, p.center.y, p.radiusX * 0.55, p.radiusY * 0.45, 0.12, 0, Math.PI * 2);
      ctx.stroke();

      // E. Faint orange tenement window reflection fragment
      ctx.fillStyle = 'rgba(220, 130, 35, 0.22)';
      ctx.beginPath();
      ctx.ellipse(p.center.x + p.radiusX * 0.35, p.center.y - p.radiusY * 0.2, 8, 14, 0.25, 0, Math.PI * 2);
      ctx.fill();

      // Moon specular glare hotspot on puddle surface
      const glareGrad = ctx.createRadialGradient(
        p.center.x + p.radiusX * 0.12, p.center.y, 1,
        p.center.x + p.radiusX * 0.12, p.center.y, p.radiusX * 0.4
      );
      glareGrad.addColorStop(0.0, 'rgba(225, 242, 255, 0.70)');
      glareGrad.addColorStop(0.35, 'rgba(140, 185, 220, 0.35)');
      glareGrad.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glareGrad;
      ctx.beginPath();
      ctx.arc(p.center.x + p.radiusX * 0.12, p.center.y, p.radiusX * 0.4, 0, Math.PI * 2);
      ctx.fill();

      // Subtle water boundary meniscus highlight ring
      ctx.strokeStyle = 'rgba(160, 200, 230, 0.45)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    });

    // 8. Tangled Cables, Loose Wires & Sidewalk Gutters
    ctx.strokeStyle = '#040507';
    ctx.lineWidth = 3.5;
    for (let w = 0; w < 3; w++) {
      const offsetX = 28 + w * 18;
      ctx.beginPath();
      ctx.moveTo(offsetX, 0);
      for (let y = 0; y < size; y += 90) {
        ctx.bezierCurveTo(
          offsetX + (Math.random() - 0.5) * 30, y + 30,
          offsetX + (Math.random() - 0.5) * 30, y + 60,
          offsetX + (Math.random() - 0.5) * 16, y + 90
        );
      }
      ctx.stroke();
    }

    for (let w = 0; w < 3; w++) {
      const offsetX = size - 28 - w * 18;
      ctx.beginPath();
      ctx.moveTo(offsetX, 0);
      for (let y = 0; y < size; y += 90) {
        ctx.bezierCurveTo(
          offsetX + (Math.random() - 0.5) * 30, y + 30,
          offsetX + (Math.random() - 0.5) * 30, y + 60,
          offsetX + (Math.random() - 0.5) * 16, y + 90
        );
      }
      ctx.stroke();
    }

    // 9. Ambient Occlusion Contact Shadowing against Sidewalk Curbs
    const aoLeft = ctx.createLinearGradient(0, 0, size * 0.10, 0);
    aoLeft.addColorStop(0, 'rgba(0, 0, 0, 0.95)');
    aoLeft.addColorStop(0.5, 'rgba(0, 0, 0, 0.45)');
    aoLeft.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aoLeft;
    ctx.fillRect(0, 0, size * 0.10, size);

    const aoRight = ctx.createLinearGradient(size, 0, size * 0.90, 0);
    aoRight.addColorStop(0, 'rgba(0, 0, 0, 0.95)');
    aoRight.addColorStop(0.5, 'rgba(0, 0, 0, 0.45)');
    aoRight.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aoRight;
    ctx.fillRect(size * 0.90, 0, size * 0.10, size);

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1, 1);
    this.cache.set(key, texture);
    return texture;
  }

  /**
   * Track High-Relief Asphalt Normal Map
   * Fine aggregate grit, crack relief, and flat reflective puddle surfaces.
   */
  createTrackNormalMap(options = {}) {
    const key = `track_normal_${options.biome || 'asphalt'}`;
    if (this.cache.has(key)) return this.cache.get(key);

    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Base neutral tangent normal map (#8080ff)
    ctx.fillStyle = '#8080ff';
    ctx.fillRect(0, 0, size, size);

    // High-frequency aggregate gravel noise
    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const nx = (Math.random() - 0.5) * 22;
      const ny = (Math.random() - 0.5) * 22;
      data[i] = Math.min(255, Math.max(0, data[i] + nx));
      data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + ny));
    }
    ctx.putImageData(imgData, 0, 0);

    // Deep crack crevices
    ctx.strokeStyle = '#4040ff';
    ctx.lineWidth = 2.5;
    for (let c = 0; c < 8; c++) {
      let cx = Math.random() * size;
      let cy = Math.random() * size;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 5; s++) {
        cx += (Math.random() - 0.5) * 50;
        cy += (Math.random() - 0.4) * 50;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }

    // Completely flat, smooth normals inside organic puddles for mirror reflections
    ctx.fillStyle = '#8080ff';
    const puddleCores = [
      { x: size * 0.28, y: size * 0.32, rx: 65, ry: 42 },
      { x: size * 0.74, y: size * 0.68, rx: 75, ry: 48 },
      { x: size * 0.52, y: size * 0.88, rx: 60, ry: 32 }
    ];
    puddleCores.forEach(p => {
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1, 1);
    this.cache.set(key, texture);
    return texture;
  }

  /**
   * PBR Asphalt Roughness Map
   * Photorealistic wet night reflections:
   * Dry weathered asphalt = 0.90 (matte non-reflective dark pavement)
   * Damp lane areas = 0.55 (subtle satin sheen)
   * Rain puddle cores = 0.04 (extreme mirror glass specular reflections)
   */
  createTrackRoughnessMap(options = {}) {
    const key = `track_roughness_${options.biome || 'asphalt'}`;
    if (this.cache.has(key)) return this.cache.get(key);

    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Base damp weathered asphalt (#b8b8b8 = ~0.72 roughness)
    ctx.fillStyle = '#b8b8b8';
    ctx.fillRect(0, 0, size, size);

    // Damp wheel paths (#626262 = ~0.38 satin sheen)
    const laneCenters = [size * 0.22, size * 0.50, size * 0.78];
    laneCenters.forEach(cx => {
      const tireGrad = ctx.createLinearGradient(cx - 30, 0, cx + 30, 0);
      tireGrad.addColorStop(0, '#b8b8b8');
      tireGrad.addColorStop(0.3, '#787878');
      tireGrad.addColorStop(0.5, '#5e5e5e');
      tireGrad.addColorStop(0.7, '#787878');
      tireGrad.addColorStop(1, '#b8b8b8');
      ctx.fillStyle = tireGrad;
      ctx.fillRect(cx - 30, 0, 60, size);
    });

    // Organic mirror water puddles (#0a0a0a = ~0.04 glass mirror!)
    const puddles = [
      { x: size * 0.28, y: size * 0.32, rx: 65, ry: 42 },
      { x: size * 0.74, y: size * 0.68, rx: 75, ry: 48 },
      { x: size * 0.52, y: size * 0.88, rx: 60, ry: 32 }
    ];

    puddles.forEach(p => {
      const pGrad = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.rx * 1.35);
      pGrad.addColorStop(0, '#0a0a0a'); // Mirror core (0.04 roughness)
      pGrad.addColorStop(0.7, '#1a1a1a');
      pGrad.addColorStop(0.9, '#757575'); // Damp edge
      pGrad.addColorStop(1, '#e8e8e8');   // Dry asphalt transition
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.rx * 1.35, p.ry * 1.35, 0, 0, Math.PI * 2);
      ctx.fill();
    });

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1, 1);
    this.cache.set(key, texture);
    return texture;
  }

  /**
   * Decayed Gothic / Victorian Tenement Building Facade (Reference Image!)
   * Multi-story weathered brick canyon facade with tall gothic arched windows,
   * heavy stone columns, cornices, water runoff streaks, and glowing amber windows.
   */
  createDecayedBrickFacadeTexture(options = {}) {
    const key = `building_facade_${JSON.stringify(options)}`;
    if (this.cache.has(key)) return this.cache.get(key);

    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // 1. Weathered Victorian soot-stained brick base
    ctx.fillStyle = '#32251e';
    ctx.fillRect(0, 0, size, size);

    // Brick rows
    const brickH = 14;
    const brickW = 28;
    for (let y = 0; y < size; y += brickH) {
      const rowOffset = (y / brickH) % 2 === 0 ? 0 : brickW / 2;
      for (let x = -brickW + rowOffset; x < size + brickW; x += brickW) {
        const toneVar = ((x * 13 + y * 7) % 24) - 12;
        ctx.fillStyle = `rgb(${52 + toneVar}, ${38 + toneVar * 0.8}, ${30 + toneVar * 0.6})`;
        ctx.fillRect(x + 1, y + 1, brickW - 2, brickH - 2);
      }
    }

    // 2. Heavy Architectural Columns & Cornices
    const columnCount = 4;
    const colSpacing = size / columnCount;
    for (let c = 0; c < columnCount; c++) {
      const cx = c * colSpacing + 12;
      const colGrad = ctx.createLinearGradient(cx, 0, cx + 24, 0);
      colGrad.addColorStop(0, '#1c1612');
      colGrad.addColorStop(0.5, '#524538');
      colGrad.addColorStop(1, '#221b15');
      ctx.fillStyle = colGrad;
      ctx.fillRect(cx, 0, 24, size);
    }

    // Horizontal heavy stone ledges / cornices
    for (let ly of [80, 180, 280, 380, 480]) {
      const ledgeGrad = ctx.createLinearGradient(0, ly, 0, ly + 16);
      ledgeGrad.addColorStop(0, '#5a4d3f');
      ledgeGrad.addColorStop(0.3, '#3e342a');
      ledgeGrad.addColorStop(1, '#1e1814');
      ctx.fillStyle = ledgeGrad;
      ctx.fillRect(0, ly, size, 16);
    }

    // 3. Tall Arched Gothic Windows (95% pitch dark, broken/boarded up, single subtle amber pane)
    for (let row = 0; row < 4; row++) {
      const wy = 24 + row * 100;
      for (let col = 0; col < 4; col++) {
        const wx = col * colSpacing + 48;
        const ww = 40;
        const wh = 62;

        // Window arch background (pitch black abandoned interior)
        ctx.fillStyle = '#030406';
        ctx.beginPath();
        ctx.arc(wx + ww / 2, wy + ww / 2, ww / 2, Math.PI, 0);
        ctx.lineTo(wx + ww, wy + wh);
        ctx.lineTo(wx, wy + wh);
        ctx.closePath();
        ctx.fill();

        // Weathered stone arch frame / moulding
        ctx.strokeStyle = '#2a241e';
        ctx.lineWidth = 3.5;
        ctx.stroke();

        // Exactly ONE isolated window has a faint, dying incandescent amber glow
        const hasDimLight = (row === 2 && col === 1);
        if (hasDimLight) {
          const winLight = ctx.createRadialGradient(wx + ww / 2, wy + wh / 2, 2, wx + ww / 2, wy + wh / 2, ww * 0.9);
          winLight.addColorStop(0, 'rgba(217, 119, 6, 0.65)');
          winLight.addColorStop(0.5, 'rgba(180, 83, 9, 0.35)');
          winLight.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = winLight;
          ctx.fill();
        }

        // Boarded-up wooden planks on some windows
        if ((row === 0 && col === 3) || (row === 3 && col === 0)) {
          ctx.fillStyle = '#1c150f';
          ctx.fillRect(wx + 2, wy + 16, ww - 4, 8);
          ctx.fillRect(wx + 2, wy + 32, ww - 4, 8);
          ctx.fillRect(wx + 2, wy + 48, ww - 4, 8);
        }

        // Window muntin grid bars
        ctx.strokeStyle = '#120d09';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(wx + ww / 2, wy);
        ctx.lineTo(wx + ww / 2, wy + wh);
        ctx.moveTo(wx, wy + wh / 2);
        ctx.lineTo(wx + ww, wy + wh / 2);
        ctx.stroke();
      }
    }

    // 4. Rain & Soot Drainage Runoff Streaks (Streaking down from ledges)
    ctx.strokeStyle = 'rgba(12, 10, 8, 0.65)';
    ctx.lineWidth = 2;
    for (let s = 0; s < 25; s++) {
      const sx = Math.random() * size;
      const sy = Math.random() * size;
      const slen = 30 + Math.random() * 80;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + (Math.random() - 0.5) * 6, sy + slen);
      ctx.stroke();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(1, 2);
    this.cache.set(key, texture);
    return texture;
  }

  /**
   * Cracked Concrete Sidewalk & Curb Texture
   */
  createCurbMouldingTexture(options = {}) {
    const key = `curb_${options.biome || 'concrete'}`;
    if (this.cache.has(key)) return this.cache.get(key);

    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Weathered dark concrete base
    ctx.fillStyle = '#22282e';
    ctx.fillRect(0, 0, size, size);

    // Concrete slabs and expansion joints
    ctx.strokeStyle = '#101418';
    ctx.lineWidth = 4;
    for (let y = 0; y < size; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }

    // Grime & rain streaks
    const grime = ctx.createLinearGradient(0, size * 0.7, 0, size);
    grime.addColorStop(0, 'rgba(0,0,0,0)');
    grime.addColorStop(1, 'rgba(10,14,18,0.7)');
    ctx.fillStyle = grime;
    ctx.fillRect(0, size * 0.7, size, size * 0.3);

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    this.cache.set(key, texture);
    return texture;
  }

  /**
   * Weathered Rusted Metal & Corrugated Iron Texture
   */
  createRustedMetalTexture() {
    const key = 'rusted_metal';
    if (this.cache.has(key)) return this.cache.get(key);

    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Dark iron base
    ctx.fillStyle = '#282c30';
    ctx.fillRect(0, 0, size, size);

    // Corrugated vertical ribs
    for (let x = 0; x < size; x += 24) {
      const ribGrad = ctx.createLinearGradient(x, 0, x + 24, 0);
      ribGrad.addColorStop(0, '#1c1f22');
      ribGrad.addColorStop(0.5, '#40464d');
      ribGrad.addColorStop(1, '#1a1d20');
      ctx.fillStyle = ribGrad;
      ctx.fillRect(x, 0, 24, size);
    }

    // Rust oxidation patches
    for (let i = 0; i < 18; i++) {
      const rx = Math.random() * size;
      const ry = Math.random() * size;
      const rrad = 15 + Math.random() * 35;
      const rGrad = ctx.createRadialGradient(rx, ry, 2, rx, ry, rrad);
      rGrad.addColorStop(0, 'rgba(120, 52, 24, 0.85)');
      rGrad.addColorStop(0.7, 'rgba(80, 32, 14, 0.4)');
      rGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = rGrad;
      ctx.beginPath();
      ctx.arc(rx, ry, rrad, 0, Math.PI * 2);
      ctx.fill();
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    this.cache.set(key, texture);
    return texture;
  }

  /**
   * Cursed Occult Relic Coin Texture (Dark antique bronze/iron with verdigris patina & etched runes)
   */
  createOccultTokenTexture() {
    const key = 'occult_token';
    if (this.cache.has(key)) return this.cache.get(key);

    const size = 256;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Tarnished antique oxidized bronze base
    ctx.fillStyle = '#1c1611';
    ctx.fillRect(0, 0, size, size);

    // Weathered metallic noise
    const imgData = ctx.getImageData(0, 0, size, size);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const n = (Math.random() - 0.5) * 28;
      data[i] = Math.min(255, Math.max(0, 36 + n));
      data[i + 1] = Math.min(255, Math.max(0, 28 + n * 0.8));
      data[i + 2] = Math.min(255, Math.max(0, 20 + n * 0.6));
    }
    ctx.putImageData(imgData, 0, 0);

    // Verdigris oxidation patches
    ctx.fillStyle = 'rgba(28, 54, 44, 0.45)';
    ctx.beginPath();
    ctx.arc(90, 80, 50, 0, Math.PI * 2);
    ctx.arc(175, 160, 45, 0, Math.PI * 2);
    ctx.fill();

    // Outer engraved dark iron rim
    ctx.strokeStyle = '#3d3024';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(128, 128, 112, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#120d09';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(128, 128, 102, 0, Math.PI * 2);
    ctx.arc(128, 128, 64, 0, Math.PI * 2);
    ctx.stroke();

    // Etched ancient occult sigils (dark engraved markings)
    ctx.strokeStyle = '#15100c';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2;
      const x1 = 128 + Math.cos(ang) * 72;
      const y1 = 128 + Math.sin(ang) * 72;
      const x2 = 128 + Math.cos(ang) * 94;
      const y2 = 128 + Math.sin(ang) * 94;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    // Subtle faint ember talisman center core (very restrained nocturnal glow)
    const emberGrad = ctx.createRadialGradient(128, 128, 2, 128, 128, 36);
    emberGrad.addColorStop(0, '#5a422a');
    emberGrad.addColorStop(0.6, '#2d1e14');
    emberGrad.addColorStop(1, 'rgba(18, 13, 9, 0)');
    ctx.fillStyle = emberGrad;
    ctx.beginPath();
    ctx.arc(128, 128, 36, 0, Math.PI * 2);
    ctx.fill();

    // Arcane glyph eye
    ctx.strokeStyle = '#785b3a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(128, 128, 18, 0, Math.PI * 2);
    ctx.stroke();

    const texture = new THREE.CanvasTexture(canvas);
    this.cache.set(key, texture);
    return texture;
  }
}
