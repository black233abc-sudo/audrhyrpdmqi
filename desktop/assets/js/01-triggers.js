"use strict";
/* ================= 技能触发器：统一四种触发方式 =================
   所有技能只用这四种触发，改触发条件先看这里：
   1) 时间触发 tickTimer(b, "字段", dt, CD)：每帧扣计时，到点重置为 CD 并返回 true。
      各角色的时间技能集中在 10-time-skills.js 的 runTimeSkills 里按原顺序调用。
   2) 命中计数 countHit(b, "字段", 次数)：每次命中 +1，攒满清零并返回 true。
   3) 撞击计数 registerCollisionTrigger(b, isWall)：甚尔/真希/钉崎/虎杖撞击计数
      （甚尔/钉崎/虎杖每三次、真希每两次，撞墙和撞人都算），
      乌鹭/七海撞击减 CD（乌鹭撞墙或撞人天空之网 CD 减 1 秒、七海只撞墙冲刺 CD 减 0.5 秒），
      都带 0.25 秒冷却防连刷。乌鹭天空之网（5 秒一层）、七海冲刺（3 秒）、
      石流花岗岩爆（5 秒）都是时间触发，见 10-time-skills 各自 hook。
   4) 血量触发 hpBelow / hpAtMost(b, 比例)：血量跌破比例时触发
      （胀相血星磊、石流咒力过载、漏壶领域、钉崎发簪、真人吸收分身等；
       伏黑魔虚罗是最大生命 15%，在 06-combat/10-time-skills 里直接判断）。 */
/* 咒力过载期间（3 秒）技能 CD -1 秒：只减 2 秒及以上的 CD，短 CD 不减防归零；
   羂索领域常驻时敌方技能 CD +0.8 秒（cdPenaltyOf，手动重置 CD 的技能也要加）；
   死灭回游地图技能 CD ×1.5（MAP_CD_MUL，手动重置 CD 的地方也要走 skillCdOf），
   本图专属下调：里梅 ×1（不吃本图 CD debuff）、陀艮 ×1.1、花御/由基 ×1.2、
   普通宿球/羂索/石流 ×1.3（原身/十影/伏黑/真人仍 ×1.5，吃地图自带 debuff），秤老虎机固定 3.5 秒
   （hakariSlotCdOf，不再 ×1.5 拉到 4.5 秒）。花御种花/种树/强化激光原再减
   0.5 秒已回退，只保留 ×1.2；伏黑无专属倍率，轮换召唤/蟾蜍/影子潜行/鵺都按 ×1.5 算。
   七海/虎杖技能 CD 在本图倍率后再减 0.5 秒（flatCut，下限 0.2 秒，开局首次等待同样减）。
   虎杖/甚尔/七海/真希带 CD 读条技能原在本图倍率后再加
   1 秒 CD 的削弱已回调（CD 恢复到加 1 秒之前），只保留减 CD 机制：
   本人每次撞击（撞墙/撞楼/撞人/撞召唤物，0.25 秒防连刷）让这些技能的
   剩余 CD 各减 1 秒，减到 0 就按正常计时触发，原有撞击计数触发保留。
   乌鹭新增撞墙减 CD：每次撞墙/撞楼（0.25 秒防连刷）薄冰碎与反弹的
   剩余 CD 各减 0.5 秒。普通五条悟全技能 CD 再减 0.2 秒（苍/赫/无下限
   屏障刷新，开局首次等待同样减 0.2 秒，见 05-state）。
   乙骨复制召唤物（copiedSummon，如复制鲨鱼/式神）不吃专属下调、仍按 ×1.5；
   陀艮自己的鲨鱼是本体技能的一部分，吃 ×1.1。
   开局首次等待在 setupMatch 建 S 之前算（见 05-state baseEntity），
   故倍率只认 MAP_CD_MUL（只有死灭回游不为 1），不认 S.mapId。 */
