"use strict";
/* 竞技场绘制、叠层标签、底部血条区。 */
/* ================= 叠层标签（血条上方） ================= */
/* 冰冻特效（霜凪专用，与眩晕黄框分开）：整球冻进一块不规则冰块——
   半透明冰蓝块体 + 切面棱线 + 底部冰锥 + 雪花闪点，球在冰里隐约可见 */
function drawIceFrozen(ctx, b, t){
  var R = b.r * 1.5;
  var verts = [];
  for (var vi=0; vi<9; vi++){
    var va = vi/9 * Math.PI*2 - Math.PI/2;
    var vr = R * (0.92 + 0.16 * Math.abs(Math.sin(vi*2.39 + b.uid)));
    verts.push([b.x + Math.cos(va)*vr, b.y + Math.sin(va)*vr*0.96]);
  }
  ctx.save();
  ctx.shadowColor = "#38bdf8"; ctx.shadowBlur = 22;
  var ig = ctx.createLinearGradient(b.x - R, b.y - R, b.x + R, b.y + R);
  ig.addColorStop(0, "rgba(240,249,255,.55)");
  ig.addColorStop(0.45, "rgba(186,230,253,.38)");
  ig.addColorStop(1, "rgba(56,189,248,.30)");
  ctx.fillStyle = ig;
  ctx.beginPath();
  verts.forEach(function(v, i){ if (i===0) ctx.moveTo(v[0], v[1]); else ctx.lineTo(v[0], v[1]); });
  ctx.closePath(); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(224,242,254,.95)"; ctx.lineWidth = 3; ctx.lineJoin = "round";
  ctx.stroke();
  /* 切面棱线：从偏心点连向各顶点 */
  var cx0 = b.x - R*0.18, cy0 = b.y - R*0.22;
  ctx.strokeStyle = "rgba(240,249,255,.55)"; ctx.lineWidth = 1.6;
  verts.forEach(function(v){
    ctx.beginPath(); ctx.moveTo(cx0, cy0); ctx.lineTo(v[0], v[1]); ctx.stroke();
  });
  /* 左上高光面 */
  ctx.fillStyle = "rgba(255,255,255," + (0.20 + 0.08*Math.sin(t*5)) + ")";
  ctx.beginPath();
  ctx.moveTo(verts[8][0], verts[8][1]); ctx.lineTo(verts[0][0], verts[0][1]);
  ctx.lineTo(cx0, cy0); ctx.closePath(); ctx.fill();
  /* 底部冰锥 */
  ctx.fillStyle = "rgba(186,230,253,.85)";
  [-0.55, -0.18, 0.22, 0.58].forEach(function(off, ii){
    var ix = b.x + off*R, iy = b.y + R*0.88, il = R*(0.34 + 0.14*Math.abs(Math.sin(ii*1.7 + b.uid)));
    ctx.beginPath();
    ctx.moveTo(ix - R*0.11, iy); ctx.lineTo(ix + R*0.11, iy); ctx.lineTo(ix, iy + il);
    ctx.closePath(); ctx.fill();
  });
  /* 雪花闪点 */
  ctx.strokeStyle = "rgba(240,249,255,.9)"; ctx.lineWidth = 1.7; ctx.lineCap = "round";
  [[-0.62,-0.55],[0.55,-0.68],[0.72,0.3],[-0.75,0.42]].forEach(function(off, si){
    var sx = b.x + off[0]*R, sy2 = b.y + off[1]*R;
    var ss = 4.5 + 1.6*Math.sin(t*6 + si*1.9);
    for (var arm=0; arm<3; arm++){
      var aa = arm*Math.PI/3 + t*0.7;
      ctx.beginPath();
      ctx.moveTo(sx - Math.cos(aa)*ss, sy2 - Math.sin(aa)*ss);
      ctx.lineTo(sx + Math.cos(aa)*ss, sy2 + Math.sin(aa)*ss);
      ctx.stroke();
    }
  });
  ctx.restore();
}
/* 叠层/计数/状态标签：不再画在球头顶（特效太多看不清），
   改成小标签显示在画面下方各自血条的上方（见 updateHpPanel）。
   这里只算文案与颜色，DOM 渲染在底部血条区。 */
function stackChipsFor(b){
  var chips = [];
  function add(text, color){ if (text) chips.push({ text:text, color:color || "#e2e8f0" }); }
  function cd(name, remain, color){
    remain = Math.max(0, remain || 0);
    add(remain <= 0.05 ? name + "就绪" : name + " " + remain.toFixed(1) + "s", color);
  }
  if (b.type === "gojo"){
    add("茈层 " + b.energy + "/4", "#c084fc");
    add("茈命中 " + b.muraHits + "/2", "#e9d5ff");
    add("茈附加 +" + (b.gojoMuraPctStacks || 0) + "%（苍" +
      (b.gojoAoHitBank || 0) + "/赫" + (b.gojoAkaHitBank || 0) + "待配对）", "#d8b4fe"); /* 苍/赫配对叠层：所有地图 */
    if (b.enhancedHit) add("强化", "#7dd3fc");
  } else if (b.type === "gojoShinjuku"){
    add("茈层 " + b.energy + "/" + b.muraNeed, "#c084fc");
    add("茈命中 " + b.muraHits + "/3", "#e9d5ff");
    add("茈附加 +" + (b.gojoMuraPctStacks || 0) + "%（苍" +
      (b.gojoAoHitBank || 0) + "/赫" + (b.gojoAkaHitBank || 0) + "待配对）", "#d8b4fe"); /* 苍/赫配对叠层：所有地图，与每次释放 +3 并存 */
    if (b.enhancedHit){
      var sjBf = (b.shinjukuEnhancedCount || 0) % 2 === 1;
      add(sjBf ? "强化·黑闪" : "强化", sjBf ? "#f87171" : "#7dd3fc");
    }
    if (b.shinjukuDomainUsed) add("茈·巨大", "#c4b5fd");
    if (b.shinjukuUnlimitedUsed) add("无限制茈已用", "#94a3b8");
    else if (b.shinjukuUnlimitedReady) add("无限制茈就绪·等血<30%", "#ffffff");
    else add("无限制茈 " + (b.shinjukuAoAkaHits || 0) + "/15", "#e9d5ff");
    if (S.time < (b.shinjukuMaxAoUntil || 0))
      add("最大苍 " + Math.max(0, b.shinjukuMaxAoUntil - S.time).toFixed(1) + "s·苍CD未读", "#38bdf8");
    if (S.unlimitedMuras && S.unlimitedMuras.some(function(sq){ return sq.source === b; }))
      add("特殊领域中", "#e9d5ff");
    else if (b.shinjukuDomainActive) add("领域中", "#c4b5fd");
    else if (S.time < (b.shinjukuDomainCdUntil || 0)) cd("领域CD", b.shinjukuDomainCdUntil - S.time, "#c4b5fd");
    if ((b.aoCount || 0) % 2 === 1) add("下苍最大苍", "#38bdf8");
    add((b.akaCount || 0) % 2 === 1 ? "下赫手赫·逆转" : "下赫发射", "#f87171");
    if (b.handAkaUntil && S.time < b.handAkaUntil) add("手赫蓄爆", "#ef4444");
    cd("近战赫判定", b.shinjukuMeleeAkaT, "#fca5a5");
    if ((b.shinjukuMuraBonus || 0) > 0) add("茈+" + b.shinjukuMuraBonus, "#c4b5fd");
  } else if (b.type === "sukunaTrue"){
    add("解" + b.kaiDmg + "伤 CD" + b.kaiCdCur.toFixed(1), "#fda4af");
    add("领域 " + b.kaiCharge + "/8", "#e11d48");
    add("网格 " + (b.trueGridProg || 0) + "/3", "#f87171");
    add("解命中 " + b.kaiProg + "/3", "#f9a8d4");
    add("捌 " + (b.trueHachiPending ? 2 : (b.trueHitProg || 0)) + "/2", "#f87171");
    if ((b.trueHachiCount || 0) % 3 === 2) add("下捌黑闪", "#ef4444");
    if (S.time < (b.zeroGuardUntil || 0))
      add((b.zeroGuardTaken || 0) >= (b.zeroGuardCap || 0) - 1e-9 ? "零解免伤" :
        "零解承伤 " + Math.round(b.zeroGuardTaken || 0) + "/" + Math.round(b.zeroGuardCap || 0), "#fca5a5");
    else cd("零解", b.zeroKaiT, "#dc2626");
    if (b.domainT > 0) add("领域减伤30%", "#f87171");
  } else if (b.type === "sukunaTen"){
    add("适应 " + (b.tenAdapt || 0) + "/4", "#fde68a");
    var tenLayers = b.tenSpaceLayers || 0;
    var tenPct = (tenLayers * 0.5).toFixed(2).replace(/\.?0+$/, "");
    var tenMaxLayers = tenSpaceMaxLayers(b); /* 新宿 300 层 / 其他图 100 层 */
    add("空间 " + tenLayers + "/" + tenMaxLayers + " · " + tenPct + "%敌方生命 · 约" + Math.round(tenSpaceDamage(b)) + "伤" +
        (isBossMap() ? "（封顶40%）" : ""),
        tenLayers >= tenMaxLayers*0.75 ? "#ef4444" : tenLayers >= 25 ? "#fb923c" : "#a78bfa");
    if (b.tenGridCount) add("网格斩×" + b.tenGridCount, "#c4b5fd");
    if (b.tenSpaceUsed) add("空间斩已用", "#c4b5fd");
    if (S.time < (b.tenSpaceGuardUntil || 0)) cd("抵挡技能伤害", b.tenSpaceGuardUntil - S.time, "#ffffff");
    add("解命中 " + (b.tenHachiPending ? 3 : (b.tenKaiHits || 0)) + "/3", "#c4b5fd");
    add("捌 " + (b.tenDomainPending ? 2 : (b.tenHachiCount || 0)) + "/2", "#f87171");
    if ((b.tenZeroDomainCharge || 0) > 0) add("领域层 " + b.tenZeroDomainCharge + "/8", "#f87171");
    if (b.tenZeroUnlocked){
      if (S.time < (b.zeroGuardUntil || 0))
        add((b.zeroGuardTaken || 0) >= (b.zeroGuardCap || 0) - 1e-9 ? "零解免伤" :
          "零解承伤 " + Math.round(b.zeroGuardTaken || 0) + "/" + Math.round(b.zeroGuardCap || 0), "#fca5a5");
      else cd("零解", b.zeroKaiT, "#dc2626");
    } else add("零解未解锁", "#64748b");
    if (b.domainT > 0) add("领域减伤30%", "#f87171");
    else if (b.tenDomainPending){
      if (S.time < (b.tenDomainCdUntil || 0)) cd("领域CD", b.tenDomainCdUntil - S.time, "#f87171");
      else add("领域就绪", "#f87171");
    }
  } else if (b.type === "sukuna"){
    add("能量 " + b.energy + "/5", "#f87171");
    add("解命中 " + b.kaiHits + "/3", "#f9a8d4");
    add("解CD " + (b.sukunaKaiCd == null ? 2 : b.sukunaKaiCd).toFixed(1) + "s", "#fda4af");
    if (b.domainT > 0) add("领域减伤30%", "#f87171");
    if (b.kaiGuaranteed) add("下一发必中", "#fda4af");
    else if (b.kaiMissStreak) add("连空×" + b.kaiMissStreak, "#fda4af");
  } else if (b.type === "naoya"){
    add(b.stacks + "帧" + (naoyaImmune(b) ? " 免疫" : (b.stacks >= 15 ? " 穿透" : "")), b.stacks >= 15 ? "#fbbf24" : "#fde68a"); /* 死灭回游 15 层免控不生效、只剩穿透 */
    add("定格 " + b.freezeCount + "/2", "#fde68a");
  } else if (b.type === "mahito"){
    var tierN = [0,0,0,0,0];
    S.clones.forEach(function(c){
      if (c.alive && c.side === b.side && c.type === "mahito" && !c.isCurse && !c.isShikigami)
        tierN[c.cloneTier || 2]++;
    });
    add("分身 1×" + tierN[1] + " 2×" + tierN[2] + " 3×" + tierN[3] + (tierN[4] ? " 4×" + tierN[4] : ""), "#c7d2fe");
  } else if (b.type === "geto"){
    add("成长×" + b.growth, "#c4b5fd");
    add("漩涡 " + (b.getoVortexCount || 0) + "/2", "#a78bfa");
    add("漩涡进度 " + b.getoOrbCount + "/6", "#a78bfa");
    if (b.dragonSummoned) add("虹龙", "#99f6e4");
    if (b.slitSummoned) add("裂口女", "#f8fafc");
  } else if (b.type === "hakari"){
    var rolling = b.rollT > 0;
    var disp = b.lastRoll;
    var col = "#e5e7eb";
    if (disp > 0 && disp >= b.jackpotLow) col = "#fbbf24";
    else if (disp >= 76) col = "#f472b6";
    else if (disp >= 56) col = "#4ade80";
    else if (disp >= 36) col = "#38bdf8";
    else if (disp > 0) col = "#cbd5e1";
    add(rolling ? "摇奖中" : "摇奖 " + (disp > 0 ? (disp < 10 ? "0" + disp : disp) : "--"), col);
    add("★" + b.jackpotLow + "-100", "#fde68a");
    if (!rolling) cd("下次摇奖", b.slotT, "#fbbf24");
    if (isCullingMap() && (b.hakariRollDmgStacks || 0) > 0)
      add("摇奖增伤 +" + (b.hakariRollDmgStacks * 2) + "%", "#fbbf24");
  } else if (b.type === "toji"){
    add("游云 " + b.yunCount + "/2", "#ef4444");
    add("⛓格挡×" + b.blockCharges, b.blockCharges > 0 ? "#f1f5f9" : "#94a3b8");
    add("天逆鉾 " + (b.tojiStabPending ? 3 : b.tojiCollCount) + "/3", "#e2e8f0");
  } else if (b.type === "kashimo"){
    add("连击×" + b.comboLayers, "#fde047");
    if (S.time < b.beastUntil) add("幻兽琥珀 " + Math.max(0, b.beastUntil - S.time).toFixed(1) + "s", "#facc15");
    else add("放电 " + b.dischargeCount + "/4", "#fde047");
    if (b.kashimoStacks > 0) add("蓄电+" + b.kashimoStacks * 20 + "%", "#fef08a");
  } else if (b.type === "choso"){
    cd("穿血", b.chosoPierceT, "#ef4444");
    add("超新星 " + b.chosoHits + "/6", "#fca5a5");
  } else if (b.type === "megumi"){
    var shikiN = 0, hasMaho = false, hasToad = false;
    S.clones.forEach(function(c){
      if (c.alive && c.isShikigami && c.side === b.side){
        shikiN++; if (c.isMahoraga) hasMaho = true;
        if (c.shikiKind === "toad" && c.toadGuard) hasToad = true;
      }
    });
    add("式神×" + shikiN, "#a5b4fc");
    if (b.adaptStacks > 0) add("适应×" + b.adaptStacks, "#fde68a");
    cd("召唤·" + ["大蛇","满象","脱兔","贯牛"][(b.summonIdx || 0) % 4], b.megumiSummonT, "#818cf8");
    if (hasToad) add("蟾蜍挡伤就绪", "#86efac");
    else cd("蟾蜍", b.megumiToadT, "#86efac");
    if ((b.megumiNueCdT || 0) > 0) cd("鵺", b.megumiNueCdT, "#f87171");
    else add("鵺就绪", "#f87171");
    add("圆鹿 " + Math.min(4, b.megumiDeerIdx || 0) + "/4", "#fde68a");
    if (!hasMaho && !b.mahoragaSummoned)
      add("魔虚罗 " + Math.round(clamp((b.maxHp - b.hp) / (b.maxHp * 0.85), 0, 1) * 100) + "%", "#fbbf24");
    cd("影潜", b.shadowT, "#a5b4fc");
  } else if (b.type === "uro"){
    add("网×" + b.netCharges, b.netCharges > 0 ? "#7dd3fc" : "#64748b");
    add("薄冰 " + b.thinIceCount + "/3", "#bae6fd");
    add("折叠 " + b.uroFoldHits + "/4", "#f9a8d4");
    cd("存网", b.netT, "#38bdf8");
    if (b.reflectCd <= 0) add("反弹就绪", "#7dd3fc");
    else cd("反弹", b.reflectCd, "#7dd3fc");
    add("位移 " + (b.uroReflectCount || 0) + "/2", "#7dd3fc");
  } else if (b.type === "yuta"){
    var qn = b.copyQueue.length;
    if (qn > 0){
      var kinds = b.copyQueue.slice(0, 8).map(function(q){ return COPY_LABELS[q.kind] || "?"; }).join("");
      add("复制 " + kinds + (qn > 8 ? "+" + (qn - 8) : ""), "#fbcfe8");
    } else add("复制×0", "#94a3b8");
    cd("复制释放", b.copyT, "#f9a8d4");
    add("刀斩 " + b.swordHits + "/3", "#e2e8f0");
    cd("反转", b.reverseT, "#4ade80");
    add("里香爪 " + b.rikaCannonCount + "/5", "#f472b6");
    if (isCullingMap()) cd("里香激光", Math.max(0, b.rikaLaserT), "#f9a8d4"); /* 死灭回游每 10 秒额外激光 */
    var yutaPct = Math.round(yutaDmgBonusPct(b) * 100);
    if (yutaPct > 0) add("残血增伤+" + yutaPct + "%", "#f9a8d4");
  } else if (b.type === "yuji"){
    add(b.blackFlashReady ? "黑闪就绪" : "黑闪 " + b.yujiHits + "/4", "#f87171");
    add("灵魂 " + b.yujiSoulHits + "/15", "#a5b4fc");
    cd("体术", Math.max(0, b.yujiDashT), "#fb7185");
    add("体术撞击 " + (b.yujiDashPending ? 3 : b.yujiCollCount) + "/3", "#fb7185");
  } else if (b.type === "ishigori"){
    cd("激光", b.hairT, "#e5e7eb");
    add("导弹累计 " + (Math.round((b.hairDmgAcc || 0) * 10) / 10) + "/10", "#38bdf8");
    cd("花岗岩", b.graniteT, "#9ca3af");
    add("下轮导弹×" + hairMissileVolleyCount(b), "#38bdf8");
    if (S.time < b.overloadUntil) add("过载 " + Math.max(0, b.overloadUntil - S.time).toFixed(1) + "s", "#f8fafc");
  } else if (b.type === "jogo"){
    add("喷发 " + b.jogoHits + "/4", "#fb923c");
    add("陨石 " + b.jogoMeteorHits + "/10", "#f97316");
    if (S.time < b.jogoDomainUntil) add("领域 " + Math.max(0, b.jogoDomainUntil - S.time).toFixed(1) + "s", "#dc2626");
  } else if (b.type === "nobara"){
    var nailTotal = 0, nailBody = 0;
    S.nails.forEach(function(n){
      if (n.owner !== b.side) return;
      nailTotal++;
      if (n.state === "body" && n.target && !n.target.isClone && n.target.side !== b.side) nailBody++;
    });
    add("钉×" + nailTotal + " 连线" + (Math.round(nailTotal * 12) / 10) + "点" + (nailBody > 0 ? "（身" + nailBody + "）" : ""), "#fbbf24");
    if (b.dollCharges > 0) add("偶×" + b.dollCharges, "#fbbf24");
    cd("自动引爆", b.nobaraAutoT, "#38bdf8");
    add("碰撞引爆 " + b.nobaraCollCount + "/3", "#38bdf8");
  } else if (b.type === "makimai"){
    if (b.twinAwakened){
      add("天与咒缚", "#4ade80");
      if (b.twinDashReady) add("冲刺就绪", "#4ade80");
      else cd("冲刺", b.twinDashT, "#22c55e");
    } else {
      if (b.twinSweepReady) add("横扫就绪", "#bbf7d0");
      else cd("横扫", b.twinSweepT, "#22c55e");
    }
    if (b.twinResonanceReady) add("共鸣", "#bbf7d0");
    S.clones.forEach(function(c){
      if (c.alive && c.isTwin && c.side === b.side)
        add(c.maiShotgunReady ? "真依霰弹就绪" : "真依霰弹 " + (c.maiHitCount || 0) + "/3", "#86efac");
    });
  } else if (b.type === "nanami"){
    add("暴击 " + Math.round(b.critChance * 100) + "%" + (b.overtimeLv > 0 ? " +" + (b.overtimeLv * 10) + "%" : ""), "#fde68a");
    add(b.blackFlashReady ? "黑闪就绪" : "黑闪 " + b.nanamiHits + "/4", "#f87171");
    cd("瓦落", b.nanamiSlashT, "#eab308");
    cd("冲刺", b.nanamiDashT, "#fde68a");
  } else if (b.type === "kenjaku"){
    add("咒灵×" + (b.kenjakuCurseCount || 1), "#d8b4fe");
    if (b.kenjakuVortexReady)
      add(isCullingMap() ? "漩涡就绪·等750内敌人" : "漩涡就绪", "#e9d5ff");
    if (b.kenjakuDomain){
      add("领域中", "#c084fc");
      add("漩涡 " + (20 + (b.kenjakuPermVortexDmg || 0)) + "伤", "#a78bfa");
    } else {
      add("漩涡 " + (b.kenjakuHits || 0) + "/15", "#c084fc");
      add("漩涡次数 " + Math.min(2, b.kenjakuVortexCount || 0) + "/2", "#a78bfa");
    }
  } else if (b.type === "yuki"){
    add("怒 " + Math.min(12, b.yukiStacks || 0) + "/12" + (b.yukiStacks ? " +" + b.yukiStacks * 20 + "%" : ""), "#f59e0b");
    if (b.yukiHeavyReady) add("重击就绪", "#fbbf24");
    else cd("重击", Math.max(0, b.yukiHeavyT), "#f59e0b");
    add(b.garudaState === "blackHole" ? "凰轮·黑洞" :
      (b.garudaState === "out" ? "凰轮已发射" :
       ((b.yukiHeavyHits || 0) >= 2 ? "凰轮连招" : "凰轮在手")), "#fcd34d");
  } else if (b.type === "hanami"){
    cd("种子", Math.max(0, b.hanamiSeedT), "#a3e635");
    cd("树", Math.max(0, b.hanamiTreeT), "#65a30d");
    var hmFlowers = hanamiFlowerCount(b.side);
    add("花×" + hmFlowers, "#bef264");
    if (S.time < b.hanamiFieldUntil) add("花田·无敌回血", "#bef264");
    else if (b.hanamiAwakened) add("强化·免疫控制·激光+" + (hmFlowers * 5) + "%", "#bef264");
  } else if (b.type === "dagon"){
    if (b.dagonAwakened){
      add("鱼 " + Math.min(3, b.dagonFishHits || 0) + "/3", "#38bdf8");
      var sharkN = 0;
      S.clones.forEach(function(c){ if (c.alive && c.isShark && c.side === b.side) sharkN++; });
      add("鲨鱼×" + sharkN, "#7dd3fc");
      if (S.time < (b.dagonWaveCdUntil || 0)) cd("海浪", b.dagonWaveCdUntil - S.time, "#7dd3fc");
      else add("海浪就绪", "#7dd3fc");
    } else {
      add("骷髅 " + (b.dagonSkulls || 0) + "/5", "#fecaca");
    }
  } else if (b.type === "higuruma"){
    if (b.higurumaSword) add("处刑者之剑", "#fde68a");
    else {
      add("审判 " + Math.min(4, b.higurumaThresholdIdx || 0) + "/4", "#fbbf24");
      if (b.higurumaHammerLv) add("木槌×" + Math.pow(2, b.higurumaHammerLv), "#fcd34d");
      add("有罪 " + Math.round((b.higurumaGuiltyChance || 0.5) * 100) + "%", "#fcd34d");
    }
  } else if (b.type === "uraume"){
    add("冰锥×" + ((b.uraumeCones || []).length), "#e0f2fe");
    add("爆 " + (b.uraumeDetonateNeed == null ? 15 : b.uraumeDetonateNeed) +
        " / 霜 " + (b.uraumeStormNeed == null ? 30 : b.uraumeStormNeed), "#7dd3fc");
  } else if (b.type === "yorozu"){
    var yReady = yorozuReadyCount(b);
    add("金属球×" + yReady + "/6", "#f8fafc");
    add(b.yorozuBlockReady ? "格挡就绪" : "格挡差" + (b.yorozuBlockWait || 0) + "颗", "#e2e8f0");
    if (b.yorozuArmor) add("虫甲", "#e2e8f0");
    if (b.yorozuTrueSphereSpawned) add("真球", "#f8fafc");
    add("连线 " + (b.yorozuPierceCount || 0) + "/2", "#a1a1aa");
  }
  /* 身上的状态层数 */
  if ((b.iceMarkStacks || 0) > 0){
    var iceSrc = enemyMainWhere(b.side, function(m){ return m.type === "uraume"; }) || foeOf(b);
    var detNeed = iceSrc && iceSrc.uraumeDetonateNeed != null ? iceSrc.uraumeDetonateNeed : 15;
    var stormNeed = iceSrc && iceSrc.uraumeStormNeed != null ? iceSrc.uraumeStormNeed : 30;
    add("冰瀑印记×" + b.iceMarkStacks +
        " 距引爆" + Math.max(0, detNeed - (b.iceDetonateProg || 0)) +
        " 距霜凪" + Math.max(0, stormNeed - (b.iceStormProg || 0)), "#7dd3fc");
  }
  if (b.bleed > 0) add("流血×" + b.bleed, "#f87171");
  if (S.time < (b.sukunaBurnUntil || 0))
    add("灼烧" + Math.ceil(b.sukunaBurnUntil - S.time) + "s" +
        (b.sukunaBurnSlashReady ? "·三斩就绪" : ""), "#fb923c");
  if (b.lavaStacks > 0 || S.time < (b.lavaBurnUntil || 0)){
    var lavaBurnLeft = Math.max(0, Math.ceil((b.lavaBurnUntil || 0) - S.time));
    add((lavaBurnLeft > 0 ? "灼烧" + lavaBurnLeft + "s " : "") +
        "易伤×" + (b.lavaStacks || 0) + " 漏壶技能+" + ((b.lavaStacks || 0) * 5) +
        "% 减速" + Math.min(80, (b.lavaStacks || 0) * 5) + "%", "#fb923c");
  }
  if (b.charged > 0) add("带电×" + b.charged, "#fde047");
  if (b.transformStacks > 0){
    var tSpdPct = Math.round(((b.transformSpeedMul || 1) - 1) * 100);
    add("转变×" + b.transformStacks + " 体型" + Math.round(b.scale * 100) + "% 移速" +
        (tSpdPct >= 0 ? "+" : "") + tSpdPct + "%", "#a5b4fc");
  }
  if (b.spaceSlow > 0) add("震荡×" + b.spaceSlow, "#7dd3fc");
  if (S.time < (b.supplyDmgUntil || 0))
    add("补给加伤+15% " + Math.ceil(b.supplyDmgUntil - S.time) + "s", "#fb923c");
  /* 控制状态：按优先级只显示最高一级（禁用技能 > 眩晕/冰冻 > 击退 > 禁锢） */
  var ctrlLv = controlLevel(b);
  if (ctrlLv > 0){
    var iceFrozenNow = ctrlLv === 3 && ctrlIceFrozen(b);
    add(ctrlLv === 4 ? "禁用技能" : (ctrlLv === 3 ? (iceFrozenNow ? "冰冻" : "眩晕") : (ctrlLv === 2 ? "击退" : "禁锢")),
        ctrlLv === 4 ? "#c084fc" : (ctrlLv === 3 ? (iceFrozenNow ? "#7dd3fc" : "#fde68a") : (ctrlLv === 2 ? "#fda4af" : "#a3e635")));
  }
  return chips;
}

