"use strict";
/* 对局更新：update/stepOnce 主步进，以及移动/撞墙/持续伤害/碰撞结算。主球时间技能在 10-time-skills.js。
   stepOnce 每帧顺序（改引擎逻辑按这个找）：适应轮盘 → 主球技能计时(runTimeSkills) → 定时事件 →
   超新星 → 苍漩涡 → 强化普攻吸附 → 解预警斩击 → 天空排斥 → 主球移动 → 咒灵球 → 防卡死 →
   分身更新 → 主球碰撞 → 分身分离/碰撞 → 弹道 → 岩浆 → 钉子 → 陨石 → 列车 → 清理死亡分身。 */
/* ================= 更新 ================= */
function update(dt){
  if (!S) return;
  var steps = Math.max(1, Math.ceil(dt / (1/120)));
  var h = dt / steps;
  for (var i=0;i<steps;i++) stepOnce(h);
}
function speedFactorOf(b){
  if (!canMove(b)) return 0; /* 禁锢/击飞击退/眩晕冰冻期间无法主动移动（禁用技能可以移动） */
  var f = 1;
  var immune = controlImmune(b); /* 15 层直哉 / 强化花御免疫减速 */
  if (b.type !== "toji" && !immune){
    if (b.lavaStacks > 0) f *= Math.max(0.2, 1 - b.lavaStacks * 0.05); /* 岩浆 debuff：每层减速 5%，最高 80%（甚尔/15 层直哉免疫） */
    if (S.time < (b.dragonSlowUntil || 0)) f *= 0.75; /* 虹龙撞击减速 25%（甚尔/15 层直哉免疫） */
    if (S.time < (b.makiSlowUntil || 0)) f *= 0.2; /* 真希天与咒缚冲刺：减速 80% 两秒 */
    if (S.time < (b.uraumeSlowUntil || 0)) f *= 0.2; /* 里梅巨大冰锥：减速 80% 两秒 */
    if (S.time < b.slowUntil) f *= b.slowFactor;
    if (S.time < (b.domainSlowUntil || 0)) f *= (b.domainSlowFactor || 0.5); /* 五条领域减速：普通 50% / 新宿 80% */
    if (b.spaceSlow > 0) f *= Math.pow(0.9, b.spaceSlow); /* 空间震荡每层移速 -10%，无上限 */
    /* 漏壶/羂索领域减速：敌方任一主球开着领域就吃（新宿多人同样；1v1 等价于看对方本体） */
    if (enemyMainWhere(b.side, function(m){ return m.type === "jogo" && S.time < m.jogoDomainUntil; }))
      f *= 0.7; /* 盖棺铁围山：对方移速 -30% */
    if (enemyMainWhere(b.side, function(m){ return m.type === "kenjaku" && m.kenjakuDomain; }))
      f *= 0.3; /* 羂索常驻领域：敌方移速减少 70%（甚尔/15 层直哉免疫减速） */
  }
  if (!b.isClone){
    if (b.type === "hanami" && S.time < b.hanamiFieldUntil) return 0; /* 花田期间原地不动 */
    if (b.type === "yuki") f *= 1 + (b.yukiStacks || 0) * 0.2; /* 每层撞击叠加 +20% 移速 */
    if (b.type === "kashimo") f *= 1 + (b.kashimoStacks || 0) * 0.2; /* 每层撞墙叠加 +20% 移速，命中敌方清零 */
    if (b.type === "higuruma" && b.higurumaSword) f *= 1.5; /* 处刑者之剑 +50% 移速 */
    if (b.yorozuArmor) f *= 1.3; /* 万虫甲：移动速度 +30% */
    if (b.type === "naoya") f *= 1 + b.stacks * tuneOf(b.def, "stackSpeed", 0.10); /* 每层移速 +10%（速度收益减一点点，伤害 +14% 不变） */
    /* 石流激光发射时移速减半（复制激光的乙骨同样减半）；里香能量炮由里香释放，乙骨不减速 */
    for (var lzi=0; lzi<S.lasers.length; lzi++)
      if (S.lasers[lzi].source === b && !S.lasers[lzi].rika){ f *= 0.5; break; }
    if (S.time < b.jackpotUntil) f *= 1.3;
    else if (S.time < b.feverUntil) f *= 1.4;
    /* 无下限减速圈（敌方任一五条本体屏障在身边就吃） */
    var foe = enemyMainWhere(b.side, function(m){
      return (m.type === "gojo" || m.type === "gojoShinjuku") && m.barrier &&
             Math.hypot(m.x-b.x, m.y-b.y) < m.r + 64; });
    if (!immune && b.type !== "toji" && foe) f *= 0.55;
    /* 无为转变：随机加速/减速的累计倍率，加速最高 +20%、减速最高 -80%（15 层直哉免疫） */
    if (!immune && b.transformSpeedMul && b.transformSpeedMul !== 1) f *= clamp(b.transformSpeedMul, 0.2, 1.2);
  } else {
    var foe2 = enemyMainWhere(b.side, function(m){
      return ((m.type === "gojo" || m.type === "gojoShinjuku") && m.barrier &&
              Math.hypot(m.x-b.x, m.y-b.y) < m.r + 64) ||
             (m.type === "jogo" && S.time < m.jogoDomainUntil) ||
             (m.type === "kenjaku" && m.kenjakuDomain); }) || firstMainOfSide(1 - b.side);
    if (S.time < (b.dragonSlowUntil || 0)) f *= 0.75; /* 虹龙减速同样作用于召唤物 */
    if (S.time < (b.makiSlowUntil || 0)) f *= 0.2; /* 真希冲刺减速同样作用于召唤物 */
    if (S.time < (b.uraumeSlowUntil || 0)) f *= 0.2; /* 里梅巨锥减速同样作用于召唤物 */
    if (foe2.alive && (foe2.type === "gojo" || foe2.type === "gojoShinjuku") && foe2.barrier &&
        Math.hypot(foe2.x-b.x, foe2.y-b.y) < foe2.r + 64) f *= 0.62;
    if (foe2.alive && foe2.type === "jogo" && S.time < foe2.jogoDomainUntil) f *= 0.7;
    if (foe2.alive && foe2.type === "kenjaku" && foe2.kenjakuDomain) f *= 0.3; /* 羂索领域减速同样作用于召唤物 */
    if (b.lavaStacks > 0) f *= Math.max(0.2, 1 - b.lavaStacks * 0.05); /* 岩浆 debuff 减速同样作用于召唤物 */
  }
  return f;
}
function moveEntity(b, dt){
  if (S.time < (b.unlimitedRootUntil || 0)){
    b.vx = 0; b.vy = 0; /* 无限制茈特殊领域：敌方无法移动，弹飞/击退位移也停住 */
    return false;
  }
  if (b.maxAoVortex && b.maxAoVortex.captured === b && b.alive){
    /* 被最大苍吸住：钉在最大苍位置，跟着一起绕五条悟旋转 */
    var capV = b.maxAoVortex;
    b.x = clamp(capV.x, b.r, ARENA - b.r);
    b.y = clamp(capV.y, b.r, ARENA - b.r);
    resolveBuildingCollision(b, false); /* 死灭回游：被吸住也不能穿进楼里 */
    var capTangA = (capV.orbitAngle || 0) + Math.PI/2;
    var capTangSpd = Math.abs((capV.orbitSpeed || 2.9) * (capV.orbitRadius || 150));
    b.vx = Math.cos(capTangA) * capTangSpd;
    b.vy = Math.sin(capTangA) * capTangSpd;
    return false;
  }
  var target = b.speedBase * speedFactorOf(b) * MAP_SPEED_MUL; /* 死灭回游移速 +15% */
  if (S.time < (b.zeroKaiUntil || 0)) target = 0; /* 零解连斩期间原地不动，不漂移冲撞被禁锢的对手 */
  if (b.curseKind === "dragon" && b.dragonDashPhase && S.time < b.dragonDashUntil && canMove(b))
    target = b.dragonDashPhase === "charge" ? 820 : 380; /* 虹龙冲刺/回身蓄势速度 */
  if (!b.isClone && b.dashT > 0) target = Math.hypot(b.vx, b.vy);
  if (S.time < (b.nueCarryUntil || 0)) target = Math.hypot(b.nueCarryDx || b.vx, b.nueCarryDy || b.vy); /* 鵺带人飞行：恒速飞完地图三分之一 */
  if (b.isMahoraga && S.time < b.mahoDashUntil && canMove(b)) target = 780; /* 魔虚罗冲刺砍击 */
  if (b.tenKind === "mahoraga" && S.time < (b.tenDashUntil || 0) && canMove(b)) target = 820; /* 十影魔虚罗冲刺 */
  if (!b.isClone && b.stabT > 0) target = Math.min(target, 55); /* 突刺前摇蓄势 */
  /* 新宿五条赫弹飞：恒速直飞到地图另一侧墙边，不衰减、不被转向/冲刺改向；
     撞墙即结束弹飞并把速度降回常速（只保留反弹方向），撞墙追加 6 血在 onMainWallHit 结算 */
  var akaBlastActive = S.time < (b.akaBlastUntil || 0);
  if (akaBlastActive){
    b.vx = b.akaBlastVx || 0; b.vy = b.akaBlastVy || 0;
    target = Math.hypot(b.vx, b.vy);
  }
  var cur = Math.hypot(b.vx, b.vy);
  if (cur > 0.001){
    /* 击飞/击退期间保留位移速度缓慢衰减（高优先级覆盖禁锢的定身）；
       眩晕/冰冻期间快速刹停，禁锢期间同样刹停 */
    var knockedOnly = target === 0 && ctrlKnocked(b) && !ctrlStunned(b) && !controlImmune(b);
    var rate = target === 0 ? (knockedOnly ? 3.2 : 16) : (cur < target*0.5 ? 6 : 2.8);
    var next = cur + (target - cur) * Math.min(1, dt * rate);
    next = Math.min(next, 1100);
    b.vx *= next / cur; b.vy *= next / cur;
  } else if (target > 0){
    var a = rand(0, Math.PI*2);
    b.vx = Math.cos(a)*target; b.vy = Math.sin(a)*target;
  }
  b.x += b.vx * dt; b.y += b.vy * dt;
  var hitWall = false;
  if (b.x < b.r){ b.x = b.r; if (b.vx < 0) hitWall = true; b.vx = Math.abs(b.vx); }
  if (b.x > ARENA - b.r){ b.x = ARENA - b.r; if (b.vx > 0) hitWall = true; b.vx = -Math.abs(b.vx); }
  if (b.y < b.r){ b.y = b.r; if (b.vy < 0) hitWall = true; b.vy = Math.abs(b.vy); }
  if (b.y > ARENA - b.r){ b.y = ARENA - b.r; if (b.vy > 0) hitWall = true; b.vy = -Math.abs(b.vy); }
  if (S.time >= (b.nueCarryUntil || 0) && resolveBuildingCollision(b, true)) hitWall = true; /* 死灭回游：撞楼反弹并扣楼血，算撞墙（鵺带人飞行时从楼上飞过） */
  if (akaBlastActive && hitWall){
    b.akaBlastUntil = 0; b.akaBlastVx = 0; b.akaBlastVy = 0;
    var blastSpdNow = Math.hypot(b.vx, b.vy);
    if (blastSpdNow > 0.001){
      var blastKeep = Math.min(blastSpdNow, b.speedBase * MAP_SPEED_MUL || blastSpdNow) / blastSpdNow;
      b.vx *= blastKeep; b.vy *= blastKeep;
    }
  }
  if (!akaBlastActive && target > 0 && Math.abs(b.vx) < target*0.13) b.vx += (b.vx >= 0 ? 1 : -1) * target * 0.9 * dt;
  if (!akaBlastActive && target > 0 && Math.abs(b.vy) < target*0.13) b.vy += (b.vy >= 0 ? 1 : -1) * target * 0.9 * dt;
  /* 由基重击/凰轮高额击退撞墙：再受 10 血 */
  if (b.knockWallUntil){
    if (hitWall && S.phase === "fight" && S.time < b.knockWallUntil &&
        b.knockWallSource && b.knockWallSource.alive && b.knockWallSource.side !== b.side){
      S.events.push({ at:S.time, kind:"knockWallSlam", source:b.knockWallSource,
                      foe:b, dmg:b.knockWallDmg || 10, slamKind:b.knockWallKind, bonus:b.knockWallBonus });
      b.knockWallUntil = 0; b.knockWallSource = null; b.knockWallDmg = 0; b.knockWallKind = ""; b.knockWallBonus = null;
    } else if (S.time >= b.knockWallUntil){
      b.knockWallUntil = 0; b.knockWallSource = null; b.knockWallDmg = 0; b.knockWallKind = ""; b.knockWallBonus = null;
    }
  }
  /* 真希天与咒缚巨大击退撞墙：排队结算撞墙 10 点 + 瞬移追击连斩 */
  if (b.makiKnockUntil){
    if (hitWall && S.phase === "fight" && S.time < b.makiKnockUntil &&
        b.makiKnockSource && b.makiKnockSource.alive && b.makiKnockSource.side !== b.side){
      S.events.push({ at:S.time, kind:"makiWallSlam", source:b.makiKnockSource,
                      foe:b, bonus:b.makiKnockBonus });
      b.makiKnockUntil = 0; b.makiKnockSource = null; b.makiKnockBonus = null;
    } else if (S.time >= b.makiKnockUntil){
      b.makiKnockUntil = 0; b.makiKnockSource = null; b.makiKnockBonus = null;
    }
  }
  return hitWall;
}
function onMainWallHit(b){
  sfx("wall", 0.8);
  registerCollisionTrigger(b, true); /* 撞击计数：撞墙算一次（甚尔/钉崎/虎杖三次、真希两次；乌鹭天空之网 CD 减 1 秒、七海冲刺 CD 减 0.5 秒） */
  /* 乌鹭天空之网改每 5 秒定时存层、薄冰碎每 3 秒定时触发（见主球技能计时），
     撞墙只给天空之网减 CD（见 registerCollisionTrigger）。 */
  /* 乙骨反转术式（6 秒）与胀相穿血（1.9 秒）均已改时间触发，撞墙不再计数。 */
  /* 原身零解已改每 3 秒时间触发（见 timeSkill_sukunaTrue），撞墙不再计数。 */
  /* 伏黑影子潜行（5 秒）时间触发；真希横扫 3 秒/重击 2.5 秒时间触发，
     另有撞击计数额外触发（见 registerCollisionTrigger）。 */
  /* 石流花岗岩爆改每 5 秒定时触发（见主球技能计时），撞墙不再计数。 */
  /* 钉崎连线引爆：碰撞三次（撞墙算一次，见 registerCollisionTrigger）或每 3 秒自动触发。 */
  /* 七海瓦落瓦落每 6 秒、冲刺每 3 秒时间触发；撞墙给冲刺减 CD（见 registerCollisionTrigger）。 */
  if (b.type === "yuki" && canUseSkills(b)){
    b.yukiStacks = Math.min(12, (b.yukiStacks || 0) + 1); /* 每撞击一次 +20% 移速和伤害（上限 12 层防失控） */
    S.stats.yukiStackMax = Math.max(S.stats.yukiStackMax, b.yukiStacks);
    addParticles(b.x, b.y, 8, "#f59e0b", 150, 0.35, 3.5);
  }
  if (b.type === "kashimo" && canUseSkills(b) && claimKashimoZeroStack(b)){ /* 被零解禁锢期间撞墙蓄电同样整段只算 1 次叠层（见 claimKashimoZeroStack） */
    b.kashimoStacks = Math.min(12, (b.kashimoStacks || 0) + 1); /* 每撞墙一次 +20% 移速和伤害（上限 12 层防失控），命中敌方清零重新叠 */
    S.stats.kashimoStackMax = Math.max(S.stats.kashimoStackMax, b.kashimoStacks);
    addParticles(b.x, b.y, 8, "#fde047", 150, 0.35, 3.5);
  }
  if (b.type === "naoya" && b.stackCd <= 0){
    b.stackCd = 0.22;
    b.stacks = b.stacks + 1; /* 撞墙叠 1 层（回退旧版），无上限 */
    S.stats.maxStacks = Math.max(S.stats.maxStacks, b.stacks);
  }
  var foe = foeOf(b);
  if (b.pulled && !b.aoDamaged){
    b.aoDamaged = true;
    S.stats.aoHit++;
    sfx("aoHit");
    var aoSrc = (b.pulledVortex && b.pulledVortex.source) || foe;
    var aoHitDmg = (b.pulledVortex && b.pulledVortex.shinjuku) ? 9 : 3.5; /* 新宿苍撞击 9 点；原苍撞墙 3.5 */
    var aoHitDealt = dealDamage(b, aoHitDmg, aoSrc,
      { skill:true, bonus:b.pulledVortex ? b.pulledVortex.bonus : null, color:"#38bdf8", big:aoHitDmg >= 9 });
    creditShinjukuAo(b.pulledVortex, aoHitDealt);
    if (aoHitDealt > 0 && !(b.pulledVortex && b.pulledVortex.bonus != null))
      registerAoAkaHit(aoSrc, b, "ao", b.pulledVortex ? b.pulledVortex.x : b.x, b.pulledVortex ? b.pulledVortex.y : b.y, b.pulledVortex);
    if (S.phase !== "fight") return;
  }
  if (S.time < b.wallBonusUntil){
    b.wallBonusUntil = 0;
    sfx("akaHit", 0.7);
    var wbSrc = b.wallBonusSource || foe;
    var wbDealt = dealDamage(b, b.wallBonusDmg || 4.5, wbSrc, { skill:true, color:"#f87171" }); /* 赫撞墙追加：原 4.5 / 新宿 6 */
    if (wbDealt > 0) shinjukuSkillHeal(wbSrc, 3); /* 反转术式：赫撞墙追加命中回 3 血 */
    b.wallBonusDmg = 0; b.wallBonusSource = null;
  }
}
function tickDots(b, dt){
  /* 火焰箭灼烧（所有地图）：8 秒、每秒 1 点，重复命中刷新不叠层；
     命中后每满 1 秒结算 1 点，最后一跳在持续时间结束时结算（共 8 跳） */
  if (b.sukunaBurnUntil && b.sukunaBurnNextTick){
    if (!S.headless && !b.isClone && S.time < b.sukunaBurnUntil && rng() < 0.55){
      S.particles.push({ x:b.x+rand(-b.r,b.r)*0.7, y:b.y+rand(-4,b.r*0.6),
        vx:rand(-16,16), vy:rand(-110,-60), life:0.45, maxLife:0.45,
        color:rng()<0.5?"#ff6b35":"#ffb347", size:rand(3,6) });
    }
    while (b.alive && S.phase === "fight" &&
           b.sukunaBurnNextTick <= b.sukunaBurnUntil + 1e-9 &&
           S.time + 1e-9 >= b.sukunaBurnNextTick){
      var burnSrc = b.sukunaBurnSource || foeOf(b);
      var burnDps = tuneOf(burnSrc.def, "burnDps", 1);
      b.sukunaBurnNextTick += 1;
      S.stats.sukunaBurnTicks++;
      if (!b.isClone) sfx("burnTick", 0.7);
      dealDamage(b, burnDps, burnSrc, { dot:true, color:"#fb923c", quiet:b.isClone });
    }
    if (S.phase !== "fight") return;
    if (S.time >= b.sukunaBurnUntil && b.sukunaBurnNextTick > b.sukunaBurnUntil + 1e-9){
      b.sukunaBurnUntil = 0; b.sukunaBurnNextTick = 0;
      b.sukunaBurnSource = null; b.sukunaBurnSlashReady = false;
    }
  }
  /* 流血（无上限）：每层每秒 0.5 点（每 0.5 秒结算一次、每次扣层数×0.25） */
  if (b.bleed > 0){
    if (!S.headless && !b.isClone && rng() < 0.6){
      S.particles.push({ x:b.x+rand(-b.r,b.r)*0.75, y:b.y+rand(-b.r*0.4,b.r*0.7),
        vx:rand(-14,14), vy:rand(50,120), life:0.45, maxLife:0.45,
        color:rng()<0.6?"#dc2626":"#991b1b", size:rand(2.5,4.5) });
    }
    b.bleedAcc += dt;
    if (b.bleedAcc >= 0.5){
      b.bleedAcc = 0;
      var bleedSrc = b.bleedSource || foeOf(b);
      dealDamage(b, b.bleed * tuneOf(bleedSrc.def, "bleedDps", 0.5) * 0.5, bleedSrc,
        { dot:true, color:"#ef4444", quiet:b.isClone, textSize:15 });
    }
  }
}


