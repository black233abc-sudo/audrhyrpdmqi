"use strict";
/* 对战状态：全局状态 S、实体创建（baseEntity 的技能字段按角色分组注释）、开局 setupMatch、目标与状态工具。 */
/* ================= 对战状态 ================= */
var S = null;
var paused = false, speedMul = 1, rafId = null, lastTs = 0;
var entitySeq = 1;

function baseEntity(typeId, side){
  var def = ballDef(typeId); /* 血量/体型/撞击/移速都读 00-config.js 的角色配置块 */
  var e = {
    uid: entitySeq++, type: typeId, def: def, side: side,
    isClone: false, gen: 0, cloneAge: 0, evolved: false, cloneTier: 3, /* 真人分身分级：1 最小 / 2 分身 / 3 本体大小 / 4 融合大分身（本体按 3） */
    x: 0, y: 0, vx: 0, vy: 0, r: def.radius || BALL_R, baseR: def.radius || BALL_R,
    hp: def.hp * MAP_HP_MUL,
    maxHp: def.hp * MAP_HP_MUL,
    alive: true, flash: 0, scale: 1, distort: 0, transformStacks: 0, vulnStacks: 0, dmgBonus: 1,
    hitDmg: def.hit, speedBase: def.speed,
    slowUntil: 0, slowFactor: 1, dragonSlowUntil: 0, makiSlowUntil: 0, uraumeSlowUntil: 0, rootUntil: 0, knockUntil: 0, freezeUntil: 0, paraUntil: 0, iceFrozenUntil: 0, iceMarkStacks: 0, iceDetonateProg: 0, iceStormProg: 0, /* 控制四级：rootUntil 禁锢 / knockUntil 击飞击退 / freezeUntil+paraUntil 眩晕、iceFrozenUntil 冰冻（同为 3 级、特效分开）/ silenceUntil 禁用技能；iceMarkStacks 里梅冰瀑印记总层数（叠在敌方身上、引爆不消除），iceDetonateProg/iceStormProg 为距下一次引爆/霜凪的进度 */ bleed: 0, bleedAcc: 0, transformSlowStacks: 0, transformSpeedMul: 1, sukunaBurnUntil: 0, sukunaBurnNextTick: 0, sukunaBurnSource: null, sukunaBurnSlashReady: false, lastImmuneTextT: -9, /* 火焰箭灼烧：8 秒、每秒 1 点，重复命中刷新不叠层；sukunaBurnSlashReady 记每发火焰箭一次的联动触发（只有普通宿球三道高速斩击；原身与十影没有这个联动），触发后灼烧继续 */
    makiKnockUntil: 0, makiKnockSource: null, makiKnockBonus: null,
    silenceUntil: 0, domainSlowUntil: 0, domainSlowFactor: 0.5, charged: 0,
    shinjukuDomainUntil: 0, shinjukuDomainActive: false, shinjukuDomainDmg: 0, shinjukuDomainCdUntil: 0, /* 新宿五条领域：茈命中 3 次触发、持续 2 秒、受伤减半、结束按领域内伤害 50% 回血；内置 1.5 秒 CD，结束后 1.5 秒内不叠领域层数 */
    collisionCd: 0, lastTextT: -9, pulled: false, aoDamaged: false, pulledVortex: null, wallBonusUntil: 0, wallBonusDmg: 0, wallBonusSource: null,
    akaBlastUntil: 0, akaBlastVx: 0, akaBlastVy: 0, /* 新宿五条赫命中：沿远离五条悟方向恒速弹飞到地图另一侧墙边（撞墙结束并追加 6 血） */
    maxAoVortex: null, unlimitedRootUntil: 0, /* 被新宿五条最大苍吸住时指向该漩涡（跟着一起旋转）；无限制茈特殊领域内无法移动的截止时间（免疫控制也挡不住） */
    stuckT: 0, stuckX: 0, stuckY: 0, stuckExc: 0, escapeUntil: 0, escapeVx: 0, escapeVy: 0,
    /* 五条 / 新宿五条 */
    barrier: typeId === "gojo" || typeId === "gojoShinjuku", barrierT: 0, enhancedHit: false, miniAoT: 0, miniAoLatchUntil: 0,
    aoT: tuneOf(def, "aoFirst", 1.2), akaT: tuneOf(def, "akaFirst", 2.5), aoCount: 0, akaCount: 0, energy: 0, ultWindup: 0, muraHits: 0,
    lastAoHitT: -9, lastAkaHitT: -9, lastAoHitX: 0, lastAoHitY: 0, gojoMuraPctStacks: 0, gojoAoHitBank: 0, gojoAkaHitBank: 0, /* 苍/赫 0.8 秒内先后命中触发小型茈（普通五条）；普通/新宿五条所有地图每有一发苍命中加一发赫命中叠 1 层，茈附加层数×1%敌方最大生命、无上限（单边命中先存着配对） */
    muraNeed: 3, shinjukuDomainUsed: false, shinjukuEnhancedCount: 0, shinjukuMuraBonus: 0, shinjukuAoAkaHits: 0, shinjukuMaxAoUntil: 0, shinjukuUnlimitedReady: false, shinjukuUnlimitedUsed: false,
    shinjukuMeleeAkaT: tuneOf(def, "akaMeleeFirst", 1.5), shinjukuMeleeAkaCount: 0,
    handAkaUntil: 0, handAkaReverse: false, handAkaCopied: false, handAkaDmg: 0, handAkaBonus: null, /* 新宿五条：强化普攻已用次数（每第 2 次附带黑闪）、苍/赫每释放一次茈伤害 +3 无上限（shinjukuMuraBonus 累计加成，普通/强化/领域/无限制茈都吃）；苍已释放 aoCount 次（每第 2 次最大苍，shinjukuMaxAoUntil 前苍 CD 不计时）、赫已释放 akaCount 次（奇数次发射赫、偶数次手赫且为咒术逆转赫，两种形态轮换）；近战赫 shinjukuMeleeAkaT 每 3 秒判定一次（开局 1.5 秒首次判定），只被普通苍吸附触发、最大苍不触发，shinjukuMeleeAkaCount 每第 2 发咒术逆转；手赫红圈包裹自身、handAkaUntil 到点扩大爆炸（被最大苍吸住必定炸到，乙骨复制手赫同样走 handAka* 字段）；苍+赫共命中 shinjukuAoAkaHits 次，满 15 后 shinjukuUnlimitedReady 待命，只在血量低于 30% 时触发且 shinjukuUnlimitedUsed 整场一次 */
    /* 宿 / 原身宿 */
    kaiT: tuneOf(def, "kaiFirst", 1.6), kaiHits: 0, arrowT: tuneOf(def, "arrowCd", 4),
    domainWindup: 0, domainT: 0, domainTick: 0, domainHits: 0, domainKind: "",
    kaiCdCur: tuneOf(def, "kaiCdStart", 1), kaiDmg: tuneOf(def, "kaiDmgStart", 3), kaiProg: 0, kaiCharge: 0,
    trueHitProg: 0, trueHachiCount: 0, trueHachiPending: false, trueHachiUntil: 0, /* 捌：每命中 2 次触发，每 3 次释放第 3 次最后一击黑闪 */
    zeroKaiT: tuneOf(def, "zeroCd", 3), zeroDashUntil: 0, zeroKaiUntil: 0, zeroBoundUntil: 0, zeroGuardUntil: 0, zeroGuardTaken: 0, zeroGuardCap: 0, trueGridProg: 0, /* 零解：每 3 秒瞬移禁锢连斩，期间承伤总和不超过自身最大生命 1/5+回血翻倍（zeroGuardUntil 为窗口、zeroGuardCap 为本次零解承伤上限、zeroGuardTaken 记本次零解已受伤害，每次零解重置，整段被挡下不生效）；zeroBoundUntil 记在被禁锢的敌方身上；trueGridProg 远程解命中计数，满 3 发射网格斩 */
    sukunaKaiCd: tuneOf(def, "kaiCd", 2), domainKaiCdHits: 0, domainArrowCdCutUsed: 0, kaiMissStreak: 0, kaiGuaranteed: false, /* 解连续两次未命中：下一发无前摇必中 */ /* 普通宿球解 CD：原始 2 秒，命中递减至 0.7 秒；每场领域最多触发 4 次减解 CD，领域斩击减火焰箭 CD 每场总共最多 0.2 秒 */
    /* 十影宿球：开局召唤鄂吐+魔虚罗（tenAgito/tenMaho，召唤物 tenKind 区分、不走伏黑魔虚罗的续战/适应减伤）；
       受伤 70% 转移给鄂吐→魔虚罗；解每秒必中、命中回 1 血，魔虚罗每 3 秒适应一次、适应满 4 次后 0.3 秒一斩并叠空间层；
       每三次解命中捌三连斩回血，捌释放两次开领域（内置 CD 3 秒，领域 15 斩仅原身形态开启后每次计入空间层）；
       空间层每 25 层网格斩 50（每 25 层各一次、不消耗层数）；空间斩基础伤害 0、每层 +0.5%敌方最大生命值（最高 100 层、叠满 50%敌方最大生命值），叠满 100 层释放，血量掉到 5% 或以下不管层数自动释放并抵挡所有技能伤害 1 秒（致命一击留 1 血释放），空间斩必中敌方本体、不被屏障/格挡/闪避挡掉，整场一次、触发后清零、特效两倍突破墙壁；零解 10 斩每次也计入空间层；
       鄂吐与魔虚罗都阵亡后解锁原身零解（每 3 秒瞬移禁锢连斩、每斩回 1 血、承伤上限为最大生命 1/5） */
    tenAgito: null, tenMaho: null, tenKind: null, tenOwner: null, tenTransferFxT: -9,
    tenKaiT: tuneOf(def, "kaiCd", 1), tenKaiHits: 0, tenHachiPending: false, tenHachiCount: 0,
    tenDomainPending: false, tenDomainCdUntil: 0,
    tenAdapt: 0, tenAdapted: false, tenSpaceLayers: 0, tenGridCount: 0, tenSpaceUsed: false,
    tenSpaceGuardUntil: 0, tenSpaceGuardFxT: -9, /* 低血释放空间斩时抵挡所有技能伤害 1 秒的窗口（见 09c releaseTenSpace / 06-combat） */
    tenZeroUnlocked: false, tenZeroDomainCharge: 0, /* 双召唤阵亡解锁零解；零解领域层数攒满 8 层展开领域 */
    agitoZoneT: tuneOf(def, "agitoZoneFirst", 2), agitoHealT: tuneOf(def, "agitoHealFirst", 3),
    agitoSlashT: tuneOf(def, "agitoSlashFirst", 1.5),
    mahoAdaptT: tuneOf(def, "mahoAdaptEvery", 3), mahoCycleT: tuneOf(def, "mahoCycleCd", 2),
    tenDashUntil: 0, tenDashHit: false, tenSlashAt: 0, tenWheelUntil: 0,
    /* 直哉 */
    stacks: 0, freezeCount: 0, stackCd: 0, trail: [],
    /* 真人 */
    spawnT: tuneOf(def, "spawnCd", 4), absorbCd: 0, absorbing: false, absorbTarget: null, /* 真人本体每 4 秒生一个分身 */
    dashT: 0,
    /* 夏油 */
    growth: 0, getoOrbCount: 0, getoVortexCount: 0, summonIdx: 0, orbT: tuneOf(def, "orbFirst", 0.8), dragonSummoned: false, slitSummoned: false,
    dragonHitCount: 0, dragonDashUntil: 0, dragonDashPhase: "", dragonDashDmg: 0, dragonDashKind: "", dragonDashTarget: null, dragonDashChargeAt: 0,
    /* 秤 */
    slotT: tuneOf(def, "slotCd", 3), rollT: 0, /* 秤：每 3 秒摇一次奖 */ rollTickT: 0, lastRoll: 0, jackpotLow: 86, hakariRollDmgStacks: 0, /* 死灭回游：秤每次摇奖永久 +2%自身伤害 */
    feverUntil: 0, jackpotUntil: 0, jackpotHealAcc: 0,
    /* 甚尔灵活化：天逆鉾撞击三次或每 3.5 秒触发、内置 1.5 秒 CD、伤害减半封技 0.5 秒；游云撞击两次或每 3 秒触发、伤害减半 */
    yunCount: 0, yunUntil: 0, yunT: tuneOf(def, "yunEvery", 3),
    stabCd: tuneOf(def, "stabEvery", 3.5), stabT: 0, tojiStabInnerCd: 0, tojiStabPending: false, tojiStabFromColl: false,
    tojiCollCount: 0, tojiCollCd: 0,
    blockCharges: 0, blockEarned: 0,
    /* 鹿紫云：撞墙叠移速/伤害（每层 +20%、最高 12 层），命中敌方清零重新叠；
       撞击命中时等连击多段打完再清零（kashimoChargePendingClear），整段撞击都吃加成 */
    comboLayers: 0, comboProg: 0, dischargeCount: 0, beastCount: 0, beastBonus: 1,
    kashimoStacks: 0, kashimoChargePendingClear: false, kashimoStackAt: -9, /* 被动电击内置 CD：每 0.2 秒最多叠一层带电（所有地图；连击/放电/幻兽进度不受此限） */
    zeroStackWindowUntil: 0, zeroStackCredited: false, /* 被原身宿球零解禁锢期间：鹿紫云被动叠层整段零解只算 1 次（zeroStackWindowUntil 为本次零解窗口、zeroStackCredited 记本次是否已算过那 1 次，每次零解重置，见 claimKashimoZeroStack） */
    beastUntil: 0, beastTickT: 0, beastDashT: 0,
    /* 胀相：穿血每 1.9 秒触发一次 */
    chosoPierceT: tuneOf(def, "pierceFirst", 2), chosoHits: 0, bloodArmorUntil: 0, bloodArmorUsed: false,
    /* 伏黑：开局黑白双犬在场；轮换召唤开局 4 秒后每 4 秒一只（大蛇→满象→脱兔→贯牛）；
       鵺常驻跟随、受击逃生 CD 8 秒（CD 期间消失）、蟾蜍每 10 秒挡一次技能、圆鹿每损失 20% 生命召唤、
       影子潜行每 5 秒触发一次、魔虚罗最大生命 15% 时召唤（致命一击打穿也出场） */
    megumiSummonT: tuneOf(def, "summonFirst", 4), shadowT: tuneOf(def, "shadowCd", 5), shadowBoost: false, shadowBoostDmg: 0,
    megumiNueCdT: 0, megumiToadT: tuneOf(def, "toadCd", 10), megumiDeerIdx: 0,
    nueCarryUntil: 0, nueCarryDx: 0, nueCarryDy: 0, nueEntity: null,
    mahoragaSummoned: false, pendingMahoraga: false,
    adaptStacks: 0, adaptProgress: 0, adaptPending: 0,
    /* 乌鹭 */
    netCharges: 0, netT: tuneOf(def, "netFirst", 5), uroNetCutCd: 0, thinIceT: tuneOf(def, "thinIceFirst", 3), thinIceCount: 0, uroFoldHits: 0, /* 天空之网每 5 秒存 1 层（撞墙/撞人减 1 秒 CD）；薄冰碎每 3 秒一次，第 3 次全图碎裂 */ foldBoost: false, foldBoostDmg: 0, spaceSlow: 0, reflectCd: 0,
    uroReflectCount: 0, uroDashPending: 0, uroDashCd: 0, /* 每反弹两次技能朝敌方方向位移到地图边缘，路径碎裂 15 血 */
    /* 乙骨 */
    rikaT: tuneOf(def, "rikaFirst", 2), rikaClawFxT: 0, rikaHitCount: 0, rikaShieldUntil: 0, rikaCannonCount: 0, rikaLaserT: 10, /* 爪击命中 5 次放粉色能量炮；rikaLaserT 死灭回游专属：每过 10 秒里香额外放一次激光能量炮（与爪击计数独立，见 10-time-skills timeSkill_yuta） */
    copyQueue: [], copyT: tuneOf(def, "copyCd", 3), swordHits: 0, reverseT: tuneOf(def, "reverseCd", 6), /* 反转术式每 6 秒触发一次 */
    /* 虎杖 */
    yujiHits: 0, yujiSoulHits: 0, yujiDashT: tuneOf(def, "dashFirst", 7), dashHitReady: false, yujiCollCount: 0, yujiCollCd: 0, yujiDashInnerCd: 0, yujiDashPending: false, /* 体术每 7 秒或每撞击三次触发，内置 1.5 秒 CD */
    blackFlashReady: false, blackFlashMul: 2,
    /* 石流 */
    hairT: tuneOf(def, "hairFirst", 2.2), hairDmgAcc: 0, hairMissileCount: 0, hairMissileHitCount: 0, graniteT: tuneOf(def, "graniteFirst", 5), /* 花岗岩爆每 5 秒在敌方脚下引爆 */ overloadUntil: 0, overloadUsed: false,
    overloadAcc: 0, cannonUpgraded: false, overloadCdPending: false, overloadCdCut: false, skillCdCut: 0,
    /* 漏壶 */
    jogoHits: 0, jogoMeteorHits: 0, jogoDomainUntil: 0, jogoDomainUsed: false,
    lastLavaX: -999, lastLavaY: -999, lavaAcc: 0, lavaStacks: 0, lavaSlowUntil: 0,
    lavaBurnUntil: 0, lavaBurnNextTick: 0, lavaBurnOwner: -1, lavaBurnSource: null, /* 岩浆灼烧：接触刷新 5 秒、每秒结算 2 点（吃一半叠层收益） */
    /* 钉崎 */
    nailT: tuneOf(def, "nailFirst", 0.7), nobaraWall: 0, nobaraHits: 0, nobaraLayout: 0, nobaraCollCount: 0, nobaraCollCd: 0, nobaraAutoT: 3, dollCharges: 0, /* 连线引爆：碰撞三次或每 3 秒自动触发 */
    hairpinUsed: false, nailBuffUntil: 0,
    /* 七海：加班每 7.5 秒 +10%，瓦落瓦落每 6 秒触发一次，冲刺每 3 秒触发一次（撞墙减 0.5 秒 CD） */
    critChance: 0.5, nanamiHits: 0, nanamiSlashT: tuneOf(def, "slashFirst", 6), overtimeLv: 0, nanamiDashT: tuneOf(def, "dashFirst", 3), nanamiCollCd: 0,
    /* 真希&真依：真希为主体、真依为第二球（isTwin），各 150 血；
       游云横扫每 3 秒备好一次，天与咒缚重击每 2.5 秒冲刺一次，
       每撞击两次（撞墙和撞人都算）再额外触发一次 */
    isTwin: false, twinRole: typeId === "makimai" ? "maki" : null, twinPartner: null,
    twinAwakened: false, twinSweepT: tuneOf(def, "sweepFirst", 3), twinDashT: tuneOf(def, "dashFirst", 2.5), twinSweepReady: false, makiCollCount: 0, makiCollCd: 0,
    twinDashReady: false, twinDashUntil: 0, twinDashCopied: false, twinDashBonus: null,
    twinResonanceReady: false, twinLastHitMaki: -9, twinLastHitMai: -9,
    maiShotT: tuneOf(def, "maiShotFirst", 1.6), maiHitCount: 0, maiShotgunReady: false,
    /* 羂索：小咒灵命中叠发射数量，15 命中极之番漩涡，两次漩涡开常驻领域 */
    kenjakuT: 1.2, kenjakuHits: 0, kenjakuCurseCount: 1, kenjakuHitProg: 0, kenjakuVortexCount: 0, kenjakuDomain: false, kenjakuVortexReady: false, /* 死灭回游攻击范围 750：15 命中攒满后 750 内无敌人先就绪等待，敌人进入 750 再释放、不消耗次数 */
    kenjakuPermCurses: 0, kenjakuPermVortexDmg: 0, /* 领域内每发一次漩涡：咒灵永久 +1、漩涡伤害永久 +5 */
    /* 由基球：撞墙叠移速/伤害、命中敌方清零；重击与凰轮/黑洞 */
    yukiStacks: 0, yukiHeavyT: 2.2, yukiHeavyHits: 0, yukiHeavyReady: false, yukiHeavyUntil: 0,
    garudaState: "hand", yukiHealAcc: 0, yukiHoleDashUntil: 0, yukiHoleDashHit: false, yukiHoleDashBonus: null, /* 黑洞吸中后冲刺重击 */
    /* 花御：种子/树种子计时，花田无敌回复，强化后种花照常发芽并附加激光 */
    hanamiSeedT: 1.4, hanamiTreeT: 2.4, hanamiFieldUsed: false, hanamiFieldUntil: 0,
    hanamiAwakened: false, hanamiLaserT: 0, hanamiHealOverUntil: 0, /* 强化激光独立 CD 3 秒（不吃 -0.8 秒） */ hanamiHealOverRate: 0, hanamiHealAcc: 0,
    hanamiComboBindUntil: 0,
    /* 陀艮：未觉醒吸骷髅头，觉醒常驻领域射鱼召鲨鱼 */
    dagonAwakened: false, dagonSkulls: 0, dagonSkullT: 0.5, dagonFishT: 0.5, dagonFishHits: 0,
    dagonDashUntil: 0, dagonDashHit: false, dagonBiteLog: [], dagonWaveCdUntil: 0, /* 5 秒内三只鲨鱼咬中掀海浪，CD 8 秒 */
    /* 日车球：木槌/处刑者之剑，每损失 20% 血量审判一次 */
    higurumaHammerT: 0.8, higurumaHammerLv: 0, higurumaSword: false,
    higurumaGuiltyChance: 0.5, higurumaThresholdIdx: 0, higurumaPendingJudge: false,
    hammerSwingUntil: 0,
    /* 里梅：冰锥环绕队列（攒满 10 枚融合成巨大冰锥）、回血累积；冰瀑印记记在敌方身上的 iceMarkStacks；
       引爆/霜凪所需层数记在里梅身上，巨锥命中永久各 -1（最低 1） */
    uraumeConeT: tuneOf(def, "coneCd", 0.3), uraumeCones: [], uraumeHealAcc: 0, uraumeOrbitA: 0, uraumeLaunchT: 0,
    uraumeDetonateNeed: tuneOf(def, "detonateNeed", 15), uraumeStormNeed: tuneOf(def, "stormNeed", 30),
    /* 万：6 颗液态金属小球（各自 CD）、格挡刷新计数、连线计数、虫甲（白纹）/真球 */
    yorozuOrbs: null, yorozuNextOrb: 0, yorozuOrbitA: 0, yorozuLineT: 0, yorozuPierceCount: 0,
    yorozuBlockReady: true, yorozuBlockWait: 0, yorozuArmor: false, yorozuTrueSphereSpawned: false, yorozuBoundUntil: 0, /* yorozuBoundUntil 记在被万禁锢的敌方身上（黑色禁锢环） */
    isTrueSphere: false, trueSphereOwner: null, trueSphereTouchCd: 0, trueSphereTouching: false,
    trueSphereShiftX: 0, trueSphereShiftY: 0, trueSphereShiftT: 0, /* 禁锢成功后真球向敌方滑移一小段的剩余位移 */
    /* 通用：击退撞墙追加、禁锢标记、鲨鱼 */
    knockWallUntil: 0, knockWallSource: null, knockWallDmg: 0, knockWallKind: "",
    hanamiBoundUntil: 0, isShark: false, sharkDashT: 1.2, sharkBiteCd: 0, sharkDashUntil: 0,
    /* 通用新状态 */
    doorUntil: 0, isCurse: false, curseKind: null, curseLife: 0, spitT: 0, orbitA: 0,
    supplyDmgUntil: 0, buildingHitCd: 0, /* 死灭回游：加伤补给截止时间 / 撞楼扣楼血的间隔 */
    isShikigami: false, shikiKind: null, shikiLife: 0, shikiTickT: 0,
    ownerRef: null, shikiPctDmg: 0, bullHits: 0, elephantT: 0, deerHealT: 0, toadGuard: false, /* 伏黑式神：主人引用 / 撞击百分比伤害 / 贯牛命中数 / 满象喷水计时 / 圆鹿回血计时 / 蟾蜍挡伤标记 */
    diveT: 0, diveHit: false, swordT: 0, isMahoraga: false,
    mahoDashT: tuneOf(def, "mahoDashCd", 3), mahoDashUntil: 0, mahoDashHit: false, mahoDashBonus: null
  };
  /* 死灭回游：开局首次释放的等待也按本图 CD 倍率（里梅 ×1、陀艮 ×1.1、
     花御/由基 ×1.2、普通宿球/羂索/石流 ×1.3、伏黑/真人与其余 ×1.5，见 01-triggers cdMulOf；
     七海/虎杖首次等待在倍率后再减 0.5 秒，后续重置走 skillCdOf；
     虎杖/甚尔/七海/真希技能加 1 秒 CD 已回调，首次等待也不再加；
     普通五条悟苍/赫首次等待同样减 0.2 秒） */
  if (MAP_CD_MUL !== 1){
    ["aoT","akaT","shinjukuMeleeAkaT","kaiT","arrowT","zeroKaiT","tenKaiT",
     "agitoZoneT","agitoHealT","agitoSlashT","mahoAdaptT","mahoCycleT","spawnT",
     "orbT","slotT","yunT","stabCd","chosoPierceT","megumiSummonT","shadowT","megumiToadT",
     "thinIceT","netT","rikaT","copyT","reverseT","yujiDashT","hairT","graniteT","nailT",
     "nobaraAutoT","nanamiSlashT","nanamiDashT","twinSweepT","twinDashT","maiShotT","kenjakuT",
     "yukiHeavyT","hanamiSeedT","hanamiTreeT","dagonSkullT","dagonFishT",
     "higurumaHammerT","uraumeConeT","mahoDashT","sharkDashT"].forEach(function(k){
      if (e[k] > 0) e[k] *= cdMulOf(e);
    });
    if (e.type === "hakari") e.slotT = 3.5; /* 死灭回游：老虎机固定 3.5 秒，开局首次摇奖同样 3.5 秒 */
    if (e.type === "nanami"){ e.nanamiSlashT = Math.max(0.2, e.nanamiSlashT - 0.5); e.nanamiDashT = Math.max(0.2, e.nanamiDashT - 0.5); } /* 七海死灭回游技能 CD 再减 0.5 秒：首次瓦落瓦落 8.5 秒、首次冲刺 4 秒 */
    if (e.type === "yuji") e.yujiDashT = Math.max(0.2, e.yujiDashT - 0.5); /* 虎杖死灭回游技能 CD 再减 0.5 秒：首次体术 10 秒 */
    /* 花御种花/种树/激光再减 0.5 秒已回退：首次等待只按 ×1.2 */
    if (e.type === "gojo"){ /* 普通五条悟全技能减 0.2 秒 CD：开局苍/赫首次等待同样减 */
      e.aoT = Math.max(0.2, e.aoT - 0.2);
      e.akaT = Math.max(0.2, e.akaT - 0.2);
    }
  }
  return e;
}
function makeBall(typeId, side){
  var b = baseEntity(typeId, side);
  var ang = side === 0 ? rand(-0.9, 0.9) : Math.PI + rand(-0.9, 0.9);
  b.x = side === 0 ? ARENA*0.25 : ARENA*0.75;
  b.y = ARENA/2 + rand(-ARENA*0.1, ARENA*0.1);
  b.vx = Math.cos(ang) * b.speedBase * MAP_SPEED_MUL;
  b.vy = Math.sin(ang) * b.speedBase * MAP_SPEED_MUL;
  b.stuckX = b.x; b.stuckY = b.y;
  return b;
}
/* bossOpts（仅新宿 Boss 模式）：{ team:[id,...], boss:id }，队伍 2 或 3 人（side 0）
   打 1 个 Boss（side 1）。Boss 在地图通用效果（血量×4 等）基础上血量额外×3、
   体型变为原来的两倍（baseR 与 r 一起翻倍，碰撞体跟着变大）；
   伤害 2v1 时×1（不加成）、3v1 时血量再多 50%（×4×3×1.5）、伤害再高 30%（×1.3）。
   Boss 生成在地图最中间，队伍在地图最下面并排生成。不传 bossOpts 时与原来
   1v1 完全一致（排行/无头模拟口径不变）。 */
