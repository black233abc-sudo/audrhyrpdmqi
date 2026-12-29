"use strict";
/* 角色技能（一）：胀相穿血、伏黑式神、真人分身、宿球/五条辅助、苍赫茈与分身/摇奖/咒灵召唤。时间触发在 10-time-skills.js。 */
/* 赤血操术：流血叠层无上限 */
function addBleed(target, n, source){
  if (!target.alive) return;
  target.bleed += n;
  if (source) target.bleedSource = source; /* 流血结算认叠层者（多人时不算到别人头上） */
  if (!target.isClone) S.stats.maxBleed = Math.max(S.stats.maxBleed, target.bleed);
  addParticles(target.x, target.y, Math.min(12, 4 + n*3), "#dc2626", 150, 0.4, 3.5);
}
/* 穿血：每 1.9 秒触发一次（计时见主球技能计时）；血线可在地图墙壁来回弹射，
   也可穿过敌方，命中敌方两次后消失。 */
function firePierce(b, bonusOverride){
  var foe = foeOf(b);
  if (!foe.alive) return;
  S.stats.pierce++;
  if (bonusOverride == null) maybeCopySkill(b, "pierce");
  sfx("bloodShot");
  var ang = aimAngle(b, foe, 640);
  S.projectiles.push({
    kind:"blood", owner:b.side, source:b,
    x: b.x + Math.cos(ang)*(b.r+8), y: b.y + Math.sin(ang)*(b.r+8),
    vx: Math.cos(ang)*640, vy: Math.sin(ang)*640, r:6, dmg:8, copied: bonusOverride != null,
    castBonus: bonusOverride != null ? bonusOverride : sourceBonus(b),
    life:30, hitIds:{}, bounces:0, bloodHits:0, bloodLatchUid:0
    /* 墙壁反弹次数无上限；穿过敌方后继续飞行，第二次命中敌方才消失。
       bloodLatchUid 防止同一次穿身在连续帧里被重复计成两次命中。 */
  });
  addParticles(b.x, b.y, 14, "#dc2626", 190, 0.4, 4);
}
/* 十种影法术（伏黑惠重做）：黑白双犬开局在场、红色鵺常驻跟随并在受击时带人逃生、
   大蛇→满象→脱兔→贯牛轮换召唤、蟾蜍挡伤、圆鹿回血、魔虚罗 15% 血量召唤。
   百分比伤害都按敌方当前最大生命算（pctDmgAll），式神血量按主人当前最大生命算；
   未写明存续时间的式神存在 8 秒（双犬/玉犬直到被打死、圆鹿 5 秒、贯牛最多 12 秒）。
   鵺是纯视觉跟随式神：不进 S.clones，不攻击、不承受伤害、不参与索敌、不占血条；
   CD 就绪时待在伏黑身边，触发逃生飞完后随 CD 消失，CD 结束再重新出现。
   乙骨复制的式神与伏黑同吃死灭回游 CD×1.5，复制的鵺只在带乙骨飞行期间出现。 */
function makeShikigami(m, kind, offsetAng, offsetDist){
  var c = baseEntity("megumi", m.side);
  c.isClone = true; c.isShikigami = true; c.shikiKind = kind; c.shikiLife = 8;
  c.ownerRef = m; c.hitDmg = 0; c.shikiPctDmg = 0;
  c.copiedSummon = m.type !== "megumi"; /* 乙骨复制式神同吃死灭回游 CD×1.5 */
  var ownerMax = m.maxHp || 200 * MAP_HP_MUL;
  if (kind === "dogBlack" || kind === "dogWhite"){
    c.maxHp = ownerMax * 0.15; c.baseR = 15; c.shikiPctDmg = 0.003; c.speedBase = 208; c.shikiLife = 99999;
  } else if (kind === "gyokuken"){
    c.maxHp = ownerMax * 0.3; c.baseR = 18; c.shikiPctDmg = 0.013; c.speedBase = 208 * 1.3; c.shikiLife = 99999;
  } else if (kind === "snake"){
    c.maxHp = ownerMax * 0.2; c.baseR = 16; c.speedBase = 188;
  } else if (kind === "elephant"){
    c.maxHp = ownerMax * 0.25; c.baseR = 24; c.speedBase = 122; c.elephantT = 0.55;
  } else if (kind === "rabbit"){
    c.maxHp = ownerMax * 0.05; c.baseR = 9; c.hitDmg = 1; c.speedBase = 218;
  } else if (kind === "bull"){
    c.maxHp = ownerMax * 0.2; c.baseR = 20; c.shikiPctDmg = 0.02;
    c.speedBase = (m.speedBase || 166) * 2.5; c.shikiLife = 12; c.bullHits = 0;
  } else if (kind === "toad"){
    c.maxHp = ownerMax * 0.15; c.baseR = 17; c.speedBase = 196; c.toadGuard = true;
  } else if (kind === "deer"){
    c.maxHp = ownerMax * 0.1; c.baseR = 16; c.speedBase = 196; c.shikiLife = 5; c.deerHealT = 1;
  }
  c.hp = c.maxHp; c.r = c.baseR;
  var a = offsetAng != null ? offsetAng : rand(0, Math.PI*2);
  var dist = offsetDist != null ? offsetDist : m.r + c.r + 6;
  c.x = clamp(m.x + Math.cos(a)*dist, c.r, ARENA - c.r);
  c.y = clamp(m.y + Math.sin(a)*dist, c.r, ARENA - c.r);
  var foe = foeOf(m), va = Math.atan2(foe.y - c.y, foe.x - c.x) + rand(-0.35, 0.35);
  if (kind === "toad" || kind === "deer") va = Math.atan2(m.y - c.y, m.x - c.x);
  c.vx = Math.cos(va) * c.speedBase; c.vy = Math.sin(va) * c.speedBase;
  c.stuckX = c.x; c.stuckY = c.y;
  S.clones.push(c);
  addParticles(c.x, c.y, 14, "#1e2a4a", 150, 0.5, 5);
  addParticles(c.x, c.y, 8, "#818cf8", 110, 0.45, 3.5);
  if (!S.headless) S.waves.push({ x:c.x, y:c.y, r:8, maxR:c.r*2.2, life:0.35, maxLife:0.35, color:"#6366f1" });
  return c;
}
/* 轮换召唤：开局 4 秒后开始、之后每 4 秒一只，大蛇→满象→脱兔→贯牛循环。
   乙骨复制时 forcedKind 锁定当次种类（鵺/蟾蜍/圆鹿也走这里原样释放）。 */
function summonShikigami(m, forcedKind, bonus){
  if (forcedKind === "nue") return [startNueEscape(m, foeOf(m), bonus)];
  if (forcedKind === "toad"){
    var toad = summonMegumiToad(m, true);
    return toad ? [toad] : [];
  }
  if (forcedKind === "deer") return [summonMegumiDeer(m, true)];
  var kinds = ["snake", "elephant", "rabbit", "bull"];
  var kind = forcedKind || kinds[m.summonIdx % 4];
  if (!forcedKind) m.summonIdx++;
  if (m.type === "megumi" && !forcedKind) maybeCopySkill(m, "shikigami", null, kind); /* 复制时锁定式神种类 */
  S.stats.shikigami++;
  sfx("shadowSummon");
  var made = [];
  if (kind === "rabbit"){
    for (var i=0;i<5;i++) made.push(makeShikigami(m, "rabbit")); /* 脱兔一次放出 5 只 */
  } else {
    made.push(makeShikigami(m, kind));
  }
  if (bonus != null) made.forEach(function(c){ c.dmgBonus = bonus; });
  return made;
}
/* 鵺视觉实体：挂在主人 nueEntity 上，不进 S.clones（不攻击/不受伤害/不参与索敌）。
   可见条件：主人活着，且正在带人飞行，或（伏黑且鵺 CD 已就绪）；
   CD 期间消失，CD 结束重新出现在身边。乙骨复制的鵺只在飞行期间可见。 */
function ensureNueEntity(m){
  if (m.nueEntity) return m.nueEntity;
  var faceA = Math.atan2(m.vy, m.vx);
  var oa = faceA + Math.PI * 0.78;
  var nue = {
    uid: -(m.side + 1), type: "megumi", side: m.side, ownerRef: m,
    isClone: false, isShikigami: true, shikiKind: "nue", nueVisual: true,
    alive: true, hp: 1, maxHp: 1, r: 15, baseR: 15, flash: 0, diveT: 0,
    shikiLife: 99999, faceA: faceA, faceJitter: 0, wasVisible: false, dmgBonus: 1,
    x: clamp(m.x + Math.cos(oa) * (m.r + 24), 15, ARENA - 15),
    y: clamp(m.y + Math.sin(oa) * (m.r + 24) - 10, 15, ARENA - 15),
    vx: m.vx, vy: m.vy
  };
  m.nueEntity = nue;
  return nue;
}
function spawnPersistentNue(m){
  if (!m || m.type !== "megumi") return null;
  var nue = ensureNueEntity(m);
  syncNueVisual(m, 0);
  return nue;
}
function nueVisible(m){
  return !!(m && m.alive && m.nueEntity &&
    (S.time < (m.nueCarryUntil || 0) ||
     (m.type === "megumi" && (m.megumiNueCdT || 0) <= 0)));
}
function syncNueVisual(m, dt){
  var nue = m && m.nueEntity;
  if (!nue) return;
  var carrying = S.time < (m.nueCarryUntil || 0);
  if (carrying) nue.faceA = Math.atan2(m.nueCarryDy, m.nueCarryDx);
  else if (Math.hypot(m.vx, m.vy) > 8) nue.faceA = Math.atan2(m.vy, m.vx);
  var tx, ty;
  if (carrying){
    tx = m.x + Math.cos(nue.faceA) * (m.r + 10);
    ty = m.y + Math.sin(nue.faceA) * (m.r + 10) - 8;
  } else {
    var oa = nue.faceA + Math.PI * 0.78 + (nue.faceJitter || 0) * 0.3;
    tx = m.x + Math.cos(oa) * (m.r + 24);
    ty = m.y + Math.sin(oa) * (m.r + 24) - 10 + Math.sin(S.time * 3.2 + nue.uid) * 3;
  }
  tx = clamp(tx, nue.r, ARENA - nue.r);
  ty = clamp(ty, nue.r, ARENA - nue.r);
  var visible = nueVisible(m);
  var dist = Math.hypot(tx - nue.x, ty - nue.y);
  if (carrying || (visible && !nue.wasVisible) || dist > 140 || !(dt > 0)){
    nue.x = tx; nue.y = ty; /* 飞行贴身 / CD 结束重新出现时直接落到身边 */
  } else {
    var k = Math.min(1, dt * 9);
    nue.x += (tx - nue.x) * k;
    nue.y += (ty - nue.y) * k;
  }
  nue.wasVisible = visible;
  var spd = Math.max(60, Math.hypot(m.vx, m.vy));
  nue.vx = Math.cos(nue.faceA) * spd;
  nue.vy = Math.sin(nue.faceA) * spd;
  if (carrying && !S.headless && rng() < 0.85)
    S.particles.push({ x:nue.x, y:nue.y, vx:-nue.vx*0.18 + rand(-24,24),
      vy:-nue.vy*0.18 + rand(-24,24), life:0.34, maxLife:0.34,
      color:rng() < 0.5 ? "#fde047" : "#ef4444", size:rand(3,5.5) });
}
/* 开局黑白双犬：各 15% 伏黑最大生命、咬中 0.3% 敌方最大生命，直到被打死 */
function spawnOpeningDogs(m){
  if (!m || m.type !== "megumi") return [];
  var faceA = Math.atan2(m.vy, m.vx);
  var black = makeShikigami(m, "dogBlack", faceA + Math.PI/2, m.r + 22);
  var white = makeShikigami(m, "dogWhite", faceA - Math.PI/2, m.r + 22);
  S.stats.shikigami += 2;
  return [black, white];
}
/* 一只犬阵亡：另一只变成玉犬——血量变伏黑最大生命 30% 并回满、
   咬中 1.3% 敌方最大生命、移速 +30%（208→270.4） */
function mergeMegumiDog(dead){
  if (!dead || (dead.shikiKind !== "dogBlack" && dead.shikiKind !== "dogWhite")) return null;
  var owner = dead.ownerRef || ownerMainOf(dead);
  var sibling = null;
  for (var i=0;i<S.clones.length;i++){
    var c = S.clones[i];
    if (c.alive && c.uid !== dead.uid && c.side === dead.side && c.ownerRef === owner &&
        (c.shikiKind === "dogBlack" || c.shikiKind === "dogWhite")){ sibling = c; break; }
  }
  if (!sibling) return null;
  sibling.shikiKind = "gyokuken";
  sibling.maxHp = (owner.maxHp || 200 * MAP_HP_MUL) * 0.3;
  var dogHpBefore = sibling.hp;
  sibling.hp = sibling.maxHp; /* 回满血 */
  showHealText(sibling, sibling.hp - dogHpBefore); /* 玉犬回满飘绿色 +N */
  sibling.shikiPctDmg = 0.013;
  sibling.speedBase = 208 * 1.3;
  sibling.baseR = 18; sibling.r = 18;
  sibling.shikiLife = 99999;
  sibling.flash = 0.2;
  S.stats.megumiDogMerge++;
  sfx("shadowSummon", 1.15);
  addText(sibling.x, sibling.y - sibling.r - 18, "玉犬!", "#c7d2fe", 19);
  addParticles(sibling.x, sibling.y, 34, "#818cf8", 260, 0.6, 5);
  addParticles(sibling.x, sibling.y, 20, "#f8fafc", 200, 0.5, 4.5);
  if (!S.headless) S.waves.push({ x:sibling.x, y:sibling.y, r:10, maxR:92,
    life:0.45, maxLife:0.45, color:"#818cf8" });
  return sibling;
}
/* 蟾蜍：每 10 秒召唤一只替主人挡下一次技能（挡伤结算见 06-combat tryToadBlock）；
   场上已有未触发的蟾蜍时跳过当轮，挡完或被打死后下一轮再召唤 */
function summonMegumiToad(m, copied){
  if (!m || !m.alive) return null;
  for (var i=0;i<S.clones.length;i++){
    var c = S.clones[i];
    if (c.alive && c.shikiKind === "toad" && c.ownerRef === m && c.toadGuard) return null;
  }
  if (m.type === "megumi" && !copied) maybeCopySkill(m, "shikigami", null, "toad");
  S.stats.shikigami++; S.stats.megumiToad++;
  sfx("shadowSummon", 0.9);
  var toad = makeShikigami(m, "toad");
  addText(toad.x, toad.y - toad.r - 16, "蟾蜍", "#86efac", 16);
  return toad;
}
/* 圆鹿：每损失 20% 生命召唤一只，存在 5 秒、5 秒内回最大生命 5%
   （每秒回 1%，死灭回游回血翻倍照常；圆鹿被打掉回血停止，结算见 11-update） */
