"use strict";
/* 角色技能（三）：虎杖/石流/漏壶/钉崎/七海的命中技能、乙骨复制技能。 */
/* ================= 新角色技能（虎杖/石流/漏壶/钉崎/七海） ================= */
/* 魂之解：对方技能 CD 延长 */
function extendCooldowns(foe, sec){
  ["aoT","akaT","kaiT","arrowT","spawnT","orbT","megumiSummonT","rikaT","copyT",
   "stabCd","yunT","hairT","nailT","barrierT","reflectCd","zeroKaiT","thinIceT","slotT","yujiDashT",
   "nanamiSlashT","twinSweepT","twinDashT","shadowT","megumiToadT","megumiNueCdT","reverseT","chosoPierceT",
   "kenjakuT","yukiHeavyT","hanamiSeedT","hanamiTreeT","dagonFishT","higurumaHammerT","yorozuLineT","rikaLaserT"].forEach(function(k){
    if (foe[k] > 0) foe[k] += sec;
  });
  addParticles(foe.x, foe.y, 16, "#a5b4fc", 150, 0.5, 3.5);
}
function soulSlash(b, foe, bonus){
  S.stats.soulSlash++;
  if (b.type === "yuji") maybeCopySkill(b, "soulSlash");
  sfx("soulSlash");
  S.slashFx.push({ x:foe.x, y:foe.y, ang:rand(0, Math.PI), t:0.32, maxT:0.32, color:"#a5b4fc", len:150 });
  S.slashFx.push({ x:foe.x, y:foe.y, ang:rand(0, Math.PI), t:0.32, maxT:0.32, color:"#fda4af", len:120 });
  addParticles(foe.x, foe.y, 24, "#a5b4fc", 240, 0.5, 4);
  var dealt = dealDamage(foe, 13, b, { skill:true, noCount:true, pctDmg:0.025, bonus:bonus, color:"#a5b4fc", big:true }); /* 魂之解 13 点；咒术交流会额外敌方最大生命 2.5% */
  if (dealt > 0 && S.phase === "fight" && foe.alive) extendCooldowns(foe, 2); /* 技能 CD 延长 2 秒 */
}
/* 辐射闪电：从敌方身体中心朝四周发散（黑闪黑红 / 七三蓝黄共用） */
function radiateBolts(def, colorA, colorB, n, len, width, life, coreA, coreB){
  if (S.headless) return;
  for (var i=0;i<n;i++){
    var a = (i / n) * Math.PI * 2 + rand(-0.22, 0.22);
    var L = len * rand(0.75, 1.25);
    S.bolts.push({ x1:def.x, y1:def.y,
      x2:def.x + Math.cos(a)*L, y2:def.y + Math.sin(a)*L,
      t:life, maxT:life, color:(i % 2 ? colorB : colorA), width:width, glow:colorB,
      core:(i % 2 ? coreB : coreA) || null }); /* core 为闪电芯线颜色（黑闪红/黑互芯，不用白色芯） */
  }
}
/* 黑闪闪电（参考虎杖黑闪手办特效件）：命中点迸发 5~6 条长锯齿闪电向不同方向放射，
   每条长度固定在球体直径的 2.5~3.75 倍之间（含新宿五条，不再额外加长越过上限，
   新宿五条的区别只保留更粗的闪电与更强的震屏）；每条黑色芯、外包一层更宽的红色描边（红包黑），
   每条固定带 2~3 条短分叉、根部粗向末端收细成尖刺，持续约 0.42 秒，带红色光晕。
   所有带黑闪的角色统一走这里，不出现白色闪电。无头模拟直接跳过（不消耗随机数，不影响排行口径）。 */
function spawnBlackFlashBolts(def, full){
  if (S.headless) return;
  var n = 5 + (rng() < 0.5 ? 1 : 0); /* 5~6 条 */
  var baseA = rand(0, Math.PI * 2);
  for (var i=0;i<n;i++){
    var a = baseA + (i / n) * Math.PI * 2 + rand(-0.3, 0.3);
    var len = def.r * 2 * rand(2.5, 3.75); /* 长度：球体直径的 2.5~3.75 倍 */
    var segs = 6, pts = [{ x:def.x, y:def.y }];
    var px = -Math.sin(a), py = Math.cos(a);
    for (var k=1;k<=segs;k++){
      var f = k / segs;
      var jag = (k === segs) ? 0 : (k % 2 ? 1 : -1) * len * 0.085 * Math.sin(Math.PI * f) * rand(0.6, 1.25);
      pts.push({ x:def.x + Math.cos(a) * len * f + px * jag,
                 y:def.y + Math.sin(a) * len * f + py * jag });
    }
    var branches = [], nb = 2 + (rng() < 0.5 ? 1 : 0); /* 每条固定 2~3 条短分叉 */
    var anchors = [2, 3, 4]; /* 分叉锚点从中段三点中不重复取，避免两条分叉叠在一起看起来只剩一条 */
    var side0 = rng() < 0.5 ? -1 : 1;
    for (var bi=0;bi<nb;bi++){
      var from = pts[anchors.splice(Math.floor(rng() * anchors.length), 1)[0]];
      var ba = a + side0 * (bi % 2 ? -1 : 1) * rand(0.5, 1.0); /* 分叉左右交替，互不重叠 */
      var blen = len * rand(0.25, 0.45), bpts = [{ x:from.x, y:from.y }];
      for (var bk=1;bk<=3;bk++){
        var bf = bk / 3;
        var bjag = (bk === 3) ? 0 : (bk % 2 ? 1 : -1) * blen * 0.12 * Math.sin(Math.PI * bf);
        bpts.push({ x:from.x + Math.cos(ba) * blen * bf - Math.sin(ba) * bjag,
                    y:from.y + Math.sin(ba) * blen * bf + Math.cos(ba) * bjag });
      }
      branches.push(bpts);
    }
    S.bolts.push({ x1:def.x, y1:def.y, x2:pts[segs].x, y2:pts[segs].y,
      pts:pts, branches:branches, blackFlash:true,
      t:0.42, maxT:0.42, color:"#000000", outline:"#dc2626", core:"#000000",
      width:full ? 13 : 11, glow:"#dc2626" }); /* 黑芯红边：红边比黑芯宽，红包黑 */
  }
}
/* 黑闪特效：红包黑长闪电从命中点迸发 + 屏幕震动（所有黑闪角色共用） */
function blackFlashFx(atk, def){
  S.stats.blackFlash++;
  sfx("blackFlash");
  var full = atk && atk.type === "gojoShinjuku"; /* 新宿五条黑闪：闪电略长、震屏更强 */
  S.shake = Math.max(S.shake, full ? 15 : 12); /* 黑闪震屏 */
  spawnBlackFlashBolts(def, full);
  addParticles(def.x, def.y, full ? 64 : 34, "#111827", full ? 260 : 390, 0.65, 5.5);
  addParticles(def.x, def.y, full ? 48 : 22, "#dc2626", full ? 230 : 325, 0.6, 5);
  if (!S.headless){
    S.waves.push({ x:def.x, y:def.y, r:12, maxR:full ? 115 : 135, life:0.5, maxLife:0.5, color:"#dc2626" });
    S.waves.push({ x:def.x, y:def.y, r:8, maxR:full ? 82.5 : 94, life:0.44, maxLife:0.44, color:"#111827" });
  }
  addText(def.x, def.y - def.r - 26, "黑闪", "#f87171", 24);
}
/* 七三暴击特效：蓝色与黄色闪电从敌方身体朝四周发散 */
function ratioCritFx(def){
  radiateBolts(def, "#38bdf8", "#fde047", 10, 78, 4.5, 0.28);
  addParticles(def.x, def.y, 16, "#38bdf8", 240, 0.45, 4);
  addParticles(def.x, def.y, 16, "#fde047", 240, 0.45, 4);
  if (!S.headless) S.waves.push({ x:def.x, y:def.y, r:10, maxR:76, life:0.36, maxLife:0.36, color:"#fde047" });
}
/* 头发激光：粗大蓝色激光锁定敌方持续 1.2 秒，总伤害 13.2（原 12 再 +10%），
   分 6 跳每 0.2 秒一跳，每跳附带轻微击退；发射期间自身移速减半
   （见 speedFactorOf）；过载触发后激光宽度翻倍。屏障/格挡/人偶在开炮时整段挡下。 */