function setupMatch(typeA, typeB, seed, mapId, bossOpts){
  var map = MAPS[mapId] || MAPS.classic; /* 无头模拟默认原地图，排行口径不变 */
  ARENA = map.arena; MAP_HP_MUL = map.hpMul;
  MAP_CD_MUL = map.cdMul || 1; MAP_SPEED_MUL = map.speedMul || 1;
  if (seed != null) seedRng(seed); else seedRng((Date.now() ^ (Math.random()*1e9)) % 2147483647);
  var bossMode = !!(bossOpts && bossOpts.team && bossOpts.boss);
  var teamSize = bossMode ? bossOpts.team.length : 1;
  var balls = bossMode
    ? bossOpts.team.map(function(id){ return makeBall(id, 0); }).concat([makeBall(bossOpts.boss, 1)])
    : [makeBall(typeA,0), makeBall(typeB,1)];
  if (bossMode){
    var boss = balls[balls.length - 1];
    boss.isBoss = true;
    boss.bossHpMul = teamSize >= 3 ? 4.5 : 3;      /* 地图×4 之外再乘：2v1 ×3 / 3v1 ×3×1.5 */
    boss.bossDmgMul = teamSize >= 3 ? 1.3 : 1;     /* 2v1 伤害×1 / 3v1 ×1.3 */
    boss.hp = Math.round(boss.hp * boss.bossHpMul);
    boss.maxHp = boss.hp;
    /* Boss 体型变为原来的两倍：baseR 与 r 一起翻倍，外观与碰撞体同步变大
       （真人无为转变改 scale 时按 baseR×scale 算，翻倍的底子保留） */
    boss.baseR *= 2;
    boss.r = clamp(boss.baseR * (boss.scale || 1), 5, 150);
    /* 羂索 Boss：小咒灵全程每 1.5 秒一次，开局首次等待也按 1.5 秒 */
    if (boss.type === "kenjaku") boss.kenjakuT = 1.5;
    /* Boss 生成在地图最中间 */
    boss.x = ARENA/2; boss.y = ARENA/2;
    var bang = rand(0, Math.PI*2);
    boss.vx = Math.cos(bang) * boss.speedBase * MAP_SPEED_MUL;
    boss.vy = Math.sin(bang) * boss.speedBase * MAP_SPEED_MUL;
    boss.stuckX = boss.x; boss.stuckY = boss.y;
    /* 队伍生成在地图最下面并排：2v1 两人、3v1 三人 */
    for (var ti=0; ti<teamSize; ti++){
      var tb = balls[ti];
      tb.x = ARENA/2 + (ti - (teamSize - 1)/2) * 300;
      tb.y = ARENA - 110;
      var tang = -Math.PI/2 + rand(-0.55, 0.55); /* 朝场内（上方）出发 */
      tb.vx = Math.cos(tang) * tb.speedBase * MAP_SPEED_MUL;
      tb.vy = Math.sin(tang) * tb.speedBase * MAP_SPEED_MUL;
      tb.stuckX = tb.x; tb.stuckY = tb.y;
    }
  }
  S = {
    phase: "countdown", countT: 3.6, time: 0,
    mapId: map.id, mapName: map.name, hpMul: map.hpMul, arena: map.arena,
    bossMode: bossMode, teamSize: teamSize, /* 新宿 Boss 模式标记（1v1 为 false/1） */
    buildings: map.id === "culling" ? makeCullingBuildings()
             : map.id === "bossShinjuku" ? makeBossShinjukuBuildings() : [], /* 可破坏的楼（死灭回游四周 / 新宿上部四栋） */
    supplies: [], /* 打碎楼掉落的补给（回血 / 加伤） */
    balls: balls,
    clones: [], projectiles: [], vortexes: [], slashWarns: [], slashFx: [],
    events: [], particles: [], texts: [], waves: [], unlimitedMuras: [], /* 新宿五条无限制茈：苍/赫飞向地图中心旋转融合后扩散爆炸的序列状态 */
    curseOrbs: [], bloodOrbs: [], trains: [], bolts: [], chains: [], gojoDomain: null,
    lavaTrails: [], lavaPools: [], nails: [], meteors: [], nailLines: [], lasers: [], slitWomen: [], crackFx: [], /* 全图碎裂裂纹 */
    plants: [], skulls: [], garudas: [], judge: null, judgeFx: null, iceStorms: [], iceBursts: [], giantIceCones: [], yorozuFx: [], tenZones: [], /* 十影鄂吐电击圆圈 */ /* 里梅霜凪/引爆/巨锥坠落；万黑白金属线与禁锢飞球特效 */ /* 花御植物 / 陀艮骷髅头 / 凰轮 / 日车审判 */
    winner: -1, endShown: false, pierceLatch: false, escalated: false, headless: false, lastHitT: 0,
    dmgBySide: [0, 0], /* DPS 统计：按攻击方累计有效伤害（口径见 dealDamage） */
    mirror: !bossMode && typeA === typeB, shake: 0, pairCd: 0, pairCds: {}, /* pairCds：多人主球两两碰撞冷却（按 uid 对） */
    stats: { ao:0, aka:0, murasaki:0, kai:0, hachi:0, arrow:0, domain:0, freeze:0,
             clonesSpawned:0, clonePeak:0, absorb:0, transform:0, maxVuln:0, maxStacks:0,
             orbsEaten:0, cursesSummoned:0, vortex:0,
             rolls:0, jackpot:0, train:0, doors:0, fever:0, healRoll:0,
             gojoDomain:0, barrierBlock:0, barrierRefresh:0, enhanced:0, soul:0, yun:0, stab:0, stabHit:0, blockGain:0, blockUsed:0, discharge:0, beast:0,
             thunder:0, maxCombo:0, maxCharged:0, pierce:0, pierceHit:0, bloodBounces:0, maxBleed:0, supernova:0, bloodArmor:0, shikigami:0, shadowStep:0, mahoraga:0, adapt:0, nue:0, snake:0,
             megumiDogMerge:0, megumiElephant:0, megumiBullHit:0, megumiToad:0, megumiToadBlock:0, megumiDeer:0, skillPctDmg:0,
             aoHit:0, aoEnd:0, mahoragaContinue:0, mahoragaLifesteal:0, uroNetGain:0, uroReflect:0, uroPassiveReflect:0, uroDeflect:0, thinIce:0, spaceFold:0, copyStored:0, copyReleased:0, rikaClaw:0, rikaShield:0, sword:0, reverseHeal:0, sukunaHeal:0, curseExpired:0, sukunaBurnTriple:0, sukunaBurnTripleHit:0, sukunaBurnTicks:0, naoyaSuction:0, naoyaImmune:0, domainSlash:0, domainHachi:0, cloneEvolve:0, cloneEvolveBig:0, beastZap:0, naoyaTrack:0, uroMeleeReflect:0,
             divergent:0, blackFlash:0, dashPunch:0, soulSlash:0, hairCannon:0, hairHit:0,
             granite:0, overload:0, erupt:0, meteor:0, jogoDomain:0, lavaDmg:0,
             nailShot:0, nailStick:0, resonance:0, hairpin:0, dollBlock:0, dollGain:0,
             ratioCrit:0, wallSlash:0, maxOvertime:0, laserTicks:0, laserDmg:0, maxLavaStacks:0, nanamiSuction:0, mahitoContinue:0,
             hairMissile:0, hairMissileHit:0, hairMissileChain:0, maxHairMissileDmg:0, overloadCdCut:0, dragonSummoned:0, dragonHits:0, slitSummoned:0, slitBinds:0,
             dragonDash:0, dragonDashHit:0, dragonBindDash:0, dragonBindDashHit:0, getoVortexOrb:0,
             makiSweepReady:0, makiSweep:0, makiDash:0, makiDashHit:0, makiWallSlam:0, makiChaseSlash:0, makiAwaken:0, maiBlockDeath:0, maiShot:0, maiShotHit:0, maiShotgun:0, twinResonance:0,
             sukunaKaiCdReduce:0, nanamiBlackCrit:0, copyFastRelease:0, cloneExplode:0, cloneExplodeHit:0, cloneExplodeSelf:0, hyakki:0, hyakkiHit:0, hyakkiDmg:0, tojiCollStab:0, makiCollTrigger:0, nanamiWallDash:0,
             gojoCdRefresh:0, mahoragaDash:0, mahoragaDashHit:0, thinIceFold:0, thinIceBig:0, rikaCannon:0,
             trueKai:0, trueKaiHit:0, trueGrid:0, trueGridHit:0, trueHachi:0, zeroKai:0, zeroKaiHit:0, zeroKaiHeal:0, zeroDomainGain:0, zeroHachiGain:0, trueArrow:0, trueDomain:0, trueHeal:0,
             shinjukuAo:0, shinjukuAoHit:0, shinjukuAka:0, shinjukuAkaBlast:0, shinjukuMura:0, shinjukuMuraDomain:0, shinjukuMuraHuge:0, shinjukuMuraHugeHit:0, shinjukuDomain:0, shinjukuDomainDmg:0, shinjukuDomainHeal:0, shinjukuHeal:0, shinjukuEnhancedBlackFlash:0, shinjukuOrbitAo:0, shinjukuMaxAoCapture:0, shinjukuCloseAka:0, shinjukuHandAka:0, shinjukuHandAkaHit:0, shinjukuMeleeAka:0, shinjukuMeleeAkaHit:0, shinjukuAoAkaHitCount:0, shinjukuUnlimited:0, shinjukuUnlimitedHit:0, shinjukuReverseAka:0, shinjukuMuraBonusMax:0, nobaraCollDetonate:0, nobaraAutoDetonate:0, tojiBlockTeleport:0, cloneFuse:0, cloneTierExplodeMul:0, hyakkiAoe:0, yujiCollDash:0, shinjukuDomainCdSkip:0,
             tojiTimeStab:0, tojiYunTime:0, uroSkyDash:0, uroSkyDashHit:0, hairLaserExtend:0,
             akaReverse:0, akaReverseHeal:0, hairMissileHitCount:0, miniMura:0, hanamiControlImmune:0, maxHairMissileCount:0, rikaPctDmg:0, akaBounces:0, gojoMuraPctStacksMax:0, gojoMuraPctDmg:0, yukiPctDmg:0,
             kenjakuCurse:0, kenjakuCurseHit:0, kenjakuVortex:0, kenjakuDomain:0, kenjakuDomainVortex:0,
             yukiStackMax:0, yukiHeavy:0, yukiHeavyHit:0, yukiWallSlam:0, garudaLaunch:0, garudaHit:0, garudaReturn:0, blackHole:0, blackHoleBoom:0, yukiHoleDash:0, yukiHoleDashHit:0,
             hanamiSeed:0, hanamiFlower:0, hanamiThorn:0, hanamiThornHit:0, hanamiPatchDone:0, hanamiTree:0, hanamiBind:0, hanamiComboHeal:0, hanamiField:0, hanamiLaser:0, hanamiLaserHit:0, hanamiLaserHeal:0, hanamiLaserFlowerMax:0, shinjukuPctDmg:0,
             dagonSkull:0, dagonAwaken:0, dagonFish:0, dagonFishHit:0, dagonShark:0, dagonSharkBite:0, dagonHeavy:0, dagonHeavyHit:0, dagonWave:0,
             higurumaHammer:0, higurumaHammerHit:0, higurumaJudge:0, higurumaGuilty:0, higurumaInnocent:0, higurumaSwordHit:0,
             kaiMiss:0, kaiGuaranteed:0, kaiGuaranteedHit:0, hanamiFieldSeeds:0,
             uraumeCone:0, uraumeConeHit:0, uraumeDetonate:0, uraumeStorm:0, uraumeStormHit:0, uraumeFreeze:0,
             uraumeGiant:0, uraumeGiantHit:0, uraumeNeedCut:0, uraumeDetonateCones:0, lavaBurnTicks:0,
             trueHachiHit:0, trueHachiBlackFlash:0, trueHachiWall:0,
             yorozuLine:0, yorozuLineHit:0, yorozuBind:0, yorozuBlock:0, yorozuArmor:0, yorozuTrueSphere:0, yorozuTrueSphereHit:0, yorozuTrueSphereShift:0,
             kashimoStackMax:0, kashimoSuction:0, kashimoMahitoCloneHits:0, kashimoStackEvents:0, kashimoStackCdBlocked:0,
             tenKai:0, tenKaiHit:0, tenKaiHeal:0, tenHachi:0, tenHachiHit:0, tenHachiHeal:0, tenDomain:0, tenAdapt:0, tenTransfer:0, tenGrid:0, tenSpaceUlt:0, tenSpaceLowHp:0, tenSpaceHit:0, tenSpaceGuard:0, tenSpaceGuardBlock:0, tenSpaceGuardSave:0, tenSpaceSureHit:0, tenZeroUnlock:0, tenZero:0, tenZeroHit:0, tenZeroHeal:0, tenDomainSpaceLayer:0, tenZeroSpaceLayer:0, agitoZone:0, agitoZoneHit:0, agitoHeal:0, agitoSlash:0, agitoSlashHit:0, tenMahoDash:0, tenMahoDashHit:0, tenMahoSlash:0, tenMahoSlashHit:0,
             ctrlRoot:0, ctrlKnock:0, ctrlStun:0, ctrlSilence:0,
             buildingBroken:0, supplyHeal:0, supplyDmg:0,
             rikaLaserPeriodic:0, rikaLaserPeriodicDmg:0, hanamiLaserDmg:0, naoyaControlled:0,
             dagonSkullsCleared:0, dagonAwakenTime:0, cullingCollCdCuts:0, cullingCollCdCutSec:0, hakariRollDmgStacksMax:0 }
  };
  /* 真希&真依：选一个出战位出两个球，真依作为第二球入场（各 150 血） */
  S.balls.forEach(function(main){
    if (main.type !== "makimai") return;
    var mai = baseEntity("makimai", main.side);
    mai.isClone = true; mai.isTwin = true; mai.twinRole = "mai";
    var twinCfg = main.def.twin; mai.hp = twinCfg.hp * MAP_HP_MUL; mai.maxHp = twinCfg.hp * MAP_HP_MUL; mai.hitDmg = twinCfg.hit; mai.speedBase = twinCfg.speed;
    mai.x = main.x; mai.y = clamp(main.y + 68, mai.r, ARENA - mai.r);
    main.y = clamp(main.y - 34, main.r, ARENA - main.r);
    var mang = main.side === 0 ? rand(-0.55, 0.55) : Math.PI + rand(-0.55, 0.55);
    mai.vx = Math.cos(mang) * mai.speedBase; mai.vy = Math.sin(mang) * mai.speedBase;
    mai.stuckX = mai.x; mai.stuckY = mai.y;
    main.twinPartner = mai; mai.twinPartner = main;
    S.clones.push(mai);
  });
  /* 十影宿球：开局召唤嵌合兽鄂吐与魔虚罗，各宿球三分之一血量 */
  S.balls.forEach(function(main){
    if (main.type === "sukunaTen") spawnTenSummons(main);
  });
  /* 伏黑惠：开局黑白双犬就在场（各 15% 最大生命，直到被打死、一只阵亡另一只变玉犬）；
     红色鵺常驻跟随（纯视觉，CD 就绪时在身边、CD 期间消失，见 07-skills-a） */
  S.balls.forEach(function(main){
    if (main.type === "megumi"){ spawnOpeningDogs(main); spawnPersistentNue(main); }
  });
  return S;
}
function dmgMul(){
  if (S.time <= 36) return 1;
  var m = Math.min(4, 1 + (S.time - 36) * 0.04);
  if (S.time > 150) m += (S.time - 150) * 0.08; /* 防僵局：150 秒后伤害继续爬升，真人镜像等长局也能打完 */
  return m;
}
/* 有效目标：本体活着打本体；本体倒下但魔虚罗还在场则打魔虚罗；
   真人本体倒下后，分身可作为主体继续战斗（优先血量最高的分身），
   本体与所有真人分身全部倒下才算输 */
