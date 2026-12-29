"use strict";
/* 新角色技能：羂索 / 由基球 / 花御 / 陀艮 / 日车球。
   时间触发集中在 timeSkill_newchars（10-time-skills.js 调用），
   植物/凰轮/骷髅头/审判的逐帧更新在 stepNewChars（11-update.js 调用），
   命中计数在 registerNewCharHit（06-combat.js 的 dealDamage 调用）。 */

/* ================= 命中计数 ================= */
function registerNewCharHit(source, target, opts){
  if (!source.alive || S.phase !== "fight") return;
  /* 由基球：命中敌方后撞击叠加的移速/伤害效果移除，重新叠加 */
  if (source.type === "yuki" && source.yukiStacks > 0){
    source.yukiStacks = 0;
    addParticles(source.x, source.y, 10, "#f59e0b", 150, 0.35, 3.5);
  }
  /* 鹿紫云：命中敌方后撞墙叠加的移速/伤害效果移除，重新叠加；
     撞击命中先标记待清零，等连击多段全部打完再清（见 settleMainCollision），
     让整段撞击（含连击多撞的几下）都吃到叠加伤害 */
  if (source.type === "kashimo" && source.kashimoStacks > 0 && !(target && target.tenKind)){ /* 打中十影魔虚罗/鄂吐不叠层、也不清撞墙蓄电，只有打中十影本体才叠/清 */
    if (opts && opts.collision){
      source.kashimoChargePendingClear = true;
    } else {
      source.kashimoStacks = 0;
      addParticles(source.x, source.y, 10, "#fde047", 150, 0.35, 3.5);
    }
  }
  /* 羂索小咒灵命中计数在 registerKenjakuCurseHit（每颗单独算，含命中召唤物） */
  /* 陀艮：命中三条鱼后召唤一条鲨鱼 */
  if (opts.dagonFish && source.type === "dagon" && source.dagonAwakened){
    source.dagonFishHits++;
    S.stats.dagonFishHit++;
    if (source.dagonFishHits >= 3){
      source.dagonFishHits = 0;
      summonShark(source);
    }
  }
  if (opts.higurumaSword) S.stats.higurumaSwordHit++;
}

/* 羂索：每一颗小咒灵命中都单独积攒层数（不是按攻击次数算）：
   每命中两颗，下一次发射数量加一（全命中时顺序为 1、1、2、3、4……）；
   累计命中 15 颗极之番·漩涡就绪，真正释放时发射数量重置回 1；
   释放两次漩涡后展开常驻领域。命中敌方本体或其召唤物/分身都算。
   死灭回游专属：羂索攻击范围改为 750——750 内有敌人才释放漩涡；
   攒满时 750 内没有敌人就先就绪等待，不消耗释放次数/领域进度，
   等待期间小咒灵命中不再叠加漩涡进度与发射数量，敌人进入 750 后再释放。
   750 是释放判定，不是漩涡飞出后的索敌距离。 */
function kenjakuCullingAttackRange(b){
  return isCullingMap() && b && b.type === "kenjaku"
    ? tuneOf(b.def, "cullingAttackRange", 750) : 0;
}
function kenjakuNearestEnemyInRange(b, range){
  /* 目标选择：本体在 750 内优先打本体；本体不在内、召唤物在内打最近的召唤物；
     都不在内返回 null（漩涡保持就绪等待，不释放） */
  var target = attackTargetOf(b, range);
  return Math.hypot(target.x - b.x, target.y - b.y) <= range ? target : null;
}
function tryReleaseKenjakuVortex(source, preferredTarget){
  if (!source || source.type !== "kenjaku" || !source.alive ||
      !source.kenjakuVortexReady || S.phase !== "fight") return false;
  var range = kenjakuCullingAttackRange(source);
  var target = preferredTarget && preferredTarget.alive ? preferredTarget : foeOf(source);
  if (range){
    target = kenjakuNearestEnemyInRange(source, range);
    if (!target) return false; /* 750 内没有敌人：保持就绪，不释放、不消耗 */
  }
  if (!target || !target.alive) return false;
  source.kenjakuVortexReady = false;
  source.kenjakuHits = 0;
  source.kenjakuHitProg = 0;
  var inDomain = !!source.kenjakuDomain;
  /* 领域内漩涡伤害 20 起，每释放一次永久 +5（本发按叠加前伤害结算）；
     发射的咒灵数量永久 +1，重置时保留为下限（1 + 永久层数） */
  var vortexDmg = inDomain
    ? tuneOf(source.def, "vortexDmgDomain", 20) + (source.kenjakuPermVortexDmg || 0)
    : tuneOf(source.def, "vortexDmg", 18);
  if (inDomain){
    source.kenjakuPermCurses = (source.kenjakuPermCurses || 0) + 1;
    source.kenjakuPermVortexDmg = (source.kenjakuPermVortexDmg || 0) + 5;
    S.stats.kenjakuDomainVortex++;
    addText(source.x, source.y - source.r - 40,
      "咒灵永久+" + source.kenjakuPermCurses + " 漩涡+" + source.kenjakuPermVortexDmg, "#d8b4fe", 15);
  }
  source.kenjakuCurseCount = 1 + (source.kenjakuPermCurses || 0); /* 叠加的发射数量重置到永久下限 */
  source.kenjakuVortexCount++;
  /* 新宿羂索 Boss 专属：领域展开后每次释放漩涡回复自身最大生命 3%（恰好 3%，不吃回血翻倍） */
  if (inDomain && source.isBoss && source.alive){
    heal(source, source.maxHp * 0.03, { noCullingDouble:true });
    addText(source.x, source.y - source.r - 56, "漩涡回血 3%", "#4ade80", 15);
  }
  fireKenjakuVortex(source, target, null, vortexDmg, inDomain);
  if (source.kenjakuVortexCount >= 2 && !source.kenjakuDomain && S.phase === "fight")
    openKenjakuDomain(source);
  return true;
}
function registerKenjakuCurseHit(source, target){
  if (!source || source.type !== "kenjaku" || !source.alive || S.phase !== "fight") return;
  S.stats.kenjakuCurseHit++;
  if (source.kenjakuVortexReady){
    /* 已就绪等待 750 内敌人：这次命中不再叠进度/发射数量；
       若此时已有敌人在 750 内，立刻释放。 */
    tryReleaseKenjakuVortex(source, target);
    return;
  }
  source.kenjakuHits = (source.kenjakuHits || 0) + 1;
  source.kenjakuHitProg = (source.kenjakuHitProg || 0) + 1;
  if (source.kenjakuHitProg >= 2){
    source.kenjakuHitProg -= 2;
    source.kenjakuCurseCount = (source.kenjakuCurseCount || 1) + 1;
  }
  if (source.kenjakuHits >= 15){
    source.kenjakuHits = 15;
    source.kenjakuVortexReady = true;
    tryReleaseKenjakuVortex(source, target);
  }
}

/* ================= 羂索 ================= */
function fireKenjakuCurses(b, foe, bonus, countOverride, boostOverride){
  if (!foe.alive) return;
  var count = countOverride != null ? countOverride : (b.kenjakuCurseCount || 1);
  /* 领域展开后：小咒灵飞行与索敌速度大幅提升，基本必中（转向率在 11-update 里按 domainBoost 放大） */
  var domainBoost = boostOverride != null ? !!boostOverride
    : (b.type === "kenjaku" && !!b.kenjakuDomain);
  /* 新宿羂索 Boss：小咒灵飞行速度加倍（领域前 430→860、领域后 640→1280）；
     乙骨复制版（bonus 非空）不吃。bossFast 标记让追踪转向率同步翻倍，
     转弯半径不变、必中手感保留（见 11-update） */
  var bossFast = !!(b.isBoss && b.type === "kenjaku" && bonus == null);
  var curseSpd = (domainBoost ? 640 : 430) * (bossFast ? 2 : 1);
  /* 死灭回游羂索本人小咒灵：绕墙追踪——绕过建筑/墙壁追打敌人（转向绕楼角、
     贴楼滑动不消失、撞场边墙反弹继续追，见 05b kenjakuSeekPoint 与 11-update；
     存活 2.6→3.6 秒给绕路留时间）。乙骨复制咒灵不带。 */
  var wallSeek = isCullingMap() && b.type === "kenjaku" && bonus == null;
  S.stats.kenjakuCurse += count;
  if (b.type === "kenjaku" && bonus == null)
    maybeCopySkill(b, "kenjakuCurse", count, domainBoost ? 1 : 0);
  sfx("curseSummon", 0.85);
  /* 小咒灵射程 = 速度×存活时间：本体不在射程内、召唤物在内时改追最近的召唤物 */
  foe = attackTargetOf(b, curseSpd * (wallSeek ? 3.6 : 2.6));
  var baseA = aimAngle(b, foe, curseSpd);
  for (var i=0;i<count;i++){
    var off = count === 1 ? 0 : (i - (count - 1) / 2) * (domainBoost ? 0.16 : 0.24);
    S.projectiles.push({ kind:"kenjakuCurse", owner:b.side, source:b, aimTarget:foe,
      x:b.x + Math.cos(baseA + off)*(b.r + 8), y:b.y + Math.sin(baseA + off)*(b.r + 8),
      vx:Math.cos(baseA + off)*curseSpd, vy:Math.sin(baseA + off)*curseSpd,
      r:9, dmg:tuneOf(b.def, "curseDmg", 3.5), life:wallSeek ? 3.6 : 2.6, hitIds:{},
      domainBoost:domainBoost, wallSeek:wallSeek, bossFast:bossFast,
      copied:bonus != null, castBonus:bonus != null ? bonus : null });
  }
  addParticles(b.x, b.y, 16, "#7c3aed", 200, 0.45, 4.5);
  addParticles(b.x, b.y, 8, "#2e1065", 140, 0.4, 4);
  if (count > 1) addText(b.x, b.y - b.r - 16, "小咒灵×" + count, "#c4b5fd", 15);
}
function fireKenjakuVortex(b, foe, bonus, dmgOverride, pierce){
  if (!foe.alive) return;
  var vortexDmg = dmgOverride != null ? dmgOverride : tuneOf(b.def, "vortexDmg", 18);
  S.stats.kenjakuVortex++;
  if (b.type === "kenjaku" && bonus == null)
    maybeCopySkill(b, "kenjakuVortex", vortexDmg, pierce ? 1 : 0); /* 复制也带本发伤害与穿透 */
  sfx("vortexShot", 1.15); sfx("domain", 0.5);
  S.shake = Math.max(S.shake, 8);
  addText(b.x, b.y - b.r - 22, "极之番·漩涡", "#c4b5fd", 20);
  /* 死灭回游羂索本人漩涡：飞行速度降低三成（460→322），
     穿楼扣建筑最大生命值四分之一；乙骨复制版不带（速度/穿楼照旧）。
     750 攻击范围只管能不能释放（见 tryReleaseKenjakuVortex），不限制飞出后的追踪。 */
  var cullingOwnVortex = isCullingMap() && b.type === "kenjaku" && bonus == null;
  /* 新宿羂索 Boss：漩涡飞行速度加倍（照搬死灭回游的 322→644）；乙骨复制版不吃 */
  var bossFast = !!(b.isBoss && b.type === "kenjaku" && bonus == null);
  var vortexSpd = tuneOf(b.def, "vortexSpeed", 460) *
    (cullingOwnVortex ? tuneOf(b.def, "vortexCullingSpeedMul", 0.7) : 1) *
    (bossFast ? 2 : 1);
  var vang = aimAngle(b, foe, vortexSpd);
  var vortexSizeMul = bonus == null ? bossSkillSizeMul(b) : 1; /* 新宿羂索当 Boss 时漩涡尺寸×3（复制版不带，伤害、CD 不变） */
  S.projectiles.push({ kind:"kenjakuVortex", owner:b.side, source:b, aimTarget:foe,
    x:b.x + Math.cos(vang)*(b.r + 14*vortexSizeMul), y:b.y + Math.sin(vang)*(b.r + 14*vortexSizeMul),
    vx:Math.cos(vang)*vortexSpd, vy:Math.sin(vang)*vortexSpd, r:21*vortexSizeMul, sizeMul:vortexSizeMul,
    dmg:vortexDmg, life:2.6, hitIds:{}, pierce:!!pierce, /* 领域漩涡穿透敌人、不反弹，撞墙消失 */
    pierceBuilding: cullingOwnVortex, bossFast:bossFast,
    buildingDamageFrac: cullingOwnVortex ? 0.25 : 0, buildingHitIds:{},
    copied:bonus != null, castBonus:bonus != null ? bonus : null });
  addParticles(b.x, b.y, 36, "#7c3aed", 290, 0.6, 5);
  addParticles(b.x, b.y, 18, "#1e1b2e", 210, 0.55, 5);
  if (!S.headless) S.waves.push({ x:b.x, y:b.y, r:14, maxR:120, life:0.5, maxLife:0.5, color:"#7c3aed" });
}
function openKenjakuDomain(b){
  b.kenjakuDomain = true;
  b.kenjakuT = Math.min(b.kenjakuT, b.isBoss ? 1.5 : 1); /* 领域后每 1 秒发射一次（羂索 Boss 全程 1.5 秒），当前等待也压到该间隔内 */
  S.stats.kenjakuDomain++;
  sfx("domain", 1.1);
  S.shake = Math.max(S.shake, 10);
  addText(ARENA/2, ARENA*0.16, "领域展开·胎藏遍野", "#c4b5fd", 24);
  addParticles(b.x, b.y, 52, "#7c3aed", 320, 0.75, 5.5);
  addParticles(b.x, b.y, 28, "#2e1065", 230, 0.65, 5);
  if (!S.headless){
    S.waves.push({ x:b.x, y:b.y, r:16, maxR:ARENA*0.8, life:0.65, maxLife:0.65, color:"#7c3aed" });
    S.waves.push({ x:ARENA/2, y:ARENA/2, r:20, maxR:ARENA*0.7, life:0.75, maxLife:0.75, color:"#4c1d95" });
  }
}

