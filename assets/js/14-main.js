"use strict";
/* 流程控制：开始/暂停/变速/结算、初始化、自测接口 __duel（无头模拟跑排行与回归验证用）。 */
/* ================= 流程控制 ================= */
function showView(battle){
  $("selectView").hidden = battle;
  $("battleView").hidden = !battle;
}
function startBattle(){
  if (isBossSelect()){
    if (!bossReady()) return;
  } else if (!pick[0] || !pick[1]) return;
  unlockAudio();
  sfx("click");
  if (isBossSelect())
    setupMatch(null, null, null, selectedMap,
      { team: teamPick.slice(0, bossTeamSize), boss: bossPick });
  else
    setupMatch(pick[0], pick[1], null, selectedMap);
  $("timerLabel").textContent = MAPS[selectedMap].name +
    (isBossSelect() ? " · " + bossTeamSize + "v1" : "");
  paused = false; speedMul = 1;
  $("pauseBtn").textContent = "⏸ 暂停";
  $("speedBtn").textContent = "1× 速度";
  $("speedBtn").classList.remove("on");
  $("endOverlay").hidden = true;
  $("pauseOverlay").hidden = true;
  $("countOverlay").hidden = false;
  $("timerText").textContent = "0.0s";
  refreshTitle();
  hpPanelSig = "";
  updateHpPanel();
  showView(true);
  window.scrollTo(0,0);
  lastTs = 0;
  if (!rafId) rafId = requestAnimationFrame(loop);
}
function loop(ts){
  rafId = requestAnimationFrame(loop);
  if ($("battleView").hidden) return;
  var dt = lastTs ? Math.min(0.05, (ts-lastTs)/1000) : 0.016;
  lastTs = ts;
  if (!paused && S){
    update(dt * speedMul);
    if (S.phase === "countdown"){
      var n = Math.ceil(S.countT - 0.6);
      var label = n >= 1 ? String(n) : "开战!";
      var el = $("countNum");
      if (el.textContent !== label){
        el.textContent = label;
        sfx(label === "开战!" ? "go" : "count");
        el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop");
      }
      $("countOverlay").hidden = false;
    } else {
      $("countOverlay").hidden = true;
    }
    $("timerText").textContent = S.time.toFixed(1) + "s";
    if (S.phase === "ended" && !S.endShown){
      S.endShown = true;
      setTimeout(showEnd, 850);
    }
  }
  updateHpPanel();
  render(ts);
}
function showEnd(){
  if (!S || S.winner === -1 || $("battleView").hidden) return;
  var title = $("endTitle");
  if (S.winner === -2){
    sfx("draw");
    drawIcon($("winnerIcon"), null, null);
    title.textContent = "同归于尽，平局!";
    title.style.color = "#fff";
    $("endStats").innerHTML = S.mapName + " · 本局用时 <b>" + S.time.toFixed(1) + " 秒</b>";
  } else if (S.bossMode){
    sfx("win");
    var bossBall = S.balls[S.balls.length - 1];
    if (S.winner === 1){
      drawIcon($("winnerIcon"), bossBall.type, "#a855f7");
      title.textContent = "🏆 Boss " + bossBall.def.name + " 获胜!";
      title.style.color = bossBall.def.dot;
      $("endStats").innerHTML = S.mapName + " · " + S.teamSize + "v1 · Boss 剩余血量 <b>" +
        Math.ceil(Math.max(0, bossBall.hp)) + "</b> · 本局用时 <b>" + S.time.toFixed(1) + " 秒</b>";
    } else {
      var aliveTeam = mainsOfSide(0).filter(function(m){ return m.alive; });
      var iconBall = aliveTeam[0] || S.balls[0];
      drawIcon($("winnerIcon"), iconBall.type, SIDE_COLORS[0]);
      title.textContent = "🏆 队伍获胜!";
      title.style.color = "#38bdf8";
      $("endStats").innerHTML = S.mapName + " · " + S.teamSize + "v1 · 队伍存活 <b>" +
        aliveTeam.length + " 人</b> · 本局用时 <b>" + S.time.toFixed(1) + " 秒</b>";
    }
  } else {
    var w = S.balls[S.winner];
    var wAlive = targetOfSide(S.winner) || w;
    sfx("win");
    drawIcon($("winnerIcon"), w.type, SIDE_COLORS[w.side]);
    title.textContent = "🏆 " + w.def.name + " 获胜!";
    title.style.color = w.def.dot;
    $("endStats").innerHTML = S.mapName + " · 剩余血量 <b>" + Math.ceil(wAlive.hp) + "</b> · 本局用时 <b>" + S.time.toFixed(1) + " 秒</b>";
  }
  $("endOverlay").hidden = false;
}
$("startBtn").addEventListener("click", startBattle);
$("rematchBtn").addEventListener("click", startBattle);
$("changeBtn").addEventListener("click", function(){ sfx("click"); showView(false); refreshSelect(); });
$("quitBtn").addEventListener("click", function(){ sfx("click"); showView(false); refreshSelect(); });
$("pauseBtn").addEventListener("click", function(){
  if (!S || S.phase === "ended") return;
  paused = !paused;
  sfx("click");
  this.textContent = paused ? "▶ 继续" : "⏸ 暂停";
  $("pauseOverlay").hidden = !paused;
});
$("speedBtn").addEventListener("click", function(){
  speedMul = speedMul === 1 ? 2 : 1;
  sfx("click");
  this.textContent = speedMul + "× 速度";
  this.classList.toggle("on", speedMul === 2);
});