/* 某一方全部主球（1v1 每边 1 个；新宿队伍边 2~3 个、Boss 边 1 个） */
function mainsOfSide(side){
  return S.balls.filter(function(b){ return b.side === side; });
}
function enemyMains(side){ return mainsOfSide(1 - side); }
/* 敌方主球里第一个满足条件的（领域减速/无下限减速圈等多人判定用；1v1 等价于看对方本体） */
function enemyMainWhere(side, fn){
  var ms = enemyMains(side);
  for (var i=0;i<ms.length;i++) if (ms[i].alive && fn(ms[i])) return ms[i];
  return null;
}
function firstMainOfSide(side){ return mainsOfSide(side)[0] || S.balls[side]; }
function mainOfSideType(side, type){
  var ms = mainsOfSide(side);
  for (var i=0;i<ms.length;i++) if (ms[i].type === type) return ms[i];
  return null;
}
/* 召唤物/分身的主人：优先 ownerRef / tenOwner，其次同边同类型主球，最后同边第一个主球 */
function ownerMainOf(e){
  if (!e) return null;
  if (e.ownerRef) return e.ownerRef;
  if (e.tenOwner) return e.tenOwner;
  return mainOfSideType(e.side, e.type) || firstMainOfSide(e.side);
}
/* 有效目标：该方还有活着的主球就打主球（给了坐标取最近的，没给取第一个活着的；
   1v1 每边只有一个主球，行为与原来一致）；主球全倒下但魔虚罗还在场则打魔虚罗；
   真人主球倒下后其分身可作为主体继续战斗（优先血量最高的分身），
   主球与续战主体全部倒下才算该方落败（新宿即队伍全灭 / Boss 死亡） */
