"use strict";
/* 十影宿球：开局召唤嵌合兽鄂吐与魔虚罗（各宿球三分之一血量），受伤 70% 转移给鄂吐→魔虚罗；
   解每秒必中、命中回 1 血，魔虚罗每 3 秒适应一次、适应满 4 次后 0.3 秒一斩并叠空间层
   （每 25 层网格斩 50、每 25 层各一次不消耗层数，特效同原身网格斩但更巨大；
   空间斩基础伤害 0、每层 +0.5%敌方最大生命值（最高 100 层、叠满 50%敌方最大生命值），
   叠满 100 层释放，血量掉到 5% 或以下不管层数
   自动释放并抵挡所有技能伤害 1 秒（致命一击留 1 血释放，见 06-combat），整场一次、触发后清零，
   特效两倍纯白且突破墙壁贯穿全图，必中敌方本体、不被屏障/格挡/闪避/反弹挡掉）；
   每三次解命中捌三连斩回血，捌释放两次开伏魔御厨子（效果/特效同原身，内置 CD 3 秒）；
   零解 10 斩每次计入空间斩叠层；领域 15 斩仅原身形态开启后（双召唤阵亡）每次计入、召唤物活着时不计入
   （均不要求适应满，见 hookDomain 与零解事件结算）；
   鄂吐与魔虚罗都阵亡后解锁原身零解（startZeroKai，触发/效果同原身、每斩回 1 血）。
   召唤物 tenKind 区分（"agito"/"mahoraga"），不设 isMahoraga：不走伏黑魔虚罗的续战与适应减伤，
   宿球倒下即落败。数值都在 00-config.js 的 sukunaTen tune 里。 */

/* 当前承伤召唤物：鄂吐活着先给鄂吐，鄂吐死后给魔虚罗，都死了返回 null（宿球全额承受） */
function tenTransferTarget(b){
  if (!b || b.type !== "sukunaTen") return null;
  if (b.tenAgito && b.tenAgito.alive) return b.tenAgito;
  if (b.tenMaho && b.tenMaho.alive) return b.tenMaho;
  return null;
}
function makeTenSummon(owner, kind, sideSign){
  var c = baseEntity("sukunaTen", owner.side);
  c.isClone = true; c.isShikigami = true; c.tenKind = kind; c.tenOwner = owner; c.ownerRef = owner;
  c.shikiKind = kind === "agito" ? "agito" : "tenMahoraga";
  c.shikiLife = 99999; /* 存在到被打死为止 */
  /* 召唤物血量按地图倍率后的本体血量算（新宿 Boss 本体额外×3/×4.5 不放大召唤物） */
  var summonHp = Math.round(owner.maxHp / (owner.bossHpMul || 1) * tuneOf(owner.def, "summonHpFrac", 1/3)); /* 原图 87 / 咒术交流会 260 */
  c.maxHp = summonHp; c.hp = summonHp;
  c.hitDmg = 0; /* 召唤物伤害只走各自技能，普通撞击不额外掉血 */
  if (kind === "agito"){ c.baseR = 24; c.speedBase = 172; }
  else { c.baseR = 30; c.speedBase = 162; }
  c.baseR *= bossSkillSizeMul(owner); /* 新宿十影当 Boss 时鄂吐与魔虚罗体型×3（碰撞体跟着变大，血量、伤害、CD 不变） */
  c.r = c.baseR;
  c.x = clamp(owner.x + (owner.side === 0 ? -1 : 1) * (owner.r + c.r + 14), c.r, ARENA - c.r);
  c.y = clamp(owner.y + sideSign * (owner.r + c.r + 22), c.r, ARENA - c.r);
  var foe = foeOf(owner), va = Math.atan2(foe.y - c.y, foe.x - c.x) + rand(-0.4, 0.4);
  c.vx = Math.cos(va) * c.speedBase; c.vy = Math.sin(va) * c.speedBase;
  c.stuckX = c.x; c.stuckY = c.y;
  S.clones.push(c);
  addParticles(c.x, c.y, 30, "#1e1b2e", 230, 0.6, 5.5);
  addParticles(c.x, c.y, 16, kind === "agito" ? "#facc15" : "#e7e5e4", 180, 0.5, 4.5);
  if (!S.headless) S.waves.push({ x:c.x, y:c.y, r:10, maxR:c.r*2.6, life:0.45, maxLife:0.45,
    color:kind === "agito" ? "#facc15" : "#e7e5e4" });
  return c;
}
function spawnTenSummons(owner){
  owner.tenAgito = makeTenSummon(owner, "agito", -1);
  owner.tenMaho = makeTenSummon(owner, "mahoraga", 1);
  sfx("shadowSummon", 1.1); sfx("mahoraga", 0.8);
  addText(owner.x, owner.y - owner.r - 26, "嵌合兽鄂吐 · 魔虚罗", "#c4b5fd", 18);
}

/* ===== 宿球本体：解 / 捌 / 领域 / 空间斩 ===== */
/* 解：每秒闪击一次必中 3 点；适应满 4 次后每 0.3 秒一次 1 点，每斩击一次叠 1 层空间斩。
   解每次斩击命中回 1 血（适应前后都回，被格挡/屏障挡下不回；领域斩击回 2 血不变，走 domainSlashHeal）。
   每三次解命中排队释放捌。复制版（bonus 非空）打伤害并原样回血，不计数不叠层。 */