/* 死灭回游：中间大广场 + 四栋灰黑高楼（可破坏，碎后废墟空地）+ 补给 */
function drawCullingMap(ctx, t){
  ctx.save();
  /* 广场地面：十字街道 + 中央结界圆环 */
  ctx.fillStyle = "rgba(148,184,220,.055)";
  ctx.fillRect(0, 315, ARENA, 270);
  ctx.fillRect(340, 0, 220, ARENA);
  ctx.strokeStyle = "rgba(103,232,249,.20)"; ctx.lineWidth = 3;
  circle(ctx, ARENA/2, ARENA/2, 148); ctx.stroke();
  ctx.strokeStyle = "rgba(103,232,249,.10)"; ctx.lineWidth = 2;
  circle(ctx, ARENA/2, ARENA/2, 104); ctx.stroke();
  ctx.setLineDash([18,14]); ctx.lineDashOffset = -t*22;
  ctx.strokeStyle = "rgba(251,191,36,.28)";
  circle(ctx, ARENA/2, ARENA/2, 126); ctx.stroke();
  ctx.setLineDash([]);
  /* 结界边框 */
  ctx.strokeStyle = "rgba(103,232,249,.5)"; ctx.lineWidth = 3;
  ctx.shadowColor = "#0891b2"; ctx.shadowBlur = 10;
  ctx.strokeRect(4, 4, ARENA - 8, ARENA - 8);
  ctx.shadowBlur = 0;

  (S.buildings || []).forEach(function(bld){
    if (!bld.alive){
      /* 废墟空地：碎块散布 */
      ctx.fillStyle = "rgba(55,65,81,.35)";
      ctx.fillRect(bld.x, bld.y, bld.w, bld.h);
      for (var ri=0; ri<16; ri++){
        var rx = bld.x + ((ri*53 + bld.seed*7) % 100)/100 * bld.w;
        var ry = bld.y + ((ri*71 + bld.seed*13) % 100)/100 * bld.h;
        var rs = 7 + ((ri*29 + bld.seed) % 16);
        ctx.fillStyle = ri % 3 ? "rgba(107,114,128,.75)" : "rgba(75,85,99,.85)";
        ctx.save(); ctx.translate(rx, ry); ctx.rotate(ri*0.7 + bld.seed);
        ctx.fillRect(-rs/2, -rs/3, rs, rs*0.66);
        ctx.restore();
      }
      return;
    }
    /* 楼影 + 灰黑楼体 + 屋顶 */
    ctx.fillStyle = "rgba(0,0,0,.5)";
    ctx.fillRect(bld.x + 10, bld.y + 14, bld.w, bld.h);
    var bg = ctx.createLinearGradient(bld.x, bld.y, bld.x + bld.w, bld.y + bld.h);
    bg.addColorStop(0, "#2b303c"); bg.addColorStop(0.55, "#1b1f28"); bg.addColorStop(1, "#11141b");
    ctx.fillStyle = bg;
    ctx.fillRect(bld.x, bld.y, bld.w, bld.h);
    ctx.fillStyle = "#343b4a";
    ctx.fillRect(bld.x + 12, bld.y + 12, bld.w - 24, bld.h - 24);
    ctx.strokeStyle = "rgba(156,163,175,.55)"; ctx.lineWidth = 2.5;
    ctx.strokeRect(bld.x + 1.5, bld.y + 1.5, bld.w - 3, bld.h - 3);
    ctx.strokeStyle = "rgba(17,20,27,.8)"; ctx.lineWidth = 2;
    ctx.strokeRect(bld.x + 12, bld.y + 12, bld.w - 24, bld.h - 24);
    /* 窗户：部分亮灯（位置由 seed 固定，不闪烁乱跳） */
    for (var wy=0; wy<5; wy++) for (var wx=0; wx<6; wx++){
      var lit = ((wx*7 + wy*13 + bld.seed) % 5) < 2;
      ctx.fillStyle = lit ? "rgba(253,224,71,.75)" : "rgba(100,116,139,.4)";
      ctx.fillRect(bld.x + 24 + wx*(bld.w - 48)/6, bld.y + 24 + wy*(bld.h - 48)/5, 13, 16);
    }
    /* 受击闪白 + 裂纹（血越少裂越多） */
    if (bld.flash > 0){
      ctx.fillStyle = "rgba(255,255,255," + Math.min(0.45, bld.flash*2.2) + ")";
      ctx.fillRect(bld.x, bld.y, bld.w, bld.h);
    }
    var hpFrac = bld.hp / bld.maxHp;
    if (hpFrac < 0.99){
      ctx.strokeStyle = "rgba(0,0,0,.75)"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
      var cracks = hpFrac < 0.34 ? 5 : hpFrac < 0.67 ? 3 : 2;
      for (var ci=0; ci<cracks; ci++){
        var cx0 = bld.x + bld.w*(0.2 + 0.16*ci), cy0 = bld.y + 14;
        ctx.beginPath();
        ctx.moveTo(cx0, cy0);
        ctx.lineTo(cx0 + 14 - ci*5, cy0 + bld.h*0.34);
        ctx.lineTo(cx0 - 8 + ci*4, cy0 + bld.h*0.62);
        ctx.lineTo(cx0 + 10, cy0 + bld.h*0.88);
        ctx.stroke();
      }
      /* 楼血条 */
      ctx.fillStyle = "rgba(0,0,0,.65)";
      ctx.fillRect(bld.x + 14, bld.y - 15, bld.w - 28, 8);
      ctx.fillStyle = hpFrac < 0.34 ? "#f87171" : "#fbbf24";
      ctx.fillRect(bld.x + 15, bld.y - 14, (bld.w - 30) * Math.max(0, hpFrac), 6);
    }
  });

  /* 补给：回血绿十字 / 加伤橙剑，脉冲光圈 + 标签 */
  (S.supplies || []).forEach(function(sup){
    var pulse = 1 + Math.sin(t*5 + sup.x)*0.1;
    var col = sup.kind === "heal" ? "#4ade80" : "#fb923c";
    ctx.save();
    ctx.shadowColor = col; ctx.shadowBlur = 18;
    ctx.strokeStyle = col; ctx.lineWidth = 3;
    circle(ctx, sup.x, sup.y, sup.r*pulse); ctx.stroke();
    ctx.fillStyle = "rgba(5,10,16,.82)";
    circle(ctx, sup.x, sup.y, sup.r*0.82); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = col;
    if (sup.kind === "heal"){
      ctx.fillRect(sup.x - 4, sup.y - 12, 8, 24);
      ctx.fillRect(sup.x - 12, sup.y - 4, 24, 8);
    } else {
      ctx.save(); ctx.translate(sup.x, sup.y); ctx.rotate(-0.6);
      ctx.beginPath();
      ctx.moveTo(14, 0); ctx.lineTo(2, -4.5); ctx.lineTo(-6, -4.5);
      ctx.lineTo(-6, 4.5); ctx.lineTo(2, 4.5);
      ctx.closePath(); ctx.fill();
      ctx.fillRect(-11, -2.5, 5, 5);
      ctx.restore();
    }
    ctx.font = "900 17px 'PingFang SC','Microsoft YaHei',sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(0,0,0,.8)"; ctx.lineWidth = 4;
    var label = sup.kind === "heal" ? "回血" : "加伤";
    ctx.strokeText(label, sup.x, sup.y - sup.r - 14);
    ctx.fillText(label, sup.x, sup.y - sup.r - 14);
    ctx.restore();
  });
  ctx.restore();
}

/* ================= 绘制竞技场 ================= */
var arenaCtx = $("arena").getContext("2d");

/* 咒术交流会背景：代码绘制的扁平手绘风禅院家（不用图片，与原身宿傩领域/网格斩同一做法）——
   上沿大宅（深色瓦顶+屋脊、五扇障子门、木走廊），右侧枯山水庭院（碎石耙纹+两棵松+石灯笼），
   左侧一棵松+石灯笼，中间石板大院，下沿木栅栏+带小瓦顶的大门；整体暗色调带紫。
   按 600 逻辑场地作画，缩放适配 ARENA。 */