function targetOfSide(side, fromX, fromY){
  var mains = mainsOfSide(side), bestMain = null, bestDist = Infinity;
  for (var mi=0; mi<mains.length; mi++){
    var m = mains[mi];
    if (!m.alive) continue;
    if (fromX == null) return m;
    var d = Math.hypot(m.x - fromX, m.y - fromY);
    if (d < bestDist){ bestDist = d; bestMain = m; }
  }
  if (bestMain) return bestMain;
  var hasMahito = mains.some(function(m){ return m.type === "mahito"; });
  var best = null;
  for (var i=0;i<S.clones.length;i++){
    var c = S.clones[i];
    if (!c.alive || c.side !== side) continue;
    if (c.isMahoraga) return c;
    if (hasMahito && c.type === "mahito" && !c.isCurse && !c.isShikigami){
      if (!best || c.hp > best.hp) best = c;
    }
  }
  return best;
}
function foeOf(b){
  return targetOfSide(1 - b.side, b.x, b.y) || firstMainOfSide(1 - b.side);
}
/* ===== 目标选择（所有地图通用）=====
   每次攻击按它自己的攻击范围选目标：敌方本体在范围内优先打本体；
   本体不在范围内、召唤物在范围内，打离攻击者最近的召唤物；
   本体和召唤物都不在范围内，返回本体（照常追击本体/照常释放，不改变原有行为）。
   range 为该次攻击的射程（中心距）：撞击追击用近身接战距离（见 11-update
   stepMainMovement），指向性技能用该技能自身的射程/范围判定。
   召唤物 = S.clones 里可被攻击的敌方实体（伏黑式神与魔虚罗、真人分身、
   夏油咒灵、十影鄂吐与魔虚罗、陀艮鲨鱼、万真球等）；真依是第二本体、
   不算召唤物，里香/丑宝/裂口女/植物/凰轮不是可打实体、也不算；
   正在被吸收的真人分身不算。本体倒下后魔虚罗/真人分身续战时，
   续战主体就是这里的「本体」，其余召唤物照常参与比较。
   必中本体类的终结技能（十影空间斩、零解、领域内斩击、必中解等）
   不走这里，保持打本体。 */