/* 主球互撞结算：双方各打对方一下并触发各自命中机制 */
function settleMainCollision(A, B){
  sfx("hit");
  var order = rng() < 0.5 ? [A,B] : [B,A];
  for (var oi=0; oi<2; oi++){
    var atk = order[oi], def = atk === A ? B : A; /* 撞谁打谁（多人时不打最近的另一个） */
    if (!atk.alive || !def.alive || S.phase !== "fight") break;
    if (def.pulled && !def.aoDamaged){
      def.aoDamaged = true;
      S.stats.aoHit++;
      sfx("aoHit");
      var aoSrc2 = (def.pulledVortex && def.pulledVortex.source) || atk;
      var aoHitDmg2 = (def.pulledVortex && def.pulledVortex.shinjuku) ? 9 : 3.5; /* 新宿苍撞击 9 点；原苍撞球 3.5 */
      var aoHitDealt2 = dealDamage(def, aoHitDmg2, aoSrc2,
        { skill:true, bonus:def.pulledVortex ? def.pulledVortex.bonus : null, color:"#38bdf8", big:aoHitDmg2 >= 9 });
      creditShinjukuAo(def.pulledVortex, aoHitDealt2);
      if (aoHitDealt2 > 0 && !(def.pulledVortex && def.pulledVortex.bonus != null))
        registerAoAkaHit(aoSrc2, def, "ao", def.pulledVortex ? def.pulledVortex.x : def.x, def.pulledVortex ? def.pulledVortex.y : def.y, def.pulledVortex);
      if (S.phase !== "fight") break;
    }
    var collDmg = atk.hitDmg, collOpts = { color:"#ffffff", collision:true };
    /* 日车处刑者之剑只替换木槌挥击这一把武器，身体撞击恢复普通撞击伤害，不再双武器叠加 */
    if (atk.type === "hakari"){
      collDmg = 10; /* 粗糙咒力常驻 10 点 */
      collOpts.textSize = 15 + collDmg * 2.2;
      collOpts.color = "#fbbf24";
    }
    var isShadowHit = !!atk.shadowBoost;
    if (isShadowHit){
      atk.shadowBoost = false;
      collDmg = atk.shadowBoostDmg || atk.hitDmg * 2; /* 影子潜行后撞击伤害翻倍 */
      collOpts.color = "#a5b4fc";
      collOpts.big = true;
      sfx("shadowStep", 0.9);
      addParticles(def.x, def.y, 20, "#6366f1", 240, 0.45, 4.5);
      addParticles(atk.x, atk.y, 14, "#1e2a4a", 180, 0.4, 4.5);
    }
    var isEnhanced = (atk.type === "gojo" || atk.type === "gojoShinjuku") && atk.enhancedHit;
    var shinjukuEnhancedBf = false;
    if (isEnhanced){
      atk.enhancedHit = false; atk.miniAoT = 0; atk.miniAoLatchUntil = 0; /* 强化普攻用掉后消失，下次刷新再获得 */
      collDmg = atk.type === "gojoShinjuku" ? atk.hitDmg * 3 : 9; /* 强化普攻撞击：原 9 点 / 新宿 3 倍（9 点） */
      if (atk.type === "gojoShinjuku"){
        atk.shinjukuEnhancedCount = (atk.shinjukuEnhancedCount || 0) + 1;
        if (atk.shinjukuEnhancedCount % 2 === 0){ /* 每隔一次强化普攻：第 2 次附带黑闪（9 血再乘 3 倍共 27 血） */
          shinjukuEnhancedBf = true;
          S.stats.shinjukuEnhancedBlackFlash++;
          maybeCopySkill(atk, "blackFlash", null, 3);
          addText(atk.x, atk.y - atk.r - 20, "黑闪", "#f87171", 18);
        }
      }
      collOpts.color = "#38bdf8";
      collOpts.big = true;
      S.stats.enhanced++;
      sfx("aoHit", 1.1);
      S.shake = Math.max(S.shake, 5);
      addParticles(def.x, def.y, 24, "#38bdf8", 260, 0.5, 4.5);
      addParticles(def.x, def.y, 12, "#2563eb", 180, 0.4, 3.5);
      if (!S.headless) S.waves.push({ x:def.x, y:def.y, r:10, maxR:78,
        life:0.4, maxLife:0.4, color:"#0ea5e9" });
    }
    var isFoldHit = !!atk.foldBoost;
    if (isFoldHit){
      atk.foldBoost = false;
      collDmg = atk.foldBoostDmg || 32; /* 空间折叠后撞击 32 点 */
      collOpts.color = "#7dd3fc";
      collOpts.big = true;
      sfx("spaceFold", 0.9);
      addParticles(def.x, def.y, 22, "#7dd3fc", 250, 0.45, 4.5);
      addParticles(def.x, def.y, 12, "#f9a8d4", 180, 0.4, 4);
    }
    var isDashHit = !!atk.dashHitReady;
    if (isDashHit){
      atk.dashHitReady = false;
      collDmg *= 1.5; /* 虎杖体术冲刺撞击伤害 +50% */
      collOpts.color = "#fb7185"; collOpts.big = true;
      sfx("dashPunch", 0.9);
      addParticles(def.x, def.y, 20, "#fb7185", 250, 0.45, 4.5);
    }
    var isBlackFlash = !!atk.blackFlashReady || shinjukuEnhancedBf;
    if (isBlackFlash){
      atk.blackFlashReady = false;
      collDmg *= shinjukuEnhancedBf ? 3 : (atk.blackFlashMul || 2); /* 黑闪：虎杖翻倍 / 七海三倍 / 新宿强化普攻黑闪三倍 */
      collOpts.color = "#f87171"; collOpts.big = true;
    }
    var isRatioCrit = false;
    if (atk.type === "nanami"){
      /* 七三：初始 50% 暴击翻倍，未触发 +10%，触发后变回 50%；
         黑闪与暴击同时触发时再增加 50% 伤害 */
      if (rng() < atk.critChance){
        isRatioCrit = true;
        collDmg *= 2;
        atk.critChance = 0.5;
        S.stats.ratioCrit++;
        sfx("ratioCrit");
        collOpts.color = "#fde047"; collOpts.big = true;
        ratioCritFx(def); /* 蓝黄闪电从敌方身体四散 */
        if (isBlackFlash){
          collDmg *= 1.5; /* 黑闪+暴击同时触发：再 +50% 伤害 */
          S.stats.nanamiBlackCrit++;
          addText(def.x, def.y - def.r - 40, "黑闪暴击!", "#fde047", 19);
        }
      } else {
        atk.critChance = Math.min(1, atk.critChance + 0.1);
      }
    }
    /* 真希撞击：双子同在 +30%（15.6），游云横扫主体 12 点 + 范围溅射 8 点击退；
       天与咒缚撞击 9 点，冲刺撞击 12 点并减速 80% 两秒；共鸣下一击翻倍 */
    var isMakiSweep = false, isMakiDash = false, twinMul = 1;
    if (atk.type === "makimai"){
      if (atk.twinDashReady && atk.twinAwakened){
        isMakiDash = true; atk.twinDashReady = false; collDmg = 12;
        collOpts.color = "#4ade80"; collOpts.big = true;
      } else if (atk.twinSweepReady && !atk.twinAwakened){
        isMakiSweep = true; atk.twinSweepReady = false; atk.twinSweepT = skillCdOf(atk, atk.def.tune.sweepCd, "twinSweepT"); collDmg = 12; /* 横扫主体 12 点 + 范围溅射 8 点；用掉后重新计 3 秒 */
        collOpts.color = "#4ade80"; collOpts.big = true;
        maybeCopySkill(atk, "makiSweep");
      } else if (!atk.twinAwakened){
        collDmg = atk.hitDmg * 1.3; /* 咒具近战撞击伤害 +30% */
      }
      twinMul = peekTwinResonance(atk);
      if (twinMul > 1){ collDmg *= twinMul; collOpts.color = "#fde68a"; collOpts.big = true; }
    } else if (atk.twinDashReady && atk.twinDashCopied){
      isMakiDash = true; atk.twinDashReady = false; collDmg = 12;
      collOpts.color = "#4ade80"; collOpts.big = true; collOpts.bonus = atk.twinDashBonus;
    }
    /* 咒术交流会专属最大生命百分比追加（原地图 pctDmg 在 dealDamage 内为 0）：
       甚尔撞击 0.2%、秤撞击 1.5%、真希撞击 1%/天与咒缚冲刺 2%、
       七海七三暴击 2.5% + 黑闪 3.5%（同时触发叠加）、虎杖黑闪 2.5% */
    if (atk.type === "toji") collOpts.pctDmg = 0.002; /* 甚尔撞击咒术交流会额外敌方最大生命 0.2% */
    else if (atk.type === "hakari") collOpts.pctDmg = 0.015;
    else if (atk.type === "makimai" || isMakiDash) collOpts.pctDmg = isMakiDash ? 0.02 : 0.01;
    else if (atk.type === "nanami") collOpts.pctDmg = (isRatioCrit ? 0.025 : 0) + (isBlackFlash ? 0.035 : 0);
    else if (atk.type === "yuji" && isBlackFlash) collOpts.pctDmg = 0.025;
    /* 撞击型技能附加 0.5% 敌方最大生命：七海七三暴击/黑闪、虎杖体术冲刺撞击/黑闪
       所有地图生效，真希游云横扫主体/天与咒缚冲刺重击只限死灭回游
       （普通撞击不附加，见 06-combat dealDamage） */
    if ((atk.type === "yuji" && (isDashHit || isBlackFlash)) ||
        (atk.type === "nanami" && (isRatioCrit || isBlackFlash)) ||
        (atk.type === "makimai" && (isMakiSweep || isMakiDash)))
      collOpts.cullingSkillPct = true;
    /* 鹿紫云撞墙叠加层数在本次撞击开始时锁定：命中后清零，但本次撞击的吸附仍按锁定层数判定 */
    var kashimoCharge = atk.type === "kashimo" ? (atk.kashimoStacks || 0) : 0;
    var collDealt = dealDamage(def, collDmg, atk, collOpts);
    if (S.phase !== "fight") break;
    registerCollisionTrigger(atk, false); /* 撞击计数：撞人算一次 */
    if (isBlackFlash && collDealt > 0 && def.alive){
      blackFlashFx(atk, def);
      var bkd = Math.hypot(def.x - atk.x, def.y - atk.y) || 1;
      if (!naoyaImmune(def)){
        def.vx += (def.x - atk.x)/bkd * 460; /* 黑闪强击退 */
        def.vy += (def.y - atk.y)/bkd * 460;
        applyKnock(def, 0.29); /* 2 级击退：期间无法放技能、无法主动移动 */
      }
    }
    if (collDealt > 0 && S.phase === "fight" && (atk.type === "makimai" || isMakiDash)){
      if (isMakiSweep){
        S.stats.makiSweep++;
        sfx("makiSweep");
        S.slashFx.push({ x:def.x, y:def.y, ang:rand(0, Math.PI), t:0.28, maxT:0.28, color:"#4ade80", len:150 });
        addParticles(def.x, def.y, 24, "#22c55e", 260, 0.5, 4.5);
        addText(atk.x, atk.y - atk.r - 18, "游云横扫", "#4ade80", 17);
        if (def.alive && !naoyaImmune(def)){
          var swkd = Math.hypot(def.x - atk.x, def.y - atk.y) || 1;
          def.vx += (def.x - atk.x)/swkd * 430; def.vy += (def.y - atk.y)/swkd * 430;
          applyKnock(def, 0.27); /* 游云横扫击退 */
        }
        makiSweepSplash(atk, def, null);
        if (S.phase !== "fight") break;
      }
      if (isMakiDash){
        S.stats.makiDashHit++;
        sfx("slash", 1.1);
        S.slashFx.push({ x:def.x, y:def.y, ang:rand(0, Math.PI), t:0.3, maxT:0.3, color:"#bbf7d0", len:160 });
        addParticles(def.x, def.y, 30, "#22c55e", 300, 0.55, 5);
        S.shake = Math.max(S.shake, 6);
        if (def.alive) applyMakiDashSlow(def);
        if (def.alive) makiDashImpact(atk, def, collOpts.bonus != null ? collOpts.bonus : null); /* 重击巨大击退，撞墙再追击 */
      }
      if (atk.type === "makimai"){
        if (twinMul > 1) clearTwinResonance(atk);
        if (def.alive){
          registerTwinHit(atk, "maki");
          if (!isMakiDash && !naoyaImmune(def)){ /* 咒具贴身追打：撞中把对方拉向自己（天与咒缚重击是巨大击退，不拉回） */
            var mkd2 = Math.hypot(atk.x - def.x, atk.y - def.y) || 1;
            def.vx += (atk.x - def.x)/mkd2 * 230;
            def.vy += (atk.y - def.y)/mkd2 * 230;
          }
        }
      }
    }
    if (atk.type === "yuji" && collDealt > 0 && def.alive && S.phase === "fight"){
      /* 径庭拳：撞击命中后 0.5 秒二段冲击，伤害为撞击的 0.7 倍 */
      S.events.push({ at:S.time + 0.5, kind:"divergent", source:atk, foe:def, dmg:collDmg * 0.7 });
    }
    if (isFoldHit && collDealt > 0 && def.alive){
      if (controlImmune(def)) showImmune(def); /* 15 层直哉/强化花御免疫空间震荡减速 */
      else {
        def.spaceSlow++; /* 空间震荡：对方移速 -10%，无上限 */
        addText(def.x, def.y - def.r - 14, "震荡×" + def.spaceSlow, "#7dd3fc", 15);
      }
    }
    /* 直哉/七海撞击吸附：每次撞击把敌方吸向自己，让后续攻击更好命中 */
    if ((atk.type === "naoya" || atk.type === "nanami") && collDealt > 0 && def.alive && S.phase === "fight"){
      var nkd = Math.hypot(atk.x - def.x, atk.y - def.y);
      var nux, nuy;
      if (nkd > 4){ nux = (atk.x - def.x)/nkd; nuy = (atk.y - def.y)/nkd; }
      else { var nsp = Math.hypot(atk.vx, atk.vy) || 1; nux = atk.vx/nsp; nuy = atk.vy/nsp; }
      if (!controlImmune(def)){ /* 强化花御免疫撞击吸附 */
        def.vx += nux * 240; def.vy += nuy * 240;
        if (atk.type === "naoya") S.stats.naoyaSuction++; else S.stats.nanamiSuction++;
        addParticles(def.x, def.y, 9, "#fde68a", 150, 0.35, 3.5);
      }
    }
    /* 鹿紫云加速后吸附：撞墙叠加加速状态下撞击，轻微把敌方吸向自己贴身追打
       （同直哉/七海撞击吸附力度；没有叠加层数时不吸附） */
    if (atk.type === "kashimo" && kashimoCharge > 0 && collDealt > 0 && def.alive && S.phase === "fight"){
      var kkd = Math.hypot(atk.x - def.x, atk.y - def.y);
      var kux, kuy;
      if (kkd > 4){ kux = (atk.x - def.x)/kkd; kuy = (atk.y - def.y)/kkd; }
      else { var ksp = Math.hypot(atk.vx, atk.vy) || 1; kux = atk.vx/ksp; kuy = atk.vy/ksp; }
      if (!controlImmune(def)){ /* 强化花御/15 层直哉免疫撞击吸附 */
        def.vx += kux * 240; def.vy += kuy * 240;
        S.stats.kashimoSuction++;
        addParticles(def.x, def.y, 9, "#fde047", 150, 0.35, 3.5);
      }
    }
    /* 天空操术：乌鹭撞击击退更远 */
    if (atk.type === "uro" && collDealt > 0 && def.alive && !naoyaImmune(def)){
      var ukd = Math.hypot(def.x - atk.x, def.y - atk.y) || 1;
      def.vx += (def.x - atk.x)/ukd * 280;
      def.vy += (def.y - atk.y)/ukd * 280;
      addParticles(def.x, def.y, 10, "#bae6fd", 200, 0.35, 3.5);
    }
    /* 甚尔普攻·释魂刀：砍中把对手击退一小段，撞击两次（命中计数）挥游云连招，另有每 3 秒时间触发 */
    if (atk.type === "toji" && collDealt > 0 && def.alive){
      S.stats.soul++;
      sfx("slash", 0.9);
      var skd = Math.hypot(def.x - atk.x, def.y - atk.y) || 1;
      var skx = (def.x - atk.x)/skd, sky = (def.y - atk.y)/skd;
      if (!naoyaImmune(def)){ def.vx += skx * 310; def.vy += sky * 310; applyKnock(def, 0.19); } /* 释魂刀击退 */
      S.slashFx.push({ x:def.x, y:def.y, ang:Math.atan2(sky, skx) + 0.7,
        t:0.24, maxT:0.24, color:"#e7e5e4", len:104 });
      addParticles(def.x, def.y, 10, "#e7e5e4", 200, 0.35, 3.5);
      if (canUseSkills(atk)){
        if (countHit(atk, "yunCount", 2)) queueTojiYun(atk, def); /* 撞击两次触发游云，并重置 3 秒计时 */
      }
    }
    /* 鹿紫云连击：每层连击多撞一下（层数在本次碰撞开始时锁定） */
    if (atk.type === "kashimo" && atk.comboLayers > 0){
      var extraHits = atk.comboLayers; /* 无上限：对方倒下或对局结束即停 */
      for (var eh=0; eh<extraHits && S.phase === "fight" && def.alive; eh++){
        sfx("hit", 0.45);
        addParticles(def.x, def.y, 5, "#fde047", 190, 0.32, 3.5);
        dealDamage(def, atk.hitDmg, atk, { color:"#fde047", collision:true, textSize:16 });
      }
      if (S.phase !== "fight") break;
    }
    /* 鹿紫云撞墙叠加：整段撞击（含连击多段）打完后效果移除，重新叠加 */
    if (atk.type === "kashimo" && atk.kashimoChargePendingClear){
      atk.kashimoChargePendingClear = false;
      atk.kashimoStacks = 0;
      addParticles(atk.x, atk.y, 10, "#fde047", 150, 0.35, 3.5);
    }
    /* 胀相穿血已改每 1.9 秒时间触发，撞敌方不再攒点。 */
    if (S.phase !== "fight") break;
    if (atk.type === "naoya"){
      if (atk.stackCd <= 0){
        atk.stackCd = 0.22;
        atk.stacks = atk.stacks + 3; /* 撞敌方叠 3 层（回退旧版），无上限 */
        S.stats.maxStacks = Math.max(S.stats.maxStacks, atk.stacks);
      }
      if (canUseSkills(atk)) atk.freezeCount++;
      if (atk.freezeCount >= 2 && canUseSkills(atk)){ /* 帧定格：撞击两次触发 */
        atk.freezeCount = 0;
        S.stats.freeze++;
        maybeCopySkill(atk, "freezeNaoya");
        var naoyaBlocked = (def.type === "toji" && def.blockCharges > 0) ||
                           ((def.type === "gojo" || def.type === "gojoShinjuku") && def.barrier);
        /* 定格附带 8 点伤害（不让对方直哉再额外掉 1 层），自己回 10 血；被格挡则整段无效 */
        dealDamage(def, 8, atk, { skill:true, noStackDrop:true, color:"#fde68a" });
        if (S.phase === "fight" && def.alive && !naoyaBlocked)
          applyStun(def, 1); /* 定格 = 眩晕级硬控：直哉被定格时掉 5 层在 applyStun 内 */
        addParticles(def.x, def.y, 14, "#fde68a", 150, 0.4, 3.5);
        if (S.phase === "fight" && !naoyaBlocked) heal(atk, 10);
        if (S.phase !== "fight") break;
      }
    }
    if (atk.type === "mahito" && canUseSkills(atk) && !(S.time < def.jackpotUntil)){
      maybeCopySkill(atk, "transform");
      applyTransform(def);
    }
    /* 宿球捌已改为解命中 3 次触发，不再碰撞触发 */
  }
}
/* 分身与敌方本体互撞结算；返回 false 表示对局已结束 */
function settleCloneHit(cl, enemy, own){
  cl.collisionCd = 0.8;
  sfx("cloneHit", 0.75);
  if (cl.isShikigami && (cl.shikiKind === "dogBlack" || cl.shikiKind === "dogWhite" ||
      cl.shikiKind === "gyokuken")) sfx("dogBite", 0.8);
  if (cl.hitDmg > 0 || (cl.shikiPctDmg || 0) > 0){
    var dragonDashing = cl.curseKind === "dragon" && cl.dragonDashPhase === "charge" &&
                        S.time < cl.dragonDashUntil && cl.dragonDashDmg > 0;
    var clHitDmg = dragonDashing ? cl.dragonDashDmg : cl.hitDmg;
    var maiMul = 1;
    if (cl.isTwin){ /* 真依撞击同样可吃共鸣翻倍 */
      maiMul = peekTwinResonance(twinMainOf(cl));
      clHitDmg *= maiMul;
    }
    var dToEnemy = dealDamage(enemy, clHitDmg, cl,
      { color: cl.curseKind === "dragon" ? "#5eead4" :
               (cl.isCurse ? "#c4b5fd" : (cl.isShikigami ? "#a5b4fc" : "#c7d2fe")),
        collision:true, bonus:cl.dmgBonus, quiet:cl.gen > 1, big:dragonDashing,
        pctDmgAll:cl.shikiPctDmg || 0 }); /* 双犬咬 0.3% / 玉犬咬 1.3% / 贯牛撞 2.0% 敌方最大生命 */
    if (cl.curseKind === "dragon" && dToEnemy > 0){
      if (dragonDashing){
        /* 冲刺撞击结算一次后恢复盘旋；冲刺命中不计入下一次蓄势计数 */
        if (cl.dragonDashKind === "bind") S.stats.dragonBindDashHit++;
        else S.stats.dragonDashHit++;
        cl.dragonDashPhase = ""; cl.dragonDashUntil = 0; cl.dragonDashDmg = 0;
        cl.dragonDashKind = ""; cl.dragonDashTarget = null;
        S.shake = Math.max(S.shake, 5);
        addParticles(enemy.x, enemy.y, 24, "#2dd4bf", 280, 0.5, 4.5);
        addParticles(enemy.x, enemy.y, 14, "#f8fafc", 200, 0.45, 4);
      } else if (enemy.alive && S.phase === "fight"){
        /* 虹龙自身每命中 3 次后冲刺，冲刺撞击额外 +30% 伤害 */
        cl.dragonHitCount = (cl.dragonHitCount || 0) + 1;
        if (cl.dragonHitCount >= 3){
          cl.dragonHitCount = 0;
          startDragonDash(cl, enemy, 9, "combo"); /* 虹龙撞 3 次后冲刺 9 血 */
        }
      }
    }
    if (S.phase !== "fight") return false;
    /* 贯牛：撞击命中两次后消失（没打掉血不算命中；消失后敌方不再回撞它） */
    if (cl.isShikigami && cl.shikiKind === "bull" && dToEnemy > 0){
      cl.bullHits = (cl.bullHits || 0) + 1;
      S.stats.megumiBullHit++;
      addText(cl.x, cl.y - cl.r - 16, "贯牛 " + cl.bullHits + "/2", "#fbbf24", 16);
      if (cl.bullHits >= 2){
        cl.alive = false;
        addParticles(cl.x, cl.y, 24, "#1e2a4a", 200, 0.5, 5);
        addParticles(cl.x, cl.y, 12, "#fbbf24", 170, 0.45, 4);
        return true;
      }
    }
    if (cl.isTwin && dToEnemy > 0 && S.phase === "fight"){
      if (maiMul > 1) clearTwinResonance(twinMainOf(cl));
      if (enemy.alive) registerTwinHit(twinMainOf(cl), "mai");
    }
    if (dToEnemy > 0 && own.type === "mahito" && !cl.isCurse) applyTransform(enemy);
    if (cl.curseKind === "dragon" && dToEnemy > 0 && enemy.alive){
      /* 虹龙盘旋撞击：减速敌人 25% 持续 1.5 秒（甚尔/15 层直哉免疫减速） */
      S.stats.dragonHits++;
      if (controlImmune(enemy)) showImmune(enemy);
      else if (enemy.type !== "toji"){
        enemy.dragonSlowUntil = Math.max(enemy.dragonSlowUntil || 0, S.time + 1.5);
        addText(enemy.x, enemy.y - enemy.r - 16, "减速", "#5eead4", 15);
      }
      addParticles(enemy.x, enemy.y, 14, "#2dd4bf", 210, 0.45, 4);
      addParticles(enemy.x, enemy.y, 8, "#f8fafc", 150, 0.4, 3.5);
    }
  }
  var cloneHitDmg = enemy.hitDmg, wasFold = !!enemy.foldBoost, enemyCloneEnhancedBf = false; /* 日车剑只替换木槌挥击，撞召唤物也是普通撞击 */
  var cloneHitBonus = null, enemyDash = false, enemySweep = false, enemyTwinMul = 1;
  if (enemy.twinDashReady && (enemy.twinAwakened || enemy.twinDashCopied)){
    enemyDash = true; enemy.twinDashReady = false; cloneHitDmg = 12;
    if (enemy.twinDashCopied) cloneHitBonus = enemy.twinDashBonus;
  } else if (enemy.type === "makimai" && enemy.twinSweepReady && !enemy.twinAwakened){
    enemySweep = true; enemy.twinSweepReady = false; enemy.twinSweepT = skillCdOf(enemy, enemy.def.tune.sweepCd, "twinSweepT"); cloneHitDmg = 12;
    maybeCopySkill(enemy, "makiSweep");
  } else if (enemy.type === "makimai" && !enemy.twinAwakened){
    cloneHitDmg = enemy.hitDmg * 1.3;
  }
  if (enemy.type === "makimai"){
    enemyTwinMul = peekTwinResonance(enemy);
    cloneHitDmg *= enemyTwinMul;
  }
  if (enemy.foldBoost){
    enemy.foldBoost = false;
    cloneHitDmg = enemy.foldBoostDmg || 32;
    sfx("spaceFold", 0.8);
  } else if (enemy.shadowBoost){
    enemy.shadowBoost = false;
    cloneHitDmg = enemy.shadowBoostDmg || enemy.hitDmg * 2;
    sfx("shadowStep", 0.8);
  } else if ((enemy.type === "gojo" || enemy.type === "gojoShinjuku") && enemy.enhancedHit){
    enemy.enhancedHit = false; enemy.miniAoT = 0; enemy.miniAoLatchUntil = 0;
    cloneHitDmg = enemy.type === "gojoShinjuku" ? enemy.hitDmg * 3 : 9; /* 强化普攻撞击 9 点 */
    S.stats.enhanced++;
    sfx("aoHit", 1.0);
    if (enemy.type === "gojoShinjuku"){
      enemy.shinjukuEnhancedCount = (enemy.shinjukuEnhancedCount || 0) + 1;
      if (enemy.shinjukuEnhancedCount % 2 === 0){ /* 每第 2 次强化普攻附带黑闪，撞召唤物同样触发 */
        enemyCloneEnhancedBf = true;
        S.stats.shinjukuEnhancedBlackFlash++;
        maybeCopySkill(enemy, "blackFlash", null, 3);
        addText(enemy.x, enemy.y - enemy.r - 20, "黑闪", "#f87171", 18);
      }
    }
  }
  var enemyDashHit = !!enemy.dashHitReady; /* 虎杖体术冲刺撞击标记（死灭回游 0.5% 附加判定用） */
  if (enemy.dashHitReady){
    enemy.dashHitReady = false;
    cloneHitDmg *= 1.5;
  }
  var cloneBlackFlash = !!enemy.blackFlashReady || enemyCloneEnhancedBf;
  if (cloneBlackFlash){
    enemy.blackFlashReady = false;
    cloneHitDmg *= enemyCloneEnhancedBf ? 3 : (enemy.blackFlashMul || 2);
  }
  var cloneRatioCrit = false;
  if (enemy.type === "nanami"){
    /* 七三初始 50% 暴击；黑闪与暴击同时触发再 +50% 伤害 */
    if (rng() < enemy.critChance){
      cloneRatioCrit = true;
      cloneHitDmg *= 2;
      enemy.critChance = 0.5;
      S.stats.ratioCrit++;
      sfx("ratioCrit", 0.8);
      ratioCritFx(cl); /* 蓝黄闪电从敌方身体四散 */
      if (cloneBlackFlash){
        cloneHitDmg *= 1.5;
        S.stats.nanamiBlackCrit++;
        addText(cl.x, cl.y - cl.r - 34, "黑闪暴击!", "#fde047", 17);
      }
    } else {
      enemy.critChance = Math.min(1, enemy.critChance + 0.1);
    }
  }
  /* 咒术交流会专属百分比追加同主球互撞（按被撞目标最大生命算） */
  var clonePct = 0;
  if (enemy.type === "toji") clonePct = 0.002;
  else if (enemy.type === "hakari") clonePct = 0.015;
  else if (enemy.type === "makimai" || enemyDash) clonePct = enemyDash ? 0.02 : 0.01;
  else if (enemy.type === "nanami") clonePct = (cloneRatioCrit ? 0.025 : 0) + (cloneBlackFlash ? 0.035 : 0);
  else if (enemy.type === "yuji" && cloneBlackFlash) clonePct = 0.025;
  var kashimoChargeClone = enemy.type === "kashimo" ? (enemy.kashimoStacks || 0) : 0;
  var dToClone = dealDamage(cl, cloneHitDmg, enemy,
    { color: enemyDash || enemySweep ? "#4ade80" : "#ffffff", quiet:true, bonus:cloneHitBonus, pctDmg:clonePct,
      /* 七海/虎杖撞击型技能打召唤物同样附加 0.5% 目标最大生命（所有地图，复制冲刺不带）；
         真希撞击型技能只限死灭回游 */
      cullingSkillPct: (enemy.type === "yuji" && (enemyDashHit || cloneBlackFlash)) ||
                       (enemy.type === "nanami" && (cloneRatioCrit || cloneBlackFlash)) ||
                       (enemy.type === "makimai" && (enemySweep || enemyDash)) });
  if (S.phase === "fight") registerCollisionTrigger(enemy, false); /* 主球撞召唤物也算撞击一次 */
  /* 鹿紫云连击多段可打真人分身（同打本体口径；多段命中受被动电击
     0.2 秒内置 CD 约束，不会一段叠一层） */
  if (enemy.type === "kashimo" && isMahitoClone(cl) && enemy.comboLayers > 0 &&
      dToClone > 0 && S.phase === "fight"){
    var cloneExtraHits = enemy.comboLayers;
    for (var ceh=0; ceh<cloneExtraHits && S.phase === "fight" && cl.alive; ceh++){
      sfx("hit", 0.45);
      addParticles(cl.x, cl.y, 5, "#fde047", 190, 0.32, 3.5);
      dealDamage(cl, enemy.hitDmg, enemy, { color:"#fde047", collision:true, textSize:16 });
    }
    if (S.phase !== "fight") return false;
  }
  if (cloneBlackFlash && dToClone > 0 && cl.alive) blackFlashFx(enemy, cl);
  if (dToClone > 0 && S.phase === "fight" && (enemy.type === "makimai" || enemyDash)){
    if (enemySweep){
      S.stats.makiSweep++;
      sfx("makiSweep");
      S.slashFx.push({ x:cl.x, y:cl.y, ang:rand(0, Math.PI), t:0.28, maxT:0.28, color:"#4ade80", len:150 });
      makiSweepSplash(enemy, cl, null);
    }
    if (enemyDash){
      S.stats.makiDashHit++;
      sfx("slash", 1.1);
      if (cl.alive) applyMakiDashSlow(cl);
      if (cl.alive) makiDashImpact(enemy, cl, cloneHitBonus); /* 重击巨大击退，撞墙再追击 */
    }
    if (enemy.type === "makimai"){
      if (enemyTwinMul > 1) clearTwinResonance(enemy);
      if (cl.alive) registerTwinHit(enemy, "maki");
    }
    if (S.phase !== "fight") return false;
  }
  if (enemy.type === "yuji" && dToClone > 0 && cl.alive && S.phase === "fight")
    S.events.push({ at:S.time + 0.5, kind:"divergent", source:enemy, foe:cl, dmg:cloneHitDmg * 0.7 }); /* 径庭拳二段 0.7 倍 */
  if (dToClone > 0 && cl.alive){
    if (wasFold) cl.spaceSlow++;
    if (enemy.type === "uro"){
      var ukd2 = Math.hypot(cl.x - enemy.x, cl.y - enemy.y) || 1;
      cl.vx += (cl.x - enemy.x)/ukd2 * 300;
      cl.vy += (cl.y - enemy.y)/ukd2 * 300;
    }
  }
  if (enemy.type === "naoya" || enemy.type === "nanami"){
    /* 直哉/七海撞击吸附召唤物，同样轻微吸向自己 */
    if (cl.alive && dToClone > 0){
      var ckd2 = Math.hypot(enemy.x - cl.x, enemy.y - cl.y) || 1;
      cl.vx += (enemy.x - cl.x)/ckd2 * 220;
      cl.vy += (enemy.y - cl.y)/ckd2 * 220;
      if (enemy.type === "naoya") S.stats.naoyaSuction++; else S.stats.nanamiSuction++;
      addParticles(cl.x, cl.y, 7, "#fde68a", 140, 0.32, 3.2);
    }
    if (enemy.type === "naoya" && enemy.stackCd <= 0){
      enemy.stackCd = 0.22;
      enemy.stacks = enemy.stacks + 3; /* 撞敌方叠 3 层（回退旧版），无上限 */
      S.stats.maxStacks = Math.max(S.stats.maxStacks, enemy.stacks);
    }
  }
  /* 鹿紫云加速后吸附召唤物，同样轻微吸向自己（撞召唤物不清零叠加，同由基口径） */
  if (enemy.type === "kashimo" && kashimoChargeClone > 0 && cl.alive && dToClone > 0){
    var ckd3 = Math.hypot(enemy.x - cl.x, enemy.y - cl.y) || 1;
    cl.vx += (enemy.x - cl.x)/ckd3 * 220;
    cl.vy += (enemy.y - cl.y)/ckd3 * 220;
    S.stats.kashimoSuction++;
    addParticles(cl.x, cl.y, 7, "#fde047", 140, 0.32, 3.2);
  }
  return true;
}
/* 直哉撞击不减速：碰撞后速度大小不低于碰撞前 */
function preserveNaoyaSpeed(b, beforeSpd, beforeVx, beforeVy){
  if (b.type !== "naoya") return;
  var after = Math.hypot(b.vx, b.vy);
  if (after >= beforeSpd) return;
  if (after > 0.01){ b.vx *= beforeSpd/after; b.vy *= beforeSpd/after; }
  else { b.vx = beforeVx; b.vy = beforeVy; }
}
function stepOnce(dt){
  if (S.phase === "countdown"){
    S.countT -= dt;
    if (S.countT <= 0) S.phase = "fight";
    S.balls.forEach(function(b){ syncNueVisual(b, dt); });
    updateFx(dt);
    return;
  }
  if (S.phase !== "fight"){ updateFx(dt); return; }
  S.time += dt;
  S.pairCd = Math.max(0, S.pairCd - dt);
  if (S.pairCds) for (var pk2 in S.pairCds) S.pairCds[pk2] = Math.max(0, S.pairCds[pk2] - dt);
  var A = S.balls[0], B = S.balls[1]; /* 兼容旧签名；多人逻辑走 S.balls 全表 */
  /* 日车领域审判：双方木栅栏围住无法移动，审判期间其余战斗整体暂停 */
  if (S.judge){ updateJudge(dt); updateFx(dt); return; }

  /* ---- 适应轮盘：每转一格减伤 +20%（最高 65%），本体与魔虚罗各回 5 血 ---- */
  S.balls.forEach(function(b){
    while (b.adaptPending > 0){
      b.adaptPending--;
      b.adaptStacks++;
      S.stats.adapt++;
      sfx("adaptWheel");
      if (b.alive){
        addParticles(b.x, b.y, 22, "#e7e5e4", 220, 0.55, 4.5);
        heal(b, 5);
      }
      S.clones.forEach(function(c){
        if (c.alive && c.isMahoraga && c.side === b.side){
          addParticles(c.x, c.y, 22, "#e7e5e4", 240, 0.55, 5);
          heal(c, 5);
        }
      });
    }
  });

  /* ---- 主球技能计时：各角色时间触发 hook 见 10-time-skills.js ---- */
  S.balls.forEach(function(b){
    if (!b.alive || S.phase !== "fight") return;
    runTimeSkills(b, foeOf(b), dt);
  });
  if (S.phase !== "fight"){ updateFx(dt); return; }

  if (stepEvents(A, B, dt) === false){ updateFx(dt); return; }

  if (stepTenZones(dt) === false){ updateFx(dt); return; } /* 十影鄂吐电击圆圈 */

  if (stepNewChars(A, B, dt) === false){ updateFx(dt); return; } /* 花御植物/凰轮/骷髅头/审判触发 */
  if (S.judge){ updateFx(dt); return; }

  if (stepSupernova(A, B, dt) === false){ updateFx(dt); return; }

  if (stepVortexes(A, B, dt) === false){ updateFx(dt); return; }

  if (stepHandAkas() === false){ updateFx(dt); return; } /* 手赫红圈包裹 0.2 秒后爆炸（最大苍吸附状态为本帧最新，被吸住必定炸到） */

  if (stepUnlimitedMuras(dt) === false){ updateFx(dt); return; } /* 无限制茈融合爆炸序列 */

  if (stepMiniAo(A, B, dt) === false){ updateFx(dt); return; }

  if (stepSlashWarns(A, B, dt) === false){ updateFx(dt); return; }

  if (stepSkyRepel(A, B, dt) === false){ updateFx(dt); return; }

  if (stepMainMovement(A, B, dt) === false){ updateFx(dt); return; }

  if (stepCurseOrbs(A, B, dt) === false){ updateFx(dt); return; }

  if (stepAntiStuck(A, B, dt) === false){ updateFx(dt); return; }

  var foeMain = [targetOfSide(1) || firstMainOfSide(1), targetOfSide(0) || firstMainOfSide(0)]; /* 本体倒下后召唤物改打魔虚罗；分身各自取最近敌方主球 */
  if (stepClones(A, B, dt, foeMain) === false){ updateFx(dt); return; }

  if (stepMainCollision(A, B, dt) === false){ updateFx(dt); return; }

  /* ---- 分身之间互相分离，防堆叠粘连 ---- */
  separateClones();

  if (stepCloneCollisions(A, B, dt, foeMain) === false){ updateFx(dt); return; }

  if (stepCulling(dt) === false){ updateFx(dt); return; } /* 死灭回游补给拾取 */

  if (stepProjectiles(A, B, dt) === false){ updateFx(dt); return; }

  if (stepLava(A, B, dt) === false){ updateFx(dt); return; }

  if (stepNails(A, B, dt) === false){ updateFx(dt); return; }

  if (stepMeteors(A, B, dt) === false){ updateFx(dt); return; }

  if (stepTrains(A, B, dt) === false){ updateFx(dt); return; }

  /* 清理死亡分身 */
  S.clones = S.clones.filter(function(c){ return c.alive; });
  S.stats.clonePeak = Math.max(S.stats.clonePeak, S.clones.length);
  /* 鵺视觉跟随同步（不进 clones、不参与任何结算） */
  S.balls.forEach(function(b){ syncNueVisual(b, dt); });
  updateFx(dt);
}

