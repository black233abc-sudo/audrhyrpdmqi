"use strict";
/* 死灭回游地图（场地 900 / 血量 ×4 / 技能 CD ×1.5 / 移速 +15%）的建筑与补给：
   中间大广场、四周四栋灰黑色高楼块。球撞楼反弹（算撞墙，见 11-update moveEntity），
   技能弹道打到楼就停（穿血/过载头发炮按撞墙反弹、钉子钉在楼上、十影空间斩突破墙壁照常穿楼；
   两版五条悟的茈直接穿楼并扣楼最大生命值三分之一耐久、穿过后继续飞行），
   楼可被弹道与撞击打碎，碎后变空地并掉一个补给：回血（最大生命 10%）或加伤（+15% 持续 15 秒）。
   绘制见 13-render-arena 的 drawCullingMap。
   死灭回游专属改动（只在这张图生效，乙骨复制版不带）：
   - 普通宿球的「解」射程上限 800，原身/十影宿球仍为 600，
     超出射程解打不出去、CD 停住等进入射程再触发（领域斩击/捌/零解不算解、不受此限）；
   - 普通宿球火焰箭射程翻倍（弹道存活 2.4 秒→4.8 秒，速度不变），
     可穿透建筑、打到建筑后面的敌人（穿楼不扣楼血；复制火焰箭不带），
     且整个火焰箭弹道大小增加到两倍（判定半径 9→18、绘制同步放大）；
   - 里梅冰锥自动发射索敌距离 +50%；万金属线索敌距离 +50% 后再加 100
     （190→385、真球后 380→670），万真球追踪速度/转向/禁锢逼近距离 +50%；
   - 强力技能穿楼（p.pierceBuilding / 真球实体 / 凰轮 / 石流激光 / 花御激光 /
     天降巨锥·陨石·落雷）：撞到楼不停、直接穿过去，只对敌人结算，不扣楼血
     （例外见下：茈扣楼三分之一，羂索漩涡与普通宿球灼烧三道高速斩击扣楼四分之一）；
   - 羂索攻击范围改为 750：750 内有敌人才释放极之番·漩涡，攒满时
     750 内无敌人先就绪等待、不消耗次数，敌人进入 750 后再释放；
     漩涡飞行速度降低三成（460→322），穿楼时对每栋楼造成其最大生命值
     四分之一伤害（同一发对同一栋只扣一次，穿过后继续飞行）；
   - 所有人的回血技能回血翻倍（持续回血/吸血/斩击回血同样翻倍；楼补给回血不翻倍）；
   - 普通五条赫可在墙壁与建筑之间弹射、每次弹射飞行速度 +20%（封顶 2400 防几何加速爆炸卡墙角，
     撞墙镜像反射 + 最小向内分量 + 防卡死兜底，见 akaBounceAntiStuck）；
   - 陀艮领域小鱼穿建筑；
   - 技能 CD 倍率下调：普通宿球 ×1.5→×1.3、秤老虎机固定 3.5 秒、
     花御/由基 ×1.5→×1.2、陀艮 ×1.5→×1.1、羂索 ×1.5→×1.3
     （见 01-triggers cdMulOf / hakariSlotCdOf）；伏黑/真人无专属下调、吃 ×1.5，
     花御种花/种树/激光再减 0.5 秒已回退、只保留 ×1.2；
   - 虎杖/甚尔/七海/真希技能加 1 秒 CD 已回调，只保留减 CD 机制：
     本人每次撞击让带 CD 读条技能剩余 CD 各减 1 秒；乌鹭每撞一次墙/楼
     薄冰碎与反弹剩余 CD 各减 0.5 秒（见 01-triggers cullingCollisionCdCut）；
   - 虎杖/真希技能伤害附加 0.5% 敌方最大生命（见 06-combat dealDamage）；
   - 羂索小咒灵绕墙追踪：绕楼角转向、贴楼滑动、撞场边墙反弹，不穿楼
     （见 kenjakuSeekPoint / projectileBuildingStep 的 wallSeek）；
   - 普通五条悟全技能 CD 再减 0.2 秒（见 01-triggers skillCdOf）；
   - 里梅冰瀑引爆叠层增伤 ×1.2（每层 0.1→0.12，见 09b uraumeDetonate）；
   - 普通宿球解最短 CD 0.5 秒（基础值下限、实际吃 ×1.3）；秤每次摇奖
     永久 +2%自身伤害；
   - 陀艮吸收骷髅头吸附范围翻倍（288→576）、夏油吸收咒灵球吸附范围
     翻倍后再扩大一半（144→288→432）且吸附速度 ×1.5；
   - 乙骨每过 10 秒里香额外释放一次激光能量炮（见 10-time-skills timeSkill_yuta）；
   - 由基最大生命百分比伤害按咒术交流会数值再翻 1.2 倍（重击 2.4%/凰轮 1.2%/黑洞重击 2.4%）；
   - 伏黑所有召唤物持续追击敌人（绕建筑），影子潜行固定瞬移到离敌方最远的角落；
   - 花御一片花打满 100 点才消失（不自然凋谢），树禁锢半径 22→44；
   - 直哉 15 层免疫控制不生效（穿透/叠层保留，见 05-state naoyaImmune）。
   另有所有地图改动：全部宿傩火焰箭灼烧 8 秒、每秒 1 点；只有普通宿球
   斩击命中灼烧对手发射三道高速斩击弹道（620 速、合计 8 点），可穿透建筑，
   三道合计对每栋穿过的建筑造成其最大生命值四分之一伤害、同一栋只结算一次；
   原身与十影没有这个联动，命中带灼烧的对手不发射高速斩击弹道；
   陀艮吸收满 5 个骷髅头开领域时，其余骷髅头自动消失
   （见 09b-newchars awakenDagon）；普通五条与新宿五条苍/赫命中配对永久叠
   茈百分比（每对 +1% 敌方最大生命、无上限、不消耗，新宿每次释放 +3 保留，
   见 07-skills-a registerGojoMuraPctHit）。 */