function isSummonTarget(e){
  return !!(e && e.alive && e.isClone && !e.isTwin && !e.absorbing);
}
function nearestSummonInRange(x, y, side, range, excludeUid){
  var best = null, bestDist = range;
  for (var i=0;i<S.clones.length;i++){
    var c = S.clones[i];
    if (!isSummonTarget(c) || c.side === side || c.uid === excludeUid) continue;
    var d = Math.hypot(c.x - x, c.y - y);
    if (d <= range && (!best || d < bestDist)){ best = c; bestDist = d; }
  }
  return best;
}
function attackTargetAt(x, y, side, range){
  var main = targetOfSide(1 - side, x, y) || firstMainOfSide(1 - side);
  if (!main || !main.alive || range == null || !isFinite(range)) return main;
  if (Math.hypot(main.x - x, main.y - y) <= range) return main;
  return nearestSummonInRange(x, y, side, range, main.uid) || main;
}
function attackTargetOf(b, range){ return attackTargetAt(b.x, b.y, b.side, range); }
/* 直哉 15 层以上免疫所有控制与减速；死灭回游专属：15 层免疫控制在本图不生效
   （穿透对方/叠层移速伤害保留，见 11-update 穿透判定不走这里） */
function naoyaImmune(b){
  if (isCullingMap()) return false; /* 死灭回游与新宿（照搬）15 层免疫控制不生效 */
  return !!b && !b.isClone && b.type === "naoya" && b.stacks >= tuneOf(b.def, "immuneStacks", 15);
}
/* 花御强化形态免疫控制：禁锢/眩晕冰冻/减速/吸附都不生效，击退位移照常但不被打断；最高级禁用技能挡不住 */
function hanamiControlImmune(b){ return !!b && !b.isClone && b.type === "hanami" && !!b.hanamiAwakened; }
function controlImmune(b){ return naoyaImmune(b) || hanamiControlImmune(b); }
function showImmune(b){
  if (S.time - (b.lastImmuneTextT || -9) < 0.8) return; /* 节流：苍吸附等持续判定不刷屏 */
  b.lastImmuneTextT = S.time;
  if (hanamiControlImmune(b)) S.stats.hanamiControlImmune++; else S.stats.naoyaImmune++;
  addParticles(b.x, b.y, 10, "#fde68a", 170, 0.4, 3.5);
  addText(b.x, b.y - b.r - 14, "免疫", "#fde68a", 16);
}
/* ===== 控制优先级（从低到高）=====
   1 禁锢 rootUntil：无法移动，可以正常释放技能。
   2 击飞/击退 knockUntil：技能使敌方位移，期间无法释放技能、无法主动移动
     （强击退/击飞才触发，轻微推挤只位移不打断；位移本身在 dealDamage 里结算，
      被禁锢时击退照样能把人打飞——高优先级覆盖低优先级的移动限制）。
   3 眩晕/冰冻 freezeUntil/paraUntil：无法移动，无法释放技能。
   4 禁用技能 silenceUntil（五条悟领域、甚尔天逆鉾）：最高级，可以移动但
     无法释放技能，且无法被免疫控制抵挡（直哉 15 层 / 强化花御也挡不住）。
   免疫控制（直哉 15 层（死灭回游不生效）、强化花御）只挡 1~3 级与减速/吸附，挡不住 4 级；
   强化花御的击退位移照常（既有设定），但不吃击退的打断。 */
