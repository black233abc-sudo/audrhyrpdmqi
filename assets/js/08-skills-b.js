"use strict";
/* 角色技能（二）：真希&真依、甚尔、七海冲刺、乌鹭、乙骨。撞击计数触发在 01-triggers.js。 */
/* ================= 真希&真依 =================
   真希为主体（S.balls），真依为第二球（S.clones 中的 isTwin 实体，
   可被攻击/碰撞/弹道命中）。各 150 血；任一倒下，真希满血进入
   天与咒缚（移速 +100%、撞击 +50%），真依留下一把刀。 */
function twinMainOf(e){
  if (!e || e.type !== "makimai") return null;
  return e.twinRole === "maki" ? e : e.twinPartner;
}
function registerTwinHit(main, role){
  if (!main || main.twinAwakened || main.twinResonanceReady) return;
  if (role === "maki") main.twinLastHitMaki = S.time; else main.twinLastHitMai = S.time;
  var other = role === "maki" ? main.twinLastHitMai : main.twinLastHitMaki;
  if (S.time - other <= 1.0){ /* 双子共鸣：两人短时间内先后命中对方 */
    main.twinResonanceReady = true;
    S.stats.twinResonance++;
    sfx("twinResonance");
    addText(main.x, main.y - main.r - 20, "双子共鸣", "#fde68a", 18);
    if (main.twinPartner && main.twinPartner.alive)
      addText(main.twinPartner.x, main.twinPartner.y - main.twinPartner.r - 20, "共鸣", "#fde68a", 16);
    addParticles(main.x, main.y, 16, "#fde68a", 200, 0.45, 4);
    addParticles(main.x, main.y, 10, "#4ade80", 160, 0.45, 3.5);
  }
}
function peekTwinResonance(main){
  return (main && main.twinResonanceReady && !main.twinAwakened) ? 2 : 1;
}
function clearTwinResonance(main){
  if (!main || !main.twinResonanceReady) return;
  main.twinResonanceReady = false;
  main.twinLastHitMaki = -9; main.twinLastHitMai = -9;
  addText(main.x, main.y - main.r - 20, "共鸣翻倍!", "#fde68a", 18);
}
function awakenMaki(maki){
  if (!maki || maki.twinAwakened) return;
  maki.twinAwakened = true;
  var makiHpBefore = maki.hp;
  maki.hp = maki.maxHp; /* 血量回到 150 */
  showHealText(maki, maki.hp - makiHpBefore); /* 觉醒回满飘绿色 +N */
  maki.speedBase = maki.def.speed * 2; /* 移速 +100% */
  maki.hitDmg = maki.def.hit * 1.5; /* 撞击伤害 +50%（基础 12 → 18） */
  maki.twinSweepReady = false; maki.twinDashT = skillCdOf(maki, 2.5, "twinDashT"); /* 进入天与咒缚后，重击每 2.5 秒冲刺一次 */
  maki.twinResonanceReady = false;
  var sp = Math.hypot(maki.vx, maki.vy);
  if (sp > 1){ maki.vx *= maki.speedBase / sp; maki.vy *= maki.speedBase / sp; }
  S.stats.makiAwaken++;
  sfx("twinAwaken");
  S.shake = Math.max(S.shake, 8);
  addParticles(maki.x, maki.y, 42, "#22c55e", 300, 0.7, 5);
  addParticles(maki.x, maki.y, 24, "#bbf7d0", 220, 0.6, 4);
  addParticles(maki.x, maki.y, 16, "#fde68a", 260, 0.55, 4);
  if (!S.headless) S.waves.push({ x:maki.x, y:maki.y, r:14, maxR:130,
    life:0.55, maxLife:0.55, color:"#22c55e" });
  addText(maki.x, maki.y - maki.r - 24, "天与咒缚!", "#4ade80", 22);
  addText(maki.x, maki.y - maki.r - 46, "真依的刀", "#bbf7d0", 16);
}
/* 返回 true 表示真希被真依抵挡救下（不判负）；真依自己倒下返回 false 走正常死亡 */
function handleTwinFatal(target){
  var main = twinMainOf(target);
  if (!main || main.twinAwakened) return false;
  if (target.twinRole === "mai"){
    if (main.alive) awakenMaki(main); /* 真依死后真希回满血进入天与咒缚 */
    return false;
  }
  var mai = main.twinPartner;
  if (!mai || !mai.alive) return false;
  /* 真希先死：真依为她抵挡，然后真依死亡、真希满血天与咒缚 */
  mai.hp = 0; mai.alive = false;
  S.stats.maiBlockDeath++;
  sfx("explode", 0.8);
  addParticles(mai.x, mai.y, 40, "#86efac", 280, 0.8, 5);
  addParticles(mai.x, mai.y, 20, "#ffffff", 200, 0.65, 4);
  if (!S.headless) S.waves.push({ x:mai.x, y:mai.y, r:12, maxR:110,
    life:0.55, maxLife:0.55, color:"#86efac" });
  addText(mai.x, mai.y - mai.r - 20, "真依抵挡!", "#bbf7d0", 20);
  awakenMaki(main);
  return true;
}
function startMakiDash(b, bonus){
  var foe = attackTargetOf(b, 528); /* 冲刺距离内本体优先，本体不在内改冲召唤物 */
  if (!foe.alive) return false;
  if (b.type === "makimai" && bonus == null) maybeCopySkill(b, "makiDash");
  b.twinDashReady = true;
  b.twinDashUntil = S.time + 0.6;
  b.twinDashCopied = bonus != null;
  b.twinDashBonus = bonus != null ? bonus : null;
  b.dashT = Math.max(b.dashT, 0.6);
  var da = Math.atan2(foe.y - b.y, foe.x - b.x);
  b.vx = Math.cos(da) * 880; b.vy = Math.sin(da) * 880; /* 极快速度冲刺到对方身边 */
  b.stuckT = 0; b.stuckX = b.x; b.stuckY = b.y; b.stuckExc = 0;
  S.stats.makiDash++;
  sfx("makiDash");
  addParticles(b.x, b.y, 24, "#22c55e", 260, 0.45, 4.5);
  addParticles(b.x, b.y, 12, "#bbf7d0", 190, 0.4, 3.5);
  addText(b.x, b.y - b.r - 18, "天与咒缚冲刺", "#4ade80", 16);
  return true;
}
/* 游云三段连招排队（撞击两次与每 3 秒时间触发共用，触发时重置 3 秒计时；伤害减半） */
function queueTojiYun(b, foe){
  maybeCopySkill(b, "yun");
  b.yunT = skillCdOf(b, tuneOf(b.def, "yunEvery", 3), "yunT");
  for (var yi=0; yi<3; yi++)
    S.events.push({ at:S.time + 0.14 + yi*0.2, kind:"tojiYun", source:b, foe:foe, idx:yi });
}
/* 天逆鉾触发门控：撞击三次或每 3.5 秒存一次触发，内置 1.5 秒 CD 内不连续触发；
   真正触发时重置 3.5 秒计时并起内置 CD（乙骨复制天逆鉾不走这里） */