var BUILDING_HP = 120; /* 每栋楼耐久：约 10~15 发技能或多次撞击打碎 */
var CULLING_KAI_RANGE = 600; /* 死灭回游：原身/十影宿球的解射程上限 */
var CULLING_SUKUNA_KAI_RANGE = 800; /* 死灭回游：普通宿球的解射程上限 */
/* 死灭回游效果判定：新宿（Boss 模式）通用效果与各角色专属效果全部照搬死灭回游，
   所以这里把新宿也算进来——血量×4/CD 倍率/移速走 MAPS 配置，回血翻倍、解射程、
   穿楼、索敌距离、羂索 750 范围等专属效果都经 isCullingMap / cullingHealMul /
   kaiRangeOf / cullingSeekMul 等入口，自动在新宿生效。真正只属于死灭回游的
   （建筑布局、背景、排行）走 mapId 直接判断，不经这里。 */
function isCullingMap(){ return !!(S && (S.mapId === "culling" || S.mapId === "bossShinjuku")); }
function isBossMap(){ return !!(S && S.mapId === "bossShinjuku"); }
/* 新宿 Boss 指定技能尺寸倍率：当 Boss 时以下技能尺寸变为 3 倍（视觉与判定范围都变大，
   伤害、CD 不变）——新宿五条的茈（普通/强化/领域/无限制）、羂索的极之番·漩涡、
   十影宿傩的鄂吐与魔虚罗（体型及技能范围）、原身宿傩的网格斩与火焰箭
   （解、捌等其他斩击大小不变）。只认 isBoss（只在新宿 Boss 模式设置），
   非 Boss 的同角色、其他地图、乙骨复制版（释放者不是 Boss）都不放大。
   各技能在释放处乘这个倍率：10-time-skills 茈、07-skills-a 网格斩/火焰箭/无限制茈、
   09b 羂索漩涡、09c 鄂吐/魔虚罗。 */
function bossSkillSizeMul(b){ return b && b.isBoss ? 3 : 1; }
/* 死灭回游：所有人的回血技能回血翻倍（楼掉的回血补给不是技能，单独排除） */
function cullingHealMul(){ return isCullingMap() ? 2 : 1; }
/* 解的射程：非死灭回游不限距离（Infinity，目标选择恒为本体）；
   死灭回游普通宿球 800、原身/十影 600。本体超出射程、召唤物在射程内时
   解改斩召唤物（见 05-state attackTargetOf；必中解仍只打本体）。 */
function kaiRangeOf(b){
  if (!isCullingMap()) return Infinity;
  return b && b.type === "sukuna" ? CULLING_SUKUNA_KAI_RANGE : CULLING_KAI_RANGE;
}
/* 解是否在射程内：超出射程打不出去、CD 停住等进入射程再触发 */
function cullingKaiInRange(b, foe){
  return Math.hypot(foe.x - b.x, foe.y - b.y) <= kaiRangeOf(b);
}
/* 里梅/万索敌距离倍率：只在死灭回游、只限本人（复制版不吃） */
function cullingSeekMul(b){
  return isCullingMap() && b && (b.type === "uraume" || b.type === "yorozu") ? 1.5 : 1;
}

