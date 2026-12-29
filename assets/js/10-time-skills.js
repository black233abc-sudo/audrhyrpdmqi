"use strict";
/* 时间触发技能：每个角色一个 timeSkill_<id> hook，runTimeSkills 按原顺序调用。改某人的 CD/触发条件只改他的 hook。 */
/* 新宿五条领域结束结算 */
function hookShinjukuDomainEnd(b, foe, dt, act){
  /* 新宿五条领域结束：回复相当于领域里打出伤害 50% 的血量 */
  if (b.type === "gojoShinjuku" && b.shinjukuDomainActive && S.time >= b.shinjukuDomainUntil){
    b.shinjukuDomainActive = false;
    b.shinjukuDomainCdUntil = b.shinjukuDomainUntil + skillCdOf(b, 1.5); /* 领域内置 1.5 秒 CD：结束后 1.5 秒才重新叠领域层数 */
    b.muraHits = 0;
    var domainHealAmt = (b.shinjukuDomainDmg || 0) * 0.5;
    b.shinjukuDomainDmg = 0;
    if (domainHealAmt > 0 && b.hp < b.maxHp){
      S.stats.shinjukuDomainHeal += Math.min(domainHealAmt * cullingHealMul(), b.maxHp - b.hp);
      addText(b.x, b.y - b.r - 30, "领域回复", "#d8b4fe", 17);
      heal(b, domainHealAmt);
    }
  }
  return true;
}

/* 通用计时衰减（闪白/碰撞冷却/撞击计数冷却等） */
function hookGenericDecay(b, foe, dt, act){
  b.flash = Math.max(0, b.flash - dt);
  b.distort = Math.max(0, b.distort - dt);
  b.collisionCd = Math.max(0, b.collisionCd - dt);
  b.stackCd = Math.max(0, b.stackCd - dt);
  b.tojiCollCd = Math.max(0, (b.tojiCollCd || 0) - dt);
  b.makiCollCd = Math.max(0, (b.makiCollCd || 0) - dt);
  b.nanamiCollCd = Math.max(0, (b.nanamiCollCd || 0) - dt);
  b.uroNetCutCd = Math.max(0, (b.uroNetCutCd || 0) - dt);
  b.nobaraCollCd = Math.max(0, (b.nobaraCollCd || 0) - dt);
  b.yujiCollCd = Math.max(0, (b.yujiCollCd || 0) - dt);
  b.yujiDashInnerCd = Math.max(0, (b.yujiDashInnerCd || 0) - dt);
  b.tojiStabInnerCd = Math.max(0, (b.tojiStabInnerCd || 0) - dt);
  b.absorbCd = Math.max(0, b.absorbCd - dt);
  if (b.stabT > 0) b.stabT -= dt;
  if (b.dashT > 0 && b.type !== "toji" && b.type !== "kashimo")
    b.dashT -= dt;
  if (b.dashHitReady && b.dashT <= 0) b.dashHitReady = false; /* 冲刺没撞上则强化消失 */
  if (b.twinDashReady && S.time > b.twinDashUntil) b.twinDashReady = false; /* 真希冲刺没撞上则消失 */
  return true;
}

/* 复制魔虚罗冲刺砍击命中判定 */
function hookMahoDashHit(b, foe, dt, act){
  /* 复制魔虚罗冲刺砍击（乙骨本人冲刺）：撞上砍 10 点。
     本体不在冲刺距离（760×0.45=342）内、召唤物在内时改砍最近的召唤物 */
  if (!b.isClone && S.time < b.mahoDashUntil && !b.mahoDashHit && foe.alive)
    foe = attackTargetOf(b, 342);
  if (!b.isClone && S.time < b.mahoDashUntil && !b.mahoDashHit && foe.alive &&
      Math.hypot(foe.x - b.x, foe.y - b.y) < foe.r + b.r + 20){
    b.mahoDashHit = true; b.mahoDashUntil = 0; b.dashT = 0;
    S.stats.mahoragaDashHit++;
    sfx("slash", 1.25);
    S.slashFx.push({ x:foe.x, y:foe.y, ang:Math.atan2(foe.y-b.y, foe.x-b.x) + 0.7,
      t:0.32, maxT:0.32, color:"#fbbf24", len:170 });
    addParticles(foe.x, foe.y, 28, "#fbbf24", 300, 0.55, 5);
    dealDamage(foe, tuneOf(b.def, "mahoDashDmg", 10), b, { skill:true, noCount:true, summonAtk:true, bonus:b.mahoDashBonus, color:"#fbbf24", big:true }); /* 复制魔虚罗冲刺砍击 10 点 + 召唤物基础伤害 1 点 */
    if (S.phase !== "fight") return false;
  }
  return true;
}