function castTenKai(b, foe, bonus, copiedDmg){
  if (!b.alive || !foe.alive || S.phase !== "fight") return 0;
  var own = bonus == null && b.type === "sukunaTen";
  var dmg = own ? (b.tenAdapted ? tuneOf(b.def, "kaiDmgAdapted", 1) : tuneOf(b.def, "kaiDmg", 3))
                : (copiedDmg || 3);
  if (own){
    S.stats.tenKai++;
    maybeCopySkill(b, "kaiTen", dmg);
  }
  sfx("slash", own && b.tenAdapted ? 0.8 : 1.05);
  var ka = rand(0, Math.PI);
  /* 十影解同款新线条（kaiLine 白边黑芯两端尖，长度旧版 1.5 倍） */
  S.slashFx.push({ x:foe.x, y:foe.y, ang:ka, t:0.24, maxT:0.24, color:"#f8fafc", len:277, kaiLine:true });
  S.slashFx.push({ x:foe.x, y:foe.y, ang:ka + 0.9, t:0.2, maxT:0.2, color:"#7c3aed", len:225, kaiLine:true });
  addParticles(foe.x, foe.y, 14, "#c4b5fd", 220, 0.4, 4);
  var dealt = dealDamage(foe, dmg, b, { skill:true, noCount:true, bonus:bonus, color:"#c4b5fd",
    textSize: own && b.tenAdapted ? 15 : 21 });
  if (dealt > 0 && b.alive && S.phase === "fight"){
    /* 解每次斩击命中回 1 血：小粒子 + 立刻飘 +N，适应后 0.3 秒一斩每斩都飘 */
    var kaiHealAmt = tuneOf(b.def, "kaiHeal", 1) * cullingHealMul(); /* 复制版 def 无此 tune 时默认 1；死灭回游回血翻倍 */
    var kaiReal = Math.min(kaiHealAmt, Math.max(0, b.maxHp - b.hp));
    if (kaiReal > 0){
      b.hp += kaiReal;
      if (own) S.stats.tenKaiHeal += kaiReal;
      addParticles(b.x, b.y, 5, "#4ade80", 90, 0.4, 3);
      showHealText(b, kaiReal); /* 解命中回血立刻飘绿色 +N */
    }
  }
  if (own && S.phase === "fight" && !foe.isClone){
    /* 捌计数/空间层只认斩中本体；死灭回游解改斩召唤物时照常回血、不计数不叠层 */
    if (dealt > 0){
      S.stats.tenKaiHit++;
      b.tenKaiHits = (b.tenKaiHits || 0) + 1;
      if (b.tenKaiHits >= tuneOf(b.def, "hachiEvery", 3)){
        b.tenKaiHits = 0;
        b.tenHachiPending = true; /* 在时间触发里释放，避免伤害结算中重入 */
      }
    }
    if (b.tenAdapted) addTenSpaceLayer(b, foe); /* 适应后每斩击一次叠 1 层（被挡下也算斩击） */
  }
  return dealt;
}
/* 空间层：每 25 层触发一次网格斩 50（每 25 层各一次，不消耗层数，继续往上叠；
   叠满 100 层那一层改为释放空间斩、不再触发网格斩）。
   空间斩基础伤害为 0、每叠 1 层伤害增加敌方最大生命值的 0.5%
   （当前伤害 = 层数×0.5%敌方最大生命值）：最高叠到 100 层，叠满时伤害为敌方最大生命值的 50% 并释放；
   血量掉到最大生命 5% 或以下时不管有没有叠满 100 层都自动释放并抵挡技能伤害 1 秒，
   伤害按当前层数×0.5%敌方最大生命值算（0 层时伤害 0，照样释放）。
   空间斩整场只能触发一次，触发后层数清零。 */
/* 空间斩触发层数：平时 100 层；新宿改为 300 层触发一次（网格斩仍每 25 层） */
function tenSpaceMaxLayers(b){
  return isBossMap() ? 300 : tuneOf(b.def, "spaceLayers", 100);
}
function tenSpaceDamage(b, foe){
  foe = foe || foeOf(b);
  if (!foe) return 0;
  var layers = Math.min(tenSpaceMaxLayers(b), b.tenSpaceLayers || 0);
  return layers * tuneOf(b.def, "spaceDmgFracPerLayer", 0.005) * foe.maxHp;
}
function addTenSpaceLayer(b, foe){
  if (!b.alive || S.phase !== "fight" || b.tenSpaceUsed) return;
  b.tenSpaceLayers = Math.min(tenSpaceMaxLayers(b), (b.tenSpaceLayers || 0) + 1);
  if (b.tenSpaceLayers >= tenSpaceMaxLayers(b)){
    releaseTenSpace(b, foe, false);
    return;
  }
  if (b.tenSpaceLayers % tuneOf(b.def, "gridLayers", 25) === 0){
    b.tenGridCount = (b.tenGridCount || 0) + 1; /* 网格斩不消耗层数 */
    fireTenSpace(b, foe, false, tuneOf(b.def, "gridDmg", 50));
  }
}
/* 释放空间斩（叠满 100 层或低血自动）：伤害 = 当前层数×0.5%敌方最大生命值
   （基础伤害 0、100 层时为敌方最大生命值的 50%），整场一次、触发后层数清零。
   低血自动释放时同时抵挡所有技能伤害 1 秒（spaceGuardDur），保证空间斩释放并命中；
   叠满 100 层正常释放不带这 1 秒抵挡。 */