/* 弹射赫（死灭回游/新宿普通五条，akaBounce）防卡墙角：
   每次弹射速度 +20% 是几何加速，不设上限时活过约 3 秒速度就会爆炸到
   每帧横穿全场、被墙夹住每帧反弹、钉在墙角出不来。修法三件套：
   撞墙镜像反射回场内 + 反弹后保证最小向内分量（11-update 墙反弹处）、
   速度封顶（每子步步长 2400/120=20，远小于场地 900/1500）、
   防卡死兜底（0.5 秒内弹射 >= 5 次却只在 70 直径小圈里打转就朝敌方/
   场地中心给一个干净新方向脱困，脱困后 0.35 秒不索敌转向）。
   只作用于 akaBounce，非弹射赫（其他地图普通五条、新宿五条手赫/发射赫）不受影响。 */
var AKA_BOUNCE_MAX_SPEED = 2400;
function akaBounceCapSpeed(p){
  var spd = Math.hypot(p.vx, p.vy);
  if (spd > AKA_BOUNCE_MAX_SPEED){
    p.vx *= AKA_BOUNCE_MAX_SPEED / spd;
    p.vy *= AKA_BOUNCE_MAX_SPEED / spd;
  }
}
function akaBounceSpeedUp(p){
  p.vx *= 1.2; p.vy *= 1.2; /* 每次弹射速度 +20%，封顶防爆炸 */
  akaBounceCapSpeed(p);
}
function akaBounceAntiStuck(p, foe){
  akaBounceCapSpeed(p); /* 速度上限恒成立（反弹/外力改过速度也压回） */
  if (p.akaWinT == null || S.time - p.akaWinT >= 0.5){
    var confined = p.akaWinT != null &&
      (p.bounces || 0) - (p.akaWinBounces || 0) >= 5 &&
      Math.hypot(p.akaWinMaxX - p.akaWinMinX, p.akaWinMaxY - p.akaWinMinY) < 70;
    p.akaWinT = S.time; p.akaWinBounces = p.bounces || 0;
    p.akaWinMinX = p.akaWinMaxX = p.x;
    p.akaWinMinY = p.akaWinMaxY = p.y;
    if (!confined) return;
    /* 脱困：优先朝敌方（被楼挡住就朝场地中心），给干净新方向并往前推一把 */
    var tx = ARENA / 2, ty = ARENA / 2;
    if (foe && foe.alive && !segmentBlockingBuilding(p.x, p.y, foe.x, foe.y, p.r)){
      tx = foe.x; ty = foe.y;
    }
    var dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy);
    if (d < 1){ dx = ARENA / 2 - p.x; dy = ARENA / 2 - p.y; d = Math.hypot(dx, dy) || 1; }
    var spd = Math.min(Math.max(Math.hypot(p.vx, p.vy), 598), AKA_BOUNCE_MAX_SPEED);
    p.vx = dx / d * spd; p.vy = dy / d * spd;
    p.x = clamp(p.x + dx / d * 24, p.r, ARENA - p.r);
    p.y = clamp(p.y + dy / d * 24, p.r, ARENA - p.r);
    p.akaEscapeUntil = S.time + 0.35; /* 脱困方向保持 0.35 秒，不被索敌立刻拽回墙角 */
    p.akaWinMinX = p.akaWinMaxX = p.x;
    p.akaWinMinY = p.akaWinMaxY = p.y;
    p.akaWinBounces = p.bounces || 0;
  } else {
    if (p.x < p.akaWinMinX) p.akaWinMinX = p.x;
    if (p.x > p.akaWinMaxX) p.akaWinMaxX = p.x;
    if (p.y < p.akaWinMinY) p.akaWinMinY = p.y;
    if (p.y > p.akaWinMaxY) p.akaWinMaxY = p.y;
  }
}

/* 线段 (x1,y1)-(x2,y2) 是否穿过某栋存活建筑（按 pad 膨胀矩形判）；
   返回第一栋挡路的楼，没有返回 null。羂索绕墙追踪用。 */
function segmentBlockingBuilding(x1, y1, x2, y2, pad){
  if (!S.buildings) return null;
  for (var i=0;i<S.buildings.length;i++){
    var bld = S.buildings[i];
    if (!bld.alive) continue;
    var minX = bld.x - pad, maxX = bld.x + bld.w + pad,
        minY = bld.y - pad, maxY = bld.y + bld.h + pad;
    /* Liang-Barsky 线段裁剪判交 */
    var dx = x2 - x1, dy = y2 - y1, t0 = 0, t1 = 1, ok = true;
    var ps = [-dx, dx, -dy, dy], qs = [x1 - minX, maxX - x1, y1 - minY, maxY - y1];
    for (var j=0;j<4;j++){
      if (Math.abs(ps[j]) < 1e-9){ if (qs[j] < 0){ ok = false; break; } }
      else {
        var t = qs[j] / ps[j];
        if (ps[j] < 0){ if (t > t1){ ok = false; break; } if (t > t0) t0 = t; }
        else { if (t < t0){ ok = false; break; } if (t < t1) t1 = t; }
      }
    }
    if (ok && t0 <= t1) return bld;
  }
  return null;
}
/* 羂索小咒灵绕墙追踪的转向目标点：直达敌方不被楼挡就直追；
   被楼挡住就绕挡路楼最近的楼角（膨胀 p.r+12 的四角里选
   「咒灵→楼角→敌方」总路程最短、且咒灵到楼角不被别的楼挡的一角），
   已贴近楼角时改直追敌方避免绕角打转。 */