/* ================= 由基球 ================= */
function startYukiHeavy(b, bonus){
  var foe = foeOf(b);
  if (!b.alive || !foe.alive || S.phase !== "fight") return false;
  S.stats.yukiHeavy++;
  if (b.type === "yuki" && bonus == null) maybeCopySkill(b, "yukiHeavy");
  b.yukiHeavyReady = true;
  b.yukiHeavyUntil = S.time + 0.75;
  b.yukiHeavyBonus = bonus != null ? bonus : null;
  b.dashT = Math.max(b.dashT, 0.5);
  var da = Math.atan2(foe.y - b.y, foe.x - b.x);
  b.vx = Math.cos(da) * 920; b.vy = Math.sin(da) * 920;
  b.stuckT = 0; b.stuckX = b.x; b.stuckY = b.y; b.stuckExc = 0;
  sfx("dashPunch", 1.15);
  addText(b.x, b.y - b.r - 18, "星之怒·重击", "#fbbf24", 17);
  addParticles(b.x, b.y, 24, "#f59e0b", 270, 0.45, 4.5);
  return true;
}
function markKnockWall(target, source, dmg, kind){
  if (!target || target.isClone) return;
  target.knockWallUntil = S.time + 1.1;
  target.knockWallSource = source;
  target.knockWallDmg = dmg;
  target.knockWallKind = kind;
}
function yukiHeavyImpact(b, foe){
  b.yukiHeavyReady = false; b.yukiHeavyUntil = 0; b.dashT = 0;
  var bonus = b.yukiHeavyBonus != null ? b.yukiHeavyBonus : null;
  b.yukiHeavyBonus = null;
  sfx("explode", 0.8); sfx("hit", 1.25);
  S.shake = Math.max(S.shake, 9);
  addParticles(foe.x, foe.y, 40, "#f59e0b", 330, 0.6, 5.5);
  addParticles(foe.x, foe.y, 20, "#fde68a", 240, 0.5, 4.5);
  if (!S.headless) S.waves.push({ x:foe.x, y:foe.y, r:14, maxR:118, life:0.45, maxLife:0.45, color:"#f59e0b" });
  var comboReady = (b.yukiHeavyHits || 0) >= 2; /* 重击命中两次后增加连招 */
  var kd = Math.hypot(foe.x - b.x, foe.y - b.y) || 1;
  var dealt = dealDamage(foe, tuneOf(b.def, "heavyDmg", 12), b,
    { skill:true, unblockable:true, pctDmg:0.02,
      pctDmgCulling:(b.type === "yuki" && bonus == null) ? 0.024 : 0, /* 死灭回游：最大百分比 2%×1.2=2.4% */
      bonus:bonus, color:"#fbbf24", big:true, /* 星之怒质量重击：物理攻击不可挡；咒术交流会额外敌方最大生命 2%（只算主目标） */
      kx:(foe.x - b.x)/kd, ky:(foe.y - b.y)/kd, kpow:920 }); /* 高额击退 */
  if (dealt > 0){
    S.stats.yukiHeavyHit++;
    b.yukiHeavyHits = (b.yukiHeavyHits || 0) + 1;
    if (foe.alive) markKnockWall(foe, b, 10, "yukiHeavy"); /* 击退撞墙再受 10 血 */
    /* 连招：重击击退后凰轮飞出去（手里没有凰轮时不可发射） */
    if (comboReady && foe.alive && S.phase === "fight") launchGaruda(b, foe, bonus);
  }
  if (S.phase !== "fight") return;
  S.clones.forEach(function(c){
    if (c.alive && c.side !== b.side && c.uid !== foe.uid &&
        Math.hypot(c.x - foe.x, c.y - foe.y) < 96 + c.r*0.4){
      var ckd = Math.hypot(c.x - b.x, c.y - b.y) || 1;
      dealDamage(c, 8, b, { skill:true, noCount:true, bonus:bonus, color:"#fbbf24", quiet:true,
        kx:(c.x - b.x)/ckd, ky:(c.y - b.y)/ckd, kpow:700 });
    }
  });
}
function launchGaruda(b, foe, bonus){
  if (b.garudaState !== "hand" || !b.alive || !foe.alive) return false;
  b.garudaState = "out";
  S.stats.garudaLaunch++;
  sfx("garuda", 1);
  var ga = Math.atan2(foe.y - b.y, foe.x - b.x);
  S.garudas.push({ owner:b.side, source:b, bonus:bonus != null ? bonus : null,
    x:b.x + Math.cos(ga)*(b.r + 14), y:b.y + Math.sin(ga)*(b.r + 14),
    vx:Math.cos(ga)*560, vy:Math.sin(ga)*560, r:16, age:0, hitCd:0, state:"fly", t:0, spin:0,
    /* 血量 30% 以下丢出的凰轮必变黑洞（每次丢出都触发，不受之后回血影响） */
    holeArmed:b.hp <= b.maxHp * 0.3, dashDone:false });
  addText(b.x, b.y - b.r - 34, "凰轮", "#fef3c7", 17);
  addParticles(b.x, b.y, 20, "#f8fafc", 230, 0.45, 4);
  return true;
}
function updateGarudas(dt){
  for (var i=S.garudas.length-1; i>=0; i--){
    var g = S.garudas[i], owner = g.source;
    if (!owner.alive){ S.garudas.splice(i,1); continue; }
    g.age += dt;
    g.spin = (g.spin || 0) + dt * 9; /* 凰轮白色圈旋转（渲染 segPts 依赖 spin，缺失会 NaN 中断整帧绘制） */
    g.hitCd = Math.max(0, g.hitCd - dt);
    var foe = targetOfSide(1 - g.owner, g.x, g.y) || firstMainOfSide(1 - g.owner);
    if (g.state === "hole"){
      /* 黑洞（范围比原来大三成）：吸引半径 299，持续吸引敌人 2 秒，然后一次爆炸，凰轮回手 */
      g.t -= dt;
      var holePullR = 299; /* 230 × 1.3 */
      [foe].concat(S.clones.filter(function(c){ return c.alive && c.side !== g.owner; }))
        .forEach(function(t){
          if (!t.alive || controlImmune(t)) return; /* 强化花御免疫黑洞吸附 */
          var dx = g.x - t.x, dy = g.y - t.y, d = Math.hypot(dx, dy) || 1;
          if (d < holePullR){ t.vx += dx/d * 1500 * dt; t.vy += dy/d * 1500 * dt; }
        });
      /* 黑洞吸中敌人：由基球冲刺到敌人身边重击 10 血（每个黑洞只冲一次，结算在 stepNewChars） */
      if (!g.dashDone && foe.alive && !controlImmune(foe) &&
          Math.hypot(foe.x - g.x, foe.y - g.y) < holePullR){
        g.dashDone = true;
        owner.yukiHoleDashUntil = S.time + 0.7;
        owner.yukiHoleDashHit = false;
        owner.yukiHoleDashBonus = g.bonus != null ? g.bonus : null;
        owner.dashT = Math.max(owner.dashT, 0.5);
        S.stats.yukiHoleDash++;
        sfx("dashPunch", 1.1);
        addText(owner.x, owner.y - owner.r - 18, "黑洞重击", "#fbbf24", 17);
        var hda = Math.atan2(foe.y - owner.y, foe.x - owner.x);
        owner.vx = Math.cos(hda) * 920; owner.vy = Math.sin(hda) * 920;
        owner.stuckT = 0; owner.stuckX = owner.x; owner.stuckY = owner.y; owner.stuckExc = 0;
      }
      if (!S.headless && rng() < 0.9){
        var pa = rng()*Math.PI*2;
        S.particles.push({ x:g.x + Math.cos(pa)*112, y:g.y + Math.sin(pa)*112,
          vx:-Math.cos(pa)*260, vy:-Math.sin(pa)*260, life:0.42, maxLife:0.42,
          color:rng() < 0.5 ? "#1f2937" : "#f59e0b", size:rand(3,5.5) });
      }
      if (g.t <= 0){
        S.stats.blackHoleBoom++;
        sfx("explode", 1.2); sfx("blackHole", 0.8);
        S.shake = Math.max(S.shake, 12);
        addParticles(g.x, g.y, 56, "#111827", 360, 0.7, 6);
        addParticles(g.x, g.y, 34, "#f59e0b", 300, 0.6, 5);
        if (!S.headless) S.waves.push({ x:g.x, y:g.y, r:16, maxR:195, life:0.55, maxLife:0.55, color:"#f59e0b" });
        if (foe.alive && Math.hypot(foe.x - g.x, foe.y - g.y) < 166 + foe.r*0.4){ /* 爆炸半径 128 × 1.3 */
          var bkd = Math.hypot(foe.x - g.x, foe.y - g.y) || 1;
          dealDamage(foe, 18, owner, { skill:true, bonus:g.bonus, color:"#fbbf24", big:true,
            kx:(foe.x - g.x)/bkd, ky:(foe.y - g.y)/bkd, kpow:760 });
          if (S.phase !== "fight") return false;
        }
        S.clones.forEach(function(c){
          if (c.alive && c.side !== g.owner && c.uid !== foe.uid &&
              Math.hypot(c.x - g.x, c.y - g.y) < 153 + c.r*0.4) /* 118 × 1.3 */
            dealDamage(c, 12, owner, { skill:true, noCount:true, bonus:g.bonus, color:"#fbbf24", quiet:true });
        });
        owner.garudaState = "hand"; /* 爆炸结束后凰轮回到手里 */
        S.stats.garudaReturn++;
        S.garudas.splice(i,1);
        if (S.phase !== "fight") return false;
      }
      continue;
    }
    /* 血量 30% 以下丢出凰轮必变黑洞；凰轮在外时血量跌到 30% 以下同样变黑洞 */
    if ((g.holeArmed || owner.hp <= owner.maxHp * 0.3) && g.age > 0.6){
      g.state = "hole"; g.t = 2; g.vx = 0; g.vy = 0; owner.garudaState = "blackHole";
      S.stats.blackHole++;
      sfx("blackHole");
      S.shake = Math.max(S.shake, 8);
      addText(g.x, g.y - 34, "黑洞", "#fbbf24", 22);
      addParticles(g.x, g.y, 44, "#111827", 300, 0.65, 5.5);
      if (!S.headless) S.waves.push({ x:g.x, y:g.y, r:12, maxR:169, life:0.5, maxLife:0.5, color:"#111827" });
      continue;
    }
    /* 弹射一段时间后逐渐朝主人靠拢，保证能命中主人回到手里 */
    if (g.age > 2.2){
      var steer = Math.min(3.2, 0.7 + (g.age - 2.2) * 0.8);
      var wantA = Math.atan2(owner.y - g.y, owner.x - g.x);
      var curA = Math.atan2(g.vy, g.vx), dA = wantA - curA;
      while (dA > Math.PI) dA -= Math.PI*2;
      while (dA < -Math.PI) dA += Math.PI*2;
      var turn = clamp(dA, -steer*dt, steer*dt);
      g.vx = Math.cos(curA + turn) * 560; g.vy = Math.sin(curA + turn) * 560;
    }
    g.x += g.vx * dt; g.y += g.vy * dt;
    if (g.x < g.r){ g.x = g.r; g.vx = Math.abs(g.vx); sfx("garuda", 0.45); }
    if (g.x > ARENA - g.r){ g.x = ARENA - g.r; g.vx = -Math.abs(g.vx); sfx("garuda", 0.45); }
    if (g.y < g.r){ g.y = g.r; g.vy = Math.abs(g.vy); sfx("garuda", 0.45); }
    if (g.y > ARENA - g.r){ g.y = ARENA - g.r; g.vy = -Math.abs(g.vy); sfx("garuda", 0.45); }
    /* 死灭回游：九十九凰轮穿楼（不停、不扣楼血，穿楼时溅灰尘）；复制凰轮撞楼反弹 */
    if (S.buildings && S.buildings.length){
      var garudaPierce = owner.type === "yuki" && g.bonus == null;
      for (var gbi=0; gbi<S.buildings.length; gbi++){
        var gbld = S.buildings[gbi];
        if (!gbld.alive) continue;
        var gpush = buildingCirclePush(g.x, g.y, g.r, gbld);
        if (!gpush) continue;
        if (garudaPierce){
          if (!S.headless && rng() < 0.6)
            S.particles.push({ x:g.x, y:g.y, vx:rand(-70,70), vy:rand(-70,70),
              life:0.4, maxLife:0.4, color:"#9ca3af", size:rand(3,5) });
        } else {
          var gvn = g.vx*gpush.nx + g.vy*gpush.ny;
          g.x = gpush.x; g.y = gpush.y;
          if (gvn < 0){ g.vx -= 2*gvn*gpush.nx; g.vy -= 2*gvn*gpush.ny; }
          sfx("garuda", 0.5);
        }
        break;
      }
    }
    if (!S.headless && rng() < 0.75)
      S.particles.push({ x:g.x, y:g.y, vx:rand(-26,26), vy:rand(-26,26),
        life:0.34, maxLife:0.34, color:"#f8fafc", size:rand(2.4,4.2) });
    /* 命中敌方：高额击退 + 伤害（同一趟可多次命中，0.9 秒间隔） */
    if (foe.alive && g.hitCd <= 0 && Math.hypot(foe.x - g.x, foe.y - g.y) < foe.r + g.r + 4){
      g.hitCd = skillCdOf(owner, 0.9);
      S.stats.garudaHit++;
      sfx("hit", 1.15);
      S.shake = Math.max(S.shake, 7);
      addParticles(foe.x, foe.y, 30, "#fef3c7", 300, 0.55, 5);
      var gkd = Math.hypot(foe.x - g.x, foe.y - g.y) || 1;
      var gDealt = dealDamage(foe, tuneOf(owner.def, "garudaDmg", 10), owner,
        { skill:true, unblockable:true, summonAtk:true, pctDmg:0.01,
          pctDmgCulling:(owner.type === "yuki" && g.bonus == null) ? 0.012 : 0, /* 死灭回游：1%×1.2=1.2% */
          bonus:g.bonus, color:"#fef3c7", big:true, /* 凰轮命中咒术交流会额外敌方最大生命 1% */
          kx:(foe.x - g.x)/gkd, ky:(foe.y - g.y)/gkd, kpow:860 });
      if (gDealt > 0 && foe.alive) markKnockWall(foe, owner, 10, "garuda");
      if (S.phase !== "fight") return false;
    }
    /* 命中主人：回到手里 */
    if (g.age > 0.55 && Math.hypot(owner.x - g.x, owner.y - g.y) < owner.r + g.r + 6){
      owner.garudaState = "hand";
      S.stats.garudaReturn++;
      sfx("garuda", 0.8);
      addText(owner.x, owner.y - owner.r - 16, "凰轮回手", "#fef3c7", 15);
      addParticles(owner.x, owner.y, 16, "#f8fafc", 190, 0.4, 4);
      S.garudas.splice(i,1);
    }
  }
  return true;
}

