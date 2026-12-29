"use strict";
/* 战斗结算：dealDamage 统一伤害入口（格挡/减伤/命中计数/血量触发都在这里分发）、治疗、定身/燃烧/无为转变。 */
/* 乙骨残血增伤：每损失 10% 最大生命伤害 +5%，上限 +50%（按整档） */
function yutaDmgBonusPct(b){
  if (!b || b.type !== "yuta" || !b.maxHp) return 0;
  var lostFrac = clamp(1 - Math.max(0, b.hp) / b.maxHp, 0, 1);
  return Math.min(0.5, Math.floor(lostFrac * 10 + 1e-9) * 0.05);
}
function sourceBonus(src){
  if (!src) return 1;
  var supplyMul = S.time < (src.supplyDmgUntil || 0) ? 1.15 : 1; /* 死灭回游加伤补给 +15% */
  /* 新宿 Boss 伤害倍率（2v1 ×1 / 3v1 ×1.3）：Boss 本体与 Boss 的召唤物都吃；
     乙骨复制 Boss 技能时在 maybeCopySkill 里把这份倍率除掉，不白嫖 */
  var bossMul = src.isBoss ? (src.bossDmgMul || 1)
    : (src.isClone && src.ownerRef && src.ownerRef.isBoss) ? (src.ownerRef.bossDmgMul || 1)
    : (src.isClone && src.tenOwner && src.tenOwner.isBoss) ? (src.tenOwner.bossDmgMul || 1) : 1;
  if (src.isClone) return supplyMul * bossMul;
  if (src.type === "naoya") return (1 + src.stacks * 0.14) * supplyMul; /* 每层伤害 +14%（收益翻倍） */
  var m = 1;
  if (S.time < src.jackpotUntil) m *= 1.5;
  else if (S.time < src.feverUntil) m *= 1.4;
  /* 石流咒力放出：技能伤害 +30% 后全技能再减 10%（×0.9，实际约 +17%）；
     撞击不是技能，在 dealDamage 里把这 0.9 除回去。咒力过载期间再 +50% */
  if (src.type === "ishigori") m *= 1.30 * 0.9;
  /* 由基球：每层撞击叠加 +20% 伤害，命中敌方后清零（见 registerNewCharHit） */
  if (src.type === "yuki") m *= 1 + (src.yukiStacks || 0) * 0.2;
  /* 鹿紫云：每层撞墙叠加 +20% 伤害，命中敌方后清零重新叠（见 registerNewCharHit） */
  if (src.type === "kashimo") m *= 1 + (src.kashimoStacks || 0) * 0.2;
  if (S.time < src.overloadUntil) m *= 1.5; /* 咒力过载期间伤害 +50%（复制同样生效） */
  /* 七海：所有伤害在原 +30% 基础上减少 10%（倍率 1.17），加班每过 7.5 秒再 +10%，无上限 */
  if (src.type === "nanami") m *= 1.17 * (1 + Math.floor(S.time / tuneOf(src.def, "overtimeEvery", 7.5)) * 0.1);
  /* 虎杖：所有伤害 +30% */
  if (src.type === "yuji") m *= 1.3;
  /* 乙骨：每损失 10% 最大生命伤害 +5%，上限 +50% */
  if (src.type === "yuta") m *= 1 + yutaDmgBonusPct(src);
  /* 万虫甲（白色虫甲纹）：增伤 30%（乙骨复制虫甲同样生效） */
  if (src.yorozuArmor) m *= 1.3;
  /* 死灭回游秤：每次摇奖永久 +2%自身伤害（复制版不吃） */
  if (src.type === "hakari" && isCullingMap())
    m *= 1 + (src.hakariRollDmgStacks || 0) * 0.02;
  return m * supplyMul * bossMul;
}

/* 鹿紫云被原身宿球零解禁锢期间：被动叠层整段零解只算 1 次。
   零解 10 次斩击本身不给鹿紫云叠层，但零解贴身连斩期间双方会贴身碰撞，
   鹿紫云主撞 + 连击多段的每一段命中都会叠带电/连击/放电/幻兽琥珀进度，
   连击层数越高多段越多、雪球滚起来，一次零解就能一下叠很多层。
   窗口由 startZeroKai 设置（与连斩同长、每次零解重置、整段被挡下不设置）；
   窗口内第一次真正叠层的命中算那 1 次，之后窗口内所有叠层（命中叠层与
   撞墙蓄电）都不再算，伤害本身照常结算。窗口外/其他角色不受影响。 */
function claimKashimoZeroStack(b){
  if (!b || b.type !== "kashimo" || S.time >= (b.zeroStackWindowUntil || 0)) return true;
  if (b.zeroStackCredited) return false;
  b.zeroStackCredited = true;
  return true;
}
/* 真人分身（本体续战主体）：鹿紫云撞击/技能可打、打中可叠被动电击；
   其他召唤物仍不叠层（十影魔虚罗/鄂吐尤其不叠） */
function isMahitoClone(e){
  return !!(e && e.isClone && e.type === "mahito" && !e.isCurse && !e.isShikigami);
}

/* 万里锁格挡：消耗 1 次，完全挡下一次技能的伤害和效果（领域不可挡，调用方以 opts.domain 标记）；
   万里锁触发时甚尔顺着锁链瞬移到敌方身旁贴身追打 */
function tryBlockSkill(target, source){
  if (!target || target.isClone || target.type !== "toji" || target.blockCharges <= 0) return false;
  target.blockCharges--;
  S.stats.blockUsed++;
  sfx("chain"); sfx("barrierBlock", 0.9);
  addParticles(target.x, target.y, 20, "#cbd5e1", 240, 0.45, 4);
  addParticles(target.x, target.y, 10, "#f8fafc", 160, 0.35, 3);
  if (!S.headless){
    S.waves.push({ x:target.x, y:target.y, r:target.r*0.7, maxR:target.r*2.1,
      life:0.35, maxLife:0.35, color:"#cbd5e1" });
    if (source && source.alive) S.chains.push({ from:target, to:source, t:0.34, maxT:0.34 });
  }
  addText(target.x, target.y - target.r - 14, "万里锁格挡", "#e2e8f0", 17);
  if (source && source.alive && source.side !== target.side && S.phase === "fight"){
    /* 瞬移到敌方身旁：落在敌方朝场内一侧，速度朝向敌方立刻贴身 */
    var tpA2 = Math.atan2(ARENA/2 - source.y, ARENA/2 - source.x);
    if (!isFinite(tpA2)) tpA2 = rand(0, Math.PI*2);
    target.x = clamp(source.x + Math.cos(tpA2)*(source.r + target.r + 8), target.r, ARENA - target.r);
    target.y = clamp(source.y + Math.sin(tpA2)*(source.r + target.r + 8), target.r, ARENA - target.r);
    var faceA2 = Math.atan2(source.y - target.y, source.x - target.x);
    target.vx = Math.cos(faceA2) * target.speedBase;
    target.vy = Math.sin(faceA2) * target.speedBase;
    target.stuckT = 0; target.stuckX = target.x; target.stuckY = target.y; target.stuckExc = 0;
    S.stats.tojiBlockTeleport++;
    sfx("teleport", 0.9);
    addParticles(target.x, target.y, 24, "#e2e8f0", 260, 0.45, 4);
    if (!S.headless) S.waves.push({ x:target.x, y:target.y, r:10, maxR:72,
      life:0.38, maxLife:0.38, color:"#e2e8f0" });
    addText(target.x, target.y - target.r - 30, "万里锁瞬移", "#f1f5f9", 16);
  }
  return true;
}
/* 无下限：完整挡下一次技能的伤害和效果，屏障破后刷新（五条 3 秒 / 新宿五条 1 秒，持续伤害不挡） */
function tryGojoBarrier(target, source){
  if (!target || target.isClone || (target.type !== "gojo" && target.type !== "gojoShinjuku") || !target.barrier) return false;
  if (source && source.side === target.side) return false;
  target.barrier = false; target.barrierT = skillCdOf(target, target.def.tune.barrierCd); /* 屏障刷新：新宿五条 1 秒 / 普通五条 3 秒 */
  S.stats.barrierBlock++;
  sfx("barrierBlock");
  addParticles(target.x, target.y, 20, "#67e8f9", 210, 0.5, 4);
  addParticles(target.x, target.y, 10, "#e0f2fe", 140, 0.4, 3);
  if (!S.headless) S.waves.push({ x:target.x, y:target.y, r:target.r*0.8, maxR:target.r*2.3,
    life:0.38, maxLife:0.38, color:"#67e8f9" });
  addText(target.x, target.y - target.r - 14, "无下限", "#7dd3fc", 17);
  return true;
}