function drawZeninPine(ctx, x, y, s){
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.strokeStyle = "#4a3220"; ctx.lineCap = "round";
  ctx.lineWidth = 9;
  ctx.beginPath(); ctx.moveTo(0, 46); ctx.quadraticCurveTo(-7, 18, 3, -6); ctx.stroke();
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(0, 8); ctx.quadraticCurveTo(-24, -2, -38, -14); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(2, -2); ctx.quadraticCurveTo(24, -10, 36, -24); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(3, -6); ctx.quadraticCurveTo(6, -26, 0, -40); ctx.stroke();
  var blobs = [[-40,-20,30,15],[38,-30,32,16],[0,-48,36,18],[-16,-34,30,15],[20,-14,26,13]];
  blobs.forEach(function(bl, i){
    ctx.fillStyle = i % 2 ? "#26513a" : "#1d4230";
    ctx.beginPath(); ctx.ellipse(bl[0], bl[1], bl[2], bl[3], 0, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = "rgba(94,168,120,.35)";
    ctx.beginPath(); ctx.ellipse(bl[0]-4, bl[1]-5, bl[2]*0.62, bl[3]*0.55, 0, 0, Math.PI*2); ctx.fill();
  });
  ctx.restore();
}
function drawZeninLantern(ctx, x, y, s){
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = "rgba(0,0,0,.35)";
  ctx.beginPath(); ctx.ellipse(0, 34, 22, 6, 0, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = "#6e7387"; ctx.fillRect(-15, 26, 30, 8);          /* 基座 */
  ctx.fillStyle = "#7d8296"; ctx.fillRect(-5, 2, 10, 24);           /* 柱 */
  ctx.fillStyle = "#6e7387"; ctx.fillRect(-14, -4, 28, 7);          /* 中台 */
  ctx.fillStyle = "#8a8fa3"; ctx.fillRect(-12, -24, 24, 20);        /* 火袋 */
  ctx.fillStyle = "rgba(251,191,36,.9)"; ctx.fillRect(-6, -19, 12, 11); /* 灯火 */
  ctx.strokeStyle = "rgba(30,28,46,.7)"; ctx.lineWidth = 2;
  ctx.strokeRect(-12, -24, 24, 20);
  ctx.fillStyle = "#565b6e";                                        /* 笠 */
  ctx.beginPath();
  ctx.moveTo(-22, -24); ctx.lineTo(-12, -38); ctx.lineTo(12, -38); ctx.lineTo(22, -24);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#7d8296"; circle(ctx, 0, -42, 5); ctx.fill();    /* 宝珠 */
  ctx.restore();
}
function drawZeninMap(ctx){
  ctx.save();
  ctx.scale(ARENA/600, ARENA/600);
  /* 底色：暗紫夜色 */
  var bg = ctx.createLinearGradient(0, 0, 0, 600);
  bg.addColorStop(0, "#221a3d"); bg.addColorStop(0.55, "#191331"); bg.addColorStop(1, "#100c22");
  ctx.fillStyle = bg; ctx.fillRect(-20, -20, 640, 640);

  /* ---- 中段地面（大宅与栅栏之间） ---- */
  ctx.fillStyle = "#1e1934"; ctx.fillRect(0, 182, 600, 318);
  /* 左侧苔地 + 踏脚石 */
  ctx.fillStyle = "rgba(34,62,44,.55)";
  [[58,238,52,20],[44,392,46,18],[84,478,44,16]].forEach(function(m){
    ctx.beginPath(); ctx.ellipse(m[0], m[1], m[2], m[3], 0, 0, Math.PI*2); ctx.fill();
  });
  ctx.fillStyle = "#55506e";
  [[66,352],[52,382],[70,412]].forEach(function(st){
    ctx.beginPath(); ctx.ellipse(st[0], st[1], 15, 8, 0.3, 0, Math.PI*2); ctx.fill();
  });

  /* ---- 中央石板大院 ---- */
  ctx.fillStyle = "#4d4866"; ctx.fillRect(132, 192, 336, 308);
  for (var rI=0; rI<7; rI++) for (var cI=0; cI<6; cI++){
    ctx.fillStyle = (rI + cI) % 2 ? "rgba(255,255,255,.045)" : "rgba(0,0,0,.07)";
    ctx.fillRect(132 + cI*56, 192 + rI*44, 56, 44);
  }
  ctx.strokeStyle = "rgba(16,12,30,.6)"; ctx.lineWidth = 2;
  for (var gx2=132; gx2<=468; gx2+=56){ ctx.beginPath(); ctx.moveTo(gx2, 192); ctx.lineTo(gx2, 500); ctx.stroke(); }
  for (var gy2=192; gy2<=500; gy2+=44){ ctx.beginPath(); ctx.moveTo(132, gy2); ctx.lineTo(468, gy2); ctx.stroke(); }
  ctx.strokeStyle = "rgba(168,85,247,.20)"; ctx.lineWidth = 3;
  circle(ctx, 300, 346, 48); ctx.stroke();
  ctx.strokeStyle = "rgba(10,8,22,.65)"; ctx.lineWidth = 3;
  ctx.strokeRect(132, 192, 336, 308);

  /* ---- 右侧枯山水庭院 ---- */
  ctx.fillStyle = "#7b7590"; ctx.fillRect(468, 192, 132, 308);
  ctx.strokeStyle = "rgba(42,38,62,.38)"; ctx.lineWidth = 2;
  for (var rk=1; rk<=5; rk++){
    ctx.beginPath(); ctx.ellipse(534, 332, rk*17, rk*11, 0, 0, Math.PI*2); ctx.stroke();
  }
  for (var rl=0; rl<4; rl++){
    ctx.beginPath();
    ctx.moveTo(476, 448 + rl*13);
    ctx.quadraticCurveTo(534, 442 + rl*13, 592, 448 + rl*13);
    ctx.stroke();
  }
  ctx.fillStyle = "#4c4a5e"; /* 庭石 */
  ctx.beginPath();
  ctx.moveTo(514, 340); ctx.lineTo(524, 318); ctx.lineTo(542, 314); ctx.lineTo(552, 340);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#5d5b70";
  ctx.beginPath();
  ctx.moveTo(522, 340); ctx.lineTo(530, 324); ctx.lineTo(544, 322); ctx.lineTo(550, 340);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#382a1e"; ctx.lineWidth = 5;
  ctx.strokeRect(470, 194, 128, 304);

  /* 松树与石灯笼：左侧一松一灯，右侧两松一灯 */
  drawZeninPine(ctx, 62, 292, 1.05);
  drawZeninLantern(ctx, 64, 448, 1);
  drawZeninPine(ctx, 550, 248, 0.78);
  drawZeninLantern(ctx, 504, 404, 0.9);
  drawZeninPine(ctx, 556, 462, 0.85);

  /* ---- 上沿：禅院家大宅 ---- */
  /* 障子门墙面 */
  ctx.fillStyle = "#38291d"; ctx.fillRect(0, 92, 600, 60);
  for (var dI=0; dI<5; dI++){
    var dx = 50 + dI*102;
    ctx.fillStyle = "#d6cbae"; ctx.fillRect(dx, 96, 92, 52);
    ctx.strokeStyle = "rgba(66,50,34,.6)"; ctx.lineWidth = 2;
    for (var dv=1; dv<3; dv++){ ctx.beginPath(); ctx.moveTo(dx + dv*92/3, 96); ctx.lineTo(dx + dv*92/3, 148); ctx.stroke(); }
    for (var dh=1; dh<4; dh++){ ctx.beginPath(); ctx.moveTo(dx, 96 + dh*13); ctx.lineTo(dx + 92, 96 + dh*13); ctx.stroke(); }
    ctx.strokeStyle = "#241a10"; ctx.lineWidth = 4;
    ctx.strokeRect(dx, 96, 92, 52);
  }
  /* 木走廊：木板竖线 + 前沿横梁 */
  ctx.fillStyle = "#54402e"; ctx.fillRect(0, 152, 600, 30);
  ctx.strokeStyle = "rgba(0,0,0,.38)"; ctx.lineWidth = 2;
  for (var px=12; px<600; px+=24){ ctx.beginPath(); ctx.moveTo(px, 152); ctx.lineTo(px, 182); ctx.stroke(); }
  ctx.fillStyle = "#33241a"; ctx.fillRect(0, 176, 600, 6);
  ctx.fillStyle = "rgba(0,0,0,.32)"; ctx.fillRect(0, 182, 600, 10);
  /* 深色瓦顶：瓦片横线 + 屋脊 */
  ctx.fillStyle = "#262040";
  ctx.beginPath();
  ctx.moveTo(2, 94); ctx.lineTo(72, 20); ctx.lineTo(528, 20); ctx.lineTo(598, 94);
  ctx.closePath(); ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(2, 94); ctx.lineTo(72, 20); ctx.lineTo(528, 20); ctx.lineTo(598, 94);
  ctx.closePath(); ctx.clip();
  ctx.strokeStyle = "rgba(148,140,190,.30)"; ctx.lineWidth = 2.5;
  [38, 54, 70, 84].forEach(function(ty){
    ctx.beginPath(); ctx.moveTo(0, ty); ctx.lineTo(600, ty); ctx.stroke();
  });
  ctx.strokeStyle = "rgba(0,0,0,.28)"; ctx.lineWidth = 2;
  for (var tx=30; tx<600; tx+=30){ ctx.beginPath(); ctx.moveTo(tx, 16); ctx.lineTo(tx - 14, 96); ctx.stroke(); }
  ctx.restore();
  ctx.fillStyle = "#17122c"; ctx.fillRect(64, 8, 472, 14);          /* 屋脊 */
  ctx.fillStyle = "#2e2650";
  ctx.fillRect(56, 4, 16, 22); ctx.fillRect(528, 4, 16, 22);        /* 脊端 */
  ctx.fillStyle = "rgba(0,0,0,.45)"; ctx.fillRect(0, 92, 600, 5);   /* 檐下阴影 */

  /* ---- 下沿：木栅栏 + 大门 ---- */
  ctx.fillStyle = "#4a3626"; ctx.fillRect(0, 516, 600, 80);
  ctx.strokeStyle = "rgba(0,0,0,.42)"; ctx.lineWidth = 2.5;
  [535, 554, 573].forEach(function(fy){
    ctx.beginPath(); ctx.moveTo(0, fy); ctx.lineTo(600, fy); ctx.stroke();
  });
  ctx.fillStyle = "#33241a";
  for (var fp=18; fp<600; fp+=60) ctx.fillRect(fp, 508, 11, 90);
  /* 门前石板路 */
  ctx.fillStyle = "#55506e"; ctx.fillRect(272, 500, 56, 20);
  ctx.strokeStyle = "rgba(16,12,30,.6)"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(300, 500); ctx.lineTo(300, 520); ctx.stroke();
  /* 大门：门柱 + 双扇木门 + 小瓦顶 */
  ctx.fillStyle = "#5d4630"; ctx.fillRect(248, 524, 104, 72);
  ctx.strokeStyle = "rgba(0,0,0,.4)"; ctx.lineWidth = 2;
  for (var gd=261; gd<352; gd+=13){ ctx.beginPath(); ctx.moveTo(gd, 524); ctx.lineTo(gd, 596); ctx.stroke(); }
  ctx.strokeStyle = "#241a10"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(300, 524); ctx.lineTo(300, 596); ctx.stroke();
  ctx.strokeStyle = "#1c140d"; ctx.lineWidth = 3;
  circle(ctx, 288, 562, 7); ctx.stroke();
  circle(ctx, 312, 562, 7); ctx.stroke();
  ctx.fillStyle = "#2c2018";
  ctx.fillRect(232, 502, 16, 96); ctx.fillRect(352, 502, 16, 96);
  ctx.fillStyle = "#262040";
  ctx.beginPath();
  ctx.moveTo(214, 526); ctx.lineTo(252, 494); ctx.lineTo(348, 494); ctx.lineTo(386, 526);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(148,140,190,.32)"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(228, 516); ctx.lineTo(372, 516); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(242, 505); ctx.lineTo(358, 505); ctx.stroke();
  ctx.fillStyle = "#17122c"; ctx.fillRect(248, 486, 104, 10);

  /* 暗紫罩 + 四周暗角 + 紫色边界框：压住亮度，保证球与血量看得清 */
  ctx.fillStyle = "rgba(14,10,30,.16)"; ctx.fillRect(-20, -20, 640, 640);
  var vg = ctx.createRadialGradient(300, 300, 252, 300, 300, 468);
  vg.addColorStop(0, "rgba(8,6,20,0)");
  vg.addColorStop(1, "rgba(8,6,20,.40)");
  ctx.fillStyle = vg; ctx.fillRect(-20, -20, 640, 640);
  ctx.strokeStyle = "rgba(168,85,247,.55)"; ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 592, 592);
  ctx.restore();
}
/* 新宿背景：代码绘制扁平手绘风（与咒术交流会禅院家同一做法，全部代码画、不用图片）——
   上部四栋废墟大楼与可破坏建筑矩形对齐（深色楼板、断口、露出的钢筋、碎石），
   地面街道网格带车道虚线，中央大坑是 Boss 生成点（紫色虚线圈标出），
   地上裂缝、碎石、几点余烬，底部队伍生成区浅色长条（2v1 两个紫点 / 3v1 三个紫点），
   整体暗灰色调带紫，场地四周紫色边界框。按 1500 逻辑场地作画。 */
function bossMapHash(n){ var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
function drawBossShinjukuMap(ctx, t){
  ctx.save();
  /* 底色：暗灰带紫 */
  var bg = ctx.createLinearGradient(0, 0, 0, ARENA);
  bg.addColorStop(0, "#211d2e"); bg.addColorStop(0.5, "#1a1826"); bg.addColorStop(1, "#14121e");
  ctx.fillStyle = bg; ctx.fillRect(-20, -20, ARENA + 40, ARENA + 40);

  /* 街道网格：横竖马路 + 车道虚线 */
  ctx.fillStyle = "rgba(255,255,255,.035)";
  [375, 750, 1125].forEach(function(rx){ ctx.fillRect(rx - 55, 0, 110, ARENA); });
  [375, 750, 1125].forEach(function(ry){ ctx.fillRect(0, ry - 55, ARENA, 110); });
  ctx.strokeStyle = "rgba(216,180,254,.16)"; ctx.lineWidth = 3; ctx.setLineDash([34, 30]);
  [375, 750, 1125].forEach(function(rx){
    ctx.beginPath(); ctx.moveTo(rx, 0); ctx.lineTo(rx, ARENA); ctx.stroke();
  });
  [375, 750, 1125].forEach(function(ry){
    ctx.beginPath(); ctx.moveTo(0, ry); ctx.lineTo(ARENA, ry); ctx.stroke();
  });
  ctx.setLineDash([]);
  /* 街区地面微差 */
  for (var bx=0; bx<4; bx++) for (var by=0; by<4; by++){
    if ((bx + by) % 2) continue;
    ctx.fillStyle = "rgba(255,255,255,.018)";
    ctx.fillRect(bx*375 + 58, by*375 + 58, 259, 259);
  }

  /* 地面裂缝 */
  ctx.strokeStyle = "rgba(0,0,0,.55)"; ctx.lineWidth = 3; ctx.lineCap = "round";
  for (var ci=0; ci<14; ci++){
    var cx0 = 80 + bossMapHash(ci*3+1) * (ARENA - 160);
    var cy0 = 380 + bossMapHash(ci*3+2) * (ARENA - 460);
    var ca = bossMapHash(ci*3+3) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx0, cy0);
    var px = cx0, py = cy0;
    for (var cs=0; cs<4; cs++){
      ca += (bossMapHash(ci*7+cs) - 0.5) * 1.1;
      px += Math.cos(ca) * (34 + bossMapHash(ci*11+cs) * 40);
      py += Math.sin(ca) * (34 + bossMapHash(ci*13+cs) * 40);
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  /* 碎石散布 */
  for (var ri=0; ri<70; ri++){
    var rx2 = bossMapHash(ri*5+21) * ARENA;
    var ry2 = 340 + bossMapHash(ri*5+22) * (ARENA - 380);
    var rs2 = 6 + bossMapHash(ri*5+23) * 15;
    ctx.fillStyle = ri % 3 ? "rgba(107,114,128,.5)" : "rgba(75,85,99,.6)";
    ctx.save(); ctx.translate(rx2, ry2); ctx.rotate(bossMapHash(ri*5+24) * 3);
    ctx.fillRect(-rs2/2, -rs2/3, rs2, rs2*0.66);
    ctx.restore();
  }
  /* 余烬 */
  for (var ei=0; ei<16; ei++){
    var ex = bossMapHash(ei*9+41) * ARENA;
    var ey = 360 + bossMapHash(ei*9+42) * (ARENA - 420);
    var flick = 0.45 + 0.55 * Math.abs(Math.sin(t*2.6 + ei*1.7));
    ctx.globalAlpha = flick * 0.85;
    ctx.fillStyle = ei % 2 ? "#f97316" : "#fbbf24";
    circle(ctx, ex, ey, 3.2 + (ei % 3)); ctx.fill();
    ctx.globalAlpha = flick * 0.25;
    circle(ctx, ex, ey, 9 + (ei % 3)*2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  /* 中央大坑：Boss 生成点 */
  var pitG = ctx.createRadialGradient(ARENA/2, ARENA/2, 30, ARENA/2, ARENA/2, 205);
  pitG.addColorStop(0, "#0a0812"); pitG.addColorStop(0.72, "#16121f"); pitG.addColorStop(1, "rgba(22,18,31,0)");
  ctx.fillStyle = pitG;
  circle(ctx, ARENA/2, ARENA/2, 205); ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,.7)"; ctx.lineWidth = 7;
  ctx.beginPath();
  for (var pa=0; pa<=24; pa++){
    var pang = pa/24 * Math.PI * 2;
    var prad = 168 + bossMapHash(pa*3+61) * 26;
    var pxx = ARENA/2 + Math.cos(pang) * prad, pyy = ARENA/2 + Math.sin(pang) * prad;
    if (pa === 0) ctx.moveTo(pxx, pyy); else ctx.lineTo(pxx, pyy);
  }
  ctx.stroke();
  /* 坑边碎石 */
  for (var pri=0; pri<22; pri++){
    var pra = bossMapHash(pri*7+71) * Math.PI * 2;
    var prr = 178 + bossMapHash(pri*7+72) * 46;
    var prs = 8 + bossMapHash(pri*7+73) * 16;
    ctx.fillStyle = pri % 2 ? "rgba(107,114,128,.75)" : "rgba(71,85,105,.8)";
    ctx.save();
    ctx.translate(ARENA/2 + Math.cos(pra)*prr, ARENA/2 + Math.sin(pra)*prr);
    ctx.rotate(bossMapHash(pri*7+74) * 3);
    ctx.fillRect(-prs/2, -prs/3, prs, prs*0.66);
    ctx.restore();
  }
  /* 紫色虚线圈标出 Boss 生成点 */
  ctx.strokeStyle = "rgba(168,85,247,.85)"; ctx.lineWidth = 4;
  ctx.setLineDash([22, 16]); ctx.lineDashOffset = -t * 26;
  circle(ctx, ARENA/2, ARENA/2, 222); ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = "rgba(168,85,247,.28)"; ctx.lineWidth = 2.5;
  circle(ctx, ARENA/2, ARENA/2, 244); ctx.stroke();

  /* 底部队伍生成区：浅色长条 + 紫点（2v1 两个 / 3v1 三个，与出生位置对齐） */
  ctx.fillStyle = "rgba(203,213,225,.16)";
  ctx.fillRect(300, 1322, 900, 136);
  ctx.strokeStyle = "rgba(203,213,225,.4)"; ctx.lineWidth = 3;
  ctx.strokeRect(300, 1322, 900, 136);
  var teamSize = S.teamSize || 2;
  for (var ti=0; ti<teamSize; ti++){
    var sx = ARENA/2 + (ti - (teamSize - 1)/2) * 300;
    ctx.fillStyle = "rgba(168,85,247,.9)";
    circle(ctx, sx, ARENA - 110, 13); ctx.fill();
    ctx.strokeStyle = "rgba(216,180,254,.75)"; ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]); ctx.lineDashOffset = t * 18;
    circle(ctx, sx, ARENA - 110, 34); ctx.stroke();
    ctx.setLineDash([]);
  }

  /* 上部四栋废墟大楼：与可破坏建筑矩形对齐 */
  (S.buildings || []).forEach(function(bld){
    if (!bld.alive){
      /* 打碎后：废墟空地碎石 */
      ctx.fillStyle = "rgba(55,65,81,.35)";
      ctx.fillRect(bld.x, bld.y, bld.w, bld.h);
      for (var dri=0; dri<26; dri++){
        var drx = bld.x + bossMapHash(dri*5+bld.seed) * bld.w;
        var dry = bld.y + bossMapHash(dri*5+bld.seed+1) * bld.h;
        var drs = 9 + bossMapHash(dri*5+bld.seed+2) * 22;
        ctx.fillStyle = dri % 3 ? "rgba(107,114,128,.75)" : "rgba(75,85,99,.85)";
        ctx.save(); ctx.translate(drx, dry); ctx.rotate(bossMapHash(dri*5+bld.seed+3) * 3);
        ctx.fillRect(-drs/2, -drs/3, drs, drs*0.66);
        ctx.restore();
      }
      return;
    }
    /* 楼影 */
    ctx.fillStyle = "rgba(0,0,0,.5)";
    ctx.fillRect(bld.x + 12, bld.y + 16, bld.w, bld.h);
    /* 深色楼板（断口：右上与左下缺角） */
    var bg2 = ctx.createLinearGradient(bld.x, bld.y, bld.x + bld.w, bld.y + bld.h);
    bg2.addColorStop(0, "#2e2a3d"); bg2.addColorStop(0.55, "#211d2e"); bg2.addColorStop(1, "#171423");
    ctx.fillStyle = bg2;
    ctx.beginPath();
    ctx.moveTo(bld.x, bld.y + 34);
    ctx.lineTo(bld.x + 40, bld.y);
    ctx.lineTo(bld.x + bld.w - 64, bld.y);
    ctx.lineTo(bld.x + bld.w - 30, bld.y + 26);
    ctx.lineTo(bld.x + bld.w, bld.y + 18);
    ctx.lineTo(bld.x + bld.w, bld.y + bld.h - 40);
    ctx.lineTo(bld.x + bld.w - 44, bld.y + bld.h);
    ctx.lineTo(bld.x + 52, bld.y + bld.h);
    ctx.lineTo(bld.x + 18, bld.y + bld.h - 30);
    ctx.lineTo(bld.x, bld.y + bld.h - 58);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(167,139,250,.4)"; ctx.lineWidth = 3;
    ctx.stroke();
    /* 楼板分层线 */
    ctx.strokeStyle = "rgba(0,0,0,.5)"; ctx.lineWidth = 3;
    for (var fl=1; fl<4; fl++){
      ctx.beginPath();
      ctx.moveTo(bld.x + 10, bld.y + fl*bld.h/4);
      ctx.lineTo(bld.x + bld.w - 10, bld.y + fl*bld.h/4);
      ctx.stroke();
    }
    /* 破窗：多数黑洞、个别残光 */
    for (var wy=0; wy<4; wy++) for (var wx=0; wx<5; wx++){
      var lit = ((wx*7 + wy*13 + bld.seed) % 7) === 0;
      ctx.fillStyle = lit ? "rgba(251,191,36,.55)" : "rgba(8,6,14,.85)";
      ctx.fillRect(bld.x + 26 + wx*(bld.w - 52)/5, bld.y + 24 + wy*(bld.h - 48)/4, 20, 26);
    }
    /* 断口露出的钢筋 */
    ctx.strokeStyle = "rgba(156,163,175,.9)"; ctx.lineWidth = 3.5; ctx.lineCap = "round";
    for (var rbi=0; rbi<6; rbi++){
      var rbx = bld.x + bld.w - 58 + rbi*10;
      ctx.beginPath();
      ctx.moveTo(rbx, bld.y + 8);
      ctx.quadraticCurveTo(rbx + 8, bld.y - 16 - (rbi%3)*7, rbx + 20 + (rbi%2)*9, bld.y - 22 - (rbi%3)*6);
      ctx.stroke();
    }
    for (var rbi2=0; rbi2<4; rbi2++){
      var rby = bld.y + bld.h - 52 + rbi2*11;
      ctx.beginPath();
      ctx.moveTo(bld.x + 6, rby);
      ctx.quadraticCurveTo(bld.x - 14, rby + 6, bld.x - 20 - (rbi2%2)*8, rby + 16);
      ctx.stroke();
    }
    /* 楼脚碎石 */
    for (var fri=0; fri<10; fri++){
      var frx = bld.x + bossMapHash(fri*7+bld.seed+31) * bld.w;
      var fry = bld.y + bld.h - 6 + bossMapHash(fri*7+bld.seed+32) * 26;
      var frs = 8 + bossMapHash(fri*7+bld.seed+33) * 15;
      ctx.fillStyle = fri % 2 ? "rgba(107,114,128,.7)" : "rgba(75,85,99,.8)";
      ctx.save(); ctx.translate(frx, fry); ctx.rotate(bossMapHash(fri*7+bld.seed+34) * 3);
      ctx.fillRect(-frs/2, -frs/3, frs, frs*0.66);
      ctx.restore();
    }
    /* 受击闪白 + 裂纹 + 楼血条（同死灭回游口径） */
    if (bld.flash > 0){
      ctx.fillStyle = "rgba(255,255,255," + Math.min(0.45, bld.flash*2.2) + ")";
      ctx.fillRect(bld.x, bld.y, bld.w, bld.h);
    }
    var hpFrac = bld.hp / bld.maxHp;
    if (hpFrac < 0.99){
      ctx.strokeStyle = "rgba(0,0,0,.75)"; ctx.lineWidth = 3; ctx.lineCap = "round";
      var cracks = hpFrac < 0.34 ? 5 : hpFrac < 0.67 ? 3 : 2;
      for (var cci=0; cci<cracks; cci++){
        var ccx = bld.x + bld.w*(0.2 + 0.16*cci), ccy = bld.y + 16;
        ctx.beginPath();
        ctx.moveTo(ccx, ccy);
        ctx.lineTo(ccx + 16 - cci*5, ccy + bld.h*0.34);
        ctx.lineTo(ccx - 9 + cci*4, ccy + bld.h*0.62);
        ctx.lineTo(ccx + 11, ccy + bld.h*0.88);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(0,0,0,.65)";
      ctx.fillRect(bld.x + 16, bld.y - 18, bld.w - 32, 9);
      ctx.fillStyle = hpFrac < 0.34 ? "#f87171" : "#fbbf24";
      ctx.fillRect(bld.x + 17, bld.y - 17, (bld.w - 34) * Math.max(0, hpFrac), 7);
    }
  });

  /* 补给：同死灭回游（回血绿十字 / 加伤橙剑） */
  (S.supplies || []).forEach(function(sup){
    var pulse = 1 + Math.sin(t*5 + sup.x)*0.1;
    var col = sup.kind === "heal" ? "#4ade80" : "#fb923c";
    ctx.save();
    ctx.shadowColor = col; ctx.shadowBlur = 18;
    ctx.strokeStyle = col; ctx.lineWidth = 3;
    circle(ctx, sup.x, sup.y, sup.r*pulse); ctx.stroke();
    ctx.fillStyle = "rgba(5,10,16,.82)";
    circle(ctx, sup.x, sup.y, sup.r*0.82); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = col;
    if (sup.kind === "heal"){
      ctx.fillRect(sup.x - 4, sup.y - 12, 8, 24);
      ctx.fillRect(sup.x - 12, sup.y - 4, 24, 8);
    } else {
      ctx.save(); ctx.translate(sup.x, sup.y); ctx.rotate(-0.6);
      ctx.beginPath();
      ctx.moveTo(14, 0); ctx.lineTo(2, -4.5); ctx.lineTo(-6, -4.5);
      ctx.lineTo(-6, 4.5); ctx.lineTo(2, 4.5);
      ctx.closePath(); ctx.fill();
      ctx.fillRect(-11, -2.5, 5, 5);
      ctx.restore();
    }
    ctx.font = "900 19px 'PingFang SC','Microsoft YaHei',sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(0,0,0,.8)"; ctx.lineWidth = 4;
    var label = sup.kind === "heal" ? "回血" : "加伤";
    ctx.strokeText(label, sup.x, sup.y - sup.r - 15);
    ctx.fillText(label, sup.x, sup.y - sup.r - 15);
    ctx.restore();
  });

  /* 暗紫罩 + 紫色边界框 */
  ctx.fillStyle = "rgba(20,12,36,.14)"; ctx.fillRect(-20, -20, ARENA + 40, ARENA + 40);
  var vg2 = ctx.createRadialGradient(ARENA/2, ARENA/2, ARENA*0.42, ARENA/2, ARENA/2, ARENA*0.78);
  vg2.addColorStop(0, "rgba(8,6,20,0)");
  vg2.addColorStop(1, "rgba(8,6,20,.42)");
  ctx.fillStyle = vg2; ctx.fillRect(-20, -20, ARENA + 40, ARENA + 40);
  ctx.strokeStyle = "rgba(168,85,247,.6)"; ctx.lineWidth = 5;
  ctx.strokeRect(5, 5, ARENA - 10, ARENA - 10);
  ctx.restore();
}
/* 茈球体外观开关："implosion" = 新版球体（Implosion 帧重绘，平滑风格）；
   改回 "original" 即原版球体。只影响五条悟普通茈的球体绘制，
   拖尾（6 股紫色闪电）、数值、判定一律不走这里。 */
var MURA_BALL_STYLE = "implosion";

/* 原版茈球体：紫色光晕 + 渐变紫球 + 双层旋转粒子环（原样保留，可切换回退） */
function drawMurasakiBallOriginal(ctx, p, t){
  var halo = ctx.createRadialGradient(p.x,p.y,p.r*0.4,p.x,p.y,p.r*2.1);
  halo.addColorStop(0,"rgba(168,85,247,.5)");
  halo.addColorStop(0.6,"rgba(124,58,237,.22)");
  halo.addColorStop(1,"rgba(124,58,237,0)");
  circle(ctx,p.x,p.y,p.r*2.1); ctx.fillStyle=halo; ctx.fill();
  ctx.shadowColor="#a855f7"; ctx.shadowBlur=30;
  var pg = ctx.createRadialGradient(p.x-6,p.y-6,2,p.x,p.y,p.r);
  pg.addColorStop(0,"#faf5ff"); pg.addColorStop(0.35,"#d8b4fe");
  pg.addColorStop(0.7,"#a855f7"); pg.addColorStop(1,"#6d28d9");
  circle(ctx,p.x,p.y,p.r); ctx.fillStyle=pg; ctx.fill();
  ctx.shadowBlur=0;
  ctx.strokeStyle = "rgba(233,213,255,.95)"; ctx.lineWidth = 2.8; ctx.lineCap = "round";
  ctx.beginPath(); ctx.arc(p.x,p.y,p.r+5, t*11, t*11+Math.PI*1.25); ctx.stroke();
  ctx.strokeStyle = "rgba(192,132,252,.8)"; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(p.x,p.y,p.r+11, -t*8, -t*8+Math.PI*0.95); ctx.stroke();
  for (var mpi=0; mpi<8; mpi++){
    var mpa2 = t*9 + mpi*Math.PI/4;
    var mpr = p.r + 8 + Math.sin(t*13 + mpi*1.7)*4;
    ctx.fillStyle = mpi % 2 ? "rgba(233,213,255,.95)" : "rgba(168,85,247,.95)";
    circle(ctx, p.x + Math.cos(mpa2)*mpr, p.y + Math.sin(mpa2)*mpr,
           2.2 + (mpi % 3)); ctx.fill();
  }
}

/* 新版茈球体（Implosion 帧重绘）：外淡紫虚线环（1.7×p.r）+ 白色裂环（1.43×p.r）
   + 中心紫球白芯星芒 + 12 条贴球旋转线。尺寸全部按 p.r 等比（p.r=21 时为预览数值，
   普通五条 17 / 新宿五条 21 / 强化 huge 34 / Boss ×3 自动缩放）。纯绘制，不碰判定。 */
function drawMurasakiBallImplosion(ctx, p, t){
  var R = p.r, k = R/21;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  /* 柔和紫色辉光，把球和外圈线连成一个整体（外沿收到 2.0×p.r，不超出粗线末端） */
  var glow = ctx.createRadialGradient(0, 0, R*0.4, 0, 0, R*2.0);
  glow.addColorStop(0, "rgba(168,85,247,.34)");
  glow.addColorStop(0.55, "rgba(124,58,237,.16)");
  glow.addColorStop(1, "rgba(124,58,237,0)");
  circle(ctx, 0, 0, R*2.0); ctx.fillStyle = glow; ctx.fill();
  function spiralPath(base, r0, r1, bend){
    ctx.beginPath();
    for (var s=0; s<=8; s++){
      var f = s/8, rad = (r0 + (r1-r0)*f)*R, ang = base + bend*f;
      var px = Math.cos(ang)*rad, py = Math.sin(ang)*rad;
      if (s === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
  }
  /* 外圈旋转线：6 条粗漩涡线（暗紫粗底 + 亮紫细线）正向转，起点压进外环、
     末端收到 1.95×p.r 紧贴外紫环（1.7×p.r），螺旋张开幅度同步收小，不再形成第二圈松外环 */
  ctx.shadowColor = "#a855f7"; ctx.shadowBlur = Math.min(48, 12*k);
  for (var vi=0; vi<6; vi++){
    var vBase = t*3.4 + vi*Math.PI/3;
    ctx.strokeStyle = "rgba(76,29,149,.5)"; ctx.lineWidth = 5.2*k;
    spiralPath(vBase, 1.6, 1.95, 0.35); ctx.stroke();
    ctx.strokeStyle = "rgba(196,140,255,.95)"; ctx.lineWidth = 1.7*k;
    spiralPath(vBase, 1.6, 1.95, 0.35); ctx.stroke();
  }
  /* 6 条细线反向转，末端收到 1.85×p.r，同样紧贴着球 */
  ctx.shadowBlur = Math.min(32, 8*k);
  ctx.strokeStyle = "rgba(168,85,247,.75)"; ctx.lineWidth = Math.max(0.8, 1*k);
  for (var ti=0; ti<6; ti++){
    spiralPath(-t*4.6 + ti*Math.PI/3 + Math.PI/6, 1.65, 1.85, -0.25); ctx.stroke();
  }
  ctx.shadowBlur = 0;
  /* 被吸入的光点：1.95×p.r → 1.6×p.r（不超出粗线末端），越靠近越亮 */
  for (var di=0; di<12; di++){
    var dPh = (di*0.618034 + t*0.55) % 1;
    var dRad = (1.95 - 0.35*dPh)*R;
    var dAng = di*2.399963 + t*3.4 + dPh*0.9;
    ctx.globalAlpha = 0.25 + 0.65*dPh;
    ctx.fillStyle = di % 2 ? "#e9d5ff" : "#c48cff";
    circle(ctx, Math.cos(dAng)*dRad, Math.sin(dAng)*dRad, (1.1 + 1.3*dPh)*k); ctx.fill();
  }
  /* 两环之间的白色小光点：1.66×p.r → 1.47×p.r 缓慢向内漂（内白环 1.43 与外紫环 1.7 之间） */
  for (var wi=0; wi<14; wi++){
    var wPh = (wi*0.754877 + t*0.18) % 1;
    var wRad = (1.66 - 0.19*wPh)*R;
    var wAng = wi*2.399963 + t*0.7;
    ctx.globalAlpha = Math.sin(Math.PI*wPh)*0.9;
    ctx.fillStyle = "#ffffff";
    circle(ctx, Math.cos(wAng)*wRad, Math.sin(wAng)*wRad, 1.4*k); ctx.fill();
  }
  ctx.globalAlpha = 1;
  /* 中心紫球：径向渐变白芯 → 淡紫 → 紫色辉光，轻微呼吸脉动 ±12% */
  var ballR = R*1.05*(1 + 0.12*Math.sin(t*5.2));
  ctx.shadowColor = "#a855f7"; ctx.shadowBlur = Math.min(64, 26*k);
  var bg = ctx.createRadialGradient(-R*0.25, -R*0.25, 1, 0, 0, ballR);
  bg.addColorStop(0, "#ffffff"); bg.addColorStop(0.32, "#e9d5ff");
  bg.addColorStop(0.58, "#c48cff"); bg.addColorStop(0.82, "#a855f7");
  bg.addColorStop(1, "rgba(109,40,217,.92)");
  circle(ctx, 0, 0, ballR); ctx.fillStyle = bg; ctx.fill();
  /* 白芯 */
  var coreR = R*0.33*(1 + 0.08*Math.sin(t*5.2));
  ctx.shadowColor = "#ffffff"; ctx.shadowBlur = Math.min(48, 16*k);
  var cg = ctx.createRadialGradient(0, 0, 0, 0, 0, coreR);
  cg.addColorStop(0, "#ffffff"); cg.addColorStop(0.55, "rgba(255,255,255,.95)");
  cg.addColorStop(1, "rgba(216,180,254,0)");
  circle(ctx, 0, 0, coreR); ctx.fillStyle = cg; ctx.fill();
  /* 8 根白色星芒，随时间缓慢旋转 */
  ctx.fillStyle = "rgba(255,255,255,.9)";
  ctx.shadowBlur = Math.min(32, 10*k);
  for (var si=0; si<8; si++){
    var sAng = t*1.6 + si*Math.PI/4;
    var sLen = (si % 2 ? 1.12 : 1.28)*R;
    var sCos = Math.cos(sAng), sSin = Math.sin(sAng);
    ctx.beginPath();
    ctx.moveTo(sCos*R*0.16 - sSin*2.2*k, sSin*R*0.16 + sCos*2.2*k);
    ctx.lineTo(sCos*sLen, sSin*sLen);
    ctx.lineTo(sCos*R*0.16 + sSin*2.2*k, sSin*R*0.16 - sCos*2.2*k);
    ctx.closePath(); ctx.fill();
  }
  /* 中间白色裂环：虚线反向转，带白色辉光 */
  ctx.shadowColor = "#ffffff"; ctx.shadowBlur = Math.min(40, 12*k);
  ctx.strokeStyle = "rgba(255,255,255,.95)"; ctx.lineWidth = 1.8*k;
  ctx.setLineDash([7*k, 4*k]); ctx.lineDashOffset = t*68*k;
  circle(ctx, 0, 0, R*1.43); ctx.stroke();
  ctx.setLineDash([]);
  /* 裂环上 12 根小尖刺，随环反向转 */
  ctx.lineWidth = 1.5*k;
  for (var pi2=0; pi2<12; pi2++){
    var pAng = -t*1.9 + pi2*Math.PI/6;
    var pLen = (4 + ((pi2*37) % 4))*k;
    ctx.beginPath();
    ctx.moveTo(Math.cos(pAng)*R*1.43, Math.sin(pAng)*R*1.43);
    ctx.lineTo(Math.cos(pAng)*(R*1.43 + pLen), Math.sin(pAng)*(R*1.43 + pLen));
    ctx.stroke();
  }
  /* 最外淡紫虚线环：缓慢正向转，带紫色辉光 */
  ctx.shadowColor = "#a855f7"; ctx.shadowBlur = Math.min(44, 14*k);
  ctx.strokeStyle = "rgba(216,180,254,.9)"; ctx.lineWidth = 2*k;
  ctx.setLineDash([3*k, 6*k]); ctx.lineDashOffset = -t*44*k;
  circle(ctx, 0, 0, R*1.7); ctx.stroke();
  ctx.setLineDash([]);
  /* 环上 14 个小亮点随环转 */
  ctx.fillStyle = "#d8b4fe";
  for (var oi=0; oi<14; oi++){
    var oAng = t*1.1 + oi*Math.PI*2/14;
    circle(ctx, Math.cos(oAng)*R*1.7, Math.sin(oAng)*R*1.7, 1.8*k); ctx.fill();
  }
  ctx.shadowBlur = 0;
  ctx.restore();
}
function render(now){
  var ctx = arenaCtx, t = now/1000;
  ctx.setTransform(800/ARENA,0,0,800/ARENA,0,0); /* 画布 800px 映射逻辑场地：咒术交流会 600 更大、球相对更小 */
  ctx.save();
  if (S && S.shake > 0.2 && !S.headless)
    ctx.translate(rand(-S.shake,S.shake)*0.6, rand(-S.shake,S.shake)*0.6);
  var shinjukuMap = !!(S && S.mapId === "shinjuku");
  var cullingMap = !!(S && S.mapId === "culling");
  var bossMap = !!(S && S.mapId === "bossShinjuku");
  var g = ctx.createRadialGradient(ARENA/2,ARENA*0.45,ARENA*0.15,ARENA/2,ARENA/2,ARENA*0.8);
  g.addColorStop(0, cullingMap ? "#16202b" : shinjukuMap ? "#1b1440" : "#10131c");
  g.addColorStop(1, cullingMap ? "#05090f" : shinjukuMap ? "#070512" : "#04060a");
  ctx.fillStyle = g; ctx.fillRect(-14,-14,ARENA+28,ARENA+28);
  ctx.fillStyle = "rgba(255,255,255,.028)";
  for (var gx=25;gx<ARENA;gx+=50) for (var gy=25;gy<ARENA;gy+=50){ circle(ctx,gx,gy,2); ctx.fill(); }
  if (!S){ ctx.restore(); return; }

  if (shinjukuMap) drawZeninMap(ctx); /* 咒术交流会：代码绘制的扁平禅院家背景 */

  if (cullingMap) drawCullingMap(ctx, t);

  if (bossMap) drawBossShinjukuMap(ctx, t); /* 新宿：代码绘制扁平废墟背景 */

  var domainBall = null;
  S.balls.forEach(function(b){ if (b.alive && (b.domainT > 0 || b.domainWindup > 0)) domainBall = b; });
  if (domainBall){
    var trueDom = domainBall.type === "sukunaTrue" || domainBall.domainKind === "ten"; /* 十影领域特效同原身 */
    ctx.fillStyle = trueDom ? "rgba(69,4,12,.55)"
                            : (domainBall.domainT > 0 ? "rgba(90,8,18,.42)" : "rgba(90,8,18,.2)");
    ctx.fillRect(0,0,ARENA,ARENA);
    if (trueDom){
      /* 牛头骨虚影：双角 + 颅骨 + 眼窝（球身之下，不挡血量） */
      ctx.save();
      ctx.translate(ARENA/2,0); ctx.scale(ARENA/400,ARENA/400); ctx.translate(-200,0);
      ctx.globalAlpha = 0.62;
      ctx.strokeStyle = "rgba(231,229,228,.9)"; ctx.lineCap = "round";
      ctx.shadowColor = "#dc2626"; ctx.shadowBlur = 22;
      ctx.lineWidth = 13;
      [-1,1].forEach(function(sd){
        ctx.beginPath();
        ctx.moveTo(200 + sd*52, 92);
        ctx.quadraticCurveTo(200 + sd*128, 74, 200 + sd*150, 18);
        ctx.stroke();
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(200 + sd*118, 62);
        ctx.quadraticCurveTo(200 + sd*150, 52, 200 + sd*158, 24);
        ctx.stroke();
        ctx.lineWidth = 13;
      });
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(231,229,228,.92)";
      ctx.beginPath();
      ctx.ellipse(200, 108, 58, 66, 0, 0, Math.PI*2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(168, 152); ctx.lineTo(232, 152); ctx.lineTo(218, 208); ctx.lineTo(182, 208);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(69,4,12,.95)";
      ctx.beginPath(); ctx.ellipse(176, 104, 15, 20, 0.25, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(224, 104, 15, 20, -0.25, 0, Math.PI*2); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(200, 128); ctx.lineTo(188, 152); ctx.lineTo(212, 152);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(69,4,12,.8)"; ctx.lineWidth = 4;
      for (var tthi=-2; tthi<=2; tthi++){
        ctx.beginPath();
        ctx.moveTo(200 + tthi*13, 178); ctx.lineTo(200 + tthi*13, 202);
        ctx.stroke();
      }
      ctx.fillStyle = "rgba(248,113,113,.95)";
      circle(ctx, 176, 104, 4 + Math.sin(t*8)*1.2); ctx.fill();
      circle(ctx, 224, 104, 4 + Math.cos(t*8)*1.2); ctx.fill();
      ctx.restore();
    }
    /* 神龛剪影 */
    ctx.save();
    ctx.translate(ARENA/2,0); ctx.scale(ARENA/400,ARENA/400); ctx.translate(-200,0);
    ctx.fillStyle = "rgba(20,4,8,.88)";
    ctx.beginPath(); /* 屋顶 */
    ctx.moveTo(118, 66); ctx.quadraticCurveTo(200, 26, 282, 66);
    ctx.lineTo(262, 78); ctx.quadraticCurveTo(200, 50, 138, 78);
    ctx.closePath(); ctx.fill();
    ctx.fillRect(146, 74, 13, 62); ctx.fillRect(241, 74, 13, 62);
    ctx.fillRect(186, 74, 28, 46);
    ctx.fillRect(132, 130, 136, 10);
    ctx.fillStyle = "rgba(248,113,113,.85)";
    circle(ctx, 200, 94, 6 + Math.sin(t*7)*1.6); ctx.fill();
    ctx.restore();
  }

  if (S.gojoDomain && S.time < S.gojoDomain.until){
    ctx.fillStyle = S.gojoDomain.shinjuku ? "rgba(49,24,120,.42)" : "rgba(76,29,149,.30)";
    ctx.fillRect(0,0,ARENA,ARENA);
    if (S.gojoDomain.shinjuku){
      /* 无量空处：蓝紫光晕 + 星空粒子 */
      var dg = ctx.createRadialGradient(ARENA/2,ARENA/2,ARENA*0.1,ARENA/2,ARENA/2,ARENA*0.75);
      dg.addColorStop(0,"rgba(129,140,248,.30)");
      dg.addColorStop(0.6,"rgba(96,165,250,.14)");
      dg.addColorStop(1,"rgba(168,85,247,0)");
      ctx.fillStyle = dg; ctx.fillRect(0,0,ARENA,ARENA);
      ctx.save();
      for (var sti2=0; sti2<90; sti2++){
        var sx5 = (sti2*73.7 + Math.sin(t*0.9 + sti2)*9) % ARENA;
        var sy5 = (sti2*131.3 + t*(7 + (sti2 % 5)*3)) % ARENA;
        var tw = 0.35 + 0.65*Math.abs(Math.sin(t*3 + sti2*1.7));
        ctx.globalAlpha = tw;
        ctx.fillStyle = sti2 % 3 === 0 ? "#d8b4fe" : (sti2 % 3 === 1 ? "#bae6fd" : "#ffffff");
        circle(ctx, sx5, sy5, sti2 % 7 === 0 ? 2.6 : 1.5); ctx.fill();
        if (sti2 % 11 === 0){
          ctx.strokeStyle = "rgba(216,180,254,.8)"; ctx.lineWidth = 1.4; ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(sx5 - 7, sy5); ctx.lineTo(sx5 + 7, sy5);
          ctx.moveTo(sx5, sy5 - 7); ctx.lineTo(sx5, sy5 + 7);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    if (S.gojoDomain.special){
      /* 无限制茈特殊领域：地图中心蓝红双环反向旋转 + 紫色融合光晕 */
      ctx.save();
      var spCx = ARENA/2, spCy = ARENA/2;
      var spG = ctx.createRadialGradient(spCx, spCy, 8, spCx, spCy, ARENA*0.52);
      spG.addColorStop(0, "rgba(192,132,252,.34)");
      spG.addColorStop(0.55, "rgba(124,58,237,.16)");
      spG.addColorStop(1, "rgba(124,58,237,0)");
      ctx.fillStyle = spG; ctx.fillRect(0,0,ARENA,ARENA);
      ctx.lineCap = "round";
      for (var spI=0; spI<3; spI++){
        ctx.strokeStyle = spI === 0 ? "rgba(56,189,248,.85)" : (spI === 1 ? "rgba(239,68,68,.7)" : "rgba(216,180,254,.8)");
        ctx.lineWidth = 3.4 - spI*0.6;
        ctx.shadowColor = spI === 0 ? "#0ea5e9" : (spI === 1 ? "#ef4444" : "#a855f7"); ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(spCx, spCy, ARENA*(0.16 + spI*0.075),
                t*(spI % 2 ? -2.6 : 2.6) + spI*2.1, t*(spI % 2 ? -2.6 : 2.6) + spI*2.1 + Math.PI*1.45);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      ctx.restore();
    }
    enemyMains(S.gojoDomain.owner).forEach(function(gdFoe){
    if (gdFoe.alive){
      ctx.save();
      ctx.strokeStyle = "rgba(216,180,254,.9)"; ctx.lineWidth = 3;
      ctx.setLineDash([10,7]); ctx.lineDashOffset = t*40;
      circle(ctx, gdFoe.x, gdFoe.y, gdFoe.r + 26); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = "rgba(168,85,247,.55)"; ctx.lineWidth = 2;
      circle(ctx, gdFoe.x, gdFoe.y, gdFoe.r + 38 + Math.sin(t*6)*3); ctx.stroke();
      ctx.restore();
    }
    });
  }

  /* 盖棺铁围山：全场熔岩色罩 + 对方减速环 */
  S.balls.forEach(function(b){
    if (b.type !== "jogo" || !b.alive || S.time >= b.jogoDomainUntil) return;
    ctx.fillStyle = "rgba(124,45,18,.26)";
    ctx.fillRect(0,0,ARENA,ARENA);
    enemyMains(b.side).forEach(function(jdFoe){
    if (jdFoe.alive){
      ctx.save();
      ctx.strokeStyle = "rgba(251,146,60,.9)"; ctx.lineWidth = 3;
      ctx.setLineDash([10,7]); ctx.lineDashOffset = -t*40;
      circle(ctx, jdFoe.x, jdFoe.y, jdFoe.r + 24); ctx.stroke();
      ctx.restore();
    }
    });
  });

  /* 羂索常驻领域·胎藏遍野：紫黑罩 + 咒灵虚影飘动 */
  S.balls.forEach(function(b){
    if (b.type !== "kenjaku" || !b.alive || !b.kenjakuDomain) return;
    ctx.fillStyle = "rgba(46,16,84,.34)";
    ctx.fillRect(0,0,ARENA,ARENA);
    ctx.save();
    for (var kdi=0; kdi<16; kdi++){
      var kdx = (kdi*97.3 + Math.sin(t*1.4 + kdi*2.1)*22 + ARENA) % ARENA;
      var kdy = (kdi*61.7 + t*(16 + (kdi % 4)*7)) % ARENA;
      ctx.globalAlpha = 0.4 + 0.3*Math.abs(Math.sin(t*2.4 + kdi));
      ctx.fillStyle = kdi % 2 ? "#7c3aed" : "#4c1d95";
      circle(ctx, kdx, kdy, 7 + (kdi % 3)*3); ctx.fill();
      ctx.fillStyle = "#e9d5ff";
      circle(ctx, kdx - 2.4, kdy - 1.6, 1.7); ctx.fill();
      circle(ctx, kdx + 2.4, kdy - 1.6, 1.7); ctx.fill();
    }
    ctx.restore();
    enemyMains(b.side).forEach(function(kdFoe){
    if (kdFoe.alive){
      ctx.save();
      ctx.strokeStyle = "rgba(196,181,253,.9)"; ctx.lineWidth = 3;
      ctx.setLineDash([9,7]); ctx.lineDashOffset = t*38;
      circle(ctx, kdFoe.x, kdFoe.y, kdFoe.r + 24); ctx.stroke();
      ctx.restore();
    }
    });
  });

  /* 陀艮觉醒领域·蕩蕴平线：海水罩 + 波纹 */
  S.balls.forEach(function(b){
    if (b.type !== "dagon" || !b.alive || !b.dagonAwakened) return;
    ctx.fillStyle = "rgba(8,47,86,.36)";
    ctx.fillRect(0,0,ARENA,ARENA);
    ctx.save();
    ctx.strokeStyle = "rgba(125,211,252,.4)"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
    for (var dwi=0; dwi<7; dwi++){
      var dwy = (dwi * ARENA/7 + (t*26) % (ARENA/7)) % ARENA;
      ctx.beginPath();
      for (var dwx=0; dwx<=ARENA; dwx+=16){
        var dyy = dwy + Math.sin(dwx*0.045 + t*4 + dwi*1.8) * 5;
        if (dwx === 0) ctx.moveTo(dwx, dyy); else ctx.lineTo(dwx, dyy);
      }
      ctx.stroke();
    }
    ctx.restore();
  });

  /* 花御花田：脚下花海 */
  S.balls.forEach(function(b){
    if (b.type !== "hanami" || !b.alive || S.time >= b.hanamiFieldUntil) return;
    ctx.save();
    var fieldG = ctx.createRadialGradient(b.x, b.y, 8, b.x, b.y, 118);
    fieldG.addColorStop(0, "rgba(163,230,53,.4)");
    fieldG.addColorStop(0.65, "rgba(101,163,13,.26)");
    fieldG.addColorStop(1, "rgba(101,163,13,0)");
    ctx.fillStyle = fieldG;
    circle(ctx, b.x, b.y, 118); ctx.fill();
    for (var ffi=0; ffi<26; ffi++){
      var ffa = ffi*2.399 + t*0.7;
      var ffr = 24 + (ffi*37 % 88);
      var ffx = b.x + Math.cos(ffa)*ffr, ffy = b.y + Math.sin(ffa)*ffr*0.92;
      ctx.fillStyle = ffi % 3 === 0 ? "#991b1b" : (ffi % 3 === 1 ? "#b91c1c" : "#7f1d1d");
      for (var fpi=0; fpi<5; fpi++){
        var fpa = fpi*Math.PI*2/5 + t*1.4;
        circle(ctx, ffx + Math.cos(fpa)*4.4, ffy + Math.sin(fpa)*4.4, 3.6); ctx.fill();
      }
      ctx.fillStyle = "#f59e0b";
      circle(ctx, ffx, ffy, 2.8); ctx.fill();
    }
    ctx.restore();
  });

  /* 花御植物：种子 / 花 / 树种子 / 树（球身之下） */
  (S.plants || []).forEach(function(pl){
    ctx.save();
    if (pl.kind === "seed"){
      var seedK = Math.min(1, pl.age / (pl.growT || 4));
      ctx.fillStyle = "rgba(0,0,0,.4)";
      ctx.beginPath(); ctx.ellipse(pl.x, pl.y+5, 10, 3.6, 0, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = "#365314";
      circle(ctx, pl.x, pl.y, 6.5); ctx.fill();
      ctx.strokeStyle = "#84cc16"; ctx.lineWidth = 2.6; ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(pl.x, pl.y - 4);
      ctx.quadraticCurveTo(pl.x + 2, pl.y - 9 - seedK*8, pl.x + 6 + seedK*4, pl.y - 12 - seedK*9);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(pl.x, pl.y - 4);
      ctx.quadraticCurveTo(pl.x - 3, pl.y - 8 - seedK*7, pl.x - 7 - seedK*3, pl.y - 10 - seedK*8);
      ctx.stroke();
      ctx.strokeStyle = "rgba(132,204,22,.55)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(pl.x, pl.y, 12, -Math.PI/2, -Math.PI/2 + seedK*Math.PI*2); ctx.stroke();
    } else if (pl.kind === "flower"){
      /* 深红食人花：粗茎 + 叶 + 上下颚大口，白尖牙，深色口腔，颚部一张一合 */
      ctx.fillStyle = "rgba(0,0,0,.4)";
      ctx.beginPath(); ctx.ellipse(pl.x, pl.y + 14, 13, 4.2, 0, 0, Math.PI*2); ctx.fill();
      var swayX = Math.sin(t*3 + (pl.sway || 0)) * 3;
      ctx.strokeStyle = "#3f6212"; ctx.lineWidth = 4.6; ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(pl.x, pl.y + 13);
      ctx.quadraticCurveTo(pl.x + swayX*0.5, pl.y + 2, pl.x + swayX, pl.y - 7);
      ctx.stroke();
      ctx.fillStyle = "#4d7c0f";
      ctx.beginPath();
      ctx.ellipse(pl.x - 8, pl.y + 6, 8, 3.6, -0.6, 0, Math.PI*2); ctx.fill();
      ctx.beginPath();
      ctx.ellipse(pl.x + 8, pl.y + 8, 8, 3.6, 0.6, 0, Math.PI*2); ctx.fill();
      var chomp = Math.pow(Math.abs(Math.sin(t*2.7 + (pl.sway || 0)*2)), 1.4); /* 0 合拢 ~ 1 张大 */
      var gap = 1.6 + chomp * 6.4; /* 上下颚间距的一半 */
      ctx.save();
      ctx.translate(pl.x + swayX, pl.y - 14);
      ctx.rotate(Math.sin(t*2.2 + (pl.sway || 0)) * 0.12);
      /* 头后绿色萼片 */
      ctx.fillStyle = "#365314";
      [-0.85, 0, 0.85].forEach(function(sa){
        ctx.save(); ctx.rotate(sa); /* 萼片朝下扇开 */
        ctx.beginPath();
        ctx.moveTo(-4.5, 6); ctx.quadraticCurveTo(0, 19, 4.5, 6); ctx.closePath(); ctx.fill();
        ctx.restore();
      });
      /* 口腔内部 + 舌头 */
      ctx.fillStyle = "#2a0608";
      ctx.beginPath(); ctx.ellipse(0, 0, 14.6, gap + 3.4, 0, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = "#dc2626";
      ctx.beginPath(); ctx.ellipse(1.5, gap*0.55, 7.5, 2.6 + chomp*1.6, 0, 0, Math.PI*2); ctx.fill();
      /* 上颚 / 下颚：深红半圆 */
      ctx.fillStyle = "#991b1b"; ctx.strokeStyle = "#450a0a"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, -gap, 15.5, 10.5, 0, Math.PI, Math.PI*2); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#7f1d1d";
      ctx.beginPath(); ctx.ellipse(0, gap, 15.5, 10.5, 0, 0, Math.PI); ctx.closePath(); ctx.fill(); ctx.stroke();
      /* 上颚浅色斑点 */
      ctx.fillStyle = "rgba(252,165,165,.75)";
      [[-8,-gap-6,2.4],[-2.5,-gap-8.6,3],[4.5,-gap-7.4,2.2],[9.5,-gap-4.6,1.8]].forEach(function(sp){
        circle(ctx, sp[0], sp[1], sp[2]); ctx.fill();
      });
      /* 白尖牙：上排朝下、下排朝上，错位咬合 */
      ctx.fillStyle = "#fff7ed";
      for (var thi=0; thi<6; thi++){
        var thx = -12.5 + thi*5;
        ctx.beginPath();
        ctx.moveTo(thx - 2.1, -gap + 0.6); ctx.lineTo(thx + 2.1, -gap + 0.6); ctx.lineTo(thx, -gap + 5.6);
        ctx.closePath(); ctx.fill();
        var thx2 = thx + 2.5;
        if (thx2 < 14){
          ctx.beginPath();
          ctx.moveTo(thx2 - 2.1, gap - 0.6); ctx.lineTo(thx2 + 2.1, gap - 0.6); ctx.lineTo(thx2, gap - 5.6);
          ctx.closePath(); ctx.fill();
        }
      }
      ctx.restore();
      if (pl.patch){
        var patchK = Math.max(0, 1 - pl.patch.total / (pl.patch.cap || 40)); /* 死灭回游一片花上限 100 */
        ctx.fillStyle = "rgba(0,0,0,.55)";
        ctx.fillRect(pl.x - 13, pl.y + 15, 26, 4.6);
        ctx.fillStyle = "#a3e635";
        ctx.fillRect(pl.x - 12, pl.y + 16, 24 * patchK, 2.8);
      }
    } else if (pl.kind === "treeSeed"){
      var treeK = Math.min(1, pl.age / (pl.growT || 5));
      ctx.fillStyle = "rgba(0,0,0,.4)";
      ctx.beginPath(); ctx.ellipse(pl.x, pl.y+6, 12, 4, 0, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = "#713f12";
      ctx.beginPath(); ctx.ellipse(pl.x, pl.y, 8, 10.5, 0.35, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = "#a16207"; ctx.lineWidth = 2.2; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(pl.x - 4, pl.y - 7); ctx.quadraticCurveTo(pl.x + 1, pl.y, pl.x - 3, pl.y + 7); ctx.stroke();
      ctx.strokeStyle = "#65a30d"; ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(pl.x, pl.y - 8);
      ctx.quadraticCurveTo(pl.x + 3, pl.y - 15 - treeK*12, pl.x + 8, pl.y - 19 - treeK*14);
      ctx.stroke();
      ctx.strokeStyle = "rgba(234,179,8,.7)"; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(pl.x, pl.y, 15, -Math.PI/2, -Math.PI/2 + treeK*Math.PI*2); ctx.stroke();
    } else if (pl.kind === "tree"){
      ctx.fillStyle = "rgba(0,0,0,.42)";
      ctx.beginPath(); ctx.ellipse(pl.x, pl.y+16, 22, 6, 0, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = "rgba(101,163,13,.55)"; ctx.lineWidth = 2.4;
      ctx.setLineDash([6,5]); ctx.lineDashOffset = t*26;
      circle(ctx, pl.x, pl.y, (pl.bindRadius || 22) + 8); ctx.stroke(); /* 死灭回游禁锢半径 44，指示圈同步放大 */
      ctx.setLineDash([]);
      ctx.strokeStyle = "#5b3a1a"; ctx.lineCap = "round";
      ctx.lineWidth = 9;
      ctx.beginPath(); ctx.moveTo(pl.x, pl.y + 16); ctx.quadraticCurveTo(pl.x - 3, pl.y - 2, pl.x, pl.y - 16); ctx.stroke();
      ctx.lineWidth = 5;
      [-1,1].forEach(function(sd){
        ctx.beginPath();
        ctx.moveTo(pl.x, pl.y - 6);
        ctx.quadraticCurveTo(pl.x + sd*13, pl.y - 16, pl.x + sd*20, pl.y - 26);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(pl.x, pl.y + 14);
        ctx.quadraticCurveTo(pl.x + sd*14, pl.y + 18, pl.x + sd*22, pl.y + 14);
        ctx.stroke();
      });
      [[0,-30,21],[-17,-20,15],[17,-20,15],[0,-16,17]].forEach(function(leaf, li){
        ctx.fillStyle = li % 2 ? "#4d7c0f" : "#65a30d";
        circle(ctx, pl.x + leaf[0] + Math.sin(t*2.6 + li*1.7 + pl.x)*1.8, pl.y + leaf[1], leaf[2]);
        ctx.fill();
      });
      ctx.fillStyle = "#b91c1c";
      circle(ctx, pl.x - 9, pl.y - 34, 3.4); ctx.fill();
      circle(ctx, pl.x + 12, pl.y - 26, 3.4); ctx.fill();
    }
    ctx.restore();
  });

  /* 陀艮骷髅头（未觉醒时地图上生成，吸附吸收） */
  (S.skulls || []).forEach(function(sk){
    ctx.save();
    ctx.translate(sk.x, sk.y);
    ctx.rotate(Math.sin(t*2.4 + sk.x*0.05) * 0.16);
    ctx.shadowColor = "#bae6fd"; ctx.shadowBlur = 10;
    ctx.fillStyle = "#f1f5f9";
    ctx.beginPath(); ctx.ellipse(0, -2, 11.5, 10.5, 0, 0, Math.PI*2); ctx.fill();
    ctx.fillRect(-6.5, 5.5, 13, 7);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#0f172a";
    ctx.beginPath(); ctx.ellipse(-4.4, -2.4, 3.2, 4, 0.2, 0, Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(4.4, -2.4, 3.2, 4, -0.2, 0, Math.PI*2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0, 1.4); ctx.lineTo(-2.2, 5.4); ctx.lineTo(2.2, 5.4);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 1.6; ctx.lineCap = "round";
    for (var ski=-2; ski<=2; ski++){
      ctx.beginPath(); ctx.moveTo(ski*3.1, 6.4); ctx.lineTo(ski*3.1, 11.6); ctx.stroke();
    }
    ctx.fillStyle = "#38bdf8";
    circle(ctx, -4.4, -2.4, 1.5 + Math.sin(t*7 + sk.y)*0.4); ctx.fill();
    circle(ctx, 4.4, -2.4, 1.5 + Math.cos(t*7 + sk.x)*0.4); ctx.fill();
    ctx.restore();
  });

  /* 岩浆轨迹与岩浆滩（球身之下） */
  S.lavaPools.forEach(function(pl){
    var fade = Math.min(1, (pl.until - S.time) / 1.2);
    ctx.save();
    ctx.globalAlpha = 0.85 * fade;
    var lg = ctx.createRadialGradient(pl.x, pl.y, 2, pl.x, pl.y, pl.r);
    lg.addColorStop(0, "#fbbf24"); lg.addColorStop(0.45, "#f97316");
    lg.addColorStop(0.8, "#dc2626"); lg.addColorStop(1, "rgba(127,29,29,.25)");
    circle(ctx, pl.x, pl.y, pl.r); ctx.fillStyle = lg; ctx.fill();
    ctx.fillStyle = "rgba(69,26,18,.55)";
    for (var bi3=0; bi3<4; bi3++){
      var ba = bi3*1.9 + pl.x*0.05;
      circle(ctx, pl.x + Math.cos(ba)*pl.r*0.45, pl.y + Math.sin(ba)*pl.r*0.4,
             pl.r*(0.1 + (bi3%2)*0.05)); ctx.fill();
    }
    ctx.restore();
  });
  if (S.lavaTrails.length){
    ctx.save();
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    [["rgba(220,38,38,.5)", 54*1.4], ["rgba(234,88,12,.78)", 38*1.4], ["rgba(251,191,36,.9)", 15*1.4]] /* 岩浆范围扩大四成 */
      .forEach(function(layer){
        ctx.strokeStyle = layer[0]; ctx.lineWidth = layer[1];
        S.lavaTrails.forEach(function(seg){
          ctx.globalAlpha = Math.min(1, (seg.until - S.time) / 1.2);
          ctx.beginPath();
          ctx.moveTo(seg.x1, seg.y1); ctx.lineTo(seg.x2, seg.y2);
          ctx.stroke();
        });
      });
    ctx.restore();
  }

  /* 陨石预警与坠落 */
  S.meteors.forEach(function(met){
    var prog = 1 - met.t / met.maxT;
    ctx.save();
    ctx.strokeStyle = "rgba(248,113,113," + (0.55 + 0.4*Math.sin(t*30)) + ")";
    ctx.lineWidth = 2.6; ctx.setLineDash([9,7]);
    circle(ctx, met.x, met.y, 130); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = "rgba(249,115,22,.85)"; ctx.lineWidth = 3;
    circle(ctx, met.x, met.y, 130 * prog); ctx.stroke();
    var mx = met.x - (1-prog)*110, my = met.y - (1-prog)*230;
    ctx.shadowColor = "#f97316"; ctx.shadowBlur = 24;
    ctx.strokeStyle = "rgba(249,115,22,.75)"; ctx.lineWidth = 13; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(mx - 34, my - 72); ctx.lineTo(mx, my);
    ctx.stroke();
    var mg = ctx.createRadialGradient(mx-6, my-6, 2, mx, my, 26);
    mg.addColorStop(0, "#fde68a"); mg.addColorStop(0.45, "#f97316"); mg.addColorStop(1, "#7f1d1d");
    circle(ctx, mx, my, 24); ctx.fillStyle = mg; ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(69,26,18,.7)";
    circle(ctx, mx - 8, my + 4, 6); ctx.fill();
    circle(ctx, mx + 9, my - 6, 5); ctx.fill();
    ctx.restore();
  });

  /* 十影鄂吐电击圆圈：黄色电圈 + 圈内电弧，剩余时间越少圈越淡 */
  (S.tenZones || []).forEach(function(z){
    ctx.save();
    var zk = clamp(z.t / z.maxT, 0, 1);
    var zg = ctx.createRadialGradient(z.x, z.y, 4, z.x, z.y, z.r);
    zg.addColorStop(0, "rgba(254,249,195," + (0.34*zk) + ")");
    zg.addColorStop(0.7, "rgba(250,204,21," + (0.22*zk) + ")");
    zg.addColorStop(1, "rgba(250,204,21,0)");
    circle(ctx, z.x, z.y, z.r); ctx.fillStyle = zg; ctx.fill();
    ctx.strokeStyle = "rgba(253,224,71," + (0.55 + 0.4*zk) + ")";
    ctx.lineWidth = 3.4; ctx.shadowColor = "#facc15"; ctx.shadowBlur = 14;
    ctx.setLineDash([14,9]); ctx.lineDashOffset = -t*70;
    circle(ctx, z.x, z.y, z.r); ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineWidth = 2.2;
    circle(ctx, z.x, z.y, z.r*0.72); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(254,249,195,.9)"; ctx.lineCap = "round";
    for (var zi2=0; zi2<5; zi2++){
      var za = t*3.1 + zi2*Math.PI*2/5;
      var zx1 = z.x + Math.cos(za)*z.r*0.25, zy1 = z.y + Math.sin(za)*z.r*0.25;
      var zx2 = z.x + Math.cos(za + 0.6)*z.r*0.88, zy2 = z.y + Math.sin(za + 0.6)*z.r*0.88;
      ctx.beginPath();
      ctx.moveTo(zx1, zy1);
      ctx.lineTo((zx1 + zx2)/2 + Math.sin(t*31 + zi2*2.7)*13, (zy1 + zy2)/2 + Math.cos(t*27 + zi2*1.9)*13);
      ctx.lineTo(zx2, zy2);
      ctx.stroke();
    }
    ctx.restore();
  });

  /* 苍漩涡 */
  S.vortexes.forEach(function(v){
    if (v.maxAo && v.trail && v.trail.length > 1){ /* 最大苍绕圈蓝色拖尾：深蓝外层 + 天蓝中层 + 亮蓝芯，越旧越淡越细 */
      ctx.save();
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.shadowColor = "#0ea5e9"; ctx.shadowBlur = 12;
      for (var ti=1; ti<v.trail.length; ti++){
        var tp0 = v.trail[ti-1], tp1 = v.trail[ti];
        if (Math.hypot(tp1.x - tp0.x, tp1.y - tp0.y) > 90) continue;
        var trailK = Math.max(0, 1 - (S.time - tp1.t) / 0.48);
        if (trailK <= 0) continue;
        var trailW = 0.3 + trailK*0.7;
        ctx.strokeStyle = "rgba(37,99,235," + (0.2*trailK) + ")"; ctx.lineWidth = 30*trailW;
        ctx.beginPath(); ctx.moveTo(tp0.x, tp0.y); ctx.lineTo(tp1.x, tp1.y); ctx.stroke();
        ctx.strokeStyle = "rgba(56,189,248," + (0.34*trailK) + ")"; ctx.lineWidth = 18*trailW;
        ctx.beginPath(); ctx.moveTo(tp0.x, tp0.y); ctx.lineTo(tp1.x, tp1.y); ctx.stroke();
        ctx.strokeStyle = "rgba(125,211,252," + (0.5*trailK) + ")"; ctx.lineWidth = 7*trailW;
        ctx.beginPath(); ctx.moveTo(tp0.x, tp0.y); ctx.lineTo(tp1.x, tp1.y); ctx.stroke();
      }
      ctx.restore();
    }
    if (v.orbit && v.source && v.source.alive){ /* 最大苍：半径 150 轨道虚线圈 + 与本体的连线 */
      ctx.save();
      ctx.strokeStyle = "rgba(56,189,248,.55)"; ctx.lineWidth = 2.2;
      ctx.setLineDash([6,8]); ctx.lineDashOffset = -t*64;
      circle(ctx, v.source.x, v.source.y, v.orbitRadius); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = "rgba(37,99,235,.45)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(v.source.x, v.source.y); ctx.lineTo(v.x, v.y); ctx.stroke();
      if (v.captured && v.captured.alive){
        /* 吸住对手：天蓝吸附环箍住对手 */
        ctx.strokeStyle = "rgba(56,189,248,.95)"; ctx.lineWidth = 3.4;
        ctx.shadowColor = "#0ea5e9"; ctx.shadowBlur = 16;
        ctx.setLineDash([9,6]); ctx.lineDashOffset = t*90;
        circle(ctx, v.captured.x, v.captured.y, v.captured.r + 13); ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = "rgba(37,99,235,.75)"; ctx.lineWidth = 2.2;
        circle(ctx, v.captured.x, v.captured.y, v.captured.r + 22 + Math.sin(t*9)*3); ctx.stroke();
      }
      ctx.restore();
    }
    ctx.save();
    ctx.translate(v.x, v.y);
    var vScale = v.maxAo ? 1.435 : (v.shinjuku ? 1.45 : 1); /* 最大苍体型缩小三成：原 2.05 × 0.7 */
    for (var i=0;i<((v.shinjuku || v.maxAo) ? 5 : 3);i++){
      /* 所有苍统一为天蓝与深蓝交替混合，比原蓝紫配色更鲜艳 */
      ctx.strokeStyle = i % 2
        ? "rgba(37,99,235," + (0.95-i*0.13) + ")"
        : "rgba(56,189,248," + (0.95-i*0.13) + ")";
      ctx.lineWidth = (((v.shinjuku || v.maxAo) ? 5 : 4) - i*0.7) * (v.maxAo ? 0.7 : 1);
      ctx.lineCap = "round";
      ctx.shadowColor = "#0ea5e9"; ctx.shadowBlur = (v.shinjuku || v.maxAo) ? 14 : 9;
      ctx.beginPath();
      ctx.arc(0,0, (21+i*17)*vScale, t*10+i*2.1, t*10+i*2.1+Math.PI*1.35);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    var vg = ctx.createRadialGradient(0,0,1,0,0,23*vScale);
    vg.addColorStop(0,"rgba(224,242,254,.98)");
    vg.addColorStop(0.32,"rgba(56,189,248,.78)");
    vg.addColorStop(0.68,"rgba(2,132,199,.58)");
    vg.addColorStop(1,"rgba(30,64,175,.18)");
    circle(ctx,0,0,23*vScale); ctx.fillStyle=vg; ctx.fill();
    ctx.restore();
    if (v.maxAo){
      ctx.save();
      ctx.font = "900 16px 'PingFang SC','Microsoft YaHei',sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
      ctx.lineWidth = 4; ctx.strokeStyle = "rgba(0,0,0,.78)";
      ctx.strokeText("最大苍", v.x, v.y - 41);
      ctx.fillStyle = "#7dd3fc";
      ctx.fillText("最大苍", v.x, v.y - 41);
      ctx.restore();
    }
  });

  /* 强化普攻小型苍：吸附时在五条与对方之间的小漩涡（普通苍的缩小版） */
  S.balls.forEach(function(b){
    if ((b.type !== "gojo" && b.type !== "gojoShinjuku") || !b.alive || !b.enhancedHit || !(b.miniAoT > 0)) return;
    var foeV = foeOf(b);
    if (!foeV.alive) return;
    var vx3 = b.x + (foeV.x - b.x)*0.42, vy3 = b.y + (foeV.y - b.y)*0.42;
    ctx.save();
    ctx.strokeStyle = "rgba(56,189,248,.4)"; ctx.lineWidth = 2;
    ctx.setLineDash([4,6]); ctx.lineDashOffset = -t*46;
    ctx.beginPath(); ctx.moveTo(vx3, vy3); ctx.lineTo(foeV.x, foeV.y); ctx.stroke();
    ctx.restore();
    ctx.save(); ctx.translate(vx3, vy3);
    for (var i2=0;i2<3;i2++){
      ctx.strokeStyle = i2 % 2 ? "rgba(37,99,235," + (0.92 - i2*0.22) + ")" : "rgba(56,189,248," + (0.92 - i2*0.22) + ")";
      ctx.lineWidth = 3 - i2*0.6;
      ctx.shadowColor = "#0ea5e9"; ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(0, 0, 7 + i2*8, t*11 + i2*2.1, t*11 + i2*2.1 + Math.PI*1.35);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    var vg2 = ctx.createRadialGradient(0,0,1,0,0,10);
    vg2.addColorStop(0,"rgba(224,242,254,.98)");
    vg2.addColorStop(0.45,"rgba(56,189,248,.8)");
    vg2.addColorStop(1,"rgba(30,64,175,.2)");
    circle(ctx,0,0,10); ctx.fillStyle = vg2; ctx.fill();
    ctx.restore();
  });

  /* 解预警线 */
  S.slashWarns.forEach(function(w){
    ctx.save();
    ctx.strokeStyle = "rgba(253,164,175," + (0.55 + 0.4*Math.sin(t*34)) + ")";
    ctx.lineWidth = 2.4; ctx.setLineDash([8,6]);
    ctx.beginPath();
    ctx.moveTo(w.x - Math.cos(w.ang)*85, w.y - Math.sin(w.ang)*85);
    ctx.lineTo(w.x + Math.cos(w.ang)*85, w.y + Math.sin(w.ang)*85);
    ctx.stroke();
    ctx.restore();
  });

  /* 超新星血球 */
  S.bloodOrbs.forEach(function(o){
    ctx.save(); ctx.translate(o.x, o.y);
    var pulse = 1 + Math.sin(t*22)*0.14 + (0.5 - o.t)*0.5;
    ctx.shadowColor = "#dc2626"; ctx.shadowBlur = 18;
    var bg2 = ctx.createRadialGradient(-4,-4,1,0,0,14*pulse);
    bg2.addColorStop(0,"#fecaca"); bg2.addColorStop(0.45,"#ef4444"); bg2.addColorStop(1,"#7f1d1d");
    circle(ctx,0,0,13*pulse); ctx.fillStyle=bg2; ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(254,202,202,.9)"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(0,0,19*pulse, t*9, t*9 + Math.PI*1.25); ctx.stroke();
    ctx.beginPath(); ctx.arc(0,0,24*pulse, -t*7, -t*7 + Math.PI*0.9); ctx.stroke();
    ctx.restore();
  });

  /* 咒灵球 */
  S.curseOrbs.forEach(function(o){
    ctx.save(); ctx.translate(o.x, o.y);
    ctx.shadowColor = "#7c3aed"; ctx.shadowBlur = 12;
    var og2 = ctx.createRadialGradient(-4, -4, 1, 0, 0, o.r);
    og2.addColorStop(0, "#5b4a7a"); og2.addColorStop(1, "#120e1d");
    circle(ctx, 0, 0, o.r); ctx.fillStyle = og2; ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(196,181,253,.9)"; ctx.lineWidth = 2.2; ctx.lineCap = "round";
    ctx.beginPath();
    for (var sa2=0; sa2<=Math.PI*3.4; sa2+=0.35){
      var sr = 1.5 + sa2*1.05;
      var sx4 = Math.cos(sa2 + o.spin)*sr, sy4 = Math.sin(sa2 + o.spin)*sr;
      if (sa2 === 0) ctx.moveTo(sx4, sy4); else ctx.lineTo(sx4, sy4);
    }
    ctx.stroke();
    ctx.restore();
  });

  /* 列车 */
  S.trains.forEach(function(tr){
    ctx.save(); ctx.translate(tr.x, tr.y); ctx.scale(tr.vx > 0 ? 1 : -1, 1);
    ctx.fillStyle = "rgba(251,191,36,.22)";
    ctx.fillRect(-122, -16, 46, 32);
    var tg2 = ctx.createLinearGradient(0, -24, 0, 24);
    tg2.addColorStop(0, "#475569"); tg2.addColorStop(1, "#1e293b");
    ctx.fillStyle = tg2;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-78, -24, 140, 48, 10); else ctx.rect(-78, -24, 140, 48);
    ctx.fill();
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.moveTo(62, -24); ctx.lineTo(92, -6); ctx.lineTo(92, 14); ctx.lineTo(62, 24);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#bae6fd";
    for (var wi2=0; wi2<4; wi2++) ctx.fillRect(-66 + wi2*32, -14, 22, 16);
    ctx.fillStyle = "#fef08a";
    circle(ctx, 84, 4, 6); ctx.fill();
    ctx.fillStyle = "#0f172a";
    [-52, -8, 40].forEach(function(wx){ circle(ctx, wx, 27, 9); ctx.fill(); });
    ctx.restore();
  });

  /* 直哉残影 */
  S.balls.forEach(function(b){
    if (b.type !== "naoya" || !b.alive) return;
    /* 残影三档：5 层小、10 层中、15 层大（层数继续涨保持大档） */
    var tierA = b.stacks >= 15 ? 0.52 : (b.stacks >= 10 ? 0.34 : 0.17);
    var tierN = b.stacks >= 15 ? 26 : (b.stacks >= 10 ? 16 : 8);
    var tierR = b.stacks >= 15 ? 1.0 : (b.stacks >= 10 ? 0.92 : 0.78);
    b.trail.slice(-tierN).forEach(function(tr){
      ctx.save();
      ctx.globalAlpha = tierA * (tr.life/0.32);
      circle(ctx, tr.x, tr.y, b.r*tierR);
      ctx.fillStyle = "#f6c945"; ctx.fill();
      ctx.restore();
    });
    if (b.stacks >= 15){
      ctx.save();
      ctx.strokeStyle = "rgba(253,230,138,.75)"; ctx.lineWidth = 2.4; ctx.lineCap="round";
      var va = Math.atan2(b.vy, b.vx);
      for (var li=-2; li<=2; li++){
        var off = li*13;
        var sx3 = b.x - Math.cos(va)*b.r + Math.cos(va+Math.PI/2)*off;
        var sy3 = b.y - Math.sin(va)*b.r + Math.sin(va+Math.PI/2)*off;
        ctx.beginPath();
        ctx.moveTo(sx3, sy3);
        ctx.lineTo(sx3 - Math.cos(va)*(34+Math.abs(li)*6), sy3 - Math.sin(va)*(34+Math.abs(li)*6));
        ctx.stroke();
      }
      ctx.restore();
    }
  });


  /* 零解冲刺残影 */
  S.balls.forEach(function(b){
    if (b.type !== "sukunaTrue" || !b.alive) return;
    b.trail.forEach(function(tr){
      ctx.save();
      ctx.globalAlpha = 0.42 * (tr.life/0.34);
      circle(ctx, tr.x, tr.y, b.r*0.96);
      ctx.fillStyle = "#e11d48"; ctx.fill();
      ctx.globalAlpha = 0.3 * (tr.life/0.34);
      circle(ctx, tr.x, tr.y, b.r*0.7);
      ctx.fillStyle = "#fda4af"; ctx.fill();
      ctx.restore();
    });
  });

  /* 分身 */
  S.clones.forEach(function(c){ if (c.alive) drawClone(ctx, c, t); });

  /* 鵺：常驻跟随的红色视觉式神（CD 就绪/带人飞行时可见，CD 期间消失） */
  S.balls.forEach(function(b){
    if (nueVisible(b)) drawShikigami(ctx, b.nueEntity, t);
  });

  /* 裂口女：战场中心，无法被触碰 */
  S.slitWomen.forEach(function(sw){ drawSlitWoman(ctx, sw, t); });

  /* 主球 */
  S.balls.forEach(function(b){
    if (!b.alive) return;
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,.42)";
    ctx.beginPath(); ctx.ellipse(b.x, b.y+b.r*0.92, b.r*0.78, b.r*0.2, 0, 0, Math.PI*2); ctx.fill();
    ctx.restore();
    /* 无下限减速圈（强化普攻就绪时转亮蓝，屏障破了也显示吸附范围） */
    if ((b.type === "gojo" || b.type === "gojoShinjuku") && (b.barrier || b.enhancedHit)){
      ctx.save();
      ctx.strokeStyle = b.enhancedHit ? "rgba(56,189,248,.65)" : "rgba(103,232,249,.28)";
      if (b.enhancedHit){ ctx.shadowColor = "#2563eb"; ctx.shadowBlur = 8; }
      ctx.lineWidth = b.enhancedHit ? 2.6 : 2;
      ctx.setLineDash([6,9]); ctx.lineDashOffset = -t*26;
      circle(ctx, b.x, b.y, b.r + 64); ctx.stroke();
      ctx.restore();
    }
    drawBall(ctx, b, t);
    /* 手赫：红色圆圈把五条悟包裹住，0.2 秒内扩大一点，随后爆炸（见 detonateHandAka） */
    if (b.handAkaUntil && S.time < b.handAkaUntil){
      var handK = clamp(1 - (b.handAkaUntil - S.time) / 0.2, 0, 1);
      var handR = b.r + 9 + handK*16;
      ctx.save();
      ctx.fillStyle = "rgba(239,68,68," + (0.14 + handK*0.16) + ")";
      circle(ctx, b.x, b.y, handR); ctx.fill();
      ctx.strokeStyle = "#ef4444"; ctx.lineWidth = 4 + handK*2.5;
      ctx.shadowColor = "#dc2626"; ctx.shadowBlur = 16 + handK*14;
      circle(ctx, b.x, b.y, handR); ctx.stroke();
      ctx.strokeStyle = "rgba(252,165,165,.9)"; ctx.lineWidth = 2;
      ctx.setLineDash([9,7]); ctx.lineDashOffset = -t*70;
      circle(ctx, b.x, b.y, handR + 6 + handK*5); ctx.stroke();
      ctx.setLineDash([]);
      if (b.handAkaReverse){
        ctx.strokeStyle = "rgba(74,222,128,.85)"; ctx.lineWidth = 2.2;
        ctx.setLineDash([5,8]); ctx.lineDashOffset = t*46;
        circle(ctx, b.x, b.y, handR + 12 + handK*5); ctx.stroke();
      }
      ctx.restore();
    }
    /* 流血血滴：层数越多血滴越多 */
    if (b.bleed > 0){
      ctx.save();
      var dn = Math.min(16, 3 + b.bleed);
      for (var dbi=0; dbi<dn; dbi++){
        var dba = dbi*2.4 + t*1.4;
        var dbr = b.r + 8 + Math.sin(t*3 + dbi*1.9)*4;
        var dbx = b.x + Math.cos(dba)*dbr, dby = b.y + Math.sin(dba)*dbr + Math.sin(t*5+dbi)*3;
        ctx.fillStyle = dbi % 3 ? "rgba(220,38,38,.9)" : "rgba(153,27,27,.95)";
        ctx.beginPath();
        ctx.moveTo(dbx, dby - 6);
        ctx.quadraticCurveTo(dbx + 4.2, dby + 1.5, dbx, dby + 5);
        ctx.quadraticCurveTo(dbx - 4.2, dby + 1.5, dbx, dby - 6);
        ctx.fill();
      }
      ctx.restore();
    }
    /* 禁锢环（1 级：无法移动、可以放技能；万的禁锢为黑色，零解禁锢为黑红） */
    if (S.time < (b.rootUntil || 0) && !controlImmune(b)){
      var yorozuBound = S.time < (b.yorozuBoundUntil || 0);
      var zeroBound = S.time < (b.zeroBoundUntil || 0);
      ctx.save();
      if (yorozuBound || zeroBound){
        ctx.strokeStyle = "rgba(229,231,235,.6)"; ctx.lineWidth = 8.5; ctx.lineCap = "round";
        circle(ctx, b.x, b.y, b.r + 9); ctx.stroke();
      }
      ctx.strokeStyle = yorozuBound ? "#000000" : (zeroBound ? "#111827" : "rgba(101,163,13,.9)");
      ctx.lineWidth = (yorozuBound || zeroBound) ? 6 : 3.4; ctx.lineCap = "round";
      ctx.setLineDash([7,6]); ctx.lineDashOffset = -t*30;
      circle(ctx, b.x, b.y, b.r + 9); ctx.stroke();
      ctx.setLineDash([]);
      for (var rri=0; rri<6; rri++){
        var rra = rri * Math.PI/3 + t*1.8;
        ctx.beginPath();
        ctx.moveTo(b.x + Math.cos(rra)*(b.r + 4), b.y + Math.sin(rra)*(b.r + 4));
        ctx.quadraticCurveTo(b.x + Math.cos(rra + 0.35)*(b.r + 15), b.y + Math.sin(rra + 0.35)*(b.r + 15),
                             b.x + Math.cos(rra + 0.12)*(b.r + 21), b.y + Math.sin(rra + 0.12)*(b.r + 21));
        ctx.stroke();
      }
      if (zeroBound){
        ctx.strokeStyle = "#ff1f2d"; ctx.lineWidth = 2.6; ctx.setLineDash([]);
        circle(ctx, b.x, b.y, b.r + 16); ctx.stroke();
      }
      ctx.restore();
    }
    /* 冰瀑印记冰晶：绕敌方身体一圈小冰晶，层数越多越密（视觉最多 18 枚，确切层数看头顶字） */
    if ((b.iceMarkStacks || 0) > 0 && b.alive){
      ctx.save();
      var imN = Math.min(18, b.iceMarkStacks);
      for (var imi=0; imi<imN; imi++){
        var ima = t*1.4 + imi/imN * Math.PI*2;
        var imr = b.r + 11;
        var imx2 = b.x + Math.cos(ima)*imr, imy2 = b.y + Math.sin(ima)*imr;
        ctx.save();
        ctx.translate(imx2, imy2); ctx.rotate(ima + Math.PI/2);
        ctx.shadowColor = "#38bdf8"; ctx.shadowBlur = 7;
        ctx.fillStyle = imi % 2 ? "#bae6fd" : "#e0f2fe";
        ctx.beginPath();
        ctx.moveTo(0, -6.5); ctx.lineTo(3.4, 2.5); ctx.lineTo(0, 5); ctx.lineTo(-3.4, 2.5);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
    /* 冰冻：冻成冰块（单独特效）；眩晕才画黄框定格画框 */
    if (ctrlIceFrozen(b)){
      drawIceFrozen(ctx, b, t);
    } else if (S.time < b.freezeUntil){
      ctx.save();
      var fs = b.r*2.3;
      ctx.strokeStyle = "#fde68a"; ctx.lineWidth = 4;
      ctx.fillStyle = "rgba(253,230,138,.1)";
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(b.x-fs/2, b.y-fs/2, fs, fs, 6); else ctx.rect(b.x-fs/2,b.y-fs/2,fs,fs);
      ctx.fill(); ctx.stroke();
      ctx.strokeStyle = "#fff7d6"; ctx.lineWidth = 2;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(b.x-fs/2+6, b.y-fs/2+6, fs-12, fs-12, 4); else ctx.rect(b.x-fs/2+6,b.y-fs/2+6,fs-12,fs-12);
      ctx.stroke();
      ctx.restore();
    }
    if (S.mirror){
      ctx.save();
      ctx.font = "800 13px 'PingFang SC','Microsoft YaHei',sans-serif";
      var label = b.side === 0 ? "队伍1" : "队伍2";
      var w = ctx.measureText(label).width + 16;
      var ly = Math.max(6, b.y - b.r - 62);
      ctx.fillStyle = "rgba(0,0,0,.55)";
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(b.x-w/2, ly, w, 20, 10); else ctx.rect(b.x-w/2,ly,w,20);
      ctx.fill();
      ctx.fillStyle = SIDE_COLORS[b.side]; ctx.textAlign="center"; ctx.textBaseline="middle";
      ctx.fillText(label, b.x, ly + 10.5);
      ctx.restore();
    }
  });

  /* 持续光炮：石流蓝色激光 / 里香粉色能量炮（粗版）/ 花御黄色激光，锁定敌方持续照射并击退 */
  S.lasers.forEach(function(lz){
    if (!lz.source.alive || !lz.foe.alive) return;
    var lc = lz.hanami
      ? { shadow:"#eab308", outer:"rgba(234,179,8,.55)", mid:"#facc15", core:"rgba(254,249,195,.95)", hit:"rgba(250,204,21,.55)", fade:"rgba(234,179,8,0)" }
      : (lz.rika
        ? { shadow:"#db2777", outer:"rgba(219,39,119,.55)", mid:"#f472b6", core:"rgba(253,242,248,.95)", hit:"rgba(244,114,182,.55)", fade:"rgba(219,39,119,0)" }
        : { shadow:"#2563eb", outer:"rgba(37,99,235,.55)", mid:"#38bdf8", core:"rgba(224,242,254,.95)", hit:"rgba(56,189,248,.55)", fade:"rgba(37,99,235,0)" });
    var la = Math.atan2(lz.foe.y - lz.source.y, lz.foe.x - lz.source.x);
    var lx1 = lz.source.x + Math.cos(la)*(lz.source.r*0.7);
    var ly1 = lz.source.y + Math.sin(la)*(lz.source.r*0.7) - (lz.rika ? lz.source.r*0.75 : 0); /* 里香炮从身后里香口部射出 */
    var flick = 0.82 + Math.sin(t*70 + lz.owner*3) * 0.18;
    ctx.save();
    ctx.lineCap = "round";
    ctx.shadowColor = lc.shadow; ctx.shadowBlur = 34;
    ctx.strokeStyle = lc.outer;
    ctx.lineWidth = (lz.upgraded ? 40 : 22) * flick;
    ctx.beginPath(); ctx.moveTo(lx1, ly1); ctx.lineTo(lz.foe.x, lz.foe.y); ctx.stroke();
    ctx.strokeStyle = lc.mid;
    ctx.lineWidth = (lz.upgraded ? 20 : 11) * flick;
    ctx.beginPath(); ctx.moveTo(lx1, ly1); ctx.lineTo(lz.foe.x, lz.foe.y); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = lc.core;
    ctx.lineWidth = (lz.upgraded ? 8 : 4.5) * flick;
    ctx.beginPath(); ctx.moveTo(lx1, ly1); ctx.lineTo(lz.foe.x, lz.foe.y); ctx.stroke();
    var ig = ctx.createRadialGradient(lz.foe.x, lz.foe.y, 1, lz.foe.x, lz.foe.y, lz.upgraded ? 54 : 38);
    ig.addColorStop(0, lc.core);
    ig.addColorStop(0.45, lc.hit);
    ig.addColorStop(1, lc.fade);
    circle(ctx, lz.foe.x, lz.foe.y, lz.upgraded ? 54 : 38);
    ctx.fillStyle = ig; ctx.fill();
    ctx.restore();
  });

  /* 钉子连线引爆特效（蓝色连线） */
  S.nailLines.forEach(function(nl){
    ctx.save();
    ctx.globalAlpha = Math.min(1, nl.t / nl.maxT * 1.6);
    ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2.6; ctx.lineCap = "round";
    ctx.shadowColor = "#0284c7"; ctx.shadowBlur = 12;
    nl.pts.forEach(function(pt){
      ctx.beginPath(); ctx.moveTo(pt.x, pt.y); ctx.lineTo(nl.fx, nl.fy); ctx.stroke();
    });
    for (var npi=1; npi<nl.pts.length; npi++){
      ctx.beginPath();
      ctx.moveTo(nl.pts[npi-1].x, nl.pts[npi-1].y);
      ctx.lineTo(nl.pts[npi].x, nl.pts[npi].y);
      ctx.stroke();
    }
    ctx.restore();
  });
  /* 场上与身上的钉子 */
  S.nails.forEach(function(n){
    ctx.save();
    ctx.translate(n.x, n.y);
    ctx.rotate(n.ang || 0);
    ctx.strokeStyle = "#e5e7eb"; ctx.lineWidth = 3; ctx.lineCap = "round";
    ctx.shadowColor = "#d6a94f"; ctx.shadowBlur = 6;
    ctx.beginPath(); ctx.moveTo(-9, 0); ctx.lineTo(7, 0); ctx.stroke();
    ctx.fillStyle = n.state === "body" ? "#dc2626" : "#d6a94f";
    circle(ctx, -10, 0, 4.2); ctx.fill();
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.moveTo(7, -3); ctx.lineTo(13, 0); ctx.lineTo(7, 3);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  });

  /* 凰轮：发射时变成白色圈（白色一节一节、细灰色连接）；低血时变黑洞 */
  (S.garudas || []).forEach(function(gd){
    ctx.save();
    if (gd.state === "hole"){
      var bhK = Math.max(0, Math.min(1, (gd.t || 0) / 2));
      var bhG = ctx.createRadialGradient(gd.x, gd.y, 4, gd.x, gd.y, 166); /* 黑洞范围 +30% */
      bhG.addColorStop(0, "rgba(0,0,0,.92)");
      bhG.addColorStop(0.35, "rgba(30,10,60,.55)");
      bhG.addColorStop(0.75, "rgba(124,58,237,.22)");
      bhG.addColorStop(1, "rgba(124,58,237,0)");
      ctx.fillStyle = bhG;
      circle(ctx, gd.x, gd.y, 166); ctx.fill();
      ctx.strokeStyle = "rgba(245,158,11,.9)"; ctx.lineWidth = 4.4;
      ctx.shadowColor = "#f59e0b"; ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.ellipse(gd.x, gd.y, 60 + Math.sin(t*9)*4, 22 + Math.cos(t*7)*2.6, -0.35, 0, Math.PI*2);
      ctx.stroke();
      ctx.shadowBlur = 0;
      for (var bhi=0; bhi<3; bhi++){
        ctx.strokeStyle = "rgba(196,181,253," + (0.75 - bhi*0.2) + ")";
        ctx.lineWidth = 3 - bhi*0.6;
        ctx.setLineDash([14,9]); ctx.lineDashOffset = t*(90 + bhi*40) * (bhi % 2 ? -1 : 1);
        circle(ctx, gd.x, gd.y, 44 + bhi*29 + Math.sin(t*6 + bhi)*4); ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.fillStyle = "#000000";
      circle(ctx, gd.x, gd.y, 35); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 2;
      circle(ctx, gd.x, gd.y, 35); ctx.stroke();
      ctx.fillStyle = "#fde68a";
      ctx.font = "900 17px 'PingFang SC','Microsoft YaHei',sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(0,0,0,.8)"; ctx.lineWidth = 4;
      ctx.strokeText("黑洞", gd.x, gd.y - 68);
      ctx.fillText("黑洞", gd.x, gd.y - 68);
    } else {
      /* 发射时变成一个完整的白色圈飞出去（实心白环 + 白色一节一节、细灰色连接） */
      var gdSpin = isFinite(gd.spin) ? gd.spin : t * 9;
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 7; ctx.lineCap = "round";
      ctx.shadowColor = "rgba(255,255,255,.95)"; ctx.shadowBlur = 14;
      circle(ctx, gd.x, gd.y, gd.r); ctx.stroke();
      ctx.strokeStyle = "rgba(209,213,219,.9)"; ctx.lineWidth = 2.4;
      circle(ctx, gd.x, gd.y, gd.r - 5); ctx.stroke();
      ctx.shadowBlur = 0;
      var segN = 10;
      var segPts = [];
      for (var gsi=0; gsi<segN; gsi++){
        var gsa = gdSpin + gsi*Math.PI*2/segN;
        segPts.push([gd.x + Math.cos(gsa)*gd.r, gd.y + Math.sin(gsa)*gd.r]);
      }
      ctx.strokeStyle = "#9ca3af"; ctx.lineWidth = 3; ctx.lineCap = "round";
      ctx.beginPath();
      segPts.forEach(function(pt, idx){ if (idx === 0) ctx.moveTo(pt[0], pt[1]); else ctx.lineTo(pt[0], pt[1]); });
      ctx.closePath(); ctx.stroke();
      segPts.forEach(function(pt, idx){
        var sgr = idx === 0 ? 10.5 : 8.6;
        var sgG = ctx.createRadialGradient(pt[0]-3, pt[1]-3.4, 1, pt[0], pt[1], sgr*1.15);
        sgG.addColorStop(0, "#ffffff"); sgG.addColorStop(0.7, "#f3f4f6"); sgG.addColorStop(1, "#c9ced6");
        circle(ctx, pt[0], pt[1], sgr); ctx.fillStyle = sgG; ctx.fill();
        ctx.strokeStyle = "rgba(107,114,128,.8)"; ctx.lineWidth = 1.6; ctx.stroke();
      });
      ctx.fillStyle = "#111827";
      circle(ctx, segPts[0][0] + 3, segPts[0][1] - 2.4, 2.3); ctx.fill();
    }
    ctx.restore();
  });

  /* 日车领域审判：木栅栏 + 审判者（白色脸、黑色上半身、金色天秤） */
  if (S.judge){ /* 判定一结束审判者立刻消失，不再用 judgeFx 残留 */
    var jSrc = S.judge.source;
    var jFoe = S.judge.foe;
    ctx.save();
    ctx.fillStyle = "rgba(12,8,4,.5)";
    ctx.fillRect(0,0,ARENA,ARENA);
    /* 两侧木栅栏围住双方 */
    [jSrc, jFoe].forEach(function(jb){
      if (!jb) return;
      var fenceR = jb.r + 30;
      ctx.strokeStyle = "#8a5a2b"; ctx.lineCap = "round";
      for (var fni=0; fni<14; fni++){
        var fna = fni*Math.PI*2/14;
        var fnx = jb.x + Math.cos(fna)*fenceR, fny = jb.y + Math.sin(fna)*fenceR;
        ctx.lineWidth = 7;
        ctx.beginPath();
        ctx.moveTo(fnx, fny + 15); ctx.lineTo(fnx, fny - 17);
        ctx.stroke();
        ctx.fillStyle = "#a06a33";
        ctx.beginPath();
        ctx.moveTo(fnx - 5, fny - 15); ctx.lineTo(fnx, fny - 24); ctx.lineTo(fnx + 5, fny - 15);
        ctx.closePath(); ctx.fill();
      }
      ctx.strokeStyle = "rgba(138,90,43,.95)"; ctx.lineWidth = 5;
      circle(ctx, jb.x, jb.y, fenceR); ctx.stroke();
      ctx.strokeStyle = "rgba(160,106,51,.8)"; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.ellipse(jb.x, jb.y + 10, fenceR, fenceR*0.94, 0, 0, Math.PI*2); ctx.stroke();
    });
    /* 审判者居中：判定一出（有罪/无罪）立刻消失，不等领域收尾 */
    var jx = ARENA/2, jy = ARENA/2;
    var judgeBob = Math.sin(t*2.6) * 4;
    var verdict = S.judge.verdict;
    var tilt = verdict === "guilty" ? 0.3 : (verdict === "innocent" ? -0.3 : Math.sin(t*3.4)*0.07);
    if (!verdict){
    ctx.save();
    ctx.translate(jx, jy + judgeBob);
    ctx.shadowColor = "rgba(245,158,11,.85)"; ctx.shadowBlur = 22;
    /* 黑色上半身 */
    ctx.fillStyle = "#0c0a09";
    ctx.beginPath();
    ctx.moveTo(-58, 92);
    ctx.quadraticCurveTo(-64, 6, -34, -24);
    ctx.quadraticCurveTo(0, -40, 34, -24);
    ctx.quadraticCurveTo(64, 6, 58, 92);
    ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(245,158,11,.65)"; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-34, -22); ctx.quadraticCurveTo(0, 22, 34, -22);
    ctx.stroke();
    /* 白色脸 */
    var faceG = ctx.createRadialGradient(-9, -72, 4, 0, -58, 46);
    faceG.addColorStop(0, "#ffffff"); faceG.addColorStop(1, "#d6d3cd");
    ctx.fillStyle = faceG;
    ctx.beginPath(); ctx.ellipse(0, -58, 31, 40, 0, 0, Math.PI*2); ctx.fill();
    ctx.strokeStyle = "rgba(87,83,78,.8)"; ctx.lineWidth = 2.4; ctx.stroke();
    /* 闭眼 + 缝嘴（审判者） */
    ctx.strokeStyle = "#292524"; ctx.lineCap = "round"; ctx.lineWidth = 3.4;
    [-1,1].forEach(function(sd){
      ctx.beginPath();
      ctx.moveTo(sd*17 - 8, -66);
      ctx.quadraticCurveTo(sd*17, -60, sd*17 + 8, -66);
      ctx.stroke();
    });
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-11, -36); ctx.lineTo(11, -36); ctx.stroke();
    ctx.lineWidth = 2;
    for (var jmi=-2; jmi<=2; jmi++){
      ctx.beginPath(); ctx.moveTo(jmi*5, -40); ctx.lineTo(jmi*5, -32); ctx.stroke();
    }
    /* 金色天秤：横梁随判决倾斜 */
    ctx.save();
    ctx.translate(0, 6);
    ctx.strokeStyle = "#f59e0b"; ctx.lineCap = "round";
    ctx.shadowColor = "#f59e0b"; ctx.shadowBlur = 12;
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(0, -34); ctx.lineTo(0, 46); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-20, 52); ctx.lineTo(20, 52); ctx.stroke();
    ctx.fillStyle = "#fbbf24";
    circle(ctx, 0, -40, 8); ctx.fill();
    ctx.save();
    ctx.rotate(tilt);
    ctx.lineWidth = 5.4;
    ctx.beginPath(); ctx.moveTo(-74, -34); ctx.lineTo(74, -34); ctx.stroke();
    [-1,1].forEach(function(sd){
      var panY = -34 + sd * Math.sin(tilt) * 74;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(sd*74, -34); ctx.lineTo(sd*74 - 17, panY + 30);
      ctx.moveTo(sd*74, -34); ctx.lineTo(sd*74 + 17, panY + 30);
      ctx.stroke();
      var panG = ctx.createLinearGradient(sd*74 - 24, panY + 28, sd*74 + 24, panY + 46);
      panG.addColorStop(0, "#fde68a"); panG.addColorStop(1, "#b45309");
      ctx.fillStyle = panG;
      ctx.beginPath();
      ctx.moveTo(sd*74 - 25, panY + 30);
      ctx.quadraticCurveTo(sd*74, panY + 54, sd*74 + 25, panY + 30);
      ctx.closePath(); ctx.fill();
    });
    ctx.restore();
    ctx.restore();
    ctx.restore();
    } /* 判定后审判者已消失，只剩栅栏与判定文案收尾 */
    /* 审判文案 */
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    var judgeLine = verdict ? (verdict === "guilty" ? "有罪！处刑者之剑" : "无罪 · 木槌强化")
                            : "领域展开 · 诛伏赐死";
    ctx.font = "900 25px 'PingFang SC','Microsoft YaHei',sans-serif";
    ctx.fillStyle = verdict === "guilty" ? "#fca5a5" : (verdict === "innocent" ? "#bae6fd" : "#fde68a");
    ctx.strokeStyle = "rgba(0,0,0,.82)"; ctx.lineWidth = 6;
    var judgeTextY = Math.max(34, jy - 138);
    ctx.strokeText(judgeLine, jx, judgeTextY);
    ctx.fillText(judgeLine, jx, judgeTextY);
    if (S.judge && !verdict){
      ctx.font = "800 16px 'PingFang SC','Microsoft YaHei',sans-serif";
      ctx.fillStyle = "#e7e5e4";
      var chanceTxt = "有罪概率 " + Math.round(S.judge.chance * 100) + "%";
      ctx.strokeText(chanceTxt, jx, judgeTextY + 30);
      ctx.fillText(chanceTxt, jx, judgeTextY + 30);
    }
    ctx.restore();
  }

  /* 游云：红色三节棍绕身旋转（红棍三节、银链连接，拖出红色残影） */
  S.balls.forEach(function(b){
    if (!b.alive || b.type !== "toji" || S.time >= (b.yunUntil || 0)) return;
    ctx.save();
    var yunProg = Math.max(0, Math.min(1, (b.yunUntil - S.time) / 0.5));
    /* 红色残影轨迹 */
    for (var tr=0; tr<3; tr++){
      ctx.strokeStyle = "rgba(220,38,38," + (0.22 - tr*0.06) * yunProg + ")";
      ctx.lineWidth = 9 - tr*2;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r + 38 - tr*7, t*16 - tr*0.5 - 1.5, t*16 - tr*0.5);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(239,68,68,.4)"; ctx.lineWidth = 3;
    circle(ctx, b.x, b.y, b.r + 34); ctx.stroke();
    /* 三节红棍 + 银链，绕身旋转挥舞 */
    for (var yi=0; yi<3; yi++){
      var ya = t*22 + yi*Math.PI*2/3;
      var pts = [];
      for (var seg=0; seg<3; seg++){
        var sa = ya + seg*0.34;
        var sr = b.r + 16 + seg*17;
        pts.push([b.x + Math.cos(sa)*sr, b.y + Math.sin(sa)*sr]);
      }
      /* 银链连接三节 */
      ctx.strokeStyle = "#e7e5e4"; ctx.lineWidth = 2.6; ctx.lineCap = "round";
      ctx.shadowColor = "#ef4444"; ctx.shadowBlur = 8;
      ctx.setLineDash([4,3]);
      ctx.beginPath();
      ctx.moveTo(b.x + Math.cos(ya)*(b.r + 4), b.y + Math.sin(ya)*(b.r + 4));
      pts.forEach(function(pt){ ctx.lineTo(pt[0], pt[1]); });
      ctx.stroke();
      ctx.setLineDash([]);
      /* 三节红色棍身 */
      for (var seg2=0; seg2<3; seg2++){
        var p1 = pts[seg2];
        var p2 = seg2 < 2 ? pts[seg2+1]
          : [b.x + Math.cos(ya + 3*0.34)*(b.r + 16 + 3*17), b.y + Math.sin(ya + 3*0.34)*(b.r + 16 + 3*17)];
        var mx = (p1[0]+p2[0])/2, my = (p1[1]+p2[1])/2;
        var segLen = Math.hypot(p2[0]-p1[0], p2[1]-p1[1]) * 0.82;
        var segA = Math.atan2(p2[1]-p1[1], p2[0]-p1[0]);
        ctx.save();
        ctx.translate(mx, my); ctx.rotate(segA);
        ctx.shadowColor = "#dc2626"; ctx.shadowBlur = 12;
        var yunG = ctx.createLinearGradient(0, -5, 0, 5);
        yunG.addColorStop(0, "#fca5a5"); yunG.addColorStop(0.45, "#dc2626"); yunG.addColorStop(1, "#7f1d1d");
        ctx.fillStyle = yunG;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(-segLen/2, -5, segLen, 10, 5);
        else ctx.rect(-segLen/2, -5, segLen, 10);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.fillStyle = "#e7e5e4";
        ctx.fillRect(-segLen/2, -5, 3.4, 10);
        ctx.fillRect(segLen/2 - 3.4, -5, 3.4, 10);
        ctx.restore();
      }
    }
    ctx.restore();
  });

  /* 万里锁锁链 */
  S.chains.forEach(function(ch){
    if (!ch.from.alive || !ch.to.alive) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, ch.t / 0.18);
    ctx.strokeStyle = ch.color || "#cbd5e1"; ctx.lineWidth = 3.4; ctx.lineCap = "round";
    ctx.setLineDash([7,5]);
    ctx.beginPath();
    ctx.moveTo(ch.from.x, ch.from.y);
    var cmx = (ch.from.x + ch.to.x)/2, cmy = (ch.from.y + ch.to.y)/2 + 16;
    ctx.quadraticCurveTo(cmx, cmy, ch.to.x, ch.to.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = ch.color || "#e2e8f0";
    circle(ctx, ch.to.x, ch.to.y, 5); ctx.fill();
    ctx.restore();
  });

  /* 闪电（黑闪红包黑长闪电 / 放电 / 幻兽劈雷 / 雷落） */
  S.bolts.forEach(function(bo){
    ctx.save();
    ctx.globalAlpha = Math.min(1, bo.t / (bo.maxT*0.6));
    if (bo.blackFlash && bo.pts){
      /* 黑闪：红包黑锯齿闪电，根部粗、向末端逐渐收细成尖刺状尖头（无圆角圆头）；
         先填更宽的红色包边多边形，再填黑色芯多边形，两层都收细到尖，分叉同口径，无白色 */
      ctx.lineJoin = "miter"; ctx.miterLimit = 10;
      ctx.shadowColor = bo.glow || "#dc2626"; ctx.shadowBlur = 14;
      var bfPaths = [bo.pts].concat(bo.branches || []);
      for (var bfPass=0; bfPass<2; bfPass++){
        ctx.fillStyle = bfPass === 0 ? (bo.outline || "#dc2626") : "#000000";
        for (var bfPi=0; bfPi<bfPaths.length; bfPi++){
          var bfPts = bfPaths[bfPi], bfN = bfPts.length;
          var bfW = (bfPass === 0 ? bo.width : bo.width * 0.55) * (bfPi === 0 ? 1 : 0.55);
          var bfLeft = [], bfRight = [];
          for (var bfKi=0; bfKi<bfN; bfKi++){
            var bfF = bfKi / (bfN - 1);
            var bfHalf = bfW * 0.5 * Math.pow(1 - bfF, 0.8); /* 根部最宽，末端收成尖 */
            var bfPrev = bfPts[Math.max(0, bfKi - 1)], bfNext = bfPts[Math.min(bfN - 1, bfKi + 1)];
            var bfDx = bfNext.x - bfPrev.x, bfDy = bfNext.y - bfPrev.y;
            var bfDl = Math.hypot(bfDx, bfDy) || 1;
            var bfNx = -bfDy / bfDl, bfNy = bfDx / bfDl;
            bfLeft.push({ x:bfPts[bfKi].x + bfNx * bfHalf, y:bfPts[bfKi].y + bfNy * bfHalf });
            bfRight.push({ x:bfPts[bfKi].x - bfNx * bfHalf, y:bfPts[bfKi].y - bfNy * bfHalf });
          }
          ctx.beginPath();
          ctx.moveTo(bfLeft[0].x, bfLeft[0].y);
          for (var bfLi=1; bfLi<bfN; bfLi++) ctx.lineTo(bfLeft[bfLi].x, bfLeft[bfLi].y);
          for (var bfRi=bfN-1; bfRi>=0; bfRi--) ctx.lineTo(bfRight[bfRi].x, bfRight[bfRi].y);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();
      return;
    }
    ctx.strokeStyle = bo.color; ctx.lineWidth = bo.width; ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.shadowColor = bo.glow || "#facc15"; ctx.shadowBlur = 14;
    var segs = 6;
    ctx.beginPath();
    ctx.moveTo(bo.x1, bo.y1);
    for (var bi2=1; bi2<segs; bi2++){
      var bk = bi2/segs;
      var jx = Math.sin(bo.x1*12.9 + bi2*78.2 + t*60) * 17;
      var jy = Math.cos(bo.y1*7.7 + bi2*39.4 + t*60) * 17;
      ctx.lineTo(bo.x1 + (bo.x2 - bo.x1)*bk + jx, bo.y1 + (bo.y2 - bo.y1)*bk + jy);
    }
    ctx.lineTo(bo.x2, bo.y2);
    ctx.stroke();
    /* 芯线：普通闪电白色芯；黑闪带 core（红/黑互芯），不描白色 */
    ctx.strokeStyle = bo.core || "rgba(255,255,255,.9)"; ctx.lineWidth = Math.max(1.2, bo.width*0.4);
    ctx.stroke();
    ctx.restore();
  });

  /* 里梅霜凪：锥形风暴扇面 + 冰晶流线 */
  (S.iceStorms || []).forEach(function(st){
    var sk = Math.max(0, st.t / st.maxT);
    ctx.save();
    var sg3 = ctx.createRadialGradient(st.x, st.y, 8, st.x, st.y, st.range);
    sg3.addColorStop(0, "rgba(240,249,255," + (0.5*sk) + ")");
    sg3.addColorStop(0.55, "rgba(125,211,252," + (0.32*sk) + ")");
    sg3.addColorStop(1, "rgba(56,189,248,0)");
    ctx.fillStyle = sg3;
    ctx.beginPath();
    ctx.moveTo(st.x, st.y);
    ctx.arc(st.x, st.y, st.range, st.ang - st.half, st.ang + st.half);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(224,242,254," + (0.75*sk) + ")"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
    for (var sli=0; sli<9; sli++){
      var sla = st.ang - st.half + (sli/8) * st.half*2;
      var sl0 = 34 + (sli % 3) * 26, sl1 = st.range * (0.72 + (sli % 4) * 0.08);
      ctx.beginPath();
      ctx.moveTo(st.x + Math.cos(sla)*sl0, st.y + Math.sin(sla)*sl0);
      ctx.lineTo(st.x + Math.cos(sla)*sl1, st.y + Math.sin(sla)*sl1);
      ctx.stroke();
    }
    ctx.restore();
  });

  /* 里梅冰瀑引爆：冰炸开——中央闪光 + 冰晶碎片崩飞 + 裂纹冰环扩散 */
  (S.iceBursts || []).forEach(function(ib){
    var ik = 1 - Math.max(0, ib.t / ib.maxT); /* 0→1 */
    var ie = 1 - Math.pow(1 - ik, 3); /* easeOut */
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - ik);
    var ifg = ctx.createRadialGradient(ib.x, ib.y, 2, ib.x, ib.y, 30 + ie*70);
    ifg.addColorStop(0, "rgba(240,249,255,.95)");
    ifg.addColorStop(0.4, "rgba(125,211,252,.55)");
    ifg.addColorStop(1, "rgba(56,189,248,0)");
    circle(ctx, ib.x, ib.y, 30 + ie*70);
    ctx.fillStyle = ifg; ctx.fill();
    /* 裂纹冰环：锯齿多边形向外扩 */
    ctx.strokeStyle = "rgba(224,242,254,.95)"; ctx.lineWidth = 3.2; ctx.lineJoin = "round";
    ctx.shadowColor = "#38bdf8"; ctx.shadowBlur = 14;
    ctx.beginPath();
    for (var iri=0; iri<=16; iri++){
      var ira = ib.seed + iri/16 * Math.PI*2;
      var irr = (26 + ie*92) * (iri % 2 ? 0.82 : 1.08);
      var irx = ib.x + Math.cos(ira)*irr, iry = ib.y + Math.sin(ira)*irr;
      if (iri===0) ctx.moveTo(irx, iry); else ctx.lineTo(irx, iry);
    }
    ctx.closePath(); ctx.stroke();
    ctx.shadowBlur = 0;
    /* 冰晶碎片：尖头朝外崩飞并旋转 */
    for (var isi=0; isi<16; isi++){
      var isa = ib.seed*1.7 + isi/16 * Math.PI*2 + Math.sin(isi*3.1)*0.16;
      var isd = 14 + ie * (78 + 34*Math.abs(Math.sin(isi*2.3)));
      var isx = ib.x + Math.cos(isa)*isd, isy = ib.y + Math.sin(isa)*isd;
      var isl = (17 - ik*7) * (0.75 + 0.45*Math.abs(Math.cos(isi*1.9)));
      ctx.save();
      ctx.translate(isx, isy); ctx.rotate(isa + ik*2.2*(isi % 2 ? 1 : -1));
      ctx.fillStyle = isi % 3 ? "#bae6fd" : "#f0f9ff";
      ctx.strokeStyle = "rgba(2,132,199,.8)"; ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(isl, 0); ctx.lineTo(-isl*0.45, isl*0.34); ctx.lineTo(-isl*0.2, 0); ctx.lineTo(-isl*0.45, -isl*0.34);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  });

  /* 里梅巨大冰锥：10 枚融合后从天而降，锁定敌方头顶坠落 + 落点预警圈 */
  (S.giantIceCones || []).forEach(function(g){
    var gk = 1 - Math.max(0, g.t / g.maxT); /* 0→1 */
    var ge = gk * gk;
    ctx.save();
    ctx.strokeStyle = "rgba(125,211,252," + (0.55 + 0.4*Math.sin(t*30)) + ")";
    ctx.lineWidth = 3; ctx.setLineDash([9,7]);
    circle(ctx, g.x, g.y, 58); ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = "rgba(224,242,254,.95)"; ctx.lineWidth = 3.4;
    circle(ctx, g.x, g.y, 58 * gk); ctx.stroke();
    var gy = g.y - (1 - ge) * 300;
    ctx.shadowColor = "#38bdf8"; ctx.shadowBlur = 26;
    ctx.strokeStyle = "rgba(186,230,253,.75)"; ctx.lineWidth = 15; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(g.x, gy - 150); ctx.lineTo(g.x, gy - 34); ctx.stroke();
    var gg = ctx.createLinearGradient(g.x - 34, gy - 96, g.x + 34, gy + 54);
    gg.addColorStop(0, "#0284c7"); gg.addColorStop(0.45, "#bae6fd"); gg.addColorStop(1, "#f0f9ff");
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.moveTo(g.x, gy + 56);
    ctx.lineTo(g.x - 36, gy - 62);
    ctx.lineTo(g.x - 14, gy - 34);
    ctx.lineTo(g.x, gy - 102);
    ctx.lineTo(g.x + 14, gy - 34);
    ctx.lineTo(g.x + 36, gy - 62);
    ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(240,249,255,.95)"; ctx.lineWidth = 2.4; ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(g.x, gy + 56); ctx.lineTo(g.x, gy - 102);
    ctx.moveTo(g.x - 36, gy - 62); ctx.lineTo(g.x + 36, gy - 62);
    ctx.stroke();
    ctx.restore();
  });

  /* 万特效：飞球禁锢（银灰小球飞向对手、黑色禁锢环）/ 格挡护盾 */
  (S.yorozuFx || []).forEach(function(fx){
    var fk = 1 - Math.max(0, fx.t / fx.maxT);
    ctx.save();
    if (fx.kind === "bind" && fx.foe && fx.foe.alive){
      for (var bi3=0; bi3<(fx.count || 4); bi3++){
        var ba3 = bi3 * Math.PI*2/(fx.count || 4) + fk*2.4;
        var bx4 = fx.x + (fx.foe.x - fx.x)*fk + Math.cos(ba3)*(1-fk)*36;
        var by4 = fx.y + (fx.foe.y - fx.y)*fk + Math.sin(ba3)*(1-fk)*36 - Math.sin(fk*Math.PI)*34;
        ctx.shadowColor = "rgba(156,163,175,.9)"; ctx.shadowBlur = 12;
        var bg3 = ctx.createRadialGradient(bx4-3, by4-3, 1, bx4, by4, 10);
        bg3.addColorStop(0, "#f9fafb"); bg3.addColorStop(0.5, "#c3c9d1"); bg3.addColorStop(1, "#6b7280");
        circle(ctx, bx4, by4, 9.5); ctx.fillStyle = bg3; ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "rgba(75,85,99,.9)";
        ctx.lineWidth = 1.8;
        circle(ctx, bx4, by4, 9.5); ctx.stroke();
      }
      /* 黑色禁锢特效：粗黑环 + 黑色锁链须（细银边衬出黑环） */
      ctx.strokeStyle = "rgba(229,231,235,.55)"; ctx.lineWidth = 9; ctx.lineCap = "round";
      circle(ctx, fx.foe.x, fx.foe.y, fx.foe.r + 15 + Math.sin(t*14)*3); ctx.stroke();
      ctx.strokeStyle = "#000000"; ctx.lineWidth = 6.5;
      ctx.setLineDash([10,6]); ctx.lineDashOffset = -t*52;
      circle(ctx, fx.foe.x, fx.foe.y, fx.foe.r + 15 + Math.sin(t*14)*3); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = "#000000"; ctx.lineWidth = 4.5;
      circle(ctx, fx.foe.x, fx.foe.y, fx.foe.r + 25); ctx.stroke();
      for (var bri=0; bri<8; bri++){
        var bra = bri * Math.PI/4 + t*2.2;
        ctx.beginPath();
        ctx.moveTo(fx.foe.x + Math.cos(bra)*(fx.foe.r + 6), fx.foe.y + Math.sin(bra)*(fx.foe.r + 6));
        ctx.lineTo(fx.foe.x + Math.cos(bra + 0.18)*(fx.foe.r + 30), fx.foe.y + Math.sin(bra + 0.18)*(fx.foe.r + 30));
        ctx.stroke();
      }
    } else if (fx.kind === "block"){
      ctx.globalAlpha = Math.max(0, 1 - fk);
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 4; ctx.lineCap = "round";
      ctx.shadowColor = "#ffffff"; ctx.shadowBlur = 16;
      for (var si3=0; si3<3; si3++){
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, (fx.r || 19) + 12 + fk*22, si3*Math.PI*2/3 + fk*2.2, si3*Math.PI*2/3 + fk*2.2 + 1.45);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "#17171c"; ctx.lineWidth = 3;
      for (var si4=0; si4<3; si4++){
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, (fx.r || 19) + 20 + fk*22, si4*Math.PI*2/3 - fk*2.2 + 1.05, si4*Math.PI*2/3 - fk*2.2 + 2.5);
        ctx.stroke();
      }
    }
    ctx.restore();
  });

  /* 弹道 */
  S.projectiles.forEach(function(p){
    ctx.save();
    if (p.kind === "gridSlash"){
      /* 网格斩飞行物：无边框的平行四边形斩面飞出去斩击——斩面完全由白边黑芯十字组成
         （无填充底色、无边框，十字只留在斩面内部 clip 裁剪），每个十字带两层堆叠淡影。
         斩面超出场地部分裁掉。
         原身网格斩与十影网格斩（每 25 层 50 点）同特效；
         十影版更巨大（宽 130%/厚 26% 场宽）。
         十影空间斩（伤害 = 层数×0.5%敌方最大生命值、100 层为敌方最大生命值的 50%，最终终结技）特效两倍且突破墙壁：不裁剪到场地内，
         斩面两端直接贯穿墙壁伸出地图外。 */
      if (!p.tenSpaceUlt){ ctx.beginPath(); ctx.rect(0, 0, ARENA, ARENA); ctx.clip(); }
      else {
        /* 空间斩出手瞬间全屏白光闪：铺满整个画布（竞技场边界之外也能看到） */
        var spFlash = clamp(1 - (S.time - (p.born || S.time)) / 0.3, 0, 1);
        if (spFlash > 0){
          ctx.fillStyle = "rgba(255,255,255," + (0.5*spFlash) + ")";
          ctx.fillRect(-ARENA, -ARENA, ARENA*3, ARENA*3);
        }
      }
      ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.vy, p.vx));
      var gW = p.gridW, gT = p.gridT, gS = p.gridSkew;
      if (p.tenSpaceUlt){
        /* 空间斩（伤害 = 释放时层数×0.5%敌方最大生命值）：多道平行斩带直接穿透
           竞技场边缘、铺满整个屏幕，主带更宽更亮，伴网格裂纹（纯特效，机制不变） */
        ctx.lineCap = "round";
        var spSeed = p.slashSeed || 0;
        /* 副斩带：与主带平行、错开在飞行方向前后，延伸到屏幕两端之外 */
        [[-gT*3.1, 0.42], [-gT*1.75, 0.62], [gT*1.75, 0.62], [gT*3.1, 0.42]].forEach(function(band){
          ctx.shadowColor = "#ffffff"; ctx.shadowBlur = 30*band[1];
          ctx.strokeStyle = "rgba(254,202,202," + (0.5*band[1]) + ")";
          ctx.lineWidth = gT*1.25*band[1];
          ctx.beginPath(); ctx.moveTo(band[0], -gW*0.72); ctx.lineTo(band[0], gW*0.72); ctx.stroke();
          ctx.strokeStyle = "rgba(255,255,255," + (0.92*band[1]) + ")";
          ctx.lineWidth = Math.max(2.6, gT*0.34*band[1]);
          ctx.beginPath(); ctx.moveTo(band[0], -gW*0.72); ctx.lineTo(band[0], gW*0.72); ctx.stroke();
        });
        /* 主斩带拖尾残影 */
        [[-gT*1.15, "rgba(255,255,255,.2)", gT*1.35], [-gT*0.68, "rgba(255,255,255,.38)", gT*1.1],
         [-gT*0.34, "rgba(255,255,255,.58)", gT*0.9]].forEach(function(tr){
          ctx.strokeStyle = tr[1]; ctx.lineWidth = tr[2];
          ctx.beginPath(); ctx.moveTo(tr[0], -gW*0.66); ctx.lineTo(tr[0], gW*0.66); ctx.stroke();
        });
        /* 主斩带本体：更宽更亮，两端伸出竞技场边界之外 */
        ctx.shadowColor = "#ffffff"; ctx.shadowBlur = 58;
        ctx.strokeStyle = "rgba(248,113,113,.55)"; ctx.lineWidth = gT*1.7;
        ctx.beginPath(); ctx.moveTo(0, -gW*0.68); ctx.lineTo(0, gW*0.68); ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = gT*1.12;
        ctx.beginPath(); ctx.moveTo(0, -gW*0.68); ctx.lineTo(0, gW*0.68); ctx.stroke();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = gT*0.66;
        ctx.beginPath(); ctx.moveTo(0, -gW*0.68); ctx.lineTo(0, gW*0.68); ctx.stroke();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(3.6, gT*0.2);
        ctx.beginPath(); ctx.moveTo(0, -gW*0.68); ctx.lineTo(0, gW*0.68); ctx.stroke();
        /* 网格裂纹：沿斩带蔓延到屏幕边缘之外的白色裂线 */
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2.2;
        ctx.shadowColor = "#fecaca"; ctx.shadowBlur = 12;
        for (var cki=0; cki<26; cki++){
          var ckSeed = spSeed + cki*37.7;
          var ckY = Math.sin(ckSeed*1.7) * gW*0.62;
          var ckX = Math.cos(ckSeed*2.3) * gT*2.6;
          var ckA = Math.sin(ckSeed*3.1) * 1.15 + (cki % 2 ? 0.75 : -0.75);
          var ckL = 52 + Math.abs(Math.sin(ckSeed*4.3)) * 130;
          ctx.globalAlpha = 0.3 + 0.6*Math.abs(Math.sin(ckSeed*5.9 + t*10));
          ctx.beginPath();
          ctx.moveTo(ckX, ckY);
          ctx.lineTo(ckX + Math.cos(ckA)*ckL*0.55, ckY + Math.sin(ckA)*ckL*0.55);
          ctx.lineTo(ckX + Math.cos(ckA + 0.6)*ckL, ckY + Math.sin(ckA + 0.6)*ckL);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(ckX + Math.cos(ckA)*ckL*0.55, ckY + Math.sin(ckA)*ckL*0.55);
          ctx.lineTo(ckX + Math.cos(ckA - 0.85)*ckL*0.8, ckY + Math.sin(ckA - 0.85)*ckL*0.8);
          ctx.stroke();
        }
        ctx.globalAlpha = 1; ctx.shadowBlur = 0;
        /* 斩带两侧空间撕裂锯齿 */
        ctx.fillStyle = "rgba(255,255,255,.92)";
        for (var zki=0; zki<18; zki++){
          var zkY = -gW*0.62 + zki*(gW*1.24/17);
          [-1,1].forEach(function(zsd){
            ctx.beginPath();
            ctx.moveTo(zsd*gT*0.55, zkY - 16);
            ctx.lineTo(zsd*(gT*0.55 + 22 + Math.abs(Math.sin(zki*2.7 + t*15))*30), zkY + 4);
            ctx.lineTo(zsd*gT*0.55, zkY + 20);
            ctx.closePath(); ctx.fill();
          });
        }
      } else {
      /* 网格斩斩面：无红色、无填充底色、无边框，整个斩面完全由十字组成。
         十字与解线条同款（白边黑芯细线条、两端收尖）：先画白色十字、再画黑色细十字。
         沿飞行方向约 3 列、横向约 13 行，十字臂长约为横向间距的 1.1 倍；
         内部排列整齐（位置角度对齐），边缘十字随机错开、约 30% 缺掉；
         每个十字后叠两层错开的淡影（约半臂长/一臂长，透明度 0.35/0.18，略小）；
         亮度稳定不闪烁。十字种子取自斩面尺寸与出生位置，保证同一道斩飞行中图案不跳变。 */
      ctx.beginPath();
      ctx.moveTo(-gT/2 - gS/2, -gW/2);
      ctx.lineTo(gT/2 - gS/2, -gW/2);
      ctx.lineTo(gT/2 + gS/2,  gW/2);
      ctx.lineTo(-gT/2 + gS/2,  gW/2);
      ctx.closePath();
      ctx.clip(); /* 十字只留在斩面内部 */
      var gCols = 3, gRows = 13;
      var gStepX = gT / gCols, gStepY = gW / gRows;
      var gArm = gStepY * 1.1 / 2; /* 十字半臂长（全臂长 ≈ 横向间距 × 1.1） */
      var gSeedBase = (p.born || 0) * 7919 + gW * 0.37 + gT * 1.13;
      var drawCross = function(cx, cy, arm, alpha){
        /* 一根锥形尖线（横/竖各一根）：白外层宽约 5、黑内层宽约 2，与 kaiLine 同款 */
        ctx.globalAlpha = alpha;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.moveTo(cx - arm, cy); ctx.lineTo(cx, cy - 2.5); ctx.lineTo(cx + arm, cy); ctx.lineTo(cx, cy + 2.5);
        ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx, cy - arm); ctx.lineTo(cx + 2.5, cy); ctx.lineTo(cx, cy + arm); ctx.lineTo(cx - 2.5, cy);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#000000";
        ctx.beginPath();
        ctx.moveTo(cx - arm, cy); ctx.lineTo(cx, cy - 1); ctx.lineTo(cx + arm, cy); ctx.lineTo(cx, cy + 1);
        ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx, cy - arm); ctx.lineTo(cx + 1, cy); ctx.lineTo(cx, cy + arm); ctx.lineTo(cx - 1, cy);
        ctx.closePath(); ctx.fill();
      };
      for (var gci=0; gci<gCols; gci++){
        for (var gri=0; gri<gRows; gri++){
          var gEdge = (gci === 0 || gci === gCols-1 || gri === 0 || gri === gRows-1);
          var gHash = Math.abs(Math.sin(gSeedBase + gci*127.1 + gri*311.7)) % 1;
          if (gEdge && gHash < 0.3) continue; /* 约 30% 边缘十字缺掉 */
          var gCy = -gW/2 + gStepY*(gri + 0.5);
          var gCx = gS * gCy / gW - gT/2 + gStepX*(gci + 0.5); /* 中心线随横向斜移（平行四边形） */
          if (gEdge){ /* 边缘随机错开，内部保持整齐 */
            var gHash2 = Math.abs(Math.sin(gSeedBase*1.7 + gci*269.5 + gri*183.3)) % 1;
            gCx += (gHash - 0.5) * gStepX * 0.9;
            gCy += (gHash2 - 0.5) * gStepY * 0.9;
          }
          /* 堆叠淡影：向飞行反方向错开约半臂长与一臂长，略小一圈 */
          drawCross(gCx - gArm, gCy, gArm*0.82, 0.18);
          drawCross(gCx - gArm*0.5, gCy, gArm*0.91, 0.35);
          drawCross(gCx, gCy, gArm, 1);
        }
      }
      ctx.globalAlpha = 1;
      }
    } else if (p.kind === "yorozuLine"){
      /* 液态金属连线：笔直的细黑白金属线射穿对手（直线、再细一点，不弯曲） */
      var ylA = Math.atan2(p.vy, p.vx);
      var ylBx = -Math.cos(ylA), ylBy = -Math.sin(ylA);
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.strokeStyle = "#17171c";
      ctx.shadowColor = "rgba(229,231,235,.8)"; ctx.shadowBlur = 6;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + ylBx*118, p.y + ylBy*118);
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x + ylBx*118, p.y + ylBy*118);
      ctx.stroke();
      ctx.translate(p.x, p.y); ctx.rotate(ylA);
      ctx.fillStyle = "#d1d5db";
      ctx.beginPath();
      ctx.moveTo(15, 0); ctx.lineTo(-3, -2.6); ctx.lineTo(-1, 0); ctx.lineTo(-3, 2.6);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#17171c";
      ctx.beginPath();
      ctx.moveTo(15, 0); ctx.lineTo(1, -1.5); ctx.lineTo(1, 1.5);
      ctx.closePath(); ctx.fill();
    } else if (p.kind === "iceCone"){
      /* 里梅冰锥：尖头朝飞行方向的冰晶锥 */
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.shadowColor = "#38bdf8"; ctx.shadowBlur = 13;
      var icg = ctx.createLinearGradient(-13, 0, 15, 0);
      icg.addColorStop(0, "#0284c7"); icg.addColorStop(0.55, "#bae6fd"); icg.addColorStop(1, "#f0f9ff");
      ctx.fillStyle = icg;
      ctx.beginPath();
      ctx.moveTo(16, 0); ctx.lineTo(-11, 6.5); ctx.lineTo(-6, 0); ctx.lineTo(-11, -6.5);
      ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(240,249,255,.95)"; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-6, 0); ctx.stroke();
    } else if (p.kind === "kenjakuVortex"){
      /* 极之番·漩涡：真正的旋转漩涡——三条螺旋臂向深色涡心收拢、外圈弧光反向扫动，
         不再是放大版小咒灵（无眼睛/球身）；身后拖三股螺旋光带拖尾，跟随飞行轨迹弯曲 */
      var vxSize = p.sizeMul || 1; /* 新宿羂索 Boss 漩涡尺寸×3：拖尾粗细同步放大 */
      var vxTrail = (p.trail && p.trail.length >= 4) ? p.trail.slice().reverse() : null;
      if (!vxTrail){
        vxTrail = [];
        var vxSpd = Math.hypot(p.vx, p.vy) || 1;
        for (var vti=0; vti<20; vti++)
          vxTrail.push({ x:p.x - p.vx/vxSpd*vti*9*vxSize, y:p.y - p.vy/vxSpd*vti*9*vxSize });
      }
      /* 拖尾暗芯：贴着轨迹的深紫粗带，衬出三股光带 */
      for (var vxJ=0; vxJ<vxTrail.length-1; vxJ++){
        var vFade2 = 1 - vxJ/vxTrail.length;
        ctx.strokeStyle = "rgba(46,16,101," + (0.4*vFade2) + ")";
        ctx.lineWidth = (2 + 15*vFade2) * vxSize;
        ctx.beginPath();
        ctx.moveTo(vxTrail[vxJ].x, vxTrail[vxJ].y);
        ctx.lineTo(vxTrail[vxJ+1].x, vxTrail[vxJ+1].y);
        ctx.stroke();
      }
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.shadowColor = "#7c3aed"; ctx.shadowBlur = 16;
      for (var vxStrand=0; vxStrand<3; vxStrand++){
        for (var vxI=0; vxI<vxTrail.length-1; vxI++){
          var vt0 = vxTrail[vxI], vt1 = vxTrail[vxI+1];
          var vdx = vt1.x - vt0.x, vdy = vt1.y - vt0.y, vd = Math.hypot(vdx, vdy) || 1;
          var vpx = -vdy/vd, vpy = vdx/vd;
          var vFade = 1 - vxI/vxTrail.length;
          var vAmp = (3 + vxI*0.85) * vxSize; /* 越往后螺旋摆幅越大，光带散开 */
          var vPh0 = vxI*0.62 - t*20 + vxStrand*Math.PI*2/3;
          var vPh1 = (vxI+1)*0.62 - t*20 + vxStrand*Math.PI*2/3;
          ctx.strokeStyle = vxStrand === 0 ? "rgba(233,213,255," + (0.9*vFade) + ")"
            : (vxStrand === 1 ? "rgba(167,139,250," + (0.85*vFade) + ")"
                               : "rgba(109,40,217," + (0.8*vFade) + ")");
          ctx.lineWidth = (1 + 7*vFade) * vxSize;
          ctx.beginPath();
          ctx.moveTo(vt0.x + vpx*Math.sin(vPh0)*vAmp, vt0.y + vpy*Math.sin(vPh0)*vAmp);
          ctx.lineTo(vt1.x + vpx*Math.sin(vPh1)*(vAmp+0.85), vt1.y + vpy*Math.sin(vPh1)*(vAmp+0.85));
          ctx.stroke();
        }
      }
      ctx.translate(p.x, p.y);
      ctx.shadowColor = "#7c3aed"; ctx.shadowBlur = 26;
      var vxHalo = ctx.createRadialGradient(0, 0, p.r*0.2, 0, 0, p.r*1.9);
      vxHalo.addColorStop(0, "rgba(76,29,149,.55)");
      vxHalo.addColorStop(0.6, "rgba(46,16,101,.28)");
      vxHalo.addColorStop(1, "rgba(46,16,101,0)");
      circle(ctx, 0, 0, p.r*1.9); ctx.fillStyle = vxHalo; ctx.fill();
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      /* 外圈弧光：三段断弧与螺旋臂反向旋转 */
      ctx.save(); ctx.rotate(-t*4.2);
      for (var vxa=0; vxa<3; vxa++){
        ctx.strokeStyle = vxa % 2 ? "rgba(167,139,250,.75)" : "rgba(196,181,253,.9)";
        ctx.lineWidth = 3.2 * vxSize;
        ctx.beginPath();
        ctx.arc(0, 0, p.r*1.45, vxa*Math.PI*2/3, vxa*Math.PI*2/3 + 1.15);
        ctx.stroke();
      }
      ctx.restore();
      /* 三条螺旋臂：阿基米德螺旋由外向内收拢，越靠涡心越亮越细，整体高速旋转 */
      ctx.save(); ctx.rotate(t*7.5);
      for (var vxArm=0; vxArm<3; vxArm++){
        var vxBase = vxArm*Math.PI*2/3;
        for (var vxSeg=0; vxSeg<22; vxSeg++){
          var vk0 = vxSeg/22, vk1 = (vxSeg+1)/22;
          var va0 = vxBase + vk0*Math.PI*2.6, va1 = vxBase + vk1*Math.PI*2.6;
          var vr0 = p.r*1.55*(1-vk0) + p.r*0.12, vr1 = p.r*1.55*(1-vk1) + p.r*0.12;
          ctx.strokeStyle = vk0 < 0.35 ? "rgba(124,58,237,.85)"
            : (vk0 < 0.7 ? "rgba(167,139,250,.95)" : "rgba(233,213,255,.98)");
          ctx.lineWidth = (7.5*(1-vk0) + 1.6) * vxSize;
          ctx.beginPath();
          ctx.moveTo(Math.cos(va0)*vr0, Math.sin(va0)*vr0);
          ctx.lineTo(Math.cos(va1)*vr1, Math.sin(va1)*vr1);
          ctx.stroke();
        }
      }
      ctx.restore();
      /* 涡心：深色凹陷 + 亮色内圈 */
      ctx.shadowBlur = 0;
      var vxCore = ctx.createRadialGradient(0, 0, 1, 0, 0, p.r*0.52);
      vxCore.addColorStop(0, "#05030d"); vxCore.addColorStop(0.75, "#1e0a45"); vxCore.addColorStop(1, "rgba(76,29,149,.0)");
      circle(ctx, 0, 0, p.r*0.52); ctx.fillStyle = vxCore; ctx.fill();
      ctx.strokeStyle = "rgba(221,214,254,.95)"; ctx.lineWidth = 2.4;
      ctx.setLineDash([5,4]); ctx.lineDashOffset = -t*90;
      circle(ctx, 0, 0, p.r*0.42); ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = "900 15px 'PingFang SC','Microsoft YaHei',sans-serif";
      ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
      ctx.fillStyle = "#ddd6fe";
      ctx.strokeStyle = "rgba(0,0,0,.8)"; ctx.lineWidth = 4;
      ctx.strokeText("漩涡", 0, -p.r*1.55 - 12);
      ctx.fillText("漩涡", 0, -p.r*1.55 - 12);
    } else if (p.kind === "kenjakuCurse"){
      ctx.shadowColor = "#7c3aed"; ctx.shadowBlur = 16;
      var kvG = ctx.createRadialGradient(p.x - p.r*0.3, p.y - p.r*0.3, 1, p.x, p.y, p.r*1.25);
      kvG.addColorStop(0, "#6d28d9"); kvG.addColorStop(0.55, "#2e1065"); kvG.addColorStop(1, "#0b0618");
      circle(ctx, p.x, p.y, p.r); ctx.fillStyle = kvG; ctx.fill();
      ctx.strokeStyle = "rgba(196,181,253,.9)"; ctx.lineWidth = 2.2;
      ctx.setLineDash([7,5]); ctx.lineDashOffset = -t*70;
      circle(ctx, p.x, p.y, p.r*1.22); ctx.stroke();
      ctx.setLineDash([]);
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#e9d5ff";
      circle(ctx, p.x - p.r*0.3, p.y - p.r*0.16, Math.max(1.8, p.r*0.16)); ctx.fill();
      circle(ctx, p.x + p.r*0.3, p.y - p.r*0.16, Math.max(1.8, p.r*0.16)); ctx.fill();
    } else if (p.kind === "thorn"){
      var thA = Math.atan2(p.vy, p.vx);
      ctx.translate(p.x, p.y); ctx.rotate(thA);
      ctx.shadowColor = "#65a30d"; ctx.shadowBlur = 9;
      ctx.fillStyle = "#84cc16";
      ctx.beginPath();
      ctx.moveTo(13, 0); ctx.lineTo(-6, -4.6); ctx.lineTo(-2, 0); ctx.lineTo(-6, 4.6);
      ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#ecfccb";
      ctx.beginPath();
      ctx.moveTo(13, 0); ctx.lineTo(2, -2.2); ctx.lineTo(2, 2.2);
      ctx.closePath(); ctx.fill();
    } else if (p.kind === "fish"){
      var fiA = Math.atan2(p.vy, p.vx);
      ctx.translate(p.x, p.y); ctx.rotate(fiA);
      ctx.shadowColor = "#0284c7"; ctx.shadowBlur = 11;
      var fiWag = Math.sin(t*16 + p.x*0.08) * 4;
      ctx.fillStyle = "#0369a1";
      ctx.beginPath();
      ctx.moveTo(-9, 0); ctx.lineTo(-19, -8 + fiWag); ctx.lineTo(-16, fiWag*0.4); ctx.lineTo(-19, 8 + fiWag);
      ctx.closePath(); ctx.fill();
      var fiG = ctx.createLinearGradient(0, -9, 0, 9);
      fiG.addColorStop(0, "#7dd3fc"); fiG.addColorStop(0.55, "#0284c7"); fiG.addColorStop(1, "#e0f2fe");
      ctx.fillStyle = fiG;
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.quadraticCurveTo(4, -9.5, -9, -5);
      ctx.quadraticCurveTo(-13, 0, -9, 5);
      ctx.quadraticCurveTo(4, 9.5, 15, 0);
      ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#0c4a6e";
      ctx.beginPath();
      ctx.moveTo(-2, -6); ctx.quadraticCurveTo(3, -14, 8, -6);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#ffffff";
      circle(ctx, 8.5, -2.6, 2.7); ctx.fill();
      ctx.fillStyle = "#0b1220";
      circle(ctx, 9.4, -2.6, 1.5); ctx.fill();
    } else if (p.kind === "aka"){
      ctx.shadowColor="#ef4444"; ctx.shadowBlur=p.shinjuku ? 34 : 18; /* 反转术式赫同样红色 */
      if (p.shinjuku){
        var ah = ctx.createRadialGradient(p.x,p.y,p.r*0.4,p.x,p.y,p.r*2.4);
        ah.addColorStop(0,"rgba(239,68,68,.5)"); ah.addColorStop(1,"rgba(239,68,68,0)");
        circle(ctx,p.x,p.y,p.r*2.4); ctx.fillStyle=ah; ctx.fill();
      }
      var rg = ctx.createRadialGradient(p.x-4,p.y-4,1,p.x,p.y,p.r);
      rg.addColorStop(0,"#fff1f2"); rg.addColorStop(0.4,"#f87171"); rg.addColorStop(1,"#b91c1c"); /* 反转术式赫红色球身 */
      circle(ctx,p.x,p.y,p.r); ctx.fillStyle=rg; ctx.fill();
      if (p.reverseAka){
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "rgba(254,202,202,.95)"; ctx.lineWidth = 2.4; /* 反转术式赫红色虚线环 */
        ctx.setLineDash([6,5]); ctx.lineDashOffset = t*60;
        circle(ctx,p.x,p.y,p.r + 5); ctx.stroke();
        ctx.setLineDash([]);
      }
    } else if (p.kind === "murasaki"){
      if (p.shinjuku || p.muraLightning){
        /* 茈：身后多股紫色闪电拖尾，锯齿窜动（普通五条与新宿五条一样） */
        var mAng = Math.atan2(p.vy, p.vx);
        var mBackX = -Math.cos(mAng), mBackY = -Math.sin(mAng);
        var mPerpX = -mBackY, mPerpY = mBackX;
        var mSize = p.sizeMul || 1; /* 新宿五条 Boss 茈尺寸×3：闪电拖尾同步放大 */
        var mTrailLen = (p.huge ? 205 : 150) * mSize;
        ctx.lineCap = "round"; ctx.lineJoin = "round";
        ctx.shadowColor = "#a855f7"; ctx.shadowBlur = 18;
        for (var msi=0; msi<6; msi++){
          var mSpread = (msi - 2.5) * (p.huge ? 11 : 8) * mSize;
          ctx.strokeStyle = msi === 2 || msi === 3 ? "rgba(233,213,255,.95)"
            : (msi % 2 ? "rgba(168,85,247,.9)" : "rgba(124,58,237,.85)");
          ctx.lineWidth = ((msi === 2 || msi === 3) ? 4.2 : 2.6) * mSize;
          ctx.beginPath();
          for (var msg=0; msg<=8; msg++){
            var mDist = msg/8 * mTrailLen * (0.82 + (msi % 3)*0.14);
            var mJitter = Math.sin(t*52 + msi*2.3 + msg*1.9) * (3 + msg*2.6);
            var mTx = p.x + mBackX*mDist + mPerpX*(mSpread*(msg/8) + mJitter);
            var mTy = p.y + mBackY*mDist + mPerpY*(mSpread*(msg/8) + mJitter);
            if (msg === 0) ctx.moveTo(p.x + mPerpX*mSpread*0.35, p.y + mPerpY*mSpread*0.35);
            else ctx.lineTo(mTx, mTy);
          }
          ctx.stroke();
        }
        ctx.shadowBlur = 0;
      }
      /* 茈球体（拖尾已在上面画完、原样不动）：五条悟普通茈换新版 Implosion 球体，
         普通/强化 huge/Boss ×3 都按 p.r 缩放；乙骨复制茈（无 muraLightning）保留原版。
         无限制茈是 07-skills-a 的独立序列，不走这里。MURA_BALL_STYLE 改回
         "original" 即恢复原版球体。 */
      if (MURA_BALL_STYLE === "implosion" && (p.shinjuku || p.muraLightning))
        drawMurasakiBallImplosion(ctx, p, t);
      else
        drawMurasakiBallOriginal(ctx, p, t);
    } else if (p.kind === "arrow"){
      ctx.translate(p.x,p.y); ctx.rotate(Math.atan2(p.vy,p.vx));
      if (p.bossArrow) ctx.scale(1.65*3, 1.65*3); /* 新宿原身宿傩 Boss 火焰箭：尺寸变为 3 倍 */
      else if (p.bigArrow) ctx.scale(2, 2); /* 死灭回游普通宿球火焰箭：整个弹道大小两倍 */
      else if (p.trueArrow) ctx.scale(1.65, 1.65); /* 开：大火球 */
      ctx.shadowColor="#f97316"; ctx.shadowBlur=p.trueArrow ? 34 : (p.bigArrow ? 26 : 14);
      if (p.trueArrow){
        var fh = ctx.createRadialGradient(0,0,2,0,0,30);
        fh.addColorStop(0,"rgba(251,191,36,.65)");
        fh.addColorStop(0.55,"rgba(249,115,22,.4)");
        fh.addColorStop(1,"rgba(220,38,38,0)");
        circle(ctx,0,0,30); ctx.fillStyle=fh; ctx.fill();
      }
      ctx.fillStyle = "#fb923c";
      ctx.beginPath();
      ctx.moveTo(20,0); ctx.lineTo(4,-6); ctx.lineTo(-14,-3); ctx.lineTo(-9,0); ctx.lineTo(-14,3); ctx.lineTo(4,6);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#fef3c7";
      ctx.beginPath();
      ctx.moveTo(20,0); ctx.lineTo(8,-3.4); ctx.lineTo(8,3.4);
      ctx.closePath(); ctx.fill();
    } else if (p.kind === "blood"){
      /* 穿血：一条红色直线（高压血线），最前端是尖头、没有白色圆圈 */
      var bang = Math.atan2(p.vy, p.vx);
      var bx0 = p.x - Math.cos(bang)*110, by0 = p.y - Math.sin(bang)*110;
      var bx1 = p.x + Math.cos(bang)*10, by1 = p.y + Math.sin(bang)*10;
      ctx.lineCap = "round";
      ctx.shadowColor = "#dc2626"; ctx.shadowBlur = 12;
      ctx.strokeStyle = "rgba(153,27,27,.8)"; ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(bx0, by0); ctx.lineTo(bx1, by1); ctx.stroke();
      ctx.strokeStyle = "#dc2626"; ctx.lineWidth = 4.2;
      ctx.beginPath(); ctx.moveTo(bx0, by0); ctx.lineTo(bx1, by1); ctx.stroke();
      ctx.strokeStyle = "#ef4444"; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x - Math.cos(bang)*84, p.y - Math.sin(bang)*84);
      ctx.lineTo(bx1, by1); ctx.stroke();
      ctx.shadowBlur = 0;
      /* 红色尖头（小三角，不是圆圈） */
      var bpx = -Math.sin(bang), bpy = Math.cos(bang);
      ctx.fillStyle = "#b91c1c";
      ctx.beginPath();
      ctx.moveTo(p.x + Math.cos(bang)*16, p.y + Math.sin(bang)*16);
      ctx.lineTo(p.x + bpx*4.5, p.y + bpy*4.5);
      ctx.lineTo(p.x - bpx*4.5, p.y - bpy*4.5);
      ctx.closePath(); ctx.fill();
      if (p.bloodHits === 1){ /* 已命中一次：红环提示还剩一次命中（不用白环） */
        ctx.strokeStyle = "rgba(220,38,38,.95)"; ctx.lineWidth = 2;
        circle(ctx,p.x,p.y,p.r+6); ctx.stroke();
      }
    } else if (p.kind === "slashWave"){
      /* 普通宿球三道高速斩击：亮白色月牙剑气，尖端朝飞行方向（原样白色剑气） */
      ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.shadowColor = "#f8fafc"; ctx.shadowBlur = 16;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(19, 0);
      ctx.quadraticCurveTo(3, -18, -15, -13);
      ctx.quadraticCurveTo(-5, 0, -15, 13);
      ctx.quadraticCurveTo(3, 18, 19, 0);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(186,230,253,.85)";
      ctx.beginPath();
      ctx.moveTo(17, 0);
      ctx.quadraticCurveTo(4, -13, -10, -9);
      ctx.quadraticCurveTo(-2, 0, -10, 9);
      ctx.quadraticCurveTo(4, 13, 17, 0);
      ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(255,255,255,.98)"; ctx.lineWidth = 1.6; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-8, -6); ctx.quadraticCurveTo(4, 0, 16, 0); ctx.stroke();
    } else if (p.kind === "sword"){
      /* 刀斩剑气：月牙形剑波 */
      ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.shadowColor = "#e2e8f0"; ctx.shadowBlur = 16;
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.quadraticCurveTo(2, -17, -13, -13);
      ctx.quadraticCurveTo(-3, 0, -13, 13);
      ctx.quadraticCurveTo(2, 17, 16, 0);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "rgba(249,168,212,.75)";
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.quadraticCurveTo(0, -10, -8, -8);
      ctx.quadraticCurveTo(-2, 0, -8, 8);
      ctx.quadraticCurveTo(0, 10, 10, 0);
      ctx.closePath(); ctx.fill();
    } else if (p.kind === "spit"){
      ctx.shadowColor = "#a78bfa"; ctx.shadowBlur = 10;
      var sg = ctx.createRadialGradient(p.x-2, p.y-2, 1, p.x, p.y, p.r);
      sg.addColorStop(0, "#ede9fe"); sg.addColorStop(1, "#6d28d9");
      circle(ctx, p.x, p.y, p.r); ctx.fillStyle = sg; ctx.fill();
    } else if (p.kind === "hairMissile"){
      /* 蓝色头发炮导弹：蓝色发束弹头 + 尾焰 */
      ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.shadowColor = "#2563eb"; ctx.shadowBlur = 18;
      ctx.strokeStyle = "rgba(56,189,248,.6)"; ctx.lineWidth = p.r*0.95; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-p.r*3.6, 0); ctx.lineTo(0, 0); ctx.stroke();
      ctx.strokeStyle = "rgba(186,230,253,.9)"; ctx.lineWidth = p.r*0.42;
      ctx.beginPath(); ctx.moveTo(-p.r*2.6, 0); ctx.lineTo(0, 0); ctx.stroke();
      var mg3 = ctx.createRadialGradient(p.r*0.35, -p.r*0.3, 1, 0, 0, p.r);
      mg3.addColorStop(0, "#eff6ff"); mg3.addColorStop(0.45, "#38bdf8"); mg3.addColorStop(1, "#1d4ed8");
      ctx.beginPath(); ctx.ellipse(0, 0, p.r*1.3, p.r*0.85, 0, 0, Math.PI*2);
      ctx.fillStyle = mg3; ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(30,58,138,.85)"; ctx.lineWidth = 2; ctx.lineCap = "round";
      for (var msi=-2; msi<=2; msi++){
        ctx.beginPath();
        ctx.moveTo(p.r*0.75, msi*p.r*0.3);
        ctx.quadraticCurveTo(-p.r*0.6, msi*p.r*0.44, -p.r*1.8, msi*p.r*0.58);
        ctx.stroke();
      }
    } else if (p.kind === "hair"){
      /* 头发炮：高速发束 */
      ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.shadowColor = "#e5e7eb"; ctx.shadowBlur = 16;
      ctx.strokeStyle = "rgba(229,231,235,.55)"; ctx.lineWidth = p.r*0.9; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-p.r*3.4, 0); ctx.lineTo(0, 0); ctx.stroke();
      var hg2 = ctx.createRadialGradient(p.r*0.3, -p.r*0.3, 1, 0, 0, p.r);
      hg2.addColorStop(0, "#ffffff"); hg2.addColorStop(0.5, "#d1d5db"); hg2.addColorStop(1, "#4b5563");
      ctx.beginPath(); ctx.ellipse(0, 0, p.r*1.25, p.r*0.85, 0, 0, Math.PI*2);
      ctx.fillStyle = hg2; ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(17,24,39,.75)"; ctx.lineWidth = 2; ctx.lineCap = "round";
      for (var hsi=-2; hsi<=2; hsi++){
        ctx.beginPath();
        ctx.moveTo(p.r*0.7, hsi*p.r*0.3);
        ctx.quadraticCurveTo(-p.r*0.6, hsi*p.r*0.42, -p.r*1.7, hsi*p.r*0.55);
        ctx.stroke();
      }
    } else if (p.kind === "maiBullet"){
      /* 构筑子弹：浅绿弹头 + 拖尾 */
      ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.shadowColor = "#22c55e"; ctx.shadowBlur = 12;
      ctx.strokeStyle = "rgba(134,239,172,.6)"; ctx.lineWidth = p.r*0.8; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-p.r*3.4, 0); ctx.lineTo(0, 0); ctx.stroke();
      var mbg = ctx.createRadialGradient(p.r*0.3, -p.r*0.3, 1, 0, 0, p.r);
      mbg.addColorStop(0, "#f0fdf4"); mbg.addColorStop(0.5, "#86efac"); mbg.addColorStop(1, "#15803d");
      ctx.beginPath(); ctx.ellipse(0, 0, p.r*1.35, p.r*0.8, 0, 0, Math.PI*2);
      ctx.fillStyle = mbg; ctx.fill();
    } else if (p.kind === "nail"){
      ctx.translate(p.x, p.y); ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.shadowColor = "#d6a94f"; ctx.shadowBlur = 9;
      ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = 3.4; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(-11, 0); ctx.lineTo(8, 0); ctx.stroke();
      ctx.fillStyle = "#d6a94f";
      circle(ctx, -12, 0, 4.6); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(8, -3.4); ctx.lineTo(16, 0); ctx.lineTo(8, 3.4);
      ctx.closePath(); ctx.fill();
    } else if (p.kind === "vortexShot"){
      ctx.shadowColor = "#7c3aed"; ctx.shadowBlur = 26;
      var vg2 = ctx.createRadialGradient(p.x-6, p.y-6, 2, p.x, p.y, p.r);
      vg2.addColorStop(0, "#f5f3ff"); vg2.addColorStop(0.4, "#a78bfa"); vg2.addColorStop(1, "#2e1065");
      circle(ctx, p.x, p.y, p.r); ctx.fillStyle = vg2; ctx.fill();
      ctx.strokeStyle = "rgba(221,214,254,.95)"; ctx.lineWidth = 3; ctx.lineCap = "round";
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r*0.62, t*14, t*14 + Math.PI*1.3); ctx.stroke();
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r*0.34, -t*18, -t*18 + Math.PI*1.2); ctx.stroke();
    }
    ctx.restore();
  });

  /* 斩击特效（dual = 黑/红直线斩击线：捌黑闪，类似黑闪配色但不是闪电；
     kaiLine = 宿傩新线条：白边黑芯细直线、两端收尖，解/远程解/捌/领域斩击/零解共用，
     可带 diamond 在线段中间画白边黑芯菱形（零解）） */
  S.slashFx.forEach(function(s){
    var k = s.t / s.maxT;
    ctx.save();
    ctx.translate(s.x, s.y); ctx.rotate(s.ang);
    ctx.globalAlpha = Math.min(1, k*1.6);
    ctx.lineCap = "round";
    if (s.kaiLine){
      /* 锥形填充多边形：中部最宽、两端收为尖点；先白外层（宽约 5）再黑内层（宽约 2） */
      var kaiHalf = s.len/2;
      ctx.shadowColor = "rgba(255,255,255,.85)"; ctx.shadowBlur = 6;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(-kaiHalf, 0); ctx.lineTo(0, -2.5); ctx.lineTo(kaiHalf, 0); ctx.lineTo(0, 2.5);
      ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#000000";
      ctx.beginPath();
      ctx.moveTo(-kaiHalf, 0); ctx.lineTo(0, -1); ctx.lineTo(kaiHalf, 0); ctx.lineTo(0, 1);
      ctx.closePath(); ctx.fill();
      if (s.diamond){ /* 零解菱形：白边、纯黑填充，沿斩击线方向，随斩击淡出（globalAlpha 已含） */
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.moveTo(-s.diamond.rx, 0); ctx.lineTo(0, -s.diamond.ry);
        ctx.lineTo(s.diamond.rx, 0); ctx.lineTo(0, s.diamond.ry);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = "#000000";
        ctx.beginPath();
        ctx.moveTo(-s.diamond.rx*0.78, 0); ctx.lineTo(0, -s.diamond.ry*0.62);
        ctx.lineTo(s.diamond.rx*0.78, 0); ctx.lineTo(0, s.diamond.ry*0.62);
        ctx.closePath(); ctx.fill();
      }
    } else if (s.dual && s.thin){
      /* thin（零解）：细黑/红直线斩击，像刀锋划过的细线——主线细、带一道反色细边和黑芯，细但看得清 */
      ctx.shadowColor = s.color === "#000000" ? "#ff1f2d" : s.color;
      ctx.shadowBlur = 7;
      ctx.strokeStyle = s.color; ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-s.len/2, 4*(1-k));
      ctx.lineTo(s.len/2, -4*(1-k));
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = (s.color === "#111827" || s.color === "#000000") ? "#ff1f2d" : "#000000";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-s.len/2 + 7, 4*(1-k) + 4);
      ctx.lineTo(s.len/2 - 7, -4*(1-k) + 4);
      ctx.stroke();
      ctx.strokeStyle = "#000000"; ctx.lineWidth = 0.9; /* 黑红斩击线芯线用黑色，不用白色 */
      ctx.beginPath();
      ctx.moveTo(-s.len/2 + 10, 4*(1-k) - 1.5);
      ctx.lineTo(s.len/2 - 10, -4*(1-k) - 1.5);
      ctx.stroke();
    } else if (s.dual){
      /* dual 黑/红直线斩击（捌黑闪）；big 为加粗版 */
      var dualW = s.big ? 11 : 6.5;
      ctx.shadowColor = s.color === "#000000" ? "#ff1f2d" : s.color;
      ctx.shadowBlur = s.big ? 22 : 13;
      ctx.strokeStyle = s.color; ctx.lineWidth = dualW;
      ctx.beginPath();
      ctx.moveTo(-s.len/2, 7*(1-k));
      ctx.lineTo(s.len/2, -7*(1-k));
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = (s.color === "#111827" || s.color === "#000000") ? "#ff1f2d" : "#000000";
      ctx.lineWidth = s.big ? 5 : 2.6;
      ctx.beginPath();
      ctx.moveTo(-s.len/2 + 9, 13*(1-k) + (s.big ? 8 : 4));
      ctx.lineTo(s.len/2 - 9, -13*(1-k) + (s.big ? 8 : 4));
      ctx.stroke();
      ctx.strokeStyle = "#000000"; ctx.lineWidth = s.big ? 2.6 : 1.4; /* 捌黑闪斩击线芯线用黑色，不用白色 */
      ctx.beginPath();
      ctx.moveTo(-s.len/2 + 14, 7*(1-k) - 3);
      ctx.lineTo(s.len/2 - 14, -7*(1-k) - 3);
      ctx.stroke();
    } else {
      ctx.strokeStyle = s.color;
      ctx.shadowColor = s.color; ctx.shadowBlur = 12;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-s.len/2, 10*(1-k));
      ctx.quadraticCurveTo(0, -16, s.len/2, -10*(1-k));
      ctx.stroke();
      ctx.lineWidth = 2; ctx.strokeStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(-s.len/2, 10*(1-k));
      ctx.quadraticCurveTo(0, -16, s.len/2, -10*(1-k));
      ctx.stroke();
    }
    ctx.restore();
  });

  /* 全图碎裂裂纹（薄冰碎第 3 次）：冰蓝裂纹布满全图，带辉光渐隐 */
  S.crackFx.forEach(function(cf){
    var ck2 = cf.t / cf.maxT;
    ctx.save();
    ctx.globalAlpha = Math.min(1, ck2 * 1.7);
    if (!cf.path){ /* 全图碎裂才铺全屏底色；乌鹭位移路径碎裂只画路径裂纹 */
      ctx.fillStyle = "rgba(125,211,252," + (0.13 * ck2) + ")";
      ctx.fillRect(0, 0, ARENA, ARENA);
    }
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.shadowColor = "#38bdf8"; ctx.shadowBlur = 14;
    cf.lines.forEach(function(pts, idx){
      ctx.strokeStyle = idx % 3 === 0 ? "rgba(249,168,212,.9)" : "rgba(186,230,253,.95)";
      ctx.lineWidth = idx % 3 === 0 ? 2.2 : 3.4;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (var pp=1; pp<pts.length; pp++) ctx.lineTo(pts[pp].x, pts[pp].y);
      ctx.stroke();
    });
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,255,255,.95)"; ctx.lineWidth = 1.4;
    cf.lines.forEach(function(pts){
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (var pp2=1; pp2<pts.length; pp2++) ctx.lineTo(pts[pp2].x, pts[pp2].y);
      ctx.stroke();
    });
    var cg = ctx.createRadialGradient(cf.x, cf.y, 2, cf.x, cf.y, 90);
    cg.addColorStop(0, "rgba(224,242,254,.85)");
    cg.addColorStop(1, "rgba(125,211,252,0)");
    circle(ctx, cf.x, cf.y, 90); ctx.fillStyle = cg; ctx.fill();
    ctx.restore();
  });

  S.balls.forEach(function(b){
    if (b.alive && S.time < b.doorUntil){
      ctx.save();
      var closeK = 1 - Math.min(1, (b.doorUntil - S.time) / 0.25) * 0.35;
      [-1,1].forEach(function(s){
        var dx3 = b.x + s*(b.r + 13)*closeK;
        ctx.fillStyle = "#334155"; ctx.strokeStyle = "#93c5fd"; ctx.lineWidth = 2.4;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(dx3 - 11, b.y - b.r - 14, 22, (b.r + 14)*2, 5);
        else ctx.rect(dx3 - 11, b.y - b.r - 14, 22, (b.r + 14)*2);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#bae6fd";
        ctx.fillRect(dx3 - 6, b.y - b.r - 6, 12, b.r*0.9);
      });
      ctx.restore();
    }
  });

  /* 无限制茈（确认样板，全程约 3.5 秒、无任何文字、无闪电）：
     0~1.4 秒苍（蓝）/赫（红）两个小漩涡绕中心盘旋汇聚，带螺旋轨迹线；
     1.4~2.0 秒黑洞漩涡：纯黑核心（漩涡半径 0.65 倍）、紫色发光吸积光环、
     四条锥形对数螺旋臂向内卷（外圈细、末端尖，近黑芯粗）、碎片被吸入吞掉；
     2.0~3.0 秒黑洞胀大释放：黑芯淡出，紫/白光波一圈圈扩散，边缘压暗；
     3.0~3.5 秒余晖淡出。 */
  if (S.unlimitedMuras) S.unlimitedMuras.forEach(function(seq){
    var age = S.time - seq.start;
    if (age < 0 || age > 3.5) return;
    var pos = unlimitedOrbPositions(seq, age);
    var cx2 = ARENA/2, cy2 = ARENA/2;
    /* 锥形对数螺旋臂：s=0 外圈末端（宽度 0，收成尖），s=1 近黑芯（最粗） */
    function taperedArm(R, innerR, baseAng, twist, maxW, color, alpha){
      var N = 30, pts = [];
      for (var i=0;i<=N;i++){
        var sk = i/N;
        var rr = R * Math.pow(Math.max(0.05, innerR/R), sk); /* 对数螺旋 */
        var aa = baseAng + twist*sk;
        pts.push({ x:cx2 + Math.cos(aa)*rr, y:cy2 + Math.sin(aa)*rr, w:maxW*Math.pow(sk, 1.6) });
      }
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.shadowColor = color; ctx.shadowBlur = 18;
      ctx.beginPath();
      for (var j=0;j<=N;j++){
        var p0 = pts[Math.max(0,j-1)], p1 = pts[Math.min(N,j+1)];
        var tx = p1.x-p0.x, ty = p1.y-p0.y, tl = Math.hypot(tx,ty) || 1;
        var nx = -ty/tl, ny = tx/tl;
        var lx = pts[j].x + nx*pts[j].w/2, ly = pts[j].y + ny*pts[j].w/2;
        if (j === 0) ctx.moveTo(lx, ly); else ctx.lineTo(lx, ly);
      }
      for (var j2=N;j2>=0;j2--){
        var q0 = pts[Math.max(0,j2-1)], q1 = pts[Math.min(N,j2+1)];
        var qtx = q1.x-q0.x, qty = q1.y-q0.y, qtl = Math.hypot(qtx,qty) || 1;
        ctx.lineTo(pts[j2].x + qty/qtl*pts[j2].w/2, pts[j2].y - qtx/qtl*pts[j2].w/2);
      }
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    /* 小漩涡：三条锥形螺旋臂绕小核旋转（苍蓝 / 赫红，体积做小） */
    function miniVortex(ox, oy, r, spin, cMain, cDark, cLight){
      var glow = ctx.createRadialGradient(ox, oy, 1, ox, oy, r*1.9);
      glow.addColorStop(0, cLight); glow.addColorStop(0.45, cMain); glow.addColorStop(1, "rgba(0,0,0,0)");
      ctx.save();
      ctx.globalAlpha = 0.55;
      circle(ctx, ox, oy, r*1.9); ctx.fillStyle = glow; ctx.fill();
      ctx.restore();
      var saveCx = cx2, saveCy = cy2;
      cx2 = ox; cy2 = oy;
      for (var arm=0; arm<3; arm++)
        taperedArm(r, r*0.22, spin + arm*Math.PI*2/3, 2.5, Math.max(3, r*0.42), arm === 1 ? cDark : cMain, 0.95);
      cx2 = saveCx; cy2 = saveCy;
      var core = ctx.createRadialGradient(ox-r*0.15, oy-r*0.15, 1, ox, oy, r*0.42);
      core.addColorStop(0, "#ffffff"); core.addColorStop(0.55, cLight); core.addColorStop(1, cDark);
      ctx.save();
      ctx.shadowColor = cMain; ctx.shadowBlur = 22;
      circle(ctx, ox, oy, r*0.42); ctx.fillStyle = core; ctx.fill();
      ctx.restore();
    }
    ctx.save();
    if (pos.phase === "spiral"){
      /* 中心融合光晕随汇聚渐亮 */
      var fuseGlowR = ARENA*(0.06 + 0.13*pos.k);
      var fuseGlow = ctx.createRadialGradient(cx2, cy2, 1, cx2, cy2, fuseGlowR);
      fuseGlow.addColorStop(0, "rgba(168,85,247," + (0.5*pos.k) + ")");
      fuseGlow.addColorStop(0.55, "rgba(124,58,237," + (0.28*pos.k) + ")");
      fuseGlow.addColorStop(1, "rgba(76,29,149,0)");
      circle(ctx, cx2, cy2, fuseGlowR); ctx.fillStyle = fuseGlow; ctx.fill();
      /* 螺旋轨迹线：按历史位置回溯画出盘旋轨迹，越靠近漩涡越亮越粗 */
      [["ao", "#38bdf8"], ["aka", "#ef4444"]].forEach(function(tr){
        ctx.save();
        ctx.lineCap = "round";
        var steps = 16;
        for (var ti=steps; ti>=1; ti--){
          var pastAge = age - ti*0.038;
          if (pastAge < 0) continue;
          var pPast = unlimitedOrbPositions(seq, pastAge)[tr[0]];
          var pNext = unlimitedOrbPositions(seq, age - (ti-1)*0.038)[tr[0]];
          var fade = 1 - ti/steps;
          ctx.strokeStyle = tr[1];
          ctx.globalAlpha = 0.1 + 0.62*fade*fade;
          ctx.lineWidth = 1 + 3.2*fade;
          ctx.shadowColor = tr[1]; ctx.shadowBlur = 10;
          ctx.beginPath(); ctx.moveTo(pPast.x, pPast.y); ctx.lineTo(pNext.x, pNext.y); ctx.stroke();
        }
        ctx.restore();
      });
      var spin = age*11; /* 小漩涡自转 */
      miniVortex(pos.ao.x, pos.ao.y, pos.orbR, spin, "#0ea5e9", "#1d4ed8", "rgba(186,230,253,.9)");
      miniVortex(pos.aka.x, pos.aka.y, pos.orbR, spin + Math.PI, "#ef4444", "#991b1b", "rgba(254,202,202,.9)");
    } else if (pos.phase === "hole"){
      var R = pos.holeR, blackR = pos.blackR; /* 黑芯 = 漩涡半径 × 0.65 */
      /* 边缘压暗，突出黑洞 */
      var vig = ctx.createRadialGradient(cx2, cy2, R*0.7, cx2, cy2, ARENA*0.72);
      vig.addColorStop(0, "rgba(5,2,18,0)");
      vig.addColorStop(1, "rgba(5,2,18," + (0.34 + 0.3*pos.k) + ")");
      ctx.fillStyle = vig; ctx.fillRect(0, 0, ARENA, ARENA);
      /* 紫色外层光晕 */
      var halo = ctx.createRadialGradient(cx2, cy2, blackR*0.6, cx2, cy2, R*1.85);
      halo.addColorStop(0, "rgba(124,58,237,.5)");
      halo.addColorStop(0.5, "rgba(109,40,217,.26)");
      halo.addColorStop(1, "rgba(76,29,149,0)");
      circle(ctx, cx2, cy2, R*1.85); ctx.fillStyle = halo; ctx.fill();
      /* 四条锥形对数螺旋臂向内卷 */
      var armColors = ["#a855f7", "#7c3aed", "#c084fc", "#6d28d9"];
      for (var arm2=0; arm2<4; arm2++)
        taperedArm(R, blackR*0.92, pos.spin + arm2*Math.PI/2, 2.35,
                   Math.max(6, R*0.17), armColors[arm2], 0.92);
      /* 碎片被吸着绕洞转、越转越小、被吞掉（确定性循环） */
      for (var fi=0; fi<26; fi++){
        var cyc = (age*0.62 + fi*0.61803) % 1; /* 0 外圈 → 1 洞口 */
        var fr = R*1.6*(1-cyc) + blackR*0.95*cyc;
        var fa = fi*2.39996 + age*(1.6 + cyc*3.4) + cyc*4.2;
        var fx = cx2 + Math.cos(fa)*fr, fy = cy2 + Math.sin(fa)*fr;
        var fs = (1-cyc)*clamp(ARENA*0.014, 4, 9) + 1.2;
        ctx.save();
        ctx.translate(fx, fy); ctx.rotate(fa + Math.PI/2);
        ctx.globalAlpha = Math.sin(Math.min(1, cyc*1.15)*Math.PI) * 0.95;
        ctx.fillStyle = fi % 5 === 0 ? "#e9d5ff" : (fi % 5 === 1 ? "#38bdf8" : (fi % 5 === 2 ? "#ef4444" : "#a855f7"));
        ctx.shadowColor = "#a855f7"; ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.moveTo(fs, 0); ctx.lineTo(-fs*0.7, fs*0.55); ctx.lineTo(-fs*0.35, -fs*0.6);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      /* 紫色发光吸积光环（贴着黑芯外沿） */
      ctx.save();
      ctx.lineCap = "round";
      [[blackR + (R-blackR)*0.42, (R-blackR)*0.72, "rgba(124,58,237,.4)", 30],
       [blackR + (R-blackR)*0.3, (R-blackR)*0.46, "rgba(168,85,247,.75)", 34],
       [blackR + (R-blackR)*0.16, Math.max(3, (R-blackR)*0.2), "rgba(233,213,255,.95)", 26]].forEach(function(ring){
        ctx.strokeStyle = ring[2]; ctx.lineWidth = ring[1];
        ctx.shadowColor = "#a855f7"; ctx.shadowBlur = ring[3];
        circle(ctx, cx2, cy2, ring[0]); ctx.stroke();
      });
      ctx.restore();
      /* 纯黑核心 */
      ctx.save();
      ctx.shadowColor = "#7c3aed"; ctx.shadowBlur = 36;
      circle(ctx, cx2, cy2, blackR); ctx.fillStyle = "#000000"; ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(216,180,254,.9)"; ctx.lineWidth = Math.max(2, R*0.03);
      circle(ctx, cx2, cy2, blackR); ctx.stroke();
      ctx.restore();
    } else { /* boom：2.0~3.0 秒光波扩散，3.0~3.5 秒余晖淡出 */
      var bk2 = pos.boomK || 0;
      var afterFade = age > 3.0 ? Math.max(0, 1 - (age - 3.0)/0.5) : 1;
      /* 边缘压暗 */
      var vig2 = ctx.createRadialGradient(cx2, cy2, ARENA*0.3, cx2, cy2, ARENA*0.75);
      vig2.addColorStop(0, "rgba(10,2,24,0)");
      vig2.addColorStop(1, "rgba(10,2,24," + (0.62*(1-bk2*0.55)*afterFade) + ")");
      ctx.fillStyle = vig2; ctx.fillRect(0, 0, ARENA, ARENA);
      /* 紫色光波底晕随扩散变淡 */
      var wash = ctx.createRadialGradient(cx2, cy2, 2, cx2, cy2, Math.max(10, pos.core.r));
      wash.addColorStop(0, "rgba(147,51,234," + (0.4*(1-bk2)*afterFade) + ")");
      wash.addColorStop(0.55, "rgba(124,58,237," + (0.3*(1-bk2)*afterFade) + ")");
      wash.addColorStop(1, "rgba(76,29,149,0)");
      circle(ctx, cx2, cy2, pos.core.r); ctx.fillStyle = wash; ctx.fill();
      /* 黑芯胀大后淡出 */
      if (bk2 < 0.55){
        var blackFade = 1 - bk2/0.55;
        ctx.save();
        ctx.globalAlpha = blackFade*afterFade;
        ctx.shadowColor = "#7c3aed"; ctx.shadowBlur = 44;
        circle(ctx, cx2, cy2, pos.blackR*(1 + bk2*2.4)); ctx.fillStyle = "#000000"; ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "rgba(216,180,254,.85)"; ctx.lineWidth = 3;
        circle(ctx, cx2, cy2, pos.blackR*(1 + bk2*2.4)); ctx.stroke();
        ctx.restore();
      }
      /* 紫/白光波一圈圈往外扩散（五道错开） */
      ctx.save();
      ctx.lineCap = "round";
      [[0, "#ffffff", 7], [0.13, "#c084fc", 10], [0.26, "#ffffff", 6],
       [0.39, "#a855f7", 9], [0.52, "#e9d5ff", 5]].forEach(function(ring){
        var rk = clamp((bk2 - ring[0]) / (1 - ring[0]), 0, 1);
        if (rk <= 0) return;
        var re = 1 - Math.pow(1 - rk, 2.2);
        ctx.strokeStyle = ring[1];
        ctx.globalAlpha = 0.92*(1 - rk*0.8)*afterFade;
        ctx.lineWidth = Math.max(1.6, ring[2]*(1 - rk*0.5)*clamp(ARENA/600, 0.7, 1.4));
        ctx.shadowColor = "#a855f7"; ctx.shadowBlur = 24;
        circle(ctx, cx2, cy2, Math.max(8, pos.blackR + ARENA*0.8*re)); ctx.stroke();
      });
      ctx.restore();
      /* 中央紫色余晖 */
      if (bk2 > 0.4){
        var glowR = ARENA*0.3*(1 - bk2*0.3);
        var glowG = ctx.createRadialGradient(cx2, cy2, 2, cx2, cy2, glowR);
        glowG.addColorStop(0, "rgba(124,58,237," + (0.42*(1-bk2)*afterFade + 0.3*afterFade*(age > 3.0 ? 1 : 0)) + ")");
        glowG.addColorStop(1, "rgba(46,16,101,0)");
        circle(ctx, cx2, cy2, glowR); ctx.fillStyle = glowG; ctx.fill();
      }
    }
    ctx.restore();
  });

  S.waves.forEach(function(w){
    ctx.save();
    ctx.globalAlpha = Math.max(0, w.life/w.maxLife) * 0.8;
    ctx.strokeStyle = w.color; ctx.lineWidth = 5;
    circle(ctx,w.x,w.y,w.r); ctx.stroke();
    ctx.restore();
  });
  S.particles.forEach(function(p){
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life/p.maxLife);
    ctx.fillStyle = p.color;
    circle(ctx,p.x,p.y,p.size); ctx.fill();
    ctx.restore();
  });
  S.texts.forEach(function(tx){
    ctx.save();
    ctx.globalAlpha = Math.min(1, tx.life/0.35);
    ctx.font = "900 " + tx.size + "px 'PingFang SC','Microsoft YaHei',sans-serif";
    ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.lineJoin="round";
    ctx.lineWidth = 5; ctx.strokeStyle = "rgba(0,0,0,.72)";
    var ty = Math.max(16, tx.y);
    ctx.strokeText(tx.str, tx.x, ty);
    ctx.fillStyle = tx.color;
    ctx.fillText(tx.str, tx.x, ty);
    ctx.restore();
  });
  ctx.restore();
}


/* ================= 底部血条区 =================
   主球与召唤物血量统一显示在控制区下方；球身上不再堆血量数字/小血条。
   召唤物过多时缩小行高，列表在栏内滚动，不撑破页面宽度。 */
var hpPanelSig = "";
var hpPanelRows = {};
function hpSummonName(c){
  if (c.isTrueSphere) return "真球";
  if (c.isShark) return "鲨鱼";
  if (c.isTwin) return "真依";
  if (c.tenKind === "agito") return "鄂吐";
  if (c.tenKind === "mahoraga") return "魔虚罗";
  if (c.isMahoraga) return "魔虚罗";
  if (c.isShikigami){
    var shikiNames = { dogBlack:"黑犬", dogWhite:"白犬", gyokuken:"玉犬", nue:"鵺",
                       snake:"大蛇", elephant:"满象", rabbit:"脱兔", bull:"贯牛",
                       toad:"蟾蜍", deer:"圆鹿" };
    return shikiNames[c.shikiKind] || "式神";
  }
  if (c.isCurse){
    if (c.isHyakki) return "百鬼小鬼";
    if (c.curseKind === "dragon") return "虹龙";
    if (c.curseKind === "fly") return "飞行咒灵";
    if (c.curseKind === "bite") return "咬人咒灵";
    if (c.curseKind === "shield") return "盾咒灵";
    return "咒灵";
  }
  if (c.type === "mahito") return "分身" + (c.cloneTier || 2);
  return (c.def ? c.def.name : "召唤物") + "分身";
}
function hpSummonPriority(c){
  if (c.isTrueSphere) return 2;
  if (c.isShark) return 4;
  if (c.isTwin) return 1;
  if (c.tenKind) return 2;
  if (c.isMahoraga) return 2;
  if (c.isCurse && c.curseKind === "dragon") return 3;
  if (c.isShikigami) return 5;
  if (c.isCurse) return 6;
  return 7;
}
function hpEntriesForSide(side){
  /* 该方全部主球各一条主血条（1v1 一个；新宿队伍 2~3 条、Boss 一条置顶醒目）；
     真希&真依：主条是真希、副条是真依，各自一条血条 */
  var entries = mainsOfSide(side).map(function(main){
    return { key:"main-" + side + "-" + main.uid,
             name: main.type === "makimai" ? "真希" : main.def.name,
             entity:main, main:true, boss:!!main.isBoss };
  });
  var summons = [];
  S.clones.forEach(function(c){
    if (c.alive && c.side === side)
      summons.push({ key:"summon-" + c.uid, name:hpSummonName(c), entity:c, priority:hpSummonPriority(c) });
  });
  S.slitWomen.forEach(function(sw, i){
    if (sw.side === side)
      summons.push({ key:"slit-" + side + "-" + sw.bornAt + "-" + i, name:"裂口女",
        entity:{ hp:1, maxHp:1 }, priority:4, invuln:true });
  });
  summons.sort(function(a,b){
    return (a.priority - b.priority) || (a.key < b.key ? -1 : (a.key > b.key ? 1 : 0));
  });
  return entries.concat(summons);
}
function hpFormatValue(entry){
  if (entry.invuln) return "无敌";
  var e = entry.entity;
  var cur = Math.max(0, e.hp || 0), max = Math.max(0, e.maxHp || 0);
  if (max < 10) return cur.toFixed(1) + " / " + max.toFixed(1);
  return Math.ceil(cur) + " / " + Math.ceil(max);
}
function makeHpRow(entry){
  var row = document.createElement("div");
  row.className = entry.main ? "hpMain" : "hpSummon";
  var name = document.createElement("span");
  name.className = "hpName"; name.textContent = entry.name; name.title = entry.name;
  var value = document.createElement("span");
  value.className = "hpValue";
  var track = document.createElement("div");
  track.className = "hpTrack";
  var fill = document.createElement("div");
  fill.className = "hpFill";
  track.appendChild(fill);
  var stacks = null;
  if (entry.main){
    var head = document.createElement("div");
    head.className = "hpHead";
    if (entry.boss){
      var bossTag = document.createElement("span");
      bossTag.className = "hpBossTag"; bossTag.textContent = "BOSS";
      head.appendChild(bossTag);
    }
    head.appendChild(name); head.appendChild(value);
    stacks = document.createElement("div");
    stacks.className = "hpStacks";
    stacks.setAttribute("aria-label", entry.name + "叠层状态");
    /* 叠层标签行放在血条正上方，不再画在球头顶被特效挡住 */
    row.appendChild(head); row.appendChild(stacks); row.appendChild(track);
  } else {
    row.appendChild(name); row.appendChild(track); row.appendChild(value);
  }
  hpPanelRows[entry.key] = { fill:fill, value:value, stacks:stacks, lastText:"", lastWidth:-1, lastClass:"", lastStacks:"" };
  return row;
}
function updateHpPanel(){
  if (!S || typeof document === "undefined") return;
  var left = $("hpSideL"), right = $("hpSideR");
  if (!left || !right) return;
  var panel = $("hpPanel");
  if (panel) panel.classList.toggle("bossMode", !!S.bossMode);
  var sides = [hpEntriesForSide(0), hpEntriesForSide(1)];
  var sig = sides.map(function(entries){
    return entries.map(function(e){ return e.key + ":" + e.name; }).join(",");
  }).join("|");
  if (sig !== hpPanelSig){
    hpPanelSig = sig;
    hpPanelRows = {};
    [left, right].forEach(function(panel, side){
      panel.innerHTML = "";
      var entries = sides[side];
      entries.filter(function(e){ return e.main; })
             .forEach(function(entry){ panel.appendChild(makeHpRow(entry)); });
      var summons = entries.filter(function(e){ return !e.main; });
      if (summons.length){
        var list = document.createElement("div");
        list.className = "hpSummons" + (summons.length > 14 ? " tiny" : (summons.length > 6 ? " dense" : ""));
        summons.forEach(function(entry){ list.appendChild(makeHpRow(entry)); });
        panel.appendChild(list);
      }
    });
  }
  sides.forEach(function(entries){
    entries.forEach(function(entry){
      var row = hpPanelRows[entry.key];
      if (!row) return;
      var e = entry.entity;
      var ratio = entry.invuln ? 1 : clamp((e.hp || 0) / Math.max(1, e.maxHp || 1), 0, 1);
      var width = Math.round(ratio * 1000) / 10;
      if (width !== row.lastWidth){
        row.lastWidth = width;
        row.fill.style.width = width + "%";
      }
      var cls = "hpFill" + (entry.invuln ? " invuln" : (ratio <= 0.25 ? " low" : (ratio <= 0.5 ? " mid" : "")));
      if (cls !== row.lastClass){ row.lastClass = cls; row.fill.className = cls; }
      var text = hpFormatValue(entry);
      if (text !== row.lastText){ row.lastText = text; row.value.textContent = text; }
      if (entry.main && row.stacks){
        var chips = stackChipsFor(e);
        var chipSig = chips.map(function(c){ return c.text + "|" + c.color; }).join(";");
        if (chipSig !== row.lastStacks){
          row.lastStacks = chipSig;
          row.stacks.innerHTML = "";
          chips.forEach(function(c){
            var chip = document.createElement("span");
            chip.className = "hpStack";
            chip.textContent = c.text;
            chip.style.color = c.color;
            chip.style.borderColor = c.color;
            row.stacks.appendChild(chip);
          });
        }
      }
    });
  });
}