function releaseTenSpace(b, foe, lowHp){
  if (!b.alive || b.tenSpaceUsed || S.phase !== "fight") return false;
  foe = foe || foeOf(b);
  if (!foe || !foe.alive) return false;
  var dmg = tenSpaceDamage(b, foe);
  b.tenSpaceUsed = true;
  b.tenSpaceLayers = 0; /* 空间斩触发后层数清零 */
  if (lowHp){
    S.stats.tenSpaceLowHp++;
    /* 低血释放同时抵挡所有技能伤害 1 秒，保证空间斩释放出来（抵挡结算见 06-combat dealDamage） */
    b.tenSpaceGuardUntil = S.time + tuneOf(b.def, "spaceGuardDur", 1);
    S.stats.tenSpaceGuard++;
    sfx("barrierBlock", 1.1);
    addText(b.x, b.y - b.r - 48, "抵挡技能伤害", "#ffffff", 18);
    addParticles(b.x, b.y, 36, "#ffffff", 260, 0.55, 5);
    addParticles(b.x, b.y, 22, "#a78bfa", 200, 0.5, 4.5);
    if (!S.headless) S.waves.push({ x:b.x, y:b.y, r:b.r*0.8, maxR:b.r*2.8, life:0.5, maxLife:0.5, color:"#ffffff" });
  }
  fireTenSpace(b, foe, true, dmg);
  return true;
}
/* 血量掉到 5% 或以下自动释放空间斩并抵挡技能伤害 1 秒：伤害结算里即时判定（06-combat），
   时间触发里再兜底检查；致命一击在 06-combat 留 1 血后同样释放，已用过则不再触发 */
function checkTenSpaceLowHp(b){
  if (!b || b.isClone || b.type !== "sukunaTen" || !b.alive || b.hp <= 0 ||
      b.tenSpaceUsed || S.phase !== "fight") return false;
  if (!hpAtMost(b, tuneOf(b.def, "spaceLowHpFrac", 0.05))) return false;
  return releaseTenSpace(b, null, true);
}
/* 空间层飞行物：isUlt=false 是网格斩 50（特效同原身网格斩——无边框平行四边形斩面——但更巨大）；
   isUlt=true 是空间斩（最终终结技，伤害 = 释放时层数×0.5%敌方最大生命值、0~50%敌方最大生命值）：一道贯穿整个地图的单道斩击，
   特效两倍（宽 230%/厚 14% 场宽）、纯白色，可以突破墙壁、贯穿整个地图飞行不被墙壁挡住
   （pierceWall，见 11-update stepProjectiles）。路径上敌方本体与召唤物各结算一次。
   tenSpace 标记十影的斩（网格/空间都不给原身网格回血），tenSpaceUlt 只标记空间斩本体。
   空间斩必中：索敌追踪敌方本体、不能空，不会被屏障/格挡/闪避/乌鹭反弹挡掉（见 11-update stepProjectiles）。 */
function fireTenSpace(b, foe, isUlt, dmg, bonus){
  if (!b.alive || !foe.alive || S.phase !== "fight") return;
  var own = bonus == null && b.type === "sukunaTen";
  if (own){
    if (isUlt) S.stats.tenSpaceUlt++; else S.stats.tenGrid++;
    maybeCopySkill(b, "tenSpace", dmg, isUlt ? 1 : 0); /* 复制锁定本发形态与伤害（空间斩伤害可为 0） */
  }
  var spd = isUlt ? 900 : 620;
  var ang = aimAngle(b, foe, spd);
  var gridW = ARENA * (isUlt ? tuneOf(b.def, "spaceWidthFrac", 2.3) : tuneOf(b.def, "gridWidthFrac", 1.3)); /* 空间斩特效两倍：宽 230% 场宽（原 115%），两端突破墙壁；网格斩同原身斩面但更巨大：宽 130% 场宽（原身 55%） */
  var gridT = ARENA * (isUlt ? tuneOf(b.def, "spaceThickFrac", 0.14) : tuneOf(b.def, "gridThickFrac", 0.26)); /* 空间斩厚 14% 场宽（原 7%，两倍）/ 网格斩面厚 26% 场宽（原身 14%） */
  sfx("slash", isUlt ? 1.6 : 1.4); sfx("domain", 0.6);
  if (isUlt) sfx("domain", 0.45); /* 终结技再叠一层低鸣，霸气拉满 */
  S.shake = Math.max(S.shake, isUlt ? 18 : 12);
  addText(b.x, b.y - b.r - 30, isUlt ? "空间斩! " + (Math.round(dmg * 10) / 10) : "网格斩!", isUlt ? "#ffffff" : "#f87171", isUlt ? 34 : 24);
  addParticles(b.x, b.y, isUlt ? 130 : 44, isUlt ? "#ffffff" : "#ffffff", isUlt ? 560 : 320, 0.7, isUlt ? 7.5 : 5.5); /* 十影网格斩发射粒子白/紫同十字斩面，空间斩不变 */
  addParticles(b.x, b.y, isUlt ? 80 : 26, isUlt ? "#e9d5ff" : "#a78bfa", isUlt ? 430 : 240, 0.65, isUlt ? 7 : 5);
  if (!S.headless) S.waves.push({ x:b.x, y:b.y, r:14, maxR:isUlt ? ARENA*1.25 : 150, life:isUlt ? 0.75 : 0.5, maxLife:isUlt ? 0.75 : 0.5, color:isUlt ? "#ffffff" : "#dc2626" });
  S.projectiles.push({
    kind:"gridSlash", owner:b.side, source:b, copied:bonus != null, tenSpace:true, tenSpaceUlt:!!isUlt, sureHit:!!isUlt, /* 空间斩必中敌方本体（网格斩不带） */
    capMaxHpFrac: (isUlt && isBossMap()) ? 0.4 : 0, /* 新宿空间斩单次对单个对手封顶 40% 最大生命（网格斩不封顶） */
    castBonus: bonus != null ? bonus : sourceBonus(b),
    x: clamp(b.x + Math.cos(ang)*(b.r + gridT*0.3), 4, ARENA - 4),
    y: clamp(b.y + Math.sin(ang)*(b.r + gridT*0.3), 4, ARENA - 4),
    vx: Math.cos(ang)*spd, vy: Math.sin(ang)*spd,
    r: gridT/2, dmg: dmg,
    life: 2.5, hitIds:{}, pierce:true, pierceWall:!!isUlt, /* 空间斩突破墙壁：飞出场地也不消失，贯穿整个地图 */
    pierceBuilding: !isUlt && bonus == null && b.type === "sukunaTen", /* 死灭回游：十影网格斩穿楼（空间斩本就突破墙壁；复制版不穿） */
    gridW: gridW, gridT: gridT, gridSkew: isUlt ? 0 : gridW*0.32, gridHealed:false, /* 斜边比例同原身网格斩（0.32），只是斩面更巨大 */
    born:S.time, slashSeed:rand(0,1000) /* born/seed 只供空间斩全屏特效，机制不变 */
  });
}
/* 捌：快速连斩三下、每下 5 点，每命中一下回血 10 点（三下全中总计 30）。
   捌每释放两次排队展开领域。复制版只打伤害回血，不计领域次数。 */