/* 稻草人偶：替钉崎抵挡一次技能伤害（领域不可挡，持续伤害不挡） */
function tryDollBlock(target, source){
  if (!target || target.isClone || target.type !== "nobara" || target.dollCharges <= 0) return false;
  if (source && source.side === target.side) return false;
  target.dollCharges--;
  S.stats.dollBlock++;
  sfx("dollBlock");
  addParticles(target.x, target.y, 22, "#d6a94f", 230, 0.5, 4);
  addParticles(target.x, target.y, 12, "#92400e", 160, 0.45, 3.5);
  if (!S.headless) S.waves.push({ x:target.x, y:target.y, r:target.r*0.7, maxR:target.r*2.1,
    life:0.35, maxLife:0.35, color:"#d6a94f" });
  addText(target.x, target.y - target.r - 14, "抵挡", "#fbbf24", 17);
  return true;
}

/* 蟾蜍挡伤：替主人挡下一次技能（领域不可挡，持续伤害不挡），挡完蟾蜍消失 */
function tryToadBlock(target, source){
  if (!target || target.isClone) return false;
  if (source && source.side === target.side) return false;
  for (var i=0;i<S.clones.length;i++){
    var c = S.clones[i];
    if (c.alive && c.shikiKind === "toad" && c.ownerRef === target && c.toadGuard){
      c.toadGuard = false;
      c.alive = false;
      S.stats.megumiToadBlock++;
      sfx("dollBlock", 0.9);
      addParticles(c.x, c.y, 26, "#86efac", 230, 0.5, 4.5);
      addParticles(target.x, target.y, 16, "#bbf7d0", 180, 0.45, 4);
      if (!S.headless) S.waves.push({ x:target.x, y:target.y, r:target.r*0.7, maxR:target.r*2.1,
        life:0.35, maxLife:0.35, color:"#86efac" });
      addText(target.x, target.y - target.r - 14, "蟾蜍挡伤", "#86efac", 17);
      return true;
    }
  }
  return false;
}

/* 万液态金属格挡：有可用小球时挡下一次技能并消耗一颗小球（2 秒 CD）；
   格挡后要等后面的 5 颗小球全部使用完才刷新（每隔 5 颗抵挡一次，领域不可挡） */
function tryYorozuBlock(target, source){
  if (!target || target.isClone || target.type !== "yorozu" || !target.alive) return false;
  if (source && source.side === target.side) return false;
  if (!target.yorozuBlockReady) return false;
  if (yorozuConsumeOrb(target, "block") < 0) return false; /* 没有可用小球则不格挡 */
  S.stats.yorozuBlock++;
  sfx("yorozuBlock");
  addParticles(target.x, target.y, 18, "#f8fafc", 230, 0.45, 4);
  addParticles(target.x, target.y, 12, "#17171c", 170, 0.4, 4.5);
  if (!S.headless){
    S.waves.push({ x:target.x, y:target.y, r:target.r*0.7, maxR:target.r*2.2,
      life:0.36, maxLife:0.36, color:"#f8fafc" });
    S.yorozuFx.push({ kind:"block", x:target.x, y:target.y, r:target.r, t:0.36, maxT:0.36 });
  }
  addText(target.x, target.y - target.r - 14, "液态金属格挡", "#f8fafc", 17);
  return true;
}

/* 造成伤害。opts: {skill, dot, domain, ignoreShield, kx,ky,kpow, color, label, big, quiet,
   pctDmg, pctDmgAll}；pctDmg 为咒术交流会专属的最大生命百分比追加伤害（原地图为 0），
   pctDmgAll 为所有地图都生效的最大生命百分比追加（里香爪击 1%、两版五条
   茈的苍/赫配对叠层每层 1%），
   pctDmgCulling 为死灭回游专属追加（由基最大百分比翻 1.2 倍）；
   七海/虎杖的技能伤害（opts.skill，如瓦落瓦落、径庭拳二段、魂之解）所有地图
   自动附加 0.5% 敌方最大生命（走 pctDmgAll 同一结算）；撞击型技能（七三暴击、
   黑闪、体术冲刺撞击）由碰撞结算打 opts.cullingSkillPct 标记走同一附加，
   普通撞击不附加，复制/反弹不带（复制版 source 是乙骨）；
   死灭回游真希（含真依）的技能伤害同样自动附加 0.5%（只限本图）；
   都按敌方最大生命精确追加，不吃 sourceBonus 放大，但照常吃减伤/格挡 */
/* 召唤物攻击基础伤害 +1（所有地图）：能攻击的召唤物每次攻击在基础伤害上另加 1 点，
   百分比伤害的召唤物在百分比之外另加 1 点（见 dealDamage 开头）。
   实体召唤物（isClone）自动判定：真依是双子不是召唤物，脱兔/蟾蜍/圆鹿/大蛇不算攻击，均除外；
   主人结算的召唤攻击（鵺闪电、里香爪击、凰轮、羂索小咒灵、花御尖刺、陀艮鱼群、
   乙骨复制的退魔之剑/魔虚罗冲刺）由调用方打 opts.summonAtk 标记。
   里香能量炮共 21 点（6 跳均分，见 fireRikaCannon），不在这里逐跳 +1。
   持续伤害（dot）、十影转移伤害（rawTransfer）、同侧友伤不加。 */