/* 五条 / 新宿五条：屏障刷新、苍、赫、茈蓄力 */
function timeSkill_gojo(b, foe, dt, act){
  if (b.type === "gojo" || b.type === "gojoShinjuku"){
    var isShinjuku = b.type === "gojoShinjuku";
    if (!b.barrier){
      b.barrierT -= dt;
      if (b.barrierT <= 0){
        b.barrier = true;
        b.enhancedHit = true; /* 刷新无下限时获得一次强化普攻（不叠加） */
        S.stats.barrierRefresh++;
        sfx("barrierUp", 0.8); sfx("ao", 0.45);
        addParticles(b.x, b.y, 16, "#67e8f9", 150, 0.45, 3.5);
        addParticles(b.x, b.y, 10, "#2563eb", 110, 0.5, 3.5);
        var nextEnhancedBf = isShinjuku && (b.shinjukuEnhancedCount || 0) % 2 === 1; /* 新宿五条每第 2 次强化普攻附带黑闪 */
        addText(b.x, b.y - b.r - 16, nextEnhancedBf ? "强化普攻·黑闪" : "强化普攻", nextEnhancedBf ? "#f87171" : "#7dd3fc", 16);
      }
    }
    if (act && canUseSkills(b) && b.ultWindup <= 0){
      var maxAoHolding = isShinjuku && S.time < (b.shinjukuMaxAoUntil || 0); /* 最大苍旋转 2 秒内苍 CD 不计时，旋转结束才开始读 CD；命中减 CD/领域刷新只改剩余值，不能提前释放下一发苍 */
      if (!maxAoHolding && tickTimer(b, "aoT", dt, b.def.tune.aoCd)){ /* 苍 CD：新宿 2 秒 / 普通五条 2.2 秒，任意距离索敌 */
        S.stats.ao++; if (isShinjuku) S.stats.shinjukuAo++;
        foe.aoDamaged = false; /* 每发苍重置防重复标记，每发都能结算撞击伤害 */
        b.aoCount = (b.aoCount || 0) + 1;
        var orbitAo = isShinjuku && b.aoCount % 2 === 0; /* 每隔一次苍：第 1 次普通苍、第 2 次最大苍，交替释放 */
        if (isShinjuku){ /* 每释放一次苍，茈伤害 +3，无上限（最大苍同样计数） */
          b.shinjukuMuraBonus = (b.shinjukuMuraBonus || 0) + tuneOf(b.def, "muraBonusPerCast", 3);
          S.stats.shinjukuMuraBonusMax = Math.max(S.stats.shinjukuMuraBonusMax, b.shinjukuMuraBonus);
        }
        maybeCopySkill(b, "ao", isShinjuku ? b.def.tune.aoDmg : null, orbitAo ? 1 : 0);
        if (orbitAo){
          /* 最大苍：苍在离自身 150 处绕自身旋转 2 秒，体型为原来的七成、绕圈速度放慢并带蓝色拖尾，吸附加强，
             靠近的对手会被吸住跟着一起旋转；吸住结算 9 血，攒层、回血、减 CD 与普通苍一致。
             旋转期间苍 CD 不计时（shinjukuMaxAoUntil），2 秒结束后才开始读苍 CD。 */
          S.stats.shinjukuOrbitAo++;
          var orbitRadius = tuneOf(b.def, "orbitAoRadius", 150);
          var orbitDur = tuneOf(b.def, "orbitAoDur", 2);
          b.shinjukuMaxAoUntil = S.time + orbitDur;
          var orbitA = Math.atan2(foe.y - b.y, foe.x - b.x); /* 起始位置朝向敌方一侧 */
          S.vortexes.push({
            x: clamp(b.x + Math.cos(orbitA)*orbitRadius, 36, ARENA-36),
            y: clamp(b.y + Math.sin(orbitA)*orbitRadius, 36, ARENA-36),
            t: orbitDur, owner: b.side, source: b,
            shinjuku: true, dmgTotal: b.def.tune.aoDmg, credited: false,
            orbit: true, maxAo: true, orbitAngle: orbitA, orbitRadius: orbitRadius,
            orbitSpeed: tuneOf(b.def, "orbitAoSpeed", 2.9),
            orbitRange: tuneOf(b.def, "orbitAoRange", 300),
            pull: tuneOf(b.def, "orbitAoPull", 3200),
            pullCap: tuneOf(b.def, "orbitAoPullCap", 900),
            captureRadius: tuneOf(b.def, "orbitAoCaptureRadius", 128),
            captured: null, releasedUid: 0, trail: []
          });
          addText(b.x, b.y - b.r - 18, "最大苍", "#38bdf8", 19);
          sfx("ao");
          addParticles(b.x, b.y, 26, "#38bdf8", 240, 0.55, 5);
          addParticles(b.x, b.y, 18, "#2563eb", 190, 0.5, 4.5);
          if (!S.headless)
            S.waves.push({ x:b.x, y:b.y, r:12, maxR:orbitRadius + 34, life:0.45, maxLife:0.45, color:"#0ea5e9" });
        } else {
          var va = rand(0, Math.PI*2), vd = rand(18, 52); /* 苍落点更贴对方，远程也能吸住 */
          S.vortexes.push({
            x: clamp(foe.x + Math.cos(va)*vd, 40, ARENA-40),
            y: clamp(foe.y + Math.sin(va)*vd, 40, ARENA-40),
            t: 1, owner: b.side, source: b,
            shinjuku: isShinjuku, dmgTotal: b.def.tune.aoDmg, credited: false,
            /* 新宿普通苍吸力加强：范围 300、拉力 2400、吸附速度上限 780（普通五条不变） */
            range: isShinjuku ? tuneOf(b.def, "aoRange", 300) : 247,
            pull: isShinjuku ? tuneOf(b.def, "aoPull", 2400) : 1500,
            pullCap: isShinjuku ? tuneOf(b.def, "aoPullCap", 780) : 560
          });
          sfx("ao");
          if (isShinjuku && !S.headless){
            addParticles(foe.x, foe.y, 26, "#38bdf8", 240, 0.55, 5);
            addParticles(foe.x, foe.y, 16, "#2563eb", 180, 0.5, 4.5);
            S.waves.push({ x:foe.x, y:foe.y, r:12, maxR:104, life:0.45, maxLife:0.45, color:"#0ea5e9" });
          }
        }
      }
      if (tickTimer(b, "akaT", dt, b.def.tune.akaCd)){ /* 赫 CD：新宿 2.5 秒两种形态轮换（第 1 次发射赫、第 2 次手赫）/ 普通五条 3.5 秒 */
        S.stats.aka++; if (isShinjuku) S.stats.shinjukuAka++;
        /* 每隔一发赫，下一发变成逆转赫：第 1 发普通、第 2 发逆转，交替释放；
           普通五条叫反转术式·赫（发射版）；新宿五条第 2 发即手赫，为咒术逆转·手赫，命中额外回 10 点血量 */
        b.akaCount = (b.akaCount || 0) + 1;
        var reverseAka = b.akaCount % 2 === 0;
        var handAka = isShinjuku && reverseAka; /* 新宿赫轮换：奇数次发射赫、偶数次手赫 */
        if (isShinjuku){ /* 每释放一次赫，茈伤害 +3，无上限（手赫/咒术逆转赫同样计数） */
          b.shinjukuMuraBonus = (b.shinjukuMuraBonus || 0) + tuneOf(b.def, "muraBonusPerCast", 3);
          S.stats.shinjukuMuraBonusMax = Math.max(S.stats.shinjukuMuraBonusMax, b.shinjukuMuraBonus);
        }
        if (handAka){
          /* 手赫：红色圆圈包裹自身，0.2 秒后扩大一点爆炸；敌方被最大苍吸住则必定炸到，
             12 伤害并击退弹开到对侧（撞墙追加 6 血），命中额外回 10 血（咒术逆转） */
          maybeCopySkill(b, "aka", b.def.tune.akaDmg, 5); /* 复制标记 extra：5 手赫（咒术逆转） */
          S.stats.akaReverse++; S.stats.shinjukuReverseAka++; sfx("heal", 0.8);
          if (!startHandAka(b, true, false)) return false;
        } else {
          var akaProj = fireProjectile(b, "aka", aimAngle(b, foe, b.def.tune.akaSpeed), b.def.tune.akaSpeed, b.def.tune.akaDmg, b.def.tune.akaRadius, null, reverseAka && isShinjuku ? 3 : (reverseAka ? 1 : (isShinjuku ? 2 : 0))); /* 复制标记 extra：1 反转术式赫 / 2 新宿发射赫 / 3 新宿咒术逆转赫（保留） */
          if (reverseAka && akaProj){
            akaProj.reverseAka = true;
            S.stats.akaReverse++;
            if (isShinjuku) S.stats.shinjukuReverseAka++;
            addText(b.x, b.y - b.r - 18, isShinjuku ? "咒术逆转·赫" : "反转术式·赫", "#f87171", 17);
            addParticles(b.x, b.y, 24, "#ef4444", 240, 0.5, 4.5);
            sfx("heal", 0.8);
          }
          sfx("akaCast");
          if (isShinjuku) addParticles(b.x, b.y, 24, "#ef4444", 260, 0.5, 5);
        }
      }
      if (isShinjuku && tickTimer(b, "shinjukuMeleeAkaT", dt, tuneOf(b.def, "akaMeleeCd", 3))){
        /* 近战赫：每 3 秒触发判定一次（开局 1.5 秒首次判定，避开与苍的相位锁定），
           只有判定瞬间普通苍把敌人吸住时才瞬移到敌方身后释放近战赫，最大苍吸住时不触发；
           判定未触发则等下一次 3 秒判定。近战赫 CD 3 秒，同样受苍命中的减 CD 效果。 */
        var holdingVortex = shinjukuOrdinaryAoHolding(b, foe);
        if (holdingVortex){
          S.stats.aka++; S.stats.shinjukuAka++;
          b.shinjukuMeleeAkaCount = (b.shinjukuMeleeAkaCount || 0) + 1;
          var meleeReverse = b.shinjukuMeleeAkaCount % 2 === 0; /* 近战赫每第 2 发为咒术逆转·近战赫 */
          b.shinjukuMuraBonus = (b.shinjukuMuraBonus || 0) + tuneOf(b.def, "muraBonusPerCast", 3); /* 每释放一次近战赫，茈伤害 +3 */
          S.stats.shinjukuMuraBonusMax = Math.max(S.stats.shinjukuMuraBonusMax, b.shinjukuMuraBonus);
          maybeCopySkill(b, "aka", b.def.tune.akaDmg, meleeReverse ? 7 : 6); /* 复制标记 extra：6 近战赫 / 7 咒术逆转·近战赫 */
          if (meleeReverse){ S.stats.akaReverse++; S.stats.shinjukuReverseAka++; sfx("heal", 0.8); }
          if (!castShinjukuMeleeAka(b, foe, holdingVortex, meleeReverse)) return false;
        }
      }
    }
    if (b.ultWindup > 0 && canUseSkills(b)){
      b.ultWindup -= dt;
      /* 茈蓄力：紫色粒子向球身汇聚 */
      if (!S.headless){
        var cga = rng()*Math.PI*2, cgr = b.r + rand(26, 58);
        S.particles.push({ x:b.x + Math.cos(cga)*cgr, y:b.y + Math.sin(cga)*cgr,
          vx:-Math.cos(cga)*190, vy:-Math.sin(cga)*190,
          life:0.32, maxLife:0.32,
          color:rng() < 0.5 ? "#c084fc" : "#e9d5ff", size:rand(3, 5.5) });
      }
      if (b.ultWindup <= 0){
        b.energy = 0; S.stats.murasaki++;
        if (isShinjuku) S.stats.shinjukuMura++;
        sfx("murasakiCast");
        var muraHuge = isShinjuku && b.shinjukuDomainUsed; /* 领域后强化茈范围巨大、基础 20 伤害，可以穿透敌方，路径上敌人每人只结算一次，命中墙壁就消失、不弹墙 */
        var muraDmgNow = (muraHuge ? b.def.tune.muraHugeDmg : b.def.tune.muraDmg) +
          (isShinjuku ? (b.shinjukuMuraBonus || 0) : 0); /* 苍/赫每释放一次茈伤害 +3、无上限：普通茈、强化茈都吃加成，领域茈在加成后乘 1.5；无限制茈在 07-skills-a 按敌方最大生命 20%+同一加成快照结算 */
        var muraSizeMul = isShinjuku ? bossSkillSizeMul(b) : 1; /* 新宿五条当 Boss 时茈尺寸×3（普通/强化/领域茈都算，伤害、CD 不变） */
        var muraProj = fireProjectile(b, "murasaki", aimAngle(b, foe, b.def.tune.muraSpeed), b.def.tune.muraSpeed,
          muraDmgNow, (muraHuge ? b.def.tune.muraHugeRadius : b.def.tune.muraRadius) * muraSizeMul); /* 普通五条茈伤害 20 */
        if (muraProj && muraSizeMul > 1) muraProj.sizeMul = muraSizeMul; /* 绘制拖尾同步放大 */
        if (muraProj && (b.gojoMuraPctStacks || 0) > 0){
          /* 苍/赫命中配对永久叠层（普通/新宿五条、所有地图）：茈附加层数×1%敌方最大生命
             （打出时快照、不消耗层数；新宿普通茈/强化茈/领域茈都吃，领域 +50% 只乘
             基础+释放加成、百分比附加不乘；无限制茈同样吃，见 startUnlimitedMura） */
          muraProj.gojoMuraPct = b.gojoMuraPctStacks * 0.01;
          addText(b.x, b.y - b.r - 34, "茈·附加" + b.gojoMuraPctStacks + "%最大生命", "#d8b4fe", 16);
        }
        if (isShinjuku && muraProj && b.shinjukuDomainActive && S.time < b.shinjukuDomainUntil){
          /* 无量空处领域中打出的茈伤害 +50%（基础伤害加苍/赫叠加加成后乘 1.5）；
             以打出时是否在领域内为准，飞出领域/领域结束仍按增伤结算；
             乙骨复制储存的是基础伤害，复制茈不带领域增伤。 */
          muraProj.dmg *= tuneOf(b.def, "muraDomainMul", 1.5);
          muraProj.domainBoost = true;
          S.stats.shinjukuMuraDomain++;
          addText(b.x, b.y - b.r - 20, "领域茈·伤害+50%", "#d8b4fe", 17);
          addParticles(b.x, b.y, 30, "#a855f7", 320, 0.6, 5.5);
        }
        if (muraHuge && muraProj){ muraProj.life = 4; muraProj.huge = true; muraProj.hitTimes = {}; S.stats.shinjukuMuraHuge++;
          /* 不设 bounce：命中墙壁就消失，不弹墙；出生点先夹进场内，避免贴墙发射时边缘碰墙刚出生就消失 */
          muraProj.x = clamp(muraProj.x, muraProj.r, ARENA - muraProj.r);
          muraProj.y = clamp(muraProj.y, muraProj.r, ARENA - muraProj.r); }
        S.shake = Math.max(S.shake, isShinjuku ? 11 : 7);
        addParticles(b.x, b.y, isShinjuku ? 78 : 48, "#c084fc", 340, 0.75, 5.5);
        addParticles(b.x, b.y, isShinjuku ? 42 : 26, "#e9d5ff", 240, 0.6, 4.5);
        addParticles(b.x, b.y, isShinjuku ? 30 : 16, "#7c3aed", 400, 0.55, 5);
        if (!S.headless){
          S.waves.push({ x:b.x, y:b.y, r:12, maxR:isShinjuku ? 168*muraSizeMul : 96,
            life:0.5, maxLife:0.5, color:"#a855f7" });
          if (isShinjuku) S.waves.push({ x:b.x, y:b.y, r:8, maxR:112*muraSizeMul,
            life:0.42, maxLife:0.42, color:"#e9d5ff" });
        }
      }
    }
  }
  return true;
}