function ctrlRooted(b){ return S.time < (b.rootUntil || 0); }
function ctrlKnocked(b){ return S.time < (b.knockUntil || 0); }
function ctrlStunned(b){ return S.time < b.freezeUntil || S.time < b.paraUntil || S.time < (b.iceFrozenUntil || 0); }
function ctrlIceFrozen(b){ return S.time < (b.iceFrozenUntil || 0); } /* 冰冻：与眩晕同级、单独特效 */
function ctrlSilenced(b){ return S.time < (b.silenceUntil || 0); }
/* 当前最高控制等级 0~4（渲染状态字与优先级判定用） */
function controlLevel(b){
  if (ctrlSilenced(b)) return 4;
  if (!controlImmune(b)){
    if (ctrlStunned(b)) return 3;
    if (ctrlKnocked(b)) return 2;
    if (ctrlRooted(b)) return 1;
  }
  return 0;
}
function canMove(b){
  if (S && S.time < (b.unlimitedRootUntil || 0)) return false; /* 无限制茈特殊领域：敌方无法移动，免疫控制也挡不住 */
  return controlImmune(b) || !(ctrlRooted(b) || ctrlKnocked(b) || ctrlStunned(b));
}
function canAct(b){ return canMove(b); } /* 旧名：移动/转向判定（禁锢也算不能动） */
function canUseSkills(b){
  if (ctrlSilenced(b)) return false; /* 4 级禁用技能：免疫控制也挡不住 */
  return controlImmune(b) || !(ctrlKnocked(b) || ctrlStunned(b)); /* 禁锢可以正常放技能 */
}
function ctrlTargetOk(target){ return target && target.alive && (!target.isClone || target.isMahoraga); }
/* 1 级禁锢 */
function applyRoot(target, dur){
  if (!ctrlTargetOk(target)) return false;
  if (controlImmune(target)){ showImmune(target); return false; }
  if (target.type === "hakari" && S.time < target.jackpotUntil) return false;
  target.rootUntil = Math.max(target.rootUntil || 0, S.time + dur);
  /* 禁锢立刻刹停：不被击退/眩晕覆盖时速度清零，禁锢期间确实无法移动 */
  if (!ctrlKnocked(target) && !ctrlStunned(target)){ target.vx = 0; target.vy = 0; }
  if (S.stats){ S.stats.ctrlRoot++; if (target.type === "naoya") S.stats.naoyaControlled++; }
  return true;
}
/* 2 级击飞/击退的打断部分（位移由调用方结算；免疫控制者不吃打断） */
function applyKnock(target, dur){
  if (!ctrlTargetOk(target)) return false;
  if (controlImmune(target)) return false;
  if (target.type === "hakari" && S.time < target.jackpotUntil) return false;
  target.knockUntil = Math.max(target.knockUntil || 0, S.time + dur);
  if (S.stats){ S.stats.ctrlKnock++; if (target.type === "naoya") S.stats.naoyaControlled++; }
  return true;
}
/* 3 级眩晕/冰冻（定格/麻痹/车门夹=眩晕，霜凪=冰冻：同级同效果，特效分开——
   眩晕走 freezeUntil 黄框，冰冻走 iceFrozenUntil 冻成冰块） */
