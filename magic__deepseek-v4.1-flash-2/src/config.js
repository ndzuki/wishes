// 全局可调参数：手感相关的数字集中在这里，方便调参对比。
export const CONFIG = {
  laps: 3,
  racers: 5, // 除玩家外的对手数量

  physics: {
    maxSpeed: 63, // m/s ≈ 227 km/h
    boostSpeed: 78,
    acceleration: 15.5,
    boostAcceleration: 27,
    brakeDecel: 26,
    coastDrag: 2.4,
    offroadDrag: 14,
    maxYawRate: 1.85, // rad/s（低速）
    minYawRate: 0.68, // rad/s（高速）
    yawResponse: 7.5,
    leanMax: 0.62, // 视觉压弯角
    nitroDrain: 0.34, // 每秒消耗（满值 1）
    nitroRegen: 0.055,
    staminaDrain: { punch: 0.14, kick: 0.26 },
    staminaRegen: 0.22,
  },

  combat: {
    punchRange: 3.4,
    kickRange: 4.1,
    punchArc: 1.15, // rad，约 ±66°
    punchDamage: [7, 12],
    kickDamage: [12, 19],
    punchCooldown: 0.42,
    kickCooldown: 0.72,
    hitStun: 0.36,
    knockback: 3.4,
    hitInvuln: 0.34, // 被打中后的短暂无敌帧，防止被围殴时瞬间连扣
    startInvuln: 1.4, // 发车后的短暂保护
    damageToPlayer: 0.55, // 对手打玩家的伤害系数（比玩家打人轻，避免出门暴毙）
  },

  rider: {
    maxHealth: 100,
    radius: 1.15,
    crashTime: 3.1, // 摔车后恢复用时
    respawnHealth: 70,
    respawnInvuln: 2.4,
  },

  race: {
    countdown: 3.6,
    letGoAt: 0.65, // 倒计时末段放行
    finishDelay: 2.6,
    cashPerPlace: [4200, 2600, 1700, 1000, 600, 250],
    takedownBonus: 350,
  },

  camera: {
    fovBase: 62,
    fovSpeed: 24,
    distance: 8.4,
    height: 3.3,
    lookAhead: 7,
  },
};

export const DIFFICULTY = {
  rookie: { key: 'rookie', label: '新手', aiSpeed: 0.9, aiAggro: 0.35, aiSkill: 0.72, copAfter: 5 },
  street: { key: 'street', label: '街头', aiSpeed: 0.97, aiAggro: 0.62, aiSkill: 0.86, copAfter: 3 },
  outlaw: { key: 'outlaw', label: '亡命', aiSpeed: 1.03, aiAggro: 0.9, aiSkill: 0.98, copAfter: 2 },
};