var CULLING_CD_MUL = { sukuna:1.3, hanami:1.2, yuki:1.2, dagon:1.1, kenjaku:1.3, uraume:1, ishigori:1.3 }; /* 伏黑/真人不在表内：吃地图 ×1.5 */
function cdMulOf(b){
  if (!b || MAP_CD_MUL === 1 || b.copiedSummon) return MAP_CD_MUL;
  var m = CULLING_CD_MUL[b.type];
  return m != null ? m : MAP_CD_MUL;
}
function cdPenaltyOf(b){
  if (!b || !S) return 0;
  /* 羂索领域 CD+0.8：敌方任一主球是开着领域的羂索就吃（新宿 Boss 羂索同样） */
  return enemyMainWhere(b.side, function(m){ return m.type === "kenjaku" && m.kenjakuDomain; }) ? 0.8 : 0;
}
function skillCdOf(b, cd, kind){
  var cut = (b && b.skillCdCut && cd >= 2) ? b.skillCdCut : 0;
  var flatCut = 0;
  if (MAP_CD_MUL !== 1 && b && !b.copiedSummon){
    if (b.type === "nanami" || b.type === "yuji") flatCut += 0.5; /* 死灭回游七海/虎杖技能 CD 再减 0.5 秒 */
    if (b.type === "gojo") flatCut += 0.2; /* 死灭回游普通五条悟全技能减 0.2 秒 CD（新宿五条不吃） */
  }
  return Math.max(0.2, (cd - cut) * cdMulOf(b) + cdPenaltyOf(b) - flatCut);
}
/* 死灭回游：虎杖/甚尔/七海/真希每次撞击，带 CD 读条技能剩余 CD 各减 1 秒
   （技能加 1 秒 CD 的削弱已回调，只保留这个减 CD 机制）；
   乌鹭每次撞墙/撞楼（isWall，撞人不算）薄冰碎与反弹剩余 CD 各减 0.5 秒。
   与全图生效的乌鹭天空之网/七海冲刺撞击减 CD（registerCollisionTrigger）分开算、互不影响。
   真希撞击同时减真依构筑子弹 CD；已就绪/已存触发的技能不减（触发时重置）。
   0.25 秒防贴墙贴身连刷，与原有撞击计数共用同一次撞击。 */
function cullingCollisionCdCut(b, isWall){
  if (!isCullingMap() || !b || b.isClone) return;
  if (b.type === "uro" && !isWall) return; /* 乌鹭只认撞墙/撞楼 */
  if (b.type !== "yuji" && b.type !== "toji" &&
      b.type !== "nanami" && b.type !== "makimai" && b.type !== "uro") return;
  if (S.time - (b.cullingCollCutAt == null ? -9 : b.cullingCollCutAt) < 0.25) return;
  b.cullingCollCutAt = S.time;
  var cutSec = 0;
  function cutField(e, field, amt){
    if (!e || !(e[field] > 0)) return;
    var before = e[field];
    e[field] = Math.max(0, before - (amt == null ? 1 : amt));
    cutSec += before - e[field];
  }
  if (b.type === "yuji"){
    if (!b.yujiDashPending) cutField(b, "yujiDashT");
  } else if (b.type === "toji"){
    cutField(b, "yunT");
    if (!b.tojiStabPending) cutField(b, "stabCd");
  } else if (b.type === "nanami"){
    cutField(b, "nanamiSlashT");
  } else if (b.type === "makimai"){
    if (b.twinAwakened) cutField(b, "twinDashT");
    else if (!b.twinSweepReady) cutField(b, "twinSweepT");
    if (b.twinPartner && b.twinPartner.alive) cutField(b.twinPartner, "maiShotT");
  } else if (b.type === "uro"){
    cutField(b, "thinIceT", 0.5); /* 薄冰碎剩余 CD 减 0.5 秒，减到 0 就触发 */
    cutField(b, "reflectCd", 0.5); /* 反弹剩余 CD 同样减 0.5 秒 */
  }
  if (cutSec > 0){
    S.stats.cullingCollCdCuts++;
    S.stats.cullingCollCdCutSec += cutSec;
    addParticles(b.x, b.y, 8, "#fde68a", 150, 0.35, 3.2);
  }
}
/* 秤老虎机 CD：死灭回游固定 3.5 秒一摇（羂索领域 +0.8 秒照常叠加）；
   其他地图为基础 3 秒走 skillCdOf。开局首次等待见 05-state baseEntity。 */
function hakariSlotCdOf(b){
  if (MAP_CD_MUL !== 1) return 3.5 + cdPenaltyOf(b);
  return skillCdOf(b, tuneOf(b.def, "slotCd", 3));
}
function tickTimer(b, field, dt, cd){
  b[field] -= dt;
  if (b[field] <= 0){ b[field] = skillCdOf(b, cd, field); return true; }
  return false;
}
function countHit(b, field, need){
  b[field] = (b[field] || 0) + 1;
  if (b[field] >= need){ b[field] = 0; return true; }
  return false;
}
function hpBelow(b, frac){ return b.hp < b.maxHp * frac; }
function hpAtMost(b, frac){ return b.hp <= b.maxHp * frac; }