function kenjakuSeekPoint(p, foe){
  var pad = (p.r || 9) + 12;
  var block = segmentBlockingBuilding(p.x, p.y, foe.x, foe.y, pad);
  if (!block) return foe;
  var corners = [
    { x:block.x - pad, y:block.y - pad }, { x:block.x + block.w + pad, y:block.y - pad },
    { x:block.x - pad, y:block.y + block.h + pad }, { x:block.x + block.w + pad, y:block.y + block.h + pad }
  ];
  var best = null, bestScore = 1e18;
  for (var i=0;i<corners.length;i++){
    var c = corners[i];
    c.x = clamp(c.x, p.r, ARENA - p.r); c.y = clamp(c.y, p.r, ARENA - p.r);
    var score = Math.hypot(c.x - p.x, c.y - p.y) + Math.hypot(foe.x - c.x, foe.y - c.y);
    if (segmentBlockingBuilding(p.x, p.y, c.x, c.y, pad)) score += 10000;
    if (segmentBlockingBuilding(c.x, c.y, foe.x, foe.y, pad) &&
        segmentBlockingBuilding(c.x, c.y, foe.x, foe.y, pad) !== block) score += 5000;
    if (score < bestScore){ bestScore = score; best = c; }
  }
  if (!best || Math.hypot(best.x - p.x, best.y - p.y) < 20) return foe;
  return best;
}

/* 新宿四栋可破坏废墟楼：全在地图上部一排（场地 1500），背景废墟与此对齐
   （见 13-render-arena drawBossShinjukuMap）；耐久与掉落规则照搬死灭回游 */
function makeBossShinjukuBuildings(){
  var rects = [
    { x:90,   y:90, w:260, h:220 },
    { x:445,  y:90, w:260, h:220 },
    { x:800,  y:90, w:260, h:220 },
    { x:1155, y:90, w:260, h:220 }
  ];
  return rects.map(function(r, i){
    return { id:i, x:r.x, y:r.y, w:r.w, h:r.h,
             hp:BUILDING_HP, maxHp:BUILDING_HP, alive:true, flash:0, seed:i * 53 + 7 };
  });
}
function makeCullingBuildings(){
  /* 四栋楼围住中间十字广场：横向通道 y 315~585（出生点在通道内），纵向通道 x 340~560 */
  var rects = [
    { x:150, y:150, w:190, h:165 },
    { x:560, y:150, w:190, h:165 },
    { x:150, y:585, w:190, h:165 },
    { x:560, y:585, w:190, h:165 }
  ];
  return rects.map(function(r, i){
    return { id:i, x:r.x, y:r.y, w:r.w, h:r.h,
             hp:BUILDING_HP, maxHp:BUILDING_HP, alive:true, flash:0, seed:i * 37 + 11 };
  });
}

/* 圆与楼体矩形重叠时，返回推出位置与外法线；不重叠返回 null */
function buildingCirclePush(x, y, r, bld){
  var cx = clamp(x, bld.x, bld.x + bld.w), cy = clamp(y, bld.y, bld.y + bld.h);
  var dx = x - cx, dy = y - cy, d2 = dx*dx + dy*dy;
  if (d2 >= r*r) return null;
  if (d2 > 1e-9){
    var d = Math.sqrt(d2);
    return { nx:dx/d, ny:dy/d, x:cx + dx/d*r, y:cy + dy/d*r };
  }
  /* 圆心在楼内（瞬移/召唤落点等）：从最近的一边推出 */
  var left = x - bld.x, right = bld.x + bld.w - x,
      top = y - bld.y, bot = bld.y + bld.h - y;
  var m = Math.min(left, right, top, bot);
  if (m === left)  return { nx:-1, ny:0, x:bld.x - r, y:y };
  if (m === right) return { nx:1,  ny:0, x:bld.x + bld.w + r, y:y };
  if (m === top)   return { nx:0, ny:-1, x:x, y:bld.y - r };
  return { nx:0, ny:1, x:x, y:bld.y + bld.h + r };
}

/* 球/召唤物撞楼：推出并按法线反弹速度；撞击够猛时按撞击伤害扣楼血（0.4 秒间隔防贴墙磨）。
   返回是否撞到楼（moveEntity 把它当撞墙结算：撞击计数、赫撞墙追加等照常）。 */
