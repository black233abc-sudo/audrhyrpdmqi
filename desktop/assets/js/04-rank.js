"use strict";
/* 胜率排行：RANK_DATA 为模拟结果数据（改数值后需重跑排行再更新这里），buildRank 渲染。 */
/* ================= 胜率排行 =================
   咒术回战 25 人循环赛模拟结果（剔除新宿五条球、原身宿球、十影宿球）：原地图、
   咒术交流会与死灭回游各一份；每份 300 对 × 每对 4 场（2 个固定种子 1001/2002 × 左右
   互换），共 1200 场，每人 96 场。胜率 =（胜 + 0.5×平）/ 总场次，同胜率按
   DPS 排序。
   本次为加速模拟（与上一轮同一口径）：无头跳过渲染/粒子、步长 1/60（旧版子步
   1/120）、15 秒后血量占比差距 ≥62 个百分点且落后方 ≤15% 提前判胜负、单局
   上限 150 秒按血量占比判胜负；血量占比按续战血池算（双子合计 / 真人含分身 /
   伏黑含魔虚罗，当前血/当前血池上限）。
   2026-12-26 数据：三张地图于当日 10:00–11:00 全部重跑（当前最新代码），
   每张地图 300 对 × 每对 4 场（2 个固定种子 1001/2002 × 左右互换），共 1200 场，
   每人 96 场；剔除新宿五条球、原身宿球、十影宿球。加速口径与上一轮一致。
   dps 为平均秒伤 = 96 场累计有效伤害 / 累计战斗用时（有效伤害口径见排行说明）。 */