function isSummonAttack(source, target, opts){
  if (!source || !target || source.side === target.side) return false;
  if (opts && (opts.dot || opts.rawTransfer)) return false;
  if (opts && opts.summonAtk) return true;
  if (!source.isClone || source.isTwin) return false;
  var k = source.shikiKind;
  if (k === "rabbit" || k === "toad" || k === "deer" || k === "snake") return false;
  return true;
}
/* 实体归属的主球：本体是自己；召唤物/分身是 ownerRef/tenOwner（真依归真希）。
   新宿 Boss 模式队友免伤判定用：同队但不同主人的伤害全部无效，
   自己与自己召唤物之间的自伤机制（真人分身爆炸炸自己、石流过载掉血）保留 */
function rootOwnerOf(e){
  if (!e) return null;
  if (e.isTwin && e.twinRole === "mai") return e.twinPartner || e;
  if (!e.isClone) return e;
  return e.ownerRef || e.tenOwner || e.trueSphereOwner || null;
}
function dealDamage(target, amount, source, opts){
  opts = opts || {};
  if (!target.alive || S.phase !== "fight") return 0;
  /* 新宿 Boss 模式：队友之间完全不能互相伤害——技能、召唤物、投射物、领域、
     撞击、溅射、持续伤害全部只对敌方生效（同队不同主人的伤害直接无效，
     含附带击退/掉层等结算一并跳过；投射物本体只判敌方、穿过队友不消失）。
     自己打自己、自己召唤物打自己/自己的召唤物照常（自伤机制不变）；
     十影转移伤害的 source 是敌方，不受影响。1v1 无队友，行为不变 */
  if (S.bossMode && source && source.side === target.side && !opts.rawTransfer){
    var srcRoot = rootOwnerOf(source), tgtRoot = rootOwnerOf(target);
    if (!srcRoot || srcRoot !== tgtRoot) return 0;
  }
  if (isSummonAttack(source, target, opts)) amount += 1; /* 召唤物攻击基础伤害 +1（所有地图） */
  if (!opts.dot && !opts.rawTransfer) amount *= (opts.bonus != null ? opts.bonus : sourceBonus(source)); /* rawTransfer：十影转移伤害已是结算后数值，不再吃倍率 */ /* 复制/反弹沿用原技能释放时的伤害倍率 */
  /* 近战咒术交流会专属：额外造成敌方最大生命 pctDmg 比例伤害，原地图不生效 */
  var pctAmt = 0, pctAllAmt = 0, pctCullingAmt = 0;
  if (source && source.side !== target.side && !opts.rawTransfer){
    if (opts.pctDmg && S.mapId === "shinjuku") pctAmt = target.maxHp * opts.pctDmg;
    if (opts.pctDmgAll) pctAllAmt = target.maxHp * opts.pctDmgAll;
    if (opts.pctDmgCulling && isCullingMap()) pctCullingAmt = target.maxHp * opts.pctDmgCulling; /* 新宿照搬死灭回游 */
    /* 七海/虎杖技能伤害附加 0.5% 敌方最大生命，所有地图生效（pctDmgAll 结算） */
    if ((opts.skill || opts.cullingSkillPct) && !opts.dot && !source.isClone &&
        (source.type === "yuji" || source.type === "nanami"))
      pctAllAmt += target.maxHp * 0.005;
    /* 死灭回游：真希技能伤害附加 0.5% 敌方最大生命（真依子弹 source 为真依、type 同为 makimai） */
    if (isCullingMap() && (opts.skill || opts.cullingSkillPct) && !opts.dot &&
        source.type === "makimai")
      pctCullingAmt += target.maxHp * 0.005;
    amount += pctAmt + pctAllAmt + pctCullingAmt;
  }
  /* 石流输出再减 10% 只减技能：撞击（非技能）把 sourceBonus 里的 0.9 除回去 */
  if (!opts.rawTransfer && !opts.skill && !opts.dot && source && !source.isClone && source.type === "ishigori" && opts.bonus == null)
    amount /= 0.9;
  /* 花御花田期间无敌：敌方一切伤害无效（自伤除外） */
  if (!target.isClone && target.type === "hanami" && S.time < target.hanamiFieldUntil &&
      source && source.side !== target.side) return 0;
  if (!opts.rawTransfer) amount *= dmgMul();
  /* 漏壶岩浆 debuff：每层易伤让漏壶技能伤害 +5%（岩浆灼烧只吃一半，见 stepLava；普攻不吃） */
  if (!opts.rawTransfer && opts.skill && !opts.dot && source && source.type === "jogo" &&
      source.side !== target.side && target.lavaStacks > 0)
    amount *= 1 + target.lavaStacks * 0.05;
  /* 血星磊：血液凝铠期间受伤减半 */
  if (!target.isClone && S.time < target.bloodArmorUntil) amount *= 0.5;
  /* 魔虚罗适应：轮盘每转一格技能减伤 +20%，最高叠到 65%（本体与魔虚罗共享） */
  if (opts.skill && !opts.dot){
    var adaptOwner = target.isMahoraga ? ownerMainOf(target) :
                     (!target.isClone ? target : null);
    if (adaptOwner && adaptOwner.adaptStacks > 0)
      amount *= Math.max(0.35, 1 - 0.2 * adaptOwner.adaptStacks); /* 适应减伤上限 65% */
  }
  /* 石流咒力放出代价：受到的伤害 +20%（过载自伤除外） */
  if (!target.isClone && target.type === "ishigori" && !opts.noFragile &&
      source && source.side !== target.side) amount *= 1.2;
  /* 里香守护：乙骨减伤期间受伤 -30% */
  if (!target.isClone && target.type === "yuta" && S.time < target.rikaShieldUntil)
    amount *= 0.7;
  /* 万虫甲：30% 减伤（自伤除外；乙骨复制虫甲同样生效） */
  if (!target.isClone && target.yorozuArmor && source && source.side !== target.side)
    amount *= 0.7;
  /* 新宿五条无量空处期间：五条悟受到的伤害减半 */
  if (!target.isClone && target.type === "gojoShinjuku" && target.shinjukuDomainActive &&
      S.time < target.shinjukuDomainUntil && source && source.side !== target.side)
    amount *= 0.5;
  /* 普通宿球御厨子领域期间：30% 减伤（只算领域展开期间，前摇不减伤；自伤除外） */
  if (!target.isClone && target.type === "sukuna" && target.domainT > 0 &&
      source && source.side !== target.side)
    amount *= 1 - tuneOf(target.def, "domainDmgCut", 0.3);
  /* 原身/十影宿球伏魔御厨子领域期间：30% 减伤（自伤除外；乙骨复制不了领域） */
  if (!target.isClone && target.domainT > 0 && source && source.side !== target.side &&
      ((target.type === "sukunaTrue" && target.domainKind === "true") ||
       (target.type === "sukunaTen" && target.domainKind === "ten")))
    amount *= 1 - tuneOf(target.def, "domainDmgCut", 0.3);
  if (!target.isClone && S.time < target.jackpotUntil){
    if (S.time - target.lastTextT >= 0.4){
      target.lastTextT = S.time;
      addParticles(target.x, target.y, 8, "#fbbf24", 130, 0.35, 3.5);
    }
    return 0;
  }
  /* 十影宿球低血抵挡：血量掉到 5% 或以下自动释放空间斩时，1 秒内抵挡所有敌方技能伤害
     （含持续伤害与领域斩击，普通撞击不挡、自伤不挡），保证空间斩释放并命中；
     抵挡不消耗敌方格挡/屏障、不转移给召唤物、不占零解承伤上限、不触发命中计数。 */
  if (!target.isClone && target.type === "sukunaTen" && (opts.skill || opts.dot) &&
      !opts.rawTransfer && source && source.side !== target.side &&
      S.time < (target.tenSpaceGuardUntil || 0)){
    S.stats.tenSpaceGuardBlock++;
    if (S.time - (target.tenSpaceGuardFxT || -9) >= 0.35){
      target.tenSpaceGuardFxT = S.time;
      sfx("barrierBlock", 0.8);
      addText(target.x, target.y - target.r - 14, "抵挡", "#ffffff", 17);
      addParticles(target.x, target.y, 16, "#ffffff", 210, 0.4, 4);
      addParticles(target.x, target.y, 10, "#a78bfa", 160, 0.35, 3.5);
      if (!S.headless) S.waves.push({ x:target.x, y:target.y, r:target.r*0.8, maxR:target.r*2.2,
        life:0.35, maxLife:0.35, color:"#ffffff" });
    }
    return 0;
  }
  /* 万里锁：敌方技能命中甚尔时自动格挡（持续伤害与领域不挡） */
  if (opts.skill && !opts.dot && !opts.domain && !opts.unblockable && source && source.side !== target.side &&
      tryBlockSkill(target, source)) return 0;
  /* 无下限：完整挡下一次技能（甚尔技能同样可被挡下），持续伤害与无视护盾的捌不挡 */
  if (opts.skill && !opts.dot && !opts.ignoreShield && !opts.unblockable &&
      tryGojoBarrier(target, source)) return 0;
  /* 稻草人偶：挡下一次技能（领域不可挡） */
  if (opts.skill && !opts.dot && !opts.domain && !opts.unblockable &&
      tryDollBlock(target, source)) return 0;
  /* 蟾蜍：替伏黑挡下一次技能，挡完消失（领域不可挡） */
  if (opts.skill && !opts.dot && !opts.domain && !opts.unblockable &&
      tryToadBlock(target, source)) return 0;
  /* 万液态金属：挡下一次技能（领域不可挡），格挡后等其余 5 颗小球用完才刷新 */
  if (opts.skill && !opts.dot && !opts.domain && !opts.unblockable && source && source.side !== target.side &&
      tryYorozuBlock(target, source)) return 0;
  /* 新宿封顶（opts.capMaxHpFrac）：单次技能对单个对手的总伤害最高不超过
     对手最大生命的该比例（十影空间斩 / 新宿五条无限制茈为 40%）。
     在格挡/减伤之后、零解承伤上限与十影转移之前封顶，转移出去的那份也算在内。 */
  if (opts.capMaxHpFrac && amount > target.maxHp * opts.capMaxHpFrac)
    amount = target.maxHp * opts.capMaxHpFrac;
  /* 原身/十影宿球零解期间：受到的所有伤害总和不超过自身最大生命的五分之一
     （zeroGuardCap 在每次零解开始时按 maxHp/5 设置、zeroGuardTaken 累计本次已受伤害，
     每次零解重新计算）。领域 30% 减伤等先照常结算，减伤后的实际扣血计入上限；
     单次伤害超过剩余上限时只扣到上限、超过的部分不扣血（仍算命中）；
     上限吃满后零解剩余时间内敌方伤害全部无效（不扣血、不触发命中计数/击退）；
     整段零解被格挡挡下时 zeroGuardUntil 不设置、不生效；被格挡/屏障挡下的单次伤害不算受到、不占上限；
     乙骨复制零解同样获得（上限按乙骨自身最大生命算）；自伤除外、不占上限 */
  if (!target.isClone && amount > 0 && S.time < (target.zeroGuardUntil || 0) &&
      source && source.side !== target.side){
    var zeroGuardLeft = (target.zeroGuardCap || 0) - (target.zeroGuardTaken || 0);
    if (zeroGuardLeft <= 1e-9){ /* 浮点余量视为吃满 */
      if (S.time - target.lastTextT >= 0.4){
        target.lastTextT = S.time;
        addText(target.x, target.y - target.r - 14, "零解免伤", "#f87171", 16);
        addParticles(target.x, target.y, 10, "#dc2626", 170, 0.35, 3.5);
      }
      return 0;
    }
    if (amount > zeroGuardLeft) amount = zeroGuardLeft; /* 超过上限的部分不扣血 */
    target.zeroGuardTaken = (target.zeroGuardTaken || 0) + amount;
  }
  /* 十影宿球被动：受到的敌方伤害 70% 转移给鄂吐，鄂吐死后转移给魔虚罗，
     两只都死了全额承受。格挡/屏障/无敌已在上方挡下，不转移；转移的那份按
     结算后数值直接打在召唤物身上（rawTransfer，不再吃倍率/减伤/格挡，
     溢出召唤物剩余血量的部分不回传），宿球本体只扣剩下 30%。 */
  if (!target.isClone && target.type === "sukunaTen" && amount > 0 && !opts.rawTransfer &&
      source && source.side !== target.side){
    var tenSummon = tenTransferTarget(target);
    if (tenSummon){
      var transferred = amount * tuneOf(target.def, "transferFrac", 0.7);
      amount -= transferred;
      S.stats.tenTransfer += transferred;
      if (!S.headless && S.time - (target.tenTransferFxT || -9) >= 0.35){
        target.tenTransferFxT = S.time;
        S.chains.push({ from:target, to:tenSummon, t:0.3, maxT:0.3, color:"#a78bfa" });
        addText(tenSummon.x, tenSummon.y - tenSummon.r - 26, "转移70%", "#c4b5fd", 15);
      }
      dealDamage(tenSummon, transferred, source,
        { skill:!!opts.skill, dot:!!opts.dot, domain:!!opts.domain, noCount:true,
          rawTransfer:true, color:"#c4b5fd" });
      if (S.phase !== "fight") return amount;
    }
  }
  /* 十影宿球空间斩保释放：空间斩还没用过时，敌方一击直接打到 5% 或以下甚至致命，
     也不会被直接带走——留 1 血，随后下方低血判定自动释放空间斩并抵挡技能伤害 1 秒
     （见 checkTenSpaceLowHp）。空间斩已用过则不再保命、照常判负；自伤不保。 */
  if (!target.isClone && target.type === "sukunaTen" && !target.tenSpaceUsed &&
      amount > 0 && source && source.side !== target.side && target.hp - amount <= 0){
    amount = Math.max(0, target.hp - 1);
    S.stats.tenSpaceGuardSave++;
  }
  /* 适应轮盘进度：魔虚罗在场后，本体或魔虚罗每承受 20 点技能伤害转一格
     （本体倒下后魔虚罗仍可继续适应） */
  if (opts.skill && !opts.dot && source && source.side !== target.side && amount > 0){
    var adaptProgOwner = target.isMahoraga ? ownerMainOf(target) :
                         (!target.isClone && target.mahoragaSummoned ? target : null);
    if (adaptProgOwner){
      adaptProgOwner.adaptProgress += amount;
      while (adaptProgOwner.adaptProgress >= 20){
        adaptProgOwner.adaptProgress -= 20; adaptProgOwner.adaptPending++;
      }
    }
  }
  /* DPS 统计：累计最终有效伤害到攻击方（分身/召唤物/弹道/持续伤害的
     source 都是其主人或召唤物本身，按 side 归属主人；对敌方分身/召唤物
     的伤害也计入）。被格挡/无敌已在上方 return 0，不计；溢出目标剩余
     血量的部分不计；自伤（同 side）不计；之后被回血抵消不扣减。 */
  if (amount > 0 && source && source.side !== target.side && S.dmgBySide)
    S.dmgBySide[source.side] += Math.min(amount, Math.max(0, target.hp));
  if (pctAmt > 0 && amount > 0 && S.stats)
    S.stats.shinjukuPctDmg = (S.stats.shinjukuPctDmg || 0) + pctAmt; /* 未被格挡命中的百分比追加名义值 */
  if (pctAllAmt > 0 && amount > 0 && S.stats){
    if (source && (source.type === "gojo" || source.type === "gojoShinjuku"))
      S.stats.gojoMuraPctDmg += pctAllAmt; /* 两版五条茈配对叠层百分比追加名义值 */
    else if (source && (source.type === "yuji" || source.type === "nanami") && !opts.pctDmgAll)
      S.stats.skillPctDmg = (S.stats.skillPctDmg || 0) + pctAllAmt; /* 七海/虎杖技能 0.5% 最大生命追加名义值 */
    else
      S.stats.rikaPctDmg = (S.stats.rikaPctDmg || 0) + pctAllAmt; /* 里香爪击 1% 最大生命追加名义值 */
  }
  if (pctCullingAmt > 0 && amount > 0 && S.stats && source && source.type === "yuki")
    S.stats.yukiPctDmg += pctCullingAmt;
  /* 新宿五条领域内打出的有效伤害累计：领域结束后按 50% 回血（溢出不计） */
  if (amount > 0 && source && !source.isClone && source.type === "gojoShinjuku" &&
      source.shinjukuDomainActive && S.time < source.shinjukuDomainUntil &&
      source.side !== target.side){
    var domainDealtNow = Math.min(amount, Math.max(0, target.hp));
    source.shinjukuDomainDmg += domainDealtNow;
    S.stats.shinjukuDomainDmg += domainDealtNow;
  }
  target.hp -= amount;
  if (amount > 0 && source && source.side !== target.side) S.lastHitT = S.time; /* 防僵局计时 */
  target.flash = 0.14;
  /* 真人易伤被动已移除，改为分身死亡爆炸（见死亡结算） */
  /* 日车球：每损失 20% 血量排队展开一次领域审判（已有处刑者之剑则不展开） */
  if (!target.isClone && target.type === "higuruma" && target.hp > 0 && !target.higurumaSword)
    checkHigurumaThreshold(target);
  /* 伏黑血量降到最大生命 15% 释放魔虚罗（只召一次，时间触发里真正召唤；
     致命一击直接打穿 15% 也照样出场，见下方死亡结算） */
  if (!target.isClone && target.type === "megumi" && target.hp > 0 &&
      target.hp <= target.maxHp * tuneOf(target.def, "mahoragaFrac", 0.15) &&
      !target.mahoragaSummoned) target.pendingMahoraga = true;
  /* 伏黑每损失 20% 生命召唤圆鹿回血（80%/60%/40%/20% 各一只） */
  if (!target.isClone && target.type === "megumi" && target.hp > 0)
    checkMegumiDeerThresholds(target);
  /* 鵺：70 距离内有敌人且伏黑受到实际伤害时，带伏黑飞走并沿途放电（CD 8 秒） */
  if (!target.isClone && target.type === "megumi" && target.hp > 0 && amount > 0 &&
      source && source.side !== target.side){
    maybeTriggerMegumiNue(target, source);
    if (S.phase !== "fight") return amount; /* 鵺闪电带走敌方：本帧伤害已结算完 */
  }
  /* 万：半血以下召唤虫甲（白纹），30% 以下召唤真球 */
  if (!target.isClone && target.type === "yorozu" && target.hp > 0) checkYorozuThresholds(target);
  /* 魔虚罗吸血 5%：造成伤害回自身血量。伏黑自己的魔虚罗死灭回游吸血不翻倍
     （技能 CD 吃地图 ×1.5）；乙骨复制魔虚罗/复制挥刀照常吃本图回血翻倍 */
  var lsEntity = opts.lifestealFrom || (source && source.isMahoraga ? source : null);
  if (lsEntity && lsEntity.alive && amount > 0 && target.side !== lsEntity.side){
    var lsMul = (lsEntity.isMahoraga && !lsEntity.copiedSummon &&
                 lsEntity.ownerRef && lsEntity.ownerRef.type === "megumi") ? 1 : cullingHealMul();
    var lsHeal = Math.min(amount * 0.05 * lsMul, lsEntity.maxHp - lsEntity.hp);
    if (lsHeal > 0){
      lsEntity.hp += lsHeal;
      S.stats.mahoragaLifesteal += lsHeal;
      addParticles(lsEntity.x, lsEntity.y, 5, "#4ade80", 90, 0.4, 3);
      showHealText(lsEntity, lsHeal); /* 吸血回血立刻飘绿色 +N */
    }
  }
  /* 乌鹭 / 乙骨命中计数：打中对方本体（或续战的魔虚罗）才算，自身技能伤害以 noCount 排除 */
  if (amount > 0 && !opts.dot && !opts.noCount && source && !source.isClone &&
      source.alive && target.alive && target.hp > 0 && S.phase === "fight" &&
      source.side !== target.side && (!target.isClone || target.isMahoraga) &&
      canUseSkills(source)){
    if (source.type === "uro") registerUroHit(source, target);
    else if (source.type === "yuta") registerYutaHit(source, target, !!opts.rika);
    registerNewHit(source, target, opts); /* 虎杖/漏壶/钉崎/七海命中计数 */
    registerNewCharHit(source, target, opts); /* 羂索/由基/陀艮等新角色命中计数 */
    if (source.type === "sukunaTrue") registerTrueHitForHachi(source, target, opts); /* 捌：每命中敌方 2 次触发（零解斩击走封顶叠层，不走这里） */
  }
  if (S.phase !== "fight") return amount;
  if (!target.isClone && target.type === "toji" && target.hp > 0){
    var earnedNow = Math.floor((target.maxHp - target.hp) / (25 * MAP_HP_MUL)); /* 每损失 25 血（咒术交流会 75 血）得 1 次格挡 */
    if (earnedNow > target.blockEarned){
      var gainN = earnedNow - target.blockEarned;
      target.blockEarned = earnedNow;
      target.blockCharges += gainN;
      S.stats.blockGain += gainN;
      sfx("chain", 0.8);
      addParticles(target.x, target.y, 14, "#cbd5e1", 190, 0.45, 3.5);
      addText(target.x, target.y - target.r - 14, "格挡+" + gainN, "#cbd5e1", 16);
    }
  }
  /* 伤害飘字：显示数字（四舍五入后）超过 70 时字号变大两倍，只改字号 */
  var dmgShown = Math.max(1, Math.round(amount));
  if (target.isClone){
    /* 分身被攻击也要有伤害提示：每分身节流，避免满场数字刷屏 */
    if (S.time - target.lastTextT >= 0.38){
      target.lastTextT = S.time;
      addText(target.x + rand(-6,6), target.y - target.r - 6,
        "-" + dmgShown, opts.color || "#ffffff", dmgShown > 70 ? 30 : 15);
    }
  } else if (!opts.quiet){
    var dmgTextSize = opts.textSize || (opts.big ? 28 : 21);
    addText(target.x + rand(-8,8), target.y - target.r - 4,
      "-" + dmgShown, opts.color || "#ffffff", dmgShown > 70 ? dmgTextSize * 2 : dmgTextSize);
  }
  addParticles(target.x, target.y, target.isClone ? 4 : 8, opts.color || "#ffffff", 170, 0.4, 3.5);
  if (opts.kpow && !target.isClone && naoyaImmune(target)){
    showImmune(target); /* 15 层直哉免疫击退（位移与打断都不生效） */
  } else if (opts.kpow && !target.isClone){
    target.vx += (opts.kx||0) * opts.kpow;
    target.vy += (opts.ky||0) * opts.kpow;
    /* 2 级击飞/击退：强击退（kpow>=300）期间无法释放技能、无法主动移动；
       轻微推挤（激光/导弹等）只位移不打断。强化花御位移照常、不吃打断。 */
    if (opts.kpow >= 300) applyKnock(target, clamp(opts.kpow / 1600, 0.16, 0.5));
  } else if (opts.kpow && target.isClone){
    target.vx += (opts.kx||0) * opts.kpow * 1.4;
    target.vy += (opts.ky||0) * opts.kpow * 1.4;
  }
  /* 直哉被技能命中掉 1 层（硬控掉 5 层见 applyFreeze；定格伤害本身不重复扣层） */
  if (!target.isClone && target.type === "naoya" && opts.skill && !opts.noStackDrop && amount > 0)
    target.stacks = Math.max(0, target.stacks - 1);

  /* 命中触发计数（夏油同理）；鹿紫云打中真人分身同样进本块叠被动电击，
     其他角色打召唤物/分身仍不进（胀相流血等口径不变） */
  if (amount > 0 && !opts.dot && source && !source.isClone &&
      (!target.isClone || (source.type === "kashimo" && isMahitoClone(target))) &&
      source.side !== target.side){
    /* 胀相叠层：普通命中叠 1 层、穿血每次命中 1 层、超新星每颗 1 层；
       复制或反弹的穿血同样叠流血，每层仍为每秒 0.5 点。 */
    if (target.alive && (source.type === "choso" || opts.bleed != null))
      addBleed(target, opts.bleed != null ? opts.bleed : 1, source);
    /* 胀相命中 6 次超新星 */
    if (source.type === "choso" && target.alive){
      if (!opts.noCount && !target.isClone && canUseSkills(source)){
        if (countHit(source, "chosoHits", 6)){
          S.stats.supernova++;
          maybeCopySkill(source, "supernova");
          sfx("bloodShot", 0.8);
          for (var sni=0; sni<3; sni++){
            var sna = sni * Math.PI*2/3 + rand(0, 0.8);
            S.bloodOrbs.push({ owner:source.side, source:source, foe:target,
              ang:sna, dist:54, t:0.5,
              x:clamp(target.x + Math.cos(sna)*54, 14, ARENA-14),
              y:clamp(target.y + Math.sin(sna)*54, 14, ARENA-14) });
          }
          addParticles(target.x, target.y, 16, "#dc2626", 180, 0.45, 4);
        }
      }
    }
    /* 鹿紫云电气特性：每次打中叠 1 层带电，10 的倍数落雷（雷落本身不叠层）。
       被原身宿球零解禁锢期间整段零解只算 1 次叠层（带电与下面的连击/放电/
       幻兽进度共用这 1 次，见 claimKashimoZeroStack）；不叠层的命中（如落雷
       本身 noCharge+noCount）不占这 1 次。 */
    /* 鹿紫云对十影宿球的魔虚罗/鄂吐无法叠层：打中召唤物不叠任何层，
       只有打中十影宿球本体才叠（召唤物本就是 clone 不进本块，这里再显式挡一层，
       转移伤害 rawTransfer 同样不叠）。 */
    var kashimoChargedWillStack = source.type === "kashimo" && !target.tenKind &&
      !opts.rawTransfer && !opts.noCharge && target.alive;
    var kashimoProgressWillStack = source.type === "kashimo" && !target.tenKind &&
      !opts.rawTransfer && !opts.noCount && source.alive &&
      S.phase === "fight" && canUseSkills(source);
    /* 被动电击内置 CD（所有地图）：每 0.2 秒最多叠一层带电，CD 内多次命中
       （连击多段、打分身海）只叠一层带电；连击/放电/幻兽琥珀进度不受这
       0.2 秒限制，仍按每次命中计数。零解整段只算 1 次的旧规则不变：带电被
       CD 挡下但进度照常计数时，仍占零解那 1 次；两者都不叠时不占名额。 */
    var kashimoCdReady = S.time - (source.kashimoStackAt == null ? -9 : source.kashimoStackAt) >= 0.2 - 1e-9;
    var kashimoZeroOk = !(kashimoProgressWillStack ||
        (kashimoChargedWillStack && kashimoCdReady)) ||
      claimKashimoZeroStack(source);
    var kashimoChargedOk = kashimoChargedWillStack && kashimoCdReady && kashimoZeroOk;
    var kashimoProgressOk = kashimoProgressWillStack && kashimoZeroOk;
    if (kashimoChargedOk){
      source.kashimoStackAt = S.time;
      S.stats.kashimoStackEvents++;
    } else if (kashimoChargedWillStack && !kashimoCdReady){
      S.stats.kashimoStackCdBlocked++;
    }
    if ((kashimoChargedWillStack || kashimoProgressWillStack) && isMahitoClone(target))
      S.stats.kashimoMahitoCloneHits++;
    if (kashimoChargedOk){
      target.charged++;
      S.stats.maxCharged = Math.max(S.stats.maxCharged, target.charged);
      if (target.charged % 10 === 0){
        S.stats.thunder++;
        maybeCopySkill(source, "thunder", target.charged);
        S.events.push({ at:S.time + 0.06, kind:"thunder", source:source, foe:target,
                        dmg:target.charged });
      }
    }
    if (kashimoProgressOk){
      if (source.type === "kashimo"){
        if (countHit(source, "comboProg", 2)){
          source.comboLayers++;
          S.stats.maxCombo = Math.max(S.stats.maxCombo, source.comboLayers);
        }
        if (countHit(source, "dischargeCount", 4)){
          maybeCopySkill(source, "discharge");
          S.events.push({ at:S.time + 0.05, kind:"discharge", source:source, foe:target, idx:0 });
          S.events.push({ at:S.time + 0.24, kind:"discharge", source:source, foe:target, idx:1 });
          S.events.push({ at:S.time + 0.43, kind:"discharge", source:source, foe:target, idx:2 });
        }
        if (countHit(source, "beastCount", 10)){
          source.beastUntil = S.time + 6;
          source.beastTickT = 0.55 * MAP_CD_MUL; source.beastDashT = 1.1 * MAP_CD_MUL;
          S.stats.beast++;
          maybeCopySkill(source, "beast");
          sfx("beast");
          addParticles(source.x, source.y, 34, "#facc15", 280, 0.6, 5);
          if (!S.headless) S.waves.push({ x:source.x, y:source.y, r:12, maxR:105,
            life:0.45, maxLife:0.45, color:"#facc15" });
        }
      }
    }
  }
  /* 血星磊：血量低于 30% 自动触发一次，5 秒受伤减半并回血 10 点 */
  if (!target.isClone && target.type === "choso" && target.hp > 0 &&
      hpBelow(target, 0.3) && !target.bloodArmorUsed){
    target.bloodArmorUsed = true;
    target.bloodArmorUntil = S.time + 5;
    S.stats.bloodArmor++;
    maybeCopySkill(target, "bloodArmor");
    sfx("bloodArmor");
    S.shake = Math.max(S.shake, 6);
    addParticles(target.x, target.y, 36, "#dc2626", 280, 0.65, 5);
    addParticles(target.x, target.y, 18, "#7f1d1d", 190, 0.55, 4.5);
    if (!S.headless) S.waves.push({ x:target.x, y:target.y, r:12, maxR:104, life:0.45, maxLife:0.45, color:"#dc2626" });
    addText(target.x, target.y - target.r - 14, "减伤", "#f87171", 17);
    heal(target, 10);
  }
  /* 石流咒力过载：血量低于 50% 触发（一次）：前 3 秒伤害 +50%、每秒掉 5 血，
     3 秒结束后技能 CD 永久 -1 秒（见 hookOverload）；头发激光自此宽度翻倍 */
  if (!target.isClone && target.type === "ishigori" && target.hp > 0 &&
      hpBelow(target, 0.5) && !target.overloadUsed){
    target.overloadUsed = true;
    target.overloadUntil = S.time + 3;
    target.overloadCdPending = true;
    target.skillCdCut = 1; /* 咒力过载减少 1 秒 CD 只持续这 3 秒，结束后恢复原值 */
    target.hairT = Math.max(0, target.hairT - 1);
    S.stats.overloadCdCut++;
    target.overloadAcc = 0;
    target.cannonUpgraded = true;
    S.stats.overload++;
    maybeCopySkill(target, "overload");
    sfx("overload");
    S.shake = Math.max(S.shake, 6);
    addParticles(target.x, target.y, 38, "#e5e7eb", 290, 0.65, 5);
    addParticles(target.x, target.y, 20, "#6b7280", 200, 0.55, 4.5);
    if (!S.headless) S.waves.push({ x:target.x, y:target.y, r:12, maxR:108, life:0.45, maxLife:0.45, color:"#9ca3af" });
  }
  /* 漏壶盖棺铁围山：血量低于 30% 展开领域 3 秒（一次，领域不可复制） */
  if (!target.isClone && target.type === "jogo" && target.hp > 0 &&
      hpBelow(target, 0.3) && !target.jogoDomainUsed){
    target.jogoDomainUsed = true;
    target.jogoDomainUntil = S.time + 3;
    S.stats.jogoDomain++;
    sfx("jogoDomain");
    S.shake = Math.max(S.shake, 8);
    addParticles(target.x, target.y, 44, "#f97316", 300, 0.7, 5.5);
    addParticles(target.x, target.y, 24, "#dc2626", 210, 0.6, 4.5);
    if (!S.headless) S.waves.push({ x:target.x, y:target.y, r:14, maxR:150, life:0.55, maxLife:0.55, color:"#f97316" });
  }
  /* 钉崎发簪：血量低于 40% 射发簪钉住对方 1 秒，之后 4 秒钉子引爆伤害翻倍（一次） */
  if (!target.isClone && target.type === "nobara" && target.hp > 0 &&
      hpBelow(target, 0.4) && !target.hairpinUsed){
    target.hairpinUsed = true;
    target.nailBuffUntil = S.time + 4;
    S.stats.hairpin++;
    maybeCopySkill(target, "hairpin");
    var hpFoe = foeOf(target);
    sfx("hairpin");
    if (hpFoe.alive){
      S.slashFx.push({ x:hpFoe.x, y:hpFoe.y,
        ang:Math.atan2(hpFoe.y - target.y, hpFoe.x - target.x),
        t:0.3, maxT:0.3, color:"#d6a94f", len:120 });
      addParticles(hpFoe.x, hpFoe.y, 20, "#d6a94f", 220, 0.45, 4);
      var hpImmune = controlImmune(hpFoe);
      var hpDealt = dealDamage(hpFoe, 2, target, { skill:true, noCount:true, color:"#d6a94f" });
      if (hpDealt > 0 && S.phase === "fight" && hpFoe.alive){
        if (hpImmune) showImmune(hpFoe); else applyRoot(hpFoe, 1); /* 发簪禁锢 1 秒：无法移动、可以放技能 */
      }
    }
    if (S.phase !== "fight") return amount;
  }
  /* 新宿五条无限制茈：苍+赫命中满 15 次后待命，血量一旦跌破最大生命 30% 立刻触发，整场一次
     （正好 30% 不触发；一击直接致命则不触发，不带保命，见 maybeStartUnlimitedMura） */
  if (!target.isClone && target.type === "gojoShinjuku" && target.hp > 0)
    maybeStartUnlimitedMura(target);
  /* 十影宿球空间斩：血量掉到最大生命 5% 或以下自动释放并抵挡所有技能伤害 1 秒
     （不管有没有叠满 100 层，伤害 = 当前层数×0.5%敌方最大生命值，整场一次、触发后清零，见 checkTenSpaceLowHp）；
     致命一击已在上方留 1 血，同样释放 */
  if (!target.isClone && target.type === "sukunaTen" && target.hp > 0)
    checkTenSpaceLowHp(target);
  /* 真希&真依：任一姐妹倒下都触发天与咒缚（真希先倒下由真依抵挡代死） */
  if (target.hp <= 0 && target.type === "makimai" && handleTwinFatal(target)){
    return amount; /* 真依抵挡：真希满血觉醒，本次致命伤害不判负 */
  }
  if (target.hp <= 0){
    target.hp = 0; target.alive = false;
    if (target.isClone) sfx("pop", 0.8);
    if (target.isCurse && !target.isHyakki){
      var curseOwner = ownerMainOf(target);
      if (curseOwner && curseOwner.alive && S.phase === "fight") heal(curseOwner, 2);
    }
    addParticles(target.x, target.y, target.isClone ? 14 : 46, target.def.dot, 260, 0.9, 5);
    addParticles(target.x, target.y, target.isClone ? 6 : 24, "#ffffff", 190, 0.7, 4);
    if (!S.headless) S.waves.push({ x:target.x, y:target.y, r:10, maxR:target.isClone?50:120,
      life:0.55, maxLife:0.55, color:target.def.dot });
    /* 真人分身死亡爆炸（被吸收消失不算死亡，不触发；见吸收结算直接置 alive=false） */
    if (target.isClone && target.type === "mahito" && !target.isCurse && !target.isShikigami)
      explodeMahitoClone(target);
    /* 黑白双犬一只阵亡：另一只变成玉犬（30% 最大生命回满、咬 2%、移速 +30%） */
    if (target.isClone && target.isShikigami)
      mergeMegumiDog(target);
    if (!target.isClone){
      sfx("explode");
      /* 伏黑倒下但魔虚罗还没出场：哪怕致命一击直接打穿 15% 血量，
         魔虚罗照样降临续战（魔虚罗活着就不算输） */
      if (target.type === "megumi" && !target.mahoragaSummoned)
        summonMahoraga(target);
      if (targetOfSide(target.side)){
        /* 该方还有活着的主球（新宿队伍未全灭），或魔虚罗/真人分身续战：游戏不结束 */
        if (target.type === "mahito" && !mainsOfSide(target.side).some(function(m){ return m.alive; })){
          S.stats.mahitoContinue++;
          /* 本体已倒下，正在被吸收的分身取消吸收、恢复体型作为主体续战 */
          S.clones.forEach(function(c){
            if (c.alive && c.side === target.side && c.absorbing){
              c.absorbing = false; applyCloneTier(c);
            }
          });
          target.absorbTarget = null;
          addText(target.x, target.y - target.r - 18, "分身续战!", "#c7d2fe", 19);
        } else if (!mainsOfSide(target.side).some(function(m){ return m.alive; })) S.stats.mahoragaContinue++;
      } else {
        S.winner = targetOfSide(1 - target.side) ? 1 - target.side : -2;
        S.phase = "ended";
      }
    } else if (target.isMahoraga ||
               (target.type === "mahito" && !target.isCurse && !target.isShikigami)){
      /* 魔虚罗/最后一个真人分身倒下且该方主球全倒下：该方落败
         （真人须本体与所有分身全部死亡才输；新宿队伍还有人活着就不算输） */
      if (S.phase === "fight" &&
          !mainsOfSide(target.side).some(function(m){ return m.alive; }) &&
          !targetOfSide(target.side)){
        sfx("explode");
        S.winner = targetOfSide(1 - target.side) ? 1 - target.side : -2;
        S.phase = "ended";
      }
    }
  }
  return amount;
}
/* 回血飘字（直接加血点共用）：绿色 +N、21 号，与 heal() 一致，只管显示、不改回血量。
   每次回血立刻飘一个数字，不累计、不节流（高频小额回血每下都飘）；
   不足 1 点的显示一位小数，不飘 +0。 */