/* 宿球：解、火焰箭、御厨子蓄力 */
function timeSkill_sukuna(b, foe, dt, act){
  if (b.type === "sukuna"){
    if (act && canUseSkills(b) && b.domainWindup <= 0 && b.domainT <= 0){
      /* 死灭回游：普通宿球解射程上限 800，超出打不出去、CD 停住等进入射程再触发（不计连空）。
         本体超出 800、召唤物在 800 内时解改斩最近的召唤物；必中解保持只打本体，
         本体不在 800 内时必中解照常停住等本体进入射程。 */
      var kaiTarget = b.kaiGuaranteed ? foe : attackTargetOf(b, kaiRangeOf(b));
      if (cullingKaiInRange(b, kaiTarget) && tickTimer(b, "kaiT", dt, b.sukunaKaiCd)){ S.stats.kai++; /* 解 CD：原始 2 秒，每命中一次 -0.1 秒、最多减到 0.7 秒 */
        maybeCopySkill(b, "kai");
        if (b.kaiGuaranteed){
          /* 解连续两次没有命中：这一发没有前摇、必中（t:0 当帧结算，落点锁定敌方当前位置） */
          b.kaiGuaranteed = false; b.kaiMissStreak = 0;
          S.stats.kaiGuaranteed++;
          addText(b.x, b.y - b.r - 20, "解·必中", "#fda4af", 18);
          addParticles(b.x, b.y, 22, "#f472b6", 240, 0.45, 4);
          S.slashWarns.push({ x:foe.x, y:foe.y, ang:rand(0, Math.PI), t:0, owner:b.side, source:b, foe:foe, guaranteed:true });
        } else {
          S.slashWarns.push({ x:kaiTarget.x, y:kaiTarget.y, ang:rand(0, Math.PI), t:0.2, owner:b.side, source:b, foe:kaiTarget });
        }
      }
      if (tickTimer(b, "arrowT", dt, b.def.tune.arrowCd)){ S.stats.arrow++; /* 火焰箭 CD 4 秒 */
        fireProjectile(b, "arrow", aimAngle(b, foe, b.def.tune.arrowSpeed), b.def.tune.arrowSpeed, b.def.tune.arrowDmg, b.def.tune.arrowRadius);
        sfx("arrowCast");
      }
    }
    if (b.domainWindup > 0 && act && canUseSkills(b)){
      b.domainWindup -= dt;
      if (b.domainWindup <= 0){
        b.energy = 0; b.domainT = b.def.tune.domainDur; b.domainTick = 0; b.domainHits = 0; b.domainKaiCdHits = 0; b.domainArrowCdCutUsed = 0; S.stats.domain++; /* 御厨子：持续 2 秒，15 斩、期间 30% 减伤；领域斩击算解减 CD，每场最多触发 4 次，减火焰箭 CD 每场总共最多 0.2 秒 */
        maybeCopySkill(b, "domainSukuna");
        sfx("domain");
        S.shake = Math.max(S.shake, 6);
      }
    }
  }
  return true;
}