function tryStartTojiStab(b){
  if (!b.tojiStabPending || b.tojiStabInnerCd > 0 || b.stabT > 0) return false;
  if (!b.alive || !foeOf(b).alive || S.phase !== "fight" || !canUseSkills(b)) return false;
  var fromColl = !!b.tojiStabFromColl;
  b.tojiStabPending = false; b.tojiStabFromColl = false;
  b.tojiStabInnerCd = skillCdOf(b, tuneOf(b.def, "stabInnerCd", 1.5));
  b.stabCd = skillCdOf(b, tuneOf(b.def, "stabEvery", 3.5), "stabCd");
  if (fromColl) S.stats.tojiCollStab++; else S.stats.tojiTimeStab++;
  return startTojiStab(b);
}
/* 天逆鉾：瞬移到对手身侧，短暂前摇后突刺封技能；触发后的斩击必中、不能空（所有地图，结算见 11-update tojiStab 事件） */
function startTojiStab(b){
  var foe = foeOf(b);
  if (!b.alive || !foe.alive || S.phase !== "fight") return false;
  S.stats.stab++;
  maybeCopySkill(b, "tojiStab");
  addParticles(b.x, b.y, 22, "#cbd5e1", 240, 0.45, 4);
  if (!S.headless) S.waves.push({ x:b.x, y:b.y, r:10, maxR:64,
    life:0.35, maxLife:0.35, color:"#94a3b8" });
  var tpBase = Math.atan2(-foe.vy, -foe.vx);
  if (!isFinite(tpBase)) tpBase = rand(0, Math.PI*2);
  var tpA = tpBase + rand(-0.85, 0.85);
  var tpD = foe.r + b.r + 26;
  b.x = clamp(foe.x + Math.cos(tpA)*tpD, b.r, ARENA - b.r);
  b.y = clamp(foe.y + Math.sin(tpA)*tpD, b.r, ARENA - b.r);
  var stabAng = Math.atan2(foe.y - b.y, foe.x - b.x);
  b.vx = Math.cos(stabAng) * 55; b.vy = Math.sin(stabAng) * 55;
  b.stabT = 0.35; /* 前摇期间近乎静止蓄势 */
  b.stuckT = 0; b.stuckX = b.x; b.stuckY = b.y; b.stuckExc = 0;
  sfx("teleport");
  addParticles(b.x, b.y, 24, "#e2e8f0", 260, 0.45, 4);
  if (!S.headless) S.waves.push({ x:b.x, y:b.y, r:10, maxR:72,
    life:0.38, maxLife:0.38, color:"#e2e8f0" });
  S.events.push({ at:S.time + 0.35, kind:"tojiStab", source:b, foe:foe, ang:stabAng });
  return true;
}
/* 七海冲刺：每 3 秒触发一次，快速朝敌方冲过去（无额外伤害加成，靠贴身撞击打输出）；
   撞墙每次让剩余 CD 减 0.5 秒（见 registerCollisionTrigger），撞人不减 */