function fireHairCannon(b, bonus, upgradedOverride){
  var foe = foeOf(b);
  if (!foe.alive) return;
  S.stats.hairCannon++;
  var upgraded = upgradedOverride != null ? !!upgradedOverride : b.cannonUpgraded;
  if (b.type === "ishigori" && bonus == null)
    maybeCopySkill(b, "hairCannon", null, upgraded ? 1 : 0);
  sfx("hairCannon"); sfx("zap", 0.7);
  addParticles(b.x, b.y, 16, "#38bdf8", 200, 0.4, 4);
  /* 开炮时判定格挡：被挡下则整段激光无效（只消耗一次格挡/屏障/人偶） */
  if (tryBlockSkill(foe, b) || tryGojoBarrier(foe, b) || tryDollBlock(foe, b) || tryYorozuBlock(foe, b)) return;
  S.stats.hairHit++;
  S.lasers.push({ source:b, foe:foe, owner:b.side, age:0, dur:1.2, ticksDone:0, maxTicks:6,
    bonus: bonus != null ? bonus : null, upgraded:upgraded });
}
function updateLasers(dt){
  for (var li=S.lasers.length-1; li>=0; li--){
    var lz = S.lasers[li], src = lz.source;
    var foe = lz.foe;
    if (!foe.alive && !foe.isClone){ var rt = targetOfSide(foe.side); if (rt) foe = lz.foe = rt; }
    if (!src.alive || !foe.alive || !canUseSkills(src) || S.phase !== "fight"){
      S.lasers.splice(li,1); continue; /* 被击退/眩晕/禁用技能打断激光；禁锢可以正常放技能、不打断 */
    }
    lz.age += dt;
    if (!S.headless && rng() < 0.95)
      S.particles.push({ x:foe.x + rand(-foe.r, foe.r)*1.05, y:foe.y + rand(-foe.r, foe.r)*1.05,
        vx:rand(-105,105), vy:rand(-105,105), life:0.36, maxLife:0.36,
        color:lz.hanami ? (rng() < 0.5 ? "#facc15" : "#fef08a") : (lz.rika ? (rng() < 0.5 ? "#f472b6" : "#fbcfe8") : (rng() < 0.5 ? "#38bdf8" : "#bae6fd")),
        size:rand(3.5,6.5) });
    while (lz.ticksDone < (lz.maxTicks || 6) && lz.age >= (lz.ticksDone + 1) * (lz.tickInterval || 0.2) - 1e-9){ /* 导弹延长后 maxTicks 随之增加，每多 0.2 秒多一跳 */
      lz.ticksDone++;
      S.stats.laserTicks++;
      var kd = Math.hypot(foe.x - src.x, foe.y - src.y) || 1;
      /* 死灭回游：石流激光、花御激光、里香激光都穿楼、楼挡不住（不扣楼血）；
         只有乙骨复制的石流激光被楼挡下这一跳（复制版不带穿楼加成） */
      var laserBlocked = isCullingMap() && !lz.rika && !lz.hanami && lz.bonus != null &&
        segmentHitsBuilding(src.x, src.y, foe.x, foe.y);
      var dealt = laserBlocked ? 0 : dealDamage(foe, lz.tickDmg != null ? lz.tickDmg : (lz.rika ? 20/6 : 2.2), src,
        /* 石流激光 6 跳 × 2.2 = 13.2；里香激光能量炮共 20 点 6 跳均分；花御强化黄色激光基础持续 1.5 秒共 20 点，每朵已发芽的花伤害 +5%、持续 +0.1 秒（tickDmg/tickInterval 见 fireHanamiLaser） */
        { skill:true, noCount:true, unblockable:true, bonus:lz.bonus,
          color:lz.hanami ? "#facc15" : (lz.rika ? "#f472b6" : "#38bdf8"),
          textSize:17, kx:(foe.x-src.x)/kd, ky:(foe.y-src.y)/kd, kpow:lz.rika ? 300 : 125 });
      S.stats.laserDmg += dealt;
      if (lz.hanami) S.stats.hanamiLaserDmg += dealt;
      if (lz.periodic) S.stats.rikaLaserPeriodicDmg += dealt;
      if (lz.hanami && dealt > 0){
        S.stats.hanamiLaserHit++;
        /* 敌方同时被禁锢和被激光命中：花御回复 10 点血量（每道激光只回一次） */
        if (S.time < foe.hanamiBoundUntil && src.alive && S.phase === "fight" && !lz.hanamiHealDone){
          lz.hanamiHealDone = true;
          S.stats.hanamiLaserHeal++;
          addText(src.x, src.y - src.r - 18, "禁锢激光回血", "#a3e635", 15);
          heal(src, 10);
        }
      }
      /* 头发炮导弹：石流激光每累计打到 10 点伤害，额外发射一轮蓝色导弹；里香炮/花御激光不触发 */
      if (!lz.rika && !lz.hanami) addHairDmgAcc(src, dealt, lz.bonus, false);
      if (S.phase !== "fight"){ S.lasers.splice(li,1); return; }
      if (!foe.alive) break;
    }
    if (lz.age >= lz.dur || !foe.alive) S.lasers.splice(li,1);
  }
}
/* 导弹积累：激光与导弹本身的实际伤害都累加到 hairDmgAcc，满 10 点发射一轮导弹，
   余数保留；导弹命中再计入积累可连锁触发（导弹是弹道、异步命中，不会同步无限递归；
   单次结算最多连发 50 轮防极端伤害卡死，剩余积累留待下次命中继续结算） */