/* 原身宿球：远程解、开、捌（每命中 2 次）、零解（每 3 秒） */
function timeSkill_sukunaTrue(b, foe, dt, act){
  if (b.type === "sukunaTrue"){
    if (act && canUseSkills(b) && b.domainT <= 0){
      /* 死灭回游：原身解同样射程上限 600，超出打不出去、CD 停住等进入射程；
         本体超出 600、召唤物在 600 内时解改斩最近的召唤物 */
      var trueKaiTarget = attackTargetOf(b, kaiRangeOf(b));
      if (cullingKaiInRange(b, trueKaiTarget) && tickTimer(b, "kaiT", dt, b.kaiCdCur)){ S.stats.trueKai++; /* 远程解 CD 1 秒起，斩中递减至 0.2 秒 */
        maybeCopySkill(b, "kaiTrue", b.kaiDmg, b.kaiCdCur);
        /* 前摇（预警线）回调到 0.2 秒（原 CD 满层后 0.1 秒） */
        S.slashWarns.push({ x:trueKaiTarget.x, y:trueKaiTarget.y, ang:rand(0, Math.PI),
                            t: 0.2, owner:b.side, source:b, foe:trueKaiTarget,
                            trueKai:true, dmg:b.kaiDmg });
      }
      if (tickTimer(b, "arrowT", dt, b.def.tune.arrowCd)){ S.stats.trueArrow++; /* 开：每 4 秒火焰箭 15 点带灼烧 */
        fireProjectile(b, "arrow", aimAngle(b, foe, b.def.tune.arrowSpeed), b.def.tune.arrowSpeed, b.def.tune.arrowDmg, b.def.tune.arrowRadius);
        sfx("arrowCast");
        addText(b.x, b.y - b.r - 18, "开", "#fb923c", 18);
        addParticles(b.x, b.y, 34, "#f97316", 300, 0.6, 5.5);
        addParticles(b.x, b.y, 18, "#fbbf24", 220, 0.5, 4.5);
        if (!S.headless) S.waves.push({ x:b.x, y:b.y, r:12, maxR:96, life:0.42, maxLife:0.42, color:"#f97316" });
      }
    }
    /* 捌：每命中敌方 2 次触发（计数见 registerTrueHitForHachi / creditZeroKaiHit），
       能放技能时冲刺四连斩；零解连斩期间先排队，等零解结束再释放，不打断零解 */
    if (b.trueHachiPending && act && canUseSkills(b) && foe.alive && S.time >= (b.zeroKaiUntil || 0)){
      b.trueHachiPending = false;
      startTrueHachi(b, foe);
      if (S.phase !== "fight") return false;
    }
    /* 零解：每 3 秒瞬移至敌方身旁禁锢 1 秒并黑红连斩（被控期间计时暂停） */
    if (act && canUseSkills(b) && foe.alive){
      if (tickTimer(b, "zeroKaiT", dt, tuneOf(b.def, "zeroCd", 3))){
        startZeroKai(b, foe);
        if (S.phase !== "fight") return false;
      }
    }
  }
  return true;
}