function resolveBuildingCollision(e, canDamage){
  if (!S || !S.buildings || !S.buildings.length || !e.alive) return false;
  /* 万的真球穿楼：撞到楼不停、直接穿过去，碰到敌人才结算 25% 最大生命（复制真球不穿） */
  if (e.isTrueSphere && e.trueSphereOwner && e.trueSphereOwner.type === "yorozu") return false;
  var hit = false;
  for (var i=0;i<S.buildings.length;i++){
    var bld = S.buildings[i];
    if (!bld.alive) continue;
    var push = buildingCirclePush(e.x, e.y, e.r, bld);
    if (!push) continue;
    hit = true;
    var vn = e.vx*push.nx + e.vy*push.ny;
    e.x = push.x; e.y = push.y;
    if (vn < 0){ e.vx -= 2*vn*push.nx; e.vy -= 2*vn*push.ny; }
    if (canDamage && vn < -50 && S.phase === "fight" &&
        (e.buildingHitCd || 0) <= 0 && e.hitDmg > 0){
      e.buildingHitCd = 0.4;
      /* 召唤物撞楼同样吃攻击基础伤害 +1（脱兔/真依除外，同 dealDamage 口径） */
      var bldHitDmg = e.hitDmg + ((e.isClone && !e.isTwin && e.shikiKind !== "rabbit") ? 1 : 0);
      damageBuilding(bld, bldHitDmg, e, push.x, push.y);
    }
  }
  return hit;
}

function damageBuilding(bld, amt, source, x, y){
  if (!bld.alive || !(amt > 0)) return;
  bld.hp -= amt;
  bld.flash = 0.18;
  addParticles(x, y, 9, "#9ca3af", 190, 0.4, 4);
  addParticles(x, y, 5, "#4b5563", 130, 0.5, 5);
  if (bld.hp > 0){ sfx("wall", 0.65); return; }
  /* 打碎：变空地，中心掉一个补给（回血 / 加伤随机） */
  bld.alive = false; bld.hp = 0;
  S.stats.buildingBroken++;
  S.shake = Math.max(S.shake, 9);
  sfx("explode", 0.9);
  var cx = bld.x + bld.w/2, cy = bld.y + bld.h/2;
  addParticles(cx, cy, 46, "#6b7280", 330, 0.8, 6);
  addParticles(cx, cy, 26, "#374151", 240, 0.9, 7);
  addParticles(cx, cy, 16, "#f59e0b", 280, 0.55, 5);
  if (!S.headless) S.waves.push({ x:cx, y:cy, r:20, maxR:190,
    life:0.55, maxLife:0.55, color:"#9ca3af" });
  var kind = rng() < 0.5 ? "heal" : "dmg";
  S.supplies.push({ x:cx, y:cy, r:20, kind:kind, born:S.time });
  addText(cx, cy - 44, "楼塌了 · 补给" + (kind === "heal" ? "回血" : "加伤"),
          kind === "heal" ? "#4ade80" : "#fb923c", 23);
}

/* 弹道打楼的伤害：按弹道本身伤害（含释放时倍率）结算，保底 1、封顶 40 防一发拆楼 */
function projectileBuildingDmg(p, pBonus){
  var mul = pBonus != null ? pBonus : sourceBonus(p.source);
  return clamp((p.dmg || 0) * mul, 1, 40);
}

/* 网格斩斩面是否扫到建筑：按建筑范围密采样点判平行四边形斩面，
   宽斩面只擦到楼角/楼边也算穿过（采样间距约 16，斩面厚远大于此）。 */
function gridSlashOverlapsBuilding(p, bld){
  var stepsX = Math.max(2, Math.ceil(bld.w / 16));
  var stepsY = Math.max(2, Math.ceil(bld.h / 16));
  for (var ix=0; ix<=stepsX; ix++)
    for (var iy=0; iy<=stepsY; iy++)
      if (gridSlashHits(p, { x:bld.x + bld.w*ix/stepsX,
                             y:bld.y + bld.h*iy/stepsY, r:0 })) return true;
  return false;
}

/* 技能弹道撞楼：普通弹道停下并扣楼血；穿血/过载头发炮按撞墙反弹；钉子钉在楼上；
   十影空间斩突破墙壁，不受楼阻挡；
   强力技能穿楼（p.pierceBuilding：夏油漩涡、宿傩固有网格斩、万金属线、
   普通宿球火焰箭）撞到楼不停、直接穿过去，只对敌人结算、不扣楼血；
   带 buildingDamageFrac 的穿楼弹道（普通宿球灼烧三道高速斩击、死灭回游羂索
   本人极之番·漩涡）穿过时对每栋楼造成其最大生命值该比例的伤害（四分之一，
   120 耐久即 30 点），同一发对同一栋楼只扣一次（三道高速斩击共用一份
   buildingHitIds、三道合计对同一栋楼也只扣一次），穿过后继续飞行；
   两版五条悟的茈（p.muraPierceBuilding）直接穿过建筑：穿过时对每栋楼造成其最大
   生命值三分之一的伤害（120 耐久即 40 点），同一发茈对同一栋楼只扣一次，
   穿过后继续飞行、打中敌人正常结算。
   返回 true 表示弹道就此消失（不再结算敌方命中）。 */