function startNanamiDash(b){
  var foe = attackTargetOf(b, 328); /* 冲刺距离 780×0.42≈328 内本体优先，本体不在内改冲召唤物 */
  if (!b.alive || !foe.alive || S.phase !== "fight" || !canMove(b)) return false;
  var da = Math.atan2(foe.y - b.y, foe.x - b.x);
  b.vx = Math.cos(da) * 780; b.vy = Math.sin(da) * 780;
  b.dashT = Math.max(b.dashT, 0.42);
  b.stuckT = 0; b.stuckX = b.x; b.stuckY = b.y; b.stuckExc = 0;
  S.stats.nanamiWallDash++;
  sfx("dashPunch", 0.95);
  addParticles(b.x, b.y, 22, "#eab308", 250, 0.45, 4.5);
  addParticles(b.x, b.y, 12, "#fde68a", 180, 0.4, 3.5);
  if (!S.headless) S.waves.push({ x:b.x, y:b.y, r:10, maxR:66,
    life:0.35, maxLife:0.35, color:"#eab308" });
  addText(b.x, b.y - b.r - 16, "冲刺", "#fde68a", 16);
  return true;
}
function applyMakiDashSlow(def){
  if (!def.alive) return;
  if (controlImmune(def)){ showImmune(def); return; } /* 强化花御免疫减速（击退照常） */
  if (def.type === "toji") return; /* 甚尔免疫减速 */
  def.makiSlowUntil = Math.max(def.makiSlowUntil || 0, S.time + 2); /* 减速 80% 两秒 */
  addText(def.x, def.y - def.r - 18, "减速80%", "#4ade80", 16);
  addParticles(def.x, def.y, 16, "#22c55e", 190, 0.45, 4);
}
/* 天与咒缚重击巨大击退：把对方高速击飞并标记；若被击退撞到墙上，
   再受 10 点伤害，同时真希瞬移到对方身边刀连斩 3 下、每下 3 点
   （撞墙判定在 moveEntity，结算走定时事件，避免移动中重入伤害） */
function makiDashImpact(atk, def, bonus){
  if (!atk.alive || !def.alive || S.phase !== "fight") return;
  if (naoyaImmune(def)){ showImmune(def); return; } /* 15 层直哉免疫击退 */
  var kd = Math.hypot(def.x - atk.x, def.y - atk.y) || 1;
  var kx = (def.x - atk.x) / kd, ky = (def.y - atk.y) / kd;
  def.vx = kx * 1050; def.vy = ky * 1050; /* 巨大击退 */
  applyKnock(def, 0.5); /* 2 级击飞：被打飞期间无法放技能、无法主动移动（强化花御只吃位移） */
  def.makiKnockUntil = S.time + 1.1;
  def.makiKnockSource = atk;
  def.makiKnockBonus = bonus != null ? bonus : null;
  def.stuckT = 0; def.stuckX = def.x; def.stuckY = def.y; def.stuckExc = 0;
  S.shake = Math.max(S.shake, 7);
  addParticles(def.x, def.y, 26, "#4ade80", 320, 0.5, 5);
  addParticles(def.x, def.y, 14, "#bbf7d0", 220, 0.45, 4);
  addText(atk.x, atk.y - atk.r - 18, "巨大击退", "#4ade80", 16);
}
/* 游云横扫的范围部分：敌方召唤物一并吃 8 点（主体伤害走撞击结算） */
function makiSweepSplash(atk, def, bonus){
  S.clones.forEach(function(c){
    if (c.alive && c.side !== atk.side && c.uid !== def.uid &&
        Math.hypot(c.x - def.x, c.y - def.y) < 100 + c.r*0.4){
      var kd = Math.hypot(c.x - atk.x, c.y - atk.y) || 1;
      dealDamage(c, 8, atk, { skill:true, noCount:true, bonus:bonus, color:"#4ade80", quiet:true,
        kx:(c.x - atk.x)/kd, ky:(c.y - atk.y)/kd, kpow:360 });
    }
  });
}
/* 真依构筑子弹：单发 6 点 / 霰弹三发各 3 点共 9 点，可穿透召唤物 */
function fireMaiShots(shooter, foe, shotgun, bonus, mul){
  sfx("maiShot", shotgun ? 1.1 : 0.9);
  var baseA = aimAngle(shooter, foe, 640);
  var offs = shotgun ? [-0.16, 0, 0.16] : [0];
  offs.forEach(function(off){
    S.projectiles.push({ kind:"maiBullet", owner:shooter.side, source:shooter,
      x: shooter.x + Math.cos(baseA + off)*(shooter.r + 8),
      y: shooter.y + Math.sin(baseA + off)*(shooter.r + 8),
      vx: Math.cos(baseA + off)*640, vy: Math.sin(baseA + off)*640,
      r:6, dmg:(shotgun ? 3 : 6) * (mul || 1), life:1.6, hitIds:{},
      shotgun:!!shotgun, copied:bonus != null,
      castBonus: bonus != null ? bonus : null });
  });
  addParticles(shooter.x, shooter.y, shotgun ? 20 : 10, "#86efac", 210, 0.38, 3.5);
}