/* 领域斩击（宿球御厨子 / 原身伏魔御厨子共用） */
function hookDomain(b, foe, dt, act){
  if (b.domainT > 0){
      var isTrueDomain = b.domainKind === "true";
      var isTenDomain = b.domainKind === "ten"; /* 十影领域：同原身 1.5 秒 15 斩 x 2，每斩命中回 2 血 */
      b.domainT -= dt;
      b.domainTick -= dt;
      if (b.domainTick <= 0 && b.domainHits < tuneOf(b.def, "domainSlashes", 15)){
        b.domainTick += tuneOf(b.def, "domainDur", isTrueDomain ? 1.5 : 2) / tuneOf(b.def, "domainSlashes", 15); b.domainHits++; S.stats.domainSlash++; /* 累加计时保证斩数打满 */
        /* 普通御厨子 2 秒 15 斩 x 2 点；原身伏魔御厨子 1.5 秒 15 斩 x 2 点 */
        var sa = rand(0, Math.PI);
        sfx("slash", 0.55);
        S.shake = Math.max(S.shake, 5); /* 御厨子每次斩击屏幕震动（参考鹿紫云落雷） */
        /* 领域斩击新线条：白边黑芯细直线、两端收尖（kaiLine），全图随机位置、
           长度横穿整张地图（ARENA×1.1–1.5）；伤害结算不依赖视觉位置，机制不变 */
        S.slashFx.push({ x:rand(30, ARENA-30), y:rand(30, ARENA-30),
          ang:sa, t:0.22, maxT:0.22, color:"#fca5a5", len:ARENA*rand(1.1,1.5), kaiLine:true });
        if (isTrueDomain || isTenDomain){ /* 斩击刀光雨（十影特效同原身） */
          for (var dri=0; dri<3; dri++)
            S.slashFx.push({ x:rand(30, ARENA-30), y:rand(30, ARENA-30),
              ang:rand(0, Math.PI), t:0.26, maxT:0.26,
              color:dri % 2 ? "#f8fafc" : "#f87171", len:ARENA*rand(1.1,1.5), kaiLine:true });
        }
        var domainDealt = 0, domainMainDealt = 0, domainCloneHits = 0, domainMainHits = 0; /* 普通宿球领域斩按命中目标数回血：数清这一斩打中了几个目标 */
        /* 领域必中：每一斩砍全部敌方主球（1v1 只有一个，行为不变） */
        var domainMains = enemyMains(b.side).filter(function(m){ return m.alive; });
        if (!domainMains.length && foe.alive) domainMains = [foe];
        for (var dmi=0; dmi<domainMains.length; dmi++){
          var dm = domainMains[dmi];
          if (!dm.alive) continue;
          S.slashFx.push({ x:rand(30, ARENA-30), y:rand(30, ARENA-30),
            ang:rand(0, Math.PI), t:0.24, maxT:0.24, color:"#f87171", len:ARENA*rand(1.1,1.5), kaiLine:true });
          addParticles(dm.x, dm.y, 12, "#f87171", 240, 0.4, 4);
          var dmDealt = dealDamage(dm, tuneOf(b.def, "domainSlashDmg", 2), b, { skill:true, domain:true, color:"#f87171" }); /* 领域斩击不可格挡 */
          if (dmDealt > 0){ domainMainHits++; domainMainDealt += dmDealt; domainDealt += dmDealt; }
          if (S.phase !== "fight") break;
        }
        if (domainMainDealt > 0 && b.type === "sukuna") sukunaKaiHitReduce(b, true); /* 领域斩击也算解：减解 CD（每场领域最多触发 4 次），减火焰箭 CD 每场总共最多 0.2 秒 */
        if (domainMainDealt > 0 && b.alive && S.phase === "fight"){
          if (isTrueDomain){
            healTrueSlash(b); /* 原身领域斩击命中回 1 血（领域期间另有 30% 减伤，见 dealDamage） */
            trueKaiProgress(b, true, false); /* 视为远程解：叠伤害/减 CD，领域期间不攒下一次领域 */
          } else if (isTenDomain){
            heal(b, tuneOf(b.def, "domainSlashHeal", 2)); /* 十影领域每斩命中回复 2 点（不计解命中；空间层在下方每斩叠 1 层） */
          }
          /* 普通宿球领域斩回血不在这里结：等召唤物也砍完，按这一斩命中的目标总数一起回 */
        }
        if (S.phase !== "fight"){
          /* 这一斩直接结束对局：普通宿球只打中本体这一个目标，照常回 1 血 */
          if (!isTrueDomain && !isTenDomain && domainMainDealt > 0 && b.alive) healSlash(b, 1);
          return false;
        }
        S.clones.forEach(function(c){
          if (c.alive && c.side !== b.side && c.uid !== foe.uid){
            var cdmg = dealDamage(c, tuneOf(b.def, "domainSlashDmg", 2), b, { skill:true, domain:true, color:"#f87171", quiet:true });
            if (cdmg > 0){
              domainCloneHits++;
              if (domainDealt <= 0) domainDealt = cdmg;
            }
          }
        });
        if (!isTrueDomain && !isTenDomain){
          /* 普通宿球御厨子：每道斩每打中一个目标（本体或召唤物）回 1 血，打中几个回几个、不设上限；
             死灭回游翻倍在 healSlash 里照常吃。原身/十影不走这里，回血口径不变。 */
          var domainHits = domainMainHits + domainCloneHits;
          if (domainHits > 0 && b.alive) healSlash(b, domainHits);
        } else if (domainDealt > 0 && domainMainDealt <= 0 && b.alive && S.phase === "fight"){
          /* 原身/十影领域斩只砍中召唤物也算命中回血（本体命中已回过不重复） */
          if (isTrueDomain) healTrueSlash(b);
          else heal(b, tuneOf(b.def, "domainSlashHeal", 2));
        }
        /* 十影领域斩击计入空间斩叠层：仅原身形态开启后（鄂吐与魔虚罗都阵亡、tenZeroUnlocked）
           15 次斩击每次叠 1 层；召唤物还活着时领域斩击不计入（同解口径，被挡/未命中也算斩击，
           不要求适应满；每 25 层网格斩、空间斩伤害=层数×0.5%敌方最大生命值（100 层或血量≤5% 释放）规则不变，见 addTenSpaceLayer） */
        if (isTenDomain && b.tenZeroUnlocked && b.alive && foe.alive && S.phase === "fight"){
          if (!b.tenSpaceUsed) S.stats.tenDomainSpaceLayer++;
          addTenSpaceLayer(b, foe);
          if (S.phase !== "fight") return false;
        }
        maybeBurnSlash(b, foe, domainDealt); /* 灼烧期间被领域斩击命中同样触发联动（只有普通宿球三道高速斩击，原身/十影领域不触发） */
        /* 领域斩击视为解：命中敌方本体给捌叠层，满 3 层捌照常触发；
           但领域展开期间不给领域积攒能量（sukunaGainEnergy 已拦截，且此处不调用） */
        if (domainMainDealt > 0 && b.alive && b.type === "sukuna" && S.phase === "fight"){
          if (countHit(b, "kaiHits", 3)){
            S.stats.hachi++;
            S.stats.domainHachi++;
            maybeCopySkill(b, "hachi");
            for (var dhi=0; dhi<3; dhi++)
              S.events.push({ at:S.time + 0.12 + dhi*0.16, kind:"hachi", source:b, foe:foe, idx:dhi, domainHachi:true }); /* 领域期间触发的捌：伤害减半、照常回血 */
          }
        }
      }
  }
  return true;
}

/* 真人：生分身、吸收分身回血 */
function timeSkill_mahito(b, foe, dt, act){
  if (b.type === "mahito" && act && canUseSkills(b)){
    b.spawnT -= dt;
    if (b.spawnT <= 0){
      spawnClone(b);
      b.spawnT = skillCdOf(b, b.def.tune.spawnCd); /* 本体每 4 秒生一个 2 */
    }
    /* 吸收回血：血量<=50%（270 血时为 135）时每 2 秒吸一个，优先吸收 1（同级先吸血少的） */
    if (S.time <= 150 && hpAtMost(b, b.def.tune.absorbHpFrac) && b.absorbCd <= 0 && !b.absorbTarget){ /* 150 秒后停吸收防僵局 */
      var mine = S.clones.filter(function(c){ return c.alive && c.side === b.side && !c.absorbing &&
        c.type === "mahito" && !c.isCurse && !c.isShikigami; });
      if (mine.length){
        mine.sort(function(p,q){ return ((p.cloneTier || 3) - (q.cloneTier || 3)) || (p.hp - q.hp); });
        var victim = mine[0];
        victim.absorbing = true;
        b.absorbTarget = victim;
        b.absorbCd = skillCdOf(b, b.def.tune.absorbCd); /* 吸收 CD 同样吃地图倍率（死灭回游 ×1.5，真人无专属下调） */
        sfx("absorb");
      }
    }
  }
  return true;
}

/* 鹿紫云：幻兽琥珀劈雷与冲刺（复制幻兽同样走这里） */
function timeSkill_kashimo(b, foe, dt, act){
  if (b.type === "kashimo" && b.dashT > 0) b.dashT -= dt;
  /* 幻兽琥珀目标选择（鹿紫云本人与复制幻兽的乙骨同口径）：按冲刺距离
     640×0.24≈154 判定，本体在 154 内劈雷/冲刺打本体；本体不在 154 内、
     召唤物在 154 内时改打最近的召唤物；都不在内照常劈/冲本体。 */
  if (S.time < b.beastUntil && foe && foe.alive) foe = attackTargetOf(b, 154);
  if (S.time < b.beastUntil){
    b.beastTickT -= dt;
    if (b.beastTickT <= 0 && foe.alive){
      b.beastTickT = skillCdOf(b, tuneOf(b.def, "beastTickCd", 2)); /* 幻兽琥珀每 2 秒劈雷一次（原每 1 秒） */
      S.stats.beastZap++;
      sfx("zap", 0.8);
      if (!S.headless) S.bolts.push({ x1:b.x, y1:b.y - b.r*0.6, x2:foe.x, y2:foe.y,
        t:0.18, maxT:0.18, color:"#fde047", width:3 });
      addParticles(foe.x, foe.y, 8, "#fde047", 170, 0.35, 3.5);
      dealDamage(foe, tuneOf(b.def, "beastZapDmg", 1), b, { skill:true, noCount:true, bonus:b.type === "kashimo" ? null : b.beastBonus, color:"#fde047" });
      if (S.phase !== "fight") return false;
    }
    b.beastDashT -= dt;
    if (b.beastDashT <= 0 && foe.alive && act){
      b.beastDashT = skillCdOf(b, tuneOf(b.def, "beastDashCd", 2));
      var bda = Math.atan2(foe.y - b.y, foe.x - b.x);
      b.vx = Math.cos(bda) * 640; b.vy = Math.sin(bda) * 640;
      b.dashT = 0.24;
      addParticles(b.x, b.y, 12, "#fde047", 200, 0.4, 4);
    }
  }
  return true;
}