function summonMegumiDeer(m, copied){
  if (!m || !m.alive) return null;
  if (m.type === "megumi" && !copied) maybeCopySkill(m, "shikigami", null, "deer");
  S.stats.shikigami++; S.stats.megumiDeer++;
  sfx("shadowSummon", 0.9);
  var deer = makeShikigami(m, "deer");
  addText(deer.x, deer.y - deer.r - 16, "圆鹿", "#fde68a", 16);
  addParticles(deer.x, deer.y, 18, "#4ade80", 150, 0.5, 4);
  return deer;
}
function checkMegumiDeerThresholds(m){
  if (!m || m.type !== "megumi" || !m.alive || m.hp <= 0) return;
  while ((m.megumiDeerIdx || 0) < 4 &&
         m.hp <= m.maxHp * (1 - 0.2 * ((m.megumiDeerIdx || 0) + 1))){
    m.megumiDeerIdx = (m.megumiDeerIdx || 0) + 1; /* 80% / 60% / 40% / 20% 各一只，一次跨多档就连出多只 */
    summonMegumiDeer(m);
    if (S.phase !== "fight") return;
  }
}
/* 鵺触发判定：70 距离内有敌人（本体或召唤物）且伏黑刚受到实际伤害、CD 就绪 */
function maybeTriggerMegumiNue(m, source){
  if (!m || m.type !== "megumi" || !m.alive || m.hp <= 0 || S.phase !== "fight") return false;
  if ((m.megumiNueCdT || 0) > 0 || !canUseSkills(m)) return false;
  var nearest = null, nearestD = 1e9;
  var foeMain = targetOfSide(1 - m.side, m.x, m.y) || firstMainOfSide(1 - m.side);
  if (foeMain && foeMain.alive){
    nearest = foeMain;
    nearestD = Math.hypot(foeMain.x - m.x, foeMain.y - m.y);
  }
  S.clones.forEach(function(c){
    if (!c.alive || c.side === m.side) return;
    var d = Math.hypot(c.x - m.x, c.y - m.y);
    if (d < nearestD){ nearestD = d; nearest = c; }
  });
  if (!nearest || nearestD > 70) return false;
  m.megumiNueCdT = skillCdOf(m, tuneOf(m.def, "nueCd", 8), "megumiNueCdT"); /* 鵺 CD 8 秒（死灭回游 ×1.5 为 12 秒） */
  maybeCopySkill(m, "shikigami", null, "nue");
  startNueEscape(m, foeMain, null, nearest);
  return true;
}
/* 鵺带人逃生：朝远离敌人方向飞走地图三分之一距离，沿途闪电造成敌方最大生命 1.0% 伤害。
   乙骨复制释放时同样带乙骨飞走（bonus 为复制锁定的伤害倍率）。 */
function startNueEscape(m, foe, bonus, nearest){
  if (!m || !m.alive || !foe || !foe.alive || S.phase !== "fight") return null;
  var threat = nearest && nearest.alive ? nearest : foe;
  var awayA = Math.atan2(m.y - threat.y, m.x - threat.x);
  if (!isFinite(awayA)) awayA = rand(0, Math.PI*2);
  var travel = ARENA / 3, margin = m.r + 4;
  var best = null, bestScore = -1e18;
  [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4].forEach(function(off){
    var ex = m.x + Math.cos(awayA + off) * travel;
    var ey = m.y + Math.sin(awayA + off) * travel;
    if (ex < margin || ex > ARENA - margin || ey < margin || ey > ARENA - margin) return;
    var score = Math.hypot(ex - foe.x, ey - foe.y) - Math.abs(off) * 42;
    if (score > bestScore){ bestScore = score; best = { x:ex, y:ey }; }
  });
  if (!best){
    best = { x:clamp(m.x + Math.cos(awayA) * travel, margin, ARENA - margin),
             y:clamp(m.y + Math.sin(awayA) * travel, margin, ARENA - margin) };
  }
  var dx = best.x - m.x, dy = best.y - m.y;
  var dist = Math.hypot(dx, dy) || 1;
  var dur = clamp(dist / 620, 0.32, 0.55);
  var nue = ensureNueEntity(m);
  nue.faceJitter = rand(-0.35, 0.35);
  if (bonus != null) nue.dmgBonus = bonus;
  m.nueCarryUntil = S.time + dur;
  m.nueCarryDx = dx / dur; m.nueCarryDy = dy / dur;
  syncNueVisual(m, 0);
  m.vx = m.nueCarryDx; m.vy = m.nueCarryDy;
  m.dashT = Math.max(m.dashT || 0, dur);
  m.stuckT = 0; m.stuckX = m.x; m.stuckY = m.y; m.stuckExc = 0;
  S.stats.shikigami++; S.stats.nue++;
  sfx("shadowSummon", 1.05); sfx("zap", 0.95);
  addText(m.x, m.y - m.r - 20, "鵺", "#f87171", 19);
  addParticles(m.x, m.y, 28, "#dc2626", 250, 0.5, 4.5);
  addParticles(m.x, m.y, 20, "#fde047", 220, 0.45, 4);
  if (!S.headless){
    /* 沿途闪电：从起点到落点的锯齿电弧 */
    var px = -dy / dist, py = dx / dist, prevX = m.x, prevY = m.y;
    for (var i=1;i<=7;i++){
      var k = i / 7, zig = (i % 2 ? 1 : -1) * (i === 7 ? 0 : 15);
      var zx = m.x + dx * k + px * zig, zy = m.y + dy * k + py * zig;
      S.bolts.push({ x1:prevX, y1:prevY, x2:zx, y2:zy, t:0.34, maxT:0.34,
        color:i % 2 ? "#fde047" : "#ffffff", width:3.6, glow:"#facc15" });
      prevX = zx; prevY = zy;
    }
    S.waves.push({ x:m.x, y:m.y, r:8, maxR:76, life:0.38, maxLife:0.38, color:"#dc2626" });
  }
  dealDamage(foe, 0, m, { skill:true, noCount:true, pctDmgAll:0.01, summonAtk:true,
    bonus:bonus != null ? bonus : null, color:"#fde047", big:true }); /* 沿途闪电：敌方最大生命 1.0% + 召唤物基础伤害 1 点 */
  return nue;
}
function summonMahoraga(m){
  m.mahoragaSummoned = true; m.pendingMahoraga = false;
  maybeCopySkill(m, "mahoraga");
  S.stats.mahoraga++;
  var c = baseEntity("megumi", m.side);
  c.isClone = true; c.isShikigami = true; c.isMahoraga = true; c.shikiKind = "mahoraga";
  c.ownerRef = m;
  c.copiedSummon = m.type !== "megumi"; /* 乙骨复制魔虚罗同吃死灭回游 CD×1.5 */
  c.shikiLife = 99999; /* 存在到战斗结束 */
  c.maxHp = 80 * MAP_HP_MUL; c.hp = 80 * MAP_HP_MUL; c.baseR = 30; c.r = 30; c.hitDmg = 5; c.speedBase = 152;
  c.swordT = skillCdOf(c, 1); c.mahoDashT = skillCdOf(c, 3); c.mahoDashUntil = 0; c.mahoDashHit = false;
  var a = rand(0, Math.PI*2);
  c.x = clamp(m.x + Math.cos(a)*(m.r + c.r + 10), c.r, ARENA - c.r);
  c.y = clamp(m.y + Math.sin(a)*(m.r + c.r + 10), c.r, ARENA - c.r);
  var foe = foeOf(m), va = Math.atan2(foe.y - c.y, foe.x - c.x);
  c.vx = Math.cos(va) * c.speedBase; c.vy = Math.sin(va) * c.speedBase;
  c.stuckX = c.x; c.stuckY = c.y;
  S.clones.push(c);
  sfx("mahoraga");
  S.shake = Math.max(S.shake, 9);
  addParticles(c.x, c.y, 44, "#e7e5e4", 300, 0.75, 5.5);
  addParticles(c.x, c.y, 26, "#818cf8", 220, 0.65, 4.5);
  if (!S.headless) S.waves.push({ x:c.x, y:c.y, r:14, maxR:130, life:0.55, maxLife:0.55, color:"#e7e5e4" });
  return c;
}
/* 真人分身死亡爆炸：对爆炸范围内敌方本体/召唤物造成 10 点，
   范围内的真人本体同样被炸（友伤）；每个分身只炸一次，镜像局可连锁但不会无限递归。
   1（最小分身）爆炸对范围内的 2/3/4 分别造成 1.5/2/2.5 倍伤害，
   自己的大分身也算（小炸弹炸大分身更疼）；对本体仍是 10 点。 */
function explodeMahitoClone(cl){
  if (!cl || cl._exploded || S.phase !== "fight") return;
  cl._exploded = true;
  S.stats.cloneExplode++;
  sfx("explode", 0.72);
  S.shake = Math.max(S.shake, 5);
  addParticles(cl.x, cl.y, 30, "#a5b4fc", 300, 0.55, 5);
  addParticles(cl.x, cl.y, 16, "#e0e7ff", 210, 0.45, 4);
  if (!S.headless) S.waves.push({ x:cl.x, y:cl.y, r:10, maxR:92,
    life:0.42, maxLife:0.42, color:"#a5b4fc" });
  addText(cl.x, cl.y - cl.r - 14, "分身爆炸", "#c7d2fe", 16);
  var R = tuneOf(cl.def, "cloneExplodeRadius", 92), targets = [];
  enemyMains(cl.side).forEach(function(em){
    if (em.alive && Math.hypot(em.x - cl.x, em.y - cl.y) < R + em.r*0.4) targets.push(em);
  });
  S.clones.forEach(function(c){
    if (!c.alive || c.uid === cl.uid) return;
    if (Math.hypot(c.x - cl.x, c.y - cl.y) >= R + c.r*0.4) return;
    if (c.side !== cl.side) targets.push(c);
    else if (cl.cloneTier === 1 && c.type === "mahito" && !c.isCurse && !c.isShikigami &&
             (c.cloneTier || 3) >= 2) targets.push(c); /* 1 炸自己的大分身 */
  });
  var ownMain = ownerMainOf(cl);
  var selfHit = ownMain && ownMain.alive &&
    Math.hypot(ownMain.x - cl.x, ownMain.y - cl.y) < R + ownMain.r*0.4;
  targets.forEach(function(t){
    if (!t.alive || S.phase !== "fight") return;
    var kd = Math.hypot(t.x - cl.x, t.y - cl.y) || 1;
    var mul = 1;
    if (cl.cloneTier === 1 && t.isClone && t.type === "mahito" && !t.isCurse && !t.isShikigami){
      mul = t.cloneTier === 2 ? 1.5 : (t.cloneTier === 3 ? 2 : (t.cloneTier === 4 ? 2.5 : 1));
      if (mul > 1) S.stats.cloneTierExplodeMul++;
    }
    var dealt = dealDamage(t, tuneOf(cl.def, "cloneExplodeDmg", 10) * mul, cl, { skill:true, noCount:true, color:"#a5b4fc",
      quiet:!!t.isClone, kx:(t.x - cl.x)/kd, ky:(t.y - cl.y)/kd, kpow:260 });
    if (dealt > 0) S.stats.cloneExplodeHit++;
  });
  if (selfHit && ownMain.alive && S.phase === "fight"){
    var skd = Math.hypot(ownMain.x - cl.x, ownMain.y - cl.y) || 1;
    var sDealt = dealDamage(ownMain, 10, cl, { skill:true, noCount:true, color:"#f0abfc",
      kx:(ownMain.x - cl.x)/skd, ky:(ownMain.y - cl.y)/skd, kpow:200 });
    if (sDealt > 0){
      S.stats.cloneExplodeSelf++;
      addText(ownMain.x, ownMain.y - ownMain.r - 18, "炸到自己!", "#f0abfc", 16);
    }
  }
}

/* 宿球斩击回血：所有斩击每次命中回全额 1 点——解、捌、普通宿球灼烧三道高速斩击
   （复制的斩击同样回）。御厨子领域斩击按命中目标数算：每道斩每打中一个目标
   （敌方本体或召唤物）回 1 血，打中几个回几个、不设上限，调用时传 hits；
   其余斩击不传 hits，仍是每次命中回 1 血。 */
function healSlash(b, hits){
  if (!b.alive || b.hp >= b.maxHp) return;
  hits = hits || 1;
  var amt = hits * cullingHealMul(); /* 死灭回游回血翻倍：每命中一个目标回 2 血 */
  b.hp = Math.min(b.maxHp, b.hp + amt);
  S.stats.sukunaHeal += hits;
  addParticles(b.x, b.y, 5, "#4ade80", 90, 0.4, 3);
  addText(b.x, b.y - b.r - 4, "+" + amt, "#4ade80", 15); /* 每次回血立刻飘，不节流 */
}
/* 原身宿球斩击回血：所有斩击命中回 1 血（复制版同样回）；
   零解期间回血翻倍——零解每斩回 2 血，期间其他斩击（远程解/网格斩/领域斩）命中同样回 2 血。
   十影零解每斩回 1 血不翻倍，调用时传 noDouble。 */
function healTrueSlash(b, amt, noDouble){
  if (!b.alive || b.hp >= b.maxHp) return 0;
  amt = amt == null ? 1 : amt;
  if (!noDouble && S.time < (b.zeroGuardUntil || 0)) amt *= 2; /* 零解期间回血翻倍 */
  amt *= cullingHealMul(); /* 死灭回游回血翻倍，与零解翻倍叠乘 */
  var real = Math.min(amt, b.maxHp - b.hp);
  b.hp += real;
  S.stats.trueHeal++;
  addParticles(b.x, b.y, amt >= 10 ? 26 : 5, "#4ade80", amt >= 10 ? 170 : 90, 0.45, 3.5);
  /* 每次回血立刻飘，不节流（零解 10 斩每斩都飘一个） */
  addText(b.x, b.y - b.r - 4, "+" + (Math.round(real * 10) / 10), "#4ade80", amt >= 10 ? 19 : 15);
  return real;
}
/* 伏魔御厨子（原身）：远程解每命中 1 格、捌整次首次命中 1 格、零解一次最多 3 格，攒满 8 格展开 1.5 秒，15 斩 x 2 点 */
function startTrueDomain(b){
  b.kaiCharge = 0; b.domainT = b.def.tune.domainDur; b.domainTick = 0; b.domainHits = 0; b.domainKind = "true";
  S.stats.trueDomain++;
  sfx("domain");
  S.shake = Math.max(S.shake, 9);
  addText(b.x, b.y - b.r - 20, "伏魔御厨子", "#f87171", 20);
  addParticles(b.x, b.y, 46, "#dc2626", 300, 0.7, 5.5);
  addParticles(b.x, b.y, 26, "#7f1d1d", 220, 0.65, 5);
  if (!S.headless) S.waves.push({ x:b.x, y:b.y, r:16, maxR:190, life:0.55, maxLife:0.55, color:"#dc2626" });
}
/* 原身斩击命中进度：远程解（含领域斩击）减 CD + 叠伤害；领域攒格见 chargeDomain（领域期间不攒） */
function trueKaiProgress(b, isRemote, chargeDomain){
  if (!b.alive || b.type !== "sukunaTrue") return;
  if (isRemote){
    b.kaiCdCur = Math.max(b.def.tune.kaiCdMin, b.kaiCdCur - 0.1); /* 每次斩中 CD -0.1，最少 0.2 */
    b.kaiProg++;
    if (b.kaiProg >= 3){ /* 每命中 3 次伤害 +1 */
      b.kaiProg = 0; b.kaiDmg++;
      addText(b.x, b.y - b.r - 18, "解 " + b.kaiDmg + " 伤", "#fda4af", 16);
      addParticles(b.x, b.y, 16, "#f472b6", 200, 0.45, 4);
    }
  }
  if (chargeDomain && b.domainT <= 0){
    b.kaiCharge = Math.min(8, b.kaiCharge + 1);
    if (b.kaiCharge >= 8 && S.phase === "fight") startTrueDomain(b); /* 远程解/捌/零解攒满 8 格展开领域 */
  }
}
/* 网格斩：远程解每命中 3 次发射一道（计数在 stepSlashWarns，领域斩击不计入）。
   它是飞行物：从原身宿球身上朝敌方飞出去斩击，斩面是一块无边框的平行四边形
   （宽约占场宽 55%：原地图 220 / 咒术交流会 330，厚约占场宽 14%），直飞穿透、
   撞墙消失，路径上敌方本体与召唤物各受 10 伤害、每人只结算一次（hitIds）；
   命中同样回血、每道只回一次（零解期间翻倍，被乌鹭反弹后不回血）；
   新宿当 Boss 时斩面宽厚都变为 3 倍（伤害、CD 不变，解、捌等其他斩击不变）；
   网格斩本身不给捌/领域/网格斩叠层（noCount），可被格挡/屏障挡下本体那一份，
   挡下后飞行物照常继续飞、仍可斩中路径上的召唤物。判定与绘制见
   gridSlashHits（下方）与 13-render-arena 的 gridSlash 分支。 */
