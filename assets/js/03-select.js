"use strict";
/* 选球界面：出战位、名单面板、地图选择。pick[0]/pick[1] 为双方选球。 */
/* ================= 选球界面 ================= */
var pick = ["gojo", "sukuna"];   /* 队伍1 / 队伍2，可为 null */
var activeTeam = 0;
/* 新宿 Boss 模式选球：队伍 2~3 人 + Boss 1 人（Boss 只能从 BOSS_TYPES 四个里选） */
var bossTeamSize = 2;                       /* 2 = 2v1，3 = 3v1 */
var teamPick = ["gojo", "sukuna", "yuji"];  /* 队伍三人（2v1 只用前两个） */
var bossPick = "gojoShinjuku";
var activeBossSlot = 0;                     /* 0~2 队伍第几人，3 = Boss */
function isBossSelect(){ return selectedMap === "bossShinjuku"; }
function activePickId(){
  if (!isBossSelect()) return pick[activeTeam];
  return activeBossSlot === 3 ? bossPick : teamPick[activeBossSlot];
}
function setActivePickId(id){
  if (!isBossSelect()){ pick[activeTeam] = id; return; }
  if (activeBossSlot === 3) bossPick = id; else teamPick[activeBossSlot] = id;
}
function bossReady(){
  if (!bossPick) return false;
  for (var i=0;i<bossTeamSize;i++) if (!teamPick[i]) return false;
  return true;
}
var skillDescOpen = false; /* 技能介绍默认收起，只有点击技能介绍标题才展开/收起 */
var mapDescOpen = false; /* 地图介绍同样默认收起，点击地图介绍标题才展开/收起 */
var $ = function(id){ return document.getElementById(id); };