/* ================= 乌鹭 / 乙骨 ================= */
function teleportBehind(b, foe){
  addParticles(b.x, b.y, 22, "#bae6fd", 220, 0.45, 4.5);
  var fsp = Math.hypot(foe.vx, foe.vy);
  var backA = fsp > 20 ? Math.atan2(-foe.vy, -foe.vx)
                        : Math.atan2(foe.y - b.y, foe.x - b.x);
  var tpDist = foe.r + b.r + 10;
  b.x = clamp(foe.x + Math.cos(backA)*tpDist, b.r, ARENA - b.r);
  b.y = clamp(foe.y + Math.sin(backA)*tpDist, b.r, ARENA - b.r);
  var toFoe = Math.atan2(foe.y - b.y, foe.x - b.x);
  b.vx = Math.cos(toFoe) * b.speedBase * 1.45;
  b.vy = Math.sin(toFoe) * b.speedBase * 1.45;
  b.stuckT = 0; b.stuckX = b.x; b.stuckY = b.y; b.stuckExc = 0;
  addParticles(b.x, b.y, 22, "#f9a8d4", 220, 0.45, 4.5);
  if (!S.headless) S.waves.push({ x:b.x, y:b.y, r:10, maxR:70, life:0.38, maxLife:0.38, color:"#7dd3fc" });
}
/* 影子潜行：瞬移到远离敌方的位置——在四角/四边中点/沿远离方向的候选点里
   挑离敌方最远的一点落点，朝远离敌方方向出影（拉开距离保命/重整） */
function teleportAway(b, foe, fixedFarthest){
  addParticles(b.x, b.y, 24, "#1e2a4a", 220, 0.5, 5);
  addParticles(b.x, b.y, 12, "#818cf8", 160, 0.45, 4);
  var m = b.r + 14;
  var cands = [
    [m, m], [ARENA - m, m], [m, ARENA - m], [ARENA - m, ARENA - m]
  ];
  if (!fixedFarthest){
    cands.push([ARENA/2, m], [ARENA/2, ARENA - m], [m, ARENA/2], [ARENA - m, ARENA/2]);
    var awayA = Math.atan2(b.y - foe.y, b.x - foe.x);
    cands.push([clamp(foe.x + Math.cos(awayA) * 330, m, ARENA - m),
                clamp(foe.y + Math.sin(awayA) * 330, m, ARENA - m)]);
  }
  var best = cands[0], bestD = -1;
  cands.forEach(function(pt){
    var d = Math.hypot(pt[0] - foe.x, pt[1] - foe.y);
    if (d > bestD){ bestD = d; best = pt; }
  });
  b.x = best[0]; b.y = best[1];
  var outA = Math.atan2(b.y - foe.y, b.x - foe.x);
  /* 普通出影方向：远离敌方并带一点切向；死灭回游固定最远角落并朝敌方出影追击 */
  var exitA = fixedFarthest ? Math.atan2(foe.y - b.y, foe.x - b.x)
                            : outA + (b.side === 0 ? 0.55 : -0.55);
  b.vx = Math.cos(exitA) * b.speedBase * 1.25;
  b.vy = Math.sin(exitA) * b.speedBase * 1.25;
  b.stuckT = 0; b.stuckX = b.x; b.stuckY = b.y; b.stuckExc = 0;
  addParticles(b.x, b.y, 24, "#1e2a4a", 220, 0.5, 5);
  addParticles(b.x, b.y, 12, "#818cf8", 160, 0.45, 4);
  if (!S.headless) S.waves.push({ x:b.x, y:b.y, r:10, maxR:70, life:0.38, maxLife:0.38, color:"#6366f1" });
  addText(b.x, b.y - b.r - 16, "影子潜行", "#a5b4fc", 16);
}
/* 薄冰碎：每 3 秒触发一次，捏碎空间范围爆发 14 点并击飞（乌鹭伤害全 +2）；
   每触发 3 次，第 3 次改为全图碎裂：对全图敌方（本体+所有召唤物）造成 32 点并击飞，
   全图布满碎裂裂纹特效。复制时按当次形态原样复制。 */