/* ================= 花御 ================= */
function hanamiPlantBatch(b, bonus){
  var foe = foeOf(b);
  /* 强化后种花效果不消失：种子照常种下、4 秒后发芽射尖刺，激光是附加的（见下方） */
  if (b.type === "hanami" && bonus == null) maybeCopySkill(b, "hanamiSeed");
  S.stats.hanamiSeed += 3;
  sfx("hanamiSeed", 0.8);
  var patch = { total:0, done:false, cap:(b.type === "hanami" && bonus == null && isCullingMap()) ? 100 : tuneOf(b.def, "flowerDmg", 40) }; /* 死灭回游一片花打满 100 才消失 */
  for (var i=0;i<3;i++){
    var a = (i / 3) * Math.PI*2 + rand(-0.4, 0.4), d = rand(38, 62);
    S.plants.push({ kind:"seed", owner:b.side, source:b, bonus:bonus != null ? bonus : null,
      x:clamp(b.x + Math.cos(a)*d, 16, ARENA - 16),
      y:clamp(b.y + Math.sin(a)*d, 16, ARENA - 16),
      age:0, growT:4, shootT:rand(0.3, 0.9), patch:patch, sway:rand(0, 6.28) });
  }
  addParticles(b.x, b.y, 18, "#65a30d", 180, 0.5, 4);
  /* 强化激光已拆成独立 CD（3 秒，不吃除激光外技能的 -0.8 秒），见 timeSkill_newchars 花御段 */
}
/* 场上已发芽的花数量（种子不算）：强化激光按此加成 */
function hanamiFlowerCount(side){
  var n = 0;
  S.plants.forEach(function(pl){ if (pl.owner === side && pl.kind === "flower") n++; });
  return n;
}
function hanamiTreeSeed(b, bonus){
  if (b.type === "hanami" && bonus == null) maybeCopySkill(b, "hanamiTree");
  S.stats.hanamiTree++;
  sfx("hanamiSeed", 0.65);
  var a = rand(0, Math.PI*2);
  S.plants.push({ kind:"treeSeed", owner:b.side, source:b, bonus:bonus != null ? bonus : null,
    x:clamp(b.x + Math.cos(a)*44, 18, ARENA - 18),
    y:clamp(b.y + Math.sin(a)*44, 18, ARENA - 18),
    bindRadius:(b.type === "hanami" && bonus == null && isCullingMap()) ? 44 : 22, /* 死灭回游树禁锢半径翻倍 */
    age:0, growT:5, vx:0, vy:0, shootT:0, patch:null, sway:rand(0, 6.28) });
  addParticles(b.x, b.y, 14, "#365314", 160, 0.5, 4);
}
/* 花御强化黄色激光（附加于种花）：基础持续 1.5 秒、共 20 点；
   场上每有一朵已发芽的花，激光伤害 +5%、持续时间 +0.1 秒（释放时锁定花数）。
   跳数按持续时间约每 0.3 秒一跳取整，总伤害均分到每一跳，保证加成全额打满。
   死灭回游专属：激光可穿透建筑（楼挡不住、不扣楼血，见 09-skills-c updateLasers）。 */
function fireHanamiLaser(b, foe, bonus){
  if (!foe.alive) return;
  S.stats.hanamiLaser++;
  if (b.type === "hanami" && bonus == null) maybeCopySkill(b, "hanamiLaser");
  sfx("hairCannon", 1.05); sfx("zap", 0.6);
  addParticles(b.x, b.y, 24, "#facc15", 240, 0.5, 4.5);
  var flowers = hanamiFlowerCount(b.side);
  S.stats.hanamiLaserFlowerMax = Math.max(S.stats.hanamiLaserFlowerMax || 0, flowers);
  addText(b.x, b.y - b.r - 18, flowers > 0 ? "花×" + flowers + "·激光+" + (flowers * 5) + "%" : "附加激光", "#fde047", 16);
  if (tryBlockSkill(foe, b) || tryGojoBarrier(foe, b) || tryDollBlock(foe, b) || tryYorozuBlock(foe, b)) return;
  var laserDmg = tuneOf(b.def, "laserDmg", 20) * (1 + flowers * 0.05);
  var laserDur = tuneOf(b.def, "laserDur", 1.5) + flowers * 0.1;
  var laserTicks = Math.max(5, Math.round(laserDur / 0.3));
  S.lasers.push({ source:b, foe:foe, owner:b.side, age:0, dur:laserDur, ticksDone:0, maxTicks:laserTicks,
    tickInterval:laserDur / laserTicks, tickDmg:laserDmg / laserTicks, hanamiFlowers:flowers,
    bonus:bonus != null ? bonus : null, upgraded:false, hanami:true });
}
function startHanamiField(b){
  b.hanamiFieldUsed = true;
  b.hanamiFieldUntil = S.time + 3;
  S.stats.hanamiField++;
  sfx("hanamiField");
  S.shake = Math.max(S.shake, 7);
  /* 吸收周围的花（种子与花），树种子/树保留 */
  var absorbed = 0;
  S.plants = S.plants.filter(function(pl){
    if (pl.owner === b.side && (pl.kind === "seed" || pl.kind === "flower")){
      absorbed++;
      addParticles(pl.x, pl.y, 12, "#b91c1c", 170, 0.45, 4);
      return false;
    }
    return true;
  });
  addText(b.x, b.y - b.r - 24, "花田·无敌", "#a3e635", 20);
  addParticles(b.x, b.y, 48, "#65a30d", 300, 0.7, 5.5);
  addParticles(b.x, b.y, 30, "#b91c1c", 240, 0.65, 5);
  if (!S.headless) S.waves.push({ x:b.x, y:b.y, r:16, maxR:150, life:0.6, maxLife:0.6, color:"#65a30d" });
  return absorbed;
}
/* 花田结束：向四周发射五枚树种，飞散后 1 秒生根（触碰禁锢 2 秒，同普通树） */
function hanamiFieldEndSeeds(b){
  if (!b.alive || S.phase !== "fight") return;
  S.stats.hanamiFieldSeeds += 5;
  S.stats.hanamiTree += 5;
  sfx("hanamiSeed", 1.05);
  addText(b.x, b.y - b.r - 36, "树种×5", "#a3e635", 17);
  var baseA = rand(0, Math.PI*2);
  for (var i=0;i<5;i++){
    var a = baseA + i * Math.PI*2/5;
    S.plants.push({ kind:"treeSeed", owner:b.side, source:b, bonus:null,
      x:b.x, y:b.y, age:0, growT:1, shootT:0, patch:null, sway:rand(0, 6.28),
      bindRadius:isCullingMap() ? 44 : 22,
      vx:Math.cos(a)*175, vy:Math.sin(a)*175, fieldSeed:true });
    addParticles(b.x + Math.cos(a)*26, b.y + Math.sin(a)*26, 8, "#65a30d", 170, 0.45, 4);
  }
}
function updatePlants(dt){
  for (var i=S.plants.length-1; i>=0; i--){
    var pl = S.plants[i], src = pl.source;
    if (!src.alive){ S.plants.splice(i,1); continue; }
    pl.age += dt;
    if (pl.kind === "treeSeed" && (pl.vx || pl.vy)){
      /* 花田结束发射的树种：向四周飞散、减速停下，1 秒后生根 */
      pl.x = clamp(pl.x + pl.vx * dt, 18, ARENA - 18);
      pl.y = clamp(pl.y + pl.vy * dt, 18, ARENA - 18);
      var decay = Math.pow(0.06, dt);
      pl.vx *= decay; pl.vy *= decay;
      if (Math.hypot(pl.vx, pl.vy) < 6){ pl.vx = 0; pl.vy = 0; }
    }
    var foe = targetOfSide(1 - pl.owner, pl.x, pl.y) || firstMainOfSide(1 - pl.owner);
    if (pl.kind === "seed" && pl.age >= 4){
      pl.kind = "flower"; pl.age = 0;
      S.stats.hanamiFlower++;
      sfx("hanamiSeed", 0.9);
      addParticles(pl.x, pl.y, 18, "#b91c1c", 190, 0.5, 4.5);
      addParticles(pl.x, pl.y, 10, "#65a30d", 150, 0.45, 4);
    } else if (pl.kind === "treeSeed" && pl.age >= (pl.growT || 5)){ /* 普通树种 5 秒生根，花田树种 1 秒生根 */
      pl.kind = "tree"; pl.age = 0;
      sfx("hanamiSeed", 1);
      addParticles(pl.x, pl.y, 24, "#365314", 220, 0.55, 5);
      addText(pl.x, pl.y - 34, "生根", "#a3e635", 15);
    }
    if (pl.kind === "flower"){
      if (pl.patch && pl.patch.total >= (pl.patch.cap || tuneOf(src.def, "flowerDmg", 40))){ /* 一片花打满上限后消失（死灭回游 100） */
        if (!pl.patch.done){ pl.patch.done = true; S.stats.hanamiPatchDone++; }
        addParticles(pl.x, pl.y, 14, "#991b1b", 160, 0.45, 4);
        S.plants.splice(i,1);
        continue;
      }
      if (pl.age > 16 && !(pl.patch && pl.patch.cap >= 100)){ S.plants.splice(i,1); continue; } /* 长期打不满的花自然凋谢；死灭回游打满 100 才消失、不凋谢 */
      pl.shootT -= dt;
      if (pl.shootT <= 0 && foe.alive){
        pl.shootT = skillCdOf(src, 0.85);
        S.stats.hanamiThorn++;
        sfx("spit", 0.55);
        /* 尖刺射程 430×2.2=946（以花的位置算）：本体不在内、召唤物在内时改射召唤物 */
        var thornTarget = attackTargetAt(pl.x, pl.y, pl.owner, 946);
        var ta = aimAngle(pl, thornTarget, 430);
        S.projectiles.push({ kind:"thorn", owner:pl.owner, source:src, aimTarget:thornTarget,
          x:pl.x, y:pl.y - 8, vx:Math.cos(ta)*430, vy:Math.sin(ta)*430,
          r:5, dmg:2, life:2.2, hitIds:{}, patch:pl.patch,
          copied:pl.bonus != null, castBonus:pl.bonus });
      }
    } else if (pl.kind === "tree"){
      if (pl.age > 20){ S.plants.splice(i,1); continue; }
      if (foe.alive && Math.hypot(foe.x - pl.x, foe.y - pl.y) < foe.r + (pl.bindRadius || 22)){ /* 死灭回游禁锢半径 44 */
        /* 敌人触碰生根的树：禁锢 2 秒，树消耗掉 */
        S.plants.splice(i,1);
        sfx("hanamiBind");
        addParticles(foe.x, foe.y, 30, "#365314", 260, 0.55, 5);
        addParticles(foe.x, foe.y, 16, "#a3e635", 200, 0.5, 4.5);
        if (tryBlockSkill(foe, src) || tryGojoBarrier(foe, src) || tryDollBlock(foe, src) || tryYorozuBlock(foe, src)) continue;
        if (controlImmune(foe)){ showImmune(foe); continue; }
        if (foe.type === "hakari" && S.time < foe.jackpotUntil) continue;
        applyRoot(foe, 2); /* 禁锢 2 秒：无法移动、可以正常释放技能 */
        foe.hanamiBoundUntil = S.time + 2;
        src.hanamiComboBindUntil = foe.hanamiBoundUntil;
        src.hanamiComboDone = false;
        S.stats.hanamiBind++;
        addText(foe.x, foe.y - foe.r - 20, "禁锢", "#a3e635", 19);
        if (!S.headless) S.waves.push({ x:foe.x, y:foe.y, r:12, maxR:96, life:0.45, maxLife:0.45, color:"#65a30d" });
      }
    }
  }
  return true;
}