function fireTrueGridSlash(b, foe){
  if (!b.alive || !foe.alive || S.phase !== "fight") return;
  S.stats.trueGrid++;
  var spd = tuneOf(b.def, "gridSpeed", 580);
  var ang = aimAngle(b, foe, spd);
  var gridSizeMul = bossSkillSizeMul(b); /* 新宿原身宿傩当 Boss 时网格斩尺寸×3 */
  var gridW = ARENA * tuneOf(b.def, "gridWidthFrac", 0.55) * gridSizeMul;
  var gridT = ARENA * tuneOf(b.def, "gridThickFrac", 0.14) * gridSizeMul;
  sfx("slash", 1.35);
  S.shake = Math.max(S.shake, 7);
  addText(b.x, b.y - b.r - 26, "网格斩", "#f87171", 20);
  addParticles(b.x, b.y, 30, "#ffffff", 280, 0.5, 5); /* 发射粒子白/紫，与十字斩面同色系，不用红色 */
  addParticles(b.x, b.y, 16, "#a78bfa", 210, 0.45, 4.5);
  S.projectiles.push({
    kind:"gridSlash", owner:b.side, source:b, copied:false,
    castBonus: sourceBonus(b),
    x: b.x + Math.cos(ang)*(b.r + gridT*0.4),
    y: b.y + Math.sin(ang)*(b.r + gridT*0.4),
    vx: Math.cos(ang)*spd, vy: Math.sin(ang)*spd,
    r: gridT/2, dmg: tuneOf(b.def, "gridDmg", 10),
    life: 2.2, hitIds:{}, pierce:true, pierceBuilding:true, /* 死灭回游：原身网格斩穿楼 */
    gridW: gridW, gridT: gridT, gridSkew: gridW*0.32, gridHealed:false,
    born:S.time /* born 只供十字斩面边缘图案种子，机制不变 */
  });
}
/* 平行四边形斩面命中判定：把目标换到飞行物局部坐标（x 沿飞行方向、y 横向），
   斩面中心线随横向位置斜移 gridSkew（平行四边形的斜边），
   横向在斩面宽内、纵向在厚度内（各放宽目标半径的六成）即斩中。 */
function gridSlashHits(p, target){
  var spd = Math.hypot(p.vx, p.vy) || 1;
  var ux = p.vx/spd, uy = p.vy/spd;
  var dx = target.x - p.x, dy = target.y - p.y;
  var along = dx*ux + dy*uy;          /* 纵向（飞行方向） */
  var across = -dx*uy + dy*ux;        /* 横向（斩面宽度方向） */
  var centerAlong = p.gridSkew * (across / p.gridW);
  return Math.abs(across) <= p.gridW/2 + target.r*0.6 &&
         Math.abs(along - centerAlong) <= p.gridT/2 + target.r*0.6;
}
/* 网格斩命中回血：每道飞行物只回一次。原身每 3 次远程解的网格斩只有原身本人回血；
   被乌鹭反弹回去的网格斩不给反弹者回血。 */
function healGridSlashOnce(p){
  if (p.gridHealed || p.reflected) return;
  if (!p.source || !p.source.alive) return;
  if (p.source.type !== "sukunaTrue") return;
  p.gridHealed = true;
  healTrueSlash(p.source);
}
/* 原身捌命中计数：每命中敌方 2 次触发捌。撞击、远程解、开计数；
   捌自身的斩击与领域斩击不计数；零解斩击走 creditZeroKaiHit 直接叠层（一次最多 2 层），
   不走这里，避免 10 斩全额计数；零解期间的贴身碰撞也不计数。被格挡（dealt 0）不计数。 */
function registerTrueHitForHachi(b, foe, opts){
  if (!b.alive || !foe.alive || S.phase !== "fight") return;
  if (opts.trueHachiSlash || opts.zeroKaiSlash || opts.domain) return;
  if (S.time < (b.zeroKaiUntil || 0)) return; /* 零解期间除零解斩击的封顶叠层外，其余攻击不计入捌计数 */
  b.trueHitProg = (b.trueHitProg || 0) + 1;
  if (b.trueHitProg >= tuneOf(b.def, "hachiEvery", 2)){
    b.trueHitProg = 0;
    b.trueHachiPending = true; /* 在时间触发里释放，避免伤害结算中重入冲刺 */
  }
}
/* 捌：冲刺到敌方面前斩击 4 次、每次 4 点共 16 点；每释放 3 次捌，第 3 次的最后一击触发黑闪 6 点并击退，
   被击退撞墙再受 4 点（第 1、2 次捌共 16 点没有黑闪，第 3 次共 22 点）。整次首次命中给领域攒 1 格。 */
function startTrueHachi(b, foe, bonus, blackFlashOverride){
  if (!b.alive || !foe.alive || S.phase !== "fight") return false;
  var blackFlash;
  if (b.type === "sukunaTrue" && bonus == null){
    b.trueHachiCount = (b.trueHachiCount || 0) + 1;
    blackFlash = b.trueHachiCount % 3 === 0; /* 每 3 次释放：第 3 次捌最后一击黑闪，第 1、2 次没有 */
    maybeCopySkill(b, "hachiTrue", blackFlash ? 1 : 0);
  } else {
    blackFlash = !!blackFlashOverride;
  }
  S.stats.trueHachi++;
  sfx("dashPunch", 1.1); sfx("slash", 0.9);
  var ha = Math.atan2(foe.y - b.y, foe.x - b.x);
  b.vx = Math.cos(ha) * 900; b.vy = Math.sin(ha) * 900;
  b.dashT = Math.max(b.dashT, 0.5);
  b.trueHachiUntil = S.time + 0.78;
  b.stuckT = 0; b.stuckX = b.x; b.stuckY = b.y; b.stuckExc = 0;
  addText(b.x, b.y - b.r - 18, blackFlash ? "捌·黑闪" : "捌", blackFlash ? "#f87171" : "#fda4af", 18);
  addParticles(b.x, b.y, 26, blackFlash ? "#dc2626" : "#f472b6", 280, 0.5, 5);
  addParticles(b.x, b.y, 12, "#111827", 190, 0.45, 4.5);
  if (!S.headless) S.waves.push({ x:b.x, y:b.y, r:12, maxR:86, life:0.38, maxLife:0.38, color:blackFlash ? "#dc2626" : "#f472b6" });
  var chargeState = { done:false }; /* 整次捌首次命中给领域攒 1 格 */
  for (var hi=0; hi<4; hi++)
    S.events.push({ at:S.time + 0.16 + hi*0.16, kind:"hachiTrueSlash", source:b, foe:foe, idx:hi,
                    blackFlash: blackFlash && hi === 3, copied: bonus != null, bonus: bonus,
                    chargeState: chargeState });
  return true;
}
/* 零解命中叠层：同一次零解的 10 斩共享 chargeState，最多叠 3 层领域、2 层捌，超过不再叠。
   领域已展开期间不给下一次领域积攒（与远程解/捌口径一致）；捌攒满只排队，
   等零解连斩结束后再释放，避免捌冲刺打断零解。复制版零解不给原身/十影宿球叠层。
   十影版：领域层数攒满 8 层排队展开伏魔御厨子（仍受内置 CD 3 秒限制），
   捌层数计入每三次解命中释放捌的进度（tenKaiHits）。 */
function creditZeroKaiHit(b, chargeState){
  if (!b.alive || (b.type !== "sukunaTrue" && b.type !== "sukunaTen") || !chargeState || S.phase !== "fight") return;
  if (chargeState.domain < tuneOf(b.def, "zeroDomainCap", 3) && b.domainT <= 0){
    chargeState.domain++;
    S.stats.zeroDomainGain = (S.stats.zeroDomainGain || 0) + 1;
    if (b.type === "sukunaTrue"){
      trueKaiProgress(b, false, true); /* 领域 +1 层，攒满 8 层展开伏魔御厨子 */
    } else if ((b.tenZeroDomainCharge || 0) < 8){
      b.tenZeroDomainCharge = (b.tenZeroDomainCharge || 0) + 1; /* 十影领域 +1 层 */
      if (b.tenZeroDomainCharge >= 8 && !b.tenDomainPending){
        b.tenZeroDomainCharge = 0;
        b.tenDomainPending = true; /* 攒满 8 层排队展开领域，CD 内先等 CD 好 */
      }
    }
  }
  if (S.phase !== "fight") return;
  if (chargeState.hachi < tuneOf(b.def, "zeroHachiCap", 2)){
    chargeState.hachi++;
    S.stats.zeroHachiGain = (S.stats.zeroHachiGain || 0) + 1;
    if (b.type === "sukunaTrue"){
      b.trueHitProg = (b.trueHitProg || 0) + 1; /* 捌 +1 层 */
      if (b.trueHitProg >= tuneOf(b.def, "hachiEvery", 2)){
        b.trueHitProg = 0;
        b.trueHachiPending = true; /* 零解结束后在时间触发里释放 */
      }
    } else {
      b.tenKaiHits = (b.tenKaiHits || 0) + 1; /* 十影捌 +1 层（每三次解命中释放捌的进度） */
      if (b.tenKaiHits >= tuneOf(b.def, "hachiEvery", 3)){
        b.tenKaiHits = 0;
        b.tenHachiPending = true; /* 零解结束后在时间触发里释放 */
      }
    }
  }
}
/* 零解：每 3 秒瞬移至敌方身旁，禁锢对手 1 秒，期间每 0.1 秒斩击一次、每次 2 点共 10 次总计 20 点；
   零解期间承伤总和不超过自身最大生命的五分之一（超过的部分不扣血、每次零解重新计算，见 dealDamage）；
   原身斩击回血翻倍（每斩回 2 血，见 healTrueSlash），十影版（鄂吐与魔虚罗都阵亡后解锁，
   触发/效果同原身）每斩回 1 血不翻倍，事件带 tenZero 标记结算。
   斩击特效为细的黑色直线与红色直线交错，像刀锋划过的细线（类似黑闪配色，但不是闪电、是斩击线）。
   一次零解最多叠 3 层领域层数、2 层捌层数（见 creditZeroKaiHit）；
   十影版零解的 10 次斩击每次另计入空间斩叠层（复制版不叠，见 11-update 零解事件结算）；
   整段可被格挡/屏障/人偶/液态金属挡下（挡下则不禁锢、不连斩）。 */
function startZeroKai(b, foe, bonus, tenZeroCopy){
  if (!b.alive || !foe.alive || S.phase !== "fight") return false;
  S.stats.zeroKai++;
  var tenZero = b.type === "sukunaTen" || !!tenZeroCopy; /* 十影零解（含乙骨复制的十影零解）：每斩回 1 血 */
  if (b.type === "sukunaTen" && bonus == null) S.stats.tenZero++;
  if (bonus == null && (b.type === "sukunaTrue" || b.type === "sukunaTen"))
    maybeCopySkill(b, b.type === "sukunaTen" ? "zeroKaiTen" : "zeroKai");
  sfx("teleport", 1.05); sfx("slash", 0.9);
  addParticles(b.x, b.y, 22, "#111827", 240, 0.45, 4.5);
  addParticles(b.x, b.y, 14, "#dc2626", 190, 0.4, 4);
  /* 瞬移到敌方身旁：落在敌方朝场内一侧，速度朝向敌方贴身 */
  var tpA = Math.atan2(ARENA/2 - foe.y, ARENA/2 - foe.x);
  if (!isFinite(tpA)) tpA = rand(0, Math.PI*2);
  b.x = clamp(foe.x + Math.cos(tpA)*(foe.r + b.r + 6), b.r, ARENA - b.r);
  b.y = clamp(foe.y + Math.sin(tpA)*(foe.r + b.r + 6), b.r, ARENA - b.r);
  b.vx = 0; b.vy = 0; /* 瞬移贴身后原地连斩，不再高速冲撞把被禁锢的对手撞走 */
  b.zeroDashUntil = 0;
  b.zeroKaiUntil = S.time + 1.05; /* 零解期间：原地连斩；除零解斩击封顶叠层外，其余攻击不计入捌计数 */
  b.stuckT = 0; b.stuckX = b.x; b.stuckY = b.y; b.stuckExc = 0;
  addText(b.x, b.y - b.r - 18, "零解", "#f87171", 18);
  addParticles(b.x, b.y, 28, "#dc2626", 280, 0.5, 5);
  addParticles(b.x, b.y, 16, "#111827", 200, 0.45, 4.5);
  if (!S.headless) S.waves.push({ x:b.x, y:b.y, r:12, maxR:92, life:0.38, maxLife:0.38, color:"#dc2626" });
  if (tryBlockSkill(foe, b) || tryGojoBarrier(foe, b) || tryDollBlock(foe, b) || tryYorozuBlock(foe, b))
    return true; /* 整段被挡下：不禁锢、不连斩，承伤上限与回血翻倍也不生效 */
  if (foe.type === "kashimo"){ /* 鹿紫云被动叠层整段零解只算 1 次：零解贴身连斩期间双方贴身碰撞，鹿紫云主撞+连击多段每段都会叠带电/连击/放电/幻兽进度，雪球滚起来一下叠很多层；窗口与连斩同长、每次零解重置，整段被挡下时不设置（见 claimKashimoZeroStack） */
    foe.zeroStackWindowUntil = S.time + 1.05; foe.zeroStackCredited = false;
  }
  b.zeroGuardUntil = S.time + 1.05; b.zeroGuardTaken = 0; /* 每次零解重新计算承伤 */
  b.zeroGuardCap = b.maxHp * tuneOf(b.def, "zeroGuardCapFrac", 0.2); /* 零解期间承伤总和上限 = 自身最大生命的五分之一（原身宿球原图 52 / 咒术交流会 156，乙骨复制按自身最大生命算）+ 回血翻倍，与连斩同窗口 */
  if (controlImmune(foe)) showImmune(foe);
  else if (!(foe.type === "hakari" && S.time < foe.jackpotUntil)){
    if (applyRoot(foe, tuneOf(b.def, "zeroBind", 1))){ /* 禁锢 1 秒：无法移动、可以正常释放技能 */
      foe.zeroBoundUntil = S.time + tuneOf(b.def, "zeroBind", 1);
      foe.vx = 0; foe.vy = 0; /* 立刻刹停，禁锢期间确实定在原地 */
      addText(foe.x, foe.y - foe.r - 22, "禁锢", "#f87171", 18);
      addParticles(foe.x, foe.y, 18, "#111827", 190, 0.45, 4.5);
      addParticles(foe.x, foe.y, 12, "#dc2626", 150, 0.4, 4);
    }
  }
  var zeroChargeState = { domain:0, hachi:0 }; /* 本次零解叠层计数：领域最多 3、捌最多 2 */
  for (var zi=0; zi<10; zi++)
    S.events.push({ at:S.time + 0.05 + zi*tuneOf(b.def, "zeroSlashEvery", 0.1), kind:"zeroKaiSlash",
                    source:b, foe:foe, idx:zi, copied: bonus != null, bonus: bonus,
                    tenZero: tenZero, chargeState: zeroChargeState });
  return true;
}
/* 新宿五条反转术式：技能命中回 3 血，茈命中回 5 血（被挡下不回） */
function shinjukuSkillHeal(b, amt){
  if (!b || b.type !== "gojoShinjuku" || !b.alive) return;
  S.stats.shinjukuHeal += Math.min(amt * cullingHealMul(), Math.max(0, b.maxHp - b.hp)); /* 按实际回复量统计（死灭回游翻倍） */
  heal(b, amt);
}
/* 新宿五条茈层数：苍/赫命中各 1 层，攒满触发茈（领域后只需 2 层） */
function shinjukuGainLayer(b){
  if (!b.alive || b.type !== "gojoShinjuku") return;
  b.energy = Math.min(b.muraNeed, b.energy + 1);
  addParticles(b.x, b.y, 12, "#c084fc", 150, 0.45, 4);
  if (b.energy >= b.muraNeed && b.ultWindup <= 0){
    b.ultWindup = 0.55;
    sfx("murasakiCharge"); addParticles(b.x, b.y, 24, "#c084fc", 180, 0.55, 4.5);
    addText(b.x, b.y - b.r - 18, "茈", "#d8b4fe", 19);
  }
}
/* 苍命中结算（新宿版）：攒 1 层茈 + 回 3 血 + 苍、轮换赫与近战赫的 CD 各减少 0.5 秒，每发只结算一次 */
function creditShinjukuAo(vortex, dealt){
  if (!vortex || !vortex.shinjuku || vortex.credited || dealt <= 0) return;
  vortex.credited = true;
  S.stats.shinjukuAoHit++;
  var src = vortex.source;
  if (src.alive){
    var cdCut = tuneOf(src.def, "aoHitCdCut", 0.5); /* 苍命中：苍、轮换赫（发射/手赫）与近战赫的 CD 各 -0.5 秒（最低到 0）；最大苍旋转中只缩短待读的苍 CD，旋转结束前不计时、也不能提前释放下一发苍 */
    src.aoT = Math.max(0, src.aoT - cdCut);
    src.akaT = Math.max(0, src.akaT - cdCut);
    src.shinjukuMeleeAkaT = Math.max(0, (src.shinjukuMeleeAkaT || 0) - cdCut); /* 近战赫同样受苍的减 CD：下一次 3 秒判定提前 0.5 秒 */
    shinjukuGainLayer(src);
    shinjukuSkillHeal(src, 3);
    registerShinjukuAoAkaHit(src, "ao"); /* 苍命中计入无限制茈并存入配对叠层：苍+赫共 15 次触发 */
  }
}
/* 最大苍吸附解除：被吸住的对手脱离旋转（手赫必定命中弹开 / 发射赫命中弹开 / 漩涡结束 / 特殊领域定身时调用）。
   markReleased 时同一发最大苍不再重新吸住他；脱离时保留切向速度（封顶 560）飞出去。 */