function projectileBuildingStep(p, pBonus){
  if (!S.buildings || !S.buildings.length || p.pierceWall || p.tenSpaceUlt) return false;
  if (p.buildingDamageFrac){
    if (!p.buildingHitIds) p.buildingHitIds = {};
    for (var bi=0; bi<S.buildings.length; bi++){
      var bb = S.buildings[bi];
      if (!bb.alive || p.buildingHitIds[bb.id]) continue;
      var overlaps = p.kind === "gridSlash"
        ? gridSlashOverlapsBuilding(p, bb)
        : !!buildingCirclePush(p.x, p.y, Math.max(p.r || 4, 4), bb);
      if (!overlaps) continue;
      p.buildingHitIds[bb.id] = true;
      var bAmt = bb.maxHp * p.buildingDamageFrac;
      var bx = clamp(p.x, bb.x, bb.x + bb.w), by = clamp(p.y, bb.y, bb.y + bb.h);
      var pierceLabel = p.kind === "kenjakuVortex" ? "漩涡穿楼 -"
        : (p.kind === "slashWave" ? "斩击穿楼 -" : "网格斩穿楼 -");
      addParticles(bx, by, 20, p.kind === "kenjakuVortex" ? "#a78bfa" : "#ef4444", 290, 0.55, 5);
      addParticles(bx, by, 11, p.kind === "kenjakuVortex" ? "#e9d5ff" : "#111827", 205, 0.45, 4);
      addText(bx, by - 26, pierceLabel + Math.round(bAmt),
              p.kind === "kenjakuVortex" ? "#d8b4fe" : "#fca5a5", 19);
      damageBuilding(bb, bAmt, p.source, bx, by);
    }
    return false; /* 穿楼不消失，继续飞向敌人 */
  }
  if (p.pierceBuilding) return false; /* 穿楼技能：不停、不扣楼血，继续飞向敌人 */
  if (p.wallSeek){
    /* 死灭回游羂索小咒灵绕墙追踪：贴到楼不消失、不扣楼血，沿楼面滑动绕过去
       （推出楼体并去掉朝楼内的速度分量、速度大小不变，转向索敌继续带它绕角） */
    for (var wi=0;wi<S.buildings.length;wi++){
      var wb = S.buildings[wi];
      if (!wb.alive) continue;
      var wpush = buildingCirclePush(p.x, p.y, Math.max(p.r || 4, 4), wb);
      if (!wpush) continue;
      p.x = wpush.x; p.y = wpush.y;
      var wvn = p.vx*wpush.nx + p.vy*wpush.ny;
      if (wvn < 0){
        var wspd = Math.hypot(p.vx, p.vy) || 430;
        p.vx -= wvn*wpush.nx; p.vy -= wvn*wpush.ny;
        var wt = Math.hypot(p.vx, p.vy);
        if (wt > 1){ p.vx *= wspd/wt; p.vy *= wspd/wt; }
        else { p.vx = -wpush.ny*wspd; p.vy = wpush.nx*wspd; } /* 正撞楼面：沿楼面切向滑 */
      }
      return false;
    }
    return false;
  }
  if (p.muraPierceBuilding){
    if (!p.buildingHitIds) p.buildingHitIds = {};
    for (var mi=0;mi<S.buildings.length;mi++){
      var mb = S.buildings[mi];
      if (!mb.alive || p.buildingHitIds[mb.id]) continue;
      if (!buildingCirclePush(p.x, p.y, Math.max(p.r || 4, 4), mb)) continue;
      p.buildingHitIds[mb.id] = true;
      var mAmt = mb.maxHp / 3; /* 建筑最大生命值三分之一：120 耐久 → 40 点 */
      var mx = clamp(p.x, mb.x, mb.x + mb.w), my = clamp(p.y, mb.y, mb.y + mb.h);
      addParticles(mx, my, 22, "#c084fc", 300, 0.55, 5);
      addParticles(mx, my, 12, "#e9d5ff", 210, 0.45, 4);
      addText(mx, my - 26, "茈穿楼 -" + Math.round(mAmt), "#d8b4fe", 19);
      damageBuilding(mb, mAmt, p.source, mx, my);
    }
    return false; /* 穿楼不消失，继续飞向敌人 */
  }
  if (p.akaBounce){
    /* 死灭回游/新宿普通五条赫：撞建筑反弹不消失，每次弹射飞行速度 +20%（封顶），照常扣楼血。
       只有朝楼内运动（法向分量 < 0）才算一次弹射；贴楼面滑行/正在离开楼面时只推出楼体，
       不加速、不扣楼血、不计数，防贴面每帧重复触发把速度刷爆、钉在楼角。 */
    for (var ai=0;ai<S.buildings.length;ai++){
      var abld = S.buildings[ai];
      if (!abld.alive) continue;
      var apush = buildingCirclePush(p.x, p.y, Math.max(p.r || 4, 4), abld);
      if (!apush) continue;
      var avn = p.vx*apush.nx + p.vy*apush.ny;
      p.x = apush.x; p.y = apush.y;
      if (avn >= 0) continue;
      p.vx -= 2*avn*apush.nx; p.vy -= 2*avn*apush.ny;
      /* 反弹后保证离开楼面的法向分量不接近零（至少 18% 速度），防贴面滑行被索敌拽回反复撞 */
      var aSpd = Math.hypot(p.vx, p.vy);
      var aVn2 = p.vx*apush.nx + p.vy*apush.ny;
      if (aSpd > 0 && aVn2 < aSpd * 0.18){
        var aTx = -apush.ny, aTy = apush.nx;
        var aVt = p.vx*aTx + p.vy*aTy;
        var aVtNew = Math.sqrt(Math.max(0, aSpd*aSpd - aSpd*aSpd*0.18*0.18));
        if (aVt < 0) aVtNew = -aVtNew;
        p.vx = apush.nx * aSpd * 0.18 + aTx * aVtNew;
        p.vy = apush.ny * aSpd * 0.18 + aTy * aVtNew;
      }
      akaBounceSpeedUp(p);
      p.bounces = (p.bounces || 0) + 1;
      S.stats.akaBounces++;
      sfx("akaHit", 0.55);
      addParticles(apush.x, apush.y, 12, "#f87171", 190, 0.35, 4);
      addText(apush.x, apush.y - 22, "赫弹射·加速", "#fca5a5", 14);
      damageBuilding(abld, projectileBuildingDmg(p, pBonus), p.source, apush.x, apush.y);
      return false;
    }
    return false;
  }
  for (var i=0;i<S.buildings.length;i++){
    var bld = S.buildings[i];
    if (!bld.alive) continue;
    if (p.kind === "gridSlash"){
      var pts = [[bld.x + bld.w/2, bld.y + bld.h/2],
                 [bld.x + 8, bld.y + 8], [bld.x + bld.w - 8, bld.y + 8],
                 [bld.x + 8, bld.y + bld.h - 8], [bld.x + bld.w - 8, bld.y + bld.h - 8]];
      var slashHit = false;
      for (var j=0;j<pts.length;j++)
        if (gridSlashHits(p, { x:pts[j][0], y:pts[j][1], r:10 })){ slashHit = true; break; }
      if (!slashHit) continue;
      damageBuilding(bld, projectileBuildingDmg(p, pBonus), p.source,
                     clamp(p.x, bld.x, bld.x + bld.w), clamp(p.y, bld.y, bld.y + bld.h));
      return true;
    }
    var push = buildingCirclePush(p.x, p.y, Math.max(p.r || 4, 4), bld);
    if (!push) continue;
    var amt = projectileBuildingDmg(p, pBonus);
    if (p.kind === "blood" || (p.kind === "hair" && p.bounce)){
      var vn = p.vx*push.nx + p.vy*push.ny;
      p.x = push.x; p.y = push.y;
      if (vn < 0){ p.vx -= 2*vn*push.nx; p.vy -= 2*vn*push.ny; }
      if (p.kind === "blood"){ p.bounces++; S.stats.bloodBounces++; }
      sfx(p.kind === "blood" ? "bloodBounce" : "hairCannon", 0.6);
      damageBuilding(bld, amt, p.source, push.x, push.y);
      return false; /* 反弹后继续飞 */
    }
    if (p.kind === "nail"){
      S.nails.push({ state:"wall", owner:p.owner, ownerUid:p.source ? p.source.uid : null,
        x:clamp(p.x, bld.x, bld.x + bld.w), y:clamp(p.y, bld.y, bld.y + bld.h),
        ang:Math.atan2(p.vy, p.vx), until:S.time + 99999 });
      sfx("nailStick", 0.65);
      registerNailLayout(p.owner, p.source);
      damageBuilding(bld, amt, p.source, p.x, p.y);
      return true;
    }
    damageBuilding(bld, amt, p.source,
                   clamp(p.x, bld.x, bld.x + bld.w), clamp(p.y, bld.y, bld.y + bld.h));
    return true;
  }
  return false;
}