/* ---- stepOnce 各阶段（顺序见 stepOnce；返回 false 表示对局已结束） ---- */
function stepEvents(A, B, dt){
  /* ---- 定时事件 ---- */
  for (var ei=S.events.length-1; ei>=0; ei--){
    var ev = S.events[ei];
    if (S.time >= ev.at){
      S.events.splice(ei,1);
      if (ev.foe && !ev.foe.alive && !ev.foe.isClone){
        var evRt = targetOfSide(ev.foe.side);
        if (evRt) ev.foe = evRt;
      }
      if (ev.kind === "nobaraDetonate" && ev.source.alive && ev.source.type === "nobara" &&
          canUseSkills(ev.source)){
        nobaraDetonate(ev.source); /* 碰撞三次触发的蓝色连线引爆 */
        if (S.phase !== "fight") return false;
      }
      if (ev.kind === "yujiDashStart" && ev.source.alive && ev.source.type === "yuji"){
        startYujiDash(ev.source, !!ev.fromColl); /* 撞击三次触发；内置 CD 中则存着等 CD 好 */
        if (S.phase !== "fight") return false;
      }
      if (ev.kind === "makiDashStart" && ev.source.alive && ev.source.type === "makimai" &&
          ev.source.twinAwakened && !ev.source.twinDashReady && canUseSkills(ev.source)){
        if (startMakiDash(ev.source)) S.stats.makiCollTrigger++;
      }
      if (ev.kind === "getoVortex" && ev.source.alive && ev.foe.alive){
        var gb = ev.source, gf = ev.foe, curseN = 0;
        S.clones.forEach(function(c){
          if (c.alive && c.isCurse && c.curseKind !== "dragon" && !c.isHyakki && c.side === gb.side){
            curseN++; c.alive = false;
            addParticles(c.x, c.y, 10, "#a78bfa", 170, 0.45, 4);
          }
        });
        S.clones = S.clones.filter(function(c){ return c.alive; });
        var vdmg = (6 + 4 * curseN) * Math.pow(1.10, gb.growth); /* 漩涡伤害成长每层 +10% */
        S.stats.vortex++;
        maybeCopySkill(gb, "vortex", vdmg);
        sfx("vortexShot");
        S.shake = Math.max(S.shake, 7);
        /* 漩涡射程 500×2.4=1200：本体不在内、召唤物在内时改瞄最近的召唤物 */
        gf = attackTargetOf(gb, 1200);
        var vang = aimAngle(gb, gf, 500);
        S.projectiles.push({ kind:"vortexShot", owner:gb.side, source:gb, aimTarget:gf,
          x:gb.x + Math.cos(vang)*(gb.r + 12), y:gb.y + Math.sin(vang)*(gb.r + 12),
          vx:Math.cos(vang)*500, vy:Math.sin(vang)*500, r:19, dmg:vdmg, life:2.4, hitIds:{}, noCount:true,
          pierceBuilding:true, /* 死灭回游：夏油漩涡穿楼（复制漩涡在 09-skills-c，不带此标记） */
          castBonus:sourceBonus(gb) });
        addParticles(gb.x, gb.y, 30, "#7c3aed", 260, 0.55, 5);
        /* 每释放两次漩涡后召唤百鬼夜行（20 只小鬼，范围伤害后一直存活直到被打死） */
        gb.getoVortexCount = (gb.getoVortexCount || 0) + 1;
        if (gb.getoVortexCount >= 2 && gb.alive && S.phase === "fight"){
          gb.getoVortexCount = 0;
          summonHyakki(gb);
        }
      }
      if (ev.kind === "tojiYun" && ev.source.alive){
        /* 游云连招：三段连打，每段踏步贴近，末段重击强击退，顺带清召唤物 */
        var yb = ev.source, yf = ev.foe;
        if (ev.idx === 0) S.stats.yun++;
        sfx("yun", 0.9);
        yb.yunUntil = S.time + 0.5;
        if (yf.alive){
          var yda = Math.atan2(yf.y - yb.y, yf.x - yb.x);
          var ydist = Math.hypot(yf.x - yb.x, yf.y - yb.y);
          if (ydist > yb.r + yf.r + 6){ /* 踏步追打，不让击退把连招打空 */
            yb.vx = Math.cos(yda) * 560; yb.vy = Math.sin(yda) * 560;
            yb.dashT = Math.max(yb.dashT, 0.16);
          }
          S.slashFx.push({ x:yf.x, y:yf.y, ang:yda + (ev.idx - 1) * 0.85,
            t:0.24, maxT:0.24, color:"#ef4444", len:126 });
          if (ydist < 215){
            var ykd = ydist || 1;
            dealDamage(yf, ev.idx === 2 ? 3.7 : 2.9, yb, /* 游云三段 2.9/2.9/3.7（原 5.8/5.8/7.4 伤害减半） */
              { skill:true, noCount:true, pctDmg:0.002, bonus:ev.copied ? ev.bonus : null, color:"#ef4444", big:ev.idx === 2, /* 游云每段咒术交流会额外敌方最大生命 0.2%（只算主目标） */
                kx:(yf.x - yb.x)/ykd, ky:(yf.y - yb.y)/ykd,
                kpow:ev.idx === 2 ? 520 : 230 });
            if (S.phase !== "fight") return false;
          }
        }
        S.clones.forEach(function(c){
          if (c.alive && c.side !== yb.side && c.uid !== yf.uid &&
              Math.hypot(c.x - yb.x, c.y - yb.y) < 165){
            var ckd = Math.hypot(c.x - yb.x, c.y - yb.y) || 1;
            dealDamage(c, 2.9, yb, { skill:true, noCount:true, bonus:ev.copied ? ev.bonus : null, color:"#ef4444", quiet:true, /* 游云清召唤物 2.9（伤害减半） */
              kx:(c.x - yb.x)/ckd, ky:(c.y - yb.y)/ckd, kpow:420 });
          }
        });
        addParticles(yb.x, yb.y, 14, "#ef4444", 250, 0.4, 4);
      }
      if (ev.kind === "tojiStab" && ev.source.alive && ev.foe.alive){
        /* 天逆鉾突刺必中（所有地图）：触发后斩击锁定敌方当前位置结算，
           前摇期间对方跑多远、转哪个角度都不能空；只有被屏障/万里锁等整段挡下
           （伤害为 0）时不封技能。乙骨复制天逆鉾同样必中。 */
        var stb = ev.source, stf = ev.foe;
        sfx("spear");
        var stAng = Math.atan2(stf.y - stb.y, stf.x - stb.x);
        S.slashFx.push({ x:stf.x, y:stf.y, ang:stAng,
          t:0.26, maxT:0.26, color:"#e2e8f0", len:140 });
        stb.vx = Math.cos(stAng) * stb.speedBase * 0.9;
        stb.vy = Math.sin(stAng) * stb.speedBase * 0.9;
        /* 天逆鉾禁用技能是最高级控制：免疫控制无法抵挡 */
        var stDealt = dealDamage(stf, 4.5, stb, /* 天逆鉾突刺 4.5 点（原 9 点伤害减半） */
          { skill:true, noCount:true, pctDmg:0.012, bonus:ev.copied ? ev.bonus : null, color:"#e2e8f0", big:true }); /* 天逆鉾咒术交流会额外敌方最大生命 1.2% */
        if (stDealt > 0 && S.phase === "fight" && stf.alive){
          S.stats.stabHit++;
          applySilence(stf, 0.5); /* 禁用技能 0.5 秒（可以移动，免疫控制挡不住） */
          addText(stf.x, stf.y - stf.r - 18, "禁用技能", "#c084fc", 16);
          addParticles(stf.x, stf.y, 18, "#c084fc", 230, 0.45, 4);
        }
        if (S.phase !== "fight") return false;
      }
      if (ev.kind === "discharge" && ev.source.alive && ev.foe.alive){
        var kb = ev.source, kf = ev.foe;
        sfx("zap");
        if (ev.idx === 0){
          S.stats.discharge++;
          if (!S.headless) S.bolts.push({ x1:kb.x, y1:kb.y, x2:kf.x, y2:kf.y,
            t:0.2, maxT:0.2, color:"#fde047", width:4 });
          addParticles(kf.x, kf.y, 12, "#fde047", 210, 0.4, 4);
          dealDamage(kf, 3, kb, { skill:true, noCount:true, bonus:ev.copied ? ev.bonus : null, color:"#fde047" });
        } else if (ev.idx === 1){
          /* 电弧弹回自身，不伤自己 */
          if (!S.headless) S.bolts.push({ x1:kf.x, y1:kf.y, x2:kb.x, y2:kb.y,
            t:0.2, maxT:0.2, color:"#fef08a", width:3 });
          addParticles(kb.x, kb.y, 10, "#fef08a", 170, 0.35, 3.5);
        } else {
          if (!S.headless) S.bolts.push({ x1:kb.x, y1:kb.y, x2:kf.x, y2:kf.y,
            t:0.2, maxT:0.2, color:"#fde047", width:4 });
          addParticles(kf.x, kf.y, 12, "#fde047", 210, 0.4, 4);
          dealDamage(kf, 2, kb, { skill:true, noCount:true, bonus:ev.copied ? ev.bonus : null, color:"#fde047" });
        }
        if (S.phase !== "fight") return false;
      }
      if (ev.kind === "thunder" && ev.source.alive && ev.foe.alive){
        /* 鹿紫云落雷从天而降：死灭回游里穿楼，楼在中间也挡不住、不扣楼血 */
        sfx("thunder");
        S.shake = Math.max(S.shake, 8);
        if (!S.headless) S.bolts.push({ x1:ev.foe.x + rand(-26, 26), y1:0,
          x2:ev.foe.x, y2:ev.foe.y, t:0.26, maxT:0.26, color:"#fef9c3", width:6 });
        addParticles(ev.foe.x, ev.foe.y, 30, "#fde047", 300, 0.55, 5);
        dealDamage(ev.foe, ev.dmg, ev.source,
          { skill:true, noCount:true, noCharge:true, bonus:ev.copied ? ev.bonus : null, color:"#fde047", big:true });
        if (S.phase !== "fight") return false;
      }
      if (ev.kind === "divergent" && ev.source.alive && ev.foe.alive){
        /* 径庭拳二段冲击：撞击后 0.5 秒在对方身上再爆一次 */
        S.stats.divergent++;
        sfx("divergent");
        addParticles(ev.foe.x, ev.foe.y, 18, "#fb7185", 230, 0.45, 4);
        if (!S.headless) S.waves.push({ x:ev.foe.x, y:ev.foe.y, r:8, maxR:58,
          life:0.32, maxLife:0.32, color:"#fb7185" });
        dealDamage(ev.foe, ev.dmg, ev.source, { skill:true, divergent:true, pctDmg:0.02, color:"#fb7185" }); /* 径庭拳二段咒术交流会额外敌方最大生命 2% */
        if (S.phase !== "fight") return false;
      }
      if (ev.kind === "knockWallSlam" && ev.source.alive && ev.foe.alive){
        /* 被高额击退撞到墙上：由基重击/凰轮再受 10 血；原身捌黑闪击退撞墙再受 4 血 */
        var slamIsHachi = ev.slamKind === "hachiBlackFlash";
        if (slamIsHachi) S.stats.trueHachiWall++; else S.stats.yukiWallSlam++;
        sfx("hit", 1.25); sfx("explode", 0.65);
        S.shake = Math.max(S.shake, 8);
        addParticles(ev.foe.x, ev.foe.y, 34, slamIsHachi ? "#dc2626" : "#f59e0b", 320, 0.55, 5.5);
        if (slamIsHachi) addParticles(ev.foe.x, ev.foe.y, 18, "#111827", 230, 0.5, 5);
        if (!S.headless) S.waves.push({ x:ev.foe.x, y:ev.foe.y, r:12, maxR:108, life:0.45, maxLife:0.45, color:slamIsHachi ? "#dc2626" : "#f59e0b" });
        addText(ev.foe.x, ev.foe.y - ev.foe.r - 22, "撞墙!", slamIsHachi ? "#f87171" : "#fbbf24", 20);
        dealDamage(ev.foe, ev.dmg || 10, ev.source, { skill:true, noCount:true, trueHachiSlash:slamIsHachi,
          bonus:ev.bonus != null ? ev.bonus : null, color:slamIsHachi ? "#f87171" : "#fbbf24", big:true });
        if (S.phase !== "fight") return false;
      }
      if (ev.kind === "makiWallSlam" && ev.source.alive && ev.foe.alive){
        /* 被巨大击退撞到墙上：再受 10 点，同时真希瞬移到对方身边追击连斩 */
        var mb = ev.source, mf = ev.foe;
        S.stats.makiWallSlam++;
        sfx("slash", 1.3); sfx("hit", 1.2);
        S.shake = Math.max(S.shake, 9);
        addParticles(mf.x, mf.y, 38, "#4ade80", 340, 0.6, 5.5);
        addParticles(mf.x, mf.y, 20, "#bbf7d0", 240, 0.5, 4.5);
        if (!S.headless) S.waves.push({ x:mf.x, y:mf.y, r:14, maxR:120,
          life:0.45, maxLife:0.45, color:"#22c55e" });
        addText(mf.x, mf.y - mf.r - 22, "撞墙!", "#4ade80", 20);
        dealDamage(mf, 10, mb, { skill:true, noCount:true,
          bonus:ev.bonus != null ? ev.bonus : null, color:"#4ade80", big:true });
        if (S.phase !== "fight") return false;
        if (mf.alive && mb.alive){
          /* 瞬移到对方身边（朝场内一侧）追击 */
          addParticles(mb.x, mb.y, 22, "#22c55e", 240, 0.45, 4.5);
          var inA = Math.atan2(ARENA/2 - mf.y, ARENA/2 - mf.x);
          mb.x = clamp(mf.x + Math.cos(inA)*(mf.r + mb.r + 4), mb.r, ARENA - mb.r);
          mb.y = clamp(mf.y + Math.sin(inA)*(mf.r + mb.r + 4), mb.r, ARENA - mb.r);
          var faceA = Math.atan2(mf.y - mb.y, mf.x - mb.x);
          mb.vx = Math.cos(faceA) * mb.speedBase; mb.vy = Math.sin(faceA) * mb.speedBase;
          mb.stuckT = 0; mb.stuckX = mb.x; mb.stuckY = mb.y; mb.stuckExc = 0;
          sfx("teleport", 0.9);
          addParticles(mb.x, mb.y, 26, "#4ade80", 260, 0.5, 5);
          addText(mb.x, mb.y - mb.r - 18, "追击连斩", "#4ade80", 17);
          for (var mci=0; mci<3; mci++)
            S.events.push({ at:S.time + 0.12 + mci*0.18, kind:"makiChaseSlash",
                            source:mb, foe:mf, idx:mci, bonus:ev.bonus });
        }
      }
      if (ev.kind === "makiChaseSlash" && ev.source.alive && ev.foe.alive){
        /* 刀连斩三下，每下 3 点：每斩贴到对方身边不同侧面 */
        var cb2 = ev.source, cf2 = ev.foe;
        var sideA = Math.atan2(cb2.y - cf2.y, cb2.x - cf2.x) + ev.idx * 2.15;
        cb2.x = clamp(cf2.x + Math.cos(sideA)*(cf2.r + cb2.r + 4), cb2.r, ARENA - cb2.r);
        cb2.y = clamp(cf2.y + Math.sin(sideA)*(cf2.r + cb2.r + 4), cb2.r, ARENA - cb2.r);
        var cfA = Math.atan2(cf2.y - cb2.y, cf2.x - cb2.x);
        cb2.vx = Math.cos(cfA) * cb2.speedBase; cb2.vy = Math.sin(cfA) * cb2.speedBase;
        cb2.stuckT = 0; cb2.stuckX = cb2.x; cb2.stuckY = cb2.y; cb2.stuckExc = 0;
        S.stats.makiChaseSlash++;
        sfx("slash", 1.2);
        S.slashFx.push({ x:cf2.x, y:cf2.y, ang:cfA + 0.75, t:0.26, maxT:0.26, color:"#bbf7d0", len:155 });
        S.slashFx.push({ x:cf2.x, y:cf2.y, ang:cfA - 0.55, t:0.24, maxT:0.24, color:"#22c55e", len:135 });
        addParticles(cf2.x, cf2.y, 20, "#4ade80", 280, 0.45, 4.5);
        dealDamage(cf2, 3, cb2, { skill:true, noCount:true,
          bonus:ev.bonus != null ? ev.bonus : null, color:"#4ade80", big:true });
        if (S.phase !== "fight") return false;
      }
      if (ev.kind === "hachi" && ev.source.alive && ev.foe.alive){
        /* 捌：锁定斩击，落在敌方本体当前位置，不会落空；每下 4 点共 12 点，无视护盾；
           领域期间触发/落地的捌每下减半为 2 点，命中回血照常全额 1 血 */
        sfx("slash", 1.2);
        /* 捌新线条（kaiLine 白边黑芯两端尖，长度旧版 1.5 倍）+ 少量流血 */
        S.slashFx.push({ x:ev.foe.x, y:ev.foe.y, ang:rand(0, Math.PI),
          t:0.24, maxT:0.24, color:"#f472b6", len:195, kaiLine:true });
        addParticles(ev.foe.x, ev.foe.y, 10, "#f472b6", 200, 0.4, 4);
        addBlood(ev.foe.x, ev.foe.y, 8, 190);
        var hachiInDomain = !!ev.domainHachi || (ev.source.type === "sukuna" && ev.source.domainT > 0);
        var hachiDealt = dealDamage(ev.foe, hachiInDomain ? 2 : 4, ev.source, { skill:true, ignoreShield:true, noCount:!!ev.copied, bonus:ev.copied ? ev.bonus : null, color:"#f472b6" });
        if (hachiDealt > 0 && ev.source.alive && (ev.source.type === "sukuna" || ev.copied)) healSlash(ev.source); /* 捌每次斩击命中回全额 1 血（领域期间同样） */
        maybeBurnSlash(ev.source, ev.foe, hachiDealt); /* 灼烧期间被捌斩击命中触发联动（只有普通宿球三道高速斩击） */
        if (S.phase !== "fight") return false;
      }
      if (ev.kind === "hachiTrueSlash" && ev.source.alive && ev.foe.alive){
        /* 捌四连斩：每斩贴到敌方面前不同侧面，每次 4 点共 16 点；每 3 次释放第 3 次的最后一击黑闪 6 点并击退，
           被击退撞墙再受 4 点。整次首次命中给领域攒 1 格，每斩回 1 血。 */
        var hb = ev.source, hf = ev.foe;
        var hSideA = Math.atan2(hb.y - hf.y, hb.x - hf.x) + ev.idx * 1.55;
        hb.x = clamp(hf.x + Math.cos(hSideA)*(hf.r + hb.r + 4), hb.r, ARENA - hb.r);
        hb.y = clamp(hf.y + Math.sin(hSideA)*(hf.r + hb.r + 4), hb.r, ARENA - hb.r);
        var hFaceA = Math.atan2(hf.y - hb.y, hf.x - hb.x);
        hb.vx = Math.cos(hFaceA) * hb.speedBase; hb.vy = Math.sin(hFaceA) * hb.speedBase;
        hb.stuckT = 0; hb.stuckX = hb.x; hb.stuckY = hb.y; hb.stuckExc = 0;
        sfx("slash", 1.25);
        S.shake = Math.max(S.shake, ev.blackFlash ? 9 : 5);
        /* 原身捌两道都换新线条（kaiLine，长度旧版 1.5 倍，黑闪版亦然；blackFlashFx 本体不动）+ 少量流血 */
        S.slashFx.push({ x:hf.x, y:hf.y, ang:hFaceA + 0.75, t:0.26, maxT:0.26,
          color:ev.blackFlash ? "#111827" : "#f8fafc", len:ev.blackFlash ? 285 : 232, kaiLine:true });
        S.slashFx.push({ x:hf.x, y:hf.y, ang:hFaceA - 0.55, t:0.24, maxT:0.24,
          color:"#dc2626", len:ev.blackFlash ? 255 : 202, kaiLine:true });
        addParticles(hf.x, hf.y, 22, "#ef4444", 280, 0.5, 5);
        addBlood(hf.x, hf.y, 8, 200);
        if (ev.blackFlash) addParticles(hf.x, hf.y, 16, "#111827", 220, 0.5, 5);
        var hachiDealt = dealDamage(hf, tuneOf(hb.def, "hachiDmg", 4), hb,
          { skill:true, noCount:true, trueHachiSlash:true, bonus:ev.copied ? ev.bonus : null, color:"#f87171", big:true });
        if (hachiDealt > 0){
          S.stats.trueHachiHit++;
          if (hb.alive) healTrueSlash(hb); /* 捌每斩命中回 1 血 */
          if (hb.type === "sukunaTrue" && ev.chargeState && !ev.chargeState.done){
            ev.chargeState.done = true;
            trueKaiProgress(hb, false, true); /* 整次捌首次命中给领域攒 1 格 */
          }
          if (ev.blackFlash && S.phase === "fight" && hf.alive){
            /* 黑闪：最后一击再加 6 点并击退，撞墙再加 4 点 */
            blackFlashFx(hb, hf);
            S.stats.trueHachiBlackFlash++;
            var bfKd = Math.hypot(hf.x - hb.x, hf.y - hb.y) || 1;
            var bfDealt = dealDamage(hf, tuneOf(hb.def, "hachiBlackFlashDmg", 6), hb,
              { skill:true, noCount:true, trueHachiSlash:true, bonus:ev.copied ? ev.bonus : null,
                color:"#f87171", big:true, kx:(hf.x - hb.x)/bfKd, ky:(hf.y - hb.y)/bfKd, kpow:820 });
            if (bfDealt > 0 && hf.alive && !naoyaImmune(hf)){
              hf.knockWallUntil = S.time + 1.1;
              hf.knockWallSource = hb;
              hf.knockWallDmg = tuneOf(hb.def, "hachiWallDmg", 4);
              hf.knockWallKind = "hachiBlackFlash";
              hf.knockWallBonus = ev.copied ? ev.bonus : null;
              hf.stuckT = 0; hf.stuckX = hf.x; hf.stuckY = hf.y; hf.stuckExc = 0;
            }
          }
        }
        if (S.phase !== "fight") return false;
      }
      if (ev.kind === "tenHachiSlash" && ev.source.alive && ev.foe.alive){
        handleTenHachiSlash(ev); /* 十影捌三连斩：每下 5 点、每命中回 10 血 */
        if (S.phase !== "fight") return false;
      }
      if (ev.kind === "zeroKaiSlash" && ev.source.alive && ev.foe.alive){
        /* 零解连斩：禁锢 1 秒内每 0.1 秒斩击一次、每次 2 点共 10 次总计 20 点；
           特效为白边黑芯细直线、两端收尖，线段中间带白边黑芯菱形，最后一斩大喷血。
           一次零解最多叠 3 层领域、2 层捌（creditZeroKaiHit 封顶）；期间承伤总和不超过自身最大生命 1/5，
           原身每斩命中回血翻倍回 2 血，十影版（tenZero）每斩命中回 1 血、10 斩每次计入空间斩叠层。 */
        var zb = ev.source, zf = ev.foe;
        var zSideA = Math.atan2(zb.y - zf.y, zb.x - zf.x) + (ev.idx % 4) * 1.55;
        zb.x = clamp(zf.x + Math.cos(zSideA)*(zf.r + zb.r + 6), zb.r, ARENA - zb.r);
        zb.y = clamp(zf.y + Math.sin(zSideA)*(zf.r + zb.r + 6), zb.r, ARENA - zb.r);
        var zFaceA = Math.atan2(zf.y - zb.y, zf.x - zb.x);
        zb.vx = 0; zb.vy = 0; /* 原地连斩，不冲撞被禁锢的对手 */
        zb.trail.push({ x:zb.x, y:zb.y, life:0.34 });
        if (zb.trail.length > 26) zb.trail.shift();
        zb.stuckT = 0; zb.stuckX = zb.x; zb.stuckY = zb.y; zb.stuckExc = 0;
        if (S.time < (zf.zeroBoundUntil || 0)){ zf.vx = 0; zf.vy = 0; } /* 禁锢期间定在原地 */
        var zeroLast = ev.idx >= 9; /* 第 10 斩收尾：喷血 + 更大闷击音效 */
        sfx("zeroSlash", zeroLast ? 1.7 : 1.25);
        S.shake = Math.max(S.shake, zeroLast ? 5 : 2.5);
        /* 零解新线条：每斩只画一道 kaiLine（白边黑芯、两端尖，长度 168），
           线段中间带一个白边黑芯菱形，大小随机（半长 1.2–2.5 倍敌方半径、半高 0.35–0.9 倍）。
           新宿 Boss 模式里当 Boss 的原身/十影宿傩（isBoss）特效放大：
           线条长度 ×4（168→672，在上一轮 ×2=336 基础上再翻倍），
           菱形半长/半高、每斩小粒子数量、最后一击喷血数量仍 ×2（不跟着线条再翻倍），
           喷血扩散速度 ×√2（扩散面积翻倍，340→约 480）；非 Boss 一律原样（线长 168）。
           只改特效大小，伤害、回血、震屏、音效、叠层都不动。 */
        var zeroFxMul = zb.isBoss ? 2 : 1;
        var zeroLineMul = zb.isBoss ? 4 : 1;
        S.slashFx.push({ x:zf.x, y:zf.y, ang:zFaceA + 0.8, t:0.24, maxT:0.24,
          color:"#000000", len:168*zeroLineMul, kaiLine:true,
          diamond:{ rx:zf.r*rand(1.2,2.5)*zeroFxMul, ry:zf.r*rand(0.35,0.9)*zeroFxMul } });
        addParticles(zf.x, zf.y, 10*zeroFxMul, "#ff1f2d", 260, 0.38, 3);
        addParticles(zf.x, zf.y, 7*zeroFxMul, "#000000", 200, 0.38, 3.2);
        addParticles(zf.x, zf.y, 3*zeroFxMul, "#ffffff", 170, 0.28, 2.2);
        if (zeroLast) addBlood(zf.x, zf.y, 42*zeroFxMul, 340*Math.sqrt(zeroFxMul)); /* 最后一击大喷血，明显多于普通斩 */
        var zeroDealt = dealDamage(zf, tuneOf(zb.def, "zeroSlashDmg", 2), zb,
          { skill:true, noCount:true, zeroKaiSlash:true, bonus:ev.copied ? ev.bonus : null,
            color:"#f87171", textSize:16 });
        if (zeroDealt > 0){
          S.stats.zeroKaiHit++;
          if (ev.tenZero && !ev.copied) S.stats.tenZeroHit++;
          if (zb.alive){
            if (ev.tenZero){
              var tenZeroHealed = healTrueSlash(zb, tuneOf(zb.def, "zeroSlashHeal", 1), true); /* 十影零解每斩命中回 1 血（不翻倍） */
              if (!ev.copied) S.stats.tenZeroHeal += tenZeroHealed;
            } else healTrueSlash(zb); /* 原身零解每斩命中回血翻倍：回 2 血 */
          }
          creditZeroKaiHit(zb, ev.chargeState); /* 一次零解最多叠 3 层领域、2 层捌 */
        }
        /* 十影零解斩击计入空间斩叠层：10 次斩击每次叠 1 层（同解口径，单斩被挡也算斩击，
           不要求适应满；整段被挡下时不连斩、不叠层；乙骨复制版不叠；
           每 25 层网格斩、空间斩伤害=层数×0.5%敌方最大生命值（100 层或血量≤5% 释放）规则不变，见 addTenSpaceLayer） */
        if (ev.tenZero && !ev.copied && zb.type === "sukunaTen" && zb.alive && zf.alive && S.phase === "fight"){
          if (!zb.tenSpaceUsed) S.stats.tenZeroSpaceLayer++;
          addTenSpaceLayer(zb, zf);
        }
        if (S.phase !== "fight") return false;
      }
    }
  }

  updateLasers(dt); /* 石流头发激光持续伤害 */
  if (S.phase !== "fight") return false;
  updateSlitWomen(); /* 裂口女禁锢：1 秒禁锢 + 2.5 秒 CD，每 3.5 秒一次 */
  return true;
}

function stepSupernova(A, B, dt){
  /* ---- 超新星血球：绕对方 0.5 秒后同时爆炸 ---- */
  for (var boi=S.bloodOrbs.length-1; boi>=0; boi--){
    var borb = S.bloodOrbs[boi];
    if (!borb.foe.alive && !borb.foe.isClone){
      var borbRt = targetOfSide(borb.foe.side);
      if (borbRt) borb.foe = borbRt;
    }
    borb.t -= dt;
    borb.ang += dt * 3.2;
    if (borb.foe.alive){
      borb.x = clamp(borb.foe.x + Math.cos(borb.ang)*borb.dist, 14, ARENA-14);
      borb.y = clamp(borb.foe.y + Math.sin(borb.ang)*borb.dist, 14, ARENA-14);
    }
    if (!S.headless && rng() < 0.7)
      S.particles.push({ x:borb.x, y:borb.y, vx:rand(-30,30), vy:rand(-30,30),
        life:0.3, maxLife:0.3, color:"#ef4444", size:rand(2,3.6) });
    if (borb.t <= 0){
      S.bloodOrbs.splice(boi,1);
      sfx("supernova", 0.75);
      S.shake = Math.max(S.shake, 5);
      addParticles(borb.x, borb.y, 26, "#dc2626", 270, 0.55, 5);
      addParticles(borb.x, borb.y, 12, "#fca5a5", 190, 0.45, 4);
      if (!S.headless) S.waves.push({ x:borb.x, y:borb.y, r:10, maxR:88, life:0.4, maxLife:0.4, color:"#dc2626" });
      if (borb.foe.alive && borb.source.alive &&
          Math.hypot(borb.foe.x-borb.x, borb.foe.y-borb.y) < 96 + borb.foe.r*0.4){
        dealDamage(borb.foe, 3, borb.source,
          { skill:true, noCount:true, bleed:1, bonus:borb.bonus != null ? borb.bonus : null, color:"#ef4444" }); /* 超新星每颗叠 1 层流血 */
        if (S.phase !== "fight") return false;
      }
      S.clones.forEach(function(c){
        if (c.alive && c.side !== borb.owner && c.uid !== borb.foe.uid &&
            Math.hypot(c.x-borb.x, c.y-borb.y) < 82 + c.r*0.4)
          dealDamage(c, 3, borb.source, { skill:true, noCount:true, bleed:1, bonus:borb.bonus != null ? borb.bonus : null, color:"#ef4444", quiet:true });
      });
      if (S.phase !== "fight") return false;
    }
  }
  return true;
}