function showHealText(ball, amount){
  if (!ball || !ball.alive || !(amount > 0)) return;
  var shown = amount >= 0.95 ? Math.round(amount)
                             : Math.max(0.1, Math.round(amount * 10) / 10);
  addText(ball.x, ball.y - ball.r - 4, "+" + shown, "#4ade80", 21);
}
function heal(ball, amount, opts){
  if (!ball.alive) return 0;
  /* 死灭回游：所有人的回血技能回血翻倍；楼补给传 noCullingDouble 排除 */
  if (!(opts && opts.noCullingDouble)) amount *= cullingHealMul();
  var real = Math.min(amount, ball.maxHp - ball.hp);
  if (real <= 0) return 0;
  ball.hp += real;
  sfx("heal", 0.85);
  addText(ball.x, ball.y - ball.r - 4, "+" + Math.round(real), "#4ade80", 21);
  addParticles(ball.x, ball.y, 12, "#4ade80", 100, 0.55, 3.5);
  return real;
}

/* 旧名保留：定格/冰冻 = 3 级眩晕（实现见 05-state applyStun） */
function applyFreeze(target, dur){ return applyStun(target, dur); }
function isSukunaType(type){
  return type === "sukuna" || type === "sukunaTrue" || type === "sukunaTen";
}
/* 火焰箭灼烧（所有地图）：8 秒、每秒 1 点，重复命中刷新持续时间、不叠加每秒伤害。
   只有普通宿球本人射出的火焰箭带一次联动触发（三道高速斩击）；
   原身与十影没有这个联动，他们的火焰箭只造成灼烧、不带联动触发；
   乙骨复制火焰箭与乌鹭反弹火焰箭同样造成灼烧，但不带联动触发。
   结算在 11-update tickDots：命中后每满 1 秒扣 1 点，共 8 跳。 */