function uroThinIce(b, foe, bonus, big){
  var dmg = big ? 32 : 14;
  S.stats.thinIce++;
  if (big) S.stats.thinIceBig++;
  sfx("thinIce", big ? 1.35 : 1);
  if (big) sfx("explode", 0.8);
  S.shake = Math.max(S.shake, big ? 12 : 6);
  if (big){
    /* 全图碎裂裂纹：以敌方为中心向全图放射的锯齿裂纹 + 分支，覆盖整个场地 */
    var lines = [];
    for (var li2=0; li2<16; li2++){
      var la2 = (li2 / 16) * Math.PI * 2 + rand(-0.14, 0.14);
      var pts = [{ x:foe.x, y:foe.y }];
      var cx2 = foe.x, cy2 = foe.y, segLen = ARENA * rand(0.16, 0.24);
      for (var sg=0; sg<5; sg++){
        la2 += rand(-0.42, 0.42);
        cx2 += Math.cos(la2) * segLen; cy2 += Math.sin(la2) * segLen;
        pts.push({ x:cx2, y:cy2 });
        if (sg >= 1 && rng() < 0.75){ /* 分支裂纹 */
          var ba2 = la2 + (rng() < 0.5 ? 1 : -1) * rand(0.5, 1.0);
          lines.push([{ x:cx2, y:cy2 },
            { x:cx2 + Math.cos(ba2)*segLen*0.55, y:cy2 + Math.sin(ba2)*segLen*0.55 },
            { x:cx2 + Math.cos(ba2 + rand(-0.5,0.5))*segLen*1.05,
              y:cy2 + Math.sin(ba2 + rand(-0.5,0.5))*segLen*1.05 }]);
        }
      }
      lines.push(pts);
    }
    S.crackFx.push({ t:0.9, maxT:0.9, x:foe.x, y:foe.y, lines:lines });
    addText(ARENA/2, ARENA*0.16, "薄冰碎·全图碎裂", "#bae6fd", 24);
    for (var pi2=0; pi2<7; pi2++)
      addParticles(rand(30, ARENA-30), rand(30, ARENA-30), 16, pi2 % 2 ? "#bae6fd" : "#f9a8d4", 300, 0.6, 4.5);
    if (!S.headless){
      S.waves.push({ x:foe.x, y:foe.y, r:16, maxR:ARENA*0.85, life:0.6, maxLife:0.6, color:"#7dd3fc" });
      S.waves.push({ x:ARENA/2, y:ARENA/2, r:20, maxR:ARENA*0.72, life:0.7, maxLife:0.7, color:"#bae6fd" });
    }
  }
  for (var i=0;i<(big ? 9 : 5);i++){
    S.slashFx.push({ x:foe.x + rand(-26,26), y:foe.y + rand(-26,26),
      ang:i*Math.PI/(big ? 9 : 5) + rand(-0.2,0.2), t:0.34, maxT:0.34, color:"#bae6fd", len:rand(110, big ? 240 : 170) });
  }
  addParticles(foe.x, foe.y, big ? 46 : 30, "#bae6fd", 290, 0.55, 4.5);
  addParticles(foe.x, foe.y, 14, "#f9a8d4", 200, 0.45, 4);
  if (!S.headless && !big) S.waves.push({ x:foe.x, y:foe.y, r:12, maxR:128, life:0.42, maxLife:0.42, color:"#7dd3fc" });
  if (b.type === "uro") maybeCopySkill(b, "thinIce", dmg, big ? 1 : 0);
  var kd = Math.hypot(foe.x - b.x, foe.y - b.y) || 1;
  var iceDealt = dealDamage(foe, dmg, b, { skill:true, noCount:true, bonus:bonus, color:"#7dd3fc", big:true,
    kx:(foe.x-b.x)/kd, ky:(foe.y-b.y)/kd, kpow:big ? 720 : 560 });
  if (S.phase !== "fight") return;
  /* 薄冰碎命中敌方本体，也计入空间折叠的命中次数（每次施放计 1 次，
     被格挡/无敌挡下不计；复制薄冰碎的乙骨不计） */
  if (iceDealt > 0 && b.type === "uro" && b.alive && foe.alive && canUseSkills(b)){
    S.stats.thinIceFold++;
    registerUroHit(b, foe);
    if (S.phase !== "fight") return;
  }
  S.clones.forEach(function(c){
    if (c.alive && c.side !== b.side && c.uid !== foe.uid &&
        (big || Math.hypot(c.x - foe.x, c.y - foe.y) < 135 + c.r*0.4)){
      var ckd = Math.hypot(c.x - foe.x, c.y - foe.y) || 1;
      dealDamage(c, dmg, b, { skill:true, noCount:true, bonus:bonus, color:"#7dd3fc", quiet:true,
        kx:(c.x-foe.x)/ckd, ky:(c.y-foe.y)/ckd, kpow:big ? 620 : 480 });
    }
  });
}
function registerUroHit(b, foe){
  /* 薄冰碎每 3 秒定时触发，命中只给空间折叠计数 */
  /* 空间折叠：开局可用，每命中 4 次瞬移到对方身后 */
  if (countHit(b, "uroFoldHits", 4)){
    S.stats.spaceFold++;
    sfx("spaceFold");
    teleportBehind(b, foe);
    b.foldBoost = true; b.foldBoostDmg = 32; /* 空间折叠撞击 32 点（乌鹭伤害全 +2） */
    maybeCopySkill(b, "spaceFold");
  }
}
/* 天空位移·碎裂：每反弹两次技能触发，朝敌方方向位移、一直位移到地图边缘；
   路径大范围碎裂：整条路径铺碎裂裂纹特效，路径半宽 72 内的敌方本体与召唤物
   各受 15 点并沿位移方向击飞。位移落点在边缘内侧，之后朝场内回弹移动防贴墙卡住。 */