function stepVortexes(A, B, dt){
  /* ---- 苍漩涡 ---- */
  S.balls.forEach(function(b){ b.pulled = false; });
  S.clones.forEach(function(c){ c.pulled = false; });
  for (var vi=S.vortexes.length-1; vi>=0; vi--){
    var vx2 = S.vortexes[vi];
    vx2.t -= dt;
    if (vx2.orbit && vx2.source && vx2.source.alive){ /* 最大苍：离自身 150 绕自身旋转 2 秒 */
      vx2.orbitAngle += (vx2.orbitSpeed || 2.9) * dt;
      vx2.x = clamp(vx2.source.x + Math.cos(vx2.orbitAngle) * vx2.orbitRadius, 36, ARENA-36);
      vx2.y = clamp(vx2.source.y + Math.sin(vx2.orbitAngle) * vx2.orbitRadius, 36, ARENA-36);
      if (vx2.maxAo && !S.headless){ /* 蓝色拖尾：记录最近约 0.48 秒的绕圈轨迹（本体瞬移时断开旧轨迹） */
        if (!vx2.trail) vx2.trail = [];
        var lastTrail = vx2.trail[vx2.trail.length - 1];
        if (lastTrail && Math.hypot(vx2.x - lastTrail.x, vx2.y - lastTrail.y) > 90) vx2.trail.length = 0;
        lastTrail = vx2.trail[vx2.trail.length - 1];
        if (!lastTrail || S.time - lastTrail.t >= 1/60)
          vx2.trail.push({ x:vx2.x, y:vx2.y, t:S.time });
        while (vx2.trail.length && S.time - vx2.trail[0].t > 0.48) vx2.trail.shift();
      }
    }
    var victim = targetOfSide(1 - vx2.owner, vx2.x, vx2.y) || firstMainOfSide(1 - vx2.owner);
    /* 最大苍已吸住的对手：跟着一起旋转；免疫控制/脱离条件成立时放开且不再吸回 */
    if (vx2.maxAo && vx2.captured){
      var capVictim = vx2.captured;
      if (!capVictim.alive || controlImmune(capVictim) ||
          S.time < capVictim.escapeUntil || S.time < (capVictim.unlimitedRootUntil || 0)){
        releaseMaxAoCapture(vx2, true);
      } else {
        capVictim.pulled = true;
        capVictim.pulledVortex = vx2;
        capVictim.x = clamp(vx2.x, capVictim.r, ARENA - capVictim.r);
        capVictim.y = clamp(vx2.y, capVictim.r, ARENA - capVictim.r);
      }
    }
    /* 苍吸附范围内全部敌方主球（1v1 只有一个，行为不变）；最大苍只吸住最近的那个 */
    enemyMains(vx2.owner).forEach(function(victim){
    if (victim.alive && S.time >= victim.escapeUntil && vx2.captured !== victim){
      var dx = vx2.x - victim.x, dy = vx2.y - victim.y;
      var dist = Math.hypot(dx, dy) || 1;
      var aoRange = vx2.orbit ? (vx2.orbitRange || 300) : (vx2.range || 247);
      if (dist < aoRange && vx2.releasedUid !== victim.uid){ /* 新宿普通苍范围 300、最大苍吸附范围 300（普通五条 247 不变）；被手赫/近战赫弹开后同一发苍不再吸回 */
        vx2.wasPulled = true; /* 结束补足伤害照常结算 */
        if (controlImmune(victim)){
          showImmune(victim); /* 15 层直哉/强化花御免疫苍的吸附控制，但不免伤害 */
        } else if (vx2.maxAo && dist < (vx2.captureRadius || 128) &&
                   vx2.releasedUid !== victim.uid && !victim.maxAoVortex &&
                   S.time >= (victim.unlimitedRootUntil || 0)){
          /* 最大苍吸住对手：钉住跟着一起旋转，吸住时结算 9 血（每发只结算一次） */
          vx2.captured = victim;
          victim.maxAoVortex = vx2;
          victim.pulled = true;
          victim.pulledVortex = vx2;
          victim.x = clamp(vx2.x, victim.r, ARENA - victim.r);
          victim.y = clamp(vx2.y, victim.r, ARENA - victim.r);
          if (vx2.shinjuku) S.stats.shinjukuMaxAoCapture++;
          sfx("aoHit", 1.1);
          addText(victim.x, victim.y - victim.r - 22, "最大苍·吸附", "#38bdf8", 18);
          addParticles(victim.x, victim.y, 40, "#38bdf8", 320, 0.6, 5.5);
          addParticles(victim.x, victim.y, 22, "#2563eb", 240, 0.55, 4.5);
          if (!S.headless) S.waves.push({ x:victim.x, y:victim.y, r:14, maxR:92,
            life:0.5, maxLife:0.5, color:"#0ea5e9" });
          if (!victim.aoDamaged){
            victim.aoDamaged = true;
            S.stats.aoHit++;
            var capDealt = dealDamage(victim, vx2.dmgTotal || 9, vx2.source,
              { skill:true, bonus:vx2.bonus != null ? vx2.bonus : null, color:"#38bdf8", big:true });
            creditShinjukuAo(vx2, capDealt); /* 攒层/回血/减 CD/无限制茈计数（满 15 后等血量<30%） */
            if (S.phase !== "fight") return false;
          }
        } else {
          victim.pulled = true;
          victim.pulledVortex = vx2;
          var pullBase = vx2.pull || 1500; /* 新宿普通苍 2400 / 最大苍 3200 / 普通五条 1500 */
          var pullCap = vx2.pullCap || 560;
          var pull = pullBase * clamp(dist / 90, 0.22, 1) * dt;
          victim.vx += dx/dist * pull;
          victim.vy += dy/dist * pull;
          var sp = Math.hypot(victim.vx, victim.vy);
          if (sp > pullCap){ victim.vx *= pullCap/sp; victim.vy *= pullCap/sp; }
        }
      }
    }
    });
    if (S.phase !== "fight") return false;
    if (victim.alive){
      S.clones.forEach(function(c){
        if (!c.alive || c.side === vx2.owner || c.uid === victim.uid) return;
        var cdx = vx2.x - c.x, cdy = vx2.y - c.y, cd = Math.hypot(cdx,cdy) || 1;
        var cloneRange = vx2.shinjuku || vx2.maxAo ? 270 : 221;
        var clonePull = vx2.maxAo ? 2400 : (vx2.shinjuku ? 1850 : 1150);
        if (cd < cloneRange){ c.vx += cdx/cd*clonePull*dt; c.vy += cdy/cd*clonePull*dt; }
      });
    }
    if (!S.headless && rng() < 0.8){
      var pa = rng()*Math.PI*2;
      var aoParticleR = vx2.maxAo ? 40 : 57; /* 最大苍缩小三成，涡旋粒子半径同步缩小 */
      S.particles.push({ x:vx2.x+Math.cos(pa)*aoParticleR, y:vx2.y+Math.sin(pa)*aoParticleR,
        vx:-Math.cos(pa)*130 - Math.sin(pa)*90, vy:-Math.sin(pa)*130 + Math.cos(pa)*90,
        life:0.4, maxLife:0.4, color:rng() < 0.5 ? "#38bdf8" : "#2563eb", size:rand(2.5,4.5) });
      if (vx2.shinjuku || vx2.maxAo){ /* 天蓝与深蓝混合的涡旋粒子 */
        var pa2 = rng()*Math.PI*2;
        var aoParticleR2 = vx2.maxAo ? 53 : 76;
        S.particles.push({ x:vx2.x+Math.cos(pa2)*aoParticleR2, y:vx2.y+Math.sin(pa2)*aoParticleR2,
          vx:-Math.cos(pa2)*110 - Math.sin(pa2)*150, vy:-Math.sin(pa2)*110 + Math.cos(pa2)*150,
          life:0.5, maxLife:0.5, color:rng() < 0.5 ? "#38bdf8" : "#1d4ed8", size:rand(3,5.5) });
      }
    }
    if (vx2.t <= 0){
      S.vortexes.splice(vi,1);
      if (vx2.captured) releaseMaxAoCapture(vx2, false); /* 最大苍结束：放开被吸住的对手 */
      /* 漩涡结束补足伤害：一发苍总计 7 点。撞击已结算（3.5）则结束补 3.5；
         吸住但没撞上则结束一次补满 7。撞击被屏障/格挡挡下时仍只补 3.5，格挡有效 */
      if (victim.alive && vx2.wasPulled){
        S.stats.aoEnd++;
        sfx("aoHit", 0.9);
        addParticles(victim.x, victim.y, (vx2.shinjuku || vx2.maxAo) ? 34 : 18,
          "#38bdf8", 260, 0.5, 4.5);
        if ((vx2.shinjuku || vx2.maxAo) && !S.headless)
          S.waves.push({ x:victim.x, y:victim.y, r:12, maxR:vx2.maxAo ? 83 : 118, life:0.45, maxLife:0.45, color:"#0ea5e9" });
        var aoEndDmg = (vx2.shinjuku || vx2.maxAo) ? (victim.aoDamaged ? 0 : (vx2.dmgTotal || 9))
                                     : (victim.aoDamaged ? 3.5 : (vx2.dmgTotal || 7));
        if (aoEndDmg > 0){
          var aoEndDealt = dealDamage(victim, aoEndDmg, vx2.source,
            { skill:true, bonus:vx2.bonus != null ? vx2.bonus : null, color:"#38bdf8",
              big:vx2.shinjuku || !victim.aoDamaged });
          creditShinjukuAo(vx2, aoEndDealt);
          if (aoEndDealt > 0 && vx2.bonus == null)
            registerAoAkaHit(vx2.source, victim, "ao", vx2.x, vx2.y, vx2);
          if (S.phase !== "fight") return false;
        }
      }
      if (vx2.source.alive && vx2.source.type === "gojo") gojoGainEnergy(vx2.source);
    }
  }
  return true;
}

function stepMiniAo(A, B, dt){
  /* ---- 强化普攻吸附：敌方进入无下限范围（r+64），小型苍把对方吸过来撞上 ---- */
  S.balls.forEach(function(b){
    if (b.type !== "gojo" && b.type !== "gojoShinjuku") return;
    b.miniAoT = Math.max(0, (b.miniAoT || 0) - dt);
    var foeM = foeOf(b);
    if (!b.alive || !b.enhancedHit || !foeM.alive || S.time < foeM.escapeUntil) return;
    if (controlImmune(foeM)) return; /* 15 层直哉/强化花御免疫小苍吸附 */
    var mdx = b.x - foeM.x, mdy = b.y - foeM.y;
    var mdist = Math.hypot(mdx, mdy) || 1;
    if (mdist < b.r + 64) b.miniAoLatchUntil = S.time + 1; /* 进入范围即锁定吸附，边缘全速逃跑也挣不脱 */
    var latched = S.time < (b.miniAoLatchUntil || 0) && mdist < b.r + 124;
    if (latched && mdist > b.r + foeM.r - 2){
      b.miniAoT = 0.12;
      var mpull = 4400 * clamp(mdist / (b.r + 64), 0.5, 1) * dt;
      foeM.vx += mdx/mdist * mpull;
      foeM.vy += mdy/mdist * mpull;
      var msp = Math.hypot(foeM.vx, foeM.vy);
      if (msp > 740){ foeM.vx *= 740/msp; foeM.vy *= 740/msp; }
      /* 五条自己也朝对方靠拢，保证吸得上 */
      var mk = Math.min(1, dt * 3.2);
      b.vx += (-mdx/mdist * b.speedBase - b.vx) * mk;
      b.vy += (-mdy/mdist * b.speedBase - b.vy) * mk;
      if (!S.headless && rng() < 0.85){
        var mpa = rng()*Math.PI*2;
        var mx2 = b.x + (foeM.x - b.x)*0.42, my2 = b.y + (foeM.y - b.y)*0.42;
        S.particles.push({ x:mx2 + Math.cos(mpa)*26, y:my2 + Math.sin(mpa)*26,
          vx:-Math.cos(mpa)*95 - Math.sin(mpa)*70, vy:-Math.sin(mpa)*95 + Math.cos(mpa)*70,
          life:0.34, maxLife:0.34, color:rng() < 0.5 ? "#38bdf8" : "#2563eb", size:rand(2,3.8) });
      }
    }
  });
  return true;
}

function stepSlashWarns(A, B, dt){
  /* ---- 解预警斩击 ---- */
  for (var wi=S.slashWarns.length-1; wi>=0; wi--){
    var w = S.slashWarns[wi];
    w.t -= dt;
    if (w.t <= 0){
      S.slashWarns.splice(wi,1);
      sfx("slash");
      /* 解/远程解新线条：白边黑芯细直线、两端收尖（kaiLine），长度为旧版 1.5 倍；仍在预警落点直接结算，不飞行 */
      S.slashFx.push({ x:w.x, y:w.y, ang:w.ang, t:0.24, maxT:0.24, color:"#f8fafc", len:w.trueKai ? 322 : 255, kaiLine:true });
      if (w.trueKai){ /* 远程解副线同款新线条 */
        S.slashFx.push({ x:w.x, y:w.y, ang:w.ang, t:0.3, maxT:0.3, color:"#fda4af", len:367, kaiLine:true });
        addParticles(w.x, w.y, 20, "#f8fafc", 260, 0.45, 4.5);
        addParticles(w.x, w.y, 12, "#f472b6", 200, 0.4, 4);
      }
      var target = (w.foe && w.foe.alive) ? w.foe
                 : (targetOfSide(1 - w.owner, w.x, w.y) || firstMainOfSide(1 - w.owner));
      if (w.guaranteed && target.alive){ w.x = target.x; w.y = target.y; } /* 必中解落点锁定敌方当前位置 */
      var x1 = w.x - Math.cos(w.ang)*85, y1 = w.y - Math.sin(w.ang)*85;
      var x2 = w.x + Math.cos(w.ang)*85, y2 = w.y + Math.sin(w.ang)*85;
      var kaiDealtAny = 0, kaiMainDealt = 0;
      if (target.alive && (w.guaranteed || segDist(target.x, target.y, x1, y1, x2, y2) < target.r*0.78 + 16)){
        var kd2 = dealDamage(target, w.trueKai ? (w.dmg || 3) : 5, w.source,
          { skill:true, noCount:!!w.copied, bonus:w.copied ? w.bonus : null, color:"#fda4af" });
        /* 原解 5 点；原身远程解 3 点起、每命中 3 次 +1 */
        kaiDealtAny = kd2; kaiMainDealt = kd2;
        if (kd2 > 0 && w.source.alive){
          if (w.trueKai) healTrueSlash(w.source); /* 原身远程解命中回 1 血 */
          else if (w.source.type === "sukuna" || w.copied) healSlash(w.source); /* 解每次斩击命中回 1 血 */
        }
        maybeBurnSlash(w.source, target, kd2); /* 灼烧期间被解斩击命中触发联动（只有普通宿球三道高速斩击，原身解不触发） */
        if (kd2 > 0 && w.source.alive && w.source.type === "sukuna" && !w.copied)
          sukunaKaiHitReduce(w.source, w.source.domainT > 0); /* 解命中：解 CD -0.1（最低 0.7）；领域外命中火焰箭当前 CD -0.7，领域期间命中减火焰箭 CD 每场总共最多 0.2 秒 */
        if (kd2 > 0 && w.source.alive && w.source.type === "sukuna") sukunaGainEnergy(w.source);
        if (kd2 > 0 && w.source.alive && w.source.type === "sukunaTrue" && w.trueKai){
          S.stats.trueKaiHit++;
          trueKaiProgress(w.source, true, true); /* 减 CD + 叠伤害 + 给领域攒格 */
          /* 网格斩：远程解每命中 3 次飞出一道平行四边形网格斩飞行物 10 伤害（领域斩击不计入此计数） */
          w.source.trueGridProg = (w.source.trueGridProg || 0) + 1;
          if (w.source.trueGridProg >= tuneOf(w.source.def, "gridEvery", 3)){
            w.source.trueGridProg = 0;
            if (target.alive && S.phase === "fight") fireTrueGridSlash(w.source, target);
          }
        }
        if (S.phase !== "fight") return false;
        /* 解命中累计：满 3 次触发捌——锁定敌方快速三连斩，必中 */
        if (w.source.alive && w.source.type === "sukuna"){
          w.source.kaiHits++;
          if (w.source.kaiHits >= 3){
            w.source.kaiHits = 0;
            S.stats.hachi++;
            maybeCopySkill(w.source, "hachi");
            for (var hi=0; hi<3; hi++)
              S.events.push({ at:S.time + 0.12 + hi*0.16, kind:"hachi", source:w.source, foe:target, idx:hi });
          }
        }
      }
      S.clones.forEach(function(c){
        if (c.alive && c.side !== w.owner && c.uid !== target.uid &&
            segDist(c.x, c.y, x1, y1, x2, y2) < c.r + 10){
          var kcd = dealDamage(c, w.trueKai ? (w.dmg || 3) : 5, w.source, { skill:true, noCount:!!w.copied, bonus:w.copied ? w.bonus : null, color:"#fda4af", quiet:true });
          if (kcd > 0 && kaiDealtAny <= 0) kaiDealtAny = kcd;
        }
      });
      /* 解只砍中召唤物也算斩击命中，同样回血（每斩只回一次，本体命中已回过不重复） */
      if (kaiDealtAny > 0 && kaiMainDealt <= 0 && S.phase === "fight" && w.source.alive){
        if (w.trueKai) healTrueSlash(w.source);
        else if (w.source.type === "sukuna" || w.copied) healSlash(w.source);
      }
      /* 宿球解连空计数：本体与召唤物都没打到（或整段被格挡）算一次未命中；
         连续两次未命中后下一发解无前摇必中。必中解被格挡不计连空。 */
      if (!w.trueKai && !w.copied && w.source.alive && w.source.type === "sukuna" && S.phase === "fight"){
        if (kaiDealtAny > 0){
          w.source.kaiMissStreak = 0;
          if (w.guaranteed) S.stats.kaiGuaranteedHit++;
        } else if (!w.guaranteed){
          w.source.kaiMissStreak = (w.source.kaiMissStreak || 0) + 1;
          S.stats.kaiMiss++;
          if (w.source.kaiMissStreak >= 2 && !w.source.kaiGuaranteed){
            w.source.kaiGuaranteed = true;
            addText(w.source.x, w.source.y - w.source.r - 20, "下一发解必中", "#fda4af", 16);
            addParticles(w.source.x, w.source.y, 18, "#f472b6", 210, 0.45, 4);
          }
        }
      }
    }
  }
  return true;
}

function stepSkyRepel(A, B, dt){
  /* ---- 天空操术排斥（旧版）：乌鹭轻微推开靠近的敌方本体/召唤物 ---- */
  S.balls.forEach(function(b){
    if (b.type !== "uro" || !b.alive) return;
    var rfoe = foeOf(b);
    if (rfoe.alive && !naoyaImmune(rfoe)){ /* 15 层直哉免疫天空操术排斥 */
      var rdx = rfoe.x - b.x, rdy = rfoe.y - b.y, rdist = Math.hypot(rdx, rdy) || 1;
      if (rdist < 125){
        var rpush = 320 * (1 - rdist/125 + 0.2) * dt;
        rfoe.vx += rdx/rdist * rpush; rfoe.vy += rdy/rdist * rpush;
      }
    }
    S.clones.forEach(function(c){
      if (!c.alive || c.side === b.side) return;
      var cdx2 = c.x - b.x, cdy2 = c.y - b.y, cdist2 = Math.hypot(cdx2, cdy2) || 1;
      if (cdist2 < 115){
        var cpush = 260 * (1 - cdist2/115 + 0.2) * dt;
        c.vx += cdx2/cdist2 * cpush; c.vy += cdy2/cdist2 * cpush;
      }
    });
  });
  return true;
}

function stepMainMovement(A, B, dt){
  /* ---- 主球移动 ---- */
  S.balls.forEach(function(b){
    if (!b.alive) return;
    /* 真希天与咒缚冲刺：极快锁定对方直冲，撞上用刀结算
       （冲刺距离 880×0.6=528：本体不在冲刺距离内、召唤物在内时改冲召唤物） */
    if (b.twinDashReady && canMove(b)){
      var twinTarget = attackTargetOf(b, 528);
      if (twinTarget.alive){
        var twinA = Math.atan2(twinTarget.y - b.y, twinTarget.x - b.x);
        b.vx = Math.cos(twinA) * 880; b.vy = Math.sin(twinA) * 880;
        if (!S.headless && rng() < 0.85)
          S.particles.push({ x:b.x, y:b.y, vx:-b.vx*0.22, vy:-b.vy*0.22,
            life:0.3, maxLife:0.3, color:"#4ade80", size:rand(2.5,4.5) });
      }
    }
    /* 零解：瞬移贴身后原地连斩（见 startZeroKai），不再高速冲撞被禁锢的对手；
       残影由每道斩击事件记录。 */
    /* 虎杖体术冲刺：锁定对方直冲，冲到身边立即触发撞击
       （冲刺距离 720×0.45=324：本体不在内、召唤物在内时改冲召唤物） */
    if (b.dashHitReady && canMove(b)){
      var dashTarget = attackTargetOf(b, 324);
      if (dashTarget.alive){
        var lockA = Math.atan2(dashTarget.y - b.y, dashTarget.x - b.x);
        b.vx = Math.cos(lockA) * 720; b.vy = Math.sin(lockA) * 720;
        if (!S.headless && rng() < 0.8)
          S.particles.push({ x:b.x, y:b.y, vx:-b.vx*0.25, vy:-b.vy*0.25,
            life:0.32, maxLife:0.32, color:"#fb7185", size:rand(2.5,4.5) });
      }
    }
    /* 由基球重击/黑洞重击冲刺 / 陀艮重击冲刺：锁定对方直冲
       （由基重击冲刺距离 920×0.75=690：本体不在内、召唤物在内时改冲召唤物；
        黑洞重击/陀艮重击由吸中/咬中本体触发，保持冲本体） */
    if ((b.yukiHeavyReady || b.yukiHoleDashUntil > S.time ||
         (b.type === "dagon" && b.dagonDashUntil > S.time)) && canMove(b)){
      var heavyTarget = b.yukiHeavyReady ? attackTargetOf(b, 690) : foeOf(b);
      if (heavyTarget.alive){
        var heavyA = Math.atan2(heavyTarget.y - b.y, heavyTarget.x - b.x);
        var heavySpd = (b.yukiHeavyReady || b.yukiHoleDashUntil > S.time) ? 920 : 840;
        b.vx = Math.cos(heavyA) * heavySpd; b.vy = Math.sin(heavyA) * heavySpd;
        if (!S.headless && rng() < 0.85)
          S.particles.push({ x:b.x, y:b.y, vx:-b.vx*0.22, vy:-b.vy*0.22,
            life:0.32, maxLife:0.32, color:(b.yukiHeavyReady || b.yukiHoleDashUntil > S.time) ? "#f59e0b" : "#38bdf8", size:rand(2.6,4.8) });
      }
    }
    /* 处刑者之剑吸附敌方：把敌方吸向日车 */
    if (b.type === "higuruma" && b.higurumaSword && b.alive && canMove(b)){
      var swordFoe = foeOf(b);
      if (swordFoe.alive && !controlImmune(swordFoe)){ /* 强化花御免疫处刑者之剑吸附 */
        var sdx0 = b.x - swordFoe.x, sdy0 = b.y - swordFoe.y;
        var sdist0 = Math.hypot(sdx0, sdy0) || 1;
        if (sdist0 < 240 && sdist0 > b.r + swordFoe.r + 4){
          swordFoe.vx += sdx0/sdist0 * 620 * dt;
          swordFoe.vy += sdy0/sdist0 * 620 * dt;
        }
      }
    }
    /* 距离远时轻微朝对方转向，保证能碰上。目标选择：近身接战距离 150 内
       本体优先；本体不在 150 内、召唤物在 150 内时转身去打最近的召唤物
       （撞击按接触结算，但追击转向以 150 为接战距离，否则召唤物贴身咬人
       也不会被理会）；都不在 150 内照常追击本体。 */
    if (canMove(b) && b.dashT <= 0 && !(b.stabT > 0) && !b.pulled){
      var foeS = attackTargetOf(b, 150);
      if (foeS.alive){
        var sdx = foeS.x - b.x, sdy = foeS.y - b.y;
        var sDist = Math.hypot(sdx, sdy);
        /* 直哉进攻追踪（吸附修复）：接近对手就朝对手修正方向撞过去，不再直直穿过；
           转向率基础 1.2 rad/s、随叠层提升、上限 2.5，明显高于共用转向率 */
        var steerDist = b.type === "naoya" ? b.r + foeS.r + 16 :
                        ((b.type === "kashimo") ? 80 : /* 甚尔撞击吸附已改掉：移动轨迹正常、更容易撞墙 */
                        ((b.type === "uro" || b.type === "yuta" || b.type === "yuji" || b.type === "makimai") ? 90 :
                        ((b.type === "geto" || b.type === "nanami" || b.type === "uraume") ? 110 :
                        (b.type === "jogo" ? 80 :
                        (b.type === "nobara" ? 120 :
                        (b.type === "ishigori" ? 130 : 150))))));
        var steerRate = b.type === "naoya" ? Math.min(2.5, 1.2 + b.stacks * 0.055) :
                        ((b.type === "higuruma" && b.higurumaSword) ? 1.9 :
                        (b.type === "yuki" ? 1.1 :
                        (b.type === "kashimo" ? 1.15 :
                        (b.type === "uro" ? 1.5 :
                        (b.type === "makimai" ? 2.1 :
                        (b.type === "yuji" ? 1.7 :
                        (b.type === "nanami" ? 1.7 :
                        (b.type === "yuta" ? 1.0 :
                        (b.type === "jogo" ? 1.6 :
                        (b.type === "geto" ? 0.8 :
                        (b.type === "nobara" ? 1.1 :
                        (b.type === "ishigori" ? 1.0 : (b.type === "uraume" ? 0.95 : 0.38)))))))))))));
        /* 防僵局：超过 5 秒没人掉血就逐步增强追踪转向，高速绕圈也能撞上打完 */
        var stallT = S.time - (S.lastHitT || 0);
        if (stallT > 5){
          steerRate *= Math.min(4, 1 + (stallT - 5) * 0.45);
          steerDist = Math.min(steerDist, b.r + foeS.r + 8);
        }
        /* 目标是召唤物时：贴身也要转身对准它（不受 steerDist 限制），
           转向率至少 1.6 并带预判，不然慢转向的球永远追不上贴身咬人的式神 */
        var foeIsSummon = isSummonTarget(foeS);
        if (foeIsSummon) steerRate = Math.max(steerRate, 1.6);
        if (sDist > steerDist || foeIsSummon){
          var curA2 = Math.atan2(b.vy, b.vx);
          var aimX = sdx, aimY = sdy;
          if (b.type === "naoya" || b.type === "nanami" || stallT > 5 || foeIsSummon){
            /* 预判对手走位再修正方向，保证是往对手身上撞（七海同款吸附追踪） */
            var leadT = sDist / Math.max(160, Math.hypot(b.vx, b.vy)) * 0.45;
            aimX += foeS.vx * leadT; aimY += foeS.vy * leadT;
            if (b.type === "naoya") S.stats.naoyaTrack += dt;
          }
          var wantA2 = Math.atan2(aimY, aimX);
          var diff2 = wantA2 - curA2;
          while (diff2 > Math.PI) diff2 -= Math.PI*2;
          while (diff2 < -Math.PI) diff2 += Math.PI*2;
          if (b.type === "naoya" && b.stacks >= 15 && sDist < 120 && Math.abs(diff2) > 2.0)
            steerRate = Math.min(steerRate, 0.35); /* 15 层穿透后对手在身后时宽转弯，避免贴身打转 */
          var turn2 = clamp(diff2, -steerRate*dt, steerRate*dt), spd2 = Math.hypot(b.vx, b.vy);
          if (spd2 > 1){ b.vx = Math.cos(curA2 + turn2) * spd2; b.vy = Math.sin(curA2 + turn2) * spd2; }
        }
        /* 防僵局兜底：超过 6 秒没人掉血（如乌鹭排斥与对方绕圈形成稳定轨道、
           既不撞人也不撞墙），双方被逐渐增强的引力拉向对方，必然重新接战 */
        if (stallT > 6 && sDist > 1){
          var stallPull = Math.min(1000, (stallT - 6) * 140);
          b.vx += sdx / sDist * stallPull * dt;
          b.vy += sdy / sDist * stallPull * dt;
          if (stallT > 8){
            /* 引力仍被预判转向抵消成稳定绕圈时，直接把速度方向逐渐扳向对方 */
            var spdNow = Math.hypot(b.vx, b.vy);
            if (spdNow > 1){
              var blendK = Math.min(1, dt * Math.min(6, (stallT - 8) * 1.2));
              b.vx += (sdx / sDist * spdNow - b.vx) * blendK;
              b.vy += (sdy / sDist * spdNow - b.vy) * blendK;
            }
          }
        }
      }
    }
    /* 直哉残影记录 */
    if (b.type === "naoya" && b.stacks >= 5){
      b.trail.push({ x:b.x, y:b.y, life:0.32 });
      if (b.trail.length > 26) b.trail.shift();
    }
    for (var ti=b.trail.length-1; ti>=0; ti--){
      b.trail[ti].life -= dt;
      if (b.trail[ti].life <= 0) b.trail.splice(ti,1);
    }
    if (moveEntity(b, dt) && S.phase === "fight") onMainWallHit(b);
    /* 漏壶火山被动：行走轨迹留下一条连续岩浆轨迹，持续 6 秒 */
    if (b.type === "jogo" && b.alive && S.phase === "fight"){
      if (Math.hypot(b.x - b.lastLavaX, b.y - b.lastLavaY) > 7){
        if (b.lastLavaX > -100)
          S.lavaTrails.push({ x1:b.lastLavaX, y1:b.lastLavaY, x2:b.x, y2:b.y,
            until:S.time + tuneOf(b.def, "lavaDur", 6), owner:b.side, source:b }); /* 岩浆残留 6 秒 */
        b.lastLavaX = b.x; b.lastLavaY = b.y;
        if (S.lavaTrails.length > 220) S.lavaTrails.splice(0, S.lavaTrails.length - 220);
      }
      if (!S.headless && rng() < 0.5)
        S.particles.push({ x:b.x + rand(-b.r, b.r)*0.7, y:b.y - b.r*0.7,
          vx:rand(-14,14), vy:rand(-95,-55), life:0.45, maxLife:0.45,
          color:rng() < 0.5 ? "#fb923c" : "#fbbf24", size:rand(2.5,4.5) });
    }
  });
  if (S.phase !== "fight") return false;
  return true;
}

function stepCurseOrbs(A, B, dt){
  /* ---- 咒灵球：吸附范围 144（原 120 扩大 20%；死灭回游专属先翻倍 144→288，
     再扩大一半到 432，吸附速度同步提升为原来的 1.5 倍，拉力衰减距离按范围同步）
     / 只有夏油能吃掉成长，敌方打不掉 ---- */
  for (var oi2=S.curseOrbs.length-1; oi2>=0; oi2--){
    var orb = S.curseOrbs[oi2];
    orb.spin += dt * 2.4;
    var eater = null, eaterD = 1e9;
    S.balls.forEach(function(b){
      if (b.alive && b.type === "geto"){
        var od2 = Math.hypot(b.x - orb.x, b.y - orb.y);
        if (od2 < eaterD){ eaterD = od2; eater = b; }
      }
    });
    var orbRange = isCullingMap() ? 432 : 144;
    if (eater && eaterD < orbRange && eaterD > 1){
      var pull2 = (62 * (1 - eaterD / (orbRange * 168 / 144)) + 14) *
        (isCullingMap() ? 1.5 : 1); /* 死灭回游吸附速度 ×1.5 */
      orb.x += (eater.x - orb.x) / eaterD * pull2 * dt;
      orb.y += (eater.y - orb.y) / eaterD * pull2 * dt;
    }
    var consumed = false;
    S.balls.forEach(function(b){
      if (consumed || !b.alive || b.type !== "geto") return; /* 敌方打不掉咒灵球 */
      if (Math.hypot(b.x - orb.x, b.y - orb.y) < b.r + orb.r){
        consumed = true;
        getoEatOrb(b);
      }
    });
    if (consumed) S.curseOrbs.splice(oi2, 1);
  }
  return true;
}