function addHairDmgAcc(src, dealt, bonus, fromMissile){
  if (!(dealt > 0) || !src || !src.alive || src.hp <= 0) return;
  src.hairDmgAcc = (src.hairDmgAcc || 0) + dealt;
  var guard = 0;
  while (src.hairDmgAcc >= 10 && guard < 50 && S.phase === "fight" && src.alive && src.hp > 0){
    var foe = foeOf(src);
    if (!foe.alive || foe.hp <= 0) break;
    src.hairDmgAcc -= 10; guard++;
    if (fromMissile) S.stats.hairMissileChain++;
    fireHairMissiles(src, foe, bonus);
  }
}
/* 导弹延长激光：每命中四发导弹，当前激光持续时间 +0.2 秒（多一跳，四发才延一次）；
   只延长正在照射的头发激光（多道时延最早一道），没有当前激光则不延长、不储存；
   延长不影响 hairT 读 CD，延长得比 CD 长时 CD 先好、可连续释放下一道 */
function extendHairLaser(b){
  for (var i=0;i<S.lasers.length;i++){
    var lz = S.lasers[i];
    if (lz.source === b && !lz.rika){
      lz.dur += 0.2;
      lz.maxTicks = (lz.maxTicks || 6) + 1;
      S.stats.hairLaserExtend++;
      return true;
    }
  }
  return false;
}
/* 头发炮导弹：蓝色导弹追踪敌方，每枚固定基础 2 点（不再随发射次数叠伤害）；
   炮弹数量成长：起步每轮 2 枚，每发射 4 轮数量加 1 枚（第 5~8 轮 3 枚、9~12 轮 4 枚），
   最多一轮 5 枚，单局内不重置。每命中四发导弹才延长当前激光 0.2 秒（命中结算见 11-update 弹道） */
function hairMissileVolleyCount(b){
  return Math.min(5, 2 + Math.floor((b.hairMissileCount || 0) / 4));
}
function fireHairMissiles(b, foe, bonus){
  S.stats.hairMissile++;
  var missileDmg = 2;
  var missileCount = hairMissileVolleyCount(b); /* 本轮枚数按已发射轮数算，发射后才计数 */
  b.hairMissileCount = (b.hairMissileCount || 0) + 1;
  S.stats.maxHairMissileDmg = Math.max(S.stats.maxHairMissileDmg, missileDmg);
  S.stats.maxHairMissileCount = Math.max(S.stats.maxHairMissileCount || 0, missileCount);
  if (missileCount > 2) addText(b.x, b.y - b.r - 18, "炮弹×" + missileCount, "#38bdf8", 16);
  sfx("hairMissile"); sfx("zap", 0.55);
  var baseA = Math.atan2(foe.y - b.y, foe.x - b.x);
  for (var i=0;i<missileCount;i++){
    var ma = baseA + (missileCount > 1 ? (i - (missileCount - 1) / 2) * (0.76 / (missileCount - 1)) : 0);
    S.projectiles.push({ kind:"hairMissile", owner:b.side, source:b,
      x:b.x + Math.cos(ma)*(b.r + 8), y:b.y + Math.sin(ma)*(b.r + 8) - 6,
      vx:Math.cos(ma)*520, vy:Math.sin(ma)*520, r:8, dmg:missileDmg,
      life:2.6, hitIds:{}, copied:bonus != null, lockBonus:true,
      castBonus: bonus != null ? bonus : sourceBonus(b) });
  }
  addParticles(b.x, b.y - b.r*0.7, 18, "#38bdf8", 220, 0.45, 4);
  addParticles(b.x, b.y - b.r*0.7, 10, "#bae6fd", 160, 0.4, 3.5);
}
/* 花岗岩爆：对方脚下引爆，范围 8 点并禁锢 0.5 秒 */
function graniteBlast(b, foe, bonus){
  S.stats.granite++;
  if (b.type === "ishigori") maybeCopySkill(b, "granite");
  sfx("granite");
  S.shake = Math.max(S.shake, 6);
  addParticles(foe.x, foe.y, 34, "#9ca3af", 290, 0.55, 5);
  addParticles(foe.x, foe.y, 18, "#4b5563", 210, 0.5, 4.5);
  if (!S.headless) S.waves.push({ x:foe.x, y:foe.y, r:12, maxR:104, life:0.42, maxLife:0.42, color:"#9ca3af" });
  var gImmune = controlImmune(foe);
  var dealt = dealDamage(foe, 8, b, { skill:true, noCount:true, bonus:bonus, color:"#d1d5db", big:true });
  if (dealt > 0 && S.phase === "fight" && foe.alive){
    if (gImmune) showImmune(foe); else applyRoot(foe, 0.5); /* 花岗岩禁锢 0.5 秒：无法移动、可以放技能 */
  }
  if (S.phase !== "fight") return;
  S.clones.forEach(function(c){
    if (c.alive && c.side !== b.side && c.uid !== foe.uid &&
        Math.hypot(c.x - foe.x, c.y - foe.y) < 95 + c.r*0.4)
      dealDamage(c, 8, b, { skill:true, noCount:true, bonus:bonus, color:"#d1d5db", quiet:true });
  });
}
/* 火山喷发：自身周围范围爆发 10 点击飞，留下 3 滩岩浆（6 秒；岩浆灼烧仍每秒 2 点） */
function jogoErupt(b, foe, bonus){
  S.stats.erupt++;
  if (b.type === "jogo") maybeCopySkill(b, "erupt");
  sfx("erupt");
  S.shake = Math.max(S.shake, 7);
  addParticles(b.x, b.y, 42, "#f97316", 310, 0.6, 5.5);
  addParticles(b.x, b.y, 24, "#fbbf24", 230, 0.5, 4.5);
  if (!S.headless) S.waves.push({ x:b.x, y:b.y, r:14, maxR:300, life:0.45, maxLife:0.45, color:"#f97316" });
  for (var i=0;i<3;i++){
    var pa = rand(0, Math.PI*2), pd = rand(30, 95);
    S.lavaPools.push({ x:clamp(b.x + Math.cos(pa)*pd, 30, ARENA-30),
      y:clamp(b.y + Math.sin(pa)*pd, 30, ARENA-30), r:46*1.4, /* 岩浆范围扩大四成 */
      until:S.time + tuneOf(b.def, "lavaDur", 6), owner:b.side, source:b }); /* 岩浆残留 6 秒 */
  }
  if (foe.alive && Math.hypot(foe.x - b.x, foe.y - b.y) < 300 + foe.r*0.4){
    var kd = Math.hypot(foe.x - b.x, foe.y - b.y) || 1;
    dealDamage(foe, 10, b, { skill:true, noCount:true, bonus:bonus, color:"#fb923c", big:true,
      kx:(foe.x-b.x)/kd, ky:(foe.y-b.y)/kd, kpow:380 });
    if (S.phase !== "fight") return;
  }
  S.clones.forEach(function(c){
    if (c.alive && c.side !== b.side && c.uid !== foe.uid &&
        Math.hypot(c.x - b.x, c.y - b.y) < 290 + c.r*0.4){
      var ckd = Math.hypot(c.x - b.x, c.y - b.y) || 1;
      dealDamage(c, 10, b, { skill:true, noCount:true, bonus:bonus, color:"#fb923c", quiet:true,
        kx:(c.x-b.x)/ckd, ky:(c.y-b.y)/ckd, kpow:460 });
    }
  });
}
/* 陨石：预警后砸向对方位置，13 点并留大滩岩浆（6 秒；死灭回游里从天而降穿楼，楼挡不住、不扣楼血） */
function jogoMeteor(b, foe, bonus){
  S.stats.meteor++;
  if (b.type === "jogo") maybeCopySkill(b, "meteor");
  sfx("meteor");
  S.meteors.push({
    x: clamp(foe.x + foe.vx*0.28, 40, ARENA-40),
    y: clamp(foe.y + foe.vy*0.28, 40, ARENA-40),
    t:0.5, maxT:0.5, owner:b.side, source:b, bonus:bonus
  });
}
/* 钉子落地只布局：连线引爆改由碰撞三次（见 registerCollisionTrigger）
   与每 3 秒自动触发（见 timeSkill_nobara），落地根数不再触发 */