function startTenHachi(b, foe, bonus){
  if (!b.alive || !foe.alive || S.phase !== "fight") return false;
  var own = bonus == null && b.type === "sukunaTen";
  if (own){
    S.stats.tenHachi++;
    maybeCopySkill(b, "hachiTen");
    b.tenHachiCount = (b.tenHachiCount || 0) + 1;
    if (b.tenHachiCount >= tuneOf(b.def, "domainEveryHachi", 2)){
      b.tenHachiCount = 0;
      b.tenDomainPending = true; /* 内置 CD 3 秒内先等 CD 好再展开（见 timeSkill_sukunaTen） */
    }
  }
  sfx("dashPunch", 1.1); sfx("slash", 1.15);
  var ha = Math.atan2(foe.y - b.y, foe.x - b.x);
  b.vx = Math.cos(ha) * 880; b.vy = Math.sin(ha) * 880;
  b.dashT = Math.max(b.dashT, 0.45);
  b.stuckT = 0; b.stuckX = b.x; b.stuckY = b.y; b.stuckExc = 0;
  addText(b.x, b.y - b.r - 20, "捌", "#c4b5fd", 19);
  addParticles(b.x, b.y, 28, "#7c3aed", 290, 0.5, 5);
  addParticles(b.x, b.y, 14, "#111827", 200, 0.45, 4.5);
  if (!S.headless) S.waves.push({ x:b.x, y:b.y, r:12, maxR:88, life:0.38, maxLife:0.38, color:"#7c3aed" });
  var slashes = tuneOf(b.def, "hachiSlashes", 3);
  for (var hi=0; hi<slashes; hi++)
    S.events.push({ at:S.time + 0.14 + hi*0.14, kind:"tenHachiSlash", source:b, foe:foe, idx:hi,
                    copied:bonus != null, bonus:bonus });
  return true;
}
function handleTenHachiSlash(ev){
  var b = ev.source, foe = ev.foe;
  if (!b.alive || !foe.alive || S.phase !== "fight") return;
  var sideA = Math.atan2(b.y - foe.y, b.x - foe.x) + ev.idx * 2.1;
  b.x = clamp(foe.x + Math.cos(sideA)*(foe.r + b.r + 4), b.r, ARENA - b.r);
  b.y = clamp(foe.y + Math.sin(sideA)*(foe.r + b.r + 4), b.r, ARENA - b.r);
  var faceA = Math.atan2(foe.y - b.y, foe.x - b.x);
  b.vx = Math.cos(faceA) * b.speedBase; b.vy = Math.sin(faceA) * b.speedBase;
  b.stuckT = 0; b.stuckX = b.x; b.stuckY = b.y; b.stuckExc = 0;
  sfx("slash", 1.25);
  S.shake = Math.max(S.shake, 5);
  /* 十影捌两道都换新线条（kaiLine 白边黑芯两端尖，长度旧版 1.5 倍）+ 少量流血 */
  S.slashFx.push({ x:foe.x, y:foe.y, ang:faceA + 0.75, t:0.26, maxT:0.26, color:"#f8fafc", len:240, kaiLine:true });
  S.slashFx.push({ x:foe.x, y:foe.y, ang:faceA - 0.55, t:0.24, maxT:0.24, color:"#7c3aed", len:210, kaiLine:true });
  addParticles(foe.x, foe.y, 22, "#a78bfa", 280, 0.5, 5);
  addBlood(foe.x, foe.y, 8, 200);
  var dealt = dealDamage(foe, tuneOf(b.def, "hachiDmg", 5), b,
    { skill:true, noCount:true, bonus:ev.copied ? ev.bonus : null, color:"#c4b5fd", big:true });
  if (dealt > 0 && b.alive && S.phase === "fight"){
    if (!ev.copied) S.stats.tenHachiHit++;
    var healAmt = tuneOf(b.def, "hachiHealPerHit", 10); /* 每命中一下回 10，三下全中总计 30 */
    if (!ev.copied) S.stats.tenHachiHeal += Math.min(healAmt * cullingHealMul(), Math.max(0, b.maxHp - b.hp));
    heal(b, healAmt);
  }
}
/* 伏魔御厨子（十影）：效果与特效同原身——1.5 秒 15 斩 x 2 点、期间 30% 减伤；
   每斩命中回复 2 点；原身形态开启后（双召唤阵亡）每次斩击计入空间斩叠层共 15 层、召唤物活着时不计入
   （斩击结算见 10-time-skills hookDomain）。内置 CD 3 秒自展开时起算。 */