function stepAntiStuck(A, B, dt){
  /* ---- 防卡死兜底：本体持续位移过小就给脱困冲量并推开围堵的分身 ---- */
  S.balls.forEach(function(b){
    if (!b.alive || !canMove(b) || b.dashT > 0){
      b.stuckT = 0; b.stuckX = b.x; b.stuckY = b.y; b.stuckExc = 0; return;
    }
    /* 脱困期间持续朝脱困方向加速，保证真能冲出去 */
    if (S.time < b.escapeUntil){
      var ek = Math.min(1, dt * 9);
      b.vx += (b.escapeVx - b.vx) * ek;
      b.vy += (b.escapeVy - b.vy) * ek;
    }
    b.stuckT += dt;
    b.stuckExc = Math.max(b.stuckExc, Math.hypot(b.x - b.stuckX, b.y - b.stuckY));
    if (b.stuckT >= 0.45){
      if (b.stuckExc < 36){
        var ca = Math.atan2(ARENA/2 - b.y, ARENA/2 - b.x) + rand(-0.7, 0.7);
        var esc = b.speedBase * 1.55;
        b.escapeUntil = S.time + 0.75; /* 脱困期间穿过分身，不被再次围住 */
        b.vx = Math.cos(ca) * esc; b.vy = Math.sin(ca) * esc;
        b.escapeVx = b.vx; b.escapeVy = b.vy;
        S.clones.forEach(function(c){
          if (c.alive && Math.hypot(c.x-b.x, c.y-b.y) < b.r + c.r + 26){
            var pa = Math.atan2(c.y - b.y, c.x - b.x);
            c.vx += Math.cos(pa) * 340; c.vy += Math.sin(pa) * 340;
            c.x = clamp(c.x + Math.cos(pa) * 12, c.r, ARENA - c.r);
            c.y = clamp(c.y + Math.sin(pa) * 12, c.r, ARENA - c.r);
          }
        });
        addParticles(b.x, b.y, 10, "#ffffff", 160, 0.35, 3);
      }
      b.stuckT = 0; b.stuckX = b.x; b.stuckY = b.y; b.stuckExc = 0;
    }
  });
  return true;
}

function stepClones(A, B, dt, foeMain){
  /* ---- 分身更新 ---- */
  for (var ci=S.clones.length-1; ci>=0; ci--){
    var c = S.clones[ci];
    if (!c.alive){ S.clones.splice(ci,1); continue; }
    c.flash = Math.max(0, c.flash - dt);
    c.collisionCd = Math.max(0, c.collisionCd - dt);
    tickDots(c, dt);
    if (!c.alive){ S.clones.splice(ci,1); continue; }
    var owner = ownerMainOf(c);
    if (c.absorbing && !owner.alive){
      c.absorbing = false; applyCloneTier(c); /* 本体已倒下：分身取消吸收，作为主体续战 */
    }
    if (c.absorbing){
      /* 拉长融回本体 */
      var adx = owner.x - c.x, ady = owner.y - c.y, ad = Math.hypot(adx,ady);
      c.x += adx * Math.min(1, dt*7);
      c.y += ady * Math.min(1, dt*7);
      c.r = Math.max(3, c.r - dt*26);
      if (ad < owner.r*0.8 || c.r <= 3.2){
        S.stats.absorb++;
        heal(owner, c.hp * 0.5);
        owner.absorbTarget = null;
        c.alive = false;
        S.clones.splice(ci,1);
      }
      continue;
    }
    maybeEvolveClone(c, dt); /* 真人分身进化：1 五秒变 2 回 5，2 六秒变 3 回 10，三个 3 融合成 4 */
    if (c.isCurse){
      c.curseLife -= dt;
      if (c.curseLife <= 0){ /* 咒灵 15 秒寿命到点消散（不触发死亡回血） */
        c.alive = false;
        S.stats.curseExpired++;
        addParticles(c.x, c.y, 16, "#4c4365", 150, 0.5, 4.5);
        addParticles(c.x, c.y, 8, "#a78bfa", 110, 0.45, 3.5);
        S.clones.splice(ci,1);
        continue;
      }
    }
    if (c.tenKind){
      /* 十影召唤物：鄂吐站位放技能 / 魔虚罗适应+冲刺斩击（见 09c-ten-shadow.js） */
      if (updateTenSummon(c, dt, foeOf(c)) === false) return false;
    } else if (c.isTrueSphere){
      /* 真球：纯黑球体带白色纹路（原地图半径22、咒术交流会半径44），移动非常缓慢地追向敌方，持续存在；
         敌人触碰到受敌方最大生命值四分之一伤害（离开再触碰可再触发，内置 1.5 秒防连刷） */
      /* 真球推进目标：本体不在 200 内、召唤物在 200 内时改朝最近的召唤物推进；
         触碰结算在下方按接触判定（本体贴上优先、本体没贴上召唤物贴上打召唤物） */
      var tsFoe = attackTargetOf(c, 200);
      c.trueSphereTouchCd = Math.max(0, (c.trueSphereTouchCd || 0) - dt);
      if (canMove(c) && tsFoe.alive){
        var tsWant = Math.atan2(tsFoe.y - c.y, tsFoe.x - c.x);
        var tsCur = Math.atan2(c.vy, c.vx), tsDiff = tsWant - tsCur;
        while (tsDiff > Math.PI) tsDiff -= Math.PI*2;
        while (tsDiff < -Math.PI) tsDiff += Math.PI*2;
        /* 死灭回游：万真球索敌 +50%，转向率 0.55→0.825（复制真球不吃）；真球穿楼见 05b */
        var tsTurnRate = 0.55 * cullingSeekMul(c.trueSphereOwner);
        var tsTurn = clamp(tsDiff, -tsTurnRate*dt, tsTurnRate*dt);
        var tsSpd = Math.hypot(c.vx, c.vy) || c.speedBase;
        c.vx = Math.cos(tsCur + tsTurn) * tsSpd;
        c.vy = Math.sin(tsCur + tsTurn) * tsSpd;
      }
      /* 禁锢成功后的滑移：真球向敌方移动一小段（约 0.32 秒滑完、先快后慢），不穿墙 */
      if (c.trueSphereShiftT > 0){
        var tsFrac = Math.min(1, dt / c.trueSphereShiftT);
        c.x = clamp(c.x + c.trueSphereShiftX * tsFrac, c.r, ARENA - c.r);
        c.y = clamp(c.y + c.trueSphereShiftY * tsFrac, c.r, ARENA - c.r);
        c.trueSphereShiftX *= 1 - tsFrac; c.trueSphereShiftY *= 1 - tsFrac;
        c.trueSphereShiftT -= dt;
        if (c.trueSphereShiftT <= 0){ c.trueSphereShiftX = 0; c.trueSphereShiftY = 0; c.trueSphereShiftT = 0; }
        if (!S.headless && rng() < 0.55)
          S.particles.push({ x:c.x + rand(-c.r*0.6, c.r*0.6), y:c.y + rand(-c.r*0.6, c.r*0.6),
            vx:rand(-24,24), vy:rand(-24,24), life:0.4, maxLife:0.4,
            color:rng() < 0.5 ? "#ffffff" : "#17171c", size:rand(3,5) });
      }
      moveEntity(c, dt);
      /* 触碰按接触判定选目标：本体贴上打本体，本体没贴上、召唤物贴上打召唤物 */
      var tsMain = foeOf(c);
      if (tsMain && tsMain.alive &&
          Math.hypot(tsMain.x - c.x, tsMain.y - c.y) >= tsMain.r + c.r + 4){
        var tsTouchSummon = nearestSummonInRange(c.x, c.y, c.side, c.r + 64, tsMain.uid);
        if (tsTouchSummon &&
            Math.hypot(tsTouchSummon.x - c.x, tsTouchSummon.y - c.y) < tsTouchSummon.r + c.r + 4)
          tsFoe = tsTouchSummon;
      }
      if (tsFoe.alive && S.phase === "fight"){
        var tsDist = Math.hypot(tsFoe.x - c.x, tsFoe.y - c.y);
        if (tsDist > tsFoe.r + c.r + 22) c.trueSphereTouching = false;
        if (!c.trueSphereTouching && c.trueSphereTouchCd <= 0 && tsDist < tsFoe.r + c.r + 4){
          c.trueSphereTouching = true;
          c.trueSphereTouchCd = skillCdOf(c, 1.5);
          sfx("trueSphere", 0.9); sfx("explode", 0.7);
          S.shake = Math.max(S.shake, 10);
          addText(tsFoe.x, tsFoe.y - tsFoe.r - 24, "真球触碰!", "#ffffff", 20);
          addParticles(tsFoe.x, tsFoe.y, 38, "#ffffff", 320, 0.6, 5.5);
          addParticles(tsFoe.x, tsFoe.y, 26, "#17171c", 240, 0.55, 5.5);
          if (!S.headless){
            S.waves.push({ x:c.x, y:c.y, r:c.r*0.7, maxR:c.r*2.2, life:0.48, maxLife:0.48, color:"#ffffff" });
            S.waves.push({ x:c.x, y:c.y, r:c.r*0.5, maxR:c.r*1.7, life:0.42, maxLife:0.42, color:"#17171c" });
          }
          var tsKd = tsDist || 1;
          var tsDealt = dealDamage(tsFoe, tsFoe.maxHp * 0.25, c,
            { skill:true, noCount:true, bonus:c.dmgBonus, color:"#ffffff", big:true,
              kx:(tsFoe.x - c.x)/tsKd, ky:(tsFoe.y - c.y)/tsKd, kpow:520 });
          if (tsDealt > 0) S.stats.yorozuTrueSphereHit++;
          if (S.phase !== "fight") return false;
        }
      }
    } else if (c.isShark){
      if (updateShark(c, dt, foeOf(c)) === false) return false;
    } else if (c.isTwin){
      /* 真依：远程站位（太近后撤、太远靠近、中间绕行），每 3 秒构筑射击 */
      var tfoe = foeOf(c), town = owner;
      if (canMove(c) && tfoe.alive){
        var tdx = tfoe.x - c.x, tdy = tfoe.y - c.y;
        var tdist = Math.hypot(tdx, tdy) || 1;
        var twant;
        if (tdist < 150) twant = Math.atan2(-tdy, -tdx);
        else if (tdist > 255) twant = Math.atan2(tdy, tdx);
        else twant = Math.atan2(tdy, tdx) + (c.side === 0 ? Math.PI/2 : -Math.PI/2);
        /* 别离真希太远：走位拉回来一点 */
        if (town.alive && Math.hypot(town.x - c.x, town.y - c.y) > 270)
          twant = Math.atan2(town.y - c.y, town.x - c.x);
        var tcur = Math.atan2(c.vy, c.vx), tdiff = twant - tcur;
        while (tdiff > Math.PI) tdiff -= Math.PI*2;
        while (tdiff < -Math.PI) tdiff += Math.PI*2;
        var tturn = clamp(tdiff, -1.7*dt, 1.7*dt);
        var tspd = Math.hypot(c.vx, c.vy) || c.speedBase;
        c.vx = Math.cos(tcur + tturn) * tspd;
        c.vy = Math.sin(tcur + tturn) * tspd;
        if (canUseSkills(c) && canUseSkills(town)){
          if (tickTimer(c, "maiShotT", dt, 3)){ /* 构筑术式每 3 秒一发 */
            var isShotgun = c.maiShotgunReady;
            c.maiShotgunReady = false;
            var shotMul = peekTwinResonance(town);
            if (shotMul > 1) clearTwinResonance(town);
            S.stats.maiShot++;
            if (isShotgun){
              S.stats.maiShotgun++;
              addText(c.x, c.y - c.r - 18, "构筑霰弹", "#86efac", 16);
            }
            maybeCopySkill(town, "maiShot", isShotgun ? 9 : 6, isShotgun ? 1 : 0);
            fireMaiShots(c, tfoe, isShotgun, null, shotMul);
          }
        }
      }
      moveEntity(c, dt);
    } else if (c.isShikigami){
      var sfoe2 = foeOf(c), sown = c.ownerRef || owner;
      /* 圆鹿回血：每秒回主人最大生命 1%，共 5 秒回 5%（死灭回游回血翻倍照常）；
         圆鹿被打掉回血停止，最后一跳赶在存在时间结束前结算 */
      if (c.shikiKind === "deer" && sown.alive && S.phase === "fight"){
        c.deerHealT -= dt;
        while (c.deerHealT <= 0){
          c.deerHealT += 1;
          heal(sown, sown.maxHp * 0.01);
          addParticles(c.x, c.y, 8, "#4ade80", 110, 0.45, 3.5);
          if (S.phase !== "fight") return false;
        }
      }
      c.shikiLife -= dt;
      if (c.shikiLife <= 0){
        c.alive = false;
        addParticles(c.x, c.y, 16, "#1e2a4a", 160, 0.5, 5);
        addParticles(c.x, c.y, 8, "#818cf8", 120, 0.45, 3.5);
        S.clones.splice(ci,1);
        continue;
      }
      if (c.shikiKind === "toad" || c.shikiKind === "deer"){
        /* 蟾蜍/圆鹿：跟在主人身边绕行（蟾蜍挡伤、圆鹿回血都不主动攻击） */
        if (canMove(c) && sown.alive){
          var followA = S.time * 0.9 + c.uid * 2.1;
          var fTx = sown.x + Math.cos(followA) * (sown.r + c.r + 16);
          var fTy = sown.y + Math.sin(followA) * (sown.r + c.r + 16);
          var fdx = fTx - c.x, fdy = fTy - c.y, fdist = Math.hypot(fdx, fdy) || 1;
          var fspd = c.speedBase * clamp(fdist / 52, 0.3, 1.35);
          c.vx = fdx / fdist * fspd; c.vy = fdy / fdist * fspd;
        }
        moveEntity(c, dt);
        continue;
      }
      if (canMove(c) && sfoe2.alive){
        var sdx2 = sfoe2.x - c.x, sdy2 = sfoe2.y - c.y;
        var sdist = Math.hypot(sdx2, sdy2) || 1;
        var swant = Math.atan2(sdy2, sdx2);
        var chaseSpd = Math.max(Math.hypot(c.vx, c.vy), c.speedBase * MAP_SPEED_MUL * speedFactorOf(c));
        if (c.shikiKind === "elephant"){
          /* 满象：每 2 秒朝敌人喷射水柱击退，造成敌方最大生命 2.0% 伤害（射程 320；
             本体不在 320 内、召唤物在内时水柱改喷最近的召唤物，追击仍朝本体） */
          c.elephantT -= dt;
          var elephantTarget = attackTargetOf(c, 320);
          var elephantDist = Math.hypot(elephantTarget.x - c.x, elephantTarget.y - c.y);
          if (c.elephantT <= 0 && elephantDist <= 320 && canUseSkills(c)){
            c.elephantT = 2 * cdMulOf(c); /* 死灭回游满象喷水 CD×1.5（伏黑与复制满象同吃地图倍率） */
            S.stats.megumiElephant++;
            sfx("shadowSummon", 0.75); sfx("zap", 0.45);
            var edx = elephantTarget.x - c.x, edy = elephantTarget.y - c.y;
            var edist = elephantDist || 1;
            if (!S.headless){
              S.bolts.push({ x1:c.x, y1:c.y, x2:elephantTarget.x, y2:elephantTarget.y,
                t:0.26, maxT:0.26, color:"#38bdf8", width:9, glow:"#bae6fd" });
              S.bolts.push({ x1:c.x, y1:c.y, x2:elephantTarget.x, y2:elephantTarget.y,
                t:0.2, maxT:0.2, color:"#e0f2fe", width:4.5, glow:"#ffffff" });
              for (var ewi=0; ewi<14; ewi++){
                var ewk = ewi / 13;
                S.particles.push({ x:c.x + edx*ewk + rand(-9,9), y:c.y + edy*ewk + rand(-9,9),
                  vx:edx/edist*180 + rand(-35,35), vy:edy/edist*180 + rand(-35,35),
                  life:0.38, maxLife:0.38, color:ewi % 2 ? "#38bdf8" : "#bae6fd", size:rand(3.5,6) });
              }
            }
            addText(c.x, c.y - c.r - 18, "满象水柱", "#7dd3fc", 16);
            dealDamage(elephantTarget, 0, c, { skill:true, noCount:true, pctDmgAll:0.02,
              bonus:c.dmgBonus, color:"#38bdf8", big:true,
              kx:edx/edist, ky:edy/edist, kpow:430 });
            if (S.phase !== "fight") return false;
          }
          var ecur = Math.atan2(c.vy, c.vx), ediff = swant - ecur;
          while (ediff > Math.PI) ediff -= Math.PI*2;
          while (ediff < -Math.PI) ediff += Math.PI*2;
          var eturn = clamp(ediff, -1.5*dt, 1.5*dt), espd = Math.hypot(c.vx, c.vy) || c.speedBase;
          c.vx = Math.cos(ecur + eturn) * espd;
          c.vy = Math.sin(ecur + eturn) * espd;
        } else if (c.shikiKind === "snake"){
          /* 大蛇：追上敌人定身 1 秒后消失（不打伤害；被格挡/屏障挡下则不消失、稍后再缠） */
          if (sdist < sfoe2.r + c.r + 6 && c.collisionCd <= 0){
            c.collisionCd = 2;
            if (tryBlockSkill(sfoe2, c) || tryGojoBarrier(sfoe2, c) ||
                tryDollBlock(sfoe2, c) || tryToadBlock(sfoe2, c) || tryYorozuBlock(sfoe2, c)){
              /* 整段被挡下：大蛇还在，等冷却再缠 */
            } else if (S.time < sfoe2.jackpotUntil){
              /* 大奖无敌：缠不住 */
            } else {
              S.stats.snake++;
              sfx("snakeWrap");
              addParticles(sfoe2.x, sfoe2.y, 22, "#334155", 210, 0.5, 5);
              addParticles(sfoe2.x, sfoe2.y, 10, "#a5b4fc", 150, 0.45, 4);
              if (controlImmune(sfoe2)) showImmune(sfoe2);
              else applyRoot(sfoe2, 1); /* 大蛇定身 1 秒：无法移动、可以放技能 */
              c.alive = false;
              S.clones.splice(ci,1);
              continue;
            }
          }
          var scur = Math.atan2(c.vy, c.vx), sdiff = swant - scur;
          while (sdiff > Math.PI) sdiff -= Math.PI*2;
          while (sdiff < -Math.PI) sdiff += Math.PI*2;
          var sturn = clamp(sdiff, -2.4*dt, 2.4*dt), sspd = Math.hypot(c.vx, c.vy) || c.speedBase;
          c.vx = Math.cos(scur + sturn) * sspd;
          c.vy = Math.sin(scur + sturn) * sspd;
        } else {
          /* 黑白双犬/玉犬/脱兔/贯牛/魔虚罗：追着对方咬/撞/砍。
             贯牛以伏黑 2.5 倍移速持续冲刺，转向慢、速度不衰减，命中两次消失（见 settleCloneHit）。
             魔虚罗按冲刺距离 780×0.5=390 选目标：本体不在 390 内、召唤物在内时
             改追/冲刺/挥刀打最近的召唤物（退魔之剑射程 250 在下方另判）；
             双犬/脱兔/贯牛是接触攻击、召唤物之间没有互撞结算，仍追本体。 */
          if (c.isMahoraga){
            sfoe2 = attackTargetOf(c, 390);
            sdx2 = sfoe2.x - c.x; sdy2 = sfoe2.y - c.y;
            sdist = Math.hypot(sdx2, sdy2) || 1;
            swant = Math.atan2(sdy2, sdx2);
          }
          var chaseRate = c.isMahoraga ? 1.5 : (c.shikiKind === "bull" ? 1.15 : 2.3);
          var ccur = Math.atan2(c.vy, c.vx), cdiff = swant - ccur;
          while (cdiff > Math.PI) cdiff -= Math.PI*2;
          while (cdiff < -Math.PI) cdiff += Math.PI*2;
          var cturn = clamp(cdiff, -chaseRate*dt, chaseRate*dt);
          var cspd = c.shikiKind === "bull"
            ? c.speedBase * MAP_SPEED_MUL * speedFactorOf(c)
            : (Math.hypot(c.vx, c.vy) || c.speedBase);
          if (!(c.isMahoraga && S.time < c.mahoDashUntil)){
            c.vx = Math.cos(ccur + cturn) * cspd;
            c.vy = Math.sin(ccur + cturn) * cspd;
          }
          if (c.shikiKind === "bull" && !S.headless && rng() < 0.7)
            S.particles.push({ x:c.x, y:c.y, vx:-c.vx*0.16 + rand(-20,20),
              vy:-c.vy*0.16 + rand(-20,20), life:0.32, maxLife:0.32,
              color:"#fbbf24", size:rand(2.6,4.6) });
          if (c.isMahoraga && canUseSkills(c)){
            /* 冲刺砍击：每 3 秒冲刺到敌方身边砍 10 点（冲刺期间普通撞击不重复结算） */
            if (S.time < c.mahoDashUntil){
              c.vx = Math.cos(swant) * 780; c.vy = Math.sin(swant) * 780;
              if (!S.headless && rng() < 0.85)
                S.particles.push({ x:c.x, y:c.y, vx:-c.vx*0.1 + rand(-20,20),
                  vy:-c.vy*0.1 + rand(-20,20), life:0.3, maxLife:0.3,
                  color:"#e7e5e4", size:rand(2.6,4.6) });
              if (!c.mahoDashHit && sdist < sfoe2.r + c.r + 20){
                c.mahoDashHit = true;
                c.mahoDashUntil = 0;
                S.stats.mahoragaDashHit++;
                sfx("slash", 1.25);
                S.shake = Math.max(S.shake, 7);
                S.slashFx.push({ x:sfoe2.x, y:sfoe2.y, ang:swant + 0.7,
                  t:0.32, maxT:0.32, color:"#fbbf24", len:180 });
                S.slashFx.push({ x:sfoe2.x, y:sfoe2.y, ang:swant - 0.5,
                  t:0.3, maxT:0.3, color:"#e7e5e4", len:150 });
                addParticles(sfoe2.x, sfoe2.y, 30, "#fbbf24", 300, 0.55, 5);
                addText(c.x, c.y - c.r - 34, "冲刺砍击", "#fde68a", 17);
                var mdKd = sdist || 1;
                dealDamage(sfoe2, 10, c, { skill:true, noCount:true, bonus:c.dmgBonus,
                  color:"#fbbf24", big:true,
                  kx:(sfoe2.x-c.x)/mdKd, ky:(sfoe2.y-c.y)/mdKd, kpow:420 });
                if (S.phase !== "fight") return false;
              }
            } else {
              if (tickTimer(c, "mahoDashT", dt, 3)){
                c.mahoDashUntil = S.time + 0.5;
                c.mahoDashHit = false;
                c.collisionCd = Math.max(c.collisionCd, 0.55); /* 冲刺砍击代替普通撞击，不叠 5 点 */
                S.stats.mahoragaDash++;
                maybeCopySkill(c, "mahoragaDash");
                sfx("makiDash", 1.1);
                c.vx = Math.cos(swant) * 780; c.vy = Math.sin(swant) * 780;
                addParticles(c.x, c.y, 26, "#e7e5e4", 260, 0.45, 5);
                if (!S.headless) S.waves.push({ x:c.x, y:c.y, r:12, maxR:84,
                  life:0.36, maxLife:0.36, color:"#e7e5e4" });
              }
            }
            /* 退魔之剑：每秒挥刀 5 点（进入剑程才挥），吸血 5% 回自身 */
            c.swordT -= dt;
            if (c.swordT <= 0){
              if (sdist < 250){
                c.swordT = skillCdOf(c, 1);
                sfx("slash", 1.05);
                maybeCopySkill(c, "mahoragaSword");
                S.slashFx.push({ x:sfoe2.x, y:sfoe2.y, ang:swant + 0.7,
                  t:0.26, maxT:0.26, color:"#e7e5e4", len:140 });
                addParticles(sfoe2.x, sfoe2.y, 14, "#e7e5e4", 220, 0.4, 4.2);
                dealDamage(sfoe2, 5, c, { skill:true, noCount:true, bonus:c.dmgBonus, color:"#e7e5e4", big:true });
                if (S.phase !== "fight") return false;
              } else {
                c.swordT = 0.15;
              }
            }
          }
        }
      }
      moveEntity(c, dt);
    } else if (c.isCurse){
      var cfoe = foeOf(c), cown = owner;
      if (c.isHyakki){
        /* 百鬼小鬼：分波延迟后缓慢扑向敌方，扑到身边造成 2 点范围伤害（总计 40 点）
           （范围内敌方本体与召唤物都吃，不是单体）；打完后一直存活、
           继续缠住敌方当肉盾，直到被打死为止 */
        if (c.hyakkiDelay > 0){ c.hyakkiDelay -= dt; c.vx *= 0.9; c.vy *= 0.9; }
        else if (canMove(c) && cfoe.alive){
          var hdx = cfoe.x - c.x, hdy = cfoe.y - c.y, hdist = Math.hypot(hdx, hdy) || 1;
          /* 范围伤害触发：本体不在触发圈内、召唤物在圈内时同样引爆（圈内本体+召唤物都吃） */
          var hyakkiNear = hdist < cfoe.r + c.r + 26 || S.clones.some(function(oc){
            return isSummonTarget(oc) && oc.side !== c.side &&
                   Math.hypot(oc.x - c.x, oc.y - c.y) < oc.r + c.r + 26;
          });
          if (!c.hyakkiSpent && hyakkiNear){
            c.hyakkiSpent = true;
            S.stats.hyakkiAoe++;
            sfx("curseSummon", 0.7);
            addParticles(c.x, c.y, 18, "#a78bfa", 200, 0.45, 4);
            if (!S.headless) S.waves.push({ x:c.x, y:c.y, r:8, maxR:72,
              life:0.38, maxLife:0.38, color:"#a78bfa" });
            var hTargets = [];
            enemyMains(c.side).forEach(function(em){
              if (em.alive && Math.hypot(em.x - c.x, em.y - c.y) < 72 + em.r*0.4) hTargets.push(em);
            });
            S.clones.forEach(function(oc){
              if (oc.alive && oc.side !== c.side && oc.uid !== cfoe.uid &&
                  Math.hypot(oc.x - c.x, oc.y - c.y) < 72 + oc.r*0.4) hTargets.push(oc);
            });
            for (var hti=0; hti<hTargets.length; hti++){
              var hDealt = dealDamage(hTargets[hti], 2, c, { skill:true, noCount:true,
                bonus:c.dmgBonus, color:"#c4b5fd", quiet:!!hTargets[hti].isClone });
              if (hDealt > 0){ S.stats.hyakkiHit++; S.stats.hyakkiDmg += hDealt; }
              if (S.phase !== "fight") return false;
            }
            /* 不消散：继续扑向敌方缠斗，直到被打死 */
          }
          if (c.hyakkiSpent){
            /* 打完范围伤害后绕敌方盘旋缠斗（当肉盾挡技能），不一头撞死，
               一直存活到被技能/撞击真正打死为止 */
            var hOrbA = S.time * 0.85 + c.uid * 2.4;
            var hTx = cfoe.x + Math.cos(hOrbA) * 74, hTy = cfoe.y + Math.sin(hOrbA) * 74;
            var hOdx = hTx - c.x, hOdy = hTy - c.y, hOd = Math.hypot(hOdx, hOdy) || 1;
            var hSpd = c.speedBase * clamp(hOd / 46, 0.35, 1.25);
            c.vx = hOdx / hOd * hSpd;
            c.vy = hOdy / hOd * hSpd;
          } else {
            var hWob = Math.sin(S.time * 6 + c.uid * 1.7) * 0.45;
            var hAng = Math.atan2(hdy, hdx) + hWob * clamp(hdist / 160, 0, 1);
            c.vx = Math.cos(hAng) * c.speedBase;
            c.vy = Math.sin(hAng) * c.speedBase;
          }
          if (!S.headless && rng() < 0.35)
            S.particles.push({ x:c.x, y:c.y, vx:rand(-24,24), vy:rand(-24,24),
              life:0.36, maxLife:0.36, color:"#4c4365", size:rand(2.4,4) });
        }
        if (!(c.hyakkiDelay > 0)) moveEntity(c, dt); /* 等待出波时原地蓄势，不提前扑出 */
      } else if (c.curseKind === "dragon"){
        if (c.dragonDashPhase && S.time >= c.dragonDashUntil){
          c.dragonDashPhase = ""; c.dragonDashDmg = 0; c.dragonDashKind = ""; c.dragonDashTarget = null;
        }
        if (c.dragonDashPhase){
          /* 虹龙冲刺：蓄势阶段回身拉开，冲锋阶段锁定敌方高速追踪撞击 */
          var dashFoe = c.dragonDashTarget;
          if (!dashFoe || !dashFoe.alive) dashFoe = c.dragonDashTarget = cfoe;
          if (dashFoe && dashFoe.alive && canMove(c)){
            if (c.dragonDashPhase === "windup" && S.time >= c.dragonDashChargeAt){
              c.dragonDashPhase = "charge";
              c.collisionCd = 0;
              sfx("dashPunch", 0.9);
              addParticles(c.x, c.y, 18, "#99f6e4", 240, 0.4, 4);
            }
            var ddx = dashFoe.x - c.x, ddy = dashFoe.y - c.y;
            var ddist = Math.hypot(ddx, ddy) || 1;
            if (c.dragonDashPhase === "windup"){
              /* 朝敌方反方向偏一点回身，给冲锋留出距离 */
              var wAng = Math.atan2(-ddy, -ddx) + 0.65;
              c.vx = Math.cos(wAng) * 380; c.vy = Math.sin(wAng) * 380;
            } else {
              var lead = clamp(ddist / 820, 0, 0.45) * 0.75;
              var txp = dashFoe.x + (canMove(dashFoe) ? dashFoe.vx * lead : 0);
              var typ = dashFoe.y + (canMove(dashFoe) ? dashFoe.vy * lead : 0);
              var cAng = Math.atan2(typ - c.y, txp - c.x);
              c.vx = Math.cos(cAng) * 820; c.vy = Math.sin(cAng) * 820;
              if (!S.headless && rng() < 0.8)
                S.particles.push({ x:c.x, y:c.y, vx:-c.vx*0.12 + rand(-24,24),
                  vy:-c.vy*0.12 + rand(-24,24), life:0.34, maxLife:0.34,
                  color:rng() < 0.5 ? "#99f6e4" : "#f8fafc", size:rand(2.6,4.6) });
            }
            c.trailT = (c.trailT || 0) + dt;
            if (c.trailT >= 0.026){
              c.trailT = 0;
              c.trailPts = c.trailPts || [];
              c.trailPts.unshift({ x:c.x, y:c.y });
              if (c.trailPts.length > 58) c.trailPts.pop(); /* 细长盘旋：拖尾更长 */
            }
            moveEntity(c, dt);
          }
        } else {
        /* 虹龙：在整个战场来回盘旋——飞向远处巡逻点，到达后换一个远点继续盘旋 */
        var pdx = c.patrolX - c.x, pdy = c.patrolY - c.y;
        var pdist = Math.hypot(pdx, pdy);
        if (pdist < 42){
          c.swoop = !c.swoop;
          if (c.swoop && cfoe.alive){
            /* 俯冲段：盘旋路线穿过敌方当前位置（带一点预判），撞击造成伤害并减速 */
            c.patrolX = clamp(cfoe.x + cfoe.vx*0.32, 52, ARENA - 52);
            c.patrolY = clamp(cfoe.y + cfoe.vy*0.32, 52, ARENA - 52);
          } else {
            /* 盘旋段：飞向战场远处，覆盖整个战场 */
            for (var tryN=0; tryN<8; tryN++){
              c.patrolX = rand(52, ARENA - 52); c.patrolY = rand(52, ARENA - 52);
              if (Math.hypot(c.patrolX - c.x, c.patrolY - c.y) > 210) break;
            }
          }
          pdx = c.patrolX - c.x; pdy = c.patrolY - c.y; pdist = Math.hypot(pdx, pdy) || 1;
        }
        var wob = Math.sin(S.time * 5.2 + c.uid) * 0.52; /* 蛇形摆动盘旋，不是横冲直撞 */
        var pang = Math.atan2(pdy, pdx) + wob;
        c.vx = Math.cos(pang) * c.speedBase;
        c.vy = Math.sin(pang) * c.speedBase;
        c.trailT = (c.trailT || 0) + dt;
        if (c.trailT >= 0.026){
          c.trailT = 0;
          c.trailPts = c.trailPts || [];
          c.trailPts.unshift({ x:c.x, y:c.y });
          if (c.trailPts.length > 58) c.trailPts.pop(); /* 细长盘旋：拖尾更长 */ /* 身子更长 */
        }
        if (!S.headless && rng() < 0.55)
          S.particles.push({ x:c.x + rand(-c.r, c.r)*0.7, y:c.y + rand(-c.r, c.r)*0.7,
            vx:rand(-30,30), vy:rand(-30,30), life:0.42, maxLife:0.42,
            color:rng() < 0.5 ? "#99f6e4" : "#f8fafc", size:rand(2.4,4.4) });
        moveEntity(c, dt);
        }
      } else if (c.curseKind === "shield"){
        var orbitOwn = targetOfSide(c.side) || cown;
        c.orbitA += dt * 2.5;
        c.x = clamp(orbitOwn.x + Math.cos(c.orbitA)*(orbitOwn.r + c.r + 7), c.r, ARENA - c.r);
        c.y = clamp(orbitOwn.y + Math.sin(c.orbitA)*(orbitOwn.r + c.r + 7), c.r, ARENA - c.r);
        c.vx = 0; c.vy = 0;
      } else if (canMove(c) && cfoe.alive){
        var wantA3 = Math.atan2(cfoe.y - c.y, cfoe.x - c.x);
        if (c.curseKind === "fly"){
          var fd = Math.hypot(cfoe.x - c.x, cfoe.y - c.y);
          if (fd < 135) wantA3 += Math.PI;
          else if (fd < 185) wantA3 += Math.PI / 2;
          c.spitT -= dt;
          /* 吐弹射程 300：本体不在 300 内、召唤物在内时改吐最近的召唤物（走位仍绕本体） */
          var spitTarget = attackTargetOf(c, 300);
          if (c.spitT <= 0 && Math.hypot(spitTarget.x - c.x, spitTarget.y - c.y) < 300){
            c.spitT = skillCdOf(c, 2.2);
            var sang2 = aimAngle(c, spitTarget, 370);
            S.projectiles.push({ kind:"spit", owner:c.side, source:c,
              x:c.x + Math.cos(sang2)*(c.r + 5), y:c.y + Math.sin(sang2)*(c.r + 5),
              vx:Math.cos(sang2)*370, vy:Math.sin(sang2)*370, r:6,
              dmg:2 * Math.pow(1.10, cown.type === "geto" ? (cown.growth || 0) : (c.curseGrowth || 0)), life:2, hitIds:{}, castBonus:c.dmgBonus }); /* 吐弹伤害成长每层 +10% */
            sfx("spit", 0.6);
          }
        }
        var curA3 = Math.atan2(c.vy, c.vx), diff3 = wantA3 - curA3;
        while (diff3 > Math.PI) diff3 -= Math.PI * 2;
        while (diff3 < -Math.PI) diff3 += Math.PI * 2;
        var turnRate = c.curseKind === "bite" ? 2.2 : 1.6;
        var turn3 = clamp(diff3, -turnRate*dt, turnRate*dt);
        var spd3 = Math.hypot(c.vx, c.vy) || c.speedBase;
        c.vx = Math.cos(curA3 + turn3) * spd3;
        c.vy = Math.sin(curA3 + turn3) * spd3;
      }
      if (!c.isHyakki && c.curseKind !== "shield" && c.curseKind !== "dragon") moveEntity(c, dt);
    } else if (canMove(c)){
      var spawnIv = cloneSpawnInterval(c); /* 2 每 4 秒生 1（赶在 6 秒进化前）、3 每 8 秒生 2、4 每 16 秒（时长两倍），1 不再生 */
      if (spawnIv > 0 && tickTimer(c, "spawnT", dt, spawnIv)){
        spawnClone(c);
      }
      /* 轻微朝对方靠拢 */
      var fm = foeOf(c);
      if (fm.alive){
        var curAng = Math.atan2(c.vy, c.vx);
        var wantAng = Math.atan2(fm.y - c.y, fm.x - c.x);
        var diff = wantAng - curAng;
        while (diff > Math.PI) diff -= Math.PI*2;
        while (diff < -Math.PI) diff += Math.PI*2;
        var turn = clamp(diff, -1.05*dt, 1.05*dt);
        var spd = Math.hypot(c.vx, c.vy) || c.speedBase;
        c.vx = Math.cos(curAng + turn) * spd;
        c.vy = Math.sin(curAng + turn) * spd;
      }
      moveEntity(c, dt);
    }
  }
  /* 清理已吸收/死亡后本体引用 */
  S.balls.forEach(function(b){
    if (b.absorbTarget && !b.absorbTarget.alive) b.absorbTarget = null;
  });
  return true;
}