function applyStun(target, dur){ return applyStunKind(target, dur, false); }
function applyIceFreeze(target, dur){ return applyStunKind(target, dur, true); }
function applyStunKind(target, dur, ice){
  if (!ctrlTargetOk(target)) return false;
  if (controlImmune(target)){ showImmune(target); return false; }
  if (target.type === "hakari" && S.time < target.jackpotUntil) return false;
  sfx("freeze");
  if (ice) target.iceFrozenUntil = Math.max(target.iceFrozenUntil || 0, S.time + dur);
  else target.freezeUntil = Math.max(target.freezeUntil, S.time + dur);
  if (target.type === "naoya"){ target.stacks = Math.max(0, target.stacks - 5); if (S.stats) S.stats.naoyaControlled++; } /* 硬控掉 5 层 */
  if (target.type === "sukuna" && target.domainWindup > 0){
    target.domainWindup = 0;
    target.energy = Math.min(target.energy, 2);
    addParticles(target.x, target.y, 14, "#fca5a5", 170, 0.45, 3.5);
  }
  if (S.stats) S.stats.ctrlStun++;
  return true;
}
function applyPara(target, dur){ return applyStun(target, dur); } /* 麻痹 = 眩晕级 */
/* 4 级禁用技能：最高级，免疫控制无法抵挡 */
function applySilence(target, dur){
  if (!target || !target.alive) return false;
  target.silenceUntil = Math.max(target.silenceUntil || 0, S.time + dur);
  if (S.stats) S.stats.ctrlSilence++;
  return true;
}