function releaseMaxAoCapture(vortex, markReleased){
  if (!vortex || !vortex.captured) return;
  var victim = vortex.captured;
  vortex.captured = null;
  if (markReleased) vortex.releasedUid = victim.uid;
  if (victim.maxAoVortex === vortex) victim.maxAoVortex = null;
  victim.pulled = false;
  if (victim.alive && S.phase === "fight"){
    var tangA = (vortex.orbitAngle || 0) + Math.PI/2;
    var tangSpd = Math.min(560, Math.abs((vortex.orbitSpeed || 2.9) * (vortex.orbitRadius || 150)));
    victim.vx = Math.cos(tangA) * tangSpd;
    victim.vy = Math.sin(tangA) * tangSpd;
  }
}
/* 苍/赫命中配对叠茈百分比（普通五条与新宿五条、所有地图）：一发苍命中加一发赫
   命中配成一对，永久叠 1 层，单边命中先存着等配对；每层让之后每发茈附加
   1% 敌方最大生命值伤害，叠加无上限、不消耗层数（打出茈时快照，见
   10-time-skills timeSkill_gojo；无限制茈同样吃，见 startUnlimitedMura）。
   新宿五条苍含普通苍/最大苍，赫含发射赫/手赫/近战赫/咒术逆转赫，每发只计
   一次（与无限制茈计数同一批命中点）；复制/反弹的苍赫不计。原来只有死灭
   回游普通五条有此机制，现扩到两版五条、所有地图；新宿五条每次苍/赫释放
   茈伤害 +3 的机制保留，与本百分比叠加。 */
function registerGojoMuraPctHit(source, kind){
  if (!source || !source.alive || S.phase !== "fight") return;
  if (source.type !== "gojo" && source.type !== "gojoShinjuku") return;
  if (kind === "ao") source.gojoAoHitBank = (source.gojoAoHitBank || 0) + 1;
  else if (kind === "aka") source.gojoAkaHitBank = (source.gojoAkaHitBank || 0) + 1;
  else return;
  while ((source.gojoAoHitBank || 0) > 0 && (source.gojoAkaHitBank || 0) > 0){
    source.gojoAoHitBank--; source.gojoAkaHitBank--;
    source.gojoMuraPctStacks = (source.gojoMuraPctStacks || 0) + 1;
    S.stats.gojoMuraPctStacksMax = Math.max(S.stats.gojoMuraPctStacksMax, source.gojoMuraPctStacks);
    addText(source.x, source.y - source.r - 30, "茈附加 +" + source.gojoMuraPctStacks + "%", "#d8b4fe", 14);
  }
}
/* 无限制茈计数：苍（普通/最大）与赫（发射/手赫/近战赫）每命中一次计 1，共 15 次后就绪；
   就绪后先待命，只在血量低于最大生命 30% 时触发，整场只能触发一次。
   同一命中先登记苍/赫配对叠茈百分比（所有地图、无上限，无限制茈用过后照常叠）。 */
function registerShinjukuAoAkaHit(b, kind){
  if (!b || b.type !== "gojoShinjuku" || !b.alive || S.phase !== "fight") return;
  registerGojoMuraPctHit(b, kind);
  S.stats.shinjukuAoAkaHitCount++;
  if (b.shinjukuUnlimitedUsed) return; /* 整场一次：用过后不再计数、不再触发 */
  var need = tuneOf(b.def, "unlimitedNeed", 15);
  var wasReady = !!b.shinjukuUnlimitedReady;
  b.shinjukuAoAkaHits = Math.min(need, (b.shinjukuAoAkaHits || 0) + 1);
  if (b.shinjukuAoAkaHits >= need){
    b.shinjukuUnlimitedReady = true;
    if (!maybeStartUnlimitedMura(b) && !wasReady){
      addText(b.x, b.y - b.r - 34, "无限制茈就绪·等血量<30%", "#e9d5ff", 17);
      addParticles(b.x, b.y, 30, "#ffffff", 260, 0.6, 5);
      addParticles(b.x, b.y, 24, "#c084fc", 300, 0.65, 5);
    }
  }
}
/* 无限制茈待命触发判定：满 15 次后血量不低于 30% 不触发；
   血量一旦跌破 30% 立刻触发（伤害结算里也会调用，见 06-combat），整场一次。 */
function maybeStartUnlimitedMura(b){
  if (!b || b.type !== "gojoShinjuku" || !b.alive || b.hp <= 0 || S.phase !== "fight") return false;
  if (!b.shinjukuUnlimitedReady || b.shinjukuUnlimitedUsed) return false;
  if (!hpBelow(b, tuneOf(b.def, "unlimitedHpFrac", 0.3))) return false; /* 严格低于 30%，正好 30% 不触发 */
  var foe = foeOf(b);
  if (!foe || !foe.alive) return false;
  b.shinjukuUnlimitedUsed = true; /* 先标记，防同帧多次伤害重复触发 */
  b.shinjukuUnlimitedReady = false;
  b.shinjukuAoAkaHits = 0;
  startUnlimitedMura(b, foe);
  return true;
}
/* 无限制茈：展开特殊领域 2 秒（敌方无法移动，其他效果与无量空处一致）。
   特效按确认样板全程约 3.5 秒、无任何文字：0~1.4 秒苍（蓝）/赫（红）两个小漩涡
   绕地图中心盘旋汇聚（带螺旋轨迹线）；1.4~2.0 秒融合成黑洞漩涡（纯黑核心为漩涡
   半径 0.65 倍、紫色吸积光环、四条锥形对数螺旋臂向内卷、碎片被吸入吞掉）；
   2.0 秒黑洞胀大释放、伤害在此时结算，2.0~3.0 秒紫/白光波一圈圈扩散、黑芯淡出、
   边缘压暗，3.0~3.5 秒余晖淡出（特效见 stepUnlimitedMuras 与 13-render-arena）。
   伤害 = 敌方最大生命值 20% 基础 + 触发时苍/赫释放累计加成（每释放一次 +3，
   例如敌方最大生命 200、释放 12 次为 40+36=76；咒术交流会敌方最大生命 600 时基础 120）
   + 苍/赫命中配对叠层百分比附加（每层 1% 敌方最大生命，与普通茈同一机制）；
   触发时快照，融合期间新释放/命中的苍/赫不再抬高这一发；不再额外吃领域 +50%。 */
function startUnlimitedMura(b, foe){
  if (!b.alive || !foe || !foe.alive || S.phase !== "fight") return;
  var dur = tuneOf(b.def, "unlimitedDomainDur", 2);
  S.stats.shinjukuUnlimited++;
  S.stats.shinjukuDomain++;
  b.shinjukuDomainUsed = true; /* 与原本领域一致：之后强化茈只需 2 层、范围巨大 */
  b.muraNeed = 2;
  b.muraHits = 0;
  if (!b.shinjukuDomainActive) b.shinjukuDomainDmg = 0;
  b.shinjukuDomainActive = true;
  b.shinjukuDomainUntil = S.time + dur; /* 期间受伤减半、结束按领域内伤害 50% 回血（见 hookShinjukuDomainEnd） */
  S.gojoDomain = { owner:b.side, until:S.time + dur, shinjuku:true, special:true };
  b.aoT = 0; b.akaT = 0; b.shinjukuMeleeAkaT = 0; /* 与原本领域一致：苍、赫与近战赫 CD 立刻刷新（近战赫下一帧判定，仍只认普通苍吸附） */
  S.stats.gojoCdRefresh++;
  /* 特殊领域定身/减速/禁用技能作用于全部敌方主球（1v1 只有一个，行为不变） */
  enemyMains(b.side).forEach(function(em){
    if (!em.alive) return;
    if (em.maxAoVortex) releaseMaxAoCapture(em.maxAoVortex, true);
    em.unlimitedRootUntil = S.time + dur; /* 特殊领域：敌方无法移动（免疫控制也挡不住） */
    em.akaBlastUntil = 0; em.akaBlastVx = 0; em.akaBlastVy = 0;
    em.vx = 0; em.vy = 0;
    if (controlImmune(em)) showImmune(em); /* 只免疫减速，无法移动与禁用技能照常 */
    else { em.domainSlowUntil = S.time + dur; em.domainSlowFactor = 0.2; }
    applySilence(em, dur); /* 禁用技能最高级，与原本领域一致 */
  });
  if (!S.unlimitedMuras) S.unlimitedMuras = [];
  var unlimitedDmgNow = foe.maxHp * tuneOf(b.def, "unlimitedDmgFrac", 0.2) + (b.shinjukuMuraBonus || 0)
    + foe.maxHp * (b.gojoMuraPctStacks || 0) * 0.01; /* 敌方最大生命 20%+苍/赫释放加成+配对叠层百分比附加，触发时快照 */
  S.unlimitedMuras.push({ source:b, foe:foe, start:S.time, sx:b.x, sy:b.y, boomed:false, dmg:unlimitedDmgNow, sizeMul:bossSkillSizeMul(b) }); /* 当 Boss 时无限制茈视觉尺寸×3（判定本就全图） */
  sfx("gojoDomain"); sfx("murasakiCharge");
  S.shake = Math.max(S.shake, 12);
  /* 特效不带任何文字（伤害数字由结算时的通用飘字显示） */
  addParticles(b.x, b.y, 44, "#38bdf8", 300, 0.65, 5);
  addParticles(b.x, b.y, 44, "#ef4444", 300, 0.65, 5);
  addParticles(b.x, b.y, 36, "#c084fc", 340, 0.75, 5.5);
  addParticles(ARENA/2, ARENA/2, 22, "#7c3aed", 190, 0.6, 4);
  addParticles(ARENA/2, ARENA/2, 16, "#4c1d95", 150, 0.55, 3.5);
  if (!S.headless){
    S.waves.push({ x:b.x, y:b.y, r:14, maxR:190, life:0.55, maxLife:0.55, color:"#a855f7" });
    S.waves.push({ x:ARENA/2, y:ARENA/2, r:10, maxR:120, life:0.6, maxLife:0.6, color:"#0ea5e9" });
  }
}
/* 无限制茈特效位置（更新粒子与渲染共用同一套时序，全程约 3.5 秒）：
   0~1.4 秒苍/赫两个小漩涡绕中心盘旋汇聚：轨道半径越转越小、角速度渐快；
   1.4~2.0 秒黑洞漩涡：半径长大、末段胀大，黑芯恒为漩涡半径的 0.65 倍；
   2.0 秒释放（伤害结算），2.0~3.0 秒紫/白光波扩散，3.0~3.5 秒余晖淡出。 */