function stepMainCollision(A, B, dt){
  /* ---- 主球 vs 主球碰撞：敌对主球两两结算（1v1 只有一对，行为不变）；
     同队主球只弹开、不打伤害（新宿队伍成员之间完全免伤，见 06-combat dealDamage） ---- */
  for (var i=0;i<S.balls.length;i++) for (var j=i+1;j<S.balls.length;j++){
    var P = S.balls[i], Q = S.balls[j];
    if (!P.alive || !Q.alive) continue;
    var dx2 = Q.x - P.x, dy2 = Q.y - P.y;
    var dist2 = Math.hypot(dx2, dy2), minD = P.r + Q.r;
    var pairKey = P.uid < Q.uid ? P.uid + "-" + Q.uid : Q.uid + "-" + P.uid;
    if (P.side === Q.side){
      /* 队友撞在一起：位置分离 + 弹性弹开（交换法线方向速度），不结算任何伤害/技能触发 */
      if (dist2 > 0.01 && dist2 < minD){
        var snx = dx2/dist2, sny = dy2/dist2, sOverlap = (minD - dist2)/2;
        var sRootedP = ctrlRooted(P) && !controlImmune(P) && !ctrlKnocked(P);
        var sRootedQ = ctrlRooted(Q) && !controlImmune(Q) && !ctrlKnocked(Q);
        var sPushP = sRootedP && !sRootedQ ? 0 : (sRootedQ && !sRootedP ? sOverlap*2 : sOverlap);
        var sPushQ = sRootedQ && !sRootedP ? 0 : (sRootedP && !sRootedQ ? sOverlap*2 : sOverlap);
        P.x = clamp(P.x - snx*sPushP, P.r, ARENA - P.r);
        P.y = clamp(P.y - sny*sPushP, P.r, ARENA - P.r);
        Q.x = clamp(Q.x + snx*sPushQ, Q.r, ARENA - Q.r);
        Q.y = clamp(Q.y + sny*sPushQ, Q.r, ARENA - Q.r);
        var srvn = (Q.vx-P.vx)*snx + (Q.vy-P.vy)*sny;
        if (srvn < 0){
          if (sRootedP && !sRootedQ){
            var sqvn = Q.vx*snx + Q.vy*sny;
            if (sqvn < 0){ Q.vx -= 2*sqvn*snx; Q.vy -= 2*sqvn*sny; }
          } else if (sRootedQ && !sRootedP){
            var spvn = P.vx*snx + P.vy*sny;
            if (spvn > 0){ P.vx -= 2*spvn*snx; P.vy -= 2*spvn*sny; }
          } else {
            P.vx += srvn*snx; P.vy += srvn*sny;
            Q.vx -= srvn*snx; Q.vy -= srvn*sny;
          }
        }
      }
      continue;
    }
    if (!S.pierceLatches) S.pierceLatches = {};
    if (dist2 >= minD) S.pierceLatches[pairKey] = false;
    if (dist2 > 0.01 && dist2 < minD){
      var pierce = (P.type === "naoya" && P.stacks >= 15) ||
                   (Q.type === "naoya" && Q.stacks >= 15);
      if (pierce){
        /* 15 层后直接穿透对方：不反弹、不减速，同一穿透过程只结算一次 */
        if (!S.pierceLatches[pairKey] && (S.pairCds[pairKey] || 0) <= 0){
          S.pierceLatches[pairKey] = true;
          S.pairCds[pairKey] = 0.55;
          settleMainCollision(P, Q);
          if (S.phase !== "fight") return false;
        }
      } else {
        var nx = dx2/dist2, ny = dy2/dist2, overlap = (minD - dist2)/2;
        /* 禁锢中的球定在原地：不被碰撞分离推走，另一方退开全部重叠量 */
        var rootedP = ctrlRooted(P) && !controlImmune(P) && !ctrlKnocked(P);
        var rootedQ = ctrlRooted(Q) && !controlImmune(Q) && !ctrlKnocked(Q);
        var pushP = rootedP && !rootedQ ? 0 : (rootedQ && !rootedP ? overlap*2 : overlap);
        var pushQ = rootedQ && !rootedP ? 0 : (rootedP && !rootedQ ? overlap*2 : overlap);
        P.x = clamp(P.x - nx*pushP, P.r, ARENA - P.r);
        P.y = clamp(P.y - ny*pushP, P.r, ARENA - P.r);
        Q.x = clamp(Q.x + nx*pushQ, Q.r, ARENA - Q.r);
        Q.y = clamp(Q.y + ny*pushQ, Q.r, ARENA - Q.r);
        var rvn = (Q.vx-P.vx)*nx + (Q.vy-P.vy)*ny;
        if (rvn < 0){
          var pSpd0 = Math.hypot(P.vx,P.vy), pVx0 = P.vx, pVy0 = P.vy;
          var qSpd0 = Math.hypot(Q.vx,Q.vy), qVx0 = Q.vx, qVy0 = Q.vy;
          if (rootedP && !rootedQ){
            var qvn = Q.vx*nx + Q.vy*ny; /* 禁锢方不动，撞来的一方反弹 */
            if (qvn < 0){ Q.vx -= 2*qvn*nx; Q.vy -= 2*qvn*ny; }
            P.vx = 0; P.vy = 0;
          } else if (rootedQ && !rootedP){
            var pvn = P.vx*nx + P.vy*ny;
            if (pvn > 0){ P.vx -= 2*pvn*nx; P.vy -= 2*pvn*ny; }
            Q.vx = 0; Q.vy = 0;
          } else {
            P.vx += rvn*nx; P.vy += rvn*ny;
            Q.vx -= rvn*nx; Q.vy -= rvn*ny;
          }
          preserveNaoyaSpeed(P, pSpd0, pVx0, pVy0); /* 直哉撞击不减速 */
          preserveNaoyaSpeed(Q, qSpd0, qVx0, qVy0);
          if ((S.pairCds[pairKey] || 0) <= 0){
            S.pairCds[pairKey] = 0.55;
            settleMainCollision(P, Q);
            if (S.phase !== "fight") return false;
          }
        }
      }
    }
  }
  if (S.phase !== "fight") return false;
  return true;
}

function stepCloneCollisions(A, B, dt, foeMain){
  /* ---- 分身 vs 主球碰撞 ---- */
  for (var cj=0; cj<S.clones.length; cj++){
    var cl = S.clones[cj];
    if (!cl.alive || cl.absorbing) continue;
    var own = ownerMainOf(cl);
    /* 敌方主球逐个判碰撞（1v1 只有一个；新宿队伍/Boss 都能被分身撞上）。
       先做与主人的软分离，再逐个敌方主球结算。 */
    var enemies = enemyMains(cl.side).filter(function(m){ return m.alive; });
    if (!enemies.length){
      var cont = targetOfSide(1 - cl.side, cl.x, cl.y);
      if (cont) enemies = [cont];
    }
    /* 与本体软分离 */
    var odx = cl.x - own.x, ody = cl.y - own.y, od = Math.hypot(odx,ody);
    if (own.alive && cl.curseKind !== "shield" && cl.curseKind !== "dragon" && od > 0.01 && od < own.r + cl.r){
      var oOverlap = (own.r + cl.r) - od, onx = odx/od, ony = ody/od;
      cl.x += onx * oOverlap * 0.8; cl.y += ony * oOverlap * 0.8;
      if (S.time >= own.escapeUntil){
        own.x = clamp(own.x - onx * oOverlap * 0.2, own.r, ARENA - own.r);
        own.y = clamp(own.y - ony * oOverlap * 0.2, own.r, ARENA - own.r);
      }
      cl.x = clamp(cl.x, cl.r, ARENA - cl.r);
      cl.y = clamp(cl.y, cl.r, ARENA - cl.r);
    }
    for (var ei2=0; ei2<enemies.length; ei2++){
    var enemy = enemies[ei2];
    if (cl.isMahoraga && enemy.isMahoraga && cl.uid > enemy.uid) continue; /* 双魔虚罗只结算一次 */
    if (!enemy.alive || S.time < enemy.escapeUntil) continue;
    var edx = enemy.x - cl.x, edy = enemy.y - cl.y;
    var ed = Math.hypot(edx,edy), emin = enemy.r + cl.r;
    if (ed >= emin) cl._pierceLatch = false;
    if (ed > 0.01 && ed < emin){
      var pierceClone = enemy.type === "naoya" && enemy.stacks >= 15;
      if (pierceClone){
        /* 直哉 15 层后穿透分身：不反弹、不减速，同一穿透只结算一次 */
        if (!cl._pierceLatch && cl.collisionCd <= 0 && canMove(cl)){
          cl._pierceLatch = true;
          if (!settleCloneHit(cl, enemy, own)) return false;
        }
        continue;
      }
      var enx = edx/ed, eny = edy/ed, overlap2 = emin - ed;
      /* 位置分离：分身退大部分，本体退一小部分，被围住也能挤出去；
         本体被禁锢时定在原地，分身退开全部重叠量 */
      var enemyRooted = ctrlRooted(enemy) && !controlImmune(enemy) && !ctrlKnocked(enemy);
      cl.x -= enx * overlap2 * (enemyRooted ? 1 : 0.78); cl.y -= eny * overlap2 * (enemyRooted ? 1 : 0.78);
      if (!enemyRooted){ enemy.x += enx * overlap2 * 0.22; enemy.y += eny * overlap2 * 0.22; }
      enemy.x = clamp(enemy.x, enemy.r, ARENA - enemy.r);
      enemy.y = clamp(enemy.y, enemy.r, ARENA - enemy.r);
      cl.x = clamp(cl.x, cl.r, ARENA - cl.r);
      cl.y = clamp(cl.y, cl.r, ARENA - cl.r);
      var rvn2 = (enemy.vx - cl.vx)*enx + (enemy.vy - cl.vy)*eny;
      if (rvn2 < 0){
        var eSpd0 = Math.hypot(enemy.vx,enemy.vy), eVx0 = enemy.vx, eVy0 = enemy.vy;
        /* 弹性冲量（本体质量 3、分身 1）：把本体推离分身，绝不吸向分身 */
        var jimp = -(1 + 0.92) * rvn2 / (1/3 + 1);
        if (!enemyRooted){ enemy.vx += jimp/3 * enx; enemy.vy += jimp/3 * eny; }
        else { enemy.vx = 0; enemy.vy = 0; }
        cl.vx -= jimp * enx; cl.vy -= jimp * eny;
        preserveNaoyaSpeed(enemy, eSpd0, eVx0, eVy0); /* 直哉撞分身也不减速 */
      }
      if (cl.collisionCd <= 0 && canMove(cl)){
        if (!settleCloneHit(cl, enemy, own)) return false;
      }
    }
    }
  }
  return true;
}