function startTenDomain(b){
  b.domainT = tuneOf(b.def, "domainDur", 1.5);
  b.domainTick = 0; b.domainHits = 0; b.domainKind = "ten";
  b.tenDomainCdUntil = S.time + skillCdOf(b, tuneOf(b.def, "domainCd", 3));
  S.stats.tenDomain++;
  sfx("domain");
  S.shake = Math.max(S.shake, 9);
  addText(b.x, b.y - b.r - 22, "伏魔御厨子", "#f87171", 20);
  addParticles(b.x, b.y, 46, "#dc2626", 300, 0.7, 5.5);
  addParticles(b.x, b.y, 26, "#7f1d1d", 220, 0.65, 5);
  if (!S.headless) S.waves.push({ x:b.x, y:b.y, r:16, maxR:190, life:0.55, maxLife:0.55, color:"#dc2626" });
}
/* 双召唤阵亡解锁零解：鄂吐与魔虚罗都倒下后，十影宿球获得原身零解（见 startZeroKai，
   触发/效果同原身：每 3 秒瞬移禁锢连斩、每斩回 1 血、承伤上限为最大生命 1/5、
   一次最多叠 3 层领域/2 层捌）。解锁时零解 CD 从 3 秒开始读。 */
function checkTenZeroUnlock(b){
  if (!b.alive || b.tenZeroUnlocked) return false;
  if (!b.tenAgito || !b.tenMaho || b.tenAgito.alive || b.tenMaho.alive) return false;
  b.tenZeroUnlocked = true;
  b.zeroKaiT = tuneOf(b.def, "zeroCd", 3);
  S.stats.tenZeroUnlock++;
  sfx("teleport", 1.1); sfx("domain", 0.7);
  S.shake = Math.max(S.shake, 8);
  addText(b.x, b.y - b.r - 30, "鄂吐·魔虚罗阵亡 零解解锁", "#f87171", 19);
  addParticles(b.x, b.y, 40, "#dc2626", 300, 0.6, 5.5);
  addParticles(b.x, b.y, 24, "#111827", 220, 0.55, 5);
  if (!S.headless) S.waves.push({ x:b.x, y:b.y, r:14, maxR:150, life:0.5, maxLife:0.5, color:"#dc2626" });
  return true;
}
function timeSkill_sukunaTen(b, foe, dt, act){
  if (b.type !== "sukunaTen") return true;
  checkTenSpaceLowHp(b); /* 血量≤5% 自动释放空间斩+抵挡技能伤害 1 秒（伤害结算已即时判定，这里兜底） */
  checkTenZeroUnlock(b); /* 鄂吐与魔虚罗都阵亡：解锁原身零解 */
  if (act && canUseSkills(b) && foe.alive && b.domainT <= 0){
    var kaiCd = b.tenAdapted ? tuneOf(b.def, "kaiCdAdapted", 0.3) : tuneOf(b.def, "kaiCd", 1);
    /* 死灭回游：十影解同样射程上限 600，超出打不出去、CD 停住等进入射程（不叠空间层）；
       本体超出 600、召唤物在 600 内时解改斩最近的召唤物（斩召唤物不计捌/空间层） */
    var tenKaiTarget = attackTargetOf(b, kaiRangeOf(b));
    if (cullingKaiInRange(b, tenKaiTarget) && tickTimer(b, "tenKaiT", dt, kaiCd)){
      castTenKai(b, tenKaiTarget);
      if (S.phase !== "fight") return false;
    }
  }
  if (b.tenHachiPending && act && canUseSkills(b) && foe.alive &&
      S.time >= (b.zeroKaiUntil || 0)){ /* 零解连斩期间捌先排队，等零解结束再释放，不打断零解（同原身） */
    b.tenHachiPending = false;
    startTenHachi(b, foe);
    if (S.phase !== "fight") return false;
  }
  if (b.tenDomainPending && act && canUseSkills(b) && foe.alive &&
      b.domainT <= 0 && S.time >= (b.tenDomainCdUntil || 0)){
    b.tenDomainPending = false;
    startTenDomain(b);
    /* 零解领域层数在领域排队期间已攒满 8 层：排队下一次领域（仍受内置 CD 限制） */
    if ((b.tenZeroDomainCharge || 0) >= 8){ b.tenZeroDomainCharge -= 8; b.tenDomainPending = true; }
  }
  /* 零解（双召唤阵亡后解锁）：每 3 秒瞬移至敌方身旁禁锢 1 秒并黑红连斩，同原身（被控期间计时暂停） */
  if (b.tenZeroUnlocked && act && canUseSkills(b) && foe.alive){
    if (tickTimer(b, "zeroKaiT", dt, tuneOf(b.def, "zeroCd", 3))){
      startZeroKai(b, foe);
      if (S.phase !== "fight") return false;
    }
  }
  return true;
}