/* 撞击计数触发（甚尔/真希/钉崎/虎杖计数，乌鹭/七海撞击减 CD）：撞墙和撞人都算
   （七海冲刺减 CD 只算撞墙）；0.25 秒计数冷却防贴墙/贴身连刷。
   瞬移/冲刺/引爆排队到下一帧事件结算，避免在碰撞结算中途改变位置。 */
function registerCollisionTrigger(b, isWall){
  if (!b || b.isClone || !b.alive || S.phase !== "fight" || !canUseSkills(b)) return;
  cullingCollisionCdCut(b, isWall); /* 死灭回游：四人撞击减 CD（七海撞人也算）；乌鹭撞墙减 0.5 秒 */
  if (b.type === "toji"){
    if (b.tojiCollCd > 0) return;
    b.tojiCollCd = 0.25;
    b.tojiCollCount = (b.tojiCollCount || 0) + 1;
    if (b.tojiCollCount >= 3){ /* 天逆鉾：每撞击三次存一次触发（另有每 3.5 秒时间触发），
                                  内置 1.5 秒 CD 中先存着，CD 好了由 timeSkill_toji 触发 */
      b.tojiCollCount = 0;
      b.tojiStabPending = true; b.tojiStabFromColl = true;
    }
  } else if (b.type === "makimai"){
    if (b.makiCollCd > 0) return;
    b.makiCollCd = 0.25;
    b.makiCollCount = (b.makiCollCount || 0) + 1;
    if (b.makiCollCount >= 2){
      if (b.twinAwakened){
        if (b.twinDashReady){ b.makiCollCount = 1; return; } /* 冲刺进行中先存一层 */
        b.makiCollCount = 0;
        S.events.push({ at:S.time + 0.01, kind:"makiDashStart", source:b, foe:foeOf(b) });
      } else {
        if (b.twinSweepReady){ b.makiCollCount = 1; return; } /* 横扫已就绪先存一层 */
        b.makiCollCount = 0;
        b.twinSweepReady = true; b.twinSweepT = 0;
        S.stats.makiCollTrigger++; S.stats.makiSweepReady++;
        sfx("makiSweep", 0.7);
        addParticles(b.x, b.y, 18, "#22c55e", 220, 0.45, 4);
        addText(b.x, b.y - b.r - 16, "游云横扫就绪", "#4ade80", 15);
      }
    }
  } else if (b.type === "nanami"){
    if (!isWall) return; /* 冲刺每 3 秒时间触发；撞墙让剩余 CD 减 0.5 秒，撞人不减 */
    if (b.nanamiCollCd > 0) return;
    b.nanamiCollCd = 0.25; /* 0.25 秒防连刷 */
    if (b.nanamiDashT > 0){
      b.nanamiDashT = Math.max(0, b.nanamiDashT - 0.5);
      addParticles(b.x, b.y, 6, "#fde68a", 140, 0.3, 3);
    }
  } else if (b.type === "uro"){
    /* 天空之网每 5 秒存 1 层；撞墙或撞人（含撞召唤物）每次剩余 CD 减 1 秒 */
    if (b.uroNetCutCd > 0) return;
    b.uroNetCutCd = 0.25; /* 0.25 秒防连刷 */
    if (b.netT > 0){
      b.netT = Math.max(0, b.netT - 1);
      addParticles(b.x, b.y, 6, "#7dd3fc", 140, 0.3, 3);
    }
  } else if (b.type === "nobara"){
    if (b.nobaraCollCd > 0) return;
    b.nobaraCollCd = 0.25;
    b.nobaraCollCount = (b.nobaraCollCount || 0) + 1;
    if (b.nobaraCollCount >= 3){ /* 钉子连线：每碰撞三次引爆（撞墙和撞敌方都算） */
      b.nobaraCollCount = 0;
      S.stats.nobaraCollDetonate++;
      S.events.push({ at:S.time + 0.01, kind:"nobaraDetonate", source:b, foe:foeOf(b) });
    }
  } else if (b.type === "yuji"){
    if (b.yujiCollCd > 0) return;
    b.yujiCollCd = 0.25;
    b.yujiCollCount = (b.yujiCollCount || 0) + 1;
    if (b.yujiCollCount >= 3){ /* 虎杖体术：每撞击三次也可触发（内置 1.5 秒 CD 内先存着） */
      b.yujiCollCount = 0;
      b.yujiDashPending = true; b.yujiDashPendingFromColl = true;
      S.events.push({ at:S.time + 0.01, kind:"yujiDashStart", source:b, foe:foeOf(b), fromColl:true });
    }
  }
}