function unlimitedOrbPositions(seq, age){
  var cx = ARENA/2, cy = ARENA/2;
  var sizeMul = seq.sizeMul || 1; /* 新宿五条当 Boss 时无限制茈尺寸×3 */
  var a0 = Math.atan2(seq.sy - cy, seq.sx - cx);
  if (age < 1.4){
    var k = Math.max(0, age) / 1.4;
    var e = k*k*(3 - 2*k); /* 平滑收拢 */
    var rad = ARENA*0.30*(1 - e) + ARENA*0.035*e;
    var ang = a0 + Math.pow(k, 1.25) * Math.PI * 5; /* 约两圈半，越转越快 */
    var orbR = clamp(ARENA*0.042, 15, 30) * (1 - 0.35*k) * sizeMul; /* 小漩涡，汇聚时再缩小 */
    return { phase:"spiral", k:k, ang:ang, rad:rad, orbR:orbR,
      ao:{ x:cx + Math.cos(ang)*rad, y:cy + Math.sin(ang)*rad },
      aka:{ x:cx - Math.cos(ang)*rad, y:cy - Math.sin(ang)*rad },
      core:{ x:cx, y:cy, r:orbR*0.6 + e*ARENA*0.03*sizeMul } };
  }
  if (age < 2.0){
    var hk = (age - 1.4) / 0.6;
    var he = 1 - Math.pow(1 - hk, 2);
    var holeR = ARENA*(0.085 + 0.09*he) * sizeMul;
    var swellK = clamp((hk - 0.72) / 0.28, 0, 1);
    holeR *= 1 + 0.14*swellK*swellK*(3 - 2*swellK); /* 释放前胀大 */
    return { phase:"hole", k:hk, holeR:holeR, blackR:holeR*0.65,
      spin:a0 + Math.PI*5 + hk*hk*Math.PI*1.7,
      ao:{ x:cx, y:cy }, aka:{ x:cx, y:cy },
      core:{ x:cx, y:cy, r:holeR } };
  }
  var bk = Math.min(1, Math.max(0, (age - 2.0) / 1.0));
  var be = 1 - Math.pow(1 - bk, 3);
  var maxHoleR = ARENA*0.175*1.14 * sizeMul;
  return { phase:"boom", boomK:bk, holeR:maxHoleR, blackR:maxHoleR*0.65,
    ao:{ x:cx, y:cy }, aka:{ x:cx, y:cy },
    core:{ x:cx, y:cy, r:maxHoleR + be*(ARENA*0.85 - maxHoleR) } };
}
function stepUnlimitedMuras(dt){
  if (!S.unlimitedMuras || !S.unlimitedMuras.length) return true;
  for (var ui=S.unlimitedMuras.length-1; ui>=0; ui--){
    var seq = S.unlimitedMuras[ui], src = seq.source;
    var age = S.time - seq.start;
    if (!src.alive || age > 3.5){ S.unlimitedMuras.splice(ui,1); continue; } /* 样板全程约 3.5 秒：汇聚 1.4 + 黑洞 0.6 + 光波 1.0 + 余晖 0.5 */
    var pos = unlimitedOrbPositions(seq, age);
    if (!S.headless && age < 2.0){
      if (pos.phase === "spiral"){
        /* 小漩涡拖尾粒子（小而密，螺旋轨迹线由渲染层按历史位置画） */
        S.particles.push({ x:pos.ao.x + rand(-5,5), y:pos.ao.y + rand(-5,5), vx:rand(-30,30), vy:rand(-30,30),
          life:0.45, maxLife:0.45, color:rng() < 0.5 ? "#38bdf8" : "#1d4ed8", size:rand(2.2,4.2) });
        S.particles.push({ x:pos.aka.x + rand(-5,5), y:pos.aka.y + rand(-5,5), vx:rand(-30,30), vy:rand(-30,30),
          life:0.45, maxLife:0.45, color:rng() < 0.5 ? "#ef4444" : "#991b1b", size:rand(2.2,4.2) });
      } else if (pos.phase === "hole" && rng() < 0.95){
        /* 碎片被吸着绕洞转、往里掉（渲染层另有确定性碎片被吞） */
        var pa = rng()*Math.PI*2, pr = pos.holeR + rand(12, ARENA*0.11);
        var inward = rand(170, 280), tangent = rand(150, 240);
        S.particles.push({ x:ARENA/2 + Math.cos(pa)*pr, y:ARENA/2 + Math.sin(pa)*pr,
          vx:-Math.cos(pa)*inward - Math.sin(pa)*tangent,
          vy:-Math.sin(pa)*inward + Math.cos(pa)*tangent,
          life:0.5, maxLife:0.5,
          color:rng() < 0.55 ? "#a855f7" : (rng() < 0.6 ? "#7c3aed" : (rng() < 0.5 ? "#38bdf8" : "#ef4444")),
          size:rand(2.2,4.6) });
      }
    }
    if (!seq.boomed && age >= 2.0){ /* 黑洞胀大后释放：伤害在 2.0 秒结算（金额不变） */
      seq.boomed = true;
      sfx("murasakiHit");
      S.shake = Math.max(S.shake, 30); /* 黑洞释放：紫/白光波扩散（无闪电、无文字，渲染层画光波环） */
      addParticles(ARENA/2, ARENA/2, 90, "#7c3aed", 640, 0.95, 6);
      addParticles(ARENA/2, ARENA/2, 60, "#a855f7", 560, 0.9, 5.5);
      addParticles(ARENA/2, ARENA/2, 44, "#ffffff", 700, 0.75, 4);
      addParticles(ARENA/2, ARENA/2, 36, "#4c1d95", 460, 0.9, 5.5);
      if (!S.headless){
        /* 紫/白交替的光波环向外扩散（渲染层再画五道错开的光波环） */
        S.waves.push({ x:ARENA/2, y:ARENA/2, r:pos.blackR, maxR:ARENA*1.05, life:1.0, maxLife:1.0, color:"#a855f7" });
        S.waves.push({ x:ARENA/2, y:ARENA/2, r:pos.blackR*0.8, maxR:ARENA*0.92, life:0.92, maxLife:0.92, color:"#ffffff" });
        S.waves.push({ x:ARENA/2, y:ARENA/2, r:pos.blackR*0.6, maxR:ARENA*0.8, life:0.85, maxLife:0.85, color:"#7c3aed" });
      }
      /* 扩散爆炸：全部敌方主球与召唤物各结算一次。伤害按每个目标自己的最大生命
         20%+苍/赫释放加成+配对叠层百分比算（1v1 与触发时快照一致）；
         新宿单次对单个对手的总伤害封顶对手最大生命 40%（主球封顶，召唤物照常） */
      var targets = [];
      enemyMains(src.side).forEach(function(em){ if (em.alive) targets.push(em); });
      if (!targets.length){
        var contFoe = targetOfSide(1 - src.side, ARENA/2, ARENA/2);
        if (contFoe && contFoe.alive) targets.push(contFoe);
      }
      var mainUids = {};
      targets.forEach(function(t){ mainUids[t.uid] = true; });
      S.clones.forEach(function(c){
        if (c.alive && c.side !== src.side && !mainUids[c.uid] &&
            Math.hypot(c.x - ARENA/2, c.y - ARENA/2) < ARENA*0.82) targets.push(c);
      });
      var mainDealt = 0;
      for (var uti=0; uti<targets.length; uti++){
        var uTarget = targets[uti];
        var uDmg = uTarget.maxHp * (tuneOf(src.def, "unlimitedDmgFrac", 0.2) +
                   (src.gojoMuraPctStacks || 0) * 0.01) + (src.shinjukuMuraBonus || 0);
        var uDealt = dealDamage(uTarget, uDmg, src,
          { skill:true, noCount:true, color:"#c084fc", big:true, textSize:32, quiet:uTarget.isClone,
            capMaxHpFrac: (isBossMap() && !uTarget.isClone) ? 0.4 : 0 });
        if (!uTarget.isClone && uDealt > mainDealt) mainDealt = uDealt;
        if (S.phase !== "fight") return false;
      }
      if (mainDealt > 0){
        S.stats.shinjukuUnlimitedHit++;
        shinjukuSkillHeal(src, 5); /* 茈命中回 5 血 */
      }
    }
  }
  return true;
}
/* 新宿赫命中弹飞（发射赫/手赫/近战赫共用）：沿远离释放者的方向恒速弹开到地图另一侧，
   撞墙追加 6 血（wallBonus 在 onMainWallHit 结算）；15 层直哉免疫位移、特殊领域定身时不弹飞。
   调用前须确认伤害已实际打中（dealt > 0），被屏障/格挡挡下不弹飞也不挂撞墙追加。 */
function shinjukuAkaBlast(b, foe, blastImmune, label){
  foe.wallBonusUntil = S.time + 1.3;
  foe.wallBonusDmg = 6;
  foe.wallBonusSource = b;
  if (!foe.alive || foe.hp <= 0 || blastImmune || S.time < (foe.unlimitedRootUntil || 0)) return false;
  var dx = foe.x - b.x, dy = foe.y - b.y, dist = Math.hypot(dx, dy);
  if (dist < 1){ dx = foe.vx || b.vx || 1; dy = foe.vy || b.vy || 0; dist = Math.hypot(dx, dy) || 1; }
  var blastSpd = tuneOf(b.def, "akaBlastSpeed", 1050);
  foe.akaBlastVx = dx/dist * blastSpd;
  foe.akaBlastVy = dy/dist * blastSpd;
  var blastTx = foe.akaBlastVx > 0 ? (ARENA - foe.r - foe.x) / foe.akaBlastVx
              : (foe.akaBlastVx < 0 ? (foe.r - foe.x) / foe.akaBlastVx : 9);
  var blastTy = foe.akaBlastVy > 0 ? (ARENA - foe.r - foe.y) / foe.akaBlastVy
              : (foe.akaBlastVy < 0 ? (foe.r - foe.y) / foe.akaBlastVy : 9);
  var blastDur = clamp(Math.min(blastTx, blastTy) + 0.08, 0.12, 0.95);
  foe.akaBlastUntil = S.time + blastDur;
  foe.vx = foe.akaBlastVx; foe.vy = foe.akaBlastVy;
  applyKnock(foe, blastDur); /* 弹飞期间无法释放技能/主动移动（免疫控制者不吃打断） */
  S.stats.shinjukuAkaBlast++;
  S.shake = Math.max(S.shake, 9);
  if (label) addText(foe.x, foe.y - foe.r - 20, label, "#f87171", 18);
  return true;
}
/* 咒术逆转赫命中回血：额外回 10 血（发射/手赫/近战赫、复制版同样回；技能命中回 3 血另算） */
function shinjukuReverseAkaHeal(b){
  if (!b.alive || S.phase !== "fight") return;
  S.stats.akaReverseHeal += Math.min(tuneOf(b.def, "reverseAkaHeal", 10) * cullingHealMul(), Math.max(0, b.maxHp - b.hp));
  addText(b.x, b.y - b.r - 38, "反转回血", "#4ade80", 16);
  heal(b, tuneOf(b.def, "reverseAkaHeal", 10));
}
/* 手赫（赫轮换形态二）：红色圆圈把五条悟包裹住，0.2 秒后扩大一点接着爆炸。
   爆炸范围内敌方受 12 伤害并被击退弹开到对侧（撞墙追加 6 血）；
   爆炸瞬间敌方正被最大苍吸住则必定炸到、不受距离影响。乙骨复制手赫走同一套字段。 */
function startHandAka(b, reverseAka, copied, dmg, bonus){
  if (b.handAkaUntil && S.time < b.handAkaUntil && !detonateHandAka(b)) return false; /* 上一发还没炸就又释放：先引爆上一发，不吞技能 */
  b.handAkaUntil = S.time + tuneOf(b.def, "handAkaDelay", 0.2);
  b.handAkaReverse = !!reverseAka;
  b.handAkaCopied = !!copied;
  b.handAkaDmg = dmg || tuneOf(b.def, "akaDmg", 12);
  b.handAkaBonus = bonus != null ? bonus : null;
  if (!copied) S.stats.shinjukuHandAka++;
  sfx("akaCast");
  addText(b.x, b.y - b.r - 20, reverseAka ? "咒术逆转·手赫" : "手赫", "#f87171", 19);
  addParticles(b.x, b.y, 30, "#ef4444", 220, 0.45, 5);
  addParticles(b.x, b.y, 16, "#fca5a5", 150, 0.4, 4);
  if (reverseAka) addParticles(b.x, b.y, 20, "#4ade80", 180, 0.5, 4.5);
  if (!S.headless) S.waves.push({ x:b.x, y:b.y, r:b.r + 6, maxR:b.r + 26, life:0.2, maxLife:0.2, color:"#ef4444" });
  return S.phase === "fight";
}
function detonateHandAka(b){
  var reverseAka = !!b.handAkaReverse, copied = !!b.handAkaCopied;
  var dmg = b.handAkaDmg || tuneOf(b.def, "akaDmg", 12);
  var bonus = b.handAkaBonus;
  b.handAkaUntil = 0; b.handAkaReverse = false; b.handAkaCopied = false; b.handAkaDmg = 0; b.handAkaBonus = null;
  if (!b.alive || S.phase !== "fight") return S.phase === "fight";
  var foe = foeOf(b);
  var radius = tuneOf(b.def, "handAkaRadius", 76);
  /* 被最大苍吸住必定炸到：爆炸瞬间查吸附状态（最大苍须是释放者自己的） */
  var capVortex = null;
  if (foe.alive && foe.maxAoVortex && foe.maxAoVortex.captured === foe && foe.maxAoVortex.source === b)
    capVortex = foe.maxAoVortex;
  else if (foe.alive)
    for (var vi=0; vi<S.vortexes.length; vi++){
      var vv = S.vortexes[vi];
      if (vv.maxAo && vv.captured === foe && vv.source === b){ capVortex = vv; break; }
    }
  sfx("akaHit");
  S.shake = Math.max(S.shake, 9);
  addText(b.x, b.y - b.r - 22, capVortex ? "手赫·必定命中" : "手赫·爆炸", "#f87171", 19);
  addParticles(b.x, b.y, 52, "#ef4444", 380, 0.55, 5.5);
  addParticles(b.x, b.y, 28, "#fca5a5", 260, 0.5, 4.5);
  if (reverseAka) addParticles(b.x, b.y, 24, "#4ade80", 220, 0.55, 4.5);
  if (!S.headless){
    S.waves.push({ x:b.x, y:b.y, r:b.r + 16, maxR:radius + 22, life:0.42, maxLife:0.42, color:"#ef4444" });
    S.waves.push({ x:b.x, y:b.y, r:b.r + 8, maxR:radius - 6, life:0.34, maxLife:0.34, color:"#fca5a5" });
  }
  var targets = [];
  if (foe.alive && (capVortex || Math.hypot(foe.x - b.x, foe.y - b.y) < radius + foe.r*0.4))
    targets.push(foe);
  S.clones.forEach(function(c){
    if (c.alive && c.side !== b.side && Math.hypot(c.x - b.x, c.y - b.y) < radius + c.r*0.4)
      targets.push(c);
  });
  if (capVortex) releaseMaxAoCapture(capVortex, true); /* 弹开前先脱离最大苍吸附，同一发最大苍不再吸回 */
  var mainDealt = 0, anyDealt = 0;
  for (var ti=0; ti<targets.length; ti++){
    var target = targets[ti];
    var blastImmune = naoyaImmune(target); /* 命中前判定 15 层直哉免疫弹飞 */
    var td = Math.hypot(target.x - b.x, target.y - b.y) || 1;
    var dealt = dealDamage(target, dmg, b,
      { skill:true, noCount:copied, bonus:bonus, color:"#f87171",
        kx:(target.x - b.x)/td, ky:(target.y - b.y)/td, kpow:800, quiet:target.isClone });
    if (dealt > 0){
      anyDealt += dealt;
      if (target.uid === foe.uid) mainDealt = dealt;
      addParticles(target.x, target.y, 30, "#ef4444", 320, 0.5, 5);
      shinjukuAkaBlast(b, target, blastImmune, target.isClone ? null : "手赫·弹飞");
    }
    if (S.phase !== "fight") return false;
  }
  if (anyDealt > 0 && reverseAka) shinjukuReverseAkaHeal(b);
  if (mainDealt > 0 && !copied && b.type === "gojoShinjuku"){
    S.stats.shinjukuHandAkaHit++;
    shinjukuGainLayer(b); /* 手赫命中攒 1 层茈 */
    shinjukuSkillHeal(b, 3); /* 反转术式回 3 血 */
    registerShinjukuAoAkaHit(b, "aka"); /* 手赫命中计入无限制茈并存入配对叠层 */
  }
  return S.phase === "fight";
}
/* 手赫蓄爆步进：红圈包裹 0.2 秒后爆炸（在苍漩涡步进之后调用，最大苍吸附状态为本帧最新） */
function stepHandAkas(){
  for (var i=0; i<S.balls.length; i++){
    var b = S.balls[i];
    if (b.handAkaUntil && S.time >= b.handAkaUntil && !detonateHandAka(b)) return false;
  }
  return true;
}
/* 近战赫判定：只有普通苍正在把敌人吸住时才触发，最大苍吸住敌人时不触发。
   普通苍 = 释放者自己的非环绕漩涡、敌方在其吸附范围内且未免疫吸附。 */