function uroSkyDash(b, foe){
  if (!b.alive || !foe.alive || S.phase !== "fight") return false;
  S.stats.uroSkyDash++;
  sfx("thinIce", 1.2); sfx("spaceFold", 0.9);
  S.shake = Math.max(S.shake, 9);
  var sx = b.x, sy = b.y;
  var ang = Math.atan2(foe.y - sy, foe.x - sx);
  var dx = Math.cos(ang), dy = Math.sin(ang);
  /* 沿方向到地图边缘（球心距墙 b.r）的距离 */
  var tEdge = Infinity;
  if (dx > 1e-6) tEdge = Math.min(tEdge, (ARENA - b.r - sx) / dx);
  else if (dx < -1e-6) tEdge = Math.min(tEdge, (b.r - sx) / dx);
  if (dy > 1e-6) tEdge = Math.min(tEdge, (ARENA - b.r - sy) / dy);
  else if (dy < -1e-6) tEdge = Math.min(tEdge, (b.r - sy) / dy);
  if (!isFinite(tEdge) || tEdge < 0) tEdge = 0;
  var ex = sx + dx * tEdge, ey = sy + dy * tEdge;
  /* 路径碎裂裂纹：沿路径锯齿主裂纹 + 两侧分支，铺满整条路径 */
  var lines = [], mainPts = [], steps = Math.max(4, Math.round(tEdge / 46));
  for (var i=0;i<=steps;i++){
    var tt = tEdge * i / steps, off = (i === 0 || i === steps) ? 0 : rand(-16, 16);
    mainPts.push({ x:sx + dx*tt - dy*off, y:sy + dy*tt + dx*off });
    if (i > 0 && i < steps){
      [-1, 1].forEach(function(sgn){
        if (rng() < 0.8){
          var bl = rand(42, 86);
          lines.push([{ x:sx + dx*tt, y:sy + dy*tt },
            { x:sx + dx*(tt + rand(-14, 22)) - dy*sgn*bl*0.55,
              y:sy + dy*(tt + rand(-14, 22)) + dx*sgn*bl*0.55 },
            { x:sx + dx*(tt + rand(-8, 34)) - dy*sgn*bl,
              y:sy + dy*(tt + rand(-8, 34)) + dx*sgn*bl }]);
        }
      });
    }
  }
  lines.push(mainPts);
  S.crackFx.push({ t:0.85, maxT:0.85, x:(sx+ex)/2, y:(sy+ey)/2, lines:lines, path:true });
  for (var pi=0;pi<=steps;pi++)
    addParticles(sx + dx*tEdge*pi/steps, sy + dy*tEdge*pi/steps, 12,
      pi % 2 ? "#bae6fd" : "#f9a8d4", 280, 0.55, 4.5);
  if (!S.headless){
    S.waves.push({ x:sx, y:sy, r:12, maxR:96, life:0.4, maxLife:0.4, color:"#7dd3fc" });
    S.waves.push({ x:ex, y:ey, r:12, maxR:120, life:0.45, maxLife:0.45, color:"#bae6fd" });
  }
  addText(b.x, b.y - b.r - 18, "天空位移·碎裂", "#bae6fd", 18);
  /* 路径伤害：点到线段距离在半宽 72（+目标半径四成）内各吃 15 点 */
  function pathHit(t){
    var px = t.x - sx, py = t.y - sy;
    var proj = clamp(px*dx + py*dy, 0, tEdge);
    var qx = sx + dx*proj, qy = sy + dy*proj;
    return Math.hypot(t.x - qx, t.y - qy) <= 72 + t.r * 0.4;
  }
  var mainHit = false;
  if (pathHit(foe)){
    var dealt = dealDamage(foe, 15, b, { skill:true, noCount:true, color:"#7dd3fc", big:true,
      kx:dx, ky:dy, kpow:620 });
    if (dealt > 0){ mainHit = true; S.stats.uroSkyDashHit++; }
  }
  if (S.phase === "fight"){
    S.clones.forEach(function(c){
      if (c.alive && c.side !== b.side && c.uid !== foe.uid && pathHit(c))
        dealDamage(c, 15, b, { skill:true, noCount:true, color:"#7dd3fc", quiet:true,
          kx:dx, ky:dy, kpow:520 });
    });
  }
  /* 位移到地图边缘，朝场内方向回弹（带一点切向，避免原路直撞） */
  if (b.alive && S.phase === "fight"){
    b.x = clamp(ex, b.r, ARENA - b.r); b.y = clamp(ey, b.r, ARENA - b.r);
    var inA = Math.atan2(ARENA/2 - b.y, ARENA/2 - b.x) + (b.side === 0 ? 0.45 : -0.45);
    b.vx = Math.cos(inA) * b.speedBase * 1.3;
    b.vy = Math.sin(inA) * b.speedBase * 1.3;
    b.stuckT = 0; b.stuckX = b.x; b.stuckY = b.y; b.stuckExc = 0;
    addParticles(b.x, b.y, 26, "#bae6fd", 260, 0.5, 4.5);
  }
  return mainHit;
}
/* 里香爪击：攻击范围扩大三成（215），每 2.2 秒 7 点；半血常驻每 1.2 秒 9 点（伤害 +2）；
   爪击另外附加敌方最大生命 1% 伤害（两张地图都生效，常驻时同样附加）。
   爪击命中 5 次，里香释放粉色能量炮。 */