function registerNailLayout(ownerSide, ownerEntity){
  var main = (ownerEntity && ownerEntity.type === "nobara") ? ownerEntity
           : mainOfSideType(ownerSide, "nobara");
  if (!main || main.type !== "nobara") return;
  main.nobaraLayout = (main.nobaraLayout || 0) + 1; /* 仅计数展示 */
}
/* 钉崎钉子计数：total=地图上全部钉子（墙上/地上/敌人身上），bodyN=敌方本体身上的，
   fieldN=其余（墙上/地上/召唤物身上） */
function nobaraNailCounts(b){
  var fieldN = 0, bodyN = 0, total = 0;
  S.nails.forEach(function(n){
    if (n.ownerUid != null ? n.ownerUid !== b.uid : n.owner !== b.side) return;
    total++;
    if (n.state === "body" && n.target && !n.target.isClone && n.target.side !== b.side) bodyN++;
    else fieldN++;
  });
  return { total:total, bodyN:bodyN, fieldN:fieldN };
}
/* 连线自动引爆 CD：基础 3 秒，地图上每有一颗钉子减少 0.1%（下限保留 10%，防极端长局归零） */
function nobaraAutoCd(b){
  return 3 * Math.max(0.1, 1 - nobaraNailCounts(b).total * 0.001);
}
/* 芻灵咒法引爆：场上每根钉子（墙上/地上/敌人身上）形成一条连线，
   每两条连线命中造成 2.4 点伤害（每条 1.2 点）；无钉子增伤（敌方身上每根钉子的百分比增伤已取消）。
   copyDmg 为乙骨复制时锁定的原引爆伤害（连线数×1.2），复制释放时按此结算 */
function nobaraDetonate(b, bonus, copyDmg){
  var foe = foeOf(b);
  if (!foe.alive) return;
  var bodyN = 0, total = 0, pts = [], allPts = [];
  S.nails.forEach(function(n){
    allPts.push({ x:n.x, y:n.y });
    if (n.ownerUid != null ? n.ownerUid !== b.uid : n.owner !== b.side) return;
    total++;
    pts.push({ x:n.x, y:n.y });
    if (n.state === "body" && n.target && !n.target.isClone && n.target.side !== b.side) bodyN++;
  });
  if (total === 0 && copyDmg == null) return; /* 场上没钉子、没有连线，引爆落空 */
  if (!pts.length) pts = allPts; /* 复制释放：借场上现有钉子的连线打向敌方 */
  S.stats.resonance++;
  if (b.type === "nobara") maybeCopySkill(b, "resonance", total * 1.2); /* 复制锁定本次连线伤害（连线数×1.2） */
  sfx("resonance");
  S.shake = Math.max(S.shake, 6);
  if (!S.headless && pts.length)
    S.nailLines.push({ pts:pts, fx:foe.x, fy:foe.y, t:0.45, maxT:0.45 });
  addParticles(foe.x, foe.y, 30, "#38bdf8", 280, 0.55, 4.5); /* 蓝色连线特效 */
  if (!S.headless) S.waves.push({ x:foe.x, y:foe.y, r:12, maxR:110, life:0.42, maxLife:0.42, color:"#38bdf8" });
  var dmg = (copyDmg != null ? copyDmg : total * 1.2); /* 每两条连线命中 2.4 点（每条 1.2 点），无钉子增伤 */
  if (S.time < b.nailBuffUntil) dmg *= 2; /* 发簪后钉子伤害翻倍 */
  var dealt = dealDamage(foe, dmg, b, { skill:true, noCount:true, bonus:bonus, color:"#38bdf8", big:true });
  /* 所有钉子都不会消失：引爆后身上的、地上和墙上的钉子全部保留，可反复连线 */
  if (bodyN > 0 && b.alive && S.phase === "fight"){
    b.dollCharges = Math.min(2, b.dollCharges + 1);
    S.stats.dollGain++;
    addParticles(b.x, b.y, 16, "#38bdf8", 170, 0.45, 4);
  }
  return dealt;
}
/* 瓦落瓦落：自身周围范围斩击 8 点并击退 */
function nanamiWallSlash(b, foe, bonus){
  S.stats.wallSlash++;
  if (b.type === "nanami") maybeCopySkill(b, "wallSlash");
  sfx("wallSlash");
  var baseA = Math.atan2(foe.y - b.y, foe.x - b.x);
  for (var i=-1;i<=1;i++)
    S.slashFx.push({ x:b.x + Math.cos(baseA + i*0.7)*70, y:b.y + Math.sin(baseA + i*0.7)*70,
      ang:baseA + i*0.7 + 0.6, t:0.3, maxT:0.3, color:"#fde68a", len:150 });
  addParticles(b.x, b.y, 26, "#fde68a", 260, 0.5, 4.5);
  if (!S.headless) S.waves.push({ x:b.x, y:b.y, r:14, maxR:320, life:0.4, maxLife:0.4, color:"#eab308" });
  if (foe.alive && Math.hypot(foe.x - b.x, foe.y - b.y) < 320 + foe.r*0.4){
    var kd = Math.hypot(foe.x - b.x, foe.y - b.y) || 1;
    dealDamage(foe, 8, b, { skill:true, pctDmg:0.015, bonus:bonus, color:"#fde68a", big:true, /* 瓦落瓦落咒术交流会额外敌方最大生命 1.5%（只算主目标） */
      kx:(foe.x-b.x)/kd, ky:(foe.y-b.y)/kd, kpow:420 });
    if (S.phase !== "fight") return;
  }
  S.clones.forEach(function(c){
    if (c.alive && c.side !== b.side && c.uid !== foe.uid &&
        Math.hypot(c.x - b.x, c.y - b.y) < 310 + c.r*0.4){
      var ckd = Math.hypot(c.x - b.x, c.y - b.y) || 1;
      dealDamage(c, 8, b, { skill:true, noCount:true, bonus:bonus, color:"#fde68a", quiet:true,
        kx:(c.x-b.x)/ckd, ky:(c.y-b.y)/ckd, kpow:380 });
    }
  });
}
/* 新角色命中计数（dealDamage 统一调用；自身技能以 noCount 排除） */
function registerNewHit(source, target, opts){
  if (!source.alive || S.phase !== "fight" || !canUseSkills(source)) return;
  var t = source.type;
  if (t === "yuji" && (opts.collision || opts.divergent)){
    source.yujiHits++; source.yujiSoulHits++;
    if (source.yujiHits >= 4){ /* 黑闪：命中 4 次，下一次撞击必定黑闪翻倍 */
      source.yujiHits = 0;
      source.blackFlashReady = true; source.blackFlashMul = 2;
      maybeCopySkill(source, "blackFlash", null, 2);
      addParticles(source.x, source.y, 18, "#111827", 200, 0.45, 4.5);
      addParticles(source.x, source.y, 10, "#dc2626", 150, 0.4, 3.5);
    }
    if (source.yujiSoulHits >= 15 && S.phase === "fight" && target.alive){ /* 魂之解 */
      source.yujiSoulHits = 0;
      soulSlash(source, target);
    }
  } else if (t === "nanami" && opts.collision){
    source.nanamiHits++;
    if (source.nanamiHits >= 4){ /* 黑闪：累计命中 4 次，下一次撞击三倍 */
      source.nanamiHits = 0;
      source.blackFlashReady = true; source.blackFlashMul = 3;
      maybeCopySkill(source, "blackFlash", null, 3);
      addParticles(source.x, source.y, 18, "#111827", 200, 0.45, 4.5);
      addParticles(source.x, source.y, 10, "#eab308", 150, 0.4, 3.5);
    }
  } else if (t === "jogo"){
    source.jogoHits++; source.jogoMeteorHits++;
    if (source.jogoHits >= 4 && S.phase === "fight"){ /* 火山喷发 */
      source.jogoHits = 0;
      jogoErupt(source, target);
    }
    if (source.jogoMeteorHits >= 10 && S.phase === "fight" && target.alive){ /* 陨石 */
      source.jogoMeteorHits = 0;
      jogoMeteor(source, target);
    }
  }
  /* 新宿五条不再有命中 5 次必定黑闪：黑闪改为每第 2 次强化普攻附带（见主球/召唤物撞击结算） */
  /* 钉崎连线引爆不再靠命中计数：碰撞三次或每 3 秒自动触发 */
}