function shinjukuOrdinaryAoHolding(b, foe){
  if (!foe || !foe.alive || controlImmune(foe)) return null;
  if (S.time < foe.escapeUntil || S.time < (foe.unlimitedRootUntil || 0)) return null;
  for (var i=0; i<S.vortexes.length; i++){
    var v = S.vortexes[i];
    if (v.source !== b || v.maxAo || v.orbit || v.t <= 0) continue; /* 最大苍不触发近战赫 */
    if (v.releasedUid === foe.uid) continue;
    if (Math.hypot(v.x - foe.x, v.y - foe.y) < (v.range || 300)) return v;
  }
  return null;
}
/* 近战赫（额外的一个赫）：每 3 秒判定一次，普通苍吸住敌人时瞬移到敌方身后释放，
   12 伤害并把敌人弹开到地图另一侧（撞墙追加 6 血）；每第 2 发为咒术逆转·近战赫。
   乙骨复制近战赫同样瞬移身后释放（不攒层/不计无限制茈）。 */
function castShinjukuMeleeAka(b, foe, vortex, reverseAka, copied, dmg, bonus){
  if (!copied){ S.stats.shinjukuMeleeAka++; S.stats.shinjukuCloseAka++; }
  var blastImmune = naoyaImmune(foe); /* 命中前判定 15 层直哉免疫弹飞 */
  var fSpd = Math.hypot(foe.vx, foe.vy);
  var fx, fy;
  if (fSpd > 30){ fx = foe.vx/fSpd; fy = foe.vy/fSpd; }
  else {
    var fd = Math.hypot(foe.x - b.x, foe.y - b.y) || 1;
    fx = (foe.x - b.x)/fd; fy = (foe.y - b.y)/fd;
  }
  addParticles(b.x, b.y, 30, "#67e8f9", 260, 0.5, 5);
  addParticles(b.x, b.y, 18, "#ef4444", 220, 0.45, 4.5);
  if (!S.headless) S.waves.push({ x:b.x, y:b.y, r:10, maxR:84, life:0.4, maxLife:0.4, color:"#67e8f9" });
  b.x = clamp(foe.x - fx*(foe.r + b.r + 10), b.r, ARENA - b.r);
  b.y = clamp(foe.y - fy*(foe.r + b.r + 10), b.r, ARENA - b.r);
  b.vx = fx * b.speedBase; b.vy = fy * b.speedBase;
  b.stuckT = 0; b.stuckX = b.x; b.stuckY = b.y; b.stuckExc = 0;
  sfx("teleport"); sfx("akaCast"); sfx("akaHit");
  addText(b.x, b.y - b.r - 20, reverseAka ? "咒术逆转·近战赫" : "近战赫", "#f87171", 19);
  addParticles(b.x, b.y, 34, "#ef4444", 320, 0.55, 5.5);
  if (reverseAka){ /* 咒术逆转·近战赫：绿色回血光环，命中额外回 10 血 + 技能命中回 3 血 */
    addParticles(b.x, b.y, 30, "#4ade80", 240, 0.6, 5);
    if (!S.headless) S.waves.push({ x:b.x, y:b.y, r:10, maxR:96, life:0.45, maxLife:0.45, color:"#4ade80" });
  }
  addParticles(foe.x, foe.y, 42, "#ef4444", 360, 0.55, 5.5);
  addParticles(foe.x, foe.y, 20, "#fca5a5", 240, 0.5, 4.5);
  if (!S.headless){
    S.waves.push({ x:foe.x, y:foe.y, r:12, maxR:126, life:0.45, maxLife:0.45, color:"#ef4444" });
    S.bolts.push({ x1:b.x, y1:b.y, x2:foe.x + fx*70, y2:foe.y + fy*70,
      t:0.28, maxT:0.28, color:"#f87171", width:5, glow:"#ef4444" });
  }
  if (vortex){
    if (vortex.maxAo) releaseMaxAoCapture(vortex, true);
    else vortex.releasedUid = foe.uid; /* 弹开后同一发普通苍不再把敌人吸回来 */
    if (foe.pulledVortex === vortex) foe.pulled = false;
  }
  var bd = Math.hypot(foe.x - b.x, foe.y - b.y) || 1;
  var dealt = dealDamage(foe, dmg || tuneOf(b.def, "akaDmg", 12), b,
    { skill:true, noCount:!!copied, bonus:bonus != null ? bonus : null, color:"#f87171",
      kx:(foe.x - b.x)/bd, ky:(foe.y - b.y)/bd, kpow:800 });
  if (dealt > 0 && S.phase === "fight"){
    if (reverseAka) shinjukuReverseAkaHeal(b);
    shinjukuAkaBlast(b, foe, blastImmune, "近战赫·弹飞");
    if (!copied && b.type === "gojoShinjuku"){
      S.stats.shinjukuMeleeAkaHit++;
      shinjukuGainLayer(b); /* 近战赫命中攒 1 层茈 */
      shinjukuSkillHeal(b, 3); /* 反转术式回 3 血 */
      registerShinjukuAoAkaHit(b, "aka"); /* 近战赫命中计入无限制茈并存入配对叠层 */
    }
  }
  return S.phase === "fight";
}
/* 小型茈：只有普通五条保留——苍与赫在 0.8 秒内先后命中对手时，
   在苍的位置出现小型茈爆炸、造成 8 血（同一对苍赫只触发一次，触发后两边计时都清掉；
   复制/反弹的苍赫不触发）。新宿五条的小型茈已删除，苍赫先后命中不再爆炸。
   苍命中指苍的撞击/结束伤害实际打中，赫命中指赫弹道实际打中。 */
function miniMuraBoom(source, foe, x, y){
  S.stats.miniMura++;
  sfx("murasakiHit", 0.7); sfx("zap", 0.8);
  S.shake = Math.max(S.shake, 8);
  addText(x, y - 30, "小型茈", "#d8b4fe", 19);
  addParticles(x, y, 44, "#c084fc", 330, 0.6, 5.5);
  addParticles(x, y, 24, "#e9d5ff", 240, 0.5, 4.5);
  addParticles(x, y, 16, "#7c3aed", 420, 0.5, 5);
  if (!S.headless){
    S.waves.push({ x:x, y:y, r:10, maxR:104, life:0.45, maxLife:0.45, color:"#a855f7" });
    for (var mbi=0; mbi<6; mbi++){
      var mba = mbi * Math.PI*2/6 + rand(0, 0.6);
      S.bolts.push({ x1:x, y1:y, x2:x + Math.cos(mba)*rand(55, 105), y2:y + Math.sin(mba)*rand(55, 105),
        t:0.26, maxT:0.26, color:mbi % 2 ? "#a855f7" : "#e9d5ff", width:3.2, glow:"#a855f7" });
    }
  }
  dealDamage(foe, tuneOf(source.def, "miniMuraDmg", 8), source, { skill:true, noCount:true, unblockable:true, ignoreShield:true,
    color:"#c084fc", big:true }); /* 小型茈爆炸：普通五条 8 血，不再叠能量/层数（新宿五条已删除） */
}
function registerAoAkaHit(source, foe, kind, x, y, vortex){
  if (!source || !foe || !source.alive || !foe.alive || S.phase !== "fight") return;
  if (source.type !== "gojo") return; /* 新宿五条小型茈已删除：只有普通五条苍赫先后命中触发 */
  if (kind === "ao" && vortex && vortex.comboCredited) return; /* 同一发苍只算一次命中 */
  registerGojoMuraPctHit(source, kind); /* 苍/赫配对叠茈百分比：所有地图（新宿五条走 registerShinjukuAoAkaHit 同一 helper） */
  if (kind === "ao"){
    if (vortex) vortex.comboCredited = true;
    if (S.time - (source.lastAkaHitT == null ? -9 : source.lastAkaHitT) <= 0.8){
      source.lastAkaHitT = -9; source.lastAoHitT = -9;
      miniMuraBoom(source, foe, x, y); /* 在苍的位置爆炸 */
    } else {
      source.lastAoHitT = S.time; source.lastAoHitX = x; source.lastAoHitY = y;
    }
  } else if (kind === "aka"){
    if (S.time - (source.lastAoHitT == null ? -9 : source.lastAoHitT) <= 0.8){
      var aoX = source.lastAoHitX, aoY = source.lastAoHitY;
      source.lastAoHitT = -9; source.lastAkaHitT = -9;
      miniMuraBoom(source, foe, aoX, aoY); /* 在苍的位置爆炸 */
    } else {
      source.lastAkaHitT = S.time;
    }
  }
}
/* 普通宿球灼烧三道高速斩击（所有地图，只限普通宿傩；原身与十影没有这个联动）：
   斩击命中带火焰箭灼烧的对手时，扇形发射三道高速斩击弹道，飞行速度 620、
   三道合计 8 点伤害。每道命中第一个敌方单位结算并消失，但可穿透建筑：
   三道共用一份 buildingHitIds，合计对每栋穿过的建筑造成其最大生命值
   四分之一伤害、同一栋楼只结算一次（结算见 05b-buildings
   projectileBuildingStep）。命中回血与原斩击一致：每道回 1 血，复制版同样回，
   被乌鹭反弹后不给反弹者回血（结算见 11-update 的 slashWave 分支）。 */
function fireBurnTripleSlash(b, foe, bonus){
  if (!b.alive || !foe.alive || S.phase !== "fight") return;
  S.stats.sukunaBurnTriple++;
  sfx("slash", 1.25);
  var spd = tuneOf(b.def, "burnTripleSpeed", 620);
  var totalDmg = tuneOf(b.def, "burnTripleDmg", 8);
  var baseAng = aimAngle(b, foe, spd);
  S.shake = Math.max(S.shake, 5);
  addText(b.x, b.y - b.r - 22, "三道斩击", "#f8fafc", 18);
  addParticles(b.x, b.y, 22, "#ffffff", 260, 0.45, 4.5);
  addParticles(b.x, b.y, 12, "#e2e8f0", 200, 0.4, 4);
  addParticles(b.x, b.y, 8, "#bae6fd", 180, 0.4, 3.8);
  var buildingHitIds = {}; /* 三道共用：同一栋楼只扣一次四分之一 */
  [-0.04, 0, 0.04].forEach(function(off){ /* 三道间隔收紧：扇形半角 0.09→0.04 弧度，三道挨得更近 */
    var ang = baseAng + off;
    S.projectiles.push({
      kind:"slashWave", owner:b.side, source:b, copied: bonus != null, burnSlash:true,
      castBonus: bonus != null ? bonus : sourceBonus(b),
      x: b.x + Math.cos(ang)*(b.r + 8),
      y: b.y + Math.sin(ang)*(b.r + 8),
      vx: Math.cos(ang)*spd, vy: Math.sin(ang)*spd,
      r: 10, dmg: totalDmg / 3, life: 1.8, hitIds:{},
      pierceBuilding:true, buildingDamageFrac: 0.25, buildingHitIds: buildingHitIds
    });
  });
}
/* 三道高速斩击命中回血：每道命中回 1 血（死灭回游回血翻倍照常，复制版同样回）；
   被乌鹭反弹后不回。 */
function healBurnTripleSlash(p){
  if (p.reflected || !p.source || !p.source.alive) return;
  healSlash(p.source);
}
/* 火焰箭灼烧联动：灼烧期间首次被普通宿球本人斩击命中触发三道高速斩击
   （每发火焰箭只触发一次；只消耗触发，灼烧本身继续按每秒 1 点结算到 8 秒；
   联动弹道本身命中不连锁触发，召唤物斩击与普通撞击不触发）。
   原身与十影没有这个联动，命中带灼烧的对手不发射高速斩击弹道。 */
function maybeBurnSlash(source, target, dealt){
  if (dealt <= 0 || !source || source.isClone || source.type !== "sukuna" || !source.alive) return;
  if (!target || !target.alive || target.isClone || target.side === source.side) return;
  if (S.phase !== "fight" || S.time >= (target.sukunaBurnUntil || 0)) return;
  if (!target.sukunaBurnSlashReady || target.sukunaBurnSource !== source) return;
  target.sukunaBurnSlashReady = false;
  maybeCopySkill(source, "burnTripleSlash");
  fireBurnTripleSlash(source, target);
}

/* ================= 各角色技能 ================= */
function aimAngle(from, to, spd){
  var dx = to.x - from.x, dy = to.y - from.y;
  var dist = Math.hypot(dx, dy);
  var t = dist / spd * 0.72;
  var sf = canMove(to) ? 1 : 0; /* 禁锢/击退/眩晕时不预判移动 */
  return Math.atan2(to.y + to.vy*t*sf - from.y, to.x + to.vx*t*sf - from.x) + rand(-0.06, 0.06);
}
function fireProjectile(owner, kind, ang, spd, dmg, r, bonusOverride, copyExtra){
  if (bonusOverride == null &&
      (kind === "aka" || kind === "murasaki" || kind === "arrow" || kind === "sword"))
    maybeCopySkill(owner, kind, dmg, copyExtra);
  /* 死灭回游普通宿球火焰箭：射程翻倍（存活 2.4 秒→4.8 秒、速度不变）、穿建筑
     （不扣楼血、能打到楼后敌人），且整个火焰箭弹道大小增加到两倍
     （判定半径 r 9→18、绘制同步放大两倍，bigArrow 标记）；
     原身火焰箭与乙骨复制火焰箭不带。 */
  var cullingSukunaArrow = kind === "arrow" && owner.type === "sukuna" &&
    bonusOverride == null && isCullingMap();
  /* 新宿原身宿傩当 Boss 时火焰箭尺寸×3（判定半径与绘制同步，伤害、CD 不变）；
     非 Boss 原身、普通宿球、乙骨复制火焰箭不带 */
  var bossArrow = kind === "arrow" && owner.type === "sukunaTrue" &&
    bonusOverride == null && !!owner.isBoss;
  var proj = {
    kind:kind, owner:owner.side, source:owner, copied: bonusOverride != null,
    castBonus: bonusOverride != null ? bonusOverride : sourceBonus(owner),
    x: owner.x + Math.cos(ang)*(owner.r+8), y: owner.y + Math.sin(ang)*(owner.r+8),
    vx: Math.cos(ang)*spd, vy: Math.sin(ang)*spd, r:r, dmg:dmg,
    life:cullingSukunaArrow ? 4.8 : 2.4, hitIds:{},
    pierceBuilding:cullingSukunaArrow, bigArrow:cullingSukunaArrow, bossArrow:bossArrow,
    shinjuku: owner.type === "gojoShinjuku" && bonusOverride == null,
    muraLightning: kind === "murasaki" && bonusOverride == null &&
      (owner.type === "gojo" || owner.type === "gojoShinjuku"), /* 普通五条茈特效与新宿一样：紫色闪电拖尾 */
    muraPierceBuilding: kind === "murasaki" && bonusOverride == null &&
      (owner.type === "gojo" || owner.type === "gojoShinjuku"),
    /* 两版五条悟的茈可直接穿过死灭回游建筑：穿过时对每栋楼造成其最大生命值三分之一的伤害
       （楼 120 耐久即 40 点），穿过后继续飞行、打中敌人正常结算；乙骨复制的茈不带此效果。
       结算见 05b-buildings projectileBuildingStep，同一发茈对同一栋楼只扣一次。 */
    trueArrow: owner.type === "sukunaTrue" && kind === "arrow" && bonusOverride == null,
    /* 死灭回游/新宿普通五条赫：墙壁/建筑弹射、每次弹射速度 +20%（封顶防卡墙角，见 05b；复制赫不带；反弹赫保留原技能弹射） */
    akaBounce: kind === "aka" && owner.type === "gojo" && bonusOverride == null && isCullingMap(),
    bounces: 0
  };
  if (proj.bigArrow) proj.r = r * 2; /* 火焰箭弹道变粗变大两倍：判定半径同步翻倍 */
  if (proj.bossArrow) proj.r = r * 3; /* Boss 火焰箭判定半径三倍 */
  if (proj.akaBounce) proj.life = 6; /* 弹射赫存活更久，能在墙与楼之间来回弹到命中为止 */
  S.projectiles.push(proj);
  return proj;
}
function gojoGainEnergy(b){
  b.energy = Math.min(4, b.energy + 1);
  if (b.energy >= 4 && b.ultWindup <= 0){
    b.ultWindup = 0.55;
    sfx("murasakiCharge"); addParticles(b.x, b.y, 18, "#c084fc", 150, 0.5, 4);
  }
}
function sukunaGainEnergy(b){
  if (b.domainT > 0) return; /* 御厨子展开期间不能给领域积攒能量（解/火焰箭命中都不攒） */
  b.energy = Math.min(5, b.energy + 1);
  if (b.energy >= 5 && b.domainWindup <= 0 && b.domainT <= 0){
    b.domainWindup = 0.8;
    sfx("domainCharge");
  }
}
/* 普通宿球解命中减 CD：解 CD -0.1 秒（原始 2 秒、最多减到 0.7 秒）；
   领域外的解命中让火焰箭当前 CD -0.7 秒（原 -0.5 秒再加 -0.2 秒）；
   领域斩击也算解、照常减解 CD（每场领域最多触发 4 次），也减少火焰箭 CD，
   但每场领域总共最多减少 0.2 秒（domainArrowCdCutUsed 记本场已减量，领域展开时清零） */