/* ================= 陀艮 ================= */
function awakenDagon(b){
  b.dagonAwakened = true;
  b.baseR = 23;
  b.r = clamp(23 * (b.scale || 1), 5, 150);
  b.x = clamp(b.x, b.r, ARENA - b.r);
  b.y = clamp(b.y, b.r, ARENA - b.r);
  b.dagonFishT = 0.5 * cdMulOf(b); /* 死灭回游陀艮 CD ×1.1（其他地图 ×1） */
  /* 所有地图：吸收满 5 个骷髅头开领域时，场上其余的骷髅头自动消失
     （镜像局对方陀艮未觉醒时靠自己的生成计时再刷新的骷髅头） */
  S.stats.dagonSkullsCleared += S.skulls.length;
  S.skulls.length = 0;
  S.stats.dagonAwaken++;
  S.stats.dagonAwakenTime = S.time;
  sfx("domain", 1.05); sfx("dagonAwaken");
  S.shake = Math.max(S.shake, 10);
  addText(ARENA/2, ARENA*0.16, "领域展开·蕩蕴平线", "#7dd3fc", 24);
  addParticles(b.x, b.y, 54, "#38bdf8", 330, 0.75, 5.5);
  addParticles(b.x, b.y, 30, "#0c4a6e", 240, 0.65, 5);
  if (!S.headless){
    S.waves.push({ x:b.x, y:b.y, r:16, maxR:ARENA*0.8, life:0.65, maxLife:0.65, color:"#38bdf8" });
    S.waves.push({ x:ARENA/2, y:ARENA/2, r:20, maxR:ARENA*0.7, life:0.75, maxLife:0.75, color:"#0369a1" });
  }
}
function updateSkulls(dt){
  for (var i=S.skulls.length-1; i>=0; i--){
    var sk = S.skulls[i];
    sk.spin += dt * 2.2;
    /* 吸附范围是夏油杰咒灵球（144）的两倍：288；
       死灭回游专属：吸收骷髅头吸附范围翻倍 288→576（拉力衰减距离同步翻倍） */
    var eater = null, eaterD = 1e9;
    S.balls.forEach(function(b){
      if (b.alive && b.type === "dagon" && !b.dagonAwakened){
        var d = Math.hypot(b.x - sk.x, b.y - sk.y);
        if (d < eaterD){ eaterD = d; eater = b; }
      }
    });
    var skullRange = isCullingMap() ? 576 : 288;
    if (eater && eaterD < skullRange && eaterD > 1){
      var pull = 120 * (1 - eaterD / (skullRange * 330 / 288)) + 26;
      sk.x += (eater.x - sk.x) / eaterD * pull * dt;
      sk.y += (eater.y - sk.y) / eaterD * pull * dt;
    }
    if (eater && Math.hypot(eater.x - sk.x, eater.y - sk.y) < eater.r + sk.r){
      S.skulls.splice(i,1);
      eater.dagonSkulls++;
      S.stats.dagonSkull++;
      sfx("orbEat", 0.9);
      addParticles(eater.x, eater.y, 20, "#e7e5e4", 210, 0.5, 4.5);
      addText(eater.x, eater.y - eater.r - 16, "骷髅头 " + eater.dagonSkulls + "/5", "#e7e5e4", 16);
      if (eater.dagonSkulls >= 5 && !eater.dagonAwakened){
        awakenDagon(eater); /* 开领域清掉其余骷髅头，本帧不再遍历已清空的列表 */
        return true;
      }
    }
  }
  return true;
}
function fireDagonFish(b, foe, bonus){
  if (!foe.alive) return;
  S.stats.dagonFish++;
  if (b.type === "dagon" && bonus == null) maybeCopySkill(b, "dagonFish");
  /* 从地图边缘往敌人位置发射一条鱼 */
  var edge = Math.floor(rng() * 4), fx, fy;
  if (edge === 0){ fx = rand(24, ARENA - 24); fy = 16; }
  else if (edge === 1){ fx = rand(24, ARENA - 24); fy = ARENA - 16; }
  else if (edge === 2){ fx = 16; fy = rand(24, ARENA - 24); }
  else { fx = ARENA - 16; fy = rand(24, ARENA - 24); }
  var fa = Math.atan2(foe.y - fy, foe.x - fx);
  S.projectiles.push({ kind:"fish", owner:b.side, source:b,
    x:fx, y:fy, vx:Math.cos(fa)*470, vy:Math.sin(fa)*470,
    r:8, dmg:tuneOf(b.def, "fishDmg", 3), life:2.6, hitIds:{},
    pierceBuilding: b.type === "dagon" && bonus == null, /* 死灭回游：领域小鱼穿建筑（复制鱼不穿） */
    copied:bonus != null, castBonus:bonus != null ? bonus : null });
  addParticles(fx, fy, 12, "#38bdf8", 190, 0.42, 4);
  sfx("dagonFish", 0.5);
}
function summonShark(b, bonus){
  /* 鲨鱼数量没有上限：领域越久，命中鱼攒出的鲨鱼越多 */
  if (b.type === "dagon" && bonus == null) maybeCopySkill(b, "dagonShark");
  S.stats.dagonShark++;
  var c = baseEntity("dagon", b.side);
  c.isClone = true; c.isShark = true; c.ownerRef = b;
  c.copiedSummon = bonus != null; /* 乙骨复制鲨鱼不吃死灭回游陀艮 CD ×1.1（见 cdMulOf） */
  c.maxHp = tuneOf(b.def, "sharkHp", 27.5) * MAP_HP_MUL; c.hp = c.maxHp; /* 鲨鱼血量 27.5（17.5+10；咒术交流会按地图倍率 82.5） */
  c.baseR = 17; c.r = 17; c.hitDmg = 0; c.speedBase = 218;
  c.sharkDashT = 1.1 * cdMulOf(c); c.sharkBiteCd = 0; c.sharkDashUntil = 0;
  if (bonus != null) c.dmgBonus = bonus;
  var a = rand(0, Math.PI*2);
  c.x = clamp(b.x + Math.cos(a)*(b.r + c.r + 16), c.r, ARENA - c.r);
  c.y = clamp(b.y + Math.sin(a)*(b.r + c.r + 16), c.r, ARENA - c.r);
  var foe = foeOf(b), va = Math.atan2(foe.y - c.y, foe.x - c.x);
  c.vx = Math.cos(va) * c.speedBase; c.vy = Math.sin(va) * c.speedBase;
  S.clones.push(c);
  sfx("dagonAwaken", 0.8);
  addParticles(c.x, c.y, 30, "#38bdf8", 260, 0.55, 5);
  addText(c.x, c.y - c.r - 16, "鲨鱼", "#7dd3fc", 18);
  if (!S.headless) S.waves.push({ x:c.x, y:c.y, r:10, maxR:88, life:0.42, maxLife:0.42, color:"#38bdf8" });
  return c;
}
/* 海浪：5 秒内被三只不同的鲨鱼咬中时触发，地图掀起海浪，
   敌方本体与召唤物各受 30 血并巨额击退，CD 8 秒 */
function triggerDagonWave(owner, foe, bonus){
  owner.dagonWaveCdUntil = S.time + skillCdOf(owner, 8);
  owner.dagonBiteLog = [];
  S.stats.dagonWave++;
  sfx("domain", 1.15); sfx("dagonAwaken", 0.9);
  S.shake = Math.max(S.shake, 13);
  addText(ARENA/2, ARENA*0.16, "海浪!", "#7dd3fc", 30);
  if (!S.headless){
    S.waves.push({ x:owner.x, y:owner.y, r:20, maxR:ARENA*1.05, life:0.8, maxLife:0.8, color:"#38bdf8" });
    S.waves.push({ x:ARENA/2, y:ARENA/2, r:16, maxR:ARENA*0.85, life:0.7, maxLife:0.7, color:"#0369a1" });
    for (var wi=0; wi<70; wi++)
      S.particles.push({ x:rand(10, ARENA-10), y:rand(10, ARENA-10),
        vx:rand(-70,70), vy:rand(-260,-120), life:rand(0.4,0.75), maxLife:0.75,
        color:wi % 3 ? "#38bdf8" : "#e0f2fe", size:rand(3,6) });
  }
  var waveDmg = tuneOf(owner.def, "waveDmg", 30);
  var wk = Math.hypot(foe.x - owner.x, foe.y - owner.y) || 1;
  var kx = (foe.x - owner.x)/wk, ky = (foe.y - owner.y)/wk;
  var waveMains = enemyMains(owner.side).filter(function(m){ return m.alive; });
  if (!waveMains.length && foe.alive) waveMains = [foe];
  for (var wmi=0; wmi<waveMains.length; wmi++){
    dealDamage(waveMains[wmi], waveDmg, owner, { skill:true, bonus:bonus, color:"#7dd3fc", big:true,
      kx:kx, ky:ky, kpow:1500 }); /* 巨额击退；海浪打全部敌方主球 */
    if (S.phase !== "fight") return false;
  }
  S.clones.forEach(function(c){
    if (c.alive && c.side !== owner.side && c.uid !== foe.uid)
      dealDamage(c, waveDmg, owner, { skill:true, noCount:true, bonus:bonus, color:"#7dd3fc", quiet:true,
        kx:kx, ky:ky, kpow:1250 });
  });
  return S.phase === "fight";
}
/* 鲨鱼逐帧：徘徊追敌、冲刺、咬住敌人后陀艮立即冲向敌人重击 */
function updateShark(c, dt, foe){
  var owner = ownerMainOf(c);
  c.sharkBiteCd = Math.max(0, c.sharkBiteCd - dt);
  if (canMove(c) && foe.alive){
    var dx = foe.x - c.x, dy = foe.y - c.y, dist = Math.hypot(dx, dy) || 1;
    var wantA = Math.atan2(dy, dx);
    if (S.time < c.sharkDashUntil){
      c.vx = Math.cos(wantA) * 780; c.vy = Math.sin(wantA) * 780;
      if (!S.headless && rng() < 0.8)
        S.particles.push({ x:c.x, y:c.y, vx:-c.vx*0.14, vy:-c.vy*0.14,
          life:0.32, maxLife:0.32, color:"#7dd3fc", size:rand(2.6,4.6) });
    } else {
      c.sharkDashT -= dt;
      if (c.sharkDashT <= 0 && dist > 70){
        c.sharkDashT = skillCdOf(c, 2.2);
        c.sharkDashUntil = S.time + 0.42;
        sfx("dashPunch", 0.75);
        addParticles(c.x, c.y, 16, "#38bdf8", 220, 0.42, 4.5);
      } else {
        var wob = Math.sin(S.time * 3.4 + c.uid * 1.9) * 0.5 * clamp(dist / 180, 0, 1);
        var curA = Math.atan2(c.vy, c.vx), dA = (wantA + wob) - curA;
        while (dA > Math.PI) dA -= Math.PI*2;
        while (dA < -Math.PI) dA += Math.PI*2;
        var turn = clamp(dA, -2.3*dt, 2.3*dt);
        var spd = Math.hypot(c.vx, c.vy) || c.speedBase;
        c.vx = Math.cos(curA + turn) * spd;
        c.vy = Math.sin(curA + turn) * spd;
      }
    }
    /* 咬住敌人：6 血 + 禁锢 1 秒，陀艮立即冲向敌人重击 */
    if (c.sharkBiteCd <= 0 && dist < foe.r + c.r + 12){
      c.sharkBiteCd = skillCdOf(c, 3);
      c.sharkDashUntil = 0;
      S.stats.dagonSharkBite++;
      sfx("dogBite", 1.15); sfx("hit", 1);
      addParticles(foe.x, foe.y, 28, "#38bdf8", 290, 0.55, 5);
      addText(foe.x, foe.y - foe.r - 20, "鲨鱼咬住!", "#7dd3fc", 18);
      var biteImmune = controlImmune(foe);
      var biteDealt = dealDamage(foe, 6, c, { skill:true, noCount:true, bonus:c.dmgBonus, color:"#38bdf8", big:true });
      if (biteDealt > 0 && S.phase === "fight" && foe.alive){
        /* 海浪计数：5 秒内三只不同的鲨鱼咬中（同一只重复咬不重复计数），CD 8 秒 */
        owner.dagonBiteLog = (owner.dagonBiteLog || []).filter(function(e){ return S.time - e.t <= 5; });
        if (!owner.dagonBiteLog.some(function(e){ return e.uid === c.uid; }))
          owner.dagonBiteLog.push({ t:S.time, uid:c.uid });
        if (owner.dagonBiteLog.length >= 3 && S.time >= (owner.dagonWaveCdUntil || 0)){
          if (triggerDagonWave(owner, foe, c.dmgBonus) === false) return false;
        }
        if (biteImmune) showImmune(foe);
        else if (!(foe.type === "hakari" && S.time < foe.jackpotUntil)) applyRoot(foe, 1); /* 鲨鱼咬住禁锢 1 秒 */
        if (owner.alive && owner.type === "dagon" && owner.dagonAwakened){
          owner.dagonDashUntil = S.time + 0.7;
          owner.dagonDashHit = false;
          owner.dashT = Math.max(owner.dashT, 0.5);
          S.stats.dagonHeavy++;
          sfx("dashPunch", 1.1);
          addText(owner.x, owner.y - owner.r - 18, "陀艮重击", "#7dd3fc", 17);
          var oa = Math.atan2(foe.y - owner.y, foe.x - owner.x);
          owner.vx = Math.cos(oa) * 840; owner.vy = Math.sin(oa) * 840;
          owner.stuckT = 0; owner.stuckX = owner.x; owner.stuckY = owner.y; owner.stuckExc = 0;
        }
      }
      if (S.phase !== "fight") return false;
    }
  }
  moveEntity(c, dt);
  return true;
}