function yutaRikaClaw(b, foe){
  var permanent = hpBelow(b, 0.5);
  var dmg = permanent ? 9 : 7;
  S.stats.rikaClaw++;
  b.rikaClawFxT = 0.38;
  sfx("rikaClaw", permanent ? 1.15 : 0.9);
  var baseA = Math.atan2(foe.y - b.y, foe.x - b.x);
  for (var i=-1;i<=1;i++){
    S.slashFx.push({ x:foe.x + Math.cos(baseA + Math.PI/2)*i*22,
      y:foe.y + Math.sin(baseA + Math.PI/2)*i*22,
      ang:baseA + 0.5, t:0.3, maxT:0.3, color:"#f9a8d4", len:118 });
  }
  addParticles(foe.x, foe.y, permanent ? 26 : 16, "#f9a8d4", 250, 0.45, 4.5);
  addParticles(foe.x, foe.y, 10, "#ffffff", 180, 0.4, 3.5);
  if (!S.headless) S.waves.push({ x:b.x, y:b.y, r:b.r, maxR:160, life:0.32, maxLife:0.32, color:"rgba(249,168,212,.8)" });
  maybeCopySkill(b, "rika", dmg);
  var clawDealt = dealDamage(foe, dmg, b, { skill:true, rika:true, summonAtk:true, pctDmgAll:0.01, color:"#f9a8d4", big:permanent }); /* 里香爪击 7/9 点 + 召唤物基础伤害 1 点，另附加 1% 敌方最大生命 */
  if (clawDealt > 0 && b.type === "yuta" && b.alive && S.phase === "fight"){
    b.rikaCannonCount = (b.rikaCannonCount || 0) + 1;
    if (b.rikaCannonCount >= 5){
      b.rikaCannonCount = 0;
      fireRikaCannon(b, foe);
    }
  }
}
/* 里香粉色激光能量炮：像石流的粗版头发炮，持续 1.2 秒共 21 点（20 + 召唤物基础伤害 1 点，6 跳均分），每跳持续击退；
   乙骨残血增伤经 sourceBonus 逐跳结算（见 06-combat yutaDmgBonusPct）。
   开炮时判定格挡/屏障/人偶，整段挡下只消耗一次；里香释放，乙骨不减速。
   periodic 为死灭回游专属的每 8 秒额外一发（与爪击命中 5 次独立计数）。 */