function sukunaKaiHitReduce(b, inDomain){
  if (!b || b.type !== "sukuna" || !b.alive) return;
  if (inDomain){
    var arrowCutCap = tuneOf(b.def, "domainArrowCdCutCap", 0.2);
    var arrowCutUsed = b.domainArrowCdCutUsed || 0;
    var arrowCut = Math.min(tuneOf(b.def, "arrowCdCut", 0.7),
                            Math.max(0, arrowCutCap - arrowCutUsed),
                            Math.max(0, b.arrowT || 0));
    if (arrowCut > 0){
      b.arrowT -= arrowCut;
      b.domainArrowCdCutUsed = arrowCutUsed + arrowCut; /* 本场领域累计减火焰箭 CD，封顶 0.2 秒 */
    }
    if ((b.domainKaiCdHits || 0) >= tuneOf(b.def, "domainKaiCdCap", 4)) return; /* 领域期间最多触发四次减解 CD */
    b.domainKaiCdHits = (b.domainKaiCdHits || 0) + 1;
  }
  /* 死灭回游：普通宿球解的最短 CD 改为 0.5 秒（基础值下限，实际再吃本图 ×1.3） */
  var kaiCdMin = isCullingMap() ? 0.5 : b.def.tune.kaiCdMin;
  b.sukunaKaiCd = Math.max(kaiCdMin, (b.sukunaKaiCd == null ? b.def.tune.kaiCd : b.sukunaKaiCd) - 0.1);
  if (!inDomain)
    b.arrowT = Math.max(0, b.arrowT - tuneOf(b.def, "arrowCdCut", 0.7)); /* 领域外解每命中一次，火焰箭当前 CD 减少 0.7 秒 */
  S.stats.sukunaKaiCdReduce++;
  addParticles(b.x, b.y, 8, "#f9a8d4", 140, 0.4, 3.5);
}
/* 真人分身分级：1 最小（血 15.3/半径本体 52%/撞击 1）、2 分身（血 51/半径 72%/撞击 2）、
   3 本体大小（血 51/半径与本体一样/撞击 2）、4 融合大分身（血为三个 3 总和的 0.8 倍/
   半径更大/撞击 3/移速比 3 慢 30%）。gen 保留兼容旧判定：2→gen1、1→gen2、3/4→gen0。 */
function cloneSpawnInterval(c){
  if (!c.isClone) return tuneOf(c.def, "spawnCd", 4); /* 本体每 4 秒生一个 2 */
  if (c.cloneTier === 4) return 16; /* 4 造分身时长是 3 的两倍：3 每 8 秒，4 每 16 秒 */
  if (c.cloneTier === 2) return 4; /* 2 每 4 秒生一个 1：必须赶在存在 6 秒进化成 3 之前分裂（原 8 秒永远等不到，1 生不出来） */
  if (c.cloneTier === 3) return 8;
  return 0; /* 1 是最小分身，不再生更小的 */
}
function applyCloneTier(c){
  var tier = c.cloneTier || 2;
  c.gen = tier === 1 ? 2 : (tier === 2 ? 1 : 0);
  c.evolved = tier >= 3;
  if (tier === 1){ c.maxHp = 15.3 * MAP_HP_MUL; c.baseR = BALL_R * 0.52; c.hitDmg = 1; c.speedBase = 137; }
  else if (tier === 2){ c.maxHp = 51 * MAP_HP_MUL; c.baseR = BALL_R * 0.72; c.hitDmg = 2; c.speedBase = 144; }
  else if (tier === 3){ c.maxHp = 51 * MAP_HP_MUL; c.baseR = BALL_R; c.hitDmg = 2; c.speedBase = 144; }
  else { /* 4：血量由融合时写入 fusedMaxHp，取消吸收恢复体型时不重置 */
    c.maxHp = c.fusedMaxHp || 51 * 3 * 0.8 * MAP_HP_MUL;
    c.baseR = BALL_R * 1.37; c.hitDmg = 3; c.speedBase = 144 * 0.7; /* 移速减 30% */
  }
  c.r = clamp(c.baseR * (c.scale || 1), 5, 150);
  c.x = clamp(c.x, c.r, ARENA - c.r);
  c.y = clamp(c.y, c.r, ARENA - c.r);
}
/* 分身进化：1 存在 5 秒进化成 2 并回血 5 点；2 存在 6 秒进化成 3 并回血 10 点，
   进化出 3 后立刻检查融合（每有 3 个 3 融合成一个 4）。 */
function maybeEvolveClone(c, dt){
  if (c.type !== "mahito" || !c.isClone || c.isCurse || c.isShikigami || c.isMahoraga) return;
  if (c.cloneTier >= 3) return;
  c.cloneAge += dt;
  var need = c.cloneTier === 1 ? 5 : 6;
  if (c.cloneAge < need) return;
  c.cloneAge = 0;
  c.cloneTier += 1;
  var healAmt = c.cloneTier === 2 ? 5 : 10;
  if (c.cloneTier === 2) S.stats.cloneEvolve++; else S.stats.cloneEvolveBig++;
  applyCloneTier(c);
  c.spawnT = skillCdOf(c, cloneSpawnInterval(c));
  sfx("transform", 1.1);
  addParticles(c.x, c.y, 24, "#a5b4fc", 230, 0.55, 4.5);
  addParticles(c.x, c.y, 12, "#e0e7ff", 160, 0.45, 3.5);
  if (!S.headless) S.waves.push({ x:c.x, y:c.y, r:8, maxR:c.r*2.4,
    life:0.4, maxLife:0.4, color:"#a5b4fc" });
  addText(c.x, c.y - c.r - 12, "进化·" + c.cloneTier, "#c7d2fe", 16);
  heal(c, healAmt);
  if (c.cloneTier === 3) tryFuseMahito(c.side);
}
/* 融合：每有 3 个 3 融合成一个更大的 4，血量为三个 3 当前血量总和的 0.8 倍
   （上限同理）；被吸收中的 3 不参与，融合消失的 3 不触发死亡爆炸。 */
function tryFuseMahito(side){
  if (S.phase !== "fight") return;
  for (;;){
    var threes = S.clones.filter(function(c){
      return c.alive && c.side === side && c.type === "mahito" && c.isClone &&
             !c.isCurse && !c.isShikigami && !c.isMahoraga && c.cloneTier === 3 && !c.absorbing;
    });
    if (threes.length < 3) return;
    var trio = threes.slice(0, 3);
    var sumHp = 0, sumMax = 0, cx = 0, cy = 0, cvx = 0, cvy = 0;
    trio.forEach(function(c){
      sumHp += Math.max(0, c.hp); sumMax += c.maxHp;
      cx += c.x; cy += c.y; cvx += c.vx; cvy += c.vy;
      c.alive = false; c._exploded = true; /* 融合消失不爆炸 */
      addParticles(c.x, c.y, 18, "#a5b4fc", 200, 0.5, 4.5);
    });
    var big = baseEntity("mahito", side);
    big.isClone = true; big.cloneTier = 4;
    big.fusedMaxHp = sumMax * 0.8;
    big.x = cx / 3; big.y = cy / 3;
    applyCloneTier(big);
    big.hp = Math.min(big.maxHp, sumHp * 0.8);
    var bsp = Math.hypot(cvx, cvy);
    if (bsp > 1){ big.vx = cvx / bsp * big.speedBase; big.vy = cvy / bsp * big.speedBase; }
    else { var ba = rand(0, Math.PI*2); big.vx = Math.cos(ba) * big.speedBase; big.vy = Math.sin(ba) * big.speedBase; }
    big.spawnT = skillCdOf(big, cloneSpawnInterval(big)); /* 16 秒：造分身时长是 3 的两倍 */
    S.clones.push(big);
    S.stats.cloneFuse++;
    S.shake = Math.max(S.shake, 7);
    sfx("transform", 0.8); sfx("explode", 0.55);
    addParticles(big.x, big.y, 42, "#a5b4fc", 300, 0.65, 5.5);
    addParticles(big.x, big.y, 22, "#e0e7ff", 200, 0.55, 4.5);
    if (!S.headless) S.waves.push({ x:big.x, y:big.y, r:12, maxR:big.r*3.2,
      life:0.5, maxLife:0.5, color:"#a5b4fc" });
    addText(big.x, big.y - big.r - 16, "融合·4", "#c7d2fe", 20);
  }
}
function spawnClone(parent){
  if (S.time > 150) return null; /* 防僵局：150 秒后真人不再新生分身，军团只减不增 */
  /* 生什么：本体生 2；3 生 2；4 生 2（更慢）；2 生 1；1 不再生 */
  var tier = !parent.isClone ? 2 : (parent.cloneTier >= 3 ? 2 : parent.cloneTier - 1);
  if (tier < 1) return null;
  /* 防卡死上限：每侧真人分身最多 80 个（原地图正常对局峰值远低于此；
     镜像/咒术交流会长局分身指数增长会拖死帧率，满员时不再新生） */
  var cloneN = 0;
  for (var ci9=0; ci9<S.clones.length; ci9++){
    var cc9 = S.clones[ci9];
    if (cc9.alive && cc9.side === parent.side && cc9.type === "mahito" && !cc9.isCurse && !cc9.isShikigami) cloneN++;
  }
  if (cloneN >= 80) return null;
  if (!parent.isClone && parent.type === "mahito") maybeCopySkill(parent, "clone");
  var c = baseEntity("mahito", parent.side);
  c.isClone = true;
  c.ownerRef = parent.isClone ? (parent.ownerRef || parent) : parent;
  c.cloneTier = tier;
  applyCloneTier(c);
  c.hp = c.maxHp;
  var a = rand(0, Math.PI*2);
  c.x = clamp(parent.x + Math.cos(a)*(parent.r + c.r*0.4), c.r, ARENA - c.r);
  c.y = clamp(parent.y + Math.sin(a)*(parent.r + c.r*0.4), c.r, ARENA - c.r);
  var va = rand(0, Math.PI*2);
  c.vx = Math.cos(va) * c.speedBase;
  c.vy = Math.sin(va) * c.speedBase;
  c.spawnT = skillCdOf(c, cloneSpawnInterval(c));
  S.clones.push(c);
  sfx("cloneSpawn", Math.max(0.35, 1.1 - tier * 0.18));
  S.stats.clonesSpawned++;
  S.stats.clonePeak = Math.max(S.stats.clonePeak, S.clones.length);
  addParticles(c.x, c.y, 8, "#a5b4fc", 110, 0.4, 3);
  return c;
}
/* 秤摇奖改定时触发：每 3 秒摇一次，不再靠撞墙/撞人攒点（见主球技能计时） */
function startRoll(b){
  b.rollT = 0.85; b.rollTickT = 0;
  S.stats.rolls++;
  /* 死灭回游专属：秤每次摇奖永久提升 2%自身伤害（摇奖开始即叠，本次列车也吃） */
  if (isCullingMap() && b.type === "hakari"){
    b.hakariRollDmgStacks = (b.hakariRollDmgStacks || 0) + 1;
    S.stats.hakariRollDmgStacksMax = Math.max(S.stats.hakariRollDmgStacksMax || 0,
      b.hakariRollDmgStacks);
    addText(b.x, b.y - b.r - 30, "摇奖增伤 +" + (b.hakariRollDmgStacks * 2) + "%", "#fbbf24", 14);
  }
  sfx("slotStart");
}
function resolveRoll(b){
  var foe = foeOf(b);
  var v = 1 + Math.floor(rng() * 100);
  b.lastRoll = v;
  if (v >= b.jackpotLow){
    b.jackpotLow = 86;
    b.jackpotUntil = S.time + 8;
    b.jackpotHealAcc = 0;
    S.stats.jackpot++;
    maybeCopySkill(b, "jackpot");
    sfx("jackpot");
    addParticles(b.x, b.y, 40, "#fbbf24", 280, 0.8, 5);
    S.shake = Math.max(S.shake, 6);
  } else {
    b.jackpotLow = Math.max(1, b.jackpotLow - 5);
    if (v <= 35){
      S.stats.train++;
      maybeCopySkill(b, "train");
      sfx("train");
      var dir = foe.x >= ARENA/2 ? 1 : -1;
      S.trains.push({ x: dir > 0 ? -110 : ARENA + 110, y: foe.y, vx: dir * 620, life: 1.4 });
      dealDamage(foe, 15, b, { skill:true, pctDmg:0.02, color:"#fbbf24", big:true, kx:dir, ky:0, kpow:720 }); /* 火车撞 15 点 + 强击退；咒术交流会额外敌方最大生命 2% */
    } else if (v <= 55){
      S.stats.doors++;
      maybeCopySkill(b, "door");
      sfx("door");
      if (tryBlockSkill(foe, b) || tryGojoBarrier(foe, b) || tryYorozuBlock(foe, b)){
        /* 万里锁 / 无下限格挡电车门夹击，整段效果无效 */
      } else if (!(foe.type === "hakari" && S.time < foe.jackpotUntil)){
        applyStun(foe, 1); /* 电车门夹击改为眩晕 1 秒：无法移动、无法释放技能 */
        if (!controlImmune(foe)) foe.doorUntil = S.time + 1;
        if (!controlImmune(foe)) addText(foe.x, foe.y - foe.r - 18, "眩晕", "#93c5fd", 18);
      }
      addParticles(foe.x, foe.y, 14, "#93c5fd", 150, 0.4, 3.5);
    } else if (v <= 75){
      S.stats.healRoll++;
      maybeCopySkill(b, "healRoll");
      heal(b, 10);
    } else {
      S.stats.fever++;
      maybeCopySkill(b, "fever");
      b.feverUntil = S.time + 6;
      sfx("fever");
      addParticles(b.x, b.y, 24, "#f472b6", 220, 0.55, 4.5);
    }
  }
}
function summonCurse(g, opts){
  var kinds = ["fly", "bite", "shield"];
  var kind = (opts && opts.kind) || kinds[g.summonIdx % 3];
  if (!opts) g.summonIdx++;
  var effGrowth = opts ? (opts.growth || 0) : g.growth;
  if (g.type === "geto") maybeCopySkill(g, "curse", null, { kind:kind, growth:effGrowth }); /* 复制时锁定种类与成长层数 */
  var c = baseEntity("geto", g.side);
  c.isClone = true; c.isCurse = true; c.curseKind = kind; c.curseLife = 15; c.ownerRef = g; c.curseGrowth = effGrowth; /* 咒灵存在 15 秒，到点消散 */
  var hpMul = Math.pow(1.10, effGrowth), dmgMul = Math.pow(1.10, effGrowth), sizeMul = Math.pow(1.05, effGrowth);
  /* 咒灵基础血量减半（飞 5/咬 6/盾 7.5，虹龙不减），血量与伤害成长每层各 +10% */
  if (kind === "fly"){ c.maxHp = 5*hpMul*MAP_HP_MUL; c.baseR = 13*sizeMul; c.hitDmg = 0; c.speedBase = 128; c.spitT = rand(0.8, 1.6) * MAP_CD_MUL; }
  if (kind === "bite"){ c.maxHp = 6*hpMul*MAP_HP_MUL; c.baseR = 14*sizeMul; c.hitDmg = 3*dmgMul; c.speedBase = 190; }
  if (kind === "shield"){ c.maxHp = 7.5*hpMul*MAP_HP_MUL; c.baseR = 15*sizeMul; c.hitDmg = 0; c.speedBase = 0; c.orbitA = rand(0, Math.PI*2); }
  c.hp = c.maxHp;
  c.r = Math.min(44, c.baseR);
  var a = rand(0, Math.PI*2);
  c.x = clamp(g.x + Math.cos(a)*(g.r + c.r + 4), c.r, ARENA - c.r);
  c.y = clamp(g.y + Math.sin(a)*(g.r + c.r + 4), c.r, ARENA - c.r);
  var va = rand(0, Math.PI*2);
  c.vx = Math.cos(va) * c.speedBase;
  c.vy = Math.sin(va) * c.speedBase;
  S.clones.push(c);
  S.stats.cursesSummoned++;
  sfx("curseSummon", 0.8);
  addParticles(c.x, c.y, 12, "#4c4365", 130, 0.45, 4);
  addParticles(c.x, c.y, 6, "#a78bfa", 100, 0.4, 3);
  return c;
}
function getoEatOrb(g){
  g.growth++;
  S.stats.orbsEaten++;
  S.clones.forEach(function(c){
    if (c.alive && c.isCurse && c.curseKind !== "dragon" && !c.isHyakki && c.side === g.side){
      /* 普通咒灵血量与伤害成长每层各 +10%；特级虹龙与百鬼小鬼为固定数值，不吃成长 */
      c.maxHp *= 1.10; c.hp *= 1.10; c.hitDmg *= 1.10;
      c.r = Math.min(46, c.r * 1.05); c.baseR = c.r;
    }
  });
  sfx("orbEat");
  heal(g, 1); /* 每吃一个咒灵球回复 1 点血量 */
  addParticles(g.x, g.y, 18, "#a78bfa", 180, 0.5, 4);
  addText(g.x, g.y - g.r - 16, "成长×" + g.growth, "#c4b5fd", 17);
  summonCurse(g);
  /* 特级咒灵里程碑：吃 3 枚额外召唤虹龙，吃 5 枚额外召唤裂口女（各一次） */
  if (g.growth >= 3 && !g.dragonSummoned){ g.dragonSummoned = true; summonDragon(g); }
  if (g.growth >= 5 && !g.slitSummoned){ g.slitSummoned = true; summonSlitWoman(g); }
  /* 漩涡轰击：每吃满 6 枚咒灵球触发一次（可循环），把普通咒灵压成一炮；
     虹龙与裂口女不被消耗（见 getoVortex 事件） */
  if (countHit(g, "getoOrbCount", 6)){
    S.stats.getoVortexOrb++;
    var vFoe = foeOf(g);
    if (vFoe && vFoe.alive)
      S.events.push({ at:S.time + 0.05, kind:"getoVortex", source:g, foe:vFoe });
  }
}
/* 虹龙：特级咒灵，白色带青色点缀、黄眼睛，在整个战场来回盘旋，
   撞击造成伤害并减速敌人；可被攻击（有血条），不被漩涡消耗 */