/* ================= 日车球 ================= */
function checkHigurumaThreshold(b){
  var thresholds = [0.8, 0.6, 0.4, 0.2];
  while (b.higurumaThresholdIdx < 4 &&
         b.hp <= b.maxHp * thresholds[b.higurumaThresholdIdx]){
    b.higurumaThresholdIdx++;
    b.higurumaJudgeQueue = (b.higurumaJudgeQueue || 0) + 1;
    b.higurumaPendingJudge = true;
  }
}
function higurumaHammer(b, foe, bonus){
  b.hammerSwingUntil = S.time + 0.34;
  S.stats.higurumaHammer++;
  if (b.type === "higuruma" && bonus == null) maybeCopySkill(b, "higurumaHammer");
  var sword = !!b.higurumaSword; /* 处刑者之剑完全替换木槌：挥击、音效、伤害都只剩剑这一把武器 */
  sfx(sword ? "swordWave" : "gavel", sword ? 1.1 : 0.9);
  var range = sword ? 112 : Math.min(230, tuneOf(b.def, "hammerRange", 78) * Math.pow(2, b.higurumaHammerLv || 0));
  var dmg = sword ? Math.max(1, foe.maxHp * 0.22) /* 处刑者之剑：敌方最大生命值的 22% */
                  : Math.min(40, tuneOf(b.def, "hammerDmg", 5) * Math.pow(2, b.higurumaHammerLv || 0));
  var ha = Math.atan2(foe.y - b.y, foe.x - b.x);
  S.slashFx.push({ x:b.x + Math.cos(ha)*range*0.55, y:b.y + Math.sin(ha)*range*0.55,
    ang:ha + 0.8, t:0.28, maxT:0.28, color:sword ? "#fde68a" : "#d6a94f", len:range*1.15 });
  addParticles(b.x, b.y, 12, sword ? "#fde68a" : "#d6a94f", 190, 0.4, 4);
  if (foe.alive && Math.hypot(foe.x - b.x, foe.y - b.y) < range + foe.r){
    var kd = Math.hypot(foe.x - b.x, foe.y - b.y) || 1;
    var dealt = dealDamage(foe, dmg, b,
      { skill:true, unblockable:true, bonus:bonus, higurumaSword:sword, color:sword ? "#fde68a" : "#fbbf24", big:sword, /* 木槌/处刑剑物理挥击不可挡 */
        kx:(foe.x - b.x)/kd, ky:(foe.y - b.y)/kd, kpow:sword ? 380 : 260 });
    if (dealt > 0 && !sword) S.stats.higurumaHammerHit++;
    if (S.phase !== "fight") return false;
  }
  S.clones.forEach(function(c){
    if (c.alive && c.side !== b.side && c.uid !== foe.uid &&
        Math.hypot(c.x - b.x, c.y - b.y) < range + c.r*0.4)
      dealDamage(c, sword ? Math.max(1, c.maxHp * 0.22) : dmg, b,
        { skill:true, noCount:true, bonus:bonus, color:"#fbbf24", quiet:true });
  });
  return true;
}
function startJudge(b){
  var foe = foeOf(b);
  if (!b.alive || !foe.alive || S.phase !== "fight" || S.judge) return false;
  b.higurumaJudgeQueue = Math.max(0, (b.higurumaJudgeQueue || 1) - 1);
  b.higurumaPendingJudge = b.higurumaJudgeQueue > 0;
  S.judge = { source:b, foe:foe, t:2.4, total:2.4, verdict:null,
              chance:b.higurumaGuiltyChance };
  S.stats.higurumaJudge++;
  sfx("domain", 1.05); sfx("judge");
  S.shake = Math.max(S.shake, 9);
  /* 双方放在地图两侧用木栅栏围住，无法移动、不能用技能 */
  b.x = ARENA * 0.22; b.y = ARENA / 2;
  foe.x = ARENA * 0.78; foe.y = ARENA / 2;
  [b, foe].forEach(function(e){
    e.vx = 0; e.vy = 0;
    e.freezeUntil = Math.max(e.freezeUntil, S.time + 2.4);
    e.silenceUntil = Math.max(e.silenceUntil || 0, S.time + 2.4);
    e.stuckT = 0; e.stuckX = e.x; e.stuckY = e.y; e.stuckExc = 0;
    addParticles(e.x, e.y, 30, "#eab308", 260, 0.6, 5);
  });
  addText(ARENA/2, ARENA*0.14, "领域展开·诛伏赐死", "#fde68a", 24);
  if (!S.headless) S.waves.push({ x:ARENA/2, y:ARENA/2, r:18, maxR:ARENA*0.72, life:0.65, maxLife:0.65, color:"#eab308" });
  return true;
}
function updateJudge(dt){
  var j = S.judge;
  if (!j) return true;
  var b = j.source, foe = j.foe;
  if (!b.alive || !foe.alive){ S.judge = null; return true; }
  j.t -= dt;
  var elapsed = j.total - j.t;
  if (j.verdict === null && elapsed >= 1.5){
    j.verdict = rng() < j.chance ? "guilty" : "innocent";
    sfx("gavel", 1.3);
    S.shake = Math.max(S.shake, 8);
    addText(ARENA/2, ARENA*0.3, j.verdict === "guilty" ? "有罪!" : "无罪",
      j.verdict === "guilty" ? "#f87171" : "#a3e635", 34);
    addParticles(ARENA/2, ARENA/2 - 30, 40, j.verdict === "guilty" ? "#dc2626" : "#65a30d", 300, 0.65, 5.5);
  }
  if (j.t <= 0){
    var guilty = j.verdict === "guilty";
    S.judge = null;
    S.judgeFx = null; /* 判定结束：中间审判者（处刑者）特效立刻消失，不残留 */
    b.higurumaJudgeNextAt = S.time + 0.8;
    if (guilty){
      b.higurumaSword = true;
      b.higurumaJudgeQueue = 0; b.higurumaPendingJudge = false;
      S.stats.higurumaGuilty++;
      addText(b.x, b.y - b.r - 26, "处刑者之剑", "#fde68a", 21);
      addParticles(b.x, b.y, 44, "#fde68a", 320, 0.7, 5.5);
      sfx("swordWave", 1.2);
    } else {
      b.higurumaHammerLv = (b.higurumaHammerLv || 0) + 1; /* 木槌变大：伤害翻倍、范围翻倍 */
      b.higurumaGuiltyChance = Math.min(1, b.higurumaGuiltyChance + 0.2); /* 下次有罪概率 +20% */
      S.stats.higurumaInnocent++;
      addText(b.x, b.y - b.r - 26, "木槌变大×" + Math.pow(2, b.higurumaHammerLv), "#fbbf24", 19);
      addParticles(b.x, b.y, 36, "#d6a94f", 290, 0.65, 5);
      sfx("gavel", 1.1);
    }
    [b, foe].forEach(function(e){
      var ca = Math.atan2(ARENA/2 - e.y, ARENA/2 - e.x) + (e.side === 0 ? 0.4 : -0.4);
      e.vx = Math.cos(ca) * e.speedBase;
      e.vy = Math.sin(ca) * e.speedBase;
      e.stuckT = 0; e.stuckX = e.x; e.stuckY = e.y; e.stuckExc = 0;
    });
  }
  return true;
}

/* ================= 里梅 ================= */
function ensureUraumeNeeds(b){
  if (!b) return;
  if (b.uraumeDetonateNeed == null) b.uraumeDetonateNeed = tuneOf(b.def, "detonateNeed", 15);
  if (b.uraumeStormNeed == null) b.uraumeStormNeed = tuneOf(b.def, "stormNeed", 30);
  b.uraumeDetonateNeed = Math.max(1, b.uraumeDetonateNeed);
  b.uraumeStormNeed = Math.max(1, b.uraumeStormNeed);
}
/* 给里梅生成冰锥：引爆立刻 +3；攒满 10 枚且能放技能时立刻融合成巨大冰锥，
   被眩晕/禁用技能时先留在环绕队列里，恢复后由时间触发补融合。 */
function addUraumeCones(b, n, foe, quiet){
  if (!b || !b.alive || S.phase !== "fight") return 0;
  if (!b.uraumeCones) b.uraumeCones = [];
  var addN = Math.max(0, n || 0);
  for (var i=0;i<addN;i++){
    b.uraumeCones.push({ a:rand(0, Math.PI*2) });
    S.stats.uraumeCone++;
  }
  if (addN > 0 && !quiet){
    addText(b.x, b.y - b.r - 20, "冰锥+" + addN, "#bae6fd", 17);
    addParticles(b.x, b.y - b.r, 18, "#bae6fd", 190, 0.45, 3.8);
    addParticles(b.x, b.y, 10, "#38bdf8", 150, 0.4, 3.4);
  }
  var giantEvery = tuneOf(b.def, "giantEvery", 10);
  while (b.uraumeCones.length >= giantEvery && foe && foe.alive && canUseSkills(b)){
    b.uraumeCones.splice(0, giantEvery);
    castGiantIceCone(b, foe);
    if (S.phase !== "fight") break;
  }
  return addN;
}
/* 巨大冰锥命中：引爆与霜凪所需层数永久各 -1（最低 1），
   在本次巨锥叠加 7 层印记之前结算，本次叠层按新需求判定。 */
function reduceUraumeNeeds(b){
  if (!b || !b.alive) return;
  ensureUraumeNeeds(b);
  var cut = tuneOf(b.def, "giantNeedCut", 1);
  var oldDetonate = b.uraumeDetonateNeed, oldStorm = b.uraumeStormNeed;
  b.uraumeDetonateNeed = Math.max(1, b.uraumeDetonateNeed - cut);
  b.uraumeStormNeed = Math.max(1, b.uraumeStormNeed - cut);
  if (b.uraumeDetonateNeed !== oldDetonate || b.uraumeStormNeed !== oldStorm){
    S.stats.uraumeNeedCut++;
    addText(b.x, b.y - b.r - 38,
      "引爆" + b.uraumeDetonateNeed + "层·霜凪" + b.uraumeStormNeed + "层", "#7dd3fc", 15);
    addParticles(b.x, b.y, 14, "#7dd3fc", 170, 0.42, 3.6);
  }
}
/* 冰瀑引爆：敌方当前生命值 5% + 0.1×印记层数（当前生命值，不是最大生命值；
   死灭回游里梅本人叠层增伤改为原来的 1.2 倍：每层 0.1→0.12，5% 当前生命部分不变，
   乙骨复制引爆不带）；
   每次引爆马上给里梅生成 3 枚冰锥（攒满 10 枚照常融合成巨大冰锥） */
function uraumeDetonate(b, foe, stacks){
  if (!foe.alive || foe.hp <= 0) return 0;
  var perStack = (isCullingMap() && b.type === "uraume") ? 0.12 : 0.1;
  var dmg = foe.hp * 0.05 + perStack * stacks;
  S.stats.uraumeDetonate++;
  sfx("thinIce", 0.9);
  addText(foe.x, foe.y - foe.r - 22, "冰瀑引爆×" + stacks, "#7dd3fc", 18);
  addParticles(foe.x, foe.y, 34, "#bae6fd", 300, 0.55, 5);
  addParticles(foe.x, foe.y, 18, "#38bdf8", 220, 0.45, 4);
  if (!S.headless){
    /* 冰炸开特效：冰晶碎片向四周崩飞 + 裂纹冰环（渲染见 13-render-arena iceBursts） */
    S.iceBursts.push({ x:foe.x, y:foe.y, t:0.55, maxT:0.55, seed:rng()*Math.PI*2, stacks:stacks });
    S.waves.push({ x:foe.x, y:foe.y, r:12, maxR:118, life:0.42, maxLife:0.42, color:"#38bdf8" });
    S.waves.push({ x:foe.x, y:foe.y, r:6, maxR:76, life:0.34, maxLife:0.34, color:"#e0f2fe" });
  }
  S.shake = Math.max(S.shake, 6);
  var detonateCones = tuneOf(b.def, "detonateCones", 3);
  S.stats.uraumeDetonateCones += addUraumeCones(b, detonateCones, foe);
  if (S.phase !== "fight" || !foe.alive) return 0;
  return dealDamage(foe, dmg, b, { skill:true, noCount:true, color:"#7dd3fc", big:true });
}
/* 大招霜凪：向敌人方向吹出锥形风暴，冰冻 2 秒（眩晕级）+ 15 血；锥内召唤物一并吃伤害 */
function castFrostStorm(b, foe, bonus){
  if (!b.alive || !foe.alive || S.phase !== "fight") return false;
  if (b.type === "uraume" && bonus == null) maybeCopySkill(b, "iceStorm");
  S.stats.uraumeStorm++;
  var range = tuneOf(b.def, "stormRange", 530), half = 0.62; /* 霜凪范围翻倍：265→530 */
  /* 本体不在霜凪射程内、召唤物在内时，锥形风暴改朝最近的召唤物吹（锥内都吃） */
  foe = attackTargetOf(b, range);
  var ang = Math.atan2(foe.y - b.y, foe.x - b.x);
  sfx("thinIce", 1.15); sfx("freeze", 0.9);
  S.shake = Math.max(S.shake, 8);
  addText(b.x, b.y - b.r - 24, "霜凪!", "#bae6fd", 24);
  if (!S.headless) S.iceStorms.push({ x:b.x, y:b.y, ang:ang, range:range, half:half, t:0.6, maxT:0.6, owner:b.side });
  for (var i=0;i<46;i++){
    var pa = ang + rand(-half, half), pd = rand(30, range);
    S.particles.push({ x:b.x + Math.cos(pa)*pd*0.35, y:b.y + Math.sin(pa)*pd*0.35,
      vx:Math.cos(pa)*rand(320, 560), vy:Math.sin(pa)*rand(320, 560),
      life:rand(0.3, 0.6), maxLife:0.6, color:i % 3 ? "#bae6fd" : "#f0f9ff", size:rand(2.6, 5.2) });
  }
  function inCone(e){
    var dx = e.x - b.x, dy = e.y - b.y, d = Math.hypot(dx, dy);
    if (d > range + e.r) return false;
    var diff = Math.atan2(dy, dx) - ang;
    while (diff > Math.PI) diff -= Math.PI*2;
    while (diff < -Math.PI) diff += Math.PI*2;
    return Math.abs(diff) < half + Math.atan2(e.r, Math.max(40, d));
  }
  var stormDmg = tuneOf(b.def, "stormDmg", 15);
  if (inCone(foe)){
    var dealt = dealDamage(foe, stormDmg, b, { skill:true, noCount:true, bonus:bonus != null ? bonus : null,
      color:"#bae6fd", big:true, kx:Math.cos(ang), ky:Math.sin(ang), kpow:260 });
    if (dealt > 0){
      S.stats.uraumeStormHit++;
      if (foe.alive && applyIceFreeze(foe, 2)){ /* 冰冻 2 秒：无法移动、无法释放技能；单独冰冻特效，不用眩晕黄框 */
        S.stats.uraumeFreeze++;
        addText(foe.x, foe.y - foe.r - 20, "冰冻", "#bae6fd", 19);
        addParticles(foe.x, foe.y, 30, "#e0f2fe", 240, 0.6, 4.5);
      }
    }
  }
  if (S.phase === "fight"){
    S.clones.forEach(function(c){
      if (c.alive && c.side !== b.side && c.uid !== foe.uid && inCone(c))
        dealDamage(c, stormDmg, b, { skill:true, noCount:true, bonus:bonus != null ? bonus : null,
          color:"#bae6fd", quiet:true });
    });
  }
  return true;
}
/* 冰锥命中叠冰瀑：印记叠在敌方身上（敌方本体；本体已倒下续战时叠在续战主体身上），
   引爆不会消除印记总层数；引爆/霜凪各有独立进度，攒满当前所需层数就触发并扣掉进度。
   初始引爆需 15 层、霜凪需 30 层，巨锥命中会永久降低两者需求（见 reduceUraumeNeeds）。
   count 为一次叠加层数（巨锥一次叠 7 层，逐层判定、跨过需求照常引爆/霜凪） */
