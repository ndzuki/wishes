import * as THREE from 'three';

// 生成赛博高楼发光窗户网格纹理
export function createBuildingTexture(accentColor = '#00f3ff') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // 深色建筑立面
  ctx.fillStyle = '#090d1a';
  ctx.fillRect(0, 0, 256, 512);

  // 水平结构线
  ctx.fillStyle = '#121a30';
  for (let y = 0; y < 512; y += 32) {
    ctx.fillRect(0, y, 256, 4);
  }

  // 随机点亮的赛博窗格
  const palette = [accentColor, '#ffffff', '#00f3ff', '#ff00aa', '#ffe600'];
  for (let y = 10; y < 500; y += 20) {
    for (let x = 10; x < 246; x += 22) {
      const r = Math.random();
      if (r > 0.38) {
        ctx.fillStyle = r > 0.85 ? accentColor : palette[Math.floor(Math.random() * palette.length)];
        ctx.globalAlpha = 0.25 + Math.random() * 0.72;
        ctx.fillRect(x, y, 14, 10);
      } else {
        ctx.fillStyle = '#0f1629';
        ctx.globalAlpha = 1;
        ctx.fillRect(x, y, 14, 10);
      }
    }
  }
  ctx.globalAlpha = 1;

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 生成湿润赛博都市路面纹理
export function createRoadTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  // 深色沥青底
  ctx.fillStyle = '#0b0e18';
  ctx.fillRect(0, 0, 512, 512);

  // 细微噪点颗粒
  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 14 + Math.floor(Math.random() * 20);
    ctx.fillStyle = `rgb(${v},${v + 4},${v + 12})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // 霓虹双黄/青色中心线
  ctx.fillStyle = '#00f3ff';
  for (let y = 0; y < 512; y += 64) {
    ctx.fillRect(252, y + 10, 8, 34);
  }

  // 两侧赛博光带路沿
  ctx.fillStyle = '#ff00aa';
  ctx.fillRect(14, 0, 6, 512);
  ctx.fillRect(492, 0, 6, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 生成全息赛博广告牌纹理
export function createBillboardTexture(title, subtitle, primary = '#00f3ff', secondary = '#ff00aa') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 512, 256);
  grad.addColorStop(0, '#09081b');
  grad.addColorStop(1, '#18092b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);

  // 霓虹边框
  ctx.strokeStyle = primary;
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, 492, 236);

  // 装饰网格
  ctx.strokeStyle = 'rgba(0, 243, 255, 0.16)';
  ctx.lineWidth = 1;
  for (let x = 20; x < 500; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 10);
    ctx.lineTo(x, 246);
    ctx.stroke();
  }

  // 主标题
  ctx.fillStyle = primary;
  ctx.font = 'bold 58px monospace';
  ctx.textAlign = 'center';
  ctx.shadowColor = primary;
  ctx.shadowBlur = 18;
  ctx.fillText(title, 256, 122);

  // 副标题
  ctx.fillStyle = secondary;
  ctx.font = 'bold 28px monospace';
  ctx.shadowColor = secondary;
  ctx.shadowBlur = 12;
  ctx.fillText(subtitle, 256, 184);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