function stepProjectiles(A, B, dt){
  /* ---- 弹道 ---- */
  for (var pi=S.projectiles.length-1; pi>=0; pi--){
    var p = S.projectiles[pi];
    var pFoe = targetOfSide(1 - p.owner, p.x, p.y) || firstMainOfSide(1 - p.owner);
    /* 天空操术 / 天空之网：被动每 4 秒可反弹一次对方飞行物，天空之网层数也可反弹；
       反弹的是敌方原原本本的技能，种类/伤害/效果与原版一致（领域不是飞行物，不能反弹）；
       反弹不了时排斥力把飞行道具推偏 */
    var uroNear = enemyMainWhere(p.owner, function(m){ return m.type === "uro"; });
    if (uroNear && uroNear !== pFoe &&
        Math.hypot(uroNear.x - p.x, uroNear.y - p.y) < Math.hypot(pFoe.x - p.x, pFoe.y - p.y))
      pFoe = uroNear; /* 队伍里有乌鹭且离弹道最近时由她反弹/推偏 */
    if (pFoe.alive && pFoe.type === "uro" && p.owner !== pFoe.side && !p.tenSpaceUlt){ /* 十影空间斩必中：乌鹭反弹/推偏都挡不掉 */
      var udx = pFoe.x - p.x, udy = pFoe.y - p.y;
      var udist = Math.hypot(udx, udy) || 1;
      var approaching = (p.vx*udx + p.vy*udy) > 0;
      if (approaching && udist < pFoe.r + p.r + 58 &&
          (pFoe.reflectCd <= 0 || pFoe.netCharges > 0)){
        var uroB = pFoe, origSide = p.owner;
        if (pFoe.reflectCd <= 0){
          pFoe.reflectCd = skillCdOf(pFoe, tuneOf(pFoe.def, "reflectCd", 4)); /* 被动反弹 CD 4 秒 */
          S.stats.uroPassiveReflect++;
        } else {
          uroB.netCharges--; /* 被动 CD 中消耗 1 层天空之网反弹 */
        }
        S.stats.uroReflect++;
        uroB.uroReflectCount = (uroB.uroReflectCount || 0) + 1;
        if (uroB.uroReflectCount >= 2){ /* 每反弹两次技能：朝敌方方向位移到地图边缘、路径碎裂 15 点 */
          uroB.uroReflectCount = 0;
          uroB.uroDashPending = (uroB.uroDashPending || 0) + 1;
        }
        sfx("skyNet");
        addParticles(uroB.x, uroB.y, 26, "#7dd3fc", 260, 0.5, 4.5);
        addParticles(uroB.x, uroB.y, 14, "#f9a8d4", 190, 0.45, 4);
        if (!S.headless) S.waves.push({ x:uroB.x, y:uroB.y, r:uroB.r, maxR:uroB.r + 58,
          life:0.38, maxLife:0.38, color:"#7dd3fc" });
        maybeCopySkill(uroB, "skyNet");
        if (p.castBonus == null) p.castBonus = sourceBonus(p.source); /* 锁定原技能伤害倍率 */
        p.owner = uroB.side; p.source = uroB; p.hitIds = {}; p.hitTimes = {}; p.buildingHitIds = {};
        p.aimTarget = null; /* 反弹后改追原发射方本体，不再追发射时瞄的召唤物 */
        if (p.kind === "blood"){ p.bloodHits = 0; p.bloodLatchUid = 0; } /* 反弹的穿血原样重新计两次命中 */
        /* 乌鹭所有伤害 +1 后，反弹回去的技能按原伤害结算（不再减 1） */
        p.copied = false; p.reflected = true; p.uroBent = false;
        p.life = Math.max(p.life, 1.4);
        pFoe = targetOfSide(origSide, p.x, p.y) || firstMainOfSide(origSide);
        var rspd = Math.hypot(p.vx, p.vy) || 420;
        var rang = Math.atan2(pFoe.y - uroB.y, pFoe.x - uroB.x);
        p.vx = Math.cos(rang) * rspd; p.vy = Math.sin(rang) * rspd;
        p.x = clamp(uroB.x + Math.cos(rang)*(uroB.r + p.r + 12), p.r, ARENA - p.r);
        p.y = clamp(uroB.y + Math.sin(rang)*(uroB.r + p.r + 12), p.r, ARENA - p.r);
      } else if (approaching && udist < 160){
        /* 旧版轻微排斥：只把飞行道具推偏，不再减速；
           领域不是飞行道具，不受排斥也不能反弹 */
        var repFall = 1 - udist/160 + 0.2;
        var repPush = 700 * repFall * dt;
        p.vx += (p.x - pFoe.x)/udist * repPush;
        p.vy += (p.y - pFoe.y)/udist * repPush;
        if (!p.uroBent){
          p.uroBent = true;
          S.stats.uroDeflect++;
          addParticles(p.x, p.y, 10, "#7dd3fc", 160, 0.35, 3.5);
        }
        if (!S.headless && rng() < 0.35)
          S.particles.push({ x:p.x + rand(-8,8), y:p.y + rand(-8,8),
            vx:(p.x - pFoe.x)/udist * 90, vy:(p.y - pFoe.y)/udist * 90,
            life:0.32, maxLife:0.32, color:"#7dd3fc", size:rand(2,3.4) });
      }
    }
    if (p.tenSpaceUlt && pFoe.alive && !p.hitIds[pFoe.uid]){
      /* 空间斩必中：索敌追踪敌方本体，不能空、闪不掉（命中结算 unblockable，屏障/格挡也挡不掉） */
      var scCurA = Math.atan2(p.vy, p.vx);
      var scWantA = Math.atan2(pFoe.y - p.y, pFoe.x - p.x);
      var scDA = scWantA - scCurA;
      while (scDA > Math.PI) scDA -= Math.PI*2;
      while (scDA < -Math.PI) scDA += Math.PI*2;
      var scTurn = clamp(scDA, -5*dt, 5*dt);
      var scSpd = Math.hypot(p.vx, p.vy) || 900;
      p.vx = Math.cos(scCurA + scTurn) * scSpd;
      p.vy = Math.sin(scCurA + scTurn) * scSpd;
    }
    if ((p.kind === "murasaki" || p.kind === "vortexShot" || p.kind === "aka" || p.kind === "sword" || p.kind === "hairMissile" || p.kind === "kenjakuCurse" || p.kind === "kenjakuVortex" || p.kind === "thorn" || p.kind === "fish" || p.kind === "iceCone") && pFoe.alive &&
        !(p.akaBounce && S.time < (p.akaEscapeUntil || 0))){ /* 万金属线笔直射出、不索敌转向；羂索漩涡飞出后照常追踪转向，750 是羂索攻击范围的释放判定、不是漩涡索敌距离；弹射赫防卡死脱困后 0.35 秒不索敌，保持脱困方向（见 05b akaBounceAntiStuck） */
      var curA = Math.atan2(p.vy, p.vx);
      /* 发射时按目标选择瞄了召唤物的追踪弹道（aimTarget）继续追那个召唤物，
         召唤物倒下后回到追本体；没带 aimTarget 的照常追本体 */
      var seekTarget = (p.aimTarget && p.aimTarget.alive && p.aimTarget.side !== p.owner)
        ? p.aimTarget : pFoe;
      /* 死灭回游羂索小咒灵绕墙追踪：被楼挡住时先转向绕楼角，不直穿建筑 */
      var seekPt = p.wallSeek ? kenjakuSeekPoint(p, seekTarget) : seekTarget;
      var wantA = Math.atan2(seekPt.y - p.y, seekPt.x - p.x);
      var dA = wantA - curA;
      while (dA > Math.PI) dA -= Math.PI*2;
      while (dA < -Math.PI) dA += Math.PI*2;
      var turnRate2 = p.kind === "iceCone" ? 3.4 : (p.kind === "vortexShot" ? 0.55 : (p.kind === "aka" ? 1.15 : (p.kind === "hairMissile" ? 2.3 : (p.kind === "kenjakuCurse" ? (p.domainBoost ? 6.5 : (p.wallSeek ? (seekPt === seekTarget ? 7 : 3.4) : 1.7)) : (p.kind === "thorn" ? 1.1 : (p.kind === "fish" ? 0.55 : (p.kind === "kenjakuVortex" ? 0.8 : (p.kind === "sword" ? 0.7 : 0.85)))))))); /* 绕墙咒灵：绕楼角时转向 3.4，绕过楼、直达无遮挡后转向 7 锁敌追打，避免高速绕圈打不中 */
      if (p.bossFast) turnRate2 *= 2; /* 羂索 Boss 咒灵/漩涡速度翻倍：转向率同步翻倍，转弯半径不变 */
      var turnA = clamp(dA, -turnRate2*dt, turnRate2*dt);
      var pSpd = Math.hypot(p.vx, p.vy);
      p.vx = Math.cos(curA + turnA) * pSpd;
      p.vy = Math.sin(curA + turnA) * pSpd;
      addParticles(p.x, p.y, 2, p.kind === "iceCone" ? "#bae6fd" : (p.kind === "aka" ? "#f87171" : (p.kind === "hairMissile" ? "#38bdf8" : (p.kind === "kenjakuCurse" || p.kind === "kenjakuVortex" ? "#7c3aed" : (p.kind === "thorn" ? "#a3e635" : (p.kind === "fish" ? "#38bdf8" : (p.kind === "sword" ? "#e2e8f0" : "#c084fc")))))), 40, 0.45, 5);
      if (p.kind === "murasaki"){
        p.trailT = (p.trailT || 0) + dt;
        if (p.trailT >= 0.016){
          p.trailT = 0;
          if (p.shinjuku || p.muraLightning){
            /* 茈紫色闪电拖尾（普通五条与新宿五条一样）：多股电弧向后窜动 + 大量紫色火花 */
            addParticles(p.x, p.y, p.huge ? 10 : 7, "#a855f7", 110, 0.65, 7);
            addParticles(p.x, p.y, p.huge ? 6 : 4, "#e9d5ff", 70, 0.55, 5);
            addParticles(p.x, p.y, p.huge ? 5 : 3, "#7c3aed", 150, 0.5, 5.5);
            if (!S.headless){
              var mSpd = Math.hypot(p.vx, p.vy) || 1;
              var mBx = -p.vx / mSpd, mBy = -p.vy / mSpd; /* 拖尾方向：与飞行相反 */
              var mPx = -mBy, mPy = mBx; /* 垂直方向 */
              var boltN = p.huge ? 5 : 4;
              for (var mbi=0; mbi<boltN; mbi++){
                var mOff = rand(-p.r*0.85, p.r*0.85);
                var mLen = rand(p.huge ? 110 : 75, p.huge ? 195 : 140);
                var mJit = rand(-26, 26);
                S.bolts.push({
                  x1: p.x + mPx*mOff, y1: p.y + mPy*mOff,
                  x2: p.x + mBx*mLen + mPx*(mOff + mJit),
                  y2: p.y + mBy*mLen + mPy*(mOff + mJit),
                  t: rand(0.2, 0.34), maxT: 0.34,
                  color: mbi % 3 === 0 ? "#e9d5ff" : (mbi % 3 === 1 ? "#a855f7" : "#7c3aed"),
                  width: rand(2.4, p.huge ? 5 : 4.2), glow: "#a855f7" });
              }
            }
          } else {
            /* 复制茈紫色粒子拖尾：螺旋散逸 + 亮芯火花 */
            addParticles(p.x, p.y, 5, "#a855f7", 85, 0.6, 6.5);
            addParticles(p.x, p.y, 3, "#e9d5ff", 55, 0.5, 4.5);
            addParticles(p.x, p.y, 2, "#7c3aed", 120, 0.45, 5);
          }
        }
      }
    }
    if (p.kind === "yorozuLine") addParticles(p.x, p.y, 1, rng() < 0.5 ? "#e5e7eb" : "#17171c", 24, 0.3, 2.6); /* 笔直细线拖尾 */
    if (p.kind === "arrow") addParticles(p.x, p.y, p.trueArrow ? 4 : (p.bigArrow ? 3 : 1),
      p.trueArrow && rng() < 0.5 ? "#f97316" : "#fb923c", p.trueArrow ? 70 : (p.bigArrow ? 55 : 30), 0.42, p.trueArrow ? 6 : (p.bigArrow ? 6 : 3.5));
    if (p.kind === "aka") addParticles(p.x, p.y, p.shinjuku ? 4 : 1,
      p.shinjuku && rng() < 0.5 ? "#ef4444" : "#f87171", p.shinjuku ? 70 : 30, 0.42, p.shinjuku ? 6 : 4);
    if (p.kind === "spit") addParticles(p.x, p.y, 1, "#a78bfa", 30, 0.3, 3);
    if (p.kind === "blood") addParticles(p.x, p.y, 2, "#dc2626", 36, 0.34, 3.6);
    if (p.kind === "hair") addParticles(p.x, p.y, 2, "#e5e7eb", 40, 0.34, 4);
    if (p.kind === "nail") addParticles(p.x, p.y, 1, "#d6a94f", 26, 0.26, 2.6);
    if (p.kind === "gridSlash"){
      addParticles(p.x, p.y, p.tenSpaceUlt ? 12 : 2, p.tenSpaceUlt ? "#ffffff" : (rng() < 0.5 ? "#ffffff" : "#a78bfa"), p.tenSpaceUlt ? 150 : 36, 0.5, p.tenSpaceUlt ? 7 : 3.8); /* 网格斩飞行拖尾白/紫同十字斩面；空间斩拖尾纯白色、铺满全屏更盛 */
      if (p.tenSpaceUlt && !S.headless){
        /* 空间斩碎片沿斩带两端飞散，整个屏幕都能看到斩击划过 */
        var spA = Math.atan2(p.vy, p.vx), spPx = -Math.sin(spA), spPy = Math.cos(spA);
        for (var spi=0; spi<5; spi++){
          var spOff = rand(-ARENA*1.15, ARENA*1.15);
          S.particles.push({ x:p.x + spPx*spOff, y:p.y + spPy*spOff,
            vx:rand(-70,70), vy:rand(-70,70), life:0.45, maxLife:0.45,
            color:rng() < 0.7 ? "#ffffff" : "#e9d5ff", size:rand(3,6.5) });
        }
      }
    }
    if (p.kind === "slashWave") addParticles(p.x, p.y, 2, rng() < 0.5 ? "#ffffff" : "#cbd5e1", 34, 0.36, 3.6); /* 普通宿球三道高速斩击亮白色剑气拖尾 */
    /* 极之番·漩涡拖尾：记录飞行轨迹供渲染螺旋光带（纯特效，不影响判定） */
    if (p.kind === "kenjakuVortex" && !S.headless){
      if (!p.trail) p.trail = [];
      p.trail.push({ x:p.x, y:p.y });
      if (p.trail.length > 26) p.trail.shift();
    }
    var pPrevX = p.x, pPrevY = p.y;
    p.x += p.vx*dt; p.y += p.vy*dt; p.life -= dt;
    var dead = p.life <= 0;
    if (p.akaBounce){
      /* 死灭回游/新宿普通五条赫撞墙反弹：每帧至多算一次弹射，速度 +20%（封顶，见 05b）。
         位置按越界量镜像反射回场内（不只夹到边界线上）；反弹后保证沿墙法向的向内
         分量至少 18% 速度，防贴墙滑行/墙角两分量来回翻转原地抖动卡死。 */
      var akaWall = false, akaInX = 0, akaInY = 0;
      if (p.x < p.r){ p.x = 2 * p.r - p.x; p.vx = Math.abs(p.vx); akaWall = true; akaInX = 1; }
      else if (p.x > ARENA - p.r){ p.x = 2 * (ARENA - p.r) - p.x; p.vx = -Math.abs(p.vx); akaWall = true; akaInX = -1; }
      if (p.y < p.r){ p.y = 2 * p.r - p.y; p.vy = Math.abs(p.vy); akaWall = true; akaInY = 1; }
      else if (p.y > ARENA - p.r){ p.y = 2 * (ARENA - p.r) - p.y; p.vy = -Math.abs(p.vy); akaWall = true; akaInY = -1; }
      if (akaWall){
        p.x = clamp(p.x, p.r, ARENA - p.r); /* 越界太深（异常落点）镜像后仍在外时夹回场内 */
        p.y = clamp(p.y, p.r, ARENA - p.r);
        var akaSpd = Math.hypot(p.vx, p.vy);
        if (akaSpd < 1){
          var akaCx = ARENA / 2 - p.x, akaCy = ARENA / 2 - p.y;
          var akaCd = Math.hypot(akaCx, akaCy) || 1;
          p.vx = akaCx / akaCd * 598; p.vy = akaCy / akaCd * 598;
        } else {
          if (akaInX && Math.abs(p.vx) < akaSpd * 0.18) p.vx = akaInX * akaSpd * 0.18;
          if (akaInY && Math.abs(p.vy) < akaSpd * 0.18) p.vy = akaInY * akaSpd * 0.18;
          var akaSpd2 = Math.hypot(p.vx, p.vy) || 1;
          p.vx *= akaSpd / akaSpd2; p.vy *= akaSpd / akaSpd2; /* 微调方向不改速度大小 */
        }
        akaBounceSpeedUp(p);
        p.bounces = (p.bounces || 0) + 1;
        S.stats.akaBounces++;
        sfx("akaHit", 0.55);
        addParticles(p.x, p.y, 12, "#f87171", 190, 0.35, 4);
        addText(p.x, p.y - 22, "赫弹射·加速", "#fca5a5", 14);
      }
    } else if (p.kind === "blood"){
      /* 穿血血线：墙壁反弹弹射无上限 */
      var bounced = false;
      if (p.x < p.r){ p.x = p.r; p.vx = Math.abs(p.vx); bounced = true; }
      if (p.x > ARENA - p.r){ p.x = ARENA - p.r; p.vx = -Math.abs(p.vx); bounced = true; }
      if (p.y < p.r){ p.y = p.r; p.vy = Math.abs(p.vy); bounced = true; }
      if (p.y > ARENA - p.r){ p.y = ARENA - p.r; p.vy = -Math.abs(p.vy); bounced = true; }
      if (bounced){
        p.bounces++;
        S.stats.bloodBounces++;
        sfx("bloodBounce", 0.65);
        addParticles(p.x, p.y, 7, "#dc2626", 150, 0.32, 3.5);
      }
    } else if (p.kind === "hair" && p.bounce){
      /* 过载后头发炮可命中墙体反弹 */
      var hBounced = false;
      if (p.x < p.r){ p.x = p.r; p.vx = Math.abs(p.vx); hBounced = true; }
      if (p.x > ARENA - p.r){ p.x = ARENA - p.r; p.vx = -Math.abs(p.vx); hBounced = true; }
      if (p.y < p.r){ p.y = p.r; p.vy = Math.abs(p.vy); hBounced = true; }
      if (p.y > ARENA - p.r){ p.y = ARENA - p.r; p.vy = -Math.abs(p.vy); hBounced = true; }
      if (hBounced){
        sfx("hairCannon", 0.55);
        addParticles(p.x, p.y, 9, "#e5e7eb", 170, 0.35, 4);
      }
    } else if (p.kind === "murasaki" && p.huge){
      /* 领域后强化茈（巨大）：可以穿透敌方，路径上敌人每人只结算一次（hitIds 不重置）；
         但是命中墙壁就消失，不弹墙、不再次命中 */
      if (p.x < p.r || p.x > ARENA - p.r || p.y < p.r || p.y > ARENA - p.r){
        dead = true;
        sfx("murasakiHit", 0.55);
        S.shake = Math.max(S.shake, 6);
        addParticles(p.x, p.y, 30, "#c084fc", 300, 0.55, 5.5);
        addParticles(p.x, p.y, 16, "#e9d5ff", 220, 0.45, 4.5);
        if (!S.headless) S.waves.push({ x:p.x, y:p.y, r:14, maxR:132,
          life:0.45, maxLife:0.45, color:"#a855f7" });
      }
    } else if (p.kind === "nail" && (p.x < 6 || p.x > ARENA-6 || p.y < 6 || p.y > ARENA-6)){
      /* 钉子钉在墙上，永不消失 */
      p.stuck = true;
      S.nails.push({ state:"wall", owner:p.owner, ownerUid:p.source ? p.source.uid : null,
        x:clamp(p.x, 7, ARENA-7), y:clamp(p.y, 7, ARENA-7),
        ang:Math.atan2(p.vy, p.vx), until:S.time + 99999 });
      sfx("nailStick", 0.65);
      addParticles(p.x, p.y, 7, "#d6a94f", 140, 0.32, 3.2);
      dead = true;
      registerNailLayout(p.owner, p.source);
    } else if (p.wallSeek){
      /* 死灭回游羂索小咒灵绕墙追踪：撞场边墙反弹不消失，继续追打敌人 */
      if (p.x < p.r){ p.x = p.r; p.vx = Math.abs(p.vx); }
      if (p.x > ARENA - p.r){ p.x = ARENA - p.r; p.vx = -Math.abs(p.vx); }
      if (p.y < p.r){ p.y = p.r; p.vy = Math.abs(p.vy); }
      if (p.y > ARENA - p.r){ p.y = ARENA - p.r; p.vy = -Math.abs(p.vy); }
    } else if (p.pierceWall){
      /* 十影空间斩（最终终结技）：突破墙壁，贯穿整个地图飞行不被墙壁挡住；
         飞出场地一大截（斩面完全离开地图）才消失 */
      if (p.x < -ARENA*0.7 || p.x > ARENA*1.7 || p.y < -ARENA*0.7 || p.y > ARENA*1.7) dead = true;
    } else if (p.x < 2 || p.x > ARENA-2 || p.y < 2 || p.y > ARENA-2){
      dead = true;
    }
    if (p.kind === "nail" && dead && p.life <= 0 && !p.stuck){
      /* 没打中任何东西的钉子落在地面上，永不消失 */
      S.nails.push({ state:"ground", owner:p.owner, ownerUid:p.source ? p.source.uid : null,
        x:clamp(p.x, 9, ARENA-9), y:clamp(p.y, 9, ARENA-9),
        ang:Math.atan2(p.vy, p.vx), until:S.time + 99999 });
      sfx("nailStick", 0.5);
      registerNailLayout(p.owner, p.source);
    }
    var pBonus = (p.reflected || p.copied || p.lockBonus) ? (p.castBonus != null ? p.castBonus : 1) : null;
    if (!dead && projectileBuildingStep(p, pBonus)) dead = true; /* 死灭回游：弹道打到楼就停（弹射赫撞楼反弹加速） */
    if (!dead && p.akaBounce) akaBounceAntiStuck(p, pFoe); /* 弹射赫防卡墙角兜底 + 速度上限恒成立（见 05b） */
    if (!dead && p.akaBounce && pFoe.alive && !p.hitIds[pFoe.uid]){
      /* 弹射加速后防高速穿身：本帧线段扫过敌方也算命中，落点夹到线段最近点 */
      var segDx = p.x - pPrevX, segDy = p.y - pPrevY;
      var segLen2 = segDx*segDx + segDy*segDy;
      var segT = segLen2 > 0 ? clamp(((pFoe.x - pPrevX)*segDx + (pFoe.y - pPrevY)*segDy) / segLen2, 0, 1) : 0;
      var segX = pPrevX + segDx*segT, segY = pPrevY + segDy*segT;
      if (Math.hypot(pFoe.x - segX, pFoe.y - segY) < pFoe.r + p.r){ p.x = segX; p.y = segY; }
    }
    /* 穿血穿身闩锁：同一次穿过敌方只算一次命中；完全离开敌方（或目标更换）后，
       弹墙回来或再次穿过时才计第二次命中。 */
    if (p.kind === "blood" && p.bloodLatchUid &&
        (p.bloodLatchUid !== pFoe.uid ||
         Math.hypot(p.x-pFoe.x, p.y-pFoe.y) >= pFoe.r + p.r + 4))
      p.bloodLatchUid = 0;
    /* 多人：弹道实际压到的敌方主球优先结算（压到多个取最近的；网格斩斩面扫到的都算压到，
       逐帧逐个结算，hitIds 防重复）；没压到时 pFoe 是最近的敌方主球，照常判空 */
    if (!dead){
      var overlapped = null, overlappedD = Infinity;
      enemyMains(p.owner).forEach(function(em){
        if (!em.alive || (p.hitIds[em.uid] && p.kind !== "blood")) return;
        var hitEm = p.kind === "gridSlash" ? gridSlashHits(p, em)
                                           : Math.hypot(p.x-em.x, p.y-em.y) < em.r + p.r;
        if (hitEm){
          var emD = Math.hypot(p.x-em.x, p.y-em.y);
          if (emD < overlappedD){ overlappedD = emD; overlapped = em; }
        }
      });
      if (overlapped) pFoe = overlapped;
    }
    if (!dead && pFoe.alive && (!p.hitIds[pFoe.uid] || p.kind === "blood") &&
        !(p.kind === "blood" && p.bloodLatchUid === pFoe.uid) &&
        !(p.huge && p.hitTimes && S.time - (p.hitTimes[pFoe.uid] || -9) < 0.4) &&
        (p.kind === "gridSlash" ? gridSlashHits(p, pFoe)   /* 平行四边形斩面判定，不是圆形半径 */
                                : Math.hypot(p.x-pFoe.x, p.y-pFoe.y) < pFoe.r + p.r)){
      p.hitIds[pFoe.uid] = true;
      if (p.huge){ if (!p.hitTimes) p.hitTimes = {}; p.hitTimes[pFoe.uid] = S.time; }
      var kd3 = Math.hypot(pFoe.x-p.x, pFoe.y-p.y) || 1;
      if (p.kind === "blood"){
        sfx("bloodHit");
        S.stats.pierceHit++;
        p.bloodHits = (p.bloodHits || 0) + 1;
        p.bloodLatchUid = pFoe.uid;
        S.shake = Math.max(S.shake, 6);
        addParticles(pFoe.x, pFoe.y, 26, "#dc2626", 280, 0.55, 5);
        addParticles(pFoe.x, pFoe.y, 12, "#fca5a5", 190, 0.45, 4);
        var bloodDealt = dealDamage(pFoe, p.dmg, p.source,
          { skill:true, bleed:1, noCount:!!p.copied, bonus:pBonus, color:"#ef4444", big:true });
        /* 穿血每次命中 8 点叠 1 层流血；第一次命中穿过敌方继续弹射，
           第二次命中后消失。被格挡/屏障/人偶完整挡下时整发穿血消失。 */
        dead = bloodDealt <= 0 || p.bloodHits >= 2;
        if (!dead) addText(pFoe.x, pFoe.y - pFoe.r - 18, "穿血 1/2", "#f87171", 15);
      } else if (p.kind === "aka"){
        sfx("akaHit");
        var akaBlastImmune = naoyaImmune(pFoe); /* 命中前判定：技能命中会让直哉掉 1 层，命中后判定会漏掉 15 层免疫 */
        var dAka = dealDamage(pFoe, p.dmg, p.source, { skill:true, noCount:!!p.copied, bonus:pBonus, color:"#f87171",
          kx:(pFoe.x-p.x)/kd3, ky:(pFoe.y-p.y)/kd3, kpow:p.shinjuku ? 800 : 598 });
        /* 赫击退：新宿版命中直接把敌人弹开到地图另一侧，撞墙追加 6 点 */
        if (dAka > 0){
          if (pFoe.maxAoVortex && pFoe.maxAoVortex.captured === pFoe && pFoe.maxAoVortex.source === p.source)
            releaseMaxAoCapture(pFoe.maxAoVortex, true); /* 发射赫命中被最大苍吸住的敌人：先脱离吸附再弹飞，同一发最大苍不再吸回 */
          if (p.reverseAka && p.source.alive && S.phase === "fight"){
            /* 反转术式·赫：造成伤害并给自身回 10 点血量 */
            S.stats.akaReverseHeal += Math.min(10 * cullingHealMul(), Math.max(0, p.source.maxHp - p.source.hp));
            addText(p.source.x, p.source.y - p.source.r - 18, "反转回血", "#4ade80", 16);
            heal(p.source, 10);
          }
          pFoe.wallBonusUntil = S.time + 1.3;
          pFoe.wallBonusDmg = p.shinjuku ? 6 : 4.5;
          pFoe.wallBonusSource = p.source;
          if (p.shinjuku && pFoe.alive && pFoe.hp > 0 && !akaBlastImmune){
            /* 强击退弹飞：沿远离释放者的方向恒速飞到对侧墙边（15 层直哉免疫位移；
               强化花御位移照常、只不吃打断）。持续时间按到墙距离算，撞墙由 moveEntity 结束弹飞，
               撞墙追加 6 血照常结算。复制/反弹的新宿赫同样弹飞。 */
            var blastDx = pFoe.x - p.source.x, blastDy = pFoe.y - p.source.y;
            var blastDist = Math.hypot(blastDx, blastDy);
            if (blastDist < 1){ blastDx = p.vx; blastDy = p.vy; blastDist = Math.hypot(blastDx, blastDy) || 1; }
            var blastSpd = tuneOf(p.source.def, "akaBlastSpeed", 1050);
            pFoe.akaBlastVx = blastDx / blastDist * blastSpd;
            pFoe.akaBlastVy = blastDy / blastDist * blastSpd;
            var blastTx = pFoe.akaBlastVx > 0 ? (ARENA - pFoe.r - pFoe.x) / pFoe.akaBlastVx
                        : (pFoe.akaBlastVx < 0 ? (pFoe.r - pFoe.x) / pFoe.akaBlastVx : 9);
            var blastTy = pFoe.akaBlastVy > 0 ? (ARENA - pFoe.r - pFoe.y) / pFoe.akaBlastVy
                        : (pFoe.akaBlastVy < 0 ? (pFoe.r - pFoe.y) / pFoe.akaBlastVy : 9);
            var blastDur = clamp(Math.min(blastTx, blastTy) + 0.08, 0.12, 0.95);
            pFoe.akaBlastUntil = S.time + blastDur;
            pFoe.vx = pFoe.akaBlastVx; pFoe.vy = pFoe.akaBlastVy;
            applyKnock(pFoe, blastDur); /* 弹飞期间无法释放技能/主动移动（免疫控制者不吃打断） */
            S.stats.shinjukuAkaBlast++;
            S.shake = Math.max(S.shake, 9);
            addText(pFoe.x, pFoe.y - pFoe.r - 20, "赫·弹飞", "#f87171", 18);
            addParticles(pFoe.x, pFoe.y, 26, "#ef4444", 340, 0.5, 5.5);
          }
          if (p.source.alive && p.source.type === "gojo") gojoGainEnergy(p.source);
          if (p.source.alive && p.source.type === "gojoShinjuku" && !p.copied && !p.reflected){
            shinjukuGainLayer(p.source); /* 赫命中攒 1 层茈 */
            shinjukuSkillHeal(p.source, 3); /* 反转术式回 3 血 */
            registerShinjukuAoAkaHit(p.source, "aka"); /* 发射赫命中计入无限制茈并存入配对叠层 */
          }
          if (!p.copied && !p.reflected && S.phase === "fight")
            registerAoAkaHit(p.source, pFoe, "aka", p.x, p.y); /* 普通五条赫命中存入配对叠层，苍赫先后命中触发小型茈（新宿已删除小型茈、走上方配对登记） */
        }
        addParticles(p.x, p.y, p.shinjuku ? 42 : 20, "#f87171", 300, 0.55, 5);
        if (p.shinjuku){
          addParticles(p.x, p.y, 22, "#ef4444", 360, 0.5, 5.5);
          S.shake = Math.max(S.shake, 7);
          if (!S.headless) S.waves.push({ x:p.x, y:p.y, r:12, maxR:112,
            life:0.42, maxLife:0.42, color:"#ef4444" });
        }
        dead = true;
      } else if (p.kind === "arrow"){
        sfx("arrowHit");
        var dArr = dealDamage(pFoe, p.dmg, p.source, { skill:true, noCount:!!p.copied, bonus:pBonus, color:"#fb923c" });
        if (dArr > 0){
          applyArrowBurn(pFoe, p); /* 灼烧 8 秒、每秒 1 点；只有普通宿球本人火焰箭带一次联动触发（三道高速斩击），原身/十影只灼烧 */
          if (p.source.alive && p.source.type === "sukuna") sukunaGainEnergy(p.source);
        }
        addParticles(p.x, p.y, p.trueArrow ? 52 : 18, "#fb923c", p.trueArrow ? 340 : 210, 0.65, 5.5);
        if (p.trueArrow){ /* 开：大火球爆炸火光 */
          addParticles(p.x, p.y, 30, "#f97316", 390, 0.6, 6);
          addParticles(p.x, p.y, 18, "#fbbf24", 280, 0.55, 5);
          S.shake = Math.max(S.shake, 9);
          if (!S.headless){
            S.waves.push({ x:p.x, y:p.y, r:14, maxR:150, life:0.5, maxLife:0.5, color:"#f97316" });
            S.waves.push({ x:p.x, y:p.y, r:10, maxR:96, life:0.42, maxLife:0.42, color:"#fbbf24" });
          }
        }
        dead = true;
      } else if (p.kind === "murasaki"){
        sfx("murasakiHit");
        var dMura = dealDamage(pFoe, p.dmg, p.source, { skill:true, noCount:!!p.copied, bonus:pBonus, color:"#c084fc", big:true,
          pctDmgAll:p.gojoMuraPct || 0, /* 两版五条茈附加苍/赫配对叠层×1%敌方最大生命，所有地图（打出时快照在 p.gojoMuraPct） */
          kx:(pFoe.x-p.x)/kd3, ky:(pFoe.y-p.y)/kd3, kpow:380 });
        S.shake = Math.max(S.shake, p.shinjuku ? 13 : 10);
        addParticles(pFoe.x, pFoe.y, p.shinjuku ? 96 : 62, "#c084fc", 390, 0.85, 6);
        addParticles(pFoe.x, pFoe.y, p.shinjuku ? 52 : 34, "#e9d5ff", 290, 0.65, 5);
        addParticles(pFoe.x, pFoe.y, p.shinjuku ? 38 : 22, "#7c3aed", 470, 0.6, 5.5);
        if (!S.headless){
          S.waves.push({ x:pFoe.x, y:pFoe.y, r:14, maxR:p.shinjuku ? 205 : 132,
            life:0.55, maxLife:0.55, color:"#a855f7" });
          if (p.shinjuku) S.waves.push({ x:pFoe.x, y:pFoe.y, r:10, maxR:140,
            life:0.48, maxLife:0.48, color:"#e9d5ff" });
        }
        if (dMura > 0 && p.source.alive && p.source.type === "gojoShinjuku" && !p.copied && !p.reflected)
          shinjukuSkillHeal(p.source, 5); /* 反转术式：茈命中回 5 血 */
        if (dMura > 0 && S.phase === "fight" && pFoe.alive && p.source.alive &&
            (p.source.type === "gojo" || p.source.type === "gojoShinjuku") &&
            !(p.source.type === "gojoShinjuku" &&
              (p.source.shinjukuDomainActive || S.time < (p.source.shinjukuDomainCdUntil || 0)))){ /* 被无下限挡下不计茈命中；新宿领域内置 1.5 秒 CD 内不叠领域层数 */
          p.source.muraHits++;
          if (p.source.muraHits >= (p.source.type === "gojoShinjuku" ? 3 : 2)){ /* 无量空处：新宿五条茈命中 3 次触发，普通五条仍为 2 次 */
            p.source.muraHits = 0;
            S.stats.gojoDomain++;
            if (p.source.type === "gojoShinjuku"){
              S.stats.shinjukuDomain++;
              p.source.shinjukuDomainUsed = true; /* 之后强化茈只需 2 层、范围巨大，可以穿透敌方、路径上敌人每人只结算一次，命中墙壁就消失、不弹墙 */
              p.source.muraNeed = 2;
              addText(p.source.x, p.source.y - p.source.r - 34, "无量空处", "#d8b4fe", 20);
            }
            maybeCopySkill(p.source, "domainGojo");
            /* 领域触发时，苍、赫与近战赫的 CD 立刻刷新（下一帧即可再次释放/判定，近战赫仍只认普通苍吸附） */
            p.source.aoT = 0; p.source.akaT = 0; p.source.shinjukuMeleeAkaT = 0;
            S.stats.gojoCdRefresh++;
            addText(p.source.x, p.source.y - p.source.r - 18, "苍·赫刷新", "#7dd3fc", 16);
            addParticles(p.source.x, p.source.y, 24, "#67e8f9", 220, 0.5, 4);
            addParticles(p.source.x, p.source.y, 16, "#f87171", 200, 0.5, 4);
            var domainDur = 2; /* 无量空处持续 2 秒（新宿五条由 3 秒改 2 秒，普通五条同为 2 秒） */
            S.gojoDomain = { owner:p.source.side, until:S.time + domainDur, shinjuku:p.source.type === "gojoShinjuku" };
            if (p.source.type === "gojoShinjuku"){
              /* 领域期间受伤减半；领域内伤害累计，结束后按 50% 回血。
                 领域未结束又再次展开则延长并继续累计，结束时一并结算 */
              if (!p.source.shinjukuDomainActive) p.source.shinjukuDomainDmg = 0;
              p.source.shinjukuDomainActive = true;
              p.source.shinjukuDomainUntil = S.time + domainDur;
            }
            /* 领域减速+禁用技能作用于全部敌方主球（1v1 只有一个，行为不变） */
            enemyMains(p.owner).forEach(function(em){
              if (!em.alive) return;
              if (controlImmune(em)) showImmune(em); /* 15 层直哉/强化花御只免疫领域减速 */
              else {
                em.domainSlowUntil = S.time + domainDur;
                em.domainSlowFactor = p.source.type === "gojoShinjuku" ? 0.2 : 0.5; /* 新宿领域减速 80% */
              }
              applySilence(em, domainDur); /* 领域禁用技能最高级：免疫控制无法抵挡（可以移动） */
            });
            sfx("gojoDomain");
            S.shake = Math.max(S.shake, 8);
            addParticles(pFoe.x, pFoe.y, 40, "#c084fc", 300, 0.7, 5);
            if (!S.headless) S.waves.push({ x:pFoe.x, y:pFoe.y, r:14, maxR:170,
              life:0.55, maxLife:0.55, color:"#a855f7" });
          }
        }
        if (p.huge){
          /* 强化茈可以穿透敌方本体继续飞行：路径上敌人每人只结算一次，命中墙壁才消失，不弹墙、不再次命中 */
          S.stats.shinjukuMuraHugeHit++;
          addParticles(pFoe.x, pFoe.y, 40, "#d8b4fe", 360, 0.65, 5.5);
          addParticles(pFoe.x, pFoe.y, 24, "#7c3aed", 460, 0.55, 5);
          if (!S.headless){
            for (var hbi=0; hbi<7; hbi++){
              var hba = hbi * Math.PI*2/7 + S.time*3;
              S.bolts.push({ x1:pFoe.x, y1:pFoe.y,
                x2:pFoe.x + Math.cos(hba)*rand(80, 150), y2:pFoe.y + Math.sin(hba)*rand(80, 150),
                t:0.3, maxT:0.3, color:hbi % 2 ? "#a855f7" : "#e9d5ff", width:3.6, glow:"#a855f7" });
            }
            S.waves.push({ x:pFoe.x, y:pFoe.y, r:16, maxR:230, life:0.55, maxLife:0.55, color:"#c084fc" });
          }
        } /* 茈贯穿：命中敌方后不消失（普通茈不变；强化茈穿透敌方、命中墙壁才消失） */
      } else if (p.kind === "gridSlash"){
        /* 网格斩飞行物：平行四边形斩面飞过去斩中本体，穿透继续飞
           （原身固有网格斩 10 点、十影网格斩 50 点；
           不消失，路径上召唤物在下方召唤物判定里各结算一次，撞墙才消失）；
           被格挡/屏障挡下本体这一份也不消失（十影空间斩必中，屏障/格挡挡不掉这一份）。命中回血每道只回一次。 */
        sfx("slash", 1.3);
        S.shake = Math.max(S.shake, 7);
        var gridDealt = p.dmg > 0 ? dealDamage(pFoe, p.dmg, p.source,
          { skill:true, noCount:true, gridSlash:true, unblockable:!!p.tenSpaceUlt, ignoreShield:!!p.tenSpaceUlt, bonus:pBonus, color:p.tenSpaceUlt ? "#ffffff" : "#f87171", big:true,
            capMaxHpFrac: p.capMaxHpFrac || 0 }) : 0; /* 空间斩必中：无下限屏障/万里锁等格挡挡不掉；0 层低血空间斩伤害为 0：只飞特效、不结算、不飘假数字；新宿空间斩单次对单个对手封顶 40% 最大生命 */
        if (gridDealt > 0){
          if (p.tenSpace){ if (!p.reflected) S.stats.tenSpaceHit++; }
          else { if (!p.reflected) S.stats.trueGridHit++; healGridSlashOnce(p); }
        }
        addParticles(pFoe.x, pFoe.y, 34, p.tenSpaceUlt ? "#ffffff" : "#ef4444", 300, 0.55, 5);
        addParticles(pFoe.x, pFoe.y, 18, p.tenSpaceUlt ? "#ffffff" : "#111827", 220, 0.5, 4.5);
        addParticles(pFoe.x, pFoe.y, 12, p.tenSpaceUlt ? "#ffffff" : "#f8fafc", 190, 0.45, 4);
      } else if (p.kind === "slashWave"){
        /* 普通宿球灼烧三道高速斩击：每道命中结算并消失，三道合计 8 点（可穿楼，见 05b）；
           不给捌/领域/空间层叠层，命中回血每道 1 点（反弹后不回）。 */
        sfx("slash", 1.15);
        var slashWaveDealt = dealDamage(pFoe, p.dmg, p.source,
          { skill:true, noCount:true, bonus:pBonus, color:"#f8fafc",
            kx:(pFoe.x-p.x)/kd3, ky:(pFoe.y-p.y)/kd3, kpow:120 });
        if (slashWaveDealt > 0){
          if (!p.reflected) S.stats.sukunaBurnTripleHit++;
          healBurnTripleSlash(p);
        }
        addParticles(pFoe.x, pFoe.y, 18, "#ffffff", 250, 0.45, 4.5);
        addParticles(pFoe.x, pFoe.y, 10, "#e2e8f0", 190, 0.4, 4);
        dead = true;
      } else if (p.kind === "maiBullet"){
        /* 真依构筑子弹：6 点（霰弹每发 3 点），命中攒霰弹并触发共鸣计数 */
        sfx("hit", 0.7);
        var maiDealt = dealDamage(pFoe, p.dmg, p.source,
          { skill:true, noCount:true, pctDmg:0.01, bonus:pBonus, color:"#86efac", /* 真依子弹每发咒术交流会额外敌方最大生命 1% */
            kx:(pFoe.x-p.x)/kd3, ky:(pFoe.y-p.y)/kd3, kpow:170 });
        addParticles(p.x, p.y, 14, "#86efac", 220, 0.4, 4);
        if (maiDealt > 0 && p.source.isTwin && S.phase === "fight"){
          S.stats.maiShotHit++;
          var maiSrc = p.source;
          if (!p.shotgun && maiSrc.alive){
            if (countHit(maiSrc, "maiHitCount", 3)){
              maiSrc.maiShotgunReady = true;
              addText(maiSrc.x, maiSrc.y - maiSrc.r - 18, "霰弹就绪", "#86efac", 15);
            }
          }
          if (pFoe.alive) registerTwinHit(twinMainOf(maiSrc), "mai");
        }
        dead = true;
      } else if (p.kind === "hairMissile"){
        sfx("hairMissile", 0.9); sfx("zap", 0.5);
        S.stats.hairMissileHit++;
        var hmDealt = dealDamage(pFoe, p.dmg, p.source,
          { skill:true, noCount:true, bonus:pBonus, color:"#38bdf8",
            kx:(pFoe.x-p.x)/kd3, ky:(pFoe.y-p.y)/kd3, kpow:200 });
        /* 导弹伤害也算进积累，满 10 点再发射导弹（被乌鹭反弹的导弹不给反弹者攒积累） */
        if (!p.reflected) addHairDmgAcc(p.source, hmDealt, p.copied ? pBonus : null, true);
        /* 每命中四发导弹延长当前激光 0.2 秒（四发才延一次） */
        if (hmDealt > 0 && !p.reflected && p.source.alive && S.phase === "fight"){
          p.source.hairMissileHitCount = (p.source.hairMissileHitCount || 0) + 1;
          S.stats.hairMissileHitCount++;
          if (p.source.hairMissileHitCount >= 4){
            p.source.hairMissileHitCount = 0;
            if (extendHairLaser(p.source))
              addText(p.source.x, p.source.y - p.source.r - 18, "激光 +0.2秒", "#38bdf8", 16);
          }
        }
        addParticles(p.x, p.y, 20, "#38bdf8", 240, 0.45, 4.5);
        addParticles(p.x, p.y, 10, "#bae6fd", 170, 0.4, 3.5);
        dead = true;
      } else if (p.kind === "hair"){
        sfx("hairCannon", 0.85);
        S.stats.hairHit++;
        dealDamage(pFoe, p.dmg, p.source,
          { skill:true, noCount:true, bonus:pBonus, color:"#e5e7eb", big:true,
            kx:(pFoe.x-p.x)/kd3, ky:(pFoe.y-p.y)/kd3, kpow:420 });
        addParticles(p.x, p.y, 24, "#e5e7eb", 260, 0.5, 4.5);
        addParticles(p.x, p.y, 12, "#6b7280", 190, 0.45, 4);
        dead = true;
      } else if (p.kind === "nail"){
        sfx("nailStick");
        var nailDealt = dealDamage(pFoe, 1, p.source,
          { skill:true, nailStick:true, bonus:pBonus, color:"#d6a94f", textSize:15 });
        if (nailDealt > 0 && pFoe.alive){
          S.stats.nailStick++;
          S.nails.push({ state:"body", owner:p.owner, ownerUid:p.source ? p.source.uid : null, target:pFoe,
            dx:clamp(p.x - pFoe.x, -pFoe.r*0.7, pFoe.r*0.7),
            dy:clamp(p.y - pFoe.y, -pFoe.r*0.7, pFoe.r*0.7),
            x:p.x, y:p.y, ang:Math.atan2(p.vy, p.vx), until:S.time + 999 });
          addParticles(p.x, p.y, 10, "#d6a94f", 170, 0.38, 3.5);
        } else {
          S.nails.push({ state:"ground", owner:p.owner, ownerUid:p.source ? p.source.uid : null,
            x:clamp(p.x, 9, ARENA-9), y:clamp(p.y, 9, ARENA-9),
            ang:Math.atan2(p.vy, p.vx), until:S.time + 99999 });
        }
        dead = true;
      } else if (p.kind === "iceCone"){
        sfx("thinIce", 0.55);
        var iceDealt = dealDamage(pFoe, p.dmg, p.source,
          { skill:true, noCount:true, bonus:pBonus, color:"#bae6fd",
            kx:(pFoe.x-p.x)/kd3, ky:(pFoe.y-p.y)/kd3, kpow:120 });
        addParticles(p.x, p.y, 16, "#bae6fd", 230, 0.45, 4);
        addParticles(p.x, p.y, 8, "#f0f9ff", 160, 0.4, 3.2);
        /* 命中叠 1 层冰瀑（被格挡/屏障挡下不叠；被乌鹭反弹的冰锥不给里梅叠层） */
        if (iceDealt > 0 && !p.reflected && S.phase === "fight"){
          S.stats.uraumeConeHit++;
          registerIceMark(p.source, pFoe, 1, !!p.copied);
        }
        dead = true;
      } else if (p.kind === "yorozuLine"){
        /* 液态金属连线射穿对手：7 点，穿过敌方继续飞行（每人只结算一次）；
           射穿两次后剩下的小球飞向对手禁锢 2 秒、所有小球 CD -1 秒（被挡下不计数） */
        sfx("yorozuLine", 0.9);
        var lineDealt = dealDamage(pFoe, p.dmg, p.source,
          { skill:true, noCount:true, bonus:pBonus, color:"#f8fafc", big:true,
            kx:(pFoe.x-p.x)/kd3, ky:(pFoe.y-p.y)/kd3, kpow:160 });
        addParticles(pFoe.x, pFoe.y, 20, "#f8fafc", 260, 0.5, 4.5);
        addParticles(pFoe.x, pFoe.y, 14, "#17171c", 200, 0.45, 5);
        if (lineDealt > 0 && !p.copied && !p.reflected && S.phase === "fight"){
          S.stats.yorozuLineHit++;
          if (pFoe.alive) registerYorozuPierce(p.source, pFoe);
        }
        /* 穿透：不消失，继续射穿路径上的召唤物 */
      } else if (p.kind === "kenjakuCurse" || p.kind === "kenjakuVortex" || p.kind === "thorn" || p.kind === "fish"){
        var newColor = p.kind === "thorn" ? "#a3e635" : (p.kind === "fish" ? "#38bdf8" : "#a78bfa");
        if (p.kind === "kenjakuVortex"){ sfx("explode", 0.95); S.shake = Math.max(S.shake, 9); }
        else sfx("cloneHit", 0.8);
        var newDealt = dealDamage(pFoe, p.dmg, p.source,
          { skill:true, noCount:!!p.copied, summonAtk:p.kind !== "kenjakuVortex", bonus:pBonus, color:newColor,
            big:p.kind === "kenjakuVortex",
            dagonFish:p.kind === "fish",
            kx:(pFoe.x-p.x)/kd3, ky:(pFoe.y-p.y)/kd3,
            kpow:p.kind === "kenjakuVortex" ? 460 : 180 });
        /* 羂索每一颗小咒灵命中本体都单独积攒层数 */
        if (p.kind === "kenjakuCurse" && newDealt > 0 && !p.copied && !p.reflected)
          registerKenjakuCurseHit(p.source, pFoe);
        if (p.kind === "thorn" && newDealt > 0){
          S.stats.hanamiThornHit++;
          if (p.patch) p.patch.total += newDealt; /* 这一片花共计造成 30 点后消失 */
          /* 敌人同时被禁锢和被尖刺射击：花御 2 秒内回复 25 滴血（每次禁锢只触发一次） */
          if (S.time < pFoe.hanamiBoundUntil && p.source.alive && p.source.type === "hanami" &&
              !p.source.hanamiComboDone && S.phase === "fight"){
            p.source.hanamiComboDone = true;
            p.source.hanamiHealOverUntil = S.time + 2;
            p.source.hanamiHealOverRate = 25 / 2 * cullingHealMul(); /* 禁锢尖刺 2 秒回 25，死灭回游翻倍为 50 */
            S.stats.hanamiComboHeal++;
            addText(p.source.x, p.source.y - p.source.r - 20, "禁锢尖刺回血", "#a3e635", 16);
            addParticles(p.source.x, p.source.y, 26, "#a3e635", 240, 0.55, 4.5);
          }
        }
        addParticles(p.x, p.y, p.kind === "kenjakuVortex" ? 40 : 14, newColor, 270, 0.5, 4.5);
        if (p.kind === "kenjakuVortex" && S.phase === "fight"){
          if (!S.headless) S.waves.push({ x:p.x, y:p.y, r:14, maxR:128, life:0.48, maxLife:0.48, color:"#7c3aed" });
          S.clones.forEach(function(c){
            if (c.alive && c.side !== p.owner && c.uid !== pFoe.uid && !p.hitIds[c.uid] &&
                Math.hypot(c.x - p.x, c.y - p.y) < 112 + c.r*0.4){
              p.hitIds[c.uid] = true; /* 溅射过的召唤物不再被穿透重复结算 */
              dealDamage(c, p.dmg, p.source, { skill:true, noCount:true, bonus:pBonus, color:"#a78bfa", quiet:true });
            }
          });
        }
        /* 领域漩涡穿透敌人继续飞行（每人只结算一次），不反弹、撞墙消失；其余弹道命中即消失 */
        dead = !p.pierce;
      } else if (p.kind === "spit" || p.kind === "vortexShot" || p.kind === "sword"){
        if (p.kind === "sword") sfx("swordWave", 0.8);
        if (p.kind === "vortexShot"){ sfx("explode", 0.9); S.shake = Math.max(S.shake, 9); }
        dealDamage(pFoe, p.dmg, p.source,
          { skill:true, noCount:!!p.noCount || !!p.copied || p.kind === "sword", bonus:pBonus,
            color: p.kind === "spit" ? "#a78bfa" :
                   (p.kind === "sword" ? "#e2e8f0" : "#c4b5fd"),
            big: p.kind === "vortexShot",
            kx:(pFoe.x-p.x)/kd3, ky:(pFoe.y-p.y)/kd3,
            kpow: p.kind === "vortexShot" ? 420 : (p.kind === "sword" ? 380 : 120) });
        addParticles(p.x, p.y, p.kind === "vortexShot" ? 36 : 12,
          p.kind === "sword" ? "#e2e8f0" : "#a78bfa", 260, 0.5, 4.5);
        dead = true;
      }
      if (S.phase !== "fight") return false;
    }
    if (!dead){
      for (var pk=0; pk<S.clones.length; pk++){
        var pc = S.clones[pk];
        if (S.phase !== "fight") break;
        if (p.kind === "maiBullet") continue; /* 构筑子弹可穿透召唤物 */
        if (!pc.alive || pc.side === p.owner || p.hitIds[pc.uid]) continue;
        if (p.kind === "blood" && p.bloodLatchUid === pc.uid) continue; /* 主目标同帧不重复结算 */
        if (p.huge && p.hitTimes && S.time - (p.hitTimes[pc.uid] || -9) < 0.4) continue;
        if (p.kind === "gridSlash" ? gridSlashHits(p, pc)   /* 平行四边形斩面判定 */
                                   : Math.hypot(p.x-pc.x, p.y-pc.y) < pc.r + p.r){
          p.hitIds[pc.uid] = true;
          if (p.huge){ if (!p.hitTimes) p.hitTimes = {}; p.hitTimes[pc.uid] = S.time; }
          if (p.kind === "nail"){
            sfx("nailStick", 0.8);
            var cnDealt = dealDamage(pc, 1, p.source,
              { skill:true, noCount:true, bonus:pBonus, color:"#d6a94f", quiet:true });
            if (cnDealt > 0 && pc.alive){
              S.stats.nailStick++;
              S.nails.push({ state:"body", owner:p.owner, ownerUid:p.source ? p.source.uid : null, target:pc,
                dx:clamp(p.x - pc.x, -pc.r*0.7, pc.r*0.7),
                dy:clamp(p.y - pc.y, -pc.r*0.7, pc.r*0.7),
                x:p.x, y:p.y, ang:Math.atan2(p.vy, p.vx), until:S.time + 999 });
            }
            dead = true; break;
          }
          sfx("cloneHit", 0.8);
          var pcDealt = (p.kind === "gridSlash" && p.dmg <= 0) ? 0 : dealDamage(pc, p.dmg, p.source,
            { skill:true, unblockable:!!p.tenSpaceUlt, ignoreShield:!!p.tenSpaceUlt, summonAtk:(p.kind === "kenjakuCurse" || p.kind === "thorn" || p.kind === "fish"), noCount:p.kind === "blood" || p.kind === "gridSlash" || p.kind === "slashWave" || !!p.copied, bonus:pBonus, bleed:p.kind === "blood" ? 1 : null, /* 穿血贯穿召唤物叠 1 层，不计入敌方两次命中；网格斩与三道高速斩击不给捌/领域/网格叠层 */
              gridSlash:p.kind === "gridSlash", capMaxHpFrac: p.capMaxHpFrac || 0,
              color:p.tenSpaceUlt ? "#ffffff" : ((p.kind === "blood" || p.kind === "gridSlash") ? "#ef4444" : "#ffffff"), quiet:true });
          if (p.kind === "gridSlash" && pcDealt > 0 && !p.tenSpace) healGridSlashOnce(p); /* 只斩中召唤物也回血，每道只回一次（十影空间斩不回血） */
          if (p.kind === "slashWave" && pcDealt > 0){
            if (!p.reflected) S.stats.sukunaBurnTripleHit++;
            healBurnTripleSlash(p); /* 三道高速斩击只斩中召唤物也回血 */
          }
          if (p.kind === "murasaki" && p.huge){ /* 强化茈穿透敌方召唤物/分身：不消失，继续命中路径上其他敌人，每人只结算一次，命中墙壁才消失、不弹墙 */
            S.stats.shinjukuMuraHugeHit++;
            addParticles(pc.x, pc.y, 34, "#c084fc", 330, 0.6, 5.5);
          }
          if (p.kind === "thorn" && pcDealt > 0 && p.patch) p.patch.total += pcDealt;
          /* 羂索小咒灵命中召唤物/分身同样每一颗单独积攒层数 */
          if (p.kind === "kenjakuCurse" && pcDealt > 0 && !p.copied && !p.reflected)
            registerKenjakuCurseHit(p.source, pc);
          if (p.kind !== "murasaki" && p.kind !== "blood" && p.kind !== "hair" && p.kind !== "yorozuLine" && !p.pierce){ dead = true; break; } /* 穿血/头发炮/茈（含强化茈）/领域漩涡/金属连线贯穿召唤物 */
        }
      }
    }
    if (dead && p.tenSpaceUlt && S.phase === "fight"){
      /* 空间斩必中兜底：斩面飞完还没斩中敌方本体（被位移闪开等），直接在本体身上结算，必定命中；
         多人时没被斩面扫到的敌方主球逐个兜底结算（每人封顶口径一致） */
      var scTargets = enemyMains(p.owner).filter(function(m){ return m.alive && !p.hitIds[m.uid]; });
      if (!scTargets.length){
        var scCont = targetOfSide(1 - p.owner, p.x, p.y);
        if (scCont && scCont.alive && !p.hitIds[scCont.uid]) scTargets = [scCont];
      }
      for (var sci=0; sci<scTargets.length; sci++){
      var scFoe = scTargets[sci];
      if (scFoe && scFoe.alive && !p.hitIds[scFoe.uid]){
        p.hitIds[scFoe.uid] = true;
        S.stats.tenSpaceSureHit++;
        sfx("slash", 1.4); S.shake = Math.max(S.shake, 8);
        S.slashFx.push({ x:scFoe.x, y:scFoe.y, ang:Math.atan2(p.vy, p.vx) + 0.7, t:0.3, maxT:0.3, color:"#ffffff", len:220 });
        addText(scFoe.x, scFoe.y - scFoe.r - 30, "空间斩必中", "#ffffff", 20);
        addParticles(scFoe.x, scFoe.y, 40, "#ffffff", 320, 0.55, 5.5);
        if (p.dmg > 0){
          var scDealt = dealDamage(scFoe, p.dmg, p.source,
            { skill:true, noCount:true, gridSlash:true, unblockable:true, ignoreShield:true, bonus:pBonus, color:"#ffffff", big:true, capMaxHpFrac: p.capMaxHpFrac || 0 });
          if (scDealt > 0 && !p.reflected) S.stats.tenSpaceHit++;
        }
        if (S.phase !== "fight") return false;
      }
      }
    }
    if (dead) S.projectiles.splice(pi,1);
  }
  return true;
}