function registerIceMark(b, foeHit, count, allowCopy){
  if (!b || (b.type !== "uraume" && !allowCopy) || !b.alive || !foeHit.alive || S.phase !== "fight") return;
  var foe = (foeHit && foeHit.alive && !foeHit.isClone) ? foeHit : foeOf(b); /* 印记叠在实际被打中的主球身上 */
  if (!foe || !foe.alive) return;
  ensureUraumeNeeds(b);
  foe.iceDetonateProg = foe.iceDetonateProg || 0;
  foe.iceStormProg = foe.iceStormProg || 0;
  var n = count == null ? 1 : count;
  for (var mi=0; mi<n; mi++){
    if (S.phase !== "fight" || !b.alive || !foe.alive || foe.hp <= 0) return;
    foe.iceMarkStacks = (foe.iceMarkStacks || 0) + 1;
    foe.iceDetonateProg++;
    foe.iceStormProg++;
    var stacks = foe.iceMarkStacks;
    while (foe.iceDetonateProg >= b.uraumeDetonateNeed &&
           S.phase === "fight" && b.alive && foe.alive && foe.hp > 0){
      foe.iceDetonateProg -= b.uraumeDetonateNeed;
      uraumeDetonate(b, foe, stacks);
    }
    if (S.phase !== "fight" || !b.alive || !foe.alive || foe.hp <= 0) return;
    while (foe.iceStormProg >= b.uraumeStormNeed &&
           S.phase === "fight" && b.alive && foe.alive && foe.hp > 0){
      foe.iceStormProg -= b.uraumeStormNeed;
      castFrostStorm(b, foe);
    }
  }
}
/* 巨大冰锥：身上攒满 10 枚冰锥时直接融合成一个巨锥，从天而降打击敌人（锁定敌方位置坠落；
   死灭回游里从天而降穿楼，楼在中间也挡不住、不扣楼血），
   25 血 + 叠 7 层冰瀑印记 + 减速 80% 持续 2 秒；减速期间冰锥攻击范围扩大（185→340，见 timeSkill）；
   每命中一次，引爆与霜凪所需层数永久各 -1（最低 1，本次 7 层按新需求结算） */
function castGiantIceCone(b, foe, bonus){
  if (!b.alive || !foe.alive || S.phase !== "fight") return false;
  if (b.type === "uraume" && bonus == null) maybeCopySkill(b, "iceGiant");
  S.stats.uraumeGiant++;
  sfx("giantIce");
  addText(b.x, b.y - b.r - 22, "巨大冰锥!", "#bae6fd", 21);
  addParticles(b.x, b.y, 34, "#bae6fd", 300, 0.6, 5);
  addParticles(b.x, b.y, 18, "#38bdf8", 210, 0.5, 4.5);
  if (!S.headless) S.waves.push({ x:b.x, y:b.y, r:12, maxR:110, life:0.42, maxLife:0.42, color:"#7dd3fc" });
  S.giantIceCones.push({ source:b, foe:foe, x:foe.x, y:foe.y, t:0.55, maxT:0.55,
                         bonus: bonus != null ? bonus : null });
  return true;
}
function updateGiantIceCones(dt){
  for (var gi=S.giantIceCones.length-1; gi>=0; gi--){
    var g = S.giantIceCones[gi];
    if (!g.source.alive || !g.foe.alive || S.phase !== "fight"){
      S.giantIceCones.splice(gi,1); continue;
    }
    g.x = g.foe.x; g.y = g.foe.y; /* 锁定敌方：巨锥追着敌方头顶坠落 */
    g.t -= dt;
    if (g.t > 0) continue;
    S.giantIceCones.splice(gi,1);
    var b = g.source, foe = g.foe;
    sfx("giantIceHit"); sfx("thinIce", 0.9);
    S.shake = Math.max(S.shake, 11);
    addParticles(foe.x, foe.y, 46, "#bae6fd", 340, 0.65, 5.5);
    addParticles(foe.x, foe.y, 24, "#38bdf8", 240, 0.55, 5);
    if (!S.headless){
      S.iceBursts.push({ x:foe.x, y:foe.y, t:0.6, maxT:0.6, seed:rng()*Math.PI*2, stacks:7 });
      S.waves.push({ x:foe.x, y:foe.y, r:14, maxR:150, life:0.48, maxLife:0.48, color:"#7dd3fc" });
      S.waves.push({ x:foe.x, y:foe.y, r:8, maxR:96, life:0.4, maxLife:0.4, color:"#e0f2fe" });
    }
    var dealt = dealDamage(foe, tuneOf(b.def, "giantDmg", 25), b,
      { skill:true, noCount:true, bonus:g.bonus, color:"#bae6fd", big:true });
    if (dealt > 0 && S.phase === "fight" && foe.alive){
      S.stats.uraumeGiantHit++;
      reduceUraumeNeeds(b); /* 先永久降低引爆/霜凪需求，再叠本次巨锥的 7 层 */
      registerIceMark(b, foe, tuneOf(b.def, "giantMarks", 7), g.bonus != null);
      if (S.phase === "fight" && foe.alive){
        if (controlImmune(foe)) showImmune(foe);
        else if (foe.type !== "toji"){ /* 甚尔免疫减速 */
          foe.uraumeSlowUntil = Math.max(foe.uraumeSlowUntil || 0,
            S.time + tuneOf(b.def, "giantSlowDur", 2)); /* 减速 80% 持续 2 秒 */
          addText(foe.x, foe.y - foe.r - 20, "减速80%·冰锥射程扩大", "#7dd3fc", 16);
          addParticles(foe.x, foe.y, 20, "#7dd3fc", 200, 0.5, 4);
        }
      }
    }
    if (S.phase !== "fight") return false;
  }
  return true;
}

/* ================= 万 =================
   被动常驻 6 颗液态金属小球：攻击（连线射穿）、防御（格挡）、控制（飞球禁锢）都消耗小球，
   每颗使用完 2 秒 CD。格挡每隔 5 颗小球刷新一次：第一颗格挡后，要等后面 2、3、4、5、6
   都使用完，格挡才能刷新——用 yorozuBlockWait 记录格挡后还要用掉几颗。禁锢特效为黑色。 */
function ensureYorozuOrbs(b){
  if (!b.yorozuOrbs || b.yorozuOrbs.length !== 6){
    b.yorozuOrbs = [];
    for (var i=0;i<6;i++) b.yorozuOrbs.push({ cd:0 });
    b.yorozuNextOrb = 0;
  }
  return b.yorozuOrbs;
}
function yorozuReadyCount(b){
  var orbs = ensureYorozuOrbs(b), n = 0;
  for (var i=0;i<orbs.length;i++) if (orbs[i].cd <= 0) n++;
  return n;
}
/* 使用一颗可用小球（按 1→6 顺序轮流）：进入 2 秒 CD。
   purpose="block" 时格挡进入刷新等待（其余 5 颗用完才刷新）；其他用途推进刷新计数。 */
function yorozuConsumeOrb(b, purpose){
  var orbs = ensureYorozuOrbs(b);
  for (var k=0;k<orbs.length;k++){
    var idx = ((b.yorozuNextOrb || 0) + k) % orbs.length;
    if (orbs[idx].cd > 0) continue;
    orbs[idx].cd = skillCdOf(b, tuneOf(b.def, "orbCd", 2));
    b.yorozuNextOrb = (idx + 1) % orbs.length;
    if (purpose === "block"){
      b.yorozuBlockReady = false;
      b.yorozuBlockWait = 5; /* 等后面的 5 颗都使用完，格挡才刷新 */
    } else if (!b.yorozuBlockReady && b.yorozuBlockWait > 0){
      b.yorozuBlockWait--;
      if (b.yorozuBlockWait <= 0){
        b.yorozuBlockReady = true;
        addText(b.x, b.y - b.r - 18, "格挡刷新", "#f8fafc", 15);
        addParticles(b.x, b.y, 12, "#f8fafc", 160, 0.4, 3.5);
        addParticles(b.x, b.y, 8, "#17171c", 120, 0.4, 4);
      }
    }
    return idx;
  }
  return -1;
}
/* 攻击：一颗小球变成一条笔直的细黑白金属线射穿对手，7 血（直射不索敌转向，弹道结算见 11-update yorozuLine） */
function fireYorozuLine(b, foe, bonus){
  if (!b.alive || !foe.alive || S.phase !== "fight") return false;
  if (b.type === "yorozu" && bonus == null) maybeCopySkill(b, "yorozuLine");
  S.stats.yorozuLine++;
  sfx("yorozuLine");
  var ang = aimAngle(b, foe, 760);
  S.projectiles.push({ kind:"yorozuLine", owner:b.side, source:b,
    x:b.x + Math.cos(ang)*(b.r + 14), y:b.y + Math.sin(ang)*(b.r + 14),
    vx:Math.cos(ang)*760, vy:Math.sin(ang)*760, r:4,
    dmg:tuneOf(b.def, "lineDmg", 7), life:1.3, hitIds:{},
    pierceBuilding: b.type === "yorozu" && bonus == null, /* 死灭回游：万金属线穿楼（复制版不穿） */
    copied: bonus != null, castBonus: bonus != null ? bonus : sourceBonus(b) });
  addParticles(b.x, b.y, 12, "#f8fafc", 190, 0.4, 3.5);
  addParticles(b.x, b.y, 8, "#17171c", 140, 0.4, 4);
  return true;
}
/* 连线射穿对手两次：剩下的小球一起飞向对手禁锢 2 秒，且所有小球 CD 减少 1 秒 */
function registerYorozuPierce(b, foe){
  if (!b.alive || b.type !== "yorozu" || S.phase !== "fight") return;
  b.yorozuPierceCount = (b.yorozuPierceCount || 0) + 1;
  if (b.yorozuPierceCount < 2) return;
  b.yorozuPierceCount = 0;
  maybeCopySkill(b, "yorozuBind");
  var used = 0;
  while (yorozuConsumeOrb(b, "bind") >= 0) used++; /* 剩下的小球全部飞向对手 */
  ensureYorozuOrbs(b).forEach(function(o){ o.cd = Math.max(0, o.cd - 1); }); /* 所有小球 CD 减少 1 秒 */
  if (!foe.alive || S.phase !== "fight") return;
  if (used > 0){
    S.stats.yorozuBind++;
    sfx("yorozuBind");
    addText(foe.x, foe.y - foe.r - 22, "液态金属禁锢", "#f8fafc", 18);
    addParticles(foe.x, foe.y, 30, "#000000", 250, 0.55, 5);
    addParticles(foe.x, foe.y, 14, "#17171c", 190, 0.5, 4.5);
    if (!S.headless){
      S.yorozuFx.push({ kind:"bind", x:b.x, y:b.y, foe:foe, count:used, t:0.45, maxT:0.45 });
      S.waves.push({ x:foe.x, y:foe.y, r:12, maxR:104, life:0.44, maxLife:0.44, color:"#000000" });
      S.waves.push({ x:foe.x, y:foe.y, r:8, maxR:72, life:0.38, maxLife:0.38, color:"#17171c" });
    }
    if (tryBlockSkill(foe, b) || tryGojoBarrier(foe, b) || tryDollBlock(foe, b) || tryYorozuBlock(foe, b)){
      /* 禁锢被整段挡下 */
    } else if (controlImmune(foe)) showImmune(foe);
    else if (!(foe.type === "hakari" && S.time < foe.jackpotUntil)){
      if (applyRoot(foe, tuneOf(b.def, "bindDur", 2))){ /* 禁锢 2 秒：无法移动、可以正常释放技能 */
        foe.yorozuBoundUntil = S.time + tuneOf(b.def, "bindDur", 2); /* 黑色禁锢环持续到禁锢结束 */
        advanceTrueSphereOnBind(b, foe); /* 每成功禁锢一次，真球向敌方移动一小段 */
      }
    }
  } else {
    addText(b.x, b.y - b.r - 18, "小球CD-1秒", "#e5e7eb", 15);
  }
}
/* 虫甲：半血以下召唤，白色虫甲纹；30% 减伤、30% 增伤、30% 移速（不加攻击范围），召唤后常驻 */
function applyYorozuArmor(b, bonus){
  if (!b.alive || b.yorozuArmor || S.phase !== "fight") return false;
  b.yorozuArmor = true;
  S.stats.yorozuArmor++;
  if (b.type === "yorozu" && bonus == null) maybeCopySkill(b, "yorozuArmor");
  sfx("yorozuArmor");
  S.shake = Math.max(S.shake, 7);
  addText(b.x, b.y - b.r - 22, "虫甲", "#ffffff", 21);
  addParticles(b.x, b.y, 36, "#ffffff", 300, 0.65, 5);
  addParticles(b.x, b.y, 22, "#17171c", 220, 0.55, 5);
  if (!S.headless){
    S.waves.push({ x:b.x, y:b.y, r:12, maxR:118, life:0.48, maxLife:0.48, color:"#ffffff" });
    S.waves.push({ x:b.x, y:b.y, r:8, maxR:82, life:0.42, maxLife:0.42, color:"#17171c" });
  }
  return true;
}
/* 每成功禁锢对手一次：真球向敌方滑移一小段（56，约 0.32 秒滑完，滑移结算见 11-update），
   最多滑到贴住敌方为止、不穿过敌方；禁锢被格挡/免疫挡下时不触发（调用方只在 applyRoot 成功后调用）。
   乙骨复制禁锢 + 复制真球时同样生效（owner 为乙骨本体）。 */