/* 甚尔灵活化：天逆鉾每撞击三次（见 registerCollisionTrigger）或者每 3.5 秒触发，内置 1.5 秒 CD、伤害减半封技 0.5 秒；
   游云每撞击两次（命中计数，见 settleMainCollision）或者每 3 秒触发、伤害减半 */
function timeSkill_toji(b, foe, dt, act){
  if (b.type === "toji"){
    if (b.dashT > 0) b.dashT -= dt;
    if (act && canUseSkills(b) && foe.alive){
      b.stabCd -= dt;
      if (b.stabCd <= 0) b.tojiStabPending = true; /* 3.5 秒到点存一次触发（撞击存量优先记来源） */
      tryStartTojiStab(b); /* 内置 CD 好了才真正瞬移突刺，不会连续触发 */
      b.yunT -= dt;
      if (b.yunT <= 0){ /* 游云 3 秒到点触发，清掉撞击存量 */
        b.yunCount = 0;
        S.stats.tojiYunTime++;
        queueTojiYun(b, foe);
      }
    }
  }
  return true;
}

/* 夏油：咒灵球生成 */
function timeSkill_geto(b, foe, dt, act){
  if (b.type === "geto" && act && canUseSkills(b)){
    if (tickTimer(b, "orbT", dt, b.def.tune.orbCd)){ /* 咒灵球每 1.5 秒生成一个（生成时间减少 0.3 秒） */
      S.curseOrbs.push({ x:rand(42, ARENA-42), y:rand(42, ARENA-42), r:12, spin:rand(0, 6.28) });
      sfx("orbSpawn", 0.5);
    }
  }
  return true;
}

/* 伏黑：魔虚罗 15% 血量触发、轮换召唤、蟾蜍、影子潜行（鵺/圆鹿在伤害结算里触发） */
function timeSkill_megumi(b, foe, dt, act){
  if (b.type === "megumi"){
    b.megumiNueCdT = Math.max(0, (b.megumiNueCdT || 0) - dt); /* 鵺 CD 8 秒照常走字 */
    /* 魔虚罗：血量降到最大生命 15% 时释放（只召一次；致命一击打穿也出场，见 06-combat） */
    if (!b.mahoragaSummoned && b.hp <= b.maxHp * tuneOf(b.def, "mahoragaFrac", 0.15) && foe.alive) summonMahoraga(b);
    if (act && canUseSkills(b) && foe.alive){
      /* 轮换召唤：开局 4 秒后开始，之后每 4 秒一只（大蛇→满象→脱兔→贯牛） */
      if (tickTimer(b, "megumiSummonT", dt, b.def.tune.summonCd)){
        summonShikigami(b);
        if (S.phase !== "fight") return false;
      }
      /* 蟾蜍：每 10 秒召唤一只挡一次技能，场上已有未触发的蟾蜍时跳过当轮 */
      if (tickTimer(b, "megumiToadT", dt, tuneOf(b.def, "toadCd", 10))){
        summonMegumiToad(b);
      }
      /* 影子潜行：每 5 秒瞬移到远离敌方的位置，下次撞击伤害翻倍；
         死灭回游技能 CD×1.5（影子 7.5 秒，不固定瞬移到最远角落） */
      if (tickTimer(b, "shadowT", dt, b.def.tune.shadowCd)){
        S.stats.shadowStep++;
        maybeCopySkill(b, "shadowStep");
        sfx("shadowStep");
        teleportAway(b, foe, false);
        b.shadowBoost = true; b.shadowBoostDmg = b.hitDmg * 2;
      }
    }
  }
  return true;
}

/* 秤：每 3 秒摇奖（死灭回游专属固定 3.5 秒，见 hakariSlotCdOf） */
function timeSkill_hakari(b, foe, dt, act){
  if (b.type === "hakari"){
    /* 计时含摇奖本身，摇奖期间能正常移动撞击，撞墙不干扰进度 */
    if (act && canUseSkills(b)) b.slotT -= dt;
    if (b.rollT > 0){
      b.rollT -= dt;
      b.rollTickT -= dt;
      if (b.rollTickT <= 0){ b.rollTickT = 0.09; sfx("slotTick", 0.6); }
      if (b.rollT <= 0 && S.phase === "fight") resolveRoll(b);
      if (S.phase !== "fight") return false;
    } else if (b.slotT <= 0 && canUseSkills(b) && foe.alive){
      b.slotT += hakariSlotCdOf(b); if (b.slotT <= 0) b.slotT = hakariSlotCdOf(b);
      startRoll(b);
    }
  }
  return true;
}

/* 虎杖：体术冲刺（每 7 秒或者每撞击三次触发，内置 1.5 秒 CD） */
function timeSkill_yuji(b, foe, dt, act){
  if (b.type === "yuji" && act && canUseSkills(b) && foe.alive){
    b.yujiDashT -= dt;
    if (b.yujiDashT <= 0) b.yujiDashPending = true; /* 7 秒到点存一次触发 */
    if (b.yujiDashPending && b.yujiDashInnerCd <= 0)
      startYujiDash(b); /* 内置 CD 好了才真正冲刺，不会连续触发 */
  }
  return true;
}

/* 大奖状态（秤 / 复制大奖的乙骨共用） */
function hookJackpot(b, foe, dt, act){
  { /* 大奖状态（秤或复制大奖的乙骨） */
    if (S.time < b.jackpotUntil){
      b.jackpotHealAcc += dt;
      if (b.jackpotHealAcc >= 0.5){
        b.jackpotHealAcc = 0;
        if (b.hp < b.maxHp){
          var jackpotHpBefore = b.hp;
          b.hp = Math.min(b.maxHp, b.hp + 2 * cullingHealMul()); /* 大奖持续回血，死灭回游翻倍 */
          addParticles(b.x, b.y, 6, "#4ade80", 90, 0.45, 3.5);
          showHealText(b, b.hp - jackpotHpBefore); /* 大奖回血立刻飘绿色 +N */
        }
      }
      if (!S.headless && rng() < 0.6)
        S.particles.push({ x:b.x + rand(-b.r, b.r), y:b.y + b.r*0.6,
          vx:rand(-25,25), vy:rand(-120,-70), life:0.5, maxLife:0.5,
          color:["#fbbf24","#f472b6","#38bdf8","#4ade80"][Math.floor(rng()*4)], size:rand(3,5.5) });
    }
  }
  return true;
}

