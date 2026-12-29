/* ============================================================
 * 05-mats.js — 全局材质表：珐琅配色 × 纹样
 * 色彩：绛红、孔雀青、宝蓝、墨黑、祖母绿、象牙白 六种珐琅 + 纯金
 * ============================================================ */

const FONT_DISPLAY = "'Cinzel', 'ZCOOL XiaoWei', Georgia, 'Noto Serif', serif";

function buildMaterials() {
  const M = {};
  // ---------- 金属 ----------
  M.goldPolished = makeGold('polished', 1.2);
  M.goldSatin = makeGold('satin', 1.15);
  M.goldAntique = makeGold('antique', 1.0);
  M.goldRose = makeGold('rose', 1.05);
  M.goldDark = makeGold('dark', 0.95);

  // ---------- 珐琅：车身 ----------
  // 绛红大马士革（下管、车架主色）
  M.crimsonDamask = makeEnamel({
    tag: 'crimsonDamask',
    colorA: '#8e0b25', colorB: '#450515', shadow: '#1e020a',
    pattern: patDamask, repeat: [1, 1], size: 1024, lw: 4.2, density: 1, normalStrength: 5.5, enamelRough: 0.46,
  });
  // 孔雀青藤蔓（挡泥板、链罩、尾管）
  M.peacockVine = makeEnamel({
    tag: 'peacockVine',
    colorA: '#0e7a8c', colorB: '#043848', shadow: '#01141c',
    pattern: patVine, repeat: [1.5, 1], size: 1024, lw: 4.2, density: 1, normalStrength: 5.5, enamelRough: 0.46,
  });
  // 宝蓝团花格（车架局部、水壶）
  M.royalTrellis = makeEnamel({
    tag: 'royalTrellis',
    colorA: '#1f338a', colorB: '#0c1646', shadow: '#05081c',
    pattern: patTrellis, repeat: [1, 1], size: 512, lw: 4.0, density: 2, normalStrength: 5, enamelRough: 0.46,
  });
  // 墨黑祥云（鞍座、握把、踏板端）
  M.obsidianCloud = makeEnamel({
    tag: 'obsidianCloud',
    colorA: '#1c1a24', colorB: '#0a090f', shadow: '#000000',
    pattern: patCloud, repeat: [1.5, 1], size: 1024, lw: 4.5, density: 1, normalStrength: 4.5, enamelRough: 0.5,
    shading: (ctx, s) => { // 让墨黑底有一点点蓝紫光泽
      const g = ctx.createLinearGradient(0, 0, s, s);
      g.addColorStop(0, 'rgba(70,50,110,0.25)'); g.addColorStop(0.5, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(40,70,110,0.2)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, s, s);
    },
  });
  // 祖母绿鱼鳞（鹈鹕的披羽：翅面、胸前）
  M.emeraldScale = makeEnamel({
    tag: 'emeraldScale',
    colorA: '#0c6c4b', colorB: '#053528', shadow: '#01140e',
    pattern: patScale, repeat: [2, 1.5], size: 512, lw: 4.0, density: 2, normalStrength: 5, enamelRough: 0.48,
  });
  // 象牙白（鹈鹕的头、颈、腹、脸颊）
  M.ivory = new THREE.MeshPhysicalMaterial({
    color: 0xe6d3b3, metalness: 0.0, roughness: 0.46, clearcoat: 0.35, clearcoatRoughness: 0.25,
    sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xffd9a0), envMapIntensity: 0.5,
    normalMap: (() => { // 细密羽纹（轻微）
      const t = canvasTexture(256, 256, (ctx, W, H) => {
        ctx.fillStyle = '#808080'; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = '#a8a8a8'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        for (let r = -1; r < 9; r++) for (let k = -1; k < 9; k++) {
          const cx = (k + (r % 2 ? 0.5 : 0)) * 34, cy = r * 30;
          ctx.beginPath(); ctx.arc(cx, cy, 22, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
        }
      }, { linear: true, repeat: [6, 6] });
      return t;
    })(),
  });
  M.ivory.normalScale = new THREE.Vector2(0.35, 0.35);

  // 鹈鹕：金红鱼鳞披羽（肩部渐变的一层）
  M.flameScale = makeEnamel({
    tag: 'flameScale',
    colorA: '#a8420f', colorB: '#66190a', shadow: '#2e0802',
    pattern: patScale, repeat: [2, 1.5], size: 512, lw: 4.0, density: 2, normalStrength: 5, enamelRough: 0.48,
  });
  // 鹈鹕：紫色小球纹（飞羽末端）
  M.amethystTrellis = makeEnamel({
    tag: 'amethystTrellis',
    colorA: '#4a2082', colorB: '#220d44', shadow: '#0e0420',
    pattern: patTrellis, repeat: [1.5, 1], size: 512, lw: 4.0, density: 2, normalStrength: 5, enamelRough: 0.48,
  });
  // 鹈鹕：橙金喉囊（带小鱼鳞，像金箔压花）
  M.sackOrange = makeEnamel({
    tag: 'sackOrange',
    colorA: '#f59a2a', colorB: '#c85312', shadow: '#6a2204',
    pattern: patScale, repeat: [2, 1.5], size: 512, lw: 4.0, density: 2, normalStrength: 5,
    clearcoat: 0.5, envMapIntensity: 0.9, emissive: '#ff8a20', emissiveIntensity: 0.10, enamelRough: 0.44,
  });
  // 喙：珊瑚金
  M.beakCoral = makeEnamel({
    tag: 'beakCoral',
    colorA: '#f07a30', colorB: '#c2441e', shadow: '#6a1a06',
    pattern: patTrellis, repeat: [1.5, 1], size: 512, lw: 4.0, density: 2, normalStrength: 5,
    clearcoat: 0.5, envMapIntensity: 0.9, emissive: '#ff6a20', emissiveIntensity: 0.06, enamelRough: 0.44,
  });
  // 喙尖钩：墨黑珐琅 + 金
  M.beakTip = makeEnamel({
    tag: 'beakTip',
    colorA: '#251a2e', colorB: '#0e0a14', shadow: '#000000',
    pattern: patDamask, repeat: [1, 1], size: 512, lw: 5, density: 2,
  });

  // ---------- 轮盘 ----------
  const wd = makeWheelDiscTextures(1024);
  M.wheelDisc = new THREE.MeshPhysicalMaterial({
    map: wd.colorTex, alphaMap: wd.alphaTex, transparent: false, alphaTest: 0.5,
    metalness: 1.0, roughness: 0.26, envMapIntensity: 1.25, clearcoat: 0.5, clearcoatRoughness: 0.12,
    side: THREE.DoubleSide,
  });

  // ---------- 宝石 / 水晶 ----------
  M.rubyCrystal = makeCrystal(0xd81a36, 0xff0a28, 0.55);
  M.emeraldCrystal = makeCrystal(0x16c878, 0x0adf5a, 0.4);
  M.sapphireCrystal = makeCrystal(0x2a5fd8, 0x1030df, 0.45);
  M.amberCrystal = makeCrystal(0xffa22a, 0xff7a10, 0.7);
  M.amberCrystal.flatShading = true;
  M.pearl = new THREE.MeshPhysicalMaterial({
    color: 0xfff1dc, metalness: 0.0, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05,
    iridescence: 1.0, iridescenceIOR: 1.6, iridescenceThicknessRange: [180, 520], envMapIntensity: 1.5,
  });
  M.diamond = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, metalness: 0, roughness: 0.02, clearcoat: 1, clearcoatRoughness: 0,
    envMapIntensity: 2.6, iridescence: 1, iridescenceIOR: 1.8, iridescenceThicknessRange: [100, 600], flatShading: true,
  });

  // ---------- 轮胎：墨黑带细纹 ----------
  M.tire = makeEnamel({
    tag: 'tire',
    colorA: '#191620', colorB: '#0a090e', shadow: '#000000',
    pattern: patScale, repeat: [20, 1], size: 256, lw: 3.5, density: 2, normalStrength: 3,
    clearcoat: 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.6,
    line: '#2b2736', plainMetal: true, enamelRough: 0.62, normalScale: 0.7,
  });

  // ---------- 展台 ----------
  M.stageEnamel = makeEnamel({
    tag: 'stageEnamel',
    colorA: '#3a0c1e', colorB: '#15040e', shadow: '#080106',
    pattern: patDamask, repeat: [12, 1], size: 1024, lw: 4.5, density: 1, normalStrength: 5,
    side: THREE.DoubleSide, envMapIntensity: 0.85,
  });
  M.stageGoldTrim = makeEnamel({
    tag: 'stageGoldTrim',
    colorA: '#b88a2e', colorB: '#7a5618', shadow: '#3a2406',
    pattern: patVine, repeat: [3, 1], size: 1024, lw: 6, density: 2,
  });
  const st = makeStageTopTextures();
  // 顶面：用极坐标展开的话贴图会拉伸；这里用平面圆盘 UV（正交投影），贴图直接就是圆盘俯视图
  M.stageTop = new THREE.MeshPhysicalMaterial({
    map: st.colorTex, metalnessMap: st.mrTex, roughnessMap: st.mrTex,
    color: 0x8577a6, // 乘在贴图上：把台面压成更深的紫，让金线跳出来
    metalness: 1.0, roughness: 1.0, clearcoat: 0.18, clearcoatRoughness: 0.3,
    envMapIntensity: 0.5, normalScale: new THREE.Vector2(0.4, 0.4),
  });
  return M;
}