/* 复制：对方释放技能时 70% 概率复制储存，储存无上限；领域不能复制 */
var COPY_LABELS = { ao:"苍", aka:"赫", murasaki:"茈", arrow:"炎", kai:"解", hachi:"捌",
  pierce:"血", supernova:"星", bloodArmor:"铠", vortex:"漩", curse:"咒",
  shikigami:"式", mahoraga:"虚", mahoragaSword:"剑", mahoragaDash:"突", clone:"分",
  freezeNaoya:"帧", transform:"形", discharge:"电", beast:"兽",
  thunder:"雷", domainSukuna:"厨", domainGojo:"空", train:"车",
  door:"门", healRoll:"愈", fever:"热", jackpot:"奖", yun:"云", tojiStab:"逆",
  thinIce:"冰", spaceFold:"折", sword:"刀", rika:"爪", shadowStep:"影", skyNet:"网", burnTripleSlash:"三",
  soulSlash:"魂", hairCannon:"炮", granite:"岩", overload:"载", erupt:"喷", meteor:"陨",
  resonance:"鸣", hairpin:"簪", wallSlash:"瓦", blackFlash:"黑", dashPunch:"冲", dragon:"龙", slit:"裂", rikaCannon:"炮",
  makiSweep:"游", maiShot:"构", makiDash:"缚", kaiTrue:"解", hachiTrue:"捌", zeroKai:"零", hyakki:"百",
  kenjakuCurse:"灵", kenjakuVortex:"涡", yukiHeavy:"怒", hanamiSeed:"种", hanamiTree:"树", hanamiLaser:"光", dagonFish:"鱼", dagonShark:"鲨", higurumaHammer:"锤", iceStorm:"霜", iceGiant:"锥",
  yorozuLine:"线", yorozuBind:"缚", yorozuArmor:"甲", yorozuTrueSphere:"真", kaiTen:"解", hachiTen:"捌", tenSpace:"空", zeroKaiTen:"零" };