/* ===== 鄂吐 ===== */
/* 技能一：敌方脚下电击圆圈，持续 1.25 秒每 0.25 秒电击 6 点，站满共计 30 点 */
function castAgitoZone(c, foe){
  var owner = c.tenOwner;
  S.stats.agitoZone++;
  sfx("zap", 1.1);
  addText(c.x, c.y - c.r - 20, "鄂吐·电击", "#fde047", 17);
  addParticles(c.x, c.y, 26, "#facc15", 260, 0.5, 4.5);
  S.tenZones.push({ x:clamp(foe.x, 30, ARENA - 30), y:clamp(foe.y, 30, ARENA - 30),
    r:tuneOf(owner.def, "agitoZoneRadius", 125) * bossSkillSizeMul(owner), /* Boss 时电击圈范围×3 */ side:c.side, source:c,
    t:tuneOf(owner.def, "agitoZoneDur", 1.25), maxT:tuneOf(owner.def, "agitoZoneDur", 1.25),
    tickT:0, tickEvery:tuneOf(owner.def, "agitoZoneTickEvery", 0.25),
    tickDmg:tuneOf(owner.def, "agitoZoneTickDmg", 6) });
}
function stepTenZones(dt){
  if (!S.tenZones) return true;
  for (var zi=S.tenZones.length-1; zi>=0; zi--){
    var z = S.tenZones[zi];
    z.t -= dt; z.tickT -= dt;
    if (z.tickT <= 0 && z.t > 0){
      z.tickT = z.tickEvery;
      sfx("zap", 0.7);
      var targets = [];
      var main = targetOfSide(1 - z.side);
      if (main && main.alive && Math.hypot(main.x - z.x, main.y - z.y) < z.r + main.r*0.4) targets.push(main);
      S.clones.forEach(function(c){
        if (c.alive && c.side !== z.side && (!main || c.uid !== main.uid) &&
            Math.hypot(c.x - z.x, c.y - z.y) < z.r + c.r*0.4) targets.push(c);
      });
      for (var ti=0; ti<targets.length; ti++){
        var tgt = targets[ti];
        if (!S.headless) S.bolts.push({ x1:z.x + rand(-z.r*0.6, z.r*0.6), y1:z.y - z.r*0.7,
          x2:tgt.x, y2:tgt.y, t:0.16, maxT:0.16, color:"#fde047", width:3, glow:"#facc15" });
        addParticles(tgt.x, tgt.y, 12, "#fde047", 210, 0.4, 4);
        var dealt = dealDamage(tgt, z.tickDmg, z.source,
          { skill:true, noCount:true, color:"#fde047", quiet:!!tgt.isClone });
        if (dealt > 0) S.stats.agitoZoneHit++;
        if (S.phase !== "fight") return false;
      }
    }
    if (z.t <= 0) S.tenZones.splice(zi, 1);
  }
  return true;
}
/* 技能二：给宿球、魔虚罗、自身各回血 20 点 */
function castAgitoHeal(c){
  var owner = c.tenOwner;
  S.stats.agitoHeal++;
  sfx("heal", 1.05);
  addText(c.x, c.y - c.r - 20, "鄂吐·回血", "#4ade80", 17);
  var amt = tuneOf(owner.def, "agitoHealAmt", 20);
  [owner, owner.tenMaho, c].forEach(function(e){
    if (e && e.alive){
      addParticles(e.x, e.y, 16, "#4ade80", 150, 0.55, 4);
      if (!S.headless) S.waves.push({ x:e.x, y:e.y, r:8, maxR:e.r + 34, life:0.4, maxLife:0.4, color:"#4ade80" });
      heal(e, amt);
    }
  });
}
/* 技能三：自身周围大范围斩击一次，圈内敌方各受 10 点 */
function castAgitoSlash(c){
  var owner = c.tenOwner;
  var radius = tuneOf(owner.def, "agitoSlashRadius", 135) * bossSkillSizeMul(owner); /* Boss 时斩击范围×3 */
  S.stats.agitoSlash++;
  sfx("slash", 1.3);
  S.shake = Math.max(S.shake, 6);
  addText(c.x, c.y - c.r - 20, "鄂吐·斩击", "#fde68a", 17);
  if (!S.headless){
    S.waves.push({ x:c.x, y:c.y, r:c.r*0.8, maxR:radius, life:0.42, maxLife:0.42, color:"#facc15" });
    for (var ai=0; ai<6; ai++){
      var aa = ai * Math.PI/3 + rand(0, 0.5);
      S.slashFx.push({ x:c.x + Math.cos(aa)*radius*0.55, y:c.y + Math.sin(aa)*radius*0.55,
        ang:aa + Math.PI/2, t:0.26, maxT:0.26, color:ai % 2 ? "#fde047" : "#f8fafc", len:radius*0.9 });
    }
  }
  addParticles(c.x, c.y, 34, "#facc15", 300, 0.55, 5);
  var targets = [];
  var main = targetOfSide(1 - c.side);
  if (main && main.alive && Math.hypot(main.x - c.x, main.y - c.y) < radius + main.r*0.4) targets.push(main);
  S.clones.forEach(function(oc){
    if (oc.alive && oc.side !== c.side && (!main || oc.uid !== main.uid) &&
        Math.hypot(oc.x - c.x, oc.y - c.y) < radius + oc.r*0.4) targets.push(oc);
  });
  for (var ti=0; ti<targets.length; ti++){
    var tgt = targets[ti];
    var kd = Math.hypot(tgt.x - c.x, tgt.y - c.y) || 1;
    var dealt = dealDamage(tgt, tuneOf(owner.def, "agitoSlashDmg", 10), c,
      { skill:true, noCount:true, color:"#fde047", big:!tgt.isClone, quiet:!!tgt.isClone,
        kx:(tgt.x - c.x)/kd, ky:(tgt.y - c.y)/kd, kpow:300 });
    if (dealt > 0) S.stats.agitoSlashHit++;
    if (S.phase !== "fight") return false;
  }
  return true;
}