function refreshTitle(){
  if (isBossSelect()){
    var names = [];
    for (var i=0;i<bossTeamSize;i++) names.push(teamPick[i] ? ballDef(teamPick[i]).name : "？？？");
    var boss = bossPick ? ballDef(bossPick) : null;
    $("titleL").textContent = names.join("＋");
    $("titleR").textContent = boss ? boss.name : "？？？";
    $("titleL").style.setProperty("--c", SIDE_COLORS[0]);
    $("titleR").style.setProperty("--c", boss ? boss.dot : SIDE_COLORS[1]);
    return;
  }
  var L = pick[0] ? ballDef(pick[0]) : null, R = pick[1] ? ballDef(pick[1]) : null;
  var mirror = pick[0] && pick[0] === pick[1];
  $("titleL").textContent = L ? L.name : "？？？";
  $("titleR").textContent = R ? R.name : "？？？";
  $("titleL").style.setProperty("--c", mirror || !L ? SIDE_COLORS[0] : L.dot);
  $("titleR").style.setProperty("--c", mirror || !R ? SIDE_COLORS[1] : R.dot);
}
function drawIcon(canvas, typeId, ringColor){
  var ctx = canvas.getContext("2d");
  var s = canvas.width;
  ctx.clearRect(0,0,s,s);
  if (!typeId){
    ctx.save();
    ctx.strokeStyle = "rgba(147,165,196,.55)"; ctx.lineWidth = 5; ctx.setLineDash([12,10]);
    ctx.beginPath(); ctx.arc(s/2, s/2, s*0.34, 0, Math.PI*2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#66779a"; ctx.font = "900 " + Math.round(s*0.34) + "px sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("?", s/2, s/2 + 2);
    ctx.restore();
    return;
  }
  if (typeId === "makimai"){
    /* 双子图标：深绿真希 + 浅绿真依（无连线） */
    drawBall(ctx, { type:typeId, twinRole:"maki", x:s*0.29, y:s*0.52, r:s*0.24, hp:null, ring:ringColor, flash:0 }, 1.3);
    drawBall(ctx, { type:typeId, twinRole:"mai", x:s*0.71, y:s*0.52, r:s*0.24, hp:null, ring:ringColor, flash:0 }, 1.3);
    return;
  }
  drawBall(ctx, { type:typeId, x:s/2, y:s/2, r:s*0.34, hp:null, ring:ringColor, flash:0 }, 1.3);
}
function refreshSelect(){
  refreshTitle();
  var bossSel = isBossSelect();
  /* 出战位：1v1 双槽 / 新宿队伍槽+Boss 槽二选一显示 */
  document.querySelector(".slots:not(.bossSlots)").hidden = bossSel;
  $("bossSlots").hidden = !bossSel;
  $("modeRow").hidden = !bossSel;
  if (bossSel){
    if (activeBossSlot < 3 && activeBossSlot >= bossTeamSize) activeBossSlot = bossTeamSize - 1;
    for (var ti=0; ti<3; ti++){
      var tSlot = $("teamSlot" + ti);
      tSlot.hidden = ti >= bossTeamSize;
      tSlot.classList.toggle("active", activeBossSlot === ti);
      tSlot.querySelector(".sname").textContent = teamPick[ti] ? ballDef(teamPick[ti]).name : "未选择";
      drawIcon(tSlot.querySelector("canvas"), teamPick[ti], SIDE_COLORS[0]);
    }
    var bSlot = $("bossSlot");
    bSlot.classList.toggle("active", activeBossSlot === 3);
    bSlot.querySelector(".sname").textContent = bossPick ? ballDef(bossPick).name : "未选择";
    drawIcon(bSlot.querySelector("canvas"), bossPick, "#a855f7");
    $("teamTitle").textContent = activeBossSlot === 3 ? "Boss" : "队伍 " + (activeBossSlot + 1);
    $("countTxt").textContent = (activePickId() ? 1 : 0) + " / 1";
    [["mode2Btn", 2], ["mode3Btn", 3]].forEach(function(pair){
      var on = bossTeamSize === pair[1];
      $(pair[0]).classList.toggle("on", on);
      $(pair[0]).setAttribute("aria-pressed", on ? "true" : "false");
    });
  } else {
    var slots = [$("slotL"), $("slotR")];
    for (var i=0;i<2;i++){
      slots[i].classList.toggle("active", activeTeam === i);
      slots[i].querySelector(".sname").textContent = pick[i] ? ballDef(pick[i]).name : "未选择";
      drawIcon(slots[i].querySelector("canvas"), pick[i], SIDE_COLORS[i]);
    }
    $("teamTitle").textContent = "队伍 " + (activeTeam + 1);
    $("countTxt").textContent = (pick[activeTeam] ? 1 : 0) + " / 1";
  }
  var cards = $("ballGrid").children;
  for (var j=0;j<cards.length;j++){
    var id = cards[j].getAttribute("data-id");
    var tag = cards[j].querySelector(".otherTag");
    if (bossSel){
      /* Boss 选择界面只显示新宿五条、原身宿傩、十影宿傩、羂索四个 */
      cards[j].style.display = (activeBossSlot === 3 && BOSS_TYPES.indexOf(id) < 0) ? "none" : "";
      cards[j].classList.toggle("selL", activeBossSlot < 3 && teamPick[activeBossSlot] === id);
      cards[j].classList.toggle("selR", activeBossSlot === 3 && bossPick === id);
      var tagText = "";
      if (bossPick === id && activeBossSlot !== 3) tagText = "BOSS";
      else if (activeBossSlot === 3){
        for (var tj=0; tj<bossTeamSize; tj++) if (teamPick[tj] === id) tagText = "队伍" + (tj + 1);
      } else {
        for (var tk=0; tk<bossTeamSize; tk++)
          if (tk !== activeBossSlot && teamPick[tk] === id) tagText = "队伍" + (tk + 1);
      }
      tag.classList.toggle("show", !!tagText);
      tag.textContent = tagText;
      tag.style.background = tagText === "BOSS" ? "#a855f7" : SIDE_COLORS[0];
      tag.style.color = tagText === "BOSS" ? "#fff" : "";
    } else {
      cards[j].style.display = "";
      cards[j].classList.toggle("selL", activeTeam === 0 && pick[0] === id);
      cards[j].classList.toggle("selR", activeTeam === 1 && pick[1] === id);
      var other = 1 - activeTeam;
      var showOther = pick[other] === id;
      tag.classList.toggle("show", showOther);
      tag.textContent = "队伍" + (other + 1);
      tag.style.background = SIDE_COLORS[other];
      tag.style.color = "";
    }
  }
  var desc = $("skillDesc");
  if (activePickId()){
    var d = ballDef(activePickId());
    $("skillDescTitle").textContent = "技能介绍 · " + d.name;
    desc.className = "";
    desc.innerHTML = '<span class="dname"></span><span class="dnote"></span>';
    desc.querySelector(".dname").textContent = d.name;
    desc.querySelector(".dname").style.color = d.dot;
    desc.querySelector(".dnote").textContent = d.hpNote || "";
    /* 简述版：一行一个技能；地图专属行以【地图名】：开头、写在最后，
       渲染时去掉【】，地图名加冒号用彩色字体与正文区分 */
    var dlist = document.createElement("span");
    dlist.className = "dlist";
    d.desc.forEach(function(line){
      var row = document.createElement("span");
      row.className = "dline";
      var m = line.match(/^【(咒术交流会|死灭回游|新宿)】：([\s\S]*)$/);
      if (m){
        var mapName = document.createElement("span");
        mapName.className = "dmap " + (m[1] === "咒术交流会" ? "dmapShinjuku" : m[1] === "新宿" ? "dmapBoss" : "dmapCulling");
        mapName.textContent = m[1] + "：";
        row.appendChild(mapName);
        row.appendChild(document.createTextNode(m[2]));
      } else {
        row.textContent = line;
      }
      dlist.appendChild(row);
    });
    desc.appendChild(dlist);
  } else {
    $("skillDescTitle").textContent = "未选择角色";
    desc.className = "empty";
    desc.textContent = "未选择角色";
  }
  desc.hidden = !skillDescOpen;
  $("skillDescToggle").setAttribute("aria-expanded", skillDescOpen ? "true" : "false");
  $("skillDescState").textContent = skillDescOpen ? "收起" : "展开";
  [["classic", "mapClassicBtn"], ["shinjuku", "mapShinjukuBtn"], ["culling", "mapCullingBtn"], ["bossShinjuku", "mapBossBtn"]]
    .forEach(function(pair){
      var on = selectedMap === pair[0];
      $(pair[1]).classList.toggle("on", on);
      $(pair[1]).setAttribute("aria-pressed", on ? "true" : "false");
    });
  /* 地图介绍只写所有人统一的改动（血量/CD/移速倍率、回血、建筑规则等）；
     单个角色在本图的改动都写在各自的技能介绍里（00-config 各角色 desc
     最后的【地图名】：专属行），不在地图介绍里重复。 */
  $("mapDescTitle").textContent = "地图介绍 · " + MAPS[selectedMap].name;
  /* 通用索敌规则（三图一致）：本体在攻击范围内优先打本体；本体不在范围内、
     召唤物在范围内打最近的召唤物；都不在范围内继续追击本体。
     攻击范围按每次攻击自己的判定（撞击看近身距离、技能看各自射程）。 */
  var targetingRule = "索敌规则：敌方本体在攻击范围内优先打本体；本体不在范围内、召唤物在范围内，就打离自己最近的召唤物；都不在范围内继续追击本体。";
  $("ruleLine").textContent = selectedMap === "bossShinjuku"
    ? "新宿 · Boss 模式 · 场地 1500 · 先选 2v1 或 3v1，队伍选 " + bossTeamSize + " 个球、Boss 选 1 个（Boss 只能从新宿五条、原身宿傩、十影宿傩、羂索里选）· 所有人效果与死灭回游一致：血量×4、技能 CD×1.5、移速 +15%、回血翻倍，各角色死灭回游专属效果照搬 · Boss 在此基础上血量额外×3、体型变为原来的两倍（碰撞体跟着变大），指定技能尺寸变为 3 倍" +
      (bossTeamSize >= 3 ? "，3v1 时 Boss 血量再多 50%（基础×4×3×1.5）、伤害再高 30%（×1.3）" : "，伤害不加成（3v1 时 Boss 血量再多 50%、伤害再高 30%）") +
      " · 地图上部四栋可破坏废墟楼，掉落规则同死灭回游（回血最大生命 10% 或加伤 +15% 持续 15 秒）· Boss 生成在地图最中间，队伍生成在地图最下面并排 · Boss 死了队伍赢，队伍全灭 Boss 赢 · 队友之间完全免伤（技能、召唤物、投射物、领域、撞击、溅射都只对敌方生效），队友撞在一起只弹开不掉血。" + targetingRule + "十影宿傩空间斩、新宿五条无限制茈、羂索在本图的专属调整写在各自的技能介绍里。"
    : selectedMap === "classic"
    ? "自动对战 · 场地 400 · 每球 200 血（甚尔球 300 血、真人球 270 血、原身宿球与十影宿球 260 血、虎杖球 220 血、真希&真依各 150 血，原身宿球体型更大）· 先把对方打到 0 血获胜。" + targetingRule + "单个角色的技能说明点上方「技能介绍」看。"
    : selectedMap === "shinjuku"
    ? "咒术交流会 · 场地 600、球更小 · 所有人血量×3（每球 600 血，甚尔球 900 血、真人球 810 血、原身宿球与十影宿球 780 血、虎杖球 660 血、真希&真依各 450 血）· 先把对方打到 0 血获胜。" + targetingRule + "单个角色在本图的专属改动写在各自的技能介绍里。"
    : "死灭回游 · 场地 900 · 所有人血量×4（每球 800 血，甚尔球 1200 血、真人球 1080 血、原身宿球与十影宿球 1040 血、虎杖球 880 血、真希&真依各 600 血）· 技能 CD×1.5 · 移速 +15% · 所有人的回血技能回血翻倍（楼补给不翻倍）· 中间大广场、四周四栋楼（每栋 120 耐久）：球撞楼反弹、普通弹道打楼停下并扣楼血，楼可打碎、掉回血（最大生命 10%）或加伤（+15% 持续 15 秒）补给 · 先把对方打到 0 血获胜。" + targetingRule + "单个角色在本图的专属改动（CD 倍率下调、穿楼、索敌、减 CD 机制等）都写在各自的技能介绍里，点上方「技能介绍」看。";
  $("ruleLine").hidden = !mapDescOpen;
  $("mapDescToggle").setAttribute("aria-expanded", mapDescOpen ? "true" : "false");
  $("mapDescState").textContent = mapDescOpen ? "收起" : "展开";
  if (bossSel){
    $("startBtn").disabled = !bossReady();
    $("startBtn").textContent = bossReady() ? "开始对战" : "队伍和 Boss 都选好才能开始";
  } else {
    $("startBtn").disabled = !(pick[0] && pick[1]);
    $("startBtn").textContent = (pick[0] && pick[1]) ? "开始对战" : "两边都选好才能开始";
  }
}
function buildGrid(){
  var grid = $("ballGrid");
  BALLS.forEach(function(b){
    var btn = document.createElement("button");
    btn.type = "button"; btn.className = "nameBtn"; btn.setAttribute("data-id", b.id);
    btn.setAttribute("aria-label", "选择" + b.name);
    btn.style.setProperty("--dot", b.dot);
    btn.innerHTML = '<span class="dot"></span><span class="bname"></span><span class="otherTag"></span>';
    btn.querySelector(".bname").textContent = b.name;
    if (b.name.length >= 5) btn.style.fontSize = "12.5px"; /* 五字长名收小，手机宽度不截断 */
    btn.addEventListener("click", function(){
      setActivePickId(b.id);
      sfx("click", 0.8);
      refreshSelect();
    });
    grid.appendChild(btn);
  });
}
$("skillDescToggle").addEventListener("click", function(){
  skillDescOpen = !skillDescOpen;
  sfx("click", 0.8);
  refreshSelect();
});
$("mapDescToggle").addEventListener("click", function(){
  mapDescOpen = !mapDescOpen;
  sfx("click", 0.8);
  refreshSelect();
});
/* 队伍切换点上方出战位（slotL/slotR），面板标题行只显示当前队伍 */
$("slotL").addEventListener("click", function(){ activeTeam = 0; refreshSelect(); });
$("slotR").addEventListener("click", function(){ activeTeam = 1; refreshSelect(); });
$("randomBtn").addEventListener("click", function(){
  if (isBossSelect() && activeBossSlot === 3)
    setActivePickId(BOSS_TYPES[Math.floor(Math.random() * BOSS_TYPES.length)]);
  else
    setActivePickId(BALLS[Math.floor(Math.random() * BALLS.length)].id);
  sfx("click", 0.8);
  refreshSelect();
});
$("clearBtn").addEventListener("click", function(){
  setActivePickId(null);
  sfx("click", 0.8);
  refreshSelect();
});
$("mapClassicBtn").addEventListener("click", function(){
  selectedMap = "classic"; sfx("click", 0.8); refreshSelect();
});
$("mapShinjukuBtn").addEventListener("click", function(){
  selectedMap = "shinjuku"; sfx("click", 0.8); refreshSelect();
});
$("mapCullingBtn").addEventListener("click", function(){
  selectedMap = "culling"; sfx("click", 0.8); refreshSelect();
});
$("mapBossBtn").addEventListener("click", function(){
  selectedMap = "bossShinjuku"; sfx("click", 0.8); refreshSelect();
});
$("mode2Btn").addEventListener("click", function(){
  bossTeamSize = 2; sfx("click", 0.8); refreshSelect();
});
$("mode3Btn").addEventListener("click", function(){
  bossTeamSize = 3; sfx("click", 0.8); refreshSelect();
});
for (var tsi=0; tsi<3; tsi++){
  (function(idx){
    $("teamSlot" + idx).addEventListener("click", function(){
      activeBossSlot = idx; refreshSelect();
    });
  })(tsi);
}
$("bossSlot").addEventListener("click", function(){
  activeBossSlot = 3; refreshSelect();
});