function maybeCopySkill(source, kind, dmg, extra){
  if (!S || S.phase !== "fight" || !source) return;
  if (kind === "domainSukuna" || kind === "domainGojo" || kind === "domainJogo") return; /* 领域不能复制 */
  if (source.isClone && !source.isMahoraga) return;
  var yuta = enemyMainWhere(source.side, function(m){ return m.type === "yuta"; });
  if (!yuta) return;
  if (rng() >= 0.7) return;
  /* 原原本本复制：锁定原技能的伤害倍率与形态参数，释放时效果伤害与原版一致；
     新宿复制 Boss 技能时除掉 Boss 伤害倍率，乙骨不白嫖 Boss 加成 */
  var copyBonus = sourceBonus(source);
  if (source.isBoss && source.bossDmgMul) copyBonus /= source.bossDmgMul;
  yuta.copyQueue.push({ kind:kind, dmg:dmg, bonus:copyBonus, extra:extra });
  S.stats.copyStored++;
  /* 储存达到 3 个或以上：改为每 0.8 秒发射一次，当前等待也立刻缩短到 0.8 秒 */
  if (yuta.copyQueue.length >= 3 && yuta.copyT > 0.8) yuta.copyT = 0.8;
  sfx("copyStore", 0.8);
  addParticles(yuta.x, yuta.y, 14, "#e2e8f0", 170, 0.45, 3.5);
  addParticles(yuta.x, yuta.y, 8, "#f9a8d4", 130, 0.4, 3);
}
/* 释放复制的技能：伤害与效果与原版相同 */
function executeCopiedSkill(b, item){
  var foe = foeOf(b);
  if (!foe.alive || !b.alive) return false;
  var kind = item.kind, i, kd;
  if (kind === "domainSukuna" || kind === "domainGojo") return false; /* 领域不能复制/释放 */
  if (kind === "aka" && item.extra >= 6){ /* 复制近战赫：同样瞬移到敌方身后释放，12 伤害弹飞到对侧、撞墙追加 6 血（extra：6 近战赫 / 7 咒术逆转·近战赫命中额外回 10 血） */
    castShinjukuMeleeAka(b, foe, null, item.extra === 7, true, item.dmg || 12, item.bonus); }
  else if (kind === "aka" && item.extra >= 4){ /* 复制手赫：红色圆圈包裹自身、0.2 秒后扩大爆炸，敌方被复制最大苍吸住同样必定炸到（extra：4 手赫 / 5 咒术逆转·手赫） */
    startHandAka(b, item.extra === 5, true, item.dmg || 12, item.bonus); }
  else if (kind === "aka"){ sfx("akaCast"); var cpAka = fireProjectile(b, "aka", aimAngle(b, foe, 598), 598, item.dmg || 9, item.extra >= 2 ? 13 : 11, item.bonus);
    if ((item.extra === 1 || item.extra === 3) && cpAka) cpAka.reverseAka = true; /* 复制反转术式赫/咒术逆转赫同样命中额外回 10 血 */
    if (item.extra >= 2 && cpAka) cpAka.shinjuku = true; /* 复制新宿发射赫同样命中弹飞到地图另一侧、撞墙追加 6 血（extra：1 反转 / 2 新宿发射赫 / 3 新宿咒术逆转赫） */ }
  else if (kind === "murasaki"){ sfx("murasakiCast"); fireProjectile(b, "murasaki", aimAngle(b, foe, 510), 510, item.dmg || 20, 17, item.bonus); }
  else if (kind === "ao"){
    foe.aoDamaged = false;
    if (item.extra === 1){ /* 复制最大苍：同样在离自身 150 处绕自身旋转 2 秒、体型为原来的七成、绕圈速度放慢并带蓝色拖尾、吸住对手一起旋转 */
      var cpOrbitA = Math.atan2(foe.y - b.y, foe.x - b.x);
      S.vortexes.push({ x:clamp(b.x + Math.cos(cpOrbitA)*150, 36, ARENA-36),
        y:clamp(b.y + Math.sin(cpOrbitA)*150, 36, ARENA-36), t:2, owner:b.side, source:b, bonus:item.bonus,
        dmgTotal: item.dmg || 9, orbit:true, maxAo:true, orbitAngle:cpOrbitA, orbitRadius:150, orbitSpeed:2.9,
        orbitRange:300, pull:3200, pullCap:900, captureRadius:128, captured:null, releasedUid:0, trail:[] });
      addText(b.x, b.y - b.r - 18, "最大苍", "#38bdf8", 19);
    } else {
      var va = rand(0, Math.PI*2), vd = rand(18, 52);
      var cpShinjukuAo = (item.dmg || 7) >= 9; /* 复制新宿普通苍同样吸力加强 */
      S.vortexes.push({ x:clamp(foe.x + Math.cos(va)*vd, 40, ARENA-40),
        y:clamp(foe.y + Math.sin(va)*vd, 40, ARENA-40), t:1, owner:b.side, source:b, bonus:item.bonus,
        dmgTotal: item.dmg || 7,
        range: cpShinjukuAo ? 300 : 247, pull: cpShinjukuAo ? 2400 : 1500,
        pullCap: cpShinjukuAo ? 780 : 560 });
    }
    sfx("ao");
  }
  else if (kind === "arrow"){ sfx("arrowCast"); fireProjectile(b, "arrow", aimAngle(b, foe, 570), 570, item.dmg || 8, item.dmg >= 15 ? 13 : 9, item.bonus); }
  else if (kind === "kai"){
    /* 复制解按解射程选目标：死灭回游本体超出射程、召唤物在内时改斩召唤物 */
    var cpKaiTarget = attackTargetOf(b, kaiRangeOf(b));
    S.slashWarns.push({ x:cpKaiTarget.x, y:cpKaiTarget.y, ang:rand(0, Math.PI), t:0.2, owner:b.side, source:b, foe:cpKaiTarget, copied:true, bonus:item.bonus });
  }
  else if (kind === "kaiTrue"){
    /* 复制原身解同样：前摇 0.2 秒，目标选择同复制解 */
    var cpTrueKaiTarget = attackTargetOf(b, kaiRangeOf(b));
    S.slashWarns.push({ x:cpTrueKaiTarget.x, y:cpTrueKaiTarget.y, ang:rand(0, Math.PI),
                        t: 0.2,
                        owner:b.side, source:b, copied:true, bonus:item.bonus,
                        trueKai:true, dmg:item.dmg || 3 });
  }
  else if (kind === "hachiTrue"){ startTrueHachi(b, foe, item.bonus, !!item.dmg); }
  else if (kind === "kaiTen"){ castTenKai(b, attackTargetOf(b, kaiRangeOf(b)), item.bonus, item.dmg || 3); } /* 复制十影解：必中原样伤害、命中回 1 血，不叠空间层；死灭回游本体超出射程时改斩召唤物 */
  else if (kind === "hachiTen"){ startTenHachi(b, foe, item.bonus); } /* 复制十影捌：三连斩回血原样，不计领域 */
  else if (kind === "tenSpace"){ fireTenSpace(b, foe, item.extra === 1, item.dmg != null ? item.dmg : 50, item.bonus); } /* 复制空间层原样（extra 1=空间斩、伤害为释放时层数×0.5%敌方最大生命值可为 0 / extra 0=网格斩 50，空间斩同样突破墙壁） */
  else if (kind === "zeroKai"){ startZeroKai(b, foe, item.bonus); }
  else if (kind === "zeroKaiTen"){ startZeroKai(b, foe, item.bonus, true); } /* 复制十影零解：每斩回 1 血 */
  else if (kind === "hachi"){
    for (i=0;i<3;i++) S.events.push({ at:S.time + 0.12 + i*0.16, kind:"hachi", source:b, foe:foe, idx:i, copied:true, bonus:item.bonus });
  }
  else if (kind === "pierce"){ firePierce(b, item.bonus); }
  else if (kind === "supernova"){
    sfx("bloodShot", 0.8);
    for (i=0;i<3;i++){
      var sna = i * Math.PI*2/3 + rand(0, 0.8);
      S.bloodOrbs.push({ owner:b.side, source:b, foe:foe, ang:sna, dist:54, t:0.5, bonus:item.bonus,
        x:clamp(foe.x + Math.cos(sna)*54, 14, ARENA-14),
        y:clamp(foe.y + Math.sin(sna)*54, 14, ARENA-14) });
    }
  }
  else if (kind === "bloodArmor"){
    b.bloodArmorUntil = S.time + 5;
    sfx("bloodArmor");
    addParticles(b.x, b.y, 30, "#dc2626", 260, 0.6, 5);
    heal(b, 10);
  }
  else if (kind === "vortex"){
    sfx("vortexShot");
    var cpVortexTarget = attackTargetOf(b, 1200); /* 复制漩涡射程同原版 500×2.4 */
    var vang = aimAngle(b, cpVortexTarget, 500);
    S.projectiles.push({ kind:"vortexShot", owner:b.side, source:b, aimTarget:cpVortexTarget,
      x:b.x + Math.cos(vang)*(b.r + 12), y:b.y + Math.sin(vang)*(b.r + 12),
      vx:Math.cos(vang)*500, vy:Math.sin(vang)*500, r:19, dmg:item.dmg || 14,
      life:2.4, hitIds:{}, noCount:true, copied:true, castBonus:item.bonus });
  }
  else if (kind === "hyakki"){ summonHyakki(b, item.bonus); }
  else if (kind === "curse"){ var cc = summonCurse(b, item.extra); if (cc) cc.dmgBonus = item.bonus; }
  else if (kind === "dragon"){ summonDragon(b, item.bonus); }
  else if (kind === "slit"){ summonSlitWoman(b, item.bonus); }
  else if (kind === "shikigami"){
    summonShikigami(b, item.extra, item.bonus); /* 轮换式神/鵺/蟾蜍/圆鹿原样释放，伤害倍率锁定 */
  }
  else if (kind === "mahoraga"){ var mc = summonMahoraga(b); if (mc) mc.dmgBonus = item.bonus; }
  else if (kind === "mahoragaSword"){
    /* 复制退魔之剑按剑程 250 选目标：本体不在内、召唤物在内时改砍召唤物 */
    var cpSwordTarget = attackTargetOf(b, 250);
    sfx("slash", 1.15);
    S.slashFx.push({ x:cpSwordTarget.x, y:cpSwordTarget.y, ang:rand(0, Math.PI), t:0.28, maxT:0.28, color:"#e7e5e4", len:150 });
    dealDamage(cpSwordTarget, 5, b, { skill:true, noCount:true, summonAtk:true, bonus:item.bonus, lifestealFrom:b, color:"#e7e5e4", big:true }); /* 复制退魔之剑挥刀 5 点 + 召唤物基础伤害 1 点，5% 吸血一并复制 */
  }
  else if (kind === "mahoragaDash"){
    /* 复制魔虚罗冲刺砍击：乙骨本人冲向对方，撞上砍 10 点（原样）；
       本体不在冲刺距离 342 内、召唤物在内时改冲召唤物 */
    sfx("makiDash");
    var cpDashTarget = attackTargetOf(b, 342);
    var mdA = Math.atan2(cpDashTarget.y - b.y, cpDashTarget.x - b.x);
    b.vx = Math.cos(mdA) * 760; b.vy = Math.sin(mdA) * 760;
    b.dashT = 0.45; b.mahoDashUntil = S.time + 0.45; b.mahoDashHit = false; b.mahoDashBonus = item.bonus;
    addParticles(b.x, b.y, 22, "#e7e5e4", 240, 0.45, 4.5);
    addText(b.x, b.y - b.r - 16, "冲刺砍击", "#e7e5e4", 16);
  }
  else if (kind === "clone"){ var clc = spawnClone(b); if (clc) clc.dmgBonus = item.bonus; }
  else if (kind === "freezeNaoya"){
    var fd = dealDamage(foe, 8, b, { skill:true, noCount:true, noStackDrop:true, bonus:item.bonus, color:"#fde68a" });
    if (fd > 0 && S.phase === "fight" && foe.alive){ applyStun(foe, 1); heal(b, 10); } /* 定格 = 眩晕级 */
  }
  else if (kind === "transform"){ applyTransform(foe); }
  else if (kind === "discharge"){
    for (i=0;i<3;i++) S.events.push({ at:S.time + 0.05 + i*0.19, kind:"discharge", source:b, foe:foe, idx:i, copied:true, bonus:item.bonus });
  }
  else if (kind === "beast"){
    b.beastUntil = S.time + 6; b.beastTickT = 0.55 * MAP_CD_MUL; b.beastDashT = 1.1 * MAP_CD_MUL; b.beastBonus = item.bonus;
    sfx("beast");
    addParticles(b.x, b.y, 34, "#facc15", 280, 0.6, 5);
  }
  else if (kind === "thunder"){
    S.events.push({ at:S.time + 0.06, kind:"thunder", source:b, foe:foe, dmg:item.dmg || 10, copied:true, bonus:item.bonus });
  }
  else if (kind === "train"){
    sfx("train");
    var dir = foe.x >= ARENA/2 ? 1 : -1;
    S.trains.push({ x: dir > 0 ? -110 : ARENA + 110, y: foe.y, vx: dir * 620, life: 1.4 });
    dealDamage(foe, 15, b, { skill:true, noCount:true, pctDmg:0.02, bonus:item.bonus, color:"#fbbf24", big:true, kx:dir, ky:0, kpow:720 }); /* 复制火车撞原样 15 点 + 强击退，咒术交流会同样额外敌方最大生命 2% */
  }
  else if (kind === "door"){
    sfx("door");
    if (tryBlockSkill(foe, b) || tryGojoBarrier(foe, b) || tryYorozuBlock(foe, b)){
      /* 被格挡则整段无效 */
    } else if (!(foe.type === "hakari" && S.time < foe.jackpotUntil)){
      applyStun(foe, 1); /* 复制电车门夹击同样是眩晕 1 秒 */
      if (!controlImmune(foe)) foe.doorUntil = S.time + 1;
    }
  }
  else if (kind === "healRoll"){ heal(b, 10); }
  else if (kind === "fever"){ b.feverUntil = S.time + 6; sfx("fever"); }
  else if (kind === "jackpot"){
    b.jackpotUntil = S.time + 8; b.jackpotHealAcc = 0;
    sfx("jackpot");
    addParticles(b.x, b.y, 40, "#fbbf24", 280, 0.8, 5);
  }
  else if (kind === "yun"){
    for (i=0;i<3;i++) S.events.push({ at:S.time + 0.14 + i*0.2, kind:"tojiYun", source:b, foe:foe, idx:i, copied:true, bonus:item.bonus });
  }
  else if (kind === "tojiStab"){
    var tpA = Math.atan2(-foe.vy, -foe.vx);
    if (!isFinite(tpA)) tpA = rand(0, Math.PI*2);
    tpA += rand(-0.85, 0.85);
    var tpD = foe.r + b.r + 26;
    b.x = clamp(foe.x + Math.cos(tpA)*tpD, b.r, ARENA - b.r);
    b.y = clamp(foe.y + Math.sin(tpA)*tpD, b.r, ARENA - b.r);
    var stabAng = Math.atan2(foe.y - b.y, foe.x - b.x);
    b.vx = Math.cos(stabAng) * 55; b.vy = Math.sin(stabAng) * 55;
    b.stabT = 0.35;
    sfx("teleport");
    S.events.push({ at:S.time + 0.35, kind:"tojiStab", source:b, foe:foe, ang:stabAng, copied:true, bonus:item.bonus });
  }
  else if (kind === "thinIce"){ uroThinIce(b, foe, item.bonus, !!item.extra); } /* 复制薄冰碎按当次形态（普通 14 / 全图 32） */
  else if (kind === "spaceFold"){ sfx("spaceFold"); teleportBehind(b, foe); b.foldBoost = true; b.foldBoostDmg = 32; } /* 复制空间折叠原样 32 点 */
  else if (kind === "sword"){
    sfx("swordWave");
    fireProjectile(b, "sword", aimAngle(b, foe, 560), 560, 10, 10, item.bonus); /* 复制刀斩原样 10 点 */
  }
  else if (kind === "rika"){
    /* 复制里香爪击按爪击范围 215 选目标：本体不在内、召唤物在内时改抓召唤物 */
    var cpRikaTarget = attackTargetOf(b, 215);
    sfx("rikaClaw");
    S.slashFx.push({ x:cpRikaTarget.x, y:cpRikaTarget.y, ang:rand(0, Math.PI), t:0.3, maxT:0.3, color:"#f9a8d4", len:118 });
    dealDamage(cpRikaTarget, item.dmg || 7, b, { skill:true, noCount:true, summonAtk:true, pctDmgAll:0.01, bonus:item.bonus, color:"#f9a8d4" }); /* 复制里香爪击原样（常态 7/常驻 9 + 召唤物基础伤害 1 点，同样附加 1% 最大生命） */
  }
  else if (kind === "shadowStep"){ sfx("shadowStep"); teleportAway(b, foe); b.shadowBoost = true; b.shadowBoostDmg = 8; } /* 复制影子潜行：同样瞬移到远离对方处，伏黑撞击 4 翻倍，原样 8 */
  else if (kind === "burnTripleSlash"){ fireBurnTripleSlash(b, foe, item.bonus); } /* 复制普通宿球灼烧三道高速斩击：三道合计 8 点、620 速、穿楼扣四分之一 */
  else if (kind === "soulSlash"){ soulSlash(b, foe, item.bonus); }
  else if (kind === "hairCannon"){ fireHairCannon(b, item.bonus, item.extra); }
  else if (kind === "rikaCannon"){ fireRikaCannon(b, foe, item.bonus); } /* 复制里香激光能量炮原样共 21 点 */
  else if (kind === "granite"){ graniteBlast(b, foe, item.bonus); }
  else if (kind === "overload"){
    b.overloadUntil = S.time + 3; b.overloadAcc = 0; b.overloadCdPending = true;
    b.skillCdCut = 1; /* 复制过载同样：CD -1 秒只持续 3 秒 */
    sfx("overload");
    addParticles(b.x, b.y, 34, "#e5e7eb", 280, 0.6, 5);
  }
  else if (kind === "erupt"){ jogoErupt(b, foe, item.bonus); }
  else if (kind === "meteor"){ jogoMeteor(b, foe, item.bonus); }
  else if (kind === "resonance"){ nobaraDetonate(b, item.bonus, item.dmg); } /* 复制芻灵咒法：按复制时锁定的连线伤害（连线数×1.2）结算 */
  else if (kind === "hairpin"){
    b.nailBuffUntil = S.time + 4;
    sfx("hairpin");
    var hpImmune2 = controlImmune(foe);
    var hpDealt2 = dealDamage(foe, 2, b, { skill:true, noCount:true, bonus:item.bonus, color:"#d6a94f" });
    if (hpDealt2 > 0 && S.phase === "fight" && foe.alive){
      if (hpImmune2) showImmune(foe); else applyRoot(foe, 1); /* 复制发簪禁锢 1 秒 */
    }
  }
  else if (kind === "wallSlash"){ nanamiWallSlash(b, foe, item.bonus); }
  else if (kind === "blackFlash"){
    b.blackFlashReady = true; b.blackFlashMul = item.extra || 2;
    addParticles(b.x, b.y, 18, "#111827", 200, 0.45, 4.5);
  }
  else if (kind === "dashPunch"){
    var cpDashPunchTarget = attackTargetOf(b, 324); /* 复制体术冲刺距离同原版 */
    var dpa = Math.atan2(cpDashPunchTarget.y - b.y, cpDashPunchTarget.x - b.x);
    b.vx = Math.cos(dpa) * 720; b.vy = Math.sin(dpa) * 720;
    b.dashT = 0.45; b.dashHitReady = true;
    sfx("dashPunch");
    addParticles(b.x, b.y, 20, "#fb7185", 220, 0.45, 4);
  }
  else if (kind === "makiSweep"){
    sfx("makiSweep");
    S.slashFx.push({ x:foe.x, y:foe.y, ang:rand(0, Math.PI), t:0.28, maxT:0.28, color:"#4ade80", len:150 });
    var swKd = Math.hypot(foe.x - b.x, foe.y - b.y) || 1;
    dealDamage(foe, 8, b, { skill:true, noCount:true, bonus:item.bonus, color:"#4ade80", big:true,
      kx:(foe.x - b.x)/swKd, ky:(foe.y - b.y)/swKd, kpow:420 });
    if (S.phase === "fight") makiSweepSplash(b, foe, item.bonus);
  }
  else if (kind === "maiShot"){ fireMaiShots(b, foe, !!item.extra, item.bonus, 1); }
  else if (kind === "makiDash"){ startMakiDash(b, item.bonus); }
  else if (kind === "kenjakuCurse"){ fireKenjakuCurses(b, foe, item.bonus, item.dmg || 1, !!item.extra); }
  else if (kind === "kenjakuVortex"){ fireKenjakuVortex(b, attackTargetOf(b, 1196), item.bonus, item.dmg, !!item.extra); } /* 复制漩涡射程 460×2.6=1196，本体不在内改打召唤物 */
  else if (kind === "yukiHeavy"){ startYukiHeavy(b, item.bonus); }
  else if (kind === "hanamiSeed"){ hanamiPlantBatch(b, item.bonus); }
  else if (kind === "hanamiTree"){ hanamiTreeSeed(b, item.bonus); }
  else if (kind === "hanamiLaser"){ fireHanamiLaser(b, foe, item.bonus); }
  else if (kind === "dagonFish"){ fireDagonFish(b, foe, item.bonus); }
  else if (kind === "dagonShark"){ summonShark(b, item.bonus); }
  else if (kind === "higurumaHammer"){ higurumaHammer(b, attackTargetOf(b, 96 + foe.r + 18), item.bonus); } /* 复制木槌按挥击圈选目标 */
  else if (kind === "iceStorm"){ castFrostStorm(b, foe, item.bonus); } /* 复制里梅霜凪原样：锥形风暴 15 血 + 冰冻 2 秒 */
  else if (kind === "iceGiant"){ castGiantIceCone(b, foe, item.bonus); } /* 复制巨大冰锥：25 血 + 7 层印记 + 减速 80% */
  else if (kind === "yorozuLine"){ fireYorozuLine(b, attackTargetOf(b, 988), item.bonus); } /* 复制金属连线 7 血（笔直细线，射程 760×1.3=988，本体不在内改射召唤物） */
  else if (kind === "yorozuBind"){
    /* 复制飞球禁锢：小球飞向对手禁锢 2 秒（黑色禁锢特效） */
    sfx("yorozuBind");
    addText(foe.x, foe.y - foe.r - 22, "液态金属禁锢", "#f8fafc", 18);
    addParticles(foe.x, foe.y, 30, "#000000", 250, 0.55, 5);
    addParticles(foe.x, foe.y, 14, "#17171c", 190, 0.5, 4.5);
    if (!S.headless) S.yorozuFx.push({ kind:"bind", x:b.x, y:b.y, foe:foe, count:4, t:0.45, maxT:0.45 });
    if (tryBlockSkill(foe, b) || tryGojoBarrier(foe, b) || tryDollBlock(foe, b) || tryYorozuBlock(foe, b)){
      /* 禁锢被整段挡下 */
    } else if (controlImmune(foe)) showImmune(foe);
    else if (!(foe.type === "hakari" && S.time < foe.jackpotUntil)){
      if (applyRoot(foe, 2)){
        foe.yorozuBoundUntil = S.time + 2;
        advanceTrueSphereOnBind(b, foe); /* 复制禁锢成功同样使复制真球向敌方移动一小段 */
      }
    }
  }
  else if (kind === "yorozuArmor"){ applyYorozuArmor(b, item.bonus); } /* 复制虫甲（白纹）：三项 +30% */
  else if (kind === "yorozuTrueSphere"){ summonTrueSphere(b, item.bonus); } /* 复制真球 */
  else if (kind === "skyNet"){
    b.netCharges++;
    sfx("skyNet", 0.8);
    addParticles(b.x, b.y, 16, "#7dd3fc", 180, 0.45, 3.5);
  }
  else return false;
  return true;
}