function addText(x, y, str, color, size){
  if (S.headless || S.texts.length > 42) return;
  S.texts.push({ x:x, y:y, str:str, color:color, size:size||21, life:0.95, maxLife:0.95, vy:-52 });
}
function addParticles(x, y, n, color, spd, life, size){
  if (S.headless) return;
  n = Math.min(n, Math.max(0, 420 - S.particles.length));
  for (var i=0;i<n;i++){
    var a = rng()*Math.PI*2, v = rand(spd*0.3, spd);
    S.particles.push({ x:x, y:y, vx:Math.cos(a)*v, vy:Math.sin(a)*v,
      life:rand(life*0.5,life), maxLife:life, color:color, size:rand(size*0.5,size) });
  }
}
/* 流血血滴（捌/零解专用特效）：红与深红血滴带重力下落（grav 见 11-update updateFx），纯视觉 */
function addBlood(x, y, n, spd){
  if (S.headless) return;
  n = Math.min(n, Math.max(0, 420 - S.particles.length));
  for (var i=0;i<n;i++){
    var a = rng()*Math.PI*2, v = rand(spd*0.25, spd);
    S.particles.push({ x:x + rand(-8,8), y:y + rand(-8,8),
      vx:Math.cos(a)*v, vy:Math.sin(a)*v - spd*0.35,
      life:rand(0.35,0.7), maxLife:0.7,
      color:i % 2 ? "#991b1b" : "#ef4444", size:rand(2,4.2), grav:900 });
  }
}