/* 线段是否穿过任一栋活楼（石流激光复制版被楼挡下判定用；石流/花御/里香原版激光穿楼不走这里，见 09-skills-c updateLasers） */
function segmentHitsBuilding(x1, y1, x2, y2){
  if (!S || !S.buildings || !S.buildings.length) return false;
  function segInt(ax, ay, bx, by, cx, cy, dx, dy){
    var d = (bx-ax)*(dy-cy) - (by-ay)*(dx-cx);
    if (Math.abs(d) < 1e-9) return false;
    var t = ((cx-ax)*(dy-cy) - (cy-ay)*(dx-cx)) / d;
    var u = ((cx-ax)*(by-ay) - (cy-ay)*(bx-ax)) / d;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1;
  }
  for (var i=0;i<S.buildings.length;i++){
    var b = S.buildings[i];
    if (!b.alive) continue;
    if (x1 >= b.x && x1 <= b.x+b.w && y1 >= b.y && y1 <= b.y+b.h) return true;
    if (x2 >= b.x && x2 <= b.x+b.w && y2 >= b.y && y2 <= b.y+b.h) return true;
    if (segInt(x1,y1,x2,y2, b.x,b.y, b.x+b.w,b.y) ||
        segInt(x1,y1,x2,y2, b.x+b.w,b.y, b.x+b.w,b.y+b.h) ||
        segInt(x1,y1,x2,y2, b.x+b.w,b.y+b.h, b.x,b.y+b.h) ||
        segInt(x1,y1,x2,y2, b.x,b.y+b.h, b.x,b.y)) return true;
  }
  return false;
}