/* ===== 魔虚罗 ===== */
/* 轮盘适应：每 3 秒转一次、最多 4 次，每次回血 20 点；满 4 次后宿球解加速并开始叠空间层 */
function tenMahoAdapt(c){
  var owner = c.tenOwner;
  owner.tenAdapt = Math.min(tuneOf(owner.def, "mahoAdaptMax", 4), (owner.tenAdapt || 0) + 1);
  S.stats.tenAdapt++;
  c.tenWheelUntil = S.time + 0.9; /* 轮盘转动期间回血 20 点 */
  sfx("adaptWheel", 1.1);
  addParticles(c.x, c.y, 30, "#fbbf24", 260, 0.6, 5);
  if (!S.headless) S.waves.push({ x:c.x, y:c.y, r:12, maxR:Math.max(96, c.r*3.2), life:0.45, maxLife:0.45, color:"#fbbf24" });
  addText(c.x, c.y - c.r - 44, "适应 " + owner.tenAdapt + "/4", "#fde68a", 18);
  heal(c, tuneOf(owner.def, "mahoAdaptHeal", 20));
  if (owner.tenAdapt >= tuneOf(owner.def, "mahoAdaptMax", 4) && !owner.tenAdapted){
    owner.tenAdapted = true;
    owner.tenKaiT = Math.min(owner.tenKaiT, tuneOf(owner.def, "kaiCdAdapted", 0.3));
    addText(owner.x, owner.y - owner.r - 28, "适应完成·解加速", "#f87171", 18);
    addParticles(owner.x, owner.y, 36, "#dc2626", 290, 0.6, 5);
    S.shake = Math.max(S.shake, 7);
  }
}
/* 每 2 秒冲刺并斩击：冲刺撞击范围大、4 点；随后大范围斩击、4 点 */
function tenMahoSlash(c, foe){
  var owner = c.tenOwner;
  var range = tuneOf(owner.def, "mahoSlashRange", 205) * bossSkillSizeMul(owner); /* Boss 时斩击范围×3 */
  S.stats.tenMahoSlash++;
  sfx("slash", 1.25);
  S.shake = Math.max(S.shake, 6);
  var sa = Math.atan2(foe.y - c.y, foe.x - c.x);
  S.slashFx.push({ x:foe.x, y:foe.y, ang:sa + 0.7, t:0.3, maxT:0.3, color:"#fbbf24", len:200*bossSkillSizeMul(owner) });
  S.slashFx.push({ x:foe.x, y:foe.y, ang:sa - 0.5, t:0.28, maxT:0.28, color:"#e7e5e4", len:170*bossSkillSizeMul(owner) });
  addParticles(foe.x, foe.y, 26, "#fbbf24", 290, 0.5, 5);
  var targets = [];
  if (foe.alive && Math.hypot(foe.x - c.x, foe.y - c.y) < range + foe.r*0.4) targets.push(foe);
  S.clones.forEach(function(oc){
    if (oc.alive && oc.side !== c.side && oc.uid !== foe.uid &&
        Math.hypot(oc.x - c.x, oc.y - c.y) < range + oc.r*0.4) targets.push(oc);
  });
  for (var ti=0; ti<targets.length; ti++){
    var tgt = targets[ti];
    var dealt = dealDamage(tgt, tuneOf(owner.def, "mahoSlashDmg", 4), c,
      { skill:true, noCount:true, color:"#fbbf24", big:!tgt.isClone, quiet:!!tgt.isClone });
    if (dealt > 0) S.stats.tenMahoSlashHit++;
    if (S.phase !== "fight") return false;
  }
  return true;
}