/* 乙骨：反转术式、复制释放、里香爪击 */
function timeSkill_yuta(b, foe, dt, act){
  if (b.type === "yuta"){
    b.rikaClawFxT = Math.max(0, b.rikaClawFxT - dt);
    /* 反转术式：每 6 秒触发一次（原撞墙 4 次），回 12 血。 */
    if (act && canUseSkills(b)){
      if (tickTimer(b, "reverseT", dt, b.def.tune.reverseCd)){
        S.stats.reverseHeal++;
        addParticles(b.x, b.y, 16, "#4ade80", 150, 0.5, 3.5);
        if (!S.headless) S.waves.push({ x:b.x, y:b.y, r:10, maxR:64,
          life:0.35, maxLife:0.35, color:"#4ade80" });
        addText(b.x, b.y - b.r - 18, "反转术式", "#4ade80", 15);
        heal(b, b.def.tune.reverseHeal);
      }
    }
    /* 复制释放：每 3 秒释放一次；储存 3 个或以上时每 0.8 秒释放一次（没存到则保持就绪） */
    if (act && canUseSkills(b) && foe.alive){
      b.copyT -= dt;
      if (b.copyT <= 0){
        if (b.copyQueue.length){
          var copyFast = b.copyQueue.length >= 3;
          var citem = b.copyQueue.shift();
          if (executeCopiedSkill(b, citem)){
            b.copyT = skillCdOf(b, b.copyQueue.length >= 3 ? b.def.tune.copyFastCd : b.def.tune.copyCd);
            if (copyFast) S.stats.copyFastRelease++;
            S.stats.copyReleased++;
            sfx("copyRelease");
            addParticles(b.x, b.y, 22, "#e2e8f0", 220, 0.5, 4);
            addParticles(b.x, b.y, 12, "#f9a8d4", 160, 0.45, 3.5);
            if (S.phase !== "fight") return false;
          } else {
            b.copyQueue.unshift(citem);
            b.copyT = 0.25;
          }
        } else {
          b.copyT = 0.25;
        }
      }
    }
    if (act && canUseSkills(b) && foe.alive){
      b.rikaT -= dt;
      if (b.rikaT <= 0){
        /* 里香大范围爪击：攻击范围扩大三成（165→215），够不着就稍等再抓；
           本体不在 215 内、召唤物在 215 内时爪击改抓最近的召唤物 */
        var rikaTarget = attackTargetOf(b, b.def.tune.rikaRange);
        if (Math.hypot(rikaTarget.x - b.x, rikaTarget.y - b.y) < b.def.tune.rikaRange){
          yutaRikaClaw(b, rikaTarget);
          if (S.phase !== "fight") return false;
          b.rikaT = skillCdOf(b, hpBelow(b, 0.5) ? b.def.tune.rikaCdHalf : b.def.tune.rikaCd); /* 里香攻击 CD 减少 0.8 秒：半血常驻每 1.2 秒，否则每 2.2 秒 */
        } else {
          b.rikaT = 0.25;
        }
      }
    }
    /* 死灭回游专属：每过 10 秒里香额外释放一次激光能量炮（20 点，与爪击命中
       5 次的能量炮独立、互不重置计数；被控/禁用技能期间计时暂停，
       羂索领域敌方 CD +0.8 秒照常叠加到下一轮） */
    if (isCullingMap() && act && canUseSkills(b) && foe.alive){
      b.rikaLaserT -= dt;
      if (b.rikaLaserT <= 0){
        b.rikaLaserT = 10 + cdPenaltyOf(b);
        fireRikaCannon(b, foe, null, true);
        if (S.phase !== "fight") return false;
      }
    }
  }
  return true;
}

/* 乌鹭：天空之网存层、薄冰碎 */
function timeSkill_uro(b, foe, dt, act){
  if (b.type === "uro"){
    b.reflectCd = Math.max(0, b.reflectCd - dt); /* 被动反弹 CD 4 秒 */
    b.uroDashCd = Math.max(0, (b.uroDashCd || 0) - dt);
    if (act && b.uroDashPending > 0 && b.uroDashCd <= 0 && foe.alive){
      b.uroDashPending--; b.uroDashCd = 0.4; /* 连续反弹攒下的位移逐次放，不叠在同一帧 */
      uroSkyDash(b, foe);
      if (S.phase !== "fight") return false;
    }
    if (act && canUseSkills(b)){
      /* 天空之网每 5 秒存 1 层、无上限，自动反弹弹道（反弹结算见 11-update）；
         撞墙或撞人每次让剩余 CD 减 1 秒（见 registerCollisionTrigger） */
      if (tickTimer(b, "netT", dt, tuneOf(b.def, "netCd", 5))){
        b.netCharges++;
        S.stats.uroNetGain++;
        sfx("skyNet", 0.7);
        addParticles(b.x, b.y, 14, "#7dd3fc", 170, 0.45, 3.5);
        addText(b.x, b.y - b.r - 14, "网×" + b.netCharges, "#7dd3fc", 16);
      }
    }
    if (act && canUseSkills(b) && foe.alive){
      /* 薄冰碎每 3 秒一次；每触发 3 次，第 3 次全图碎裂 30 点 */
      if (tickTimer(b, "thinIceT", dt, b.def.tune.thinIceCd)){
        b.thinIceCount = (b.thinIceCount || 0) + 1;
        var iceBig = b.thinIceCount >= 3;
        if (iceBig) b.thinIceCount = 0;
        uroThinIce(b, foe, null, iceBig);
        if (S.phase !== "fight") return false;
      }
    }
  }
  if (b.type === "uro" && !S.headless && rng() < 0.5){
    var ua = rng()*Math.PI*2;
    S.particles.push({ x:b.x + Math.cos(ua)*(b.r + 16), y:b.y + Math.sin(ua)*(b.r + 16),
      vx:-Math.sin(ua)*70, vy:Math.cos(ua)*70, life:0.4, maxLife:0.4,
      color:"#7dd3fc", size:rand(2,3.6) });
  }
  return true;
}

/* 咒力过载（石流 / 复制过载共用）：前 3 秒伤害 +50%（见 sourceBonus）、每秒掉 5 血，
   且这 3 秒内技能 CD 减少 1 秒（skillCdCut 在触发时置 1，见 dealDamage/复制过载；
   3 秒结束后 CD 恢复原值，不再永久减少）；石流头发激光自触发起宽度翻倍 */
function hookOverload(b, foe, dt, act){
  if (b.overloadCdPending && S.time >= b.overloadUntil){
    b.overloadCdPending = false;
    b.skillCdCut = 0; /* 过载结束：技能 CD 恢复原值 */
    addParticles(b.x, b.y, 20, "#e5e7eb", 220, 0.5, 4);
    addText(b.x, b.y - b.r - 18, "技能CD恢复", "#f8fafc", 16);
  }
  if (S.time < b.overloadUntil){
    b.overloadAcc += dt;
    if (b.overloadAcc >= 0.5){
      b.overloadAcc = 0;
      dealDamage(b, tuneOf(b.def, "overloadTickDmg", 2.5), b, { dot:true, noFragile:true, quiet:true, color:"#9ca3af" });
      if (S.phase !== "fight") return false;
    }
    if (!S.headless && rng() < 0.7)
      S.particles.push({ x:b.x + rand(-b.r, b.r), y:b.y + b.r*0.5,
        vx:rand(-20,20), vy:rand(-130,-80), life:0.42, maxLife:0.42,
        color:rng() < 0.5 ? "#e5e7eb" : "#9ca3af", size:rand(2.5,4.5) });
  }
  return true;
}

/* 胀相：穿血 */
function timeSkill_choso(b, foe, dt, act){
  if (b.type === "choso" && act && canUseSkills(b) && foe.alive){
    /* 穿血：每 1.9 秒触发一次（原撞墙 3 次/撞敌方 2 次攒点），
       血线弹墙、穿过敌方，命中两次后消失。 */
    if (tickTimer(b, "chosoPierceT", dt, b.def.tune.pierceCd)){
      firePierce(b);
      if (S.phase !== "fight") return false;
    }
  }
  return true;
}