function advanceTrueSphereOnBind(owner, foe){
  if (!owner || !foe || !foe.alive || S.phase !== "fight") return;
  for (var i=0;i<S.clones.length;i++){
    var c = S.clones[i];
    if (!c.alive || !c.isTrueSphere || c.trueSphereOwner !== owner) continue;
    var dx = foe.x - c.x, dy = foe.y - c.y, dist = Math.hypot(dx, dy);
    if (dist < 1) continue;
    /* 死灭回游：万真球索敌 +50%，禁锢逼近距离 56→84（复制真球不吃） */
    var want = tuneOf(owner.def, "trueSphereBindShift", 56) * cullingSeekMul(owner);
    var room = Math.max(0, dist - (c.r + foe.r + 2)); /* 滑到刚贴住敌方为止 */
    var shift = Math.min(want, room);
    if (shift <= 0.5) continue;
    c.trueSphereShiftX = (c.trueSphereShiftX || 0) + dx / dist * shift;
    c.trueSphereShiftY = (c.trueSphereShiftY || 0) + dy / dist * shift;
    c.trueSphereShiftT = 0.32;
    c.vx = dx / dist * c.speedBase; c.vy = dy / dist * c.speedBase; /* 滑移后继续朝敌方缓慢推进 */
    S.stats.yorozuTrueSphereShift++;
    addText(c.x, c.y - c.r - 18, "真球逼近", "#ffffff", 17);
    addParticles(c.x, c.y, 16, "#ffffff", 170, 0.45, 4);
    addParticles(c.x, c.y, 12, "#17171c", 130, 0.45, 4.5);
    if (!S.headless)
      S.waves.push({ x:c.x, y:c.y, r:c.r*0.6, maxR:c.r*1.6, life:0.4, maxLife:0.4, color:"#ffffff" });
  }
}
/* 真球：30% 以下召唤的纯黑球体带白色纹路，必定出现在地图上距离敌人最远的位置
   （方形场地的最远点必在角落，取离敌人最远的角），移动非常缓慢地朝敌人推进、持续存在，
   血量为万最大生命的四分之一；敌人触碰受敌方最大生命四分之一伤害（触碰结算见 11-update）。
   原地图真球半径缩小一半（44→22），咒术交流会真球大小不变（44）；复制真球同口径。
   真球触发后万的攻击索敌距离翻倍（射程 190×2=380，见下方时间触发；真球被打掉后翻倍仍保留）。
   乙骨复制真球同样出现在距离敌人（万）最远的位置。 */
function summonTrueSphere(b, bonus){
  if (!b.alive || b.yorozuTrueSphereSpawned || S.phase !== "fight") return null;
  b.yorozuTrueSphereSpawned = true;
  S.stats.yorozuTrueSphere++;
  if (b.type === "yorozu" && bonus == null) maybeCopySkill(b, "yorozuTrueSphere");
  var c = baseEntity("yorozu", b.side);
  c.isClone = true; c.isTrueSphere = true; c.trueSphereOwner = b; c.ownerRef = b;
  c.maxHp = b.maxHp / 4; c.hp = c.maxHp;
  var trueSphereR = S.mapId === "classic"
    ? tuneOf(b.def, "trueSphereRadiusClassic", 22)
    : tuneOf(b.def, "trueSphereRadius", 44);
  c.baseR = trueSphereR; c.r = trueSphereR; c.hitDmg = 0;
  /* 原图缩小一半、新宿不变；移动非常缓慢。死灭回游：万真球索敌 +50%，追踪速度 46→69
     并穿楼推进（见 05b resolveBuildingCollision；复制真球不吃） */
  c.speedBase = 46 * cullingSeekMul(b);
  c.dmgBonus = bonus != null ? bonus : 1;
  var foe = foeOf(b);
  /* 必定出现在距离敌人最远的位置：四个角（内缩一个真球半径）里取离敌人最远的一个 */
  var tsCorners = [[c.r, c.r], [ARENA - c.r, c.r], [c.r, ARENA - c.r], [ARENA - c.r, ARENA - c.r]];
  var tsBest = tsCorners[0], tsBestD = -1;
  for (var tci=0; tci<tsCorners.length; tci++){
    var tsCd = Math.hypot(foe.x - tsCorners[tci][0], foe.y - tsCorners[tci][1]);
    if (tsCd > tsBestD){ tsBestD = tsCd; tsBest = tsCorners[tci]; }
  }
  c.x = tsBest[0]; c.y = tsBest[1];
  var sa = Math.atan2(foe.y - c.y, foe.x - c.x); /* 出生后缓慢朝敌人推进 */
  c.vx = Math.cos(sa) * c.speedBase; c.vy = Math.sin(sa) * c.speedBase;
  c.stuckX = c.x; c.stuckY = c.y;
  S.clones.push(c);
  sfx("trueSphere");
  S.shake = Math.max(S.shake, 10);
  addText(c.x, c.y - c.r - 18, "真球", "#ffffff", 24);
  if (b.type === "yorozu") addText(b.x, b.y - b.r - 20, "索敌距离翻倍", "#f8fafc", 16);
  addParticles(c.x, c.y, 44, "#ffffff", 320, 0.7, 5.5);
  addParticles(c.x, c.y, 30, "#17171c", 240, 0.65, 5.5);
  if (!S.headless){
    S.waves.push({ x:c.x, y:c.y, r:16, maxR:150, life:0.55, maxLife:0.55, color:"#ffffff" });
    S.waves.push({ x:c.x, y:c.y, r:10, maxR:104, life:0.48, maxLife:0.48, color:"#17171c" });
  }
  return c;
}
function checkYorozuThresholds(b){
  if (!b.alive || b.hp <= 0 || S.phase !== "fight") return;
  if (hpAtMost(b, tuneOf(b.def, "armorAt", 0.5))) applyYorozuArmor(b);
  if (hpAtMost(b, tuneOf(b.def, "trueSphereAt", 0.3))) summonTrueSphere(b);
}