/* 死灭回游追击寻路：直达被楼挡住时，朝最优的楼角外侧绕行点追（伏黑召唤物用） */
function buildingChaseAngle(e, target){
  var direct = Math.atan2(target.y - e.y, target.x - e.x);
  if (!S || !S.buildings || !S.buildings.length) return direct;
  if (!segmentHitsBuilding(e.x, e.y, target.x, target.y)) return direct;
  var best = null, bestScore = Infinity;
  for (var i=0;i<S.buildings.length;i++){
    var b = S.buildings[i];
    if (!b.alive) continue;
    var m = e.r + 12;
    var corners = [[b.x - m, b.y - m], [b.x + b.w + m, b.y - m],
                   [b.x - m, b.y + b.h + m], [b.x + b.w + m, b.y + b.h + m]];
    for (var j=0;j<corners.length;j++){
      var cx = clamp(corners[j][0], e.r, ARENA - e.r);
      var cy = clamp(corners[j][1], e.r, ARENA - e.r);
      var score = Math.hypot(cx - e.x, cy - e.y) + Math.hypot(target.x - cx, target.y - cy);
      if (segmentHitsBuilding(e.x, e.y, cx, cy)) score += 10000;
      if (segmentHitsBuilding(cx, cy, target.x, target.y)) score += 1200;
      if (score < bestScore){ bestScore = score; best = [cx, cy]; }
    }
  }
  return best ? Math.atan2(best[1] - e.y, best[0] - e.x) : direct;
}

/* 每帧：楼受击闪烁衰减、撞楼间隔衰减、补给拾取（本体与真依可拾，召唤物不拾；
   回血补给满血时不拾、留在原地） */
function stepCulling(dt){
  if (!S.buildings || !S.buildings.length) return true;
  S.buildings.forEach(function(bld){ if (bld.flash > 0) bld.flash -= dt; });
  S.balls.concat(S.clones).forEach(function(e){
    if (e.buildingHitCd > 0) e.buildingHitCd -= dt;
  });
  for (var i=S.supplies.length-1;i>=0;i--){
    var sup = S.supplies[i];
    var pickers = S.balls.concat(S.clones.filter(function(c){ return c.isTwin; }));
    for (var j=0;j<pickers.length;j++){
      var e = pickers[j];
      if (!e.alive) continue;
      if (Math.hypot(e.x - sup.x, e.y - sup.y) >= e.r + sup.r) continue;
      if (sup.kind === "heal"){
        if (e.hp >= e.maxHp - 1) continue; /* 满血不浪费补给 */
        S.stats.supplyHeal++;
        addText(e.x, e.y - e.r - 28, "补给回血", "#4ade80", 19);
        heal(e, e.maxHp * 0.10, { noCullingDouble:true }); /* 补给回最大生命 10%，不是回血技能、不吃本图回血翻倍 */
      } else {
        S.stats.supplyDmg++;
        e.supplyDmgUntil = S.time + 15;
        sfx("fever", 0.8);
        addText(e.x, e.y - e.r - 28, "补给加伤 +15% · 15秒", "#fb923c", 19);
        addParticles(e.x, e.y, 20, "#fb923c", 210, 0.55, 4.5);
      }
      S.supplies.splice(i, 1);
      break;
    }
  }
  return true;
}