/* 初始化 */
buildGrid();
refreshSelect();
document.addEventListener("pointerdown", unlockAudio);
(function(){
  var btns = document.querySelectorAll(".soundToggle");
  for (var i=0;i<btns.length;i++){
    btns[i].addEventListener("click", function(){
      unlockAudio();
      setMuted(!muted);
      if (!muted) sfx("click");
    });
  }
})();

/* 自测接口（无界面）：跑无头对局验证技能与胜负 */
window.__duel = {
  simulate: function(a, b, seed, map){
    setupMatch(a, b, seed || 12345, map);
    S.headless = true; S.phase = "fight";
    var guard = 0;
    while (S.phase === "fight" && guard < 60*240){ update(1/60); guard++; }
    return { winner: S.winner, time: +S.time.toFixed(1), fightTime: S.time,
             map: S.mapId, arena: ARENA, maxHp: [S.balls[0].maxHp, S.balls[1].maxHp],
             hp: [Math.ceil(S.balls[0].hp), Math.ceil(S.balls[1].hp)],
             damage: [S.dmgBySide[0], S.dmgBySide[1]],
             dps: [S.time > 0 ? S.dmgBySide[0] / S.time : 0,
                   S.time > 0 ? S.dmgBySide[1] / S.time : 0],
             clones: S.clones.length, stats: S.stats };
  },
  /* 新宿 Boss 模式无头模拟（不进 1v1 胜率排行） */
  simulateBoss: function(team, boss, seed){
    setupMatch(null, null, seed || 12345, "bossShinjuku", { team:team, boss:boss });
    S.headless = true; S.phase = "fight";
    var guard = 0;
    while (S.phase === "fight" && guard < 60*300){ update(1/60); guard++; }
    return { winner: S.winner, time: +S.time.toFixed(1), map: S.mapId, arena: ARENA,
             balls: S.balls.map(function(b){ return { type:b.type, side:b.side,
               hp:Math.ceil(b.hp), maxHp:b.maxHp, isBoss:!!b.isBoss }; }),
             damage: [S.dmgBySide[0], S.dmgBySide[1]], stats: S.stats };
  },
  state: function(){ return S; },
  start: function(a, b, seed, map){
    setupMatch(a, b, seed || 12345, map);
    S.headless = true; S.phase = "fight";
    return S;
  },
  step: function(dt){ update(dt || 1/60); return S; },
  audio: function(){ return { ctx: AC ? AC.state : "none", muted: muted, played: sfxPlayed }; }
};