function applyArrowBurn(target, proj){
  if (!target || !proj || !proj.source) return;
  var dur = tuneOf(proj.source.def, "burnDur", 8);
  var wasBurning = S.time < (target.sukunaBurnUntil || 0);
  target.sukunaBurnUntil = S.time + dur;
  if (!wasBurning || !target.sukunaBurnNextTick ||
      target.sukunaBurnNextTick > target.sukunaBurnUntil)
    target.sukunaBurnNextTick = S.time + 1;
  var ownSukunaArrow = isSukunaType(proj.source.type) && !proj.copied && !proj.reflected;
  if (!wasBurning || ownSukunaArrow){
    target.sukunaBurnSource = proj.source;
    target.sukunaBurnSlashReady = ownSukunaArrow && proj.source.type === "sukuna";
  }
}
/* 无为转变：每次命中让敌方随机变大或变小 5%，并随机加速或减速 5%
   （加速最高 +20%、减速最高 -80%；15 层直哉/强化花御免疫移速变化，体型照常随机变化） */
function applyTransform(target){
  target.transformStacks++;
  if (!controlImmune(target)){
    target.transformSpeedMul = clamp((target.transformSpeedMul || 1) * (rng() < 0.5 ? 1.05 : 0.95), 0.2, 1.2);
  } else showImmune(target);
  target.scale = clamp(target.scale * (rng() < 0.5 ? 1.05 : 0.95), 0.45, 8);
  target.r = clamp(target.baseR * target.scale, 5, 150);
  target.x = clamp(target.x, target.r, ARENA - target.r);
  target.y = clamp(target.y, target.r, ARENA - target.r);
  target.distort = 0.35;
  sfx("transform", 0.75);
  S.stats.transform++;
  addParticles(target.x, target.y, 7, "#a5b4fc", 120, 0.4, 3);
}