/* 真希：游云横扫备好 / 天与咒缚重击冲刺 */
function timeSkill_makimai(b, foe, dt, act){
  if (b.type === "makimai" && act && canUseSkills(b) && foe.alive){
    if (!b.twinAwakened){
      /* 游云横扫：每 3 秒备好一次；已备好时不叠层，
         用掉后重新计 3 秒。撞击两次也可额外备好（见 registerCollisionTrigger）。 */
      if (!b.twinSweepReady){
        if (tickTimer(b, "twinSweepT", dt, 0)){
          b.twinSweepReady = true;
          S.stats.makiSweepReady++;
          sfx("makiSweep", 0.7);
          addParticles(b.x, b.y, 18, "#22c55e", 220, 0.45, 4);
          addText(b.x, b.y - b.r - 16, "游云横扫就绪", "#4ade80", 15);
        }
      }
    } else {
      /* 天与咒缚重击：每 2.5 秒冲刺一次；冲刺进行中也照常计时，
         保证两次冲刺开始时间相隔 2.5 秒。撞击两次也可额外冲刺。 */
      b.twinDashT -= dt;
      if (b.twinDashT <= 0 && !b.twinDashReady){
        b.twinDashT = skillCdOf(b, b.def.tune.dashCd, "twinDashT");
        startMakiDash(b);
        if (S.phase !== "fight") return false;
      } else if (b.twinDashT < 0) b.twinDashT = 0;
    }
  }
  return true;
}

/* 石流：头发激光、花岗岩爆 */
function timeSkill_ishigori(b, foe, dt, act){
  if (b.type === "ishigori" && act && canUseSkills(b) && foe.alive){
    b.hairT -= dt;
    if (b.hairT <= 0){ b.hairT = skillCdOf(b, b.def.tune.hairCd); fireHairCannon(b); } /* 头发激光每 3 秒一发，咒力过载的 3 秒内 2 秒一发、结束后恢复 3 秒 */
    /* 花岗岩爆每 5 秒在敌方脚下引爆一次，8 点加禁锢 0.5 秒（不再靠撞墙攒） */
    if (tickTimer(b, "graniteT", dt, tuneOf(b.def, "graniteCd", 5))){
      graniteBlast(b, foe);
      if (S.phase !== "fight") return false;
    }
  }
  return true;
}

/* 钉崎：每秒发射钉子；连线引爆自动触发基础每 3 秒一次、地图上每颗钉子 CD -0.1%
   （另有碰撞三次触发，碰撞触发不走这个 CD） */
function timeSkill_nobara(b, foe, dt, act){
  if (b.type === "nobara" && act && canUseSkills(b) && foe.alive){
    if (tickTimer(b, "nobaraAutoT", dt, nobaraAutoCd(b))){
      S.stats.nobaraAutoDetonate++;
      nobaraDetonate(b);
      if (S.phase !== "fight") return false;
    }
    if (tickTimer(b, "nailT", dt, b.def.tune.nailCd)){ /* 每秒发射一枚钉子 */
      S.stats.nailShot++;
      sfx("nailShot", 0.65);
      /* 定位布局：不预判走位、散布较大、射程较短，钉子更多落在墙上和地面上，
         命中敌方身体的概率降低，靠场上钉子连线引爆打伤害。
         钉子射程约 360（500×0.72）：本体不在 360 内、召唤物在内时改朝召唤物射 */
      var nailTarget = attackTargetOf(b, 360);
      var nailAng = Math.atan2(nailTarget.y - b.y, nailTarget.x - b.x) + rand(-0.14, 0.14);
      S.projectiles.push({ kind:"nail", owner:b.side, source:b,
        x:b.x + Math.cos(nailAng)*(b.r+8), y:b.y + Math.sin(nailAng)*(b.r+8),
        vx:Math.cos(nailAng)*500, vy:Math.sin(nailAng)*500,
        r:5, dmg:1, life:0.72, hitIds:{} }); /* 射程约 360 */
    }
  }
  return true;
}

/* 七海：加班、瓦落瓦落、冲刺 */
function timeSkill_nanami(b, foe, dt, act){
  if (b.type === "nanami"){
    var olv = Math.floor(S.time / b.def.tune.overtimeEvery);
    if (olv > b.overtimeLv){
      b.overtimeLv = olv;
      S.stats.maxOvertime = Math.max(S.stats.maxOvertime, olv);
      sfx("ratioCrit", 0.55);
      addParticles(b.x, b.y, 14, "#fde68a", 160, 0.45, 3.5);
      addText(b.x, b.y - b.r - 16, "+" + (olv * 10) + "%", "#fde68a", 16);
    }
    /* 瓦落瓦落：每 6 秒触发一次（CD +1 秒），范围斩击 8 点并击退。 */
    if (act && canUseSkills(b) && foe.alive){
      if (tickTimer(b, "nanamiSlashT", dt, b.def.tune.slashCd)){
        nanamiWallSlash(b, foe);
        if (S.phase !== "fight") return false;
      }
      /* 冲刺：每 3 秒朝敌方冲刺一次（不再靠撞墙攒）；撞墙每次让剩余 CD
         减 0.5 秒、撞人不减。被禁锢等不能移动时计时暂停，能动了再冲。 */
      if (canMove(b) && tickTimer(b, "nanamiDashT", dt, tuneOf(b.def, "dashCd", 3))){
        startNanamiDash(b);
        if (S.phase !== "fight") return false;
      }
    }
  }
  return true;
}

/* 主球时间触发总入口：按原版顺序逐个调用，任一 hook 返回 false 表示对局已结束、停止本球后续技能。
   新增角色的时间技能：在上面加一个 timeSkill_<id> 函数，并在这里按想要的顺序加一行。 */
function runTimeSkills(b, foe, dt){
  /* 前三个 hook 不用 act；act 在通用衰减与魔虚罗冲刺判定之后计算（原顺序） */
  if (hookShinjukuDomainEnd(b, foe, dt, true) === false) return false;
  if (hookGenericDecay(b, foe, dt, true) === false) return false;
  if (hookMahoDashHit(b, foe, dt, true) === false) return false;
  var act = canUseSkills(b); /* 技能计时门控：禁锢可以正常放技能；击退/眩晕/禁用技能期间计时暂停 */
  if (timeSkill_gojo(b, foe, dt, act) === false) return false;
  if (timeSkill_sukuna(b, foe, dt, act) === false) return false;
  if (timeSkill_sukunaTrue(b, foe, dt, act) === false) return false;
  if (timeSkill_sukunaTen(b, foe, dt, act) === false) return false;
  if (hookDomain(b, foe, dt, act) === false) return false;
  if (timeSkill_mahito(b, foe, dt, act) === false) return false;
  if (timeSkill_kashimo(b, foe, dt, act) === false) return false;
  if (timeSkill_toji(b, foe, dt, act) === false) return false;
  if (timeSkill_geto(b, foe, dt, act) === false) return false;
  if (timeSkill_megumi(b, foe, dt, act) === false) return false;
  if (timeSkill_hakari(b, foe, dt, act) === false) return false;
  if (timeSkill_yuji(b, foe, dt, act) === false) return false;
  if (hookJackpot(b, foe, dt, act) === false) return false;
  if (timeSkill_yuta(b, foe, dt, act) === false) return false;
  if (timeSkill_uro(b, foe, dt, act) === false) return false;
  if (hookOverload(b, foe, dt, act) === false) return false;
  if (timeSkill_choso(b, foe, dt, act) === false) return false;
  if (timeSkill_makimai(b, foe, dt, act) === false) return false;
  if (timeSkill_ishigori(b, foe, dt, act) === false) return false;
  if (timeSkill_nobara(b, foe, dt, act) === false) return false;
  if (timeSkill_nanami(b, foe, dt, act) === false) return false;
  if (timeSkill_newchars(b, foe, dt, act) === false) return false; /* 羂索/由基/花御/陀艮/日车 */
  tickDots(b, dt); /* 燃烧/流血持续伤害 */
  return true;
}