/* ================= 时间触发 ================= */
function timeSkill_newchars(b, foe, dt, act){
  if (b.type === "kenjaku" && act && canUseSkills(b)){
    /* 死灭回游：漩涡已就绪但 750 内此前无敌人时，敌人进入 750 立刻释放 */
    if (b.kenjakuVortexReady){
      tryReleaseKenjakuVortex(b, foe);
      if (S.phase !== "fight") return false;
    }
    if (foe.alive) b.kenjakuT -= dt;
    if (foe.alive && b.kenjakuT <= 0){
      /* 领域前每 2 秒发射小咒灵；领域展开后每 1 秒发射一次（都吃地图 CD 倍率）；
         新宿羂索 Boss 专属：全程每 1.5 秒一次，领域展开前后都一样（实际间隔 1.5 秒，不吃 CD 倍率） */
      b.kenjakuT = b.isBoss
        ? 1.5
        : skillCdOf(b, b.kenjakuDomain
            ? tuneOf(b.def, "curseCdDomain", 1) : tuneOf(b.def, "curseCd", 2));
      fireKenjakuCurses(b, foe);
      if (S.phase !== "fight") return false;
    }
  }
  if (b.type === "yuki"){
    /* 每秒回 1 血，30% 以下翻倍；死灭回游回血技能再翻倍（2/4 血每秒） */
    if (b.alive && b.hp < b.maxHp){
      var rate = (hpBelow(b, 0.3) ? 2 : 1) * cullingHealMul();
      b.yukiHealAcc = (b.yukiHealAcc || 0) + rate * dt;
      if (b.yukiHealAcc >= 1){
        var whole = Math.floor(b.yukiHealAcc);
        b.yukiHealAcc -= whole;
        var yukiHpBefore = b.hp;
        b.hp = Math.min(b.maxHp, b.hp + whole);
        addParticles(b.x, b.y, 5, "#4ade80", 90, 0.4, 3);
        showHealText(b, b.hp - yukiHpBefore); /* 每秒回血飘绿色 +N */
      }
    }
    if (act && canUseSkills(b) && foe.alive && !b.yukiHeavyReady){
      b.yukiHeavyT -= dt;
      if (b.yukiHeavyT <= 0){
        /* 重击 CD 3.5 秒，血量 30% 以下 3 秒 */
        b.yukiHeavyT = skillCdOf(b, hpBelow(b, 0.3) ? tuneOf(b.def, "heavyCdLow", 3) : tuneOf(b.def, "heavyCd", 3.5));
        startYukiHeavy(b);
      }
    }
  }
  /* 重击冲刺到位/超时结算（范围很大）：不分角色——乙骨复制由基冲刺后同样要结算，
     否则 yukiHeavyReady 永不清除、移动锁定 920 朝对方直冲，两人一直在地图绕圈 */
  if (b.yukiHeavyReady && foe.alive){
    /* 重击结算按到位判定选目标：本体在结算圈内打本体，本体不在圈内、
       召唤物在圈内时重击打最近的召唤物（冲刺方向见 11-update stepMainMovement） */
    var heavyTarget = attackTargetOf(b, b.r + foe.r + 58);
    if (Math.hypot(heavyTarget.x - b.x, heavyTarget.y - b.y) < b.r + heavyTarget.r + 58){
      yukiHeavyImpact(b, heavyTarget);
      if (S.phase !== "fight") return false;
    } else if (S.time >= b.yukiHeavyUntil){
      var heavyLateTarget = attackTargetOf(b, b.r + foe.r + 110);
      if (Math.hypot(heavyLateTarget.x - b.x, heavyLateTarget.y - b.y) < b.r + heavyLateTarget.r + 110)
        yukiHeavyImpact(b, heavyLateTarget);
      else { b.yukiHeavyReady = false; b.yukiHeavyBonus = null; b.dashT = 0; }
      if (S.phase !== "fight") return false;
    }
  }
  if (b.type === "hanami"){
    /* 花田：原地不动、无敌、3 秒回 100 血，结束后发射五枚树种并获得强化 */
    if (S.time < b.hanamiFieldUntil){
      b.vx = 0; b.vy = 0;
      if (b.hp < b.maxHp){
        b.hanamiHealAcc = (b.hanamiHealAcc || 0) + (tuneOf(b.def, "fieldHeal", 100) * cullingHealMul() / 3) * dt; /* 花田回血 100，死灭回游翻倍为 200 */
        if (b.hanamiHealAcc >= 1){
          var fw = Math.floor(b.hanamiHealAcc);
          b.hanamiHealAcc -= fw;
          var fieldHpBefore = b.hp;
          b.hp = Math.min(b.maxHp, b.hp + fw);
          addParticles(b.x, b.y, 7, "#a3e635", 110, 0.45, 3.5);
          showHealText(b, b.hp - fieldHpBefore); /* 花田回血立刻飘绿色 +N */
        }
      }
      if (!S.headless && rng() < 0.8)
        S.particles.push({ x:b.x + rand(-70,70), y:b.y + rand(20,64),
          vx:rand(-18,18), vy:rand(-90,-50), life:0.55, maxLife:0.55,
          color:rng() < 0.5 ? "#b91c1c" : "#a3e635", size:rand(3,5.5) });
    } else if (b.hanamiFieldUsed && !b.hanamiAwakened){
      b.hanamiAwakened = true;
      hanamiFieldEndSeeds(b); /* 花田结束向四周发射五枚树种，1 秒后生根 */
      /* 强化形态免疫控制：清掉身上已有的禁锢/击退/眩晕/减速，之后也不再被控住；
         最高级禁用技能（silenceUntil）无法被免疫控制抵挡、不清掉 */
      b.rootUntil = 0; b.knockUntil = 0; b.freezeUntil = 0; b.paraUntil = 0; b.iceFrozenUntil = 0;
      b.slowUntil = 0; b.dragonSlowUntil = 0; b.makiSlowUntil = 0; b.uraumeSlowUntil = 0; b.domainSlowUntil = 0;
      b.hanamiBoundUntil = 0; b.doorUntil = 0;
      /* 强化后种花/种树 CD 各再减 1 秒（叠在 -0.8 秒之上：2.2 / 4.2 秒），当前等待也压到新 CD 内；
         激光独立 CD 3 秒不变，首次激光沿用原种花等待（压到 3 秒内） */
      b.hanamiLaserT = clamp(b.hanamiSeedT, 0.5, skillCdOf(b, tuneOf(b.def, "laserCd", 3), "hanamiLaserT"));
      b.hanamiSeedT = Math.min(b.hanamiSeedT, skillCdOf(b, tuneOf(b.def, "seedCd", 3.2) - 1, "hanamiSeedT"));
      b.hanamiTreeT = Math.min(b.hanamiTreeT, skillCdOf(b, tuneOf(b.def, "treeCd", 5.2) - 1, "hanamiTreeT"));
      addText(b.x, b.y - b.r - 20, "能力强化·免疫控制", "#a3e635", 18);
      addParticles(b.x, b.y, 36, "#a3e635", 280, 0.6, 5);
      sfx("hanamiField", 0.85);
    }
    if (!b.hanamiFieldUsed && b.alive && foe.alive && hpAtMost(b, 0.5))
      startHanamiField(b); /* 血量降到 50% 以下吸收花开花田 */
    /* 禁锢+尖刺组合回复：2 秒内回 25 血 */
    if (S.time < b.hanamiHealOverUntil && b.alive && b.hp < b.maxHp){
      b.hanamiHealAcc = (b.hanamiHealAcc || 0) + b.hanamiHealOverRate * dt;
      if (b.hanamiHealAcc >= 1){
        var hw = Math.floor(b.hanamiHealAcc);
        b.hanamiHealAcc -= hw;
        var hanamiHpBefore = b.hp;
        b.hp = Math.min(b.maxHp, b.hp + hw);
        addParticles(b.x, b.y, 6, "#4ade80", 100, 0.42, 3.5);
        showHealText(b, b.hp - hanamiHpBefore); /* 禁锢尖刺回血立刻飘绿色 +N */
      }
    }
    if (act && canUseSkills(b) && foe.alive && S.time >= b.hanamiFieldUntil){
      b.hanamiSeedT -= dt;
      if (b.hanamiSeedT <= 0){
        /* 种花每 3.2 秒三颗种子（除激光外技能 CD -0.8 秒）；强化后 CD 再减 1 秒（2.2 秒） */
        b.hanamiSeedT = skillCdOf(b, tuneOf(b.def, "seedCd", 3.2) - (b.hanamiAwakened ? 1 : 0), "hanamiSeedT"); /* 死灭回游 ×1.2（再减 0.5 秒已回退） */
        hanamiPlantBatch(b);
        if (S.phase !== "fight") return false;
      }
      b.hanamiTreeT -= dt;
      if (b.hanamiTreeT <= 0){
        /* 种树每 5.2 秒一颗树种子；强化后 CD 再减 1 秒（4.2 秒） */
        b.hanamiTreeT = skillCdOf(b, tuneOf(b.def, "treeCd", 5.2) - (b.hanamiAwakened ? 1 : 0), "hanamiTreeT");
        hanamiTreeSeed(b);
      }
      if (b.hanamiAwakened){
        /* 强化激光独立计时：CD 3 秒不变（不吃 -0.8 秒、也不吃强化 -1 秒） */
        b.hanamiLaserT -= dt;
        if (b.hanamiLaserT <= 0){
          b.hanamiLaserT = skillCdOf(b, tuneOf(b.def, "laserCd", 3), "hanamiLaserT");
          fireHanamiLaser(b, foe);
          if (S.phase !== "fight") return false;
        }
      }
    }
  }
  if (b.type === "uraume" || (b.uraumeCones && b.uraumeCones.length)){
    /* 反转术式被动：每秒回 1 血，半血以下每秒回 2 血（被控也照常回复）；
       乙骨复制引爆生成的冰锥同样环绕发射（不获得里梅回血/定时凝锥） */
    if (b.type === "uraume" && b.alive && b.hp < b.maxHp){
      var uraumeRate = (hpAtMost(b, 0.5) ? 2 : 1) * cullingHealMul(); /* 死灭回游回血翻倍：2/4 血每秒 */
      b.uraumeHealAcc = (b.uraumeHealAcc || 0) + uraumeRate * dt;
      if (b.uraumeHealAcc >= 1){
        var uraumeWhole = Math.floor(b.uraumeHealAcc);
        b.uraumeHealAcc -= uraumeWhole;
        var uraumeHpBefore = b.hp;
        b.hp = Math.min(b.maxHp, b.hp + uraumeWhole);
        addParticles(b.x, b.y, 5, "#7dd3fc", 90, 0.4, 3);
        showHealText(b, b.hp - uraumeHpBefore); /* 每秒回血飘绿色 +N */
      }
    }
    b.uraumeOrbitA = (b.uraumeOrbitA || 0) + dt * 2.6;
    if (act && canUseSkills(b) && foe.alive){
      if (b.type === "uraume"){
        /* 每 0.3 秒凝结一枚冰锥环绕自身；攒满 10 枚直接融合成巨大冰锥从天而降 */
        b.uraumeConeT -= dt;
        if (b.uraumeConeT <= 0){
          b.uraumeConeT = skillCdOf(b, tuneOf(b.def, "coneCd", 0.3));
          addUraumeCones(b, 1, foe, true);
          sfx("freeze", 0.45);
          addParticles(b.x, b.y - b.r, 6, "#bae6fd", 120, 0.35, 3);
          if (S.phase !== "fight") return false;
        }
      } else if (b.uraumeCones.length >= tuneOf(b.def, "giantEvery", 10)){
        addUraumeCones(b, 0, foe, true); /* 复制引爆攒满的冰锥恢复可放技能后补融合 */
        if (S.phase !== "fight") return false;
      }
      /* 敌方靠近到射程内：环绕冰锥自动发射索敌（每 0.12 秒发一枚，不一口气全砸出去）；
         敌方被巨锥减速期间，冰锥攻击范围扩大（185→340） */
      b.uraumeLaunchT = Math.max(0, (b.uraumeLaunchT || 0) - dt);
      if (b.uraumeCones.length >= tuneOf(b.def, "giantEvery", 10))
        addUraumeCones(b, 0, foe, true); /* 被控期间引爆攒满的冰锥，恢复后先融合再发射余量 */
      /* 死灭回游：里梅冰锥索敌距离 +50%（185→277.5，减速期间 340→510；复制冰锥不吃） */
      var uraumeRange = (S.time < (foe.uraumeSlowUntil || 0)
        ? tuneOf(b.def, "coneRangeSlowed", 340) : tuneOf(b.def, "coneRange", 185))
        * cullingSeekMul(b);
      /* 本体不在冰锥射程内、召唤物在内时冰锥改射最近的召唤物（印记仍叠在本体身上） */
      var coneTarget = attackTargetOf(b, uraumeRange);
      var uraumeDist = Math.hypot(coneTarget.x - b.x, coneTarget.y - b.y);
      if (b.uraumeCones.length && uraumeDist < uraumeRange && b.uraumeLaunchT <= 0){
        b.uraumeLaunchT = 0.12;
        var cone = b.uraumeCones.shift();
        var coneA = Math.atan2(coneTarget.y - b.y, coneTarget.x - b.x);
        var orbitR = b.r + 17;
        var cx0 = b.x + Math.cos(b.uraumeOrbitA + cone.a) * orbitR;
        var cy0 = b.y + Math.sin(b.uraumeOrbitA + cone.a) * orbitR;
        S.projectiles.push({ kind:"iceCone", owner:b.side, source:b, copied:b.type !== "uraume",
          aimTarget:coneTarget,
          x:cx0, y:cy0, vx:Math.cos(coneA)*560, vy:Math.sin(coneA)*560,
          r:7, dmg:tuneOf(b.def, "coneDmg", 2), life:1.6, hitIds:{} });
        sfx("spit", 0.7);
        addParticles(cx0, cy0, 8, "#bae6fd", 150, 0.35, 3.2);
      }
    }
  }
  if (b.type === "yorozu"){
    checkYorozuThresholds(b); /* 半血虫甲 / 30% 真球（受伤结算时也会立刻判定） */
    if (S.phase !== "fight") return false;
    b.yorozuOrbitA = (b.yorozuOrbitA || 0) + dt * 2.8;
    ensureYorozuOrbs(b).forEach(function(o){ o.cd = Math.max(0, o.cd - dt); });
    b.yorozuLineT = Math.max(0, (b.yorozuLineT || 0) - dt);
    /* 虫甲不加攻击范围；真球触发后索敌距离翻倍（190×2=380，
       真球被打掉后翻倍仍保留）；死灭回游万索敌距离 +50% 后再加 100
       （190→385，真球后 380→670） */
    var yorozuLineRange = tuneOf(b.def, "lineRange", 190)
      * (b.yorozuTrueSphereSpawned ? 2 : 1) * cullingSeekMul(b)
      + (isCullingMap() ? 100 : 0);
    /* 本体不在金属线射程内、召唤物在内时改射最近的召唤物（射穿召唤物不计禁锢计数） */
    var yorozuTarget = attackTargetOf(b, yorozuLineRange);
    if (act && canUseSkills(b) && foe.alive && b.yorozuLineT <= 0 &&
        Math.hypot(yorozuTarget.x - b.x, yorozuTarget.y - b.y) < yorozuLineRange &&
        yorozuReadyCount(b) > 0){
      /* 敌方进入射程：一颗小球变成金属线射穿对手（每 0.65 秒一颗，轮流使用） */
      if (yorozuConsumeOrb(b, "line") >= 0){
        b.yorozuLineT = skillCdOf(b, tuneOf(b.def, "lineEvery", 0.65));
        fireYorozuLine(b, yorozuTarget);
        if (S.phase !== "fight") return false;
      }
    }
  }
  if (b.type === "dagon" && act && canUseSkills(b) && foe.alive){
    if (!b.dagonAwakened){
      b.dagonSkullT -= dt;
      if (b.dagonSkullT <= 0){
        b.dagonSkullT = skillCdOf(b, 1.7);
        if (S.skulls.length < 7)
          S.skulls.push({ x:rand(42, ARENA - 42), y:rand(42, ARENA - 42), r:12, spin:rand(0, 6.28) });
      }
    } else {
      b.dagonFishT -= dt;
      if (b.dagonFishT <= 0){
        b.dagonFishT = skillCdOf(b, tuneOf(b.def, "fishCd", 0.5)); /* 领域每 0.5 秒一条鱼 */
        fireDagonFish(b, foe);
      }
    }
  }
  if (b.type === "higuruma" && act && canUseSkills(b) && foe.alive && !S.judge){
    b.higurumaHammerT -= dt;
    if (b.higurumaHammerT <= 0){
      /* 普攻挥锤：敌方进入自身附近一圈才挥出，远处不空挥；
         本体不在挥击圈内、召唤物在圈内时朝召唤物挥（圈内本体+召唤物都吃） */
      var hammerRangeNow = b.higurumaSword ? 112
        : Math.min(230, tuneOf(b.def, "hammerRange", 96) * Math.pow(2, b.higurumaHammerLv || 0));
      var hammerTarget = attackTargetOf(b, hammerRangeNow + foe.r + 18);
      if (Math.hypot(hammerTarget.x - b.x, hammerTarget.y - b.y) < hammerRangeNow + hammerTarget.r + 18){
        b.higurumaHammerT = skillCdOf(b, tuneOf(b.def, "hammerCd", 1.2));
        if (higurumaHammer(b, hammerTarget) === false) return false;
      } else {
        b.higurumaHammerT = 0.06;
      }
    }
  }
  return true;
}

/* ================= 逐帧更新（植物/凰轮/骷髅头/审判触发/陀艮重击） ================= */
function stepNewChars(A, B, dt){
  /* 日车审判触发：每损失 20% 血量一次，已有处刑者之剑不展开 */
  [A, B].forEach(function(b){
    if (b.type === "higuruma" && b.alive && !b.higurumaSword && !S.judge &&
        (b.higurumaJudgeQueue || 0) > 0 && S.time >= (b.higurumaJudgeNextAt || 0) &&
        foeOf(b).alive)
      startJudge(b);
  });
  if (S.judge) return true; /* 审判期间其余更新在 stepOnce 里整体暂停 */
  if (updateGiantIceCones(dt) === false) return false; /* 里梅巨大冰锥坠落结算 */
  for (var yfi=S.yorozuFx.length-1; yfi>=0; yfi--){
    S.yorozuFx[yfi].t -= dt;
    if (S.yorozuFx[yfi].t <= 0) S.yorozuFx.splice(yfi,1);
  }
  if (updatePlants(dt) === false) return false;
  if (updateGarudas(dt) === false) return false;
  if (updateSkulls(dt) === false) return false;
  /* 陀艮被鲨鱼咬住联动重击：冲到敌人身边结算 */
  [A, B].forEach(function(b){
    if (b.type !== "dagon" || !b.alive || S.phase !== "fight") return;
    if (b.dagonDashUntil > S.time && !b.dagonDashHit){
      var foe = foeOf(b);
      if (foe.alive && Math.hypot(foe.x - b.x, foe.y - b.y) < b.r + foe.r + 30){
        b.dagonDashHit = true; b.dagonDashUntil = 0; b.dashT = 0;
        S.stats.dagonHeavyHit++;
        sfx("hit", 1.25); sfx("explode", 0.7);
        S.shake = Math.max(S.shake, 8);
        addParticles(foe.x, foe.y, 36, "#38bdf8", 320, 0.6, 5.5);
        if (!S.headless) S.waves.push({ x:foe.x, y:foe.y, r:14, maxR:110, life:0.45, maxLife:0.45, color:"#38bdf8" });
        var kd = Math.hypot(foe.x - b.x, foe.y - b.y) || 1;
        dealDamage(foe, tuneOf(b.def, "heavyDmg", 17), b, { skill:true, color:"#7dd3fc", big:true,
          kx:(foe.x - b.x)/kd, ky:(foe.y - b.y)/kd, kpow:640 }); /* 鲨鱼咬住联动重击 17 血（原 12 +5） */
      }
    } else if (b.dagonDashUntil && S.time >= b.dagonDashUntil){
      b.dagonDashUntil = 0;
    }
  });
  /* 由基球黑洞吸中后冲刺重击：冲到敌人身边结算 10 血 */
  [A, B].forEach(function(b){
    if (!b.alive || S.phase !== "fight") return;
    if (b.yukiHoleDashUntil > S.time && !b.yukiHoleDashHit){
      var foe = foeOf(b);
      if (foe.alive && Math.hypot(foe.x - b.x, foe.y - b.y) < b.r + foe.r + 34){
        b.yukiHoleDashHit = true; b.yukiHoleDashUntil = 0; b.dashT = 0;
        S.stats.yukiHoleDashHit++;
        sfx("hit", 1.25); sfx("explode", 0.7);
        S.shake = Math.max(S.shake, 8);
        addParticles(foe.x, foe.y, 34, "#f59e0b", 310, 0.55, 5.5);
        if (!S.headless) S.waves.push({ x:foe.x, y:foe.y, r:14, maxR:104, life:0.42, maxLife:0.42, color:"#f59e0b" });
        var kd = Math.hypot(foe.x - b.x, foe.y - b.y) || 1;
        dealDamage(foe, tuneOf(b.def, "holeDashDmg", 10), b,
          { skill:true, unblockable:true, pctDmg:0.02,
            pctDmgCulling:(b.type === "yuki" && b.yukiHoleDashBonus == null) ? 0.024 : 0, /* 死灭回游：2%×1.2=2.4% */
            bonus:b.yukiHoleDashBonus, color:"#fbbf24", big:true, /* 黑洞吸中重击咒术交流会额外敌方最大生命 2% */
            kx:(foe.x - b.x)/kd, ky:(foe.y - b.y)/kd, kpow:760 });
        b.yukiHoleDashBonus = null;
      }
    } else if (b.yukiHoleDashUntil && S.time >= b.yukiHoleDashUntil){
      b.yukiHoleDashUntil = 0; b.yukiHoleDashBonus = null;
    }
  });
  if (S.phase !== "fight") return false;
  return true;
}