var RANK_DATA = {
  classic: [
    { id:"nobara", w:88, l:8, d:0, dps:13.21 },
    { id:"toji", w:77, l:19, d:0, dps:9.69 },
    { id:"makimai", w:76, l:20, d:0, dps:10.53 },
    { id:"yorozu", w:71, l:25, d:0, dps:9.62 },
    { id:"gojo", w:66, l:30, d:0, dps:10.50 },
    { id:"nanami", w:56, l:40, d:0, dps:12.88 },
    { id:"hanami", w:56, l:40, d:0, dps:8.97 },
    { id:"ishigori", w:54, l:42, d:0, dps:13.02 },
    { id:"uro", w:54, l:42, d:0, dps:12.90 },
    { id:"yuta", w:54, l:42, d:0, dps:10.73 },
    { id:"yuki", w:53, l:43, d:0, dps:11.35 },
    { id:"choso", w:51, l:45, d:0, dps:10.92 },
    { id:"naoya", w:48, l:48, d:0, dps:8.57 },
    { id:"yuji", w:47, l:49, d:0, dps:12.27 },
    { id:"sukuna", w:47, l:49, d:0, dps:10.24 },
    { id:"hakari", w:46, l:50, d:0, dps:6.38 },
    { id:"higuruma", w:40, l:56, d:0, dps:9.56 },
    { id:"uraume", w:38, l:58, d:0, dps:9.19 },
    { id:"megumi", w:38, l:58, d:0, dps:6.20 },
    { id:"jogo", w:36, l:60, d:0, dps:11.59 },
    { id:"geto", w:33, l:63, d:0, dps:7.71 },
    { id:"dagon", w:22, l:74, d:0, dps:6.66 },
    { id:"mahito", w:21, l:75, d:0, dps:4.53 },
    { id:"kashimo", w:15, l:81, d:0, dps:6.01 },
    { id:"kenjaku", w:13, l:83, d:0, dps:6.58 }
  ],
  shinjuku: [
    { id:"nobara", w:85, l:11, d:0, dps:24.35 },
    { id:"toji", w:70, l:26, d:0, dps:17.37 },
    { id:"gojo", w:66, l:30, d:0, dps:15.57 },
    { id:"mahito", w:66, l:30, d:0, dps:12.16 },
    { id:"makimai", w:61, l:35, d:0, dps:18.77 },
    { id:"kenjaku", w:61, l:35, d:0, dps:16.19 },
    { id:"yorozu", w:60, l:36, d:0, dps:12.16 },
    { id:"higuruma", w:56, l:40, d:0, dps:19.90 },
    { id:"hakari", w:56, l:40, d:0, dps:15.18 },
    { id:"yuki", w:54, l:42, d:0, dps:19.18 },
    { id:"yuji", w:51, l:45, d:0, dps:20.59 },
    { id:"sukuna", w:46, l:50, d:0, dps:17.92 },
    { id:"yuta", w:45, l:51, d:0, dps:18.34 },
    { id:"ishigori", w:43, l:53, d:0, dps:19.05 },
    { id:"uraume", w:43, l:53, d:0, dps:16.59 },
    { id:"uro", w:42, l:54, d:0, dps:18.48 },
    { id:"choso", w:39, l:57, d:0, dps:20.35 },
    { id:"kashimo", w:37, l:59, d:0, dps:11.81 },
    { id:"geto", w:35, l:61, d:0, dps:17.63 },
    { id:"hanami", w:35, l:61, d:0, dps:12.29 },
    { id:"dagon", w:34, l:62, d:0, dps:14.34 },
    { id:"naoya", w:32, l:64, d:0, dps:10.85 },
    { id:"megumi", w:30, l:66, d:0, dps:8.60 },
    { id:"nanami", w:29, l:67, d:0, dps:19.59 },
    { id:"jogo", w:24, l:72, d:0, dps:17.95 }
  ],
  culling: [
    { id:"nobara", w:81, l:15, d:0, dps:27.95 },
    { id:"mahito", w:78, l:18, d:0, dps:14.75 },
    { id:"kenjaku", w:75, l:21, d:0, dps:21.29 },
    { id:"yuki", w:62, l:34, d:0, dps:21.83 },
    { id:"gojo", w:57, l:39, d:0, dps:14.81 },
    { id:"makimai", w:56, l:40, d:0, dps:19.88 },
    { id:"higuruma", w:56, l:40, d:0, dps:19.63 },
    { id:"sukuna", w:54, l:42, d:0, dps:20.65 },
    { id:"naoya", w:53, l:43, d:0, dps:15.80 },
    { id:"hanami", w:51, l:45, d:0, dps:15.21 },
    { id:"kashimo", w:47, l:49, d:0, dps:13.34 },
    { id:"yorozu", w:46, l:50, d:0, dps:12.75 },
    { id:"geto", w:45, l:51, d:0, dps:17.67 },
    { id:"dagon", w:43, l:53, d:0, dps:17.04 },
    { id:"megumi", w:43, l:53, d:0, dps:9.65 },
    { id:"uro", w:42, l:54, d:0, dps:23.02 },
    { id:"toji", w:41, l:55, d:0, dps:19.60 },
    { id:"yuta", w:41, l:55, d:0, dps:17.26 },
    { id:"jogo", w:40, l:56, d:0, dps:23.49 },
    { id:"hakari", w:40, l:56, d:0, dps:12.87 },
    { id:"ishigori", w:33, l:63, d:0, dps:17.27 },
    { id:"uraume", w:33, l:63, d:0, dps:13.42 },
    { id:"choso", w:29, l:67, d:0, dps:25.44 },
    { id:"yuji", w:29, l:67, d:0, dps:19.16 },
    { id:"nanami", w:25, l:71, d:0, dps:19.71 }
  ]
};
var RANK_META = {
  classic: { draws: 0, timeouts: 0, early: 319 },
  shinjuku: { draws: 0, timeouts: 0, early: 297 },
  culling: { draws: 0, timeouts: 6, early: 308 }
};
var rankMap = "classic";
function buildRank(map){
  rankMap = (map === "shinjuku" || map === "culling") ? map : "classic";
  [["classic", "rankClassicBtn"], ["shinjuku", "rankShinjukuBtn"], ["culling", "rankCullingBtn"]]
    .forEach(function(pair){
      var on = rankMap === pair[0];
      $(pair[1]).classList.toggle("on", on);
      $(pair[1]).setAttribute("aria-pressed", on ? "true" : "false");
    });
  $("rankHint").textContent =
    (rankMap === "shinjuku" ? "咒术交流会（大地图 · 血量×3）"
      : rankMap === "culling" ? "死灭回游（900 · 血量×4 · CD×1.5 · 移速+15%）"
      : "原地图") +
    " · 25 人循环赛模拟（剔除新宿五条球、原身宿球、十影宿球）· 胜率 · 战绩（胜-负-平）· DPS · 每人 96 场";
  var meta = RANK_META[rankMap];
  $("rankNote").textContent =
    (rankMap === "culling"
      ? "本表为 2026-12-26 死灭回游地图按本图专属平衡改动最新一轮新跑的完整排行（含：普通宿球解射程上限 800、原身/十影宿球仍 600、普通宿球火焰箭射程翻倍且穿建筑不扣楼血、" +
        "里梅索敌距离 +50%、万索敌距离 +50% 后再加 100（金属线 385、真球后 670）、强力技能穿楼含花御激光与陀艮小鱼；" +
        "普通宿球与羂索技能 CD 倍率 ×1.3、花御/真人/由基/伏黑 ×1.2、陀艮 ×1.1、秤老虎机 CD 3.5 秒且每次摇奖永久 +2%自身伤害、" +
        "陀艮吸收骷髅头与夏油吸收咒灵球的吸附范围翻倍、乙骨每过 10 秒里香额外释放一次激光、直哉 15 层免疫控制不生效；" +
        "所有人的回血技能回血翻倍（楼补给不翻倍）、普通五条赫可在墙壁与建筑之间弹射且每次加速 20%、" +
        "一发苍命中加一发赫命中永久叠 1 层使茈附加层数×1%敌方最大生命、由基最大百分比伤害翻 1.2 倍、" +
        "伏黑所有召唤物持续追击敌人且影子瞬移再减 0.5 秒固定朝离敌方最远角落、" +
        "花御种花/种树/激光 CD 再各减 0.5 秒已回退且一片花打满 100 点伤害才消失、树苗禁锢半径翻倍、" +
        "虎杖/甚尔/七海/真希带 CD 读条技能 CD 再加 1 秒且本人每次撞击让这些技能剩余 CD 各减 1 秒、普通宿球解最短 CD 0.5 秒；" +
        "并含所有地图的甚尔天逆鉾斩击必中、陀艮吸收满骷髅头开领域时其余骷髅头自动消失、" +
        "鹿紫云可打真人分身并叠被动电击且带电层 0.2 秒内置 CD、连击/放电/幻兽进度不受此限）：共 25 人（里梅球、万球在内），" +
        "新宿五条球、原身宿球、十影宿球剔除、不入表。原地图与咒术交流会本轮未重跑，仍为上一轮数据。"
      : "本表为 2026-12-26 上一轮重跑的完整排行（原地图与咒术交流会在甚尔天逆鉾斩击必中、" +
        "陀艮开领域清骷髅头、鹿紫云打真人分身叠被动电击等改动之前跑的，死灭回游为同日之后按本图专属平衡改动新跑）：共 25 人（里梅球、万球在内），" +
        "新宿五条球、原身宿球、十影宿球剔除、不入表。") +
    "注：钉崎芻灵咒法已改为每条连线命中 2 点伤害（此前 3 点）、取消钉子增伤（所有地图），本表未按此改动重跑，仍为改动前数据。" +
    "注：死灭回游本轮又改了虎杖/真希/七海/甚尔技能加 1 秒 CD 回调只保留撞击减 CD、虎杖与真希技能伤害附加 0.5% 敌方最大生命、羂索小咒灵绕墙追踪、夏油捡球范围再扩大一半且吸附速度×1.5、乌鹭撞墙减 0.5 秒 CD、里梅引爆叠层增伤×1.2、普通宿球火焰箭弹道大小两倍、普通五条悟全技能减 0.2 秒 CD，本表未按这批改动重跑，仍为改动前数据。" +
    "注：其后又改了火焰箭灼烧为 8 秒每秒 1 点（所有地图）；只有普通宿球灼烧联动改回原来的三道高速斩击弹道（三道合计 8 点、620 速，可穿透建筑并对每栋穿过的建筑造成其最大生命值四分之一伤害），原身与十影没有这个联动、命中带灼烧的对手不发射高速斩击弹道；死灭回游羂索攻击范围改为 750（750 内有敌人才释放极之番·漩涡），漩涡飞行速度降低三成、穿楼扣建筑最大生命四分之一，本表未按这批改动重跑，仍为改动前数据。" +
    "注：其后普通五条与新宿五条在所有地图都加上苍/赫命中配对叠茈百分比（每对永久 +1% 敌方最大生命、无上限、不消耗，新宿每次苍/赫释放 +3 保留），本表未按此改动重跑，仍为改动前数据。" +
    "注：最新一批改动亦未重跑——钉崎连线每条 3 点改 2 点；漏壶火山喷发 8 改 10、陨石 11 改 13（岩浆灼烧每秒 2 点与领域翻倍岩浆不变）；" +
    "七海与虎杖技能伤害在所有地图附加 0.5% 敌方最大生命、死灭回游技能 CD 各减 0.5 秒；死灭回游里梅技能 CD 改为 1 倍、石流改为 1.3 倍；胀相穿血 CD 2 秒改 1.9 秒；" +
    "伏黑惠重做（开局黑白双犬、合体玉犬、鵺带人逃生、轮换大蛇/满象/脱兔/贯牛、蟾蜍挡伤、圆鹿回血、魔虚罗 15% 血量召唤，死灭回游专属只保留技能 CD×1.2）；" +
    "新宿五条悟无限制茈与十影宿傩空间斩只改特效。本表仍为这批改动之前的数据。" +
    "注：其后通用索敌规则、普通宿傩御厨子领域斩回血改按命中目标数、钉崎连线改每两条 3 点（每条 1.5 点）、伏黑全部百分比伤害各减 0.7 个百分点（双犬 0.3%、玉犬/鵺 1.3%、满象/贯牛 2.3%）亦未重跑，仍为改动前数据。" +
    "注：其后钉崎连线再改每两条 2.4 点（每条 1.2 点）、伏黑死灭回游技能 CD 改回地图 ×1.5（删专属倍率）、新宿五条无限制茈只改特效时间轴，亦未重跑，仍为改动前数据。" +
    "注：其后乌鹭天空之网改每 5 秒存 1 层（撞墙或撞人减 1 秒 CD）、七海冲刺改每 3 秒触发（撞墙减 0.5 秒 CD）、石流花岗岩爆改每 5 秒触发，亦未重跑，仍为改动前数据。" +
    "口径：25 人两两循环赛模拟，不打镜像；共 300 对，每对 4 场（2 个固定种子 1001/2002 × 左右互换），" +
    "每张地图共 1200 场，每人 96 场。本次用加速模拟（与上一轮同一口径）：跳过渲染与粒子、步长放大为旧版两倍（1/60，旧版子步 1/120）、" +
    "15 秒后一方血量占比落后 62 个百分点以上且不高于 15% 时提前判胜负、单局上限 150 秒（到时按血量占比判胜负）；" +
    "血量占比按续战血池算（真希&真依双子合计、真人本体加全部分身、伏黑含魔虚罗，当前血除以当前血池上限），避免分身/续战主体还在时误判提前结束。" +
    "本图提前判胜负 " + meta.early + " 场、平局 " + meta.draws + " 场（打满 150 秒上限 " + meta.timeouts +
    " 场）。胜率 =（胜 + 0.5 × 平）÷ 总场次，同胜率按 DPS 排序。" +
    "DPS（平均秒伤）= 每人 96 场累计有效伤害 ÷ 累计战斗用时：分身、召唤物、弹道与持续伤害都归属主人，" +
    "对敌方分身/召唤物造成的伤害也计入；被格挡或无敌挡下的伤害记 0，超出目标剩余血量的溢出伤害不计，" +
    "伤害之后被回血抵消仍按打出时计入、回血本身不扣减。";
  var list = $("rankList");
  list.innerHTML = "";
  RANK_DATA[rankMap].forEach(function(r, i){
    var def = ballDef(r.id);
    var total = r.w + r.l + r.d;
    var rate = (r.w + 0.5 * r.d) / total;
    var row = document.createElement("div");
    row.className = "rankRow" + (i < 3 ? " top" + (i + 1) : "");
    row.style.setProperty("--dot", def.dot);
    row.innerHTML =
      '<div class="rankTop">' +
        '<span class="rankNo"></span><span class="dot"></span>' +
        '<span class="rankName"></span>' +
        '<span class="rankPct"></span>' +
      '</div>' +
      '<div class="rankMeta"><span class="rankRec"></span>' +
        '<span class="rankDps">DPS <b></b></span></div>' +
      '<div class="rankBar"><div class="rankFill"></div></div>';
    row.querySelector(".rankNo").textContent = String(i + 1);
    row.querySelector(".rankName").textContent = def.name;
    row.querySelector(".rankPct").textContent = (rate * 100).toFixed(1) + "%";
    row.querySelector(".rankRec").textContent = r.w + "胜-" + r.l + "负-" + r.d + "平";
    row.querySelector(".rankDps b").textContent =
      (r.dps == null ? "—" : Number(r.dps).toFixed(2));
    row.querySelector(".rankFill").style.width = (rate * 100).toFixed(1) + "%";
    list.appendChild(row);
  });
}
$("rankClassicBtn").addEventListener("click", function(){ sfx("click", 0.8); buildRank("classic"); });
$("rankShinjukuBtn").addEventListener("click", function(){ sfx("click", 0.8); buildRank("shinjuku"); });
$("rankCullingBtn").addEventListener("click", function(){ sfx("click", 0.8); buildRank("culling"); });
$("rankBtn").addEventListener("click", function(){
  sfx("click", 0.8);
  buildRank(rankMap);
  $("selectView").hidden = true;
  $("vsTitle").hidden = true;
  $("rankView").hidden = false;
  window.scrollTo(0, 0);
});
$("rankBackBtn").addEventListener("click", function(){
  sfx("click", 0.8);
  $("rankView").hidden = true;
  $("vsTitle").hidden = false;
  $("selectView").hidden = false;
  refreshSelect();
  window.scrollTo(0, 0);
});