function stepLava(A, B, dt){
  /* ---- 岩浆轨迹与岩浆滩（6 秒）：接触岩浆点燃灼烧，每秒 2 点、持续 5 秒，
     持续接触/再次接触都会刷新持续时间，离开岩浆后仍继续结算；
     站在岩浆上每 0.3 秒叠 1 层 debuff（每层易伤 +5%、减速 5%，叠层保留），
     灼烧吃一半层数加成（每层 +2.5%），盖棺铁围山期间灼烧翻倍 ---- */
  S.lavaTrails = S.lavaTrails.filter(function(tr){ return S.time < tr.until; });
  S.lavaPools = S.lavaPools.filter(function(pl){ return S.time < pl.until; });
  var lavaEntities = S.balls.concat(S.clones);
  for (var lei=0; lei<lavaEntities.length; lei++){
    var le = lavaEntities[lei];
    if (!le.alive) continue;
    var standing = false, lavaOwner = -1, lavaSource = null;
    for (var lpi=0; lpi<S.lavaPools.length && !standing; lpi++){
      var pool = S.lavaPools[lpi];
      if (pool.owner !== le.side &&
          Math.hypot(le.x - pool.x, le.y - pool.y) < pool.r + le.r*0.45){
        standing = true; lavaOwner = pool.owner;
        lavaSource = pool.source || firstMainOfSide(pool.owner);
      }
    }
    for (var lti=0; lti<S.lavaTrails.length && !standing; lti++){
      var seg = S.lavaTrails[lti];
      if (seg.owner !== le.side &&
          segDist(le.x, le.y, seg.x1, seg.y1, seg.x2, seg.y2) < 34*1.4 + le.r*0.45){ /* 岩浆范围扩大四成 */
        standing = true; lavaOwner = seg.owner;
        lavaSource = seg.source || firstMainOfSide(seg.owner);
      }
    }
    if (standing && lavaSource){
      le.lavaSlowUntil = S.time + 0.15; /* 站在岩浆上的标记；减速由叠层 debuff 决定 */
      if (!le.lavaBurnNextTick || le.lavaBurnNextTick > (le.lavaBurnUntil || 0) + 1e-9)
        le.lavaBurnNextTick = S.time + 1; /* 新点燃：1 秒后第一次灼烧结算；刷新不重置已排好的结算点 */
      le.lavaBurnUntil = S.time + tuneOf(lavaSource.def, "lavaBurnDur", 5); /* 每次接触刷新 5 秒 */
      le.lavaBurnOwner = lavaOwner;
      le.lavaBurnSource = lavaSource;
      le.lavaAcc += dt;
      if (!S.headless && !le.isClone && rng() < 0.6)
        S.particles.push({ x:le.x + rand(-le.r, le.r)*0.7, y:le.y + le.r*0.55,
          vx:rand(-16,16), vy:rand(-115,-65), life:0.45, maxLife:0.45,
          color:rng() < 0.5 ? "#f97316" : "#fbbf24", size:rand(3,5.5) });
      var stackEvery = tuneOf(lavaSource.def, "lavaStackEvery", 0.3);
      if (le.lavaAcc >= stackEvery){
        le.lavaAcc = 0;
        le.lavaStacks++; /* 站在岩浆上每 0.3 秒叠一层 */
        if (!le.isClone) S.stats.maxLavaStacks = Math.max(S.stats.maxLavaStacks, le.lavaStacks);
        if (!le.isClone && le.lavaStacks % 5 === 0)
          addText(le.x, le.y - le.r - 22, "易伤×" + le.lavaStacks, "#fb923c", 15);
      }
    } else {
      le.lavaAcc = 0;
      if (!S.headless && !le.isClone && S.time < (le.lavaBurnUntil || 0) && rng() < 0.45)
        S.particles.push({ x:le.x + rand(-le.r, le.r)*0.7, y:le.y + rand(-4, le.r*0.6),
          vx:rand(-16,16), vy:rand(-110,-60), life:0.45, maxLife:0.45,
          color:rng() < 0.5 ? "#ff6b35" : "#ffb347", size:rand(3,5.5) });
    }
    /* 灼烧独立结算：每秒 2 点，最后一跳在持续时间结束时结算（共 5 跳） */
    while (le.alive && le.lavaBurnNextTick &&
           le.lavaBurnNextTick <= S.time + 1e-9 &&
           le.lavaBurnNextTick <= (le.lavaBurnUntil || 0) + 1e-9){
      var burnSrc = le.lavaBurnSource || firstMainOfSide(le.lavaBurnOwner);
      if (!burnSrc) break;
      le.lavaBurnNextTick += 1;
      var burnDps = tuneOf(burnSrc.def, "lavaBurnDps", 2); /* 乙骨复制喷发/陨石留下的岩浆同样每秒 2 点 */
      if (burnSrc.type === "jogo" && S.time < burnSrc.jogoDomainUntil) burnDps *= 2; /* 领域内岩浆伤害翻倍 */
      /* 灼烧吃一半的层数伤害加成：每层易伤 +5% 的一半，即每层 +2.5%
         （漏壶技能仍吃全额每层 +5%，见 06-combat） */
      var lavaTick = burnDps * (1 + (le.lavaStacks || 0) * 0.025);
      S.stats.lavaDmg += lavaTick;
      S.stats.lavaBurnTicks++;
      if (!le.isClone) sfx("burnTick", 0.7);
      var lavaDealt = dealDamage(le, lavaTick, burnSrc,
        { dot:true, color:"#fb923c", quiet:le.isClone, textSize:15 });
      if (S.phase !== "fight") return false;
      if (lavaDealt > 0 && !le.isClone && burnSrc.type === "jogo" && le.alive)
        registerNewHit(burnSrc, le, { lavaHit:true }); /* 灼烧每跳也算命中，攒喷发/陨石 */
    }
    if (S.time >= (le.lavaBurnUntil || 0) &&
        (!le.lavaBurnNextTick || le.lavaBurnNextTick > (le.lavaBurnUntil || 0) + 1e-9)){
      le.lavaBurnNextTick = 0;
      le.lavaBurnOwner = -1;
      le.lavaBurnSource = null;
    }
  }
  return true;
}

function stepNails(A, B, dt){
  /* ---- 钉子：身上钉子跟随目标，所有钉子都不会消失 ---- */
  for (var nli=S.nails.length-1; nli>=0; nli--){
    var nail = S.nails[nli];
    if (nail.state === "body"){
      if (!nail.target || !nail.target.alive){
        /* 目标倒下钉子也不消失，落在原地变成地面钉子 */
        nail.state = "ground"; nail.target = null;
        nail.x = clamp(nail.x, 9, ARENA-9); nail.y = clamp(nail.y, 9, ARENA-9);
        continue;
      }
      nail.x = nail.target.x + nail.dx;
      nail.y = nail.target.y + nail.dy;
    } /* 地面/墙上钉子永不消失 */
  }
  return true;
}

function stepMeteors(A, B, dt){
  /* ---- 陨石落地 ---- */
  for (var mei=S.meteors.length-1; mei>=0; mei--){
    var met = S.meteors[mei];
    met.t -= dt;
    if (met.t > 0) continue;
    S.meteors.splice(mei,1);
    sfx("erupt", 1.1);
    S.shake = Math.max(S.shake, 10);
    addParticles(met.x, met.y, 52, "#f97316", 330, 0.7, 6);
    addParticles(met.x, met.y, 30, "#7f1d1d", 240, 0.6, 5);
    addParticles(met.x, met.y, 18, "#fbbf24", 280, 0.55, 4.5);
    if (!S.headless) S.waves.push({ x:met.x, y:met.y, r:16, maxR:128, life:0.5, maxLife:0.5, color:"#f97316" });
    S.lavaPools.push({ x:met.x, y:met.y, r:84*1.4, until:S.time + tuneOf(met.source.def, "lavaDur", 6), /* 岩浆残留 6 秒，范围扩大四成 */
      owner:met.owner, source:met.source });
    var metFoe = targetOfSide(1 - met.owner, met.x, met.y) || firstMainOfSide(1 - met.owner);
    var metMains = enemyMains(met.owner).filter(function(m){ return m.alive; });
    if (!metMains.length && metFoe.alive) metMains = [metFoe];
    for (var mmi=0; mmi<metMains.length; mmi++){
      var metMain = metMains[mmi];
      if (Math.hypot(metMain.x - met.x, metMain.y - met.y) < 130 + metMain.r*0.4){
        var mkd = Math.hypot(metMain.x - met.x, metMain.y - met.y) || 1;
        dealDamage(metMain, 13, met.source,
          { skill:true, noCount:true, bonus:met.bonus, color:"#fb923c", big:true,
            kx:(metMain.x-met.x)/mkd, ky:(metMain.y-met.y)/mkd, kpow:360 });
        if (S.phase !== "fight") return false;
      }
    }
    S.clones.forEach(function(c){
      if (c.alive && c.side !== met.owner && c.uid !== metFoe.uid &&
          Math.hypot(c.x - met.x, c.y - met.y) < 130 + c.r*0.4)
        dealDamage(c, 13, met.source,
          { skill:true, noCount:true, bonus:met.bonus, color:"#fb923c", quiet:true });
    });
    if (S.phase !== "fight") return false;
  }
  return true;
}

function stepTrains(A, B, dt){
  /* ---- 列车 ---- */
  for (var tri=S.trains.length-1; tri>=0; tri--){
    var trn = S.trains[tri];
    trn.x += trn.vx * dt;
    trn.life -= dt;
    if (trn.life <= 0 || trn.x < -170 || trn.x > ARENA + 170) S.trains.splice(tri, 1);
  }

  return true;
}

function separateClones(){
  if (S.clones.length < 2) return;
  var cell = 44, grid = {};
  S.clones.forEach(function(c){
    if (!c.alive || c.absorbing || c.curseKind === "shield" || c.curseKind === "dragon") return;
    var key = Math.floor(c.x/cell) + ":" + Math.floor(c.y/cell);
    (grid[key] = grid[key] || []).push(c);
  });
  S.clones.forEach(function(c){
    if (!c.alive || c.absorbing || c.curseKind === "shield" || c.curseKind === "dragon") return;
    var gx = Math.floor(c.x/cell), gy = Math.floor(c.y/cell);
    for (var ix=gx-1; ix<=gx+1; ix++) for (var iy=gy-1; iy<=gy+1; iy++){
      var arr = grid[ix + ":" + iy];
      if (!arr) continue;
      for (var k=0;k<arr.length;k++){
        var o = arr[k];
        if (o.uid <= c.uid || !o.alive || o.absorbing || o.curseKind === "shield") continue;
        var dx = o.x - c.x, dy = o.y - c.y;
        var d = Math.hypot(dx, dy), min = c.r + o.r;
        if (d < min){
          if (d < 0.01){ dx = rand(-1,1); dy = rand(-1,1); d = Math.hypot(dx,dy) || 1; }
          var push = (min - d) / 2, nx = dx/d, ny = dy/d;
          c.x -= nx*push; c.y -= ny*push;
          o.x += nx*push; o.y += ny*push;
          /* 敌方分身贴身互打：真人分身与敌方分身/召唤物接触时互撞伤害
             （每分身 0.8 秒一次），军团之间能真正打起来，
             不会隔着人墙谁也够不着本体目标而僵局 */
          if (c.side !== o.side && S.phase === "fight" &&
              ((c.type === "mahito" && !c.isCurse) || (o.type === "mahito" && !o.isCurse))){
            if (c.hitDmg > 0 && S.time - (c._cloneFightAt || -9) >= 0.8){
              c._cloneFightAt = S.time;
              dealDamage(o, c.hitDmg, c, { collision:true, bonus:c.dmgBonus, quiet:true, color:"#c7d2fe" });
            }
            if (S.phase === "fight" && o.alive && c.alive && o.hitDmg > 0 &&
                S.time - (o._cloneFightAt || -9) >= 0.8){
              o._cloneFightAt = S.time;
              dealDamage(c, o.hitDmg, o, { collision:true, bonus:o.dmgBonus, quiet:true, color:"#c7d2fe" });
            }
          }
        }
      }
    }
  });
  S.clones.forEach(function(c){
    c.x = clamp(c.x, c.r, ARENA - c.r);
    c.y = clamp(c.y, c.r, ARENA - c.r);
  });
}
function segDist(px,py,x1,y1,x2,y2){
  var dx=x2-x1, dy=y2-y1, L=dx*dx+dy*dy;
  var t = L ? Math.max(0, Math.min(1, ((px-x1)*dx+(py-y1)*dy)/L)) : 0;
  return Math.hypot(px-(x1+t*dx), py-(y1+t*dy));
}
function updateFx(dt){
  var i;
  for (i=S.particles.length-1;i>=0;i--){
    var p=S.particles[i]; p.life-=dt; if (p.grav) p.vy+=p.grav*dt; /* 血滴重力下落（addBlood） */
    p.x+=p.vx*dt; p.y+=p.vy*dt; p.vx*=0.92; p.vy*=0.92;
    if (p.life<=0) S.particles.splice(i,1);
  }
  for (i=S.texts.length-1;i>=0;i--){
    var t=S.texts[i]; t.life-=dt; t.y+=t.vy*dt; t.vy*=0.94;
    if (t.life<=0) S.texts.splice(i,1);
  }
  for (i=S.waves.length-1;i>=0;i--){
    var w=S.waves[i]; w.life-=dt; w.r += (w.maxR-w.r)*Math.min(1,dt*11);
    if (w.life<=0) S.waves.splice(i,1);
  }
  for (i=S.slashFx.length-1;i>=0;i--){
    S.slashFx[i].t -= dt;
    if (S.slashFx[i].t <= 0) S.slashFx.splice(i,1);
  }
  for (i=S.bolts.length-1;i>=0;i--){
    S.bolts[i].t -= dt;
    if (S.bolts[i].t <= 0) S.bolts.splice(i,1);
  }
  for (i=S.chains.length-1;i>=0;i--){
    S.chains[i].t -= dt;
    if (S.chains[i].t <= 0) S.chains.splice(i,1);
  }
  for (i=S.nailLines.length-1;i>=0;i--){
    S.nailLines[i].t -= dt;
    if (S.nailLines[i].t <= 0) S.nailLines.splice(i,1);
  }
  for (i=S.crackFx.length-1;i>=0;i--){
    S.crackFx[i].t -= dt;
    if (S.crackFx[i].t <= 0) S.crackFx.splice(i,1);
  }
  for (i=(S.iceStorms||[]).length-1;i>=0;i--){
    S.iceStorms[i].t -= dt;
    if (S.iceStorms[i].t <= 0) S.iceStorms.splice(i,1);
  }
  for (i=(S.iceBursts||[]).length-1;i>=0;i--){
    S.iceBursts[i].t -= dt;
    if (S.iceBursts[i].t <= 0) S.iceBursts.splice(i,1);
  }
  S.shake = Math.max(0, S.shake - dt*26);
}