/* ===== 召唤物更新（stepClones 调用） ===== */
function steerTenSummon(c, wantAng, rate, dt){
  var cur = Math.atan2(c.vy, c.vx), diff = wantAng - cur;
  while (diff > Math.PI) diff -= Math.PI*2;
  while (diff < -Math.PI) diff += Math.PI*2;
  var turn = clamp(diff, -rate*dt, rate*dt);
  var spd = Math.hypot(c.vx, c.vy) || c.speedBase;
  c.vx = Math.cos(cur + turn) * spd;
  c.vy = Math.sin(cur + turn) * spd;
}
function updateTenSummon(c, dt, foe){
  var owner = c.tenOwner;
  if (!owner || !owner.alive || !foe || !foe.alive){ moveEntity(c, dt); return true; }
  var dx = foe.x - c.x, dy = foe.y - c.y, dist = Math.hypot(dx, dy) || 1;
  var toFoe = Math.atan2(dy, dx);
  if (c.tenKind === "agito"){
    /* 站位：贴到斩击圈边缘绕行，既能斩到敌方又不一头撞上去 */
    if (canMove(c)){
      var want, agitoSizeMul = bossSkillSizeMul(owner); /* Boss 时体型与技能范围×3，站位距离同步放大 */
      if (dist > 150*agitoSizeMul) want = toFoe;
      else if (dist < 92*agitoSizeMul) want = toFoe + Math.PI;
      else want = toFoe + (c.side === 0 ? Math.PI/2 : -Math.PI/2);
      if (Math.hypot(owner.x - c.x, owner.y - c.y) > 300*agitoSizeMul)
        want = Math.atan2(owner.y - c.y, owner.x - c.x); /* 别离宿球太远 */
      steerTenSummon(c, want, 2.2, dt);
    }
    if (canUseSkills(c)){
      if (tickTimer(c, "agitoZoneT", dt, tuneOf(owner.def, "agitoZoneCd", 4))) castAgitoZone(c, foe);
      c.agitoHealT -= dt;
      if (c.agitoHealT <= 0){
        var missing = [owner, owner.tenMaho, c].reduce(function(sum, e){
          return sum + (e && e.alive ? Math.max(0, e.maxHp - e.hp) : 0);
        }, 0);
        if (missing >= 8){ /* 有人掉血才放回血，满血时先攒着 */
          c.agitoHealT = skillCdOf(c, tuneOf(owner.def, "agitoHealCd", 5));
          castAgitoHeal(c);
        } else c.agitoHealT = 0.5;
      }
      c.agitoSlashT -= dt;
      if (c.agitoSlashT <= 0){
        var slashR = tuneOf(owner.def, "agitoSlashRadius", 135) * bossSkillSizeMul(owner); /* Boss 时斩击范围×3，攒着等贴近的判定同步 */
        var anyIn = dist < slashR + foe.r*0.4 || S.clones.some(function(oc){
          return oc.alive && oc.side !== c.side &&
                 Math.hypot(oc.x - c.x, oc.y - c.y) < slashR + oc.r*0.4;
        });
        if (anyIn){ /* 圈里有人才斩，没人先攒着等贴近 */
          c.agitoSlashT = skillCdOf(c, tuneOf(owner.def, "agitoSlashCd", 3));
          if (castAgitoSlash(c) === false) return false;
        } else c.agitoSlashT = 0.2;
      }
    }
    moveEntity(c, dt);
    return true;
  }
  /* 魔虚罗：追着敌方打，每 3 秒适应、每 2 秒冲刺+斩击。
     按冲刺距离 820×0.5=410 选目标：本体不在 410 内、召唤物在内时
     改追/冲刺/斩击最近的召唤物（鄂吐站位与电击圈仍以本体为准） */
  foe = attackTargetOf(c, 410);
  dx = foe.x - c.x; dy = foe.y - c.y; dist = Math.hypot(dx, dy) || 1;
  toFoe = Math.atan2(dy, dx);
  if (canUseSkills(c) && (owner.tenAdapt || 0) < tuneOf(owner.def, "mahoAdaptMax", 4)){
    if (tickTimer(c, "mahoAdaptT", dt, tuneOf(owner.def, "mahoAdaptEvery", 3))) tenMahoAdapt(c);
  }
  if (c.tenSlashAt && S.time >= c.tenSlashAt){
    c.tenSlashAt = 0;
    if (canUseSkills(c) && tenMahoSlash(c, foe) === false) return false;
  }
  if (S.time < (c.tenDashUntil || 0)){
    if (canMove(c)){
      c.vx = Math.cos(toFoe) * 820; c.vy = Math.sin(toFoe) * 820;
      if (!S.headless && rng() < 0.85)
        S.particles.push({ x:c.x, y:c.y, vx:-c.vx*0.1 + rand(-20,20), vy:-c.vy*0.1 + rand(-20,20),
          life:0.3, maxLife:0.3, color:"#e7e5e4", size:rand(2.6,4.6) });
      if (!c.tenDashHit && dist < foe.r + c.r + 38){ /* 冲刺撞击范围比较大 */
        c.tenDashHit = true;
        S.stats.tenMahoDashHit++;
        sfx("hit", 1.15);
        S.shake = Math.max(S.shake, 6);
        addParticles(foe.x, foe.y, 26, "#e7e5e4", 290, 0.5, 5);
        addText(c.x, c.y - c.r - 36, "冲刺", "#fde68a", 16);
        var kd = dist || 1;
        dealDamage(foe, tuneOf(owner.def, "mahoDashDmg", 4), c,
          { skill:true, noCount:true, color:"#fbbf24", big:true,
            kx:(foe.x - c.x)/kd, ky:(foe.y - c.y)/kd, kpow:380 });
        if (S.phase !== "fight") return false;
      }
    }
  } else {
    if (canMove(c)) steerTenSummon(c, toFoe, 1.6, dt);
    if (canUseSkills(c) && tickTimer(c, "mahoCycleT", dt, tuneOf(owner.def, "mahoCycleCd", 2))){
      c.tenDashUntil = S.time + 0.5;
      c.tenDashHit = false;
      c.tenSlashAt = S.time + 0.58; /* 冲刺后立刻斩击 */
      c.collisionCd = Math.max(c.collisionCd, 0.6);
      S.stats.tenMahoDash++;
      sfx("makiDash", 1.05);
      c.vx = Math.cos(toFoe) * 820; c.vy = Math.sin(toFoe) * 820;
      addParticles(c.x, c.y, 24, "#e7e5e4", 260, 0.45, 5);
      if (!S.headless) S.waves.push({ x:c.x, y:c.y, r:12, maxR:84, life:0.36, maxLife:0.36, color:"#e7e5e4" });
    }
  }
  moveEntity(c, dt);
  return true;
}