function summonDragon(g, bonus){
  if (g.type === "geto" && bonus == null) maybeCopySkill(g, "dragon");
  var c = baseEntity("geto", g.side);
  c.isClone = true; c.isCurse = true; c.curseKind = "dragon"; c.curseLife = 99999; c.ownerRef = g;
  c.curseGrowth = g.growth || 0;
  c.dragonHitCount = 0; c.dragonDashUntil = 0; c.dragonDashPhase = "";
  c.dragonDashDmg = 0; c.dragonDashKind = ""; c.dragonDashTarget = null;
  c.maxHp = 80 * MAP_HP_MUL; c.hp = 80 * MAP_HP_MUL; c.baseR = 23; c.r = 23; /* 稍微小一点、身子更长（见拖尾与绘制） */
  c.hitDmg = 7; c.speedBase = 238; /* 虹龙普通撞击 7 血 */
  if (bonus != null) c.dmgBonus = bonus;
  c.x = clamp(g.x, c.r, ARENA - c.r); c.y = clamp(g.y - 46, c.r, ARENA - c.r);
  c.patrolX = g.side === 0 ? ARENA - 56 : 56;
  c.patrolY = rand(56, ARENA - 56);
  var pa = Math.atan2(c.patrolY - c.y, c.patrolX - c.x);
  c.vx = Math.cos(pa) * c.speedBase; c.vy = Math.sin(pa) * c.speedBase;
  c.trailPts = []; c.trailT = 0;
  S.clones.push(c);
  S.stats.dragonSummoned++;
  sfx("dragonRoar");
  S.shake = Math.max(S.shake, 6);
  addParticles(c.x, c.y, 36, "#f8fafc", 280, 0.6, 5);
  addParticles(c.x, c.y, 24, "#2dd4bf", 210, 0.55, 4.5);
  if (!S.headless) S.waves.push({ x:c.x, y:c.y, r:14, maxR:120, life:0.5, maxLife:0.5, color:"#2dd4bf" });
  addText(c.x, c.y - c.r - 18, "虹龙", "#99f6e4", 20);
  return c;
}
/* 虹龙冲刺：kind="combo" 自身命中 3 次后触发，先回身蓄势再冲，撞击 9 点；
   kind="bind" 敌方被裂口女禁锢时立刻冲刺，撞击 20 点。
   冲刺期间锁定目标追踪，撞中结算一次后恢复盘旋。 */
function startDragonDash(dragon, foe, dmg, kind){
  if (!dragon || !dragon.alive || !foe || !foe.alive || S.phase !== "fight") return false;
  dragon.dragonDashDmg = dmg;
  dragon.dragonDashKind = kind;
  dragon.dragonDashTarget = foe;
  if (kind === "bind"){
    dragon.dragonDashPhase = "charge";
    dragon.dragonDashChargeAt = S.time;
    dragon.dragonDashUntil = S.time + 1.15;
    dragon.collisionCd = 0; /* 立马冲刺：贴身也能立刻结算 */
    S.stats.dragonBindDash++;
    addText(dragon.x, dragon.y - dragon.r - 30, "虹龙冲刺!", "#99f6e4", 18);
  } else {
    dragon.dragonDashPhase = "windup"; /* 先回身拉开距离再冲，避免贴身连打 */
    dragon.dragonDashChargeAt = S.time + 0.32;
    dragon.dragonDashUntil = S.time + 1.5;
    S.stats.dragonDash++;
    addText(dragon.x, dragon.y - dragon.r - 30, "虹龙蓄势", "#99f6e4", 16);
  }
  sfx("dragonRoar", 0.85);
  addParticles(dragon.x, dragon.y, 20, "#2dd4bf", 240, 0.45, 4.5);
  addParticles(dragon.x, dragon.y, 12, "#f8fafc", 170, 0.4, 3.5);
  return true;
}
/* 裂口女禁锢联动：同侧虹龙立刻冲刺被禁锢的敌方，造成 20 点 */
function dragonBindDash(owner, foe){
  for (var i=0;i<S.clones.length;i++){
    var c = S.clones[i];
    if (c.alive && c.isCurse && c.curseKind === "dragon" && c.side === owner.side)
      return startDragonDash(c, foe, 20, "bind"); /* 裂口女联动冲刺 20 血 */
  }
  return false; /* 虹龙不在场（未召唤/已倒下）则不触发 */
}
/* 裂口女：站在战场中心、无法被触碰（不进分身列表，任何攻击都打不到她）；
   召唤 2.5 秒后首次禁锢敌人 1 秒，禁锢结束后再读 2.5 秒 CD，
   也就是第一次触发后每 3.5 秒触发一次 */
function summonSlitWoman(g, bonus){
  if (g.type === "geto" && bonus == null) maybeCopySkill(g, "slit");
  var sw = { side:g.side, source:g, bonus:bonus != null ? bonus : null,
             x:ARENA/2 + (g.side === 0 ? -32 : 32), y:ARENA/2,
             nextAt:S.time + 2.5, bindUntil:0, bornAt:S.time };
  S.slitWomen.push(sw);
  S.stats.slitSummoned++;
  sfx("slitBind", 0.9); sfx("curseSummon", 0.9);
  S.shake = Math.max(S.shake, 5);
  addParticles(sw.x, sw.y, 34, "#e7e5e4", 240, 0.6, 4.5);
  addParticles(sw.x, sw.y, 20, "#111827", 180, 0.55, 5);
  addParticles(sw.x, sw.y, 12, "#dc2626", 150, 0.5, 3.5);
  if (!S.headless) S.waves.push({ x:sw.x, y:sw.y, r:12, maxR:105, life:0.5, maxLife:0.5, color:"#e7e5e4" });
  addText(sw.x, sw.y - 52, "裂口女", "#f8fafc", 20);
  return sw;
}
function updateSlitWomen(){
  for (var i=S.slitWomen.length-1; i>=0; i--){
    var sw = S.slitWomen[i], src = sw.source;
    if (!src.alive){ S.slitWomen.splice(i,1); continue; }
    if (S.time < sw.nextAt) continue;
    var foe = foeOf(src);
    if (!foe.alive){ sw.nextAt = S.time + 0.3; continue; }
    /* 本次触发后：禁锢 1 秒 + 再读 2.5 秒 CD = 每 3.5 秒一次（被挡/免疫也照常读 CD） */
    sw.nextAt = S.time + 3.5;
    sfx("slitBind");
    addParticles(foe.x, foe.y, 22, "#e7e5e4", 220, 0.5, 4);
    addParticles(foe.x, foe.y, 12, "#dc2626", 170, 0.45, 3.5);
    if (!S.headless) S.waves.push({ x:sw.x, y:sw.y, r:10, maxR:88, life:0.42, maxLife:0.42, color:"#f8fafc" });
    if (tryBlockSkill(foe, src) || tryGojoBarrier(foe, src) || tryDollBlock(foe, src) || tryYorozuBlock(foe, src)) continue;
    if (controlImmune(foe)){ showImmune(foe); continue; }
    if (foe.type === "hakari" && S.time < foe.jackpotUntil) continue;
    applyRoot(foe, 1); /* 禁锢 1 秒：无法移动、可以正常释放技能 */
    sw.bindUntil = S.time + 1;
    S.stats.slitBinds++;
    addText(foe.x, foe.y - foe.r - 18, "禁锢", "#f8fafc", 18);
    dragonBindDash(src, foe); /* 禁锢联动：虹龙立马冲刺敌方，20 点 */
  }
}


/* 百鬼夜行：每释放两次极之番·漩涡后召唤 20 只小鬼（飞/咬/盾三种咒灵的缩小版），
   分波缓慢扑向敌方，每只扑到敌方身边造成 2 点范围伤害、总计 40 点（不是单体），
   打完伤害后一直存活、继续缠住敌方，直到被打死为止（没有寿命消散）；
   被打掉不给夏油回血、不被漩涡消耗、不吃成长。 */
function summonHyakki(g, bonus){
  if (g.type === "geto" && bonus == null) maybeCopySkill(g, "hyakki");
  S.stats.hyakki++;
  sfx("curseSummon", 1.15); sfx("domain", 0.55);
  S.shake = Math.max(S.shake, 7);
  addParticles(g.x, g.y, 44, "#4c4365", 300, 0.7, 5.5);
  addParticles(g.x, g.y, 26, "#a78bfa", 220, 0.6, 4.5);
  if (!S.headless) S.waves.push({ x:g.x, y:g.y, r:14, maxR:150,
    life:0.55, maxLife:0.55, color:"#7c3aed" });
  addText(g.x, g.y - g.r - 24, "百鬼夜行!", "#c4b5fd", 24);
  var kinds = ["fly", "bite", "shield"];
  for (var i=0;i<20;i++){
    var kind = kinds[i % 3];
    var c = baseEntity("geto", g.side);
    c.isClone = true; c.isCurse = true; c.isHyakki = true; c.curseKind = kind; c.ownerRef = g;
    c.curseLife = 99999; c.curseGrowth = 0; c.hyakkiDelay = Math.floor(i / 5) * 0.55; c.hyakkiSpent = false; /* 分 4 波出伤慢一点；一直存活直到被打死 */
    if (kind === "fly"){ c.maxHp = 2*MAP_HP_MUL; c.baseR = 8; c.speedBase = 152; }
    if (kind === "bite"){ c.maxHp = 3*MAP_HP_MUL; c.baseR = 8.5; c.speedBase = 128; }
    if (kind === "shield"){ c.maxHp = 5*MAP_HP_MUL; c.baseR = 9; c.speedBase = 100; }
    c.hp = c.maxHp; c.r = c.baseR; c.hitDmg = 0;
    if (bonus != null) c.dmgBonus = bonus;
    var a = (i / 20) * Math.PI * 2 + rand(-0.15, 0.15);
    var dist = g.r + c.r + 8 + (i % 5) * 7;
    c.x = clamp(g.x + Math.cos(a)*dist, c.r, ARENA - c.r);
    c.y = clamp(g.y + Math.sin(a)*dist, c.r, ARENA - c.r);
    var foe = foeOf(g), va = Math.atan2(foe.y - c.y, foe.x - c.x);
    c.vx = Math.cos(va) * c.speedBase; c.vy = Math.sin(va) * c.speedBase;
    S.clones.push(c);
  }
}