function fireRikaCannon(b, foe, bonus, periodic){
  if (!foe.alive) return;
  S.stats.rikaCannon++;
  if (periodic) S.stats.rikaLaserPeriodic++;
  if (b.type === "yuta" && bonus == null) maybeCopySkill(b, "rikaCannon");
  sfx("hairCannon", 1.2); sfx("zap", 0.8);
  b.rikaClawFxT = 0.55;
  addText(b.x, b.y - b.r - 32, "里香能量炮", "#f9a8d4", 18);
  addParticles(b.x, b.y - b.r*0.8, 26, "#f472b6", 260, 0.55, 5);
  addParticles(b.x, b.y - b.r*0.8, 14, "#fdf2f8", 180, 0.45, 4);
  if (!S.headless) S.waves.push({ x:b.x, y:b.y - b.r*0.6, r:12, maxR:96,
    life:0.42, maxLife:0.42, color:"#f472b6" });
  if (tryBlockSkill(foe, b) || tryGojoBarrier(foe, b) || tryDollBlock(foe, b) || tryYorozuBlock(foe, b)) return;
  S.lasers.push({ source:b, foe:foe, owner:b.side, age:0, dur:1.2, ticksDone:0, maxTicks:6,
    tickInterval:0.2, tickDmg:(tuneOf(b.def, "cannonDmg", 20) + 1) / 6, /* 里香能量炮共 21 点（20 + 召唤物基础伤害 1 点，6 跳均分） */
    bonus: bonus != null ? bonus : null, upgraded:true, rika:true, periodic:!!periodic });
}
function registerYutaHit(b, foe, isRika){
  /* 里香常驻期间每命中 3 次，乙骨获得 3 秒 30% 减伤 */
  if (isRika && hpBelow(b, 0.5)){
    if (countHit(b, "rikaHitCount", 3)){
      b.rikaShieldUntil = S.time + 3;
      S.stats.rikaShield++;
      sfx("barrierUp", 0.9);
      addParticles(b.x, b.y, 20, "#f9a8d4", 180, 0.5, 4);
      addText(b.x, b.y - b.r - 14, "减伤", "#f9a8d4", 16);
    }
  }
  /* 刀斩：每命中 3 次拔刀斩剑气 10 点并击退 */
  if (countHit(b, "swordHits", 3)){
    S.stats.sword++;
    sfx("swordWave");
    fireProjectile(b, "sword", aimAngle(b, foe, 560), 560, tuneOf(b.def, "swordDmg", 10), 10);
  }
  /* 复制释放改为每 3 秒一次，见主球技能计时 */
}

/* 虎杖体术：每 7 秒或者每撞击三次触发，内置 1.5 秒 CD 不会连续触发；
   触发时重置 7 秒计时并清掉撞击存量，冲到身边立刻撞击（伤害 +50%） */
function startYujiDash(b, fromColl){
  var foe = attackTargetOf(b, 324); /* 冲刺距离内本体优先，本体不在内改冲召唤物 */
  if (!b.alive || !foe.alive || S.phase !== "fight" || !canUseSkills(b)) return false;
  if (b.yujiDashInnerCd > 0) return false; /* 内置 CD 中：存着，CD 好了再触发 */
  b.yujiDashInnerCd = skillCdOf(b, 1.5);
  if (fromColl == null) fromColl = !!b.yujiDashPendingFromColl;
  b.yujiDashPending = false; b.yujiDashPendingFromColl = false;
  b.yujiDashT = skillCdOf(b, tuneOf(b.def, "dashCd", 7), "yujiDashT");
  S.stats.dashPunch++;
  if (fromColl) S.stats.yujiCollDash++;
  maybeCopySkill(b, "dashPunch");
  var dashA = Math.atan2(foe.y - b.y, foe.x - b.x);
  b.vx = Math.cos(dashA) * 720; b.vy = Math.sin(dashA) * 720;
  b.dashT = 0.45; b.dashHitReady = true;
  b.stuckT = 0; b.stuckX = b.x; b.stuckY = b.y; b.stuckExc = 0;
  sfx("dashPunch");
  addText(b.x, b.y - b.r - 16, "虎杖体术", "#fb7185", 16);
  addParticles(b.x, b.y, 22, "#fb7185", 240, 0.45, 4.5);
  if (!S.headless) S.waves.push({ x:b.x, y:b.y, r:10, maxR:66, life:0.35, maxLife:0.35, color:"#fb7185" });
  return true;
}
