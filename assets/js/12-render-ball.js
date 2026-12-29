"use strict";
/* 小球与召唤物绘制：drawBall 按角色分节（身后配饰/头发/球身/球外配饰），改外观只改对应小节。 */
/* ================= 绘制小球（无表情、纯色+配饰） ================= */
function circle(ctx,x,y,r){ ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); }
function spikeHair(ctx, x, y, r, color, tipColor, count, len){
  for (var i=0;i<count;i++){
    var a = Math.PI + (i/(count-1)) * Math.PI; /* 上半圈 */
    var bx = x + Math.cos(a)*r*0.92, by = y + Math.sin(a)*r*0.92;
    var tx = x + Math.cos(a)*(r+len), ty = y + Math.sin(a)*(r+len) - r*0.08;
    var px = Math.cos(a+Math.PI/2)*r*0.17, py = Math.sin(a+Math.PI/2)*r*0.17;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(bx-px, by-py); ctx.lineTo(tx, ty); ctx.lineTo(bx+px, by+py);
    ctx.closePath(); ctx.fill();
    if (tipColor){
      ctx.fillStyle = tipColor;
      ctx.beginPath();
      ctx.moveTo(tx - (tx-bx)*0.42 - px*0.42, ty - (ty-by)*0.42 - py*0.42);
      ctx.lineTo(tx, ty);
      ctx.lineTo(tx - (tx-bx)*0.42 + px*0.42, ty - (ty-by)*0.42 + py*0.42);
      ctx.closePath(); ctx.fill();
    }
  }
}
function drawBall(ctx, b, t){
  var def = ballDef(b.type), x=b.x, y=b.y, r=b.r;
  var twinRole = b.type === "makimai" ? (b.twinRole || "maki") : null;
  ctx.save();
  if (b.distort > 0){
    var sq = 1 + Math.sin(t*46) * 0.09 * (b.distort/0.35);
    ctx.translate(x,y); ctx.scale(sq, 2-sq > 0 ? 1/Math.sqrt(sq) : 1); ctx.translate(-x,-y);
  }
  /* 身后配饰 */
  if (b.type === "sukunaTrue"){
    /* 四条臂影：上下两对暗色臂影，无手无指 */
    ctx.save();
    [-1,1].forEach(function(sd){
      [[-0.52,-1.28,0.34],[0.42,-1.38,0.3]].forEach(function(arm, ai){
        var sway2 = Math.sin(t*3.2 + ai*1.7 + sd) * r*0.05;
        ctx.fillStyle = ai ? "rgba(92,34,24,.82)" : "rgba(122,44,30,.92)";
        ctx.beginPath();
        ctx.moveTo(x + sd*r*0.62, y + arm[0]*r);
        ctx.quadraticCurveTo(x + sd*r*1.18, y + (arm[0]-0.22)*r + sway2,
                             x + sd*r*arm[1]*-1, y + (arm[0]+0.34)*r + sway2);
        ctx.quadraticCurveTo(x + sd*r*1.3, y + (arm[0]+0.62)*r,
                             x + sd*r*0.72, y + (arm[0]+arm[2])*r);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "rgba(244,114,182,.85)"; ctx.lineWidth = Math.max(2.2, r*0.07);
        ctx.beginPath();
        ctx.moveTo(x + sd*r*0.78, y + (arm[0]+0.08)*r);
        ctx.quadraticCurveTo(x + sd*r*1.2, y + (arm[0]+0.02)*r + sway2,
                             x + sd*r*1.34, y + (arm[0]+0.36)*r + sway2);
        ctx.stroke();
      });
    });
    var tg2 = ctx.createRadialGradient(x,y,r*0.6,x,y,r*1.85);
    tg2.addColorStop(0,"rgba(225,29,72,.30)"); tg2.addColorStop(1,"rgba(225,29,72,0)");
    circle(ctx,x,y,r*1.85); ctx.fillStyle=tg2; ctx.fill();
    ctx.restore();
  }
  if (b.type === "gojoShinjuku"){
    /* 蓝紫光晕 + 星点 */
    var sg2 = ctx.createRadialGradient(x,y,r*0.55,x,y,r*2.0);
    sg2.addColorStop(0,"rgba(129,140,248,.48)");
    sg2.addColorStop(0.55,"rgba(96,165,250,.22)");
    sg2.addColorStop(1,"rgba(168,85,247,0)");
    circle(ctx,x,y,r*2.0); ctx.fillStyle=sg2; ctx.fill();
    ctx.save();
    for (var sti=0; sti<10; sti++){
      var sta = t*1.7 + sti*Math.PI/5;
      var str2 = r*(1.28 + (sti % 3)*0.22) + Math.sin(t*4 + sti*2.1)*2;
      ctx.fillStyle = sti % 2 ? "rgba(216,180,254,.95)" : "rgba(186,230,253,.95)";
      circle(ctx, x + Math.cos(sta)*str2, y + Math.sin(sta)*str2*0.88, sti % 3 === 0 ? 3 : 2);
      ctx.fill();
    }
    ctx.restore();
  }
  if (twinRole === "maki" && b.twinAwakened){
    var tg = ctx.createRadialGradient(x,y,r*0.6,x,y,r*1.8);
    tg.addColorStop(0,"rgba(34,197,94,.4)"); tg.addColorStop(1,"rgba(34,197,94,0)");
    circle(ctx,x,y,r*1.8); ctx.fillStyle=tg; ctx.fill();
  }
  if (b.type === "mahito"){
    ctx.fillStyle = "#7d92ab";
    [-1,1].forEach(function(s){
      ctx.beginPath();
      ctx.moveTo(x + s*r*0.78, y - r*0.72);
      ctx.quadraticCurveTo(x + s*r*1.14, y - r*0.1, x + s*r*1.02, y + r*0.78);
      ctx.quadraticCurveTo(x + s*r*0.86, y + r*0.55, x + s*r*0.8, y + r*0.2);
      ctx.quadraticCurveTo(x + s*r*0.72, y - r*0.3, x + s*r*0.6, y - r*0.78);
      ctx.closePath(); ctx.fill();
    });
  }
  if (b.type === "toji"){
    /* 身后小虫子丑宝：分节虫身绕在肩后 */
    for (var wi3=0; wi3<5; wi3++){
      var wa = -0.5 - wi3*0.42 + Math.sin(t*3 + wi3)*0.05;
      var wx2 = x + Math.cos(wa)*r*1.18, wy2 = y + Math.sin(wa)*r*1.05 - r*0.18;
      ctx.fillStyle = wi3 === 0 ? "#c2185b" : (wi3 % 2 ? "#9d1c64" : "#7e1a52"); /* 紫红色丑宝 */
      circle(ctx, wx2, wy2, r*(0.3 - wi3*0.028)); ctx.fill();
      ctx.strokeStyle = "rgba(66,8,42,.6)"; ctx.lineWidth = 1.6; ctx.stroke();
    }
    ctx.fillStyle = "#1f2937";
    circle(ctx, x + Math.cos(-0.5)*r*1.18 + r*0.1, y + Math.sin(-0.5)*r*1.05 - r*0.26, r*0.055); ctx.fill();
  }
  if (b.type === "kashimo"){
    var kg = ctx.createRadialGradient(x,y,r*0.6,x,y,r*1.7);
    kg.addColorStop(0,"rgba(253,224,71,.32)"); kg.addColorStop(1,"rgba(253,224,71,0)");
    circle(ctx,x,y,r*1.7); ctx.fillStyle=kg; ctx.fill();
    if (b.hp != null && S && S.time < b.beastUntil){
      /* 幻兽琥珀虚影：雷电兽形浮在身后 */
      var bvx = b.vx || 0, bvy = b.vy || 0, bsp = Math.hypot(bvx, bvy) || 1;
      var bx3 = x - bvx/bsp*r*0.9, by3 = y - bvy/bsp*r*0.9 - r*0.55;
      ctx.save();
      ctx.globalAlpha = 0.62;
      ctx.shadowColor = "#facc15"; ctx.shadowBlur = 18;
      ctx.fillStyle = "#fde047";
      ctx.beginPath(); ctx.ellipse(bx3, by3, r*1.05, r*0.58, -0.25, 0, Math.PI*2); ctx.fill();
      circle(ctx, bx3 + r*0.95, by3 - r*0.42, r*0.46); ctx.fill();
      ctx.beginPath(); /* 兽耳双角 */
      ctx.moveTo(bx3 + r*0.72, by3 - r*0.78); ctx.lineTo(bx3 + r*0.62, by3 - r*1.3);
      ctx.lineTo(bx3 + r*0.98, by3 - r*0.86); ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(bx3 + r*1.08, by3 - r*0.8); ctx.lineTo(bx3 + r*1.24, by3 - r*1.28);
      ctx.lineTo(bx3 + r*1.3, by3 - r*0.72); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#fde047"; ctx.lineWidth = r*0.16; ctx.lineCap = "round";
      ctx.beginPath(); /* 闪电尾 */
      ctx.moveTo(bx3 - r*1.0, by3 - r*0.1);
      ctx.lineTo(bx3 - r*1.45, by3 - r*0.5);
      ctx.lineTo(bx3 - r*1.2, by3 - r*0.62);
      ctx.lineTo(bx3 - r*1.7, by3 - r*1.05);
      ctx.stroke();
      ctx.fillStyle = "#713f12";
      circle(ctx, bx3 + r*1.08, by3 - r*0.48, r*0.09); ctx.fill();
      ctx.restore();
    }
  }
  if (b.type === "hakari" && b.hp != null && S && S.time < b.jackpotUntil){
    var hg = ctx.createRadialGradient(x,y,r*0.6,x,y,r*1.8);
    hg.addColorStop(0,"rgba(251,191,36,.5)"); hg.addColorStop(1,"rgba(251,191,36,0)");
    circle(ctx,x,y,r*1.8); ctx.fillStyle=hg; ctx.fill();
    var lampCols = ["#fbbf24","#f472b6","#38bdf8","#4ade80"];
    for (var li2=0; li2<10; li2++){
      var la = t*4 + li2*Math.PI/5;
      ctx.fillStyle = lampCols[li2 % 4];
      circle(ctx, x + Math.cos(la)*r*1.35, y + Math.sin(la)*r*1.35, 3.4); ctx.fill();
    }
  }
  if (b.type === "uro"){
    /* 空间扭曲波纹 */
    ctx.save();
    for (var uri=0; uri<3; uri++){
      ctx.strokeStyle = "rgba(125,211,252," + (0.5 - uri*0.13) + ")";
      ctx.lineWidth = 2.2;
      ctx.setLineDash([9,7]); ctx.lineDashOffset = -t*(26 + uri*14) * (uri%2 ? -1 : 1);
      ctx.beginPath();
      ctx.ellipse(x, y, r*(1.28 + uri*0.24) + Math.sin(t*4 + uri)*2,
                  r*(1.05 + uri*0.2), uri*0.5, 0, Math.PI*2);
      ctx.stroke();
    }
    ctx.restore();
    /* 浅粉色长发垂在两侧 */
    ctx.fillStyle = "#f9a8d4";
    [-1,1].forEach(function(sd){
      ctx.beginPath();
      ctx.moveTo(x + sd*r*0.55, y - r*0.92);
      ctx.quadraticCurveTo(x + sd*r*1.22, y - r*0.35, x + sd*r*1.08, y + r*0.95);
      ctx.quadraticCurveTo(x + sd*r*0.92, y + r*0.55, x + sd*r*0.88, y + r*0.05);
      ctx.quadraticCurveTo(x + sd*r*0.82, y - r*0.5, x + sd*r*0.38, y - r*0.86);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#f472b6";
      ctx.beginPath();
      ctx.moveTo(x + sd*r*1.08, y + r*0.95);
      ctx.quadraticCurveTo(x + sd*r*0.92, y + r*0.55, x + sd*r*0.88, y + r*0.05);
      ctx.quadraticCurveTo(x + sd*r*1.0, y + r*0.4, x + sd*r*1.02, y + r*0.8);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#f9a8d4";
    });
  }
  if (b.type === "yuta"){
    /* 里香（咒灵形态）：巨大白色怪兽漂浮在乙骨身后——只要上半身：
       独眼、利齿大口、肌肉发达的上半身、长爪，腰部以下没有下半身，
       断口是撕裂状的咒力残边。半血以下完全显现更凝实，
       爪击/放炮时右爪扑出。图标里同样完整显示。 */
    var rikaFull = b.hp != null && b.maxHp && b.hp < b.maxHp * 0.5;
    var clawK = b.rikaClawFxT > 0 ? 1 : 0;
    var bob = Math.sin(t*2.6) * r*0.07;                 /* 漂浮起伏 */
    var rk = b.hp == null ? r*0.92 : r*1.3;              /* 里香整体放大；图标内收一收防裁切 */
    var gx2 = x - (b.hp == null ? rk*0.42 : rk*0.62) + Math.sin(t*1.9)*rk*0.04 + clawK*rk*0.22;
    var gy2 = y - (b.hp == null ? rk*0.68 : rk*1.18) + bob - clawK*rk*0.08; /* 头部中心（乙骨左上方身后漂浮） */
    var lookX = clamp((b.vx || 0)/260, -1, 1) * rk*0.07;  /* 独眼朝移动方向看 */
    var tx = gx2 + rk*0.12, ty = gy2 + rk*1.02;            /* 躯干中心 */
    ctx.save();
    ctx.globalAlpha = b.hp == null ? 0.96 : (rikaFull ? 0.96 : 0.62);
    ctx.shadowColor = "rgba(148,163,184,.9)"; ctx.shadowBlur = rikaFull ? 18 : 9;
    /* 肌肉发达的上半身：宽肩厚胸的白色躯干 */
    var torsoGrad = ctx.createLinearGradient(tx - rk*0.9, ty - rk*0.6, tx + rk*0.9, ty + rk*0.7);
    torsoGrad.addColorStop(0, "#ffffff");
    torsoGrad.addColorStop(0.55, "#e8edf4");
    torsoGrad.addColorStop(1, "#b6c2d4");
    ctx.fillStyle = torsoGrad;
    ctx.beginPath();
    ctx.moveTo(tx - rk*0.34, ty - rk*0.62);                       /* 左颈 */
    ctx.quadraticCurveTo(tx - rk*1.02, ty - rk*0.58, tx - rk*1.0, ty - rk*0.05); /* 左肩 */
    ctx.quadraticCurveTo(tx - rk*0.92, ty + rk*0.48, tx - rk*0.58, ty + rk*0.62);
    /* 腰部撕裂断口：只有上半身，下缘锯齿状咒力残边，不接下半身/尾巴 */
    ctx.lineTo(tx - rk*0.4, ty + rk*0.5); ctx.lineTo(tx - rk*0.26, ty + rk*0.72);
    ctx.lineTo(tx - rk*0.1, ty + rk*0.54); ctx.lineTo(tx + rk*0.04, ty + rk*0.78);
    ctx.lineTo(tx + rk*0.2, ty + rk*0.56); ctx.lineTo(tx + rk*0.36, ty + rk*0.7);
    ctx.lineTo(tx + rk*0.6, ty + rk*0.62);
    ctx.quadraticCurveTo(tx + rk*0.95, ty + rk*0.45, tx + rk*1.02, ty - rk*0.08); /* 右肩 */
    ctx.quadraticCurveTo(tx + rk*1.04, ty - rk*0.6, tx + rk*0.36, ty - rk*0.64);  /* 右颈 */
    ctx.quadraticCurveTo(tx, ty - rk*0.42, tx - rk*0.34, ty - rk*0.62);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(100,116,139,.55)"; ctx.lineWidth = Math.max(1.3, rk*0.04); ctx.stroke();
    /* 胸肌与腹肌线条 */
    ctx.strokeStyle = "rgba(100,116,139,.6)"; ctx.lineCap = "round";
    ctx.lineWidth = Math.max(1.6, rk*0.05);
    [-1,1].forEach(function(sd){
      ctx.beginPath();
      ctx.moveTo(tx + sd*rk*0.08, ty - rk*0.3);
      ctx.quadraticCurveTo(tx + sd*rk*0.48, ty - rk*0.38, tx + sd*rk*0.78, ty - rk*0.12);
      ctx.quadraticCurveTo(tx + sd*rk*0.5, ty + rk*0.1, tx + sd*rk*0.1, ty + rk*0.04);
      ctx.stroke();
    });
    ctx.beginPath(); ctx.moveTo(tx, ty - rk*0.34); ctx.lineTo(tx, ty + rk*0.58); ctx.stroke();
    [0.22, 0.42].forEach(function(off){
      ctx.beginPath();
      ctx.moveTo(tx - rk*0.34, ty + rk*off);
      ctx.quadraticCurveTo(tx, ty + rk*(off + 0.07), tx + rk*0.34, ty + rk*off);
      ctx.stroke();
    });
    /* 两只粗壮手臂 + 长爪（左右各一，始终可见；右爪攻击时扑出） */
    var drawClawArm = function(sx, sy, hx, hy, dir){
      ctx.lineCap = "round";
      /* 上臂肌肉（粗） */
      ctx.strokeStyle = "#c3cedd"; ctx.lineWidth = Math.max(4.5, rk*0.4);
      ctx.beginPath(); ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo((sx+hx)/2 + dir*rk*0.22, (sy+hy)/2 - rk*0.26, hx, hy); ctx.stroke();
      ctx.strokeStyle = "#f4f7fb"; ctx.lineWidth = Math.max(3.4, rk*0.3);
      ctx.beginPath(); ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo((sx+hx)/2 + dir*rk*0.22, (sy+hy)/2 - rk*0.26, hx, hy); ctx.stroke();
      /* 肩头三角肌 */
      ctx.fillStyle = "#eef2f8";
      ctx.beginPath(); ctx.ellipse(sx, sy, rk*0.3, rk*0.26, dir*0.4, 0, Math.PI*2); ctx.fill();
      /* 大掌 */
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath(); ctx.ellipse(hx, hy, rk*0.24, rk*0.19, dir*0.5, 0, Math.PI*2); ctx.fill();
      ctx.strokeStyle = "rgba(100,116,139,.6)"; ctx.lineWidth = Math.max(1.2, rk*0.035); ctx.stroke();
      /* 四根长爪 */
      for (var fi=0; fi<4; fi++){
        var fa = Math.atan2(hy - sy, hx - sx) + (fi - 1.5)*0.42;
        var fx1 = hx + Math.cos(fa)*rk*0.4, fy1 = hy + Math.sin(fa)*rk*0.4 + rk*0.06;
        var fx2 = hx + Math.cos(fa + dir*0.3)*rk*0.78, fy2 = hy + Math.sin(fa + dir*0.3)*rk*0.78 + rk*0.2;
        ctx.strokeStyle = "#d7dee9"; ctx.lineWidth = Math.max(2.4, rk*0.12);
        ctx.beginPath(); ctx.moveTo(hx, hy);
        ctx.quadraticCurveTo(fx1, fy1, fx2, fy2); ctx.stroke();
        ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(1.4, rk*0.07);
        ctx.beginPath(); ctx.moveTo(hx, hy);
        ctx.quadraticCurveTo(fx1, fy1, fx2, fy2); ctx.stroke();
        ctx.fillStyle = "#e2e8f0";
        circle(ctx, fx2, fy2, Math.max(1.6, rk*0.05)); ctx.fill();
      }
    };
    drawClawArm(tx - rk*0.88, ty - rk*0.28, x - rk*1.42, y + rk*0.3 + bob*0.6, -1);
    drawClawArm(tx + rk*0.9, ty - rk*0.3,
                x + rk*(1.1 + clawK*0.52), y + rk*(0.02 - clawK*0.2) + bob*0.6, 1);
    if (clawK){ /* 爪击挥痕 */
      ctx.strokeStyle = "rgba(226,232,240,.9)"; ctx.lineWidth = Math.max(2.2, rk*0.09);
      ctx.shadowColor = "#e2e8f0"; ctx.shadowBlur = 10;
      for (var wi3=-1; wi3<=1; wi3++){
        ctx.beginPath();
        ctx.arc(x + rk*0.98, y + wi3*rk*0.3, rk*0.64, -0.7 + wi3*0.22, 0.55 + wi3*0.22);
        ctx.stroke();
      }
      ctx.shadowBlur = 0;
    }
    /* 头后骨刺（替代头发的白色尖刺） */
    ctx.fillStyle = "#e8edf4";
    [[-0.42,-0.5,-0.95,-0.95],[-0.18,-0.66,-0.42,-1.2],[0.12,-0.68,0.08,-1.24],[0.4,-0.54,0.72,-1.02],[0.52,-0.2,1.0,-0.42],[-0.54,-0.16,-1.02,-0.34]].forEach(function(sp){
      ctx.beginPath();
      ctx.moveTo(gx2 + sp[0]*rk, gy2 + sp[1]*rk);
      ctx.lineTo(gx2 + sp[2]*rk, gy2 + sp[3]*rk);
      ctx.lineTo(gx2 + (sp[0] + 0.22)*rk, gy2 + (sp[1] + 0.18)*rk);
      ctx.closePath(); ctx.fill();
    });
    /* 头：白色怪兽头颅，宽下颌 */
    var headGrad = ctx.createRadialGradient(gx2 - rk*0.14, gy2 - rk*0.22, rk*0.08, gx2, gy2, rk*0.66);
    headGrad.addColorStop(0, "#ffffff");
    headGrad.addColorStop(1, "#c9d4e3");
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.moveTo(gx2 - rk*0.4, gy2 - rk*0.42);
    ctx.quadraticCurveTo(gx2 - rk*0.52, gy2 + rk*0.05, gx2 - rk*0.46, gy2 + rk*0.38);
    ctx.quadraticCurveTo(gx2 - rk*0.3, gy2 + rk*0.62, gx2, gy2 + rk*0.64);
    ctx.quadraticCurveTo(gx2 + rk*0.32, gy2 + rk*0.62, gx2 + rk*0.47, gy2 + rk*0.36);
    ctx.quadraticCurveTo(gx2 + rk*0.53, gy2 + rk*0.02, gx2 + rk*0.4, gy2 - rk*0.44);
    ctx.quadraticCurveTo(gx2, gy2 - rk*0.72, gx2 - rk*0.4, gy2 - rk*0.42);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(100,116,139,.6)"; ctx.lineWidth = Math.max(1.3, rk*0.04); ctx.stroke();
    /* 独眼：额头正中一只大眼，眉骨压低 */
    ctx.strokeStyle = "#475569"; ctx.lineWidth = Math.max(2.4, rk*0.09); ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(gx2 - rk*0.3, gy2 - rk*0.34);
    ctx.quadraticCurveTo(gx2, gy2 - rk*0.46, gx2 + rk*0.3, gy2 - rk*0.34);
    ctx.stroke();
    ctx.fillStyle = "#0f172a";
    ctx.beginPath(); ctx.ellipse(gx2 + lookX, gy2 - rk*0.12, rk*0.17, rk*0.21, 0, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = "#be123c";
    circle(ctx, gx2 + lookX, gy2 - rk*0.1, rk*0.095); ctx.fill();
    ctx.fillStyle = "#0f172a";
    circle(ctx, gx2 + lookX, gy2 - rk*0.1, rk*0.045); ctx.fill();
    ctx.fillStyle = "#ffffff";
    circle(ctx, gx2 + lookX - rk*0.035, gy2 - rk*0.17, rk*0.032); ctx.fill();
    /* 利齿大口：宽嘴上下两排尖牙 */
    var mx = gx2 + lookX*0.5, my = gy2 + rk*0.34;
    ctx.fillStyle = "#2a0a12";
    ctx.beginPath(); ctx.ellipse(mx, my, rk*0.34, rk*0.17, 0, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = "#ffffff";
    for (var ti2=0; ti2<6; ti2++){
      var txo = (ti2 - 2.5) * rk*0.105;
      ctx.beginPath(); /* 上排牙向下 */
      ctx.moveTo(mx + txo - rk*0.045, my - rk*0.13);
      ctx.lineTo(mx + txo + rk*0.045, my - rk*0.13);
      ctx.lineTo(mx + txo, my + rk*0.02);
      ctx.closePath(); ctx.fill();
      ctx.beginPath(); /* 下排牙向上（错位） */
      ctx.moveTo(mx + txo - rk*0.04 + rk*0.05, my + rk*0.14);
      ctx.lineTo(mx + txo + rk*0.04 + rk*0.05, my + rk*0.14);
      ctx.lineTo(mx + txo + rk*0.05, my + rk*0.0);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  if (b.type === "jogo"){
    var jg = ctx.createRadialGradient(x,y,r*0.6,x,y,r*1.75);
    jg.addColorStop(0,"rgba(249,115,22,.4)"); jg.addColorStop(1,"rgba(249,115,22,0)");
    circle(ctx,x,y,r*1.75); ctx.fillStyle=jg; ctx.fill();
  }
  /* 头发（球身后层） */
  if (b.type === "gojo" || b.type === "gojoShinjuku") spikeHair(ctx,x,y,r,"#ffffff",null,7,r*0.42);
  if (b.type === "sukuna" || b.type === "sukunaTrue") spikeHair(ctx,x,y,r,"#f9a8c9",null,7,r*0.4);
  if (b.type === "sukunaTen") spikeHair(ctx,x,y,r,"#14100f",null,7,r*0.4); /* 十影：普通宿球模型，头发改黑色 */
  if (b.type === "naoya") spikeHair(ctx,x,y,r,"#f6c945","#1f2937",7,r*0.4);
  if (b.type === "geto"){
    ctx.fillStyle = "#17141f";
    circle(ctx, x, y - r*1.02, r*0.34); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x - r*0.82, y - r*0.7);
    ctx.quadraticCurveTo(x - r*1.12, y + r*0.1, x - r*0.98, y + r*0.85);
    ctx.quadraticCurveTo(x - r*0.78, y + r*0.4, x - r*0.66, y - r*0.55);
    ctx.closePath(); ctx.fill();
  }
  if (b.type === "kashimo") spikeHair(ctx,x,y,r,"#e5e7eb","#facc15",7,r*0.46);
  if (b.type === "megumi") spikeHair(ctx,x,y,r,"#0b1020",null,9,r*0.52); /* 黑色海胆尖发 */
  if (b.type === "uro"){
    ctx.fillStyle = "#f472b6";
    ctx.beginPath();
    ctx.arc(x, y - r*0.14, r*0.99, Math.PI*1.03, Math.PI*1.97);
    ctx.quadraticCurveTo(x + r*0.45, y - r*0.55, x, y - r*0.5);
    ctx.quadraticCurveTo(x - r*0.5, y - r*0.6, x - r*0.97, y - r*0.24);
    ctx.closePath(); ctx.fill();
  }
  if (b.type === "yuta") spikeHair(ctx,x,y,r,"#1f2937",null,7,r*0.34); /* 黑色短发 */
  if (b.type === "choso"){
    /* 黑色双丸子头 */
    ctx.fillStyle = "#14100f";
    [-1,1].forEach(function(sd){
      circle(ctx, x + sd*r*0.8, y - r*0.92, r*0.37); ctx.fill();
      ctx.strokeStyle = "rgba(220,38,38,.75)"; ctx.lineWidth = Math.max(2, r*0.07);
      ctx.beginPath(); ctx.arc(x + sd*r*0.8, y - r*0.92, r*0.37, Math.PI*0.15, Math.PI*0.85); ctx.stroke();
    });
    ctx.beginPath();
    ctx.arc(x, y - r*0.14, r*0.99, Math.PI*1.05, Math.PI*1.95);
    ctx.quadraticCurveTo(x, y - r*0.58, x - r*0.97, y - r*0.28);
    ctx.closePath(); ctx.fill();
  }
  if (b.type === "toji"){
    ctx.fillStyle = "#14100d";
    ctx.beginPath();
    ctx.arc(x, y - r*0.14, r*0.99, Math.PI*1.04, Math.PI*1.96);
    ctx.quadraticCurveTo(x + r*0.55, y - r*0.5, x + r*0.3, y - r*0.42);
    ctx.quadraticCurveTo(x, y - r*0.58, x - r*0.35, y - r*0.44);
    ctx.quadraticCurveTo(x - r*0.7, y - r*0.52, x - r*0.97, y - r*0.26);
    ctx.closePath(); ctx.fill();
  }
  if (b.type === "hakari"){
    ctx.fillStyle = "#1b1035";
    ctx.beginPath();
    ctx.arc(x, y - r*0.16, r*1.0, Math.PI*1.05, Math.PI*1.95);
    ctx.quadraticCurveTo(x + r*0.5, y - r*0.95, x + r*0.95, y - r*0.55);
    ctx.quadraticCurveTo(x + r*0.3, y - r*0.62, x - r*0.95, y - r*0.3);
    ctx.closePath(); ctx.fill();
  }
  if (b.type === "mahito"){
    ctx.fillStyle = "#7d92ab";
    ctx.beginPath();
    ctx.arc(x, y-r*0.12, r*0.98, Math.PI*1.02, Math.PI*1.98);
    ctx.quadraticCurveTo(x, y-r*0.52, x-r*0.96, y-r*0.28);
    ctx.closePath(); ctx.fill();
  }
  if (b.type === "yuji") spikeHair(ctx,x,y,r,"#f9a8c9",null,7,r*0.4); /* 与宿球一致的粉色短发 */
  if (b.type === "ishigori"){
    /* 黑色飞机头：高高向后扫起 */
    ctx.fillStyle = "#111827";
    ctx.beginPath();
    ctx.moveTo(x - r*0.95, y - r*0.35);
    ctx.quadraticCurveTo(x - r*1.02, y - r*1.25, x - r*0.25, y - r*1.5);
    ctx.quadraticCurveTo(x + r*0.75, y - r*1.62, x + r*1.0, y - r*1.05);
    ctx.quadraticCurveTo(x + r*0.72, y - r*0.78, x + r*0.55, y - r*0.55);
    ctx.quadraticCurveTo(x, y - r*0.78, x - r*0.6, y - r*0.6);
    ctx.quadraticCurveTo(x - r*0.88, y - r*0.5, x - r*0.95, y - r*0.35);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.18)";
    ctx.beginPath();
    ctx.moveTo(x - r*0.7, y - r*1.05);
    ctx.quadraticCurveTo(x, y - r*1.42, x + r*0.72, y - r*1.18);
    ctx.quadraticCurveTo(x, y - r*1.22, x - r*0.7, y - r*0.88);
    ctx.closePath(); ctx.fill();
  }
  if (b.type === "jogo"){
    /* 头顶火山口：锥形山体 + 熔岩火山口 */
    ctx.fillStyle = "#451a12";
    ctx.beginPath();
    ctx.moveTo(x - r*0.78, y - r*0.62);
    ctx.lineTo(x - r*0.42, y - r*1.38);
    ctx.lineTo(x + r*0.42, y - r*1.38);
    ctx.lineTo(x + r*0.78, y - r*0.62);
    ctx.quadraticCurveTo(x, y - r*0.42, x - r*0.78, y - r*0.62);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(249,115,22,.85)"; ctx.lineWidth = Math.max(2, r*0.06); ctx.lineCap = "round";
    [[-0.3,-1.3,-0.42,-0.8],[0.05,-1.32,0.0,-0.85],[0.34,-1.3,0.48,-0.82]].forEach(function(ln){
      ctx.beginPath();
      ctx.moveTo(x + ln[0]*r, y + ln[1]*r);
      ctx.lineTo(x + ln[2]*r, y + ln[3]*r);
      ctx.stroke();
    });
    var craterG = ctx.createRadialGradient(x, y - r*1.4, 1, x, y - r*1.4, r*0.46);
    craterG.addColorStop(0, "#fef3c7"); craterG.addColorStop(0.45, "#f97316"); craterG.addColorStop(1, "#991b1b");
    ctx.save();
    ctx.shadowColor = "#f97316"; ctx.shadowBlur = 14;
    ctx.beginPath(); ctx.ellipse(x, y - r*1.4, r*0.44, r*0.17, 0, 0, Math.PI*2);
    ctx.fillStyle = craterG; ctx.fill();
    ctx.restore();
  }
  if (b.type === "nobara"){
    /* 棕色短发：盖顶 + 两侧垂到下巴 */
    ctx.fillStyle = "#7c4a21";
    ctx.beginPath();
    ctx.arc(x, y - r*0.12, r*1.0, Math.PI*1.0, Math.PI*2.0);
    ctx.quadraticCurveTo(x + r*1.02, y + r*0.42, x + r*0.86, y + r*0.52);
    ctx.quadraticCurveTo(x + r*0.8, y - r*0.1, x + r*0.62, y - r*0.42);
    ctx.quadraticCurveTo(x, y - r*0.66, x - r*0.62, y - r*0.42);
    ctx.quadraticCurveTo(x - r*0.8, y - r*0.1, x - r*0.86, y + r*0.52);
    ctx.quadraticCurveTo(x - r*1.02, y + r*0.42, x - r*1.0, y - r*0.12);
    ctx.closePath(); ctx.fill();
  }
  if (b.type === "nanami"){
    /* 金色短发：侧分盖顶 */
    ctx.fillStyle = "#d9a83c";
    ctx.beginPath();
    ctx.arc(x, y - r*0.14, r*0.99, Math.PI*1.03, Math.PI*1.97);
    ctx.quadraticCurveTo(x + r*0.62, y - r*0.72, x + r*0.18, y - r*0.6);
    ctx.quadraticCurveTo(x - r*0.45, y - r*0.48, x - r*0.97, y - r*0.26);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(146,64,14,.55)"; ctx.lineWidth = Math.max(1.6, r*0.045); ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x + r*0.2, y - r*0.92);
    ctx.quadraticCurveTo(x - r*0.1, y - r*0.66, x - r*0.55, y - r*0.52);
    ctx.stroke();
  }

  if (twinRole === "maki"){
    /* 真希黑色短发：盖顶 + 两侧短鬓 */
    ctx.fillStyle = "#101613";
    ctx.beginPath();
    ctx.arc(x, y - r*0.14, r*0.99, Math.PI*1.02, Math.PI*1.98);
    ctx.quadraticCurveTo(x + r*0.55, y - r*0.52, x + r*0.25, y - r*0.44);
    ctx.quadraticCurveTo(x - r*0.2, y - r*0.6, x - r*0.6, y - r*0.46);
    ctx.quadraticCurveTo(x - r*0.9, y - r*0.4, x - r*0.97, y - r*0.2);
    ctx.closePath(); ctx.fill();
    [-1,1].forEach(function(sd){
      ctx.beginPath();
      ctx.moveTo(x + sd*r*0.92, y - r*0.42);
      ctx.quadraticCurveTo(x + sd*r*1.02, y + r*0.05, x + sd*r*0.88, y + r*0.3);
      ctx.quadraticCurveTo(x + sd*r*0.78, y - r*0.05, x + sd*r*0.76, y - r*0.4);
      ctx.closePath(); ctx.fill();
    });
  }
  if (twinRole === "mai"){
    /* 真依黑色长发：盖顶 + 两侧长垂过球身 */
    ctx.fillStyle = "#101613";
    [-1,1].forEach(function(sd){
      ctx.beginPath();
      ctx.moveTo(x + sd*r*0.55, y - r*0.85);
      ctx.quadraticCurveTo(x + sd*r*1.12, y - r*0.2, x + sd*r*1.04, y + r*1.28);
      ctx.quadraticCurveTo(x + sd*r*0.82, y + r*1.05, x + sd*r*0.8, y + r*0.35);
      ctx.quadraticCurveTo(x + sd*r*0.74, y - r*0.3, x + sd*r*0.4, y - r*0.72);
      ctx.closePath(); ctx.fill();
    });
    ctx.beginPath();
    ctx.arc(x, y - r*0.14, r*0.99, Math.PI*1.02, Math.PI*1.98);
    ctx.quadraticCurveTo(x + r*0.4, y - r*0.58, x, y - r*0.5);
    ctx.quadraticCurveTo(x - r*0.45, y - r*0.62, x - r*0.97, y - r*0.22);
    ctx.closePath(); ctx.fill();
  }

  if (b.type === "kenjaku"){
    /* 羂索：黑色长发 + 头顶发髻（夏油杰躯壳） */
    ctx.fillStyle = "#17141f";
    circle(ctx, x, y - r*1.04, r*0.32); ctx.fill();
    [-1,1].forEach(function(sd){
      ctx.beginPath();
      ctx.moveTo(x + sd*r*0.6, y - r*0.85);
      ctx.quadraticCurveTo(x + sd*r*1.12, y - r*0.1, x + sd*r*1.0, y + r*0.95);
      ctx.quadraticCurveTo(x + sd*r*0.8, y + r*0.5, x + sd*r*0.72, y - r*0.4);
      ctx.closePath(); ctx.fill();
    });
  }
  if (b.type === "yuki"){
    /* 由基球：金色长发垂到球身两侧 */
    ctx.fillStyle = "#e8b64c";
    [-1,1].forEach(function(sd){
      ctx.beginPath();
      ctx.moveTo(x + sd*r*0.5, y - r*0.9);
      ctx.quadraticCurveTo(x + sd*r*1.16, y - r*0.2, x + sd*r*1.06, y + r*1.2);
      ctx.quadraticCurveTo(x + sd*r*0.84, y + r*0.95, x + sd*r*0.8, y + r*0.3);
      ctx.quadraticCurveTo(x + sd*r*0.72, y - r*0.35, x + sd*r*0.36, y - r*0.78);
      ctx.closePath(); ctx.fill();
    });
    ctx.beginPath();
    ctx.arc(x, y - r*0.14, r*0.99, Math.PI*1.02, Math.PI*1.98);
    ctx.quadraticCurveTo(x + r*0.4, y - r*0.6, x, y - r*0.52);
    ctx.quadraticCurveTo(x - r*0.45, y - r*0.64, x - r*0.97, y - r*0.22);
    ctx.closePath(); ctx.fill();
  }
  if (b.type === "hanami"){
    /* 花御：头顶树枝角 + 小花 */
    ctx.strokeStyle = "#365314"; ctx.lineWidth = Math.max(3, r*0.14); ctx.lineCap = "round";
    [-1,1].forEach(function(sd){
      ctx.beginPath();
      ctx.moveTo(x + sd*r*0.42, y - r*0.82);
      ctx.quadraticCurveTo(x + sd*r*0.78, y - r*1.3, x + sd*r*1.02, y - r*1.52);
      ctx.stroke();
      ctx.lineWidth = Math.max(2.2, r*0.09);
      ctx.beginPath();
      ctx.moveTo(x + sd*r*0.72, y - r*1.18);
      ctx.quadraticCurveTo(x + sd*r*0.95, y - r*1.34, x + sd*r*1.22, y - r*1.3);
      ctx.stroke();
      ctx.lineWidth = Math.max(3, r*0.14);
      ctx.fillStyle = "#b91c1c";
      for (var fi=0; fi<5; fi++){
        var fa = fi * Math.PI*2/5 + t*0.6;
        circle(ctx, x + sd*r*1.02 + Math.cos(fa)*r*0.13, y - r*1.52 + Math.sin(fa)*r*0.13, r*0.11);
        ctx.fill();
      }
      ctx.fillStyle = "#fde68a";
      circle(ctx, x + sd*r*1.02, y - r*1.52, r*0.09); ctx.fill();
    });
  }
  if (b.type === "dagon"){
    /* 陀艮：章鱼触手环绕球身下半圈（觉醒后更粗更长） */
    var awakened = !!b.dagonAwakened;
    ctx.strokeStyle = awakened ? "#991b1b" : "#b91c1c";
    ctx.lineCap = "round";
    for (var ti3=0; ti3<6; ti3++){
      var ta3 = Math.PI*0.12 + ti3 * Math.PI*0.152;
      var sway3 = Math.sin(t*4 + ti3*1.7) * r*0.14;
      ctx.lineWidth = Math.max(3.4, r*(awakened ? 0.2 : 0.15));
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(ta3)*r*0.82, y + Math.sin(ta3)*r*0.82);
      ctx.quadraticCurveTo(x + Math.cos(ta3)*r*1.24 + sway3, y + Math.sin(ta3)*r*1.18,
                           x + Math.cos(ta3)*r*1.34 + sway3*1.6, y + Math.sin(ta3)*r*1.42);
      ctx.stroke();
      ctx.fillStyle = "#fecaca";
      circle(ctx, x + Math.cos(ta3)*r*1.34 + sway3*1.6, y + Math.sin(ta3)*r*1.42, r*0.07);
      ctx.fill();
    }
  }
  if (b.type === "uraume"){
    /* 里梅：白色妹妹头垂到两侧 + 一缕暗红挑染 */
    ctx.fillStyle = "#f8fafc";
    [-1,1].forEach(function(sd){
      ctx.beginPath();
      ctx.moveTo(x + sd*r*0.55, y - r*0.92);
      ctx.quadraticCurveTo(x + sd*r*1.14, y - r*0.25, x + sd*r*1.04, y + r*1.05);
      ctx.quadraticCurveTo(x + sd*r*0.82, y + r*0.8, x + sd*r*0.78, y + r*0.25);
      ctx.quadraticCurveTo(x + sd*r*0.7, y - r*0.4, x + sd*r*0.34, y - r*0.8);
      ctx.closePath(); ctx.fill();
    });
    ctx.beginPath();
    ctx.arc(x, y - r*0.14, r*0.99, Math.PI*1.02, Math.PI*1.98);
    ctx.quadraticCurveTo(x + r*0.42, y - r*0.58, x, y - r*0.5);
    ctx.quadraticCurveTo(x - r*0.45, y - r*0.62, x - r*0.97, y - r*0.22);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#991b1b"; ctx.lineWidth = Math.max(2.6, r*0.11); ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x + r*0.34, y - r*0.96);
    ctx.quadraticCurveTo(x + r*0.62, y - r*0.4, x + r*0.58, y + r*0.42);
    ctx.stroke();
  }
  if (b.type === "yorozu"){
    /* 万：黑色长发从顶部垂到两侧（平安时代女术师，纯黑长发、无挑染） */
    ctx.fillStyle = "#101014";
    [-1,1].forEach(function(sd){
      ctx.beginPath();
      ctx.moveTo(x + sd*r*0.52, y - r*0.94);
      ctx.quadraticCurveTo(x + sd*r*1.18, y - r*0.25, x + sd*r*1.06, y + r*1.3);
      ctx.quadraticCurveTo(x + sd*r*0.84, y + r*1.02, x + sd*r*0.8, y + r*0.3);
      ctx.quadraticCurveTo(x + sd*r*0.72, y - r*0.42, x + sd*r*0.32, y - r*0.82);
      ctx.closePath(); ctx.fill();
    });
    ctx.beginPath();
    ctx.arc(x, y - r*0.14, r*0.99, Math.PI*1.02, Math.PI*1.98);
    ctx.quadraticCurveTo(x + r*0.42, y - r*0.56, x, y - r*0.48);
    ctx.quadraticCurveTo(x - r*0.45, y - r*0.6, x - r*0.97, y - r*0.22);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(82,82,91,.85)"; ctx.lineWidth = Math.max(1.6, r*0.055); ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x - r*0.3, y - r*0.98);
    ctx.quadraticCurveTo(x - r*0.58, y - r*0.35, x - r*0.52, y + r*0.55);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + r*0.62, y - r*0.82);
    ctx.quadraticCurveTo(x + r*0.84, y - r*0.2, x + r*0.8, y + r*0.7);
    ctx.stroke();
  }
  if (b.type === "higuruma"){
    /* 日车球：黑色短发盖顶 */
    ctx.fillStyle = "#1c1917";
    ctx.beginPath();
    ctx.arc(x, y - r*0.14, r*0.99, Math.PI*1.03, Math.PI*1.97);
    ctx.quadraticCurveTo(x + r*0.55, y - r*0.58, x + r*0.2, y - r*0.48);
    ctx.quadraticCurveTo(x - r*0.4, y - r*0.62, x - r*0.97, y - r*0.24);
    ctx.closePath(); ctx.fill();
  }

  /* 本体纯色（真希深绿 / 真依浅绿） */
  circle(ctx,x,y,r);
  ctx.fillStyle = twinRole === "mai" ? "#86efac" : (twinRole === "maki" ? "#166534" : def.color);
  ctx.fill();
  /* 轻微体积感（不抢纯色） */
  var g = ctx.createRadialGradient(x-r*0.38, y-r*0.42, r*0.12, x, y, r*1.08);
  g.addColorStop(0,"rgba(255,255,255,.34)");
  g.addColorStop(0.55,"rgba(255,255,255,0)");
  g.addColorStop(1,"rgba(0,0,0,.20)");
  circle(ctx,x,y,r); ctx.fillStyle=g; ctx.fill();

  ctx.save();
  circle(ctx,x,y,r); ctx.clip();
  if (b.type === "gojo"){
    /* 黑眼罩横在上部，避开球心数字 */
    ctx.fillStyle = "#111827";
    ctx.fillRect(x-r, y-r*0.62, r*2, r*0.36);
    ctx.fillStyle = "rgba(255,255,255,.16)";
    ctx.fillRect(x-r, y-r*0.62, r*2, r*0.07);
  }
  if (b.type === "gojoShinjuku"){
    /* 眼罩解开：一双六眼（蓝眼睛，只画眼睛不画脸）+ 下半圈深色高领纹 */
    [-1,1].forEach(function(sd){
      var ex = x + sd*r*0.38, ey = y - r*0.42;
      ctx.save();
      ctx.shadowColor = "#38bdf8"; ctx.shadowBlur = 12;
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath(); ctx.ellipse(ex, ey, r*0.24, r*0.17, 0, 0, Math.PI*2); ctx.fill();
      ctx.shadowBlur = 0;
      var iris = ctx.createRadialGradient(ex, ey, 1, ex, ey, r*0.15);
      iris.addColorStop(0, "#e0f2fe"); iris.addColorStop(0.45, "#38bdf8"); iris.addColorStop(1, "#1d4ed8");
      circle(ctx, ex, ey, r*0.145); ctx.fillStyle = iris; ctx.fill();
      ctx.fillStyle = "#082f49";
      circle(ctx, ex, ey, r*0.055); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,.95)";
      circle(ctx, ex + r*0.05, ey - r*0.06, r*0.04); ctx.fill();
      circle(ctx, ex - r*0.06, ey + r*0.05, r*0.025); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = "rgba(30,41,59,.85)"; ctx.lineWidth = Math.max(1.8, r*0.05); ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(ex - r*0.24, ey - r*0.1);
      ctx.quadraticCurveTo(ex, ey - r*0.26, ex + r*0.24, ey - r*0.1);
      ctx.stroke();
    });
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(x-r, y+r*0.58, r*2, r*0.44);
    ctx.fillStyle = "rgba(129,140,248,.85)";
    ctx.fillRect(x-r, y+r*0.58, r*2, r*0.07);
  }
  if (b.type === "sukunaTrue"){
    /* 两张脸纹路：左右两组黑色咒纹（不画五官） */
    ctx.strokeStyle = "#1f2937"; ctx.lineCap = "round";
    [-1,1].forEach(function(sd){
      ctx.lineWidth = r*0.09;
      ctx.beginPath();
      ctx.arc(x + sd*r*0.98, y - r*0.3, r*0.36, sd>0?Math.PI*0.55:Math.PI*-0.45, sd>0?Math.PI*1.45:Math.PI*0.45, sd<0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + sd*r*0.88, y + r*0.12);
      ctx.quadraticCurveTo(x + sd*r*0.6, y + r*0.3, x + sd*r*0.82, y + r*0.52);
      ctx.stroke();
      ctx.lineWidth = r*0.06;
      ctx.beginPath();
      ctx.moveTo(x + sd*r*0.55, y - r*0.72);
      ctx.quadraticCurveTo(x + sd*r*0.78, y - r*0.5, x + sd*r*0.6, y - r*0.28);
      ctx.stroke();
      ctx.fillStyle = "#1f2937";
      circle(ctx, x + sd*r*0.7, y - r*0.62, r*0.07); ctx.fill();
      circle(ctx, x + sd*r*0.86, y - r*0.08, r*0.055); ctx.fill();
    });
    /* 腹部一张嘴纹路（球心血量数字下方） */
    ctx.save();
    ctx.strokeStyle = "#431407"; ctx.lineWidth = Math.max(2.4, r*0.1); ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x - r*0.42, y + r*0.62);
    ctx.quadraticCurveTo(x, y + r*0.86, x + r*0.42, y + r*0.62);
    ctx.stroke();
    ctx.fillStyle = "#fff7ed";
    for (var tth=-2; tth<=2; tth++){
      var ttx = x + tth*r*0.17, tty = y + r*(0.72 - Math.abs(tth)*0.025);
      ctx.beginPath();
      ctx.moveTo(ttx - r*0.055, tty);
      ctx.lineTo(ttx + r*0.055, tty);
      ctx.lineTo(ttx, tty + r*0.13);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  if (twinRole === "maki" && !b.twinAwakened){
    /* 眼镜片（无表情，只画镜框）；天与咒缚后眼镜摘掉，不再画 */
    ctx.strokeStyle = "#0f172a"; ctx.lineWidth = Math.max(2, r*0.09); ctx.lineCap = "round";
    [-1,1].forEach(function(sd){
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x + sd*r*0.42 - r*0.3, y - r*0.42, r*0.6, r*0.44, r*0.14);
      else ctx.rect(x + sd*r*0.42 - r*0.3, y - r*0.42, r*0.6, r*0.44);
      ctx.fillStyle = "rgba(186,230,253,.28)"; ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + sd*r*0.72, y - r*0.3); ctx.lineTo(x + sd*r*1.0, y - r*0.38); ctx.stroke();
    });
    ctx.beginPath(); ctx.moveTo(x - r*0.12, y - r*0.3); ctx.lineTo(x + r*0.12, y - r*0.3); ctx.stroke();
  }
  if (twinRole === "maki" && b.twinAwakened){
    /* 天与咒缚形象：眼镜摘掉，身上几道红褐色伤疤（不要太多，避开球心数字） */
    ctx.strokeStyle = "#8a3b2a"; ctx.lineCap = "round";
    ctx.lineWidth = Math.max(2, r*0.075);
    ctx.beginPath(); /* 左上斜疤 */
    ctx.moveTo(x - r*0.78, y - r*0.42); ctx.lineTo(x - r*0.42, y - r*0.12); ctx.stroke();
    ctx.lineWidth = Math.max(1.7, r*0.06);
    ctx.beginPath(); /* 右侧短疤 */
    ctx.moveTo(x + r*0.58, y - r*0.5); ctx.lineTo(x + r*0.86, y - r*0.2); ctx.stroke();
    ctx.beginPath(); /* 左下短疤 */
    ctx.moveTo(x - r*0.72, y + r*0.42); ctx.lineTo(x - r*0.44, y + r*0.62); ctx.stroke();
    ctx.strokeStyle = "rgba(138,59,42,.75)"; ctx.lineWidth = Math.max(1.4, r*0.045);
    ctx.beginPath(); /* 右下小疤 */
    ctx.moveTo(x + r*0.52, y + r*0.58); ctx.lineTo(x + r*0.78, y + r*0.42); ctx.stroke();
  }
  if (twinRole === "mai"){
    /* 绿色发夹 */
    ctx.strokeStyle = "#16a34a"; ctx.lineWidth = Math.max(2.4, r*0.11); ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x + r*0.42, y - r*0.72); ctx.lineTo(x + r*0.72, y - r*0.5); ctx.stroke();
    ctx.fillStyle = "#4ade80"; circle(ctx, x + r*0.74, y - r*0.48, r*0.09); ctx.fill();
  }
  if (b.type === "sukuna" || b.type === "sukunaTen"){
    /* 两侧黑色花纹（十影同普通宿球） */
    ctx.strokeStyle = "#1f2937"; ctx.lineWidth = r*0.1; ctx.lineCap = "round";
    [-1,1].forEach(function(s){
      ctx.beginPath();
      ctx.arc(x + s*r*0.98, y - r*0.18, r*0.34, s>0?Math.PI*0.55:Math.PI*-0.45, s>0?Math.PI*1.45:Math.PI*0.45, s<0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + s*r*0.86, y + r*0.34);
      ctx.quadraticCurveTo(x + s*r*0.62, y + r*0.5, x + s*r*0.8, y + r*0.72);
      ctx.stroke();
      ctx.fillStyle = "#1f2937";
      circle(ctx, x + s*r*0.72, y - r*0.52, r*0.075); ctx.fill();
    });
  }
  if (b.type === "naoya"){
    /* 金发盖顶 */
    ctx.fillStyle = "#f6c945";
    ctx.beginPath();
    ctx.arc(x, y-r*0.1, r*0.99, Math.PI*1.04, Math.PI*1.96);
    ctx.quadraticCurveTo(x+r*0.4, y-r*0.62, x, y-r*0.56);
    ctx.quadraticCurveTo(x-r*0.45, y-r*0.66, x-r*0.97, y-r*0.24);
    ctx.closePath(); ctx.fill();
  }
  if (b.type === "mahito"){
    /* 缝合线避开球心 */
    ctx.strokeStyle = "#334155"; ctx.lineWidth = r*0.055; ctx.lineCap="round";
    function stitch(x1,y1,x2,y2){
      ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke();
      var n=4;
      for (var i=1;i<n;i++){
        var px=x1+(x2-x1)*i/n, py=y1+(y2-y1)*i/n;
        var ang=Math.atan2(y2-y1,x2-x1)+Math.PI/2;
        ctx.beginPath();
        ctx.moveTo(px-Math.cos(ang)*r*0.09, py-Math.sin(ang)*r*0.09);
        ctx.lineTo(px+Math.cos(ang)*r*0.09, py+Math.sin(ang)*r*0.09);
        ctx.stroke();
      }
    }
    stitch(x-r*0.92, y-r*0.3, x-r*0.55, y+r*0.62);
    stitch(x+r*0.92, y-r*0.42, x+r*0.58, y+r*0.5);
    stitch(x-r*0.5, y+r*0.82, x+r*0.55, y+r*0.78);
  }
  if (b.type === "geto"){
    ctx.fillStyle = "#241f14";
    ctx.fillRect(x-r, y+r*0.45, r*2, r*0.58);
    ctx.strokeStyle = "#b45309"; ctx.lineWidth = r*0.07;
    for (var gi=-3; gi<=3; gi++){
      ctx.beginPath();
      ctx.moveTo(x + gi*r*0.34 - r*0.2, y + r*1.02);
      ctx.lineTo(x + gi*r*0.34 + r*0.2, y + r*0.45);
      ctx.stroke();
    }
    ctx.fillStyle = "#0f0d16";
    ctx.beginPath();
    ctx.arc(x, y - r*0.14, r*0.99, Math.PI*1.06, Math.PI*1.94);
    ctx.quadraticCurveTo(x, y - r*0.55, x - r*0.96, y - r*0.26);
    ctx.closePath(); ctx.fill();
  }
  if (b.type === "hakari"){
    ctx.fillStyle = "#170b33";
    ctx.fillRect(x-r, y+r*0.5, r*2, r*0.52);
    ctx.strokeStyle = "#fbbf24"; ctx.lineWidth = r*0.06;
    for (var hi2=-3; hi2<=3; hi2++){ circle(ctx, x + hi2*r*0.3, y + r*0.74, r*0.11); ctx.stroke(); }
  }
  if (b.type === "toji"){
    /* 疤痕斜过右上侧，避开球心数字 */
    ctx.strokeStyle = "#9a3412"; ctx.lineWidth = r*0.075; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x + r*0.3, y - r*0.78);
    ctx.lineTo(x + r*0.88, y - r*0.12);
    ctx.stroke();
    ctx.lineWidth = r*0.045;
    for (var si2=1; si2<=3; si2++){
      var spx = x + r*0.3 + (r*0.58)*si2/4, spy = y - r*0.78 + (r*0.66)*si2/4;
      ctx.beginPath();
      ctx.moveTo(spx - r*0.07, spy + r*0.06);
      ctx.lineTo(spx + r*0.07, spy - r*0.06);
      ctx.stroke();
    }
    /* 下半圈深色腰带纹 */
    ctx.fillStyle = "#23201c";
    ctx.fillRect(x-r, y+r*0.52, r*2, r*0.5);
    ctx.fillStyle = "#57534e";
    ctx.fillRect(x-r, y+r*0.52, r*2, r*0.09);
    ctx.strokeStyle = "#d6c48f"; ctx.lineWidth = r*0.06;
    ctx.strokeRect(x - r*0.2, y + r*0.64, r*0.4, r*0.28);
  }
  if (b.type === "kashimo"){
    ctx.fillStyle = "#93c5fd";
    ctx.fillRect(x-r, y+r*0.58, r*2, r*0.44);
    /* 侧边闪电纹，避开球心 */
    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    var lx = x + r*0.62, ly = y - r*0.55;
    ctx.moveTo(lx + r*0.14, ly);
    ctx.lineTo(lx - r*0.16, ly + r*0.42);
    ctx.lineTo(lx + r*0.02, ly + r*0.42);
    ctx.lineTo(lx - r*0.14, ly + r*0.85);
    ctx.lineTo(lx + r*0.26, ly + r*0.34);
    ctx.lineTo(lx + r*0.08, ly + r*0.34);
    ctx.closePath(); ctx.fill();
  }
  if (b.type === "choso"){
    /* 上部黑色横纹，避开球心数字 */
    ctx.fillStyle = "#14100f";
    ctx.fillRect(x-r, y-r*0.58, r*2, r*0.24);
    /* 下半圈暗红血纹：血滴垂纹 */
    for (var bdi=-3; bdi<=3; bdi++){
      var bdx = x + bdi*r*0.3, bdh = r*(0.42 + ((bdi+3)%2)*0.2);
      ctx.fillStyle = bdi % 2 ? "#991b1b" : "#7f1d1d";
      ctx.beginPath();
      ctx.moveTo(bdx - r*0.11, y + r*1.02);
      ctx.lineTo(bdx - r*0.11, y + r*1.02 - bdh);
      ctx.quadraticCurveTo(bdx, y + r*1.02 - bdh - r*0.18, bdx + r*0.11, y + r*1.02 - bdh);
      ctx.lineTo(bdx + r*0.11, y + r*1.02);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = "rgba(153,27,27,.9)";
    ctx.fillRect(x-r, y+r*0.88, r*2, r*0.14);
  }
  if (b.type === "megumi"){
    /* 下半圈影子波纹 */
    for (var swi=0; swi<3; swi++){
      ctx.strokeStyle = swi % 2 ? "rgba(129,140,248,.85)" : "rgba(5,8,20,.95)";
      ctx.lineWidth = r*0.11; ctx.lineCap = "round";
      ctx.beginPath();
      for (var swx=-10; swx<=10; swx++){
        var px2 = x + swx*r*0.11;
        var py2 = y + r*(0.52 + swi*0.2) + Math.sin(swx*0.9 + swi*1.7 + t*2.2)*r*0.055;
        if (swx === -10) ctx.moveTo(px2, py2); else ctx.lineTo(px2, py2);
      }
      ctx.stroke();
    }
    /* 高领影纹上缘 */
    ctx.fillStyle = "rgba(5,8,20,.9)";
    ctx.fillRect(x-r, y+r*0.38, r*2, r*0.1);
  }
  if (b.type === "uro"){
    /* 下半圈云纹 */
    ctx.fillStyle = "rgba(255,255,255,.92)";
    [[-0.62,0.68,0.34],[-0.18,0.8,0.42],[0.3,0.74,0.38],[0.72,0.84,0.3],
     [-0.4,0.48,0.26],[0.08,0.54,0.3],[0.55,0.5,0.24]].forEach(function(cl){
      ctx.beginPath();
      ctx.ellipse(x + cl[0]*r, y + cl[1]*r, cl[2]*r, cl[2]*r*0.55, 0, 0, Math.PI*2);
      ctx.fill();
    });
    ctx.strokeStyle = "rgba(14,165,233,.55)"; ctx.lineWidth = r*0.045;
    [[-0.18,0.8,0.42],[0.3,0.74,0.38]].forEach(function(cl){
      ctx.beginPath();
      ctx.ellipse(x + cl[0]*r, y + cl[1]*r, cl[2]*r*0.72, cl[2]*r*0.36, 0, Math.PI*0.15, Math.PI*0.85);
      ctx.stroke();
    });
  }
  if (b.type === "yuta"){
    /* 下半圈白色制服纹：浅灰下摆 + 深色领口 */
    ctx.fillStyle = "#dbe4f0";
    ctx.fillRect(x-r, y+r*0.5, r*2, r*0.52);
    ctx.fillStyle = "#1f2937";
    ctx.fillRect(x - r*0.07, y + r*0.5, r*0.14, r*0.52); /* 制服门襟 */
    ctx.fillRect(x - r, y + r*0.5, r*2, r*0.09); /* 领口横带 */
    ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = r*0.05;
    ctx.beginPath(); ctx.moveTo(x-r, y+r*0.86); ctx.lineTo(x+r, y+r*0.86); ctx.stroke();
    ctx.fillStyle = "#b45309";
    circle(ctx, x - r*0.55, y + r*0.68, r*0.07); ctx.fill();
    circle(ctx, x + r*0.55, y + r*0.68, r*0.07); ctx.fill();
  }
  if (b.type === "yuji"){
    /* 下半圈深蓝连帽衫纹 + 帽绳（无宿球花纹），侧边小疤痕 */
    ctx.fillStyle = "#1e3a5f";
    ctx.fillRect(x-r, y+r*0.44, r*2, r*0.58);
    ctx.fillStyle = "#16293f";
    ctx.fillRect(x-r, y+r*0.44, r*2, r*0.1);
    ctx.strokeStyle = "#e2e8f0"; ctx.lineWidth = Math.max(2, r*0.06); ctx.lineCap = "round";
    [-1,1].forEach(function(sd){
      ctx.beginPath();
      ctx.moveTo(x + sd*r*0.22, y + r*0.5);
      ctx.quadraticCurveTo(x + sd*r*0.3, y + r*0.72, x + sd*r*0.24, y + r*0.88);
      ctx.stroke();
      ctx.fillStyle = "#e2e8f0";
      circle(ctx, x + sd*r*0.24, y + r*0.9, r*0.055); ctx.fill();
    });
    ctx.strokeStyle = "#9a3412"; ctx.lineWidth = Math.max(2, r*0.06);
    ctx.beginPath();
    ctx.moveTo(x - r*0.84, y - r*0.05);
    ctx.lineTo(x - r*0.66, y + r*0.22);
    ctx.stroke();
  }
  if (b.type === "ishigori"){
    /* 墨镜片横在上部，下半圈花岗岩纹 */
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(x-r, y-r*0.58, r*2, r*0.32);
    ctx.fillStyle = "rgba(255,255,255,.35)";
    ctx.beginPath();
    ctx.moveTo(x - r*0.55, y - r*0.58); ctx.lineTo(x - r*0.2, y - r*0.58);
    ctx.lineTo(x - r*0.42, y - r*0.26); ctx.lineTo(x - r*0.72, y - r*0.26);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + r*0.25, y - r*0.58); ctx.lineTo(x + r*0.52, y - r*0.58);
    ctx.lineTo(x + r*0.3, y - r*0.26); ctx.lineTo(x + r*0.06, y - r*0.26);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#374151";
    ctx.fillRect(x-r, y+r*0.48, r*2, r*0.54);
    [[-0.7,0.62],[-0.35,0.8],[-0.05,0.6],[0.3,0.78],[0.65,0.62],[-0.55,0.92],[0.1,0.92],[0.55,0.9]].forEach(function(sp, i){
      ctx.fillStyle = i % 2 ? "#d1d5db" : "#111827";
      circle(ctx, x + sp[0]*r, y + sp[1]*r, r*0.055); ctx.fill();
    });
    ctx.strokeStyle = "rgba(17,24,39,.8)"; ctx.lineWidth = Math.max(1.8, r*0.05); ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x - r*0.85, y + r*0.7); ctx.lineTo(x - r*0.3, y + r*0.62);
    ctx.lineTo(x + r*0.25, y + r*0.72); ctx.lineTo(x + r*0.85, y + r*0.64);
    ctx.stroke();
  }
  if (b.type === "jogo"){
    /* 一只大眼睛（上部，避开球心数字）+ 下半圈熔岩裂纹 */
    ctx.fillStyle = "#fef3c7";
    ctx.beginPath(); ctx.ellipse(x, y - r*0.42, r*0.4, r*0.3, 0, 0, Math.PI*2); ctx.fill();
    ctx.strokeStyle = "#451a12"; ctx.lineWidth = Math.max(2, r*0.06); ctx.stroke();
    var irisG = ctx.createRadialGradient(x, y - r*0.42, 1, x, y - r*0.42, r*0.2);
    irisG.addColorStop(0, "#fbbf24"); irisG.addColorStop(1, "#b45309");
    circle(ctx, x, y - r*0.42, r*0.19); ctx.fillStyle = irisG; ctx.fill();
    ctx.fillStyle = "#1c0a06";
    circle(ctx, x, y - r*0.42, r*0.09); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.9)";
    circle(ctx, x + r*0.07, y - r*0.5, r*0.045); ctx.fill();
    ctx.strokeStyle = "#f97316"; ctx.lineWidth = Math.max(2.2, r*0.07); ctx.lineCap = "round";
    ctx.shadowColor = "#f97316"; ctx.shadowBlur = 7;
    [[-0.85,0.55,-0.45,0.72,-0.6,0.95],[-0.2,0.62,0.05,0.8,-0.08,1.0],[0.45,0.6,0.7,0.78,0.55,0.98]].forEach(function(cr){
      ctx.beginPath();
      ctx.moveTo(x + cr[0]*r, y + cr[1]*r);
      ctx.lineTo(x + cr[2]*r, y + cr[3]*r);
      ctx.lineTo(x + cr[4]*r, y + cr[5]*r);
      ctx.stroke();
    });
    ctx.shadowBlur = 0;
  }
  if (b.type === "nobara"){
    /* 下半圈深色短裙纹 + 发夹 */
    ctx.fillStyle = "#292524";
    ctx.fillRect(x-r, y+r*0.5, r*2, r*0.52);
    ctx.strokeStyle = "rgba(214,169,79,.75)"; ctx.lineWidth = Math.max(1.8, r*0.05);
    for (var pli=-3; pli<=3; pli++){
      ctx.beginPath();
      ctx.moveTo(x + pli*r*0.26, y + r*0.52);
      ctx.lineTo(x + pli*r*0.34, y + r*1.0);
      ctx.stroke();
    }
    ctx.strokeStyle = "#fbbf24"; ctx.lineWidth = Math.max(2.4, r*0.08); ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x + r*0.52, y - r*0.78);
    ctx.lineTo(x + r*0.78, y - r*0.62);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + r*0.58, y - r*0.66);
    ctx.lineTo(x + r*0.84, y - r*0.5);
    ctx.stroke();
  }
  if (b.type === "nanami"){
    /* 眼镜片（上部）+ 下半圈西装领带纹 */
    ctx.fillStyle = "rgba(255,255,255,.2)";
    ctx.strokeStyle = "#292524"; ctx.lineWidth = Math.max(2.2, r*0.07);
    [-1,1].forEach(function(sd){
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x + sd*r*0.42 - r*0.3, y - r*0.66, r*0.6, r*0.42, r*0.1);
      else ctx.rect(x + sd*r*0.42 - r*0.3, y - r*0.66, r*0.6, r*0.42);
      ctx.fill(); ctx.stroke();
    });
    ctx.beginPath();
    ctx.moveTo(x - r*0.12, y - r*0.5); ctx.lineTo(x + r*0.12, y - r*0.5);
    ctx.stroke();
    ctx.fillStyle = "#1f2a3d";
    ctx.fillRect(x-r, y+r*0.46, r*2, r*0.56);
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.moveTo(x - r*0.3, y + r*0.46); ctx.lineTo(x + r*0.3, y + r*0.46);
    ctx.lineTo(x, y + r*0.82);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#7f1d1d";
    ctx.beginPath();
    ctx.moveTo(x - r*0.09, y + r*0.48); ctx.lineTo(x + r*0.09, y + r*0.48);
    ctx.lineTo(x + r*0.06, y + r*0.86); ctx.lineTo(x, y + r*0.98); ctx.lineTo(x - r*0.06, y + r*0.86);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#fbbf24";
    circle(ctx, x - r*0.62, y + r*0.66, r*0.05); ctx.fill();
    circle(ctx, x + r*0.62, y + r*0.66, r*0.05); ctx.fill();
  }
  if (b.type === "kenjaku"){
    /* 额头缝合线（脑花）+ 紫黑袈裟下摆 */
    ctx.strokeStyle = "#e9d5ff"; ctx.lineWidth = Math.max(2.2, r*0.07); ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x - r*0.92, y - r*0.52);
    ctx.quadraticCurveTo(x, y - r*0.66, x + r*0.92, y - r*0.52);
    ctx.stroke();
    ctx.lineWidth = Math.max(1.8, r*0.05);
    for (var ki=-3; ki<=3; ki++){
      ctx.beginPath();
      ctx.moveTo(x + ki*r*0.24, y - r*0.68 + Math.abs(ki)*r*0.02);
      ctx.lineTo(x + ki*r*0.24, y - r*0.5 + Math.abs(ki)*r*0.02);
      ctx.stroke();
    }
    ctx.fillStyle = "#241a33";
    ctx.fillRect(x-r, y+r*0.48, r*2, r*0.54);
    ctx.strokeStyle = "#a855f7"; ctx.lineWidth = r*0.06;
    ctx.beginPath(); ctx.moveTo(x-r, y+r*0.48); ctx.lineTo(x+r, y+r*0.48); ctx.stroke();
  }
  if (b.type === "yuki"){
    /* 黑色露脐上衣纹 + 金色腰带 */
    ctx.fillStyle = "#1f2937";
    ctx.fillRect(x-r, y+r*0.34, r*2, r*0.3);
    ctx.fillStyle = "#f59e0b";
    ctx.fillRect(x-r, y+r*0.64, r*2, r*0.12);
    ctx.fillStyle = "#374151";
    ctx.fillRect(x-r, y+r*0.76, r*2, r*0.26);
  }
  if (b.type === "hanami"){
    /* 左白右黑半边脸纹 + 眼睛位置的花枝 */
    ctx.fillStyle = "#1c1917";
    ctx.fillRect(x, y-r, r, r*2);
    ctx.fillStyle = "#f5f0e1";
    ctx.fillRect(x-r, y-r, r, r*2);
    ctx.strokeStyle = "#365314"; ctx.lineWidth = Math.max(2.4, r*0.08); ctx.lineCap = "round";
    [-1,1].forEach(function(sd){
      ctx.beginPath();
      ctx.moveTo(x + sd*r*0.38, y - r*0.34);
      ctx.quadraticCurveTo(x + sd*r*0.55, y - r*0.55, x + sd*r*0.78, y - r*0.6);
      ctx.stroke();
      ctx.fillStyle = "#b91c1c";
      for (var fi2=0; fi2<5; fi2++){
        var fa2 = fi2 * Math.PI*2/5;
        circle(ctx, x + sd*r*0.38 + Math.cos(fa2)*r*0.1, y - r*0.34 + Math.sin(fa2)*r*0.1, r*0.085);
        ctx.fill();
      }
      ctx.fillStyle = "#fde68a";
      circle(ctx, x + sd*r*0.38, y - r*0.34, r*0.07); ctx.fill();
    });
    ctx.fillStyle = "rgba(54,83,20,.9)";
    ctx.fillRect(x-r, y+r*0.62, r*2, r*0.4);
  }
  if (b.type === "dagon"){
    /* 红色章鱼头 + 吸盘点 + 觉醒后深色斑纹 */
    ctx.fillStyle = "rgba(254,202,202,.85)";
    [[-0.5,-0.3],[0.45,-0.45],[-0.25,0.35],[0.55,0.25],[0,0.62]].forEach(function(pt){
      circle(ctx, x + pt[0]*r, y + pt[1]*r, r*0.1); ctx.fill();
    });
    if (b.dagonAwakened){
      ctx.strokeStyle = "rgba(69,10,10,.85)"; ctx.lineWidth = r*0.09; ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x - r*0.8, y - r*0.55);
      ctx.quadraticCurveTo(x, y - r*0.85, x + r*0.8, y - r*0.55);
      ctx.stroke();
    }
  }
  if (b.type === "higuruma"){
    /* 西装下摆 + 领带 */
    ctx.fillStyle = "#292524";
    ctx.fillRect(x-r, y+r*0.42, r*2, r*0.6);
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.moveTo(x - r*0.28, y + r*0.42); ctx.lineTo(x + r*0.28, y + r*0.42);
    ctx.lineTo(x, y + r*0.78);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#7c2d12";
    ctx.beginPath();
    ctx.moveTo(x - r*0.08, y + r*0.44); ctx.lineTo(x + r*0.08, y + r*0.44);
    ctx.lineTo(x + r*0.05, y + r*0.82); ctx.lineTo(x, y + r*0.94); ctx.lineTo(x - r*0.05, y + r*0.82);
    ctx.closePath(); ctx.fill();
  }
  if (b.type === "uraume"){
    /* 深色僧衣下摆 + 冰蓝结晶纹 */
    ctx.fillStyle = "#1e3a5f";
    ctx.fillRect(x-r, y+r*0.52, r*2, r*0.5);
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath();
    ctx.moveTo(x - r*0.3, y + r*0.52); ctx.lineTo(x + r*0.3, y + r*0.52); ctx.lineTo(x, y + r*0.86);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(56,189,248,.85)"; ctx.lineWidth = Math.max(2, r*0.07); ctx.lineCap = "round";
    [[-0.52,-0.18],[0.46,-0.3],[-0.2,0.22]].forEach(function(pt){
      var cx2 = x + pt[0]*r, cy2 = y + pt[1]*r, cs = r*0.16;
      ctx.beginPath();
      ctx.moveTo(cx2, cy2 - cs); ctx.lineTo(cx2, cy2 + cs);
      ctx.moveTo(cx2 - cs*0.85, cy2 - cs*0.5); ctx.lineTo(cx2 + cs*0.85, cy2 + cs*0.5);
      ctx.moveTo(cx2 + cs*0.85, cy2 - cs*0.5); ctx.lineTo(cx2 - cs*0.85, cy2 + cs*0.5);
      ctx.stroke();
    });
  }
  if (b.type === "yorozu"){
    /* 万：纯白球身（白衣），顶部黑色长发垂下来；不画太极阴阳图案。
       黑白交织靠黑发、白衣、银灰金属小球与白色虫甲纹表现。 */
    ctx.fillStyle = "#ffffff";
    circle(ctx, x, y, r); ctx.fill();
    /* 白衣下摆的浅灰褶皱 */
    ctx.strokeStyle = "rgba(156,163,175,.75)"; ctx.lineWidth = Math.max(1.6, r*0.05); ctx.lineCap = "round";
    [-0.55,-0.2,0.2,0.55].forEach(function(fx){
      ctx.beginPath();
      ctx.moveTo(x + fx*r*0.7, y + r*0.28);
      ctx.quadraticCurveTo(x + fx*r, y + r*0.62, x + fx*r*1.05, y + r*0.94);
      ctx.stroke();
    });
    /* 衣领：银灰 V 领 */
    ctx.strokeStyle = "#9ca3af"; ctx.lineWidth = Math.max(2, r*0.07);
    ctx.beginPath();
    ctx.moveTo(x - r*0.34, y - r*0.08); ctx.lineTo(x, y + r*0.3); ctx.lineTo(x + r*0.34, y - r*0.08);
    ctx.stroke();
    /* 黑色长发：顶部发盖 + 两侧垂发 */
    ctx.fillStyle = "#101014";
    ctx.beginPath();
    ctx.moveTo(x - r, y - r);
    ctx.lineTo(x + r, y - r);
    ctx.lineTo(x + r, y - r*0.1);
    ctx.quadraticCurveTo(x + r*0.62, y - r*0.5, x + r*0.3, y - r*0.26);
    ctx.quadraticCurveTo(x, y - r*0.56, x - r*0.3, y - r*0.26);
    ctx.quadraticCurveTo(x - r*0.62, y - r*0.5, x - r, y - r*0.1);
    ctx.closePath(); ctx.fill();
    [-1,1].forEach(function(sd){
      ctx.beginPath();
      ctx.moveTo(x + sd*r*0.98, y - r*0.42);
      ctx.quadraticCurveTo(x + sd*r*0.9, y + r*0.25, x + sd*r*0.94, y + r*0.72);
      ctx.quadraticCurveTo(x + sd*r*0.74, y + r*0.5, x + sd*r*0.72, y + r*0.05);
      ctx.quadraticCurveTo(x + sd*r*0.72, y - r*0.3, x + sd*r*0.8, y - r*0.55);
      ctx.closePath(); ctx.fill();
    });
    ctx.strokeStyle = "rgba(82,82,91,.8)"; ctx.lineWidth = Math.max(1.4, r*0.045);
    [-0.45,-0.15,0.15,0.45].forEach(function(fx){
      ctx.beginPath();
      ctx.moveTo(x + fx*r, y - r*0.94);
      ctx.quadraticCurveTo(x + fx*r*1.15, y - r*0.6, x + fx*r*0.95, y - r*0.34);
      ctx.stroke();
    });
  }
  if (b.yorozuArmor){
    /* 虫甲：白色虫甲纹——分节甲片弧线 + 白色纹路（乙骨复制虫甲同样显示） */
    ctx.strokeStyle = "#ffffff"; ctx.lineCap = "round";
    ctx.shadowColor = "rgba(75,85,99,.95)"; ctx.shadowBlur = 7; /* 白色虫甲纹带银灰描边，白衣上也看得清 */
    for (var ai2=0; ai2<3; ai2++){
      ctx.lineWidth = Math.max(2.4, r*0.1);
      ctx.beginPath();
      ctx.arc(x, y - r*0.72 + ai2*r*0.62, r*(0.92 - ai2*0.08), Math.PI*0.12, Math.PI*0.88);
      ctx.stroke();
    }
    ctx.lineWidth = Math.max(2, r*0.07);
    [-1,1].forEach(function(sd){
      ctx.beginPath();
      ctx.moveTo(x + sd*r*0.18, y - r*0.78);
      ctx.quadraticCurveTo(x + sd*r*0.72, y - r*0.42, x + sd*r*0.66, y + r*0.28);
      ctx.quadraticCurveTo(x + sd*r*0.6, y + r*0.66, x + sd*r*0.24, y + r*0.88);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x + sd*r*0.66, y - r*0.1);
      ctx.lineTo(x + sd*r*0.92, y - r*0.34);
      ctx.moveTo(x + sd*r*0.64, y + r*0.34);
      ctx.lineTo(x + sd*r*0.94, y + r*0.2);
      ctx.stroke();
    });
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#ffffff";
    circle(ctx, x, y - r*0.62, r*0.09); ctx.fill();
  }
  /* 流血泛红 */
  if (b.bleed > 0){
    ctx.fillStyle = "rgba(220,38,38," + Math.min(0.34, 0.05 + b.bleed*0.016) + ")";
    ctx.fillRect(x-r, y-r, r*2, r*2);
  }
  ctx.restore();

  /* 球外配饰 */
  if (b.type === "uraume"){
    /* 环绕冰锥：战斗中按真实队列画，选球图标画 5 枚装饰 */
    var coneList = (b.hp != null && b.uraumeCones) ? b.uraumeCones : null;
    var coneN = coneList ? coneList.length : 5;
    var coneScale = coneN > 20 ? Math.max(0.6, 20/coneN) : 1; /* 无上限：囤很多时单枚略缩小，环不糊成一团 */
    var orbitBase = (b.hp != null && b.uraumeOrbitA != null) ? b.uraumeOrbitA : t*1.6;
    for (var ci=0; ci<coneN; ci++){
      var ca2 = orbitBase + (coneList ? coneList[ci].a : ci * Math.PI*2/5);
      var cdist = r + Math.max(13, r*0.72);
      var ccx = x + Math.cos(ca2)*cdist, ccy = y + Math.sin(ca2)*cdist;
      ctx.save();
      ctx.translate(ccx, ccy);
      ctx.rotate(ca2 + Math.PI/2);
      ctx.shadowColor = "#38bdf8"; ctx.shadowBlur = 9;
      var cg2 = ctx.createLinearGradient(0, -r*0.42, 0, r*0.3);
      cg2.addColorStop(0, "#f0f9ff"); cg2.addColorStop(0.55, "#bae6fd"); cg2.addColorStop(1, "#0284c7");
      ctx.fillStyle = cg2;
      ctx.beginPath();
      ctx.moveTo(0, -r*0.46*coneScale); ctx.lineTo(r*0.17*coneScale, r*0.26*coneScale); ctx.lineTo(0, r*0.14*coneScale); ctx.lineTo(-r*0.17*coneScale, r*0.26*coneScale);
      ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(224,242,254,.9)"; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(0, -r*0.46*coneScale); ctx.lineTo(0, r*0.14*coneScale); ctx.stroke();
      ctx.restore();
    }
  }
  if (b.type === "yorozu"){
    /* 6 颗液态金属小球常驻环绕：银灰色金属球，CD 中变暗并显示恢复进度 */
    var orbList = (b.hp != null && b.yorozuOrbs) ? b.yorozuOrbs : null;
    var orbBase = (b.hp != null && b.yorozuOrbitA != null) ? b.yorozuOrbitA : t*1.8;
    for (var oi=0; oi<6; oi++){
      var oa2 = orbBase + oi * Math.PI/3;
      var odist = r + Math.max(14, r*0.78);
      var ox2 = x + Math.cos(oa2)*odist, oy2 = y + Math.sin(oa2)*odist;
      var orbCd = orbList ? orbList[oi].cd : 0;
      var orbR = Math.max(5.5, r*0.3);
      ctx.save();
      if (orbCd > 0) ctx.globalAlpha = 0.38;
      ctx.shadowColor = "rgba(156,163,175,.9)"; ctx.shadowBlur = 9;
      var og2 = ctx.createRadialGradient(ox2 - orbR*0.35, oy2 - orbR*0.35, 1, ox2, oy2, orbR);
      og2.addColorStop(0, "#f9fafb"); og2.addColorStop(0.5, "#c3c9d1"); og2.addColorStop(1, "#6b7280");
      circle(ctx, ox2, oy2, orbR); ctx.fillStyle = og2; ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(75,85,99,.9)";
      ctx.lineWidth = 1.6;
      circle(ctx, ox2, oy2, orbR); ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,.95)";
      circle(ctx, ox2 - orbR*0.34, oy2 - orbR*0.38, orbR*0.22); ctx.fill();
      if (orbCd > 0){
        ctx.globalAlpha = 0.95;
        ctx.strokeStyle = "#e5e7eb"; ctx.lineWidth = 2.2; ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(ox2, oy2, orbR + 3, -Math.PI/2, -Math.PI/2 + Math.PI*2*(1 - orbCd/2));
        ctx.stroke();
      }
      ctx.restore();
    }
    if (b.yorozuArmor){
      /* 虫甲触角：白色甲纹触角 */
      ctx.save();
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(2.4, r*0.09); ctx.lineCap = "round";
      ctx.shadowColor = "rgba(75,85,99,.95)"; ctx.shadowBlur = 7;
      [-1,1].forEach(function(sd){
        ctx.beginPath();
        ctx.moveTo(x + sd*r*0.34, y - r*0.9);
        ctx.quadraticCurveTo(x + sd*r*0.78, y - r*1.34, x + sd*r*1.18, y - r*1.28 + Math.sin(t*5 + sd)*r*0.06);
        ctx.stroke();
        ctx.fillStyle = "#ffffff";
        circle(ctx, x + sd*r*1.18, y - r*1.28 + Math.sin(t*5 + sd)*r*0.06, r*0.09); ctx.fill();
      });
      ctx.restore();
    }
  }
  if (b.type === "naoya"){
    ctx.fillStyle = "#e5e7eb";
    [-1,1].forEach(function(s){
      circle(ctx, x+s*r*0.99, y+r*0.08, r*0.09); ctx.fill();
      ctx.strokeStyle = "#9ca3af"; ctx.lineWidth = 1.4; ctx.stroke();
    });
  }
  if ((b.type === "gojo" || b.type === "gojoShinjuku") && b.hp != null){
    /* 苍 / 赫小球绕身转；攒满茈时靠拢（新宿版更大、带拖尾光点） */
    var orbitR = b.ultWindup > 0 ? r*1.05 : r*1.42;
    var oa = t*2.6;
    [[oa,"#3b82f6"],[oa+Math.PI,"#ef4444"]].forEach(function(o){
      var ox = x + Math.cos(o[0])*orbitR, oy = y + Math.sin(o[0])*orbitR*0.82;
      ctx.save();
      ctx.shadowColor = o[1]; ctx.shadowBlur = 12;
      var og = ctx.createRadialGradient(ox-3,oy-3,1,ox,oy,10);
      og.addColorStop(0,"#ffffff"); og.addColorStop(0.4,o[1]); og.addColorStop(1,o[1]);
      circle(ctx,ox,oy,Math.max(6.5,r*(b.type === "gojoShinjuku" ? 0.38 : 0.3))); ctx.fillStyle=og; ctx.fill();
      if (b.type === "gojoShinjuku"){
        ctx.globalAlpha = 0.55;
        circle(ctx, x + Math.cos(o[0]-0.55)*orbitR, y + Math.sin(o[0]-0.55)*orbitR*0.82, r*0.2);
        ctx.fillStyle = o[1]; ctx.fill();
        ctx.globalAlpha = 0.3;
        circle(ctx, x + Math.cos(o[0]-1.05)*orbitR, y + Math.sin(o[0]-1.05)*orbitR*0.82, r*0.13);
        ctx.fill();
      }
      ctx.restore();
    });
  }

  if (b.type === "toji"){
    /* 释魂刀：刀身银白、刀柄深棕，斜持身侧 */
    var bladeA = (b.vx || b.vy) ? Math.atan2(b.vy, b.vx) : -0.6;
    var sway = Math.sin(t*5 + x*0.04) * 0.14;
    var br = Math.min(r, 26); /* 图标大球时刀身不放大到被裁切 */
    ctx.save();
    ctx.translate(x + Math.cos(bladeA + 1.15)*Math.min(r*1.02, 34),
                  y + Math.sin(bladeA + 1.15)*Math.min(r*1.02, 34));
    ctx.rotate(bladeA + 0.5 + sway);
    ctx.shadowColor = "rgba(226,232,240,.8)"; ctx.shadowBlur = 7;
    ctx.fillStyle = "#e2e8f0";
    ctx.beginPath();
    ctx.moveTo(br*1.35, 0); ctx.lineTo(br*0.32, -br*0.13);
    ctx.lineTo(br*0.1, -br*0.1); ctx.lineTo(br*0.1, br*0.1); ctx.lineTo(br*0.32, br*0.13);
    ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#b45309";
    ctx.fillRect(-br*0.02, -br*0.17, br*0.12, br*0.34);
    ctx.fillStyle = "#3f2a1a";
    ctx.fillRect(-br*0.42, -br*0.09, br*0.4, br*0.18);
    ctx.restore();
  }
  if (b.type === "yuta"){
    /* 侧边小戒指 */
    ctx.save();
    ctx.strokeStyle = "#fbbf24"; ctx.lineWidth = Math.max(2.4, r*0.09);
    ctx.shadowColor = "#f59e0b"; ctx.shadowBlur = 7;
    circle(ctx, x + r*1.02, y + r*0.34, r*0.17); ctx.stroke();
    ctx.fillStyle = "#f9a8d4";
    circle(ctx, x + r*1.02, y + r*0.15, r*0.08); ctx.fill();
    ctx.restore();
  }
  if (b.type === "geto" || b.type === "hakari"){
    ctx.fillStyle = "#e5e7eb";
    circle(ctx, x + r*0.99, y + r*0.05, r*0.08); ctx.fill();
    ctx.strokeStyle = "#9ca3af"; ctx.lineWidth = 1.3; ctx.stroke();
  }
  if (b.type === "hakari" && b.hp == null){
    ctx.save();
    ctx.fillStyle = "#1f2937"; ctx.strokeStyle = "#fbbf24"; ctx.lineWidth = 2.4;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x - r*0.55, y - r*1.42, r*1.1, r*0.5, 6);
    else ctx.rect(x - r*0.55, y - r*1.42, r*1.1, r*0.5);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#fde68a";
    ctx.font = "900 " + Math.round(r*0.42) + "px sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("7", x, y - r*1.16);
    ctx.restore();
  }
  if (b.type === "kashimo" || (b.charged > 0 && b.hp != null)){
    ctx.save();
    ctx.strokeStyle = "rgba(253,224,71,.95)"; ctx.lineWidth = 2.2; ctx.lineCap = "round";
    ctx.shadowColor = "#facc15"; ctx.shadowBlur = 8;
    var arcN = b.type === "kashimo" ? 3 : 2;
    for (var ai=0; ai<arcN; ai++){
      var aa = t*7 + ai*2.2 + x*0.03;
      var ax1 = x + Math.cos(aa)*r*1.08, ay1 = y + Math.sin(aa)*r*1.08;
      var amx = x + Math.cos(aa+0.5)*r*1.34, amy = y + Math.sin(aa+0.5)*r*1.34;
      var ax2 = x + Math.cos(aa+1.0)*r*1.08, ay2 = y + Math.sin(aa+1.0)*r*1.08;
      ctx.beginPath();
      ctx.moveTo(ax1, ay1); ctx.lineTo(amx, amy); ctx.lineTo(ax2, ay2);
      ctx.stroke();
    }
    ctx.restore();
  }
  if (b.type === "yuki" && (b.hp == null || b.garudaState === "hand" || !b.garudaState)){
    /* 凰轮在身边：像蛇一样白色一节一节、中间细灰色连接，绕在球身一侧 */
    ctx.save();
    var gPts = [];
    for (var gi2=0; gi2<7; gi2++){
      var ga2 = -0.9 + gi2*0.34 + Math.sin(t*3.2 + gi2*0.9)*0.07;
      gPts.push([x + Math.cos(ga2)*r*1.34, y + Math.sin(ga2)*r*1.22 + Math.sin(t*4 + gi2)*r*0.05]);
    }
    ctx.strokeStyle = "#9ca3af"; ctx.lineWidth = Math.max(2.2, r*0.09); ctx.lineCap = "round";
    ctx.beginPath();
    gPts.forEach(function(pt, idx){ if (idx === 0) ctx.moveTo(pt[0], pt[1]); else ctx.lineTo(pt[0], pt[1]); });
    ctx.stroke();
    gPts.forEach(function(pt, idx){
      var gr = r*(idx === 0 ? 0.21 : 0.17);
      var gg = ctx.createRadialGradient(pt[0]-gr*0.3, pt[1]-gr*0.35, 1, pt[0], pt[1], gr*1.15);
      gg.addColorStop(0, "#ffffff"); gg.addColorStop(0.7, "#f3f4f6"); gg.addColorStop(1, "#c9ced6");
      circle(ctx, pt[0], pt[1], gr); ctx.fillStyle = gg; ctx.fill();
      ctx.strokeStyle = "rgba(107,114,128,.75)"; ctx.lineWidth = 1.5; ctx.stroke();
    });
    /* 凰轮头部小眼睛 */
    ctx.fillStyle = "#111827";
    circle(ctx, gPts[0][0] + r*0.07, gPts[0][1] - r*0.05, Math.max(1.8, r*0.045)); ctx.fill();
    ctx.restore();
  }
  if (b.type === "higuruma"){
    ctx.save();
    var swingK = (b.hp != null && S && S.time < b.hammerSwingUntil)
      ? Math.sin((b.hammerSwingUntil - S.time) / 0.34 * Math.PI) : 0;
    ctx.translate(x + r*1.02, y + r*0.3);
    ctx.rotate(0.5 - swingK*1.5 + Math.sin(t*3.4 + x*0.03)*0.07);
    if (b.higurumaSword){
      /* 处刑者之剑：金色长剑 */
      ctx.shadowColor = "#f59e0b"; ctx.shadowBlur = 12;
      ctx.fillStyle = "#fde68a";
      ctx.beginPath();
      ctx.moveTo(0, -r*0.1); ctx.lineTo(r*1.5, -r*0.05); ctx.lineTo(r*1.72, 0);
      ctx.lineTo(r*1.5, r*0.05); ctx.lineTo(0, r*0.1);
      ctx.closePath(); ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#92400e";
      ctx.fillRect(-r*0.42, -r*0.08, r*0.42, r*0.16);
      ctx.fillStyle = "#f59e0b";
      ctx.fillRect(-r*0.06, -r*0.3, r*0.12, r*0.6);
    } else {
      /* 小木锤（无罪后变大） */
      var hScale = Math.min(2.2, Math.pow(1.45, b.higurumaHammerLv || 0));
      ctx.scale(hScale, hScale);
      ctx.fillStyle = "#92400e";
      ctx.fillRect(-r*0.07, -r*0.08, r*0.14, r*0.8);
      ctx.fillStyle = "#b45309";
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(-r*0.46, -r*0.46, r*0.92, r*0.4, r*0.09);
      else ctx.rect(-r*0.46, -r*0.46, r*0.92, r*0.4);
      ctx.fill();
      ctx.fillStyle = "#78350f";
      ctx.fillRect(-r*0.46, -r*0.46, r*0.18, r*0.4);
      ctx.fillRect(r*0.28, -r*0.46, r*0.18, r*0.4);
      ctx.strokeStyle = "rgba(253,230,138,.85)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-r*0.46, -r*0.26); ctx.lineTo(r*0.46, -r*0.26); ctx.stroke();
    }
    ctx.restore();
  }
  if (b.type === "kenjaku" && b.hp != null){
    /* 紫黑色小咒灵绕身（发射数量越多绕得越多） */
    var orbN = Math.min(6, b.kenjakuCurseCount || 1);
    for (var oi3=0; oi3<orbN; oi3++){
      var oa3 = t*2.8 + oi3 * Math.PI*2/orbN;
      var ox3 = x + Math.cos(oa3)*r*1.42, oy3 = y + Math.sin(oa3)*r*1.24;
      ctx.save();
      ctx.shadowColor = "#7c3aed"; ctx.shadowBlur = 10;
      var og3 = ctx.createRadialGradient(ox3-2, oy3-2, 1, ox3, oy3, r*0.3);
      og3.addColorStop(0, "#4c1d95"); og3.addColorStop(1, "#120e1d");
      circle(ctx, ox3, oy3, r*0.27); ctx.fillStyle = og3; ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#e9d5ff";
      circle(ctx, ox3, oy3 - r*0.04, r*0.07); ctx.fill();
      ctx.restore();
    }
    if (b.kenjakuDomain){
      ctx.save();
      ctx.strokeStyle = "rgba(168,85,247,.9)"; ctx.lineWidth = 3.4;
      ctx.shadowColor = "#7c3aed"; ctx.shadowBlur = 14;
      ctx.setLineDash([9,7]); ctx.lineDashOffset = -t*36;
      circle(ctx, x, y, r*1.52 + Math.sin(t*6)*2); ctx.stroke();
      ctx.restore();
    }
  }
  if (b.type === "hanami" && b.hp != null && S && S.time < b.hanamiFieldUntil){
    ctx.save();
    ctx.strokeStyle = "rgba(163,230,53,.95)"; ctx.lineWidth = 4;
    ctx.shadowColor = "#65a30d"; ctx.shadowBlur = 16;
    circle(ctx, x, y, r*1.55 + Math.sin(t*7)*2.5); ctx.stroke();
    ctx.setLineDash([8,7]); ctx.lineDashOffset = t*34;
    ctx.strokeStyle = "rgba(220,38,38,.85)"; ctx.lineWidth = 2.6;
    circle(ctx, x, y, r*1.78); ctx.stroke();
    ctx.restore();
  }
  /* 描边仅选球界面图标用；对战中小球无边框 */
  if (twinRole === "maki" && b.twinAwakened){
    /* 真依留下的刀：斜持长刀 */
    ctx.save();
    ctx.translate(x + r*0.72, y + r*0.42); ctx.rotate(-0.72);
    ctx.strokeStyle = "#e5e7eb"; ctx.lineWidth = Math.max(3, r*0.16); ctx.lineCap = "round";
    ctx.shadowColor = "#4ade80"; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(r*1.55, 0); ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#14532d"; ctx.lineWidth = Math.max(3.4, r*0.2);
    ctx.beginPath(); ctx.moveTo(-r*0.52, 0); ctx.lineTo(0, 0); ctx.stroke();
    ctx.fillStyle = "#f59e0b"; circle(ctx, 0, 0, r*0.13); ctx.fill();
    ctx.restore();
  } else if (twinRole === "maki"){
    /* 游云：三节棍绕在身侧 */
    ctx.save();
    ctx.strokeStyle = "#8a6d3b"; ctx.lineWidth = Math.max(3, r*0.18); ctx.lineCap = "round";
    var yunPts = [[0.78,0.55],[1.28,0.18],[1.34,-0.42]];
    for (var yui=0; yui<yunPts.length-1; yui++){
      ctx.beginPath();
      ctx.moveTo(x + yunPts[yui][0]*r, y + yunPts[yui][1]*r);
      ctx.lineTo(x + yunPts[yui+1][0]*r, y + yunPts[yui+1][1]*r);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(231,229,228,.85)"; ctx.lineWidth = Math.max(1.6, r*0.07);
    yunPts.forEach(function(pt){ circle(ctx, x + pt[0]*r, y + pt[1]*r, r*0.09); ctx.stroke(); });
    ctx.restore();
  }
  if (twinRole === "mai"){
    /* 构筑手枪 */
    ctx.save();
    ctx.translate(x + r*0.82, y + r*0.34); ctx.rotate(0.18);
    ctx.fillStyle = "#1f2937";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-r*0.1, -r*0.16, r*0.95, r*0.3, r*0.08);
    else ctx.rect(-r*0.1, -r*0.16, r*0.95, r*0.3);
    ctx.fill();
    ctx.fillStyle = "#14532d";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-r*0.08, r*0.1, r*0.34, r*0.62, r*0.1);
    else ctx.rect(-r*0.08, r*0.1, r*0.34, r*0.62);
    ctx.fill();
    ctx.fillStyle = "#86efac"; circle(ctx, r*0.88, 0, r*0.09); ctx.fill();
    ctx.restore();
  }
  if (b.ring){
    circle(ctx,x,y,r);
    ctx.strokeStyle = b.ring;
    ctx.lineWidth = Math.max(2.4, r*0.09);
    ctx.stroke();
  }
  if (b.flash > 0){
    circle(ctx,x,y,r);
    ctx.fillStyle = "rgba(255,255,255," + Math.min(0.72, b.flash*4.5) + ")";
    ctx.fill();
  }
  /* 强化普攻就绪：蓝色虚线光环（新宿五条这次强化附带黑闪时为黑红环） */
  if (b.enhancedHit){
    var enhancedBfNext = b.type === "gojoShinjuku" && (b.shinjukuEnhancedCount || 0) % 2 === 1;
    ctx.save();
    circle(ctx,x,y,r*1.38 + Math.sin(t*7)*2);
    ctx.strokeStyle = enhancedBfNext ? "rgba(220,38,38,.95)" : "rgba(56,189,248,.92)"; ctx.lineWidth = enhancedBfNext ? 3.4 : 2.6;
    ctx.shadowColor = enhancedBfNext ? "#dc2626" : "#2563eb"; ctx.shadowBlur = 10;
    ctx.setLineDash([7,6]); ctx.lineDashOffset = -t*30;
    ctx.stroke();
    ctx.restore();
  }
  /* 无下限屏障 */
  if (b.barrier){
    circle(ctx,x,y,r*1.24 + Math.sin(t*5)*1.6);
    ctx.strokeStyle = "rgba(103,232,249,.95)"; ctx.lineWidth = 3.5; ctx.stroke();
    circle(ctx,x,y,r*1.24 + Math.sin(t*5)*1.6);
    ctx.fillStyle = "rgba(103,232,249,.12)"; ctx.fill();
  }
  /* 十影低血抵挡环：抵挡所有技能伤害 1 秒期间纯白环（空间斩释放窗口） */
  if (b.type === "sukunaTen" && b.hp != null && S && S.time < (b.tenSpaceGuardUntil || 0)){
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,.95)"; ctx.lineWidth = 3.8;
    ctx.shadowColor = "#ffffff"; ctx.shadowBlur = 14;
    circle(ctx, x, y, r*1.3 + Math.sin(t*9)*1.8); ctx.stroke();
    ctx.strokeStyle = "rgba(167,139,250,.85)"; ctx.lineWidth = 2.4;
    ctx.setLineDash([8,7]); ctx.lineDashOffset = -t*40;
    circle(ctx, x, y, r*1.46); ctx.stroke();
    ctx.restore();
  }
  /* 血星磊血铠环 */
  if (b.hp != null && S && S.time < b.bloodArmorUntil){
    ctx.save();
    ctx.strokeStyle = "rgba(220,38,38,.95)"; ctx.lineWidth = 4;
    ctx.shadowColor = "#dc2626"; ctx.shadowBlur = 14;
    circle(ctx, x, y, r*1.26 + Math.sin(t*8)*1.8); ctx.stroke();
    ctx.strokeStyle = "rgba(127,29,29,.8)"; ctx.lineWidth = 2.4;
    ctx.setLineDash([8,7]); ctx.lineDashOffset = -t*36;
    circle(ctx, x, y, r*1.42); ctx.stroke();
    ctx.restore();
  }
  /* 空间折叠强化环 */
  if (b.foldBoost){
    ctx.save();
    ctx.strokeStyle = "rgba(125,211,252,.95)"; ctx.lineWidth = 3;
    ctx.setLineDash([7,6]); ctx.lineDashOffset = -t*34;
    circle(ctx, x, y, r*1.34 + Math.sin(t*7)*2); ctx.stroke();
    ctx.restore();
  }
  /* 天空之网储存环 */
  if (b.type === "uro" && b.netCharges > 0){
    ctx.save();
    ctx.strokeStyle = "rgba(56,189,248,.9)"; ctx.lineWidth = 2.6;
    ctx.shadowColor = "#38bdf8"; ctx.shadowBlur = 10;
    circle(ctx, x, y, r*1.3 + Math.sin(t*5)*1.6); ctx.stroke();
    ctx.setLineDash([5,7]); ctx.lineDashOffset = t*30;
    circle(ctx, x, y, r*1.46); ctx.stroke();
    ctx.restore();
  }
  /* 里香守护减伤环 */
  if (b.type === "yuta" && b.hp != null && S && S.time < b.rikaShieldUntil){
    ctx.save();
    ctx.strokeStyle = "rgba(249,168,212,.95)"; ctx.lineWidth = 3.6;
    ctx.shadowColor = "#ec4899"; ctx.shadowBlur = 14;
    circle(ctx, x, y, r*1.28 + Math.sin(t*8)*1.8); ctx.stroke();
    ctx.restore();
  }
  /* 影子潜行强化环 */
  if (b.shadowBoost){
    ctx.save();
    ctx.strokeStyle = "rgba(129,140,248,.9)"; ctx.lineWidth = 3;
    ctx.setLineDash([7,6]); ctx.lineDashOffset = -t*34;
    circle(ctx, x, y, r*1.34 + Math.sin(t*7)*2); ctx.stroke();
    ctx.restore();
  }
  if (b.type === "nobara"){
    /* 身侧小锤子 */
    ctx.save();
    ctx.translate(x + r*1.08, y + r*0.3);
    ctx.rotate(0.55 + Math.sin(t*4 + x*0.03)*0.1);
    ctx.fillStyle = "#92400e";
    ctx.fillRect(-r*0.07, -r*0.1, r*0.14, r*0.78);
    ctx.fillStyle = "#9ca3af";
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(-r*0.42, -r*0.42, r*0.84, r*0.36, r*0.08);
    else ctx.rect(-r*0.42, -r*0.42, r*0.84, r*0.36);
    ctx.fill();
    ctx.fillStyle = "#6b7280";
    ctx.fillRect(-r*0.42, -r*0.42, r*0.16, r*0.36);
    ctx.fillRect(r*0.26, -r*0.42, r*0.16, r*0.36);
    ctx.restore();
    /* 稻草人偶：替钉崎挡技能时浮在身侧 */
    if (b.dollCharges > 0){
      for (var di=0; di<Math.min(2, b.dollCharges); di++){
        var dxo = x - r*1.18 - di*r*0.42, dyo = y - r*0.25 + Math.sin(t*3.4 + di*1.6)*3;
        ctx.save();
        ctx.strokeStyle = "#d6a94f"; ctx.lineWidth = Math.max(2.4, r*0.1); ctx.lineCap = "round";
        ctx.shadowColor = "#d6a94f"; ctx.shadowBlur = 8;
        circle(ctx, dxo, dyo - r*0.34, r*0.2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(dxo, dyo - r*0.14); ctx.lineTo(dxo, dyo + r*0.42); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(dxo - r*0.34, dyo + r*0.02); ctx.lineTo(dxo + r*0.34, dyo + r*0.02); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(dxo, dyo + r*0.42); ctx.lineTo(dxo - r*0.24, dyo + r*0.72); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(dxo, dyo + r*0.42); ctx.lineTo(dxo + r*0.24, dyo + r*0.72); ctx.stroke();
        ctx.fillStyle = "#dc2626";
        circle(ctx, dxo, dyo + r*0.02, r*0.09); ctx.fill();
        ctx.restore();
      }
    }
  }
  /* 黑闪就绪：黑色闪电环 */
  if (b.blackFlashReady){
    ctx.save();
    ctx.strokeStyle = "rgba(17,24,39,.95)"; ctx.lineWidth = 3.4;
    ctx.setLineDash([8,6]); ctx.lineDashOffset = -t*40;
    ctx.shadowColor = "#dc2626"; ctx.shadowBlur = 10;
    circle(ctx, x, y, r*1.34 + Math.sin(t*9)*2); ctx.stroke();
    ctx.strokeStyle = "rgba(220,38,38,.8)"; ctx.lineWidth = 2;
    circle(ctx, x, y, r*1.48); ctx.stroke();
    ctx.restore();
  }
  /* 咒力过载环 */
  if (b.hp != null && S && S.time < b.overloadUntil){
    ctx.save();
    ctx.strokeStyle = "rgba(229,231,235,.95)"; ctx.lineWidth = 3.6;
    ctx.shadowColor = "#e5e7eb"; ctx.shadowBlur = 14;
    circle(ctx, x, y, r*1.28 + Math.sin(t*10)*2); ctx.stroke();
    ctx.setLineDash([6,7]); ctx.lineDashOffset = t*42;
    ctx.strokeStyle = "rgba(156,163,175,.85)"; ctx.lineWidth = 2.4;
    circle(ctx, x, y, r*1.44); ctx.stroke();
    ctx.restore();
  }
  /* 发簪后钉子强化环 */
  if (b.type === "nobara" && b.hp != null && S && S.time < b.nailBuffUntil){
    ctx.save();
    ctx.strokeStyle = "rgba(251,191,36,.9)"; ctx.lineWidth = 2.8;
    ctx.setLineDash([7,6]); ctx.lineDashOffset = -t*36;
    ctx.shadowColor = "#f59e0b"; ctx.shadowBlur = 10;
    circle(ctx, x, y, r*1.36 + Math.sin(t*7)*2); ctx.stroke();
    ctx.restore();
  }
  /* 盖棺铁围山领域环 */
  if (b.type === "jogo" && b.hp != null && S && S.time < b.jogoDomainUntil){
    ctx.save();
    ctx.strokeStyle = "rgba(249,115,22,.95)"; ctx.lineWidth = 4;
    ctx.shadowColor = "#f97316"; ctx.shadowBlur = 16;
    circle(ctx, x, y, r*1.42 + Math.sin(t*8)*2.5); ctx.stroke();
    ctx.setLineDash([9,8]); ctx.lineDashOffset = t*38;
    ctx.strokeStyle = "rgba(220,38,38,.8)"; ctx.lineWidth = 2.6;
    circle(ctx, x, y, r*1.6); ctx.stroke();
    ctx.restore();
  }
  /* 血量不在球身上显示，统一看底部血条区 */
  ctx.restore();
}
function drawDragon(ctx, c, t){
  /* 虹龙：细长盘旋型——白色细长身、青色鳍与点缀、黄色眼睛，长拖尾盘旋 */
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,.35)";
  ctx.beginPath(); ctx.ellipse(c.x, c.y + c.r*1.05, c.r*0.95, c.r*0.22, 0, 0, Math.PI*2); ctx.fill();
  var pts = c.trailPts || [];
  for (var i=pts.length-1; i>=0; i--){
    var k = 1 - i / Math.max(1, pts.length);
    var rr = c.r * (0.30 + 0.30*k); /* 纤细身子：尾尖细、近头略粗，细长盘旋 */
    var wg = ctx.createRadialGradient(pts[i].x - rr*0.3, pts[i].y - rr*0.35, 1, pts[i].x, pts[i].y, rr*1.15);
    wg.addColorStop(0, "#ffffff"); wg.addColorStop(0.65, "#eef6f4"); wg.addColorStop(1, "#b9d8d2");
    circle(ctx, pts[i].x, pts[i].y, rr); ctx.fillStyle = wg; ctx.fill();
    if (i % 3 === 0){ /* 青色背鳍点缀（小而尖，配细身） */
      ctx.fillStyle = "rgba(45,212,191,.9)";
      ctx.beginPath();
      ctx.moveTo(pts[i].x - rr*0.42, pts[i].y - rr*0.5);
      ctx.lineTo(pts[i].x, pts[i].y - rr*1.35);
      ctx.lineTo(pts[i].x + rr*0.42, pts[i].y - rr*0.5);
      ctx.closePath(); ctx.fill();
    }
  }
  var ang = Math.atan2(c.vy, c.vx);
  ctx.translate(c.x, c.y); ctx.rotate(ang);
  /* 青色鬃毛 */
  ctx.fillStyle = "#14b8a6";
  for (var mi=-2; mi<=2; mi++){
    ctx.beginPath();
    ctx.moveTo(-c.r*0.5, mi*c.r*0.24);
    ctx.lineTo(-c.r*1.45, mi*c.r*0.4 + Math.sin(t*9 + mi)*3);
    ctx.lineTo(-c.r*0.32, mi*c.r*0.24 + c.r*0.2);
    ctx.closePath(); ctx.fill();
  }
  /* 白色龙头 */
  var hg = ctx.createRadialGradient(-c.r*0.2, -c.r*0.35, 2, 0, 0, c.r*1.2);
  hg.addColorStop(0, "#ffffff"); hg.addColorStop(0.7, "#f2f7f5"); hg.addColorStop(1, "#c3ddd6");
  ctx.beginPath(); ctx.ellipse(c.r*0.18, 0, c.r*1.08, c.r*0.54, 0, 0, Math.PI*2) /* 修长龙头 */;
  ctx.fillStyle = hg; ctx.fill();
  /* 青色龙角 */
  ctx.strokeStyle = "#0d9488"; ctx.lineWidth = 3.2; ctx.lineCap = "round";
  [-1,1].forEach(function(sd){
    ctx.beginPath();
    ctx.moveTo(-c.r*0.25, sd*c.r*0.38);
    ctx.quadraticCurveTo(-c.r*1.05, sd*c.r*0.78, -c.r*1.5, sd*c.r*0.55);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-c.r*0.82, sd*c.r*0.66);
    ctx.lineTo(-c.r*1.05, sd*c.r*1.0);
    ctx.stroke();
  });
  /* 青色鼻梁点缀 + 龙须 */
  ctx.fillStyle = "rgba(45,212,191,.85)";
  ctx.beginPath(); ctx.ellipse(c.r*0.92, 0, c.r*0.36, c.r*0.16, 0, 0, Math.PI*2); ctx.fill();
  ctx.strokeStyle = "rgba(13,148,136,.9)"; ctx.lineWidth = 2.6;
  [-1,1].forEach(function(sd){
    ctx.beginPath();
    ctx.moveTo(c.r*1.2, sd*c.r*0.2);
    ctx.quadraticCurveTo(c.r*1.8, sd*c.r*0.62, c.r*1.5, sd*c.r*1.05 + Math.sin(t*7)*3);
    ctx.stroke();
  });
  /* 黄色眼睛 */
  [-1,1].forEach(function(sd){
    ctx.fillStyle = "#facc15";
    ctx.shadowColor = "#f59e0b"; ctx.shadowBlur = 9;
    circle(ctx, c.r*0.5, sd*c.r*0.34, c.r*0.15); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#713f12";
    ctx.beginPath(); ctx.ellipse(c.r*0.54, sd*c.r*0.34, c.r*0.045, c.r*0.11, 0, 0, Math.PI*2); ctx.fill();
  });
  if (c.flash > 0){
    ctx.beginPath(); ctx.ellipse(c.r*0.18, 0, c.r*1.08, c.r*0.54, 0, 0, Math.PI*2) /* 修长龙头 */;
    ctx.fillStyle = "rgba(255,255,255," + Math.min(0.72, c.flash*4.5) + ")";
    ctx.fill();
  }
  ctx.restore();
  /* 名字（血量看底部血条区） */
  ctx.save();
  ctx.font = "900 12px 'PingFang SC','Microsoft YaHei',sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
  ctx.lineWidth = 3.5; ctx.strokeStyle = "rgba(0,0,0,.72)"; ctx.fillStyle = "#99f6e4";
  ctx.strokeText("虹龙", c.x, c.y - c.r - 25);
  ctx.fillText("虹龙", c.x, c.y - c.r - 25);
  ctx.restore();
}
function drawSlitWoman(ctx, sw, t){
  /* 裂口女：战场中心、无法被触碰——长黑发、白衣、裂口、剪刀，脚下 CD 圈 */
  var x = sw.x, y = sw.y + Math.sin(t*2.2 + sw.side*2)*3;
  ctx.save();
  /* 禁锢锁链：禁锢期间连向被禁锢的敌人 */
  if (S.time < sw.bindUntil){
    var foe = foeOf(sw.source);
    if (foe.alive){
      ctx.strokeStyle = "rgba(248,250,252,.9)"; ctx.lineWidth = 3; ctx.lineCap = "round";
      ctx.setLineDash([8,6]); ctx.lineDashOffset = -t*70;
      ctx.shadowColor = "#e7e5e4"; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(foe.x, foe.y); ctx.stroke();
      ctx.setLineDash([]); ctx.shadowBlur = 0;
    }
  }
  /* CD 圈：禁锢 1 秒 + 读 2.5 秒 CD，圈满即下一次禁锢 */
  var cdK = clamp(1 - (sw.nextAt - S.time) / 3.5, 0, 1);
  ctx.strokeStyle = "rgba(231,229,228,.28)"; ctx.lineWidth = 3.4;
  circle(ctx, x, y + 34, 30); ctx.stroke();
  ctx.strokeStyle = S.time < sw.bindUntil ? "#dc2626" : "#f8fafc";
  ctx.lineCap = "round";
  ctx.beginPath(); ctx.arc(x, y + 34, 30, -Math.PI/2, -Math.PI/2 + cdK*Math.PI*2); ctx.stroke();
  ctx.fillStyle = "rgba(0,0,0,.45)";
  ctx.beginPath(); ctx.ellipse(x, y + 40, 26, 7, 0, 0, Math.PI*2); ctx.fill();
  /* 白色长裙 */
  var dg = ctx.createLinearGradient(x, y - 18, x, y + 42);
  dg.addColorStop(0, "#f8fafc"); dg.addColorStop(1, "#cbd5e1");
  ctx.fillStyle = dg;
  ctx.beginPath();
  ctx.moveTo(x - 13, y - 16);
  ctx.quadraticCurveTo(x - 24, y + 18, x - 27, y + 40);
  ctx.quadraticCurveTo(x, y + 47, x + 27, y + 40);
  ctx.quadraticCurveTo(x + 24, y + 18, x + 13, y - 16);
  ctx.closePath(); ctx.fill();
  /* 长黑发 */
  ctx.fillStyle = "#0b0d12";
  ctx.beginPath();
  ctx.moveTo(x - 19, y + 26);
  ctx.quadraticCurveTo(x - 24, y - 34, x, y - 42);
  ctx.quadraticCurveTo(x + 24, y - 34, x + 19, y + 26);
  ctx.quadraticCurveTo(x + 11, y + 12, x + 12, y - 12);
  ctx.quadraticCurveTo(x, y - 20, x - 12, y - 12);
  ctx.quadraticCurveTo(x - 11, y + 12, x - 19, y + 26);
  ctx.closePath(); ctx.fill();
  /* 苍白的脸 */
  ctx.fillStyle = "#f3e9dc";
  ctx.beginPath(); ctx.ellipse(x, y - 24, 11.5, 14, 0, 0, Math.PI*2); ctx.fill();
  /* 眼睛 */
  ctx.fillStyle = "#111827";
  circle(ctx, x - 4.6, y - 28, 1.9); ctx.fill();
  circle(ctx, x + 4.6, y - 28, 1.9); ctx.fill();
  /* 裂到耳根的嘴 */
  ctx.strokeStyle = "#b91c1c"; ctx.lineWidth = 2.6; ctx.lineCap = "round";
  ctx.shadowColor = "#dc2626"; ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.moveTo(x - 11, y - 19);
  ctx.quadraticCurveTo(x, y - 13.5, x + 11, y - 19);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "rgba(185,28,28,.75)"; ctx.lineWidth = 1.6;
  [-7,-3.5,0,3.5,7].forEach(function(off){
    ctx.beginPath();
    ctx.moveTo(x + off, y - 17.6 + Math.abs(off)*0.12);
    ctx.lineTo(x + off, y - 14.6 + Math.abs(off)*0.12);
    ctx.stroke();
  });
  /* 剪刀 */
  ctx.save();
  ctx.translate(x + 24, y + 8); ctx.rotate(0.5 + Math.sin(t*3.4)*0.1);
  ctx.strokeStyle = "#e5e7eb"; ctx.lineWidth = 3; ctx.lineCap = "round";
  ctx.shadowColor = "rgba(229,231,235,.8)"; ctx.shadowBlur = 7;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(17, -8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(17, 8); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#9ca3af"; ctx.lineWidth = 2.4;
  circle(ctx, -5, -5, 4.4); ctx.stroke();
  circle(ctx, -5, 5, 4.4); ctx.stroke();
  ctx.restore();
  /* 名字 */
  ctx.font = "900 12.5px 'PingFang SC','Microsoft YaHei',sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
  ctx.lineWidth = 3.5; ctx.strokeStyle = "rgba(0,0,0,.75)"; ctx.fillStyle = "#f8fafc";
  ctx.strokeText("裂口女", x, y - 54);
  ctx.fillText("裂口女", x, y - 54);
  ctx.restore();
}
function drawCurse(ctx, c, t){
  if (c.curseKind === "dragon"){ drawDragon(ctx, c, t); return; }
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,.35)";
  ctx.beginPath(); ctx.ellipse(c.x, c.y + c.r*0.92, c.r*0.75, c.r*0.2, 0, 0, Math.PI*2); ctx.fill();
  if (c.curseKind === "fly"){
    ctx.fillStyle = "rgba(167,139,250,.75)";
    [-1,1].forEach(function(s){
      ctx.save();
      ctx.translate(c.x + s*c.r*0.8, c.y - c.r*0.35);
      ctx.rotate(s * (0.5 + Math.sin(t*18 + c.x)*0.25));
      ctx.beginPath(); ctx.ellipse(s*c.r*0.42, 0, c.r*0.48, c.r*0.2, 0, 0, Math.PI*2); ctx.fill();
      ctx.restore();
    });
  }
  if (c.curseKind === "shield"){
    ctx.strokeStyle = "rgba(167,139,250,.55)"; ctx.lineWidth = 3;
    circle(ctx, c.x, c.y, c.r*1.22 + Math.sin(t*5)*1.5); ctx.stroke();
  }
  var cg = ctx.createRadialGradient(c.x - c.r*0.35, c.y - c.r*0.4, c.r*0.1, c.x, c.y, c.r*1.1);
  cg.addColorStop(0, "#4c4365"); cg.addColorStop(1, "#17131f");
  circle(ctx, c.x, c.y, c.r); ctx.fillStyle = cg; ctx.fill();
  if (c.curseKind === "bite"){
    ctx.fillStyle = "#e7e5f4";
    for (var i=-2; i<=2; i++){
      ctx.beginPath();
      ctx.moveTo(c.x + i*c.r*0.32 - c.r*0.13, c.y + c.r*0.42);
      ctx.lineTo(c.x + i*c.r*0.32, c.y + c.r*0.72);
      ctx.lineTo(c.x + i*c.r*0.32 + c.r*0.13, c.y + c.r*0.42);
      ctx.closePath(); ctx.fill();
    }
  }
  /* 大眼睛 */
  ctx.fillStyle = "#f8fafc";
  circle(ctx, c.x, c.y - c.r*0.12, c.r*0.42); ctx.fill();
  ctx.fillStyle = c.curseKind === "bite" ? "#dc2626" : "#7c3aed";
  circle(ctx, c.x, c.y - c.r*0.12, c.r*0.2); ctx.fill();
  ctx.fillStyle = "#0f0d16";
  circle(ctx, c.x, c.y - c.r*0.12, c.r*0.09); ctx.fill();
  if (c.flash > 0){
    circle(ctx, c.x, c.y, c.r);
    ctx.fillStyle = "rgba(255,255,255," + Math.min(0.72, c.flash*4.5) + ")";
    ctx.fill();
  }
  ctx.restore();
}

/* ---- 式神模型优化：玉犬 / 鵺 / 大蛇按朝向绘制，轮廓一眼可辨 ---- */
function shikiLabel(ctx, c){
  var r = c.r;
  if (r < 8) return;
  var barY = c.y - r*1.85;
  var labels = { dogBlack:"黑犬", dogWhite:"白犬", gyokuken:"玉犬", nue:"鵺", snake:"大蛇",
                 elephant:"满象", rabbit:"脱兔", bull:"贯牛", toad:"蟾蜍", deer:"圆鹿" };
  var label = labels[c.shikiKind] || "";
  if (label){
    ctx.font = "900 12px 'PingFang SC','Microsoft YaHei',sans-serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    ctx.lineWidth = 4; ctx.strokeStyle = "rgba(0,0,0,.75)";
    ctx.fillStyle = c.shikiKind === "nue" ? "#fca5a5" : c.shikiKind === "snake" ? "#6ee7b7" :
                    c.shikiKind === "elephant" ? "#7dd3fc" : c.shikiKind === "bull" ? "#fbbf24" :
                    c.shikiKind === "toad" ? "#86efac" : c.shikiKind === "deer" ? "#fde68a" : "#c7d2fe";
    ctx.strokeText(label, c.x, Math.max(10, barY - 9));
    ctx.fillText(label, c.x, Math.max(10, barY - 9));
  }
}
function drawGyokuken(ctx, c, t){
  /* 黑犬/白犬/玉犬：尖耳、额头菱纹、长吻、獠牙、红项圈、摇尾、四足；
     白犬通体白色、玉犬体型更大带金色项圈坠 */
  var white = c.shikiKind === "dogWhite", merged = c.shikiKind === "gyokuken";
  var bodyA = white ? "#ffffff" : "#4a5f96", bodyB = white ? "#e2e8f0" : "#24335c",
      bodyC = white ? "#94a3b8" : "#0d1526", dark = white ? "#cbd5e1" : "#0b1020",
      mark = white ? "#1e293b" : "#f8fafc", headA = white ? "#ffffff" : "#54689c",
      headB = white ? "#cbd5e1" : "#16223f";
  var r = c.r, ang = Math.atan2(c.vy, c.vx);
  var run = Math.sin(t*16 + c.uid*2);
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,.42)";
  ctx.beginPath(); ctx.ellipse(c.x, c.y + r*0.95, r*1.05, r*0.22, 0, 0, Math.PI*2); ctx.fill();
  ctx.translate(c.x, c.y); ctx.rotate(ang); ctx.scale(1.22, 1.22);
  if (merged){
    ctx.strokeStyle = "rgba(129,140,248,.75)"; ctx.lineWidth = 3;
    ctx.shadowColor = "#818cf8"; ctx.shadowBlur = 14;
    circle(ctx, 0, 0, r*1.28 + Math.sin(t*7 + c.uid)*r*0.05); ctx.stroke();
    ctx.shadowBlur = 0;
  }
  /* 尾巴（身后上翘摇摆） */
  ctx.strokeStyle = bodyB; ctx.lineCap = "round"; ctx.lineWidth = r*0.34;
  ctx.beginPath();
  ctx.moveTo(-r*0.95, 0);
  ctx.quadraticCurveTo(-r*1.55, -r*0.35 + run*r*0.22, -r*1.7, -r*0.95 + run*r*0.3);
  ctx.stroke();
  ctx.strokeStyle = mark; ctx.lineWidth = r*0.2;
  ctx.beginPath();
  ctx.moveTo(-r*1.62, -r*0.78 + run*r*0.28);
  ctx.lineTo(-r*1.7, -r*0.98 + run*r*0.3);
  ctx.stroke();
  /* 四足（奔跑交替） */
  ctx.fillStyle = dark;
  [[0.55,-0.62,run],[0.55,0.62,-run],[-0.62,-0.62,-run],[-0.62,0.62,run]].forEach(function(L){
    ctx.save(); ctx.translate(L[0]*r, L[1]*r); ctx.rotate(L[2]*0.45);
    ctx.beginPath(); ctx.ellipse(r*0.12, 0, r*0.42, r*0.2, 0, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = mark;
    ctx.beginPath(); ctx.ellipse(r*0.48, 0, r*0.18, r*0.17, 0, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = dark;
    ctx.restore();
  });
  /* 躯干 */
  var bg = ctx.createRadialGradient(-r*0.3, -r*0.35, r*0.15, 0, 0, r*1.25);
  bg.addColorStop(0, bodyA); bg.addColorStop(0.55, bodyB); bg.addColorStop(1, bodyC);
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.ellipse(0, 0, r*1.08, r*0.82, 0, 0, Math.PI*2); ctx.fill();
  ctx.strokeStyle = "rgba(165,180,252,.95)"; ctx.lineWidth = 2.6; ctx.stroke();
  /* 背部白纹 */
  ctx.fillStyle = white ? "rgba(30,41,59,.85)" : "rgba(248,250,252,.9)";
  ctx.beginPath(); ctx.ellipse(-r*0.25, 0, r*0.5, r*0.2, 0, 0, Math.PI*2); ctx.fill();
  /* 红项圈 */
  ctx.strokeStyle = "#dc2626"; ctx.lineWidth = r*0.22;
  ctx.beginPath(); ctx.arc(r*0.62, 0, r*0.58, -1.15, 1.15); ctx.stroke();
  ctx.fillStyle = "#fbbf24"; circle(ctx, r*1.05, r*0.42, r*0.14); ctx.fill();
  /* 头 */
  ctx.save(); ctx.translate(r*0.95, 0);
  /* 尖耳 */
  [-1,1].forEach(function(sd){
    ctx.fillStyle = bodyB;
    ctx.beginPath();
    ctx.moveTo(-r*0.18, sd*r*0.32);
    ctx.lineTo(-r*0.62, sd*r*1.02);
    ctx.lineTo(r*0.28, sd*r*0.62);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#f9a8d4";
    ctx.beginPath();
    ctx.moveTo(-r*0.14, sd*r*0.42);
    ctx.lineTo(-r*0.42, sd*r*0.84);
    ctx.lineTo(r*0.14, sd*r*0.58);
    ctx.closePath(); ctx.fill();
  });
  var hg = ctx.createRadialGradient(-r*0.15, -r*0.2, r*0.1, 0, 0, r*0.78);
  hg.addColorStop(0, headA); hg.addColorStop(1, headB);
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.ellipse(0, 0, r*0.68, r*0.6, 0, 0, Math.PI*2); ctx.fill();
  /* 额头菱纹（玉犬标志，白犬为黑纹） */
  ctx.fillStyle = mark;
  ctx.beginPath();
  ctx.moveTo(r*0.34, 0); ctx.lineTo(-r*0.05, -r*0.3); ctx.lineTo(-r*0.42, 0); ctx.lineTo(-r*0.05, r*0.3);
  ctx.closePath(); ctx.fill();
  /* 长吻 */
  ctx.fillStyle = white ? "#f1f5f9" : "#e2e8f0";
  ctx.beginPath(); ctx.ellipse(r*0.62, 0, r*0.46, r*0.34, 0, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = "#111827";
  ctx.beginPath(); ctx.ellipse(r*1.0, 0, r*0.2, r*0.24, 0, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.85)"; circle(ctx, r*1.06, -r*0.08, r*0.06); ctx.fill();
  /* 獠牙 */
  ctx.fillStyle = "#ffffff";
  [-1,1].forEach(function(sd){
    ctx.beginPath();
    ctx.moveTo(r*0.55, sd*r*0.3); ctx.lineTo(r*0.82, sd*r*0.52); ctx.lineTo(r*0.34, sd*r*0.34);
    ctx.closePath(); ctx.fill();
  });
  /* 红眼 */
  [-1,1].forEach(function(sd){
    ctx.fillStyle = "#ef4444"; ctx.shadowColor = "#ef4444"; ctx.shadowBlur = 7;
    circle(ctx, r*0.28, sd*r*0.34, r*0.11); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#fff"; circle(ctx, r*0.31, sd*r*0.31, r*0.04); ctx.fill();
  });
  ctx.restore();
  ctx.restore();
  if (c.flash > 0){
    circle(ctx, c.x, c.y, r*1.15);
    ctx.fillStyle = "rgba(255,255,255," + Math.min(0.72, c.flash*4.5) + ")"; ctx.fill();
  }
  shikiLabel(ctx, c);
}
function drawNue(ctx, c, t){
  /* 鵺：红色雷鸟——红羽翼大张扑扇、白面具脸、钩喙、羽冠、尾羽、电光 */
  var r = c.r, ang = Math.atan2(c.vy, c.vx);
  var flap = Math.sin(t*15 + c.uid*2);
  var diving = c.diveT > 0;
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,.38)";
  ctx.beginPath(); ctx.ellipse(c.x, c.y + r*1.05, r*0.95, r*0.2, 0, 0, Math.PI*2); ctx.fill();
  ctx.translate(c.x, c.y); ctx.rotate(ang); ctx.scale(1.18, 1.18);
  /* 尾羽扇 */
  for (var ti=-2; ti<=2; ti++){
    ctx.save(); ctx.rotate(ti*0.24);
    ctx.fillStyle = ti % 2 ? "#7f1d1d" : "#991b1b";
    ctx.beginPath(); ctx.ellipse(-r*1.25, 0, r*0.62, r*0.17, 0, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = "#ef4444";
    ctx.beginPath(); ctx.ellipse(-r*1.72, 0, r*0.2, r*0.13, 0, 0, Math.PI*2); ctx.fill();
    ctx.restore();
  }
  /* 双翼：三层羽毛，扑扇（俯冲时收拢后掠） */
  [-1,1].forEach(function(sd){
    ctx.save();
    ctx.translate(-r*0.1, sd*r*0.42);
    ctx.rotate(sd * (diving ? -0.95 : 0.28 + flap*0.42));
    for (var wi=0; wi<3; wi++){
      ctx.fillStyle = ["#450a0a", "#7f1d1d", "#b91c1c"][wi];
      ctx.beginPath();
      ctx.ellipse(-r*(0.35 + wi*0.34), sd*r*(0.52 + wi*0.34), r*(0.78 - wi*0.1), r*0.3, sd*-0.5, 0, Math.PI*2);
      ctx.fill();
      ctx.strokeStyle = "rgba(252,165,165,.6)"; ctx.lineWidth = 1.6; ctx.stroke();
    }
    /* 翼尖电光 */
    ctx.strokeStyle = "#fde047"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
    ctx.shadowColor = "#facc15"; ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(-r*1.35, sd*r*1.35); ctx.lineTo(-r*1.05, sd*r*1.05); ctx.lineTo(-r*1.3, sd*r*0.95); ctx.lineTo(-r*0.95, sd*r*0.7);
    ctx.stroke(); ctx.shadowBlur = 0;
    ctx.restore();
  });
  /* 躯干 */
  var bg = ctx.createRadialGradient(-r*0.25, -r*0.3, r*0.12, 0, 0, r*1.05);
  bg.addColorStop(0, "#dc2626"); bg.addColorStop(0.6, "#991b1b"); bg.addColorStop(1, "#450a0a");
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.ellipse(0, 0, r*0.95, r*0.74, 0, 0, Math.PI*2); ctx.fill();
  ctx.strokeStyle = "rgba(248,113,113,.85)"; ctx.lineWidth = 2; ctx.stroke();
  /* 胸羽鳞纹 */
  ctx.strokeStyle = "rgba(254,226,226,.8)"; ctx.lineWidth = 1.8;
  for (var pi=0; pi<3; pi++){
    ctx.beginPath(); ctx.arc(r*(0.05 + pi*0.26), 0, r*0.34, -1.1, 1.1); ctx.stroke();
  }
  /* 利爪 */
  ctx.strokeStyle = "#fbbf24"; ctx.lineWidth = r*0.13; ctx.lineCap = "round";
  [-1,1].forEach(function(sd){
    for (var ci=-1; ci<=1; ci++){
      ctx.beginPath();
      ctx.moveTo(-r*0.25, sd*r*0.5);
      ctx.quadraticCurveTo(-r*0.05, sd*r*0.85, r*0.28 + ci*r*0.14, sd*r*0.95);
      ctx.stroke();
    }
  });
  /* 头：白面具 + 羽冠 + 钩喙 */
  ctx.save(); ctx.translate(r*0.82, 0);
  ctx.fillStyle = "#ef4444";
  for (var hi=-2; hi<=2; hi++){
    ctx.save(); ctx.rotate(hi*0.34);
    ctx.beginPath(); ctx.ellipse(-r*0.52, 0, r*0.44, r*0.13, 0, 0, Math.PI*2); ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = "#fff7ed";
  ctx.beginPath(); ctx.ellipse(0, 0, r*0.56, r*0.52, 0, 0, Math.PI*2); ctx.fill();
  ctx.strokeStyle = "#991b1b"; ctx.lineWidth = 2; ctx.stroke();
  /* 面具纹 */
  ctx.strokeStyle = "#450a0a"; ctx.lineWidth = r*0.1;
  ctx.beginPath(); ctx.arc(-r*0.08, 0, r*0.36, -1.25, 1.25); ctx.stroke();
  /* 钩喙 */
  ctx.fillStyle = "#facc15";
  ctx.beginPath();
  ctx.moveTo(r*0.3, -r*0.3); ctx.lineTo(r*1.05, 0); ctx.lineTo(r*0.72, r*0.34); ctx.lineTo(r*0.3, r*0.3);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#a16207";
  ctx.beginPath();
  ctx.moveTo(r*0.72, r*0.34); ctx.lineTo(r*1.05, 0); ctx.lineTo(r*0.62, r*0.08);
  ctx.closePath(); ctx.fill();
  /* 眼睛 */
  [-1,1].forEach(function(sd){
    ctx.fillStyle = "#111827"; circle(ctx, r*0.16, sd*r*0.28, r*0.12); ctx.fill();
    ctx.fillStyle = "#fde047"; circle(ctx, r*0.19, sd*r*0.28, r*0.055); ctx.fill();
  });
  ctx.restore();
  ctx.restore();
  if (c.flash > 0){
    circle(ctx, c.x, c.y, r*1.15);
    ctx.fillStyle = "rgba(255,255,255," + Math.min(0.72, c.flash*4.5) + ")"; ctx.fill();
  }
  shikiLabel(ctx, c);
}
function drawOrochi(ctx, c, t){
  /* 大蛇：盘曲的粗壮蛇身（S 形节段+鳞纹）、抬起的蛇头、竖瞳、分叉舌、獠牙 */
  var r = c.r, ang = Math.atan2(c.vy, c.vx);
  var slither = Math.sin(t*9 + c.uid*2);
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,.42)";
  ctx.beginPath(); ctx.ellipse(c.x, c.y + r*0.95, r*1.15, r*0.22, 0, 0, Math.PI*2); ctx.fill();
  ctx.translate(c.x, c.y); ctx.rotate(ang); ctx.scale(1.12, 1.12);
  /* 蛇身：由尾到头一节节画，S 形摆动，越靠头越粗 */
  var segs = 9;
  for (var i=segs-1; i>=0; i--){
    var f = i/(segs-1);                 /* 0=头侧 1=尾尖 */
    var sx = r*0.55 - f*r*2.15;
    var sy = Math.sin(f*4.6 + t*9 + c.uid*2) * r*0.42 * (0.35 + f*0.65);
    var sr = r*(0.72 - f*0.46);
    var g = ctx.createRadialGradient(sx - sr*0.3, sy - sr*0.35, sr*0.12, sx, sy, sr*1.1);
    g.addColorStop(0, i % 2 ? "#6fae86" : "#5b9a72");
    g.addColorStop(0.65, "#35604a");
    g.addColorStop(1, "#173325");
    ctx.fillStyle = g;
    circle(ctx, sx, sy, sr); ctx.fill();
    /* 鳞纹弧 */
    ctx.strokeStyle = "rgba(167,243,208,.5)"; ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.arc(sx, sy, sr*0.68, -2.2, -0.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(sx, sy, sr*0.68, 0.9, 2.2); ctx.stroke();
    /* 背脊亮线 */
    ctx.fillStyle = "rgba(110,231,183,.85)";
    circle(ctx, sx, sy - sr*0.55, Math.max(1.6, sr*0.13)); ctx.fill();
  }
  /* 蛇头（抬起，前端） */
  ctx.save(); ctx.translate(r*0.95, slither*r*0.1);
  /* 分叉舌（伸缩） */
  var tongue = 0.65 + 0.35*Math.sin(t*11 + c.uid);
  ctx.strokeStyle = "#ef4444"; ctx.lineWidth = r*0.11; ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(r*0.72, 0); ctx.lineTo(r*(0.72 + 0.55*tongue), 0);
  ctx.moveTo(r*(0.72 + 0.55*tongue), 0); ctx.lineTo(r*(0.98 + 0.55*tongue), -r*0.24);
  ctx.moveTo(r*(0.72 + 0.55*tongue), 0); ctx.lineTo(r*(0.98 + 0.55*tongue), r*0.24);
  ctx.stroke();
  var hg = ctx.createRadialGradient(-r*0.15, -r*0.25, r*0.1, 0, 0, r*0.85);
  hg.addColorStop(0, "#7db894"); hg.addColorStop(0.6, "#3a6b4f"); hg.addColorStop(1, "#1a3a2a");
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.ellipse(0, 0, r*0.82, r*0.62, 0, 0, Math.PI*2); ctx.fill();
  ctx.strokeStyle = "rgba(110,231,183,.8)"; ctx.lineWidth = 2; ctx.stroke();
  /* 头顶鳞片 */
  ctx.strokeStyle = "rgba(167,243,208,.65)"; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(-r*0.18, 0, r*0.4, -1.2, 1.2); ctx.stroke();
  ctx.beginPath(); ctx.arc(r*0.12, 0, r*0.34, -1.2, 1.2); ctx.stroke();
  /* 张口獠牙 */
  ctx.fillStyle = "#7f1d1d";
  ctx.beginPath(); ctx.ellipse(r*0.58, 0, r*0.3, r*0.3, 0, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = "#ffffff";
  [-1,1].forEach(function(sd){
    ctx.beginPath();
    ctx.moveTo(r*0.52, sd*r*0.26); ctx.lineTo(r*0.92, sd*r*0.44); ctx.lineTo(r*0.34, sd*r*0.3);
    ctx.closePath(); ctx.fill();
  });
  /* 黄色竖瞳 */
  [-1,1].forEach(function(sd){
    ctx.fillStyle = "#facc15"; ctx.shadowColor = "#facc15"; ctx.shadowBlur = 7;
    ctx.beginPath(); ctx.ellipse(r*0.28, sd*r*0.36, r*0.15, r*0.15, 0, 0, Math.PI*2); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#111827";
    ctx.beginPath(); ctx.ellipse(r*0.3, sd*r*0.36, r*0.045, r*0.13, 0, 0, Math.PI*2); ctx.fill();
    /* 眉骨 */
    ctx.strokeStyle = "#12241a"; ctx.lineWidth = r*0.12; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(r*0.05, sd*r*0.52); ctx.lineTo(r*0.5, sd*r*0.42);
    ctx.stroke();
  });
  ctx.restore();
  ctx.restore();
  if (c.flash > 0){
    circle(ctx, c.x, c.y, r*1.15);
    ctx.fillStyle = "rgba(255,255,255," + Math.min(0.72, c.flash*4.5) + ")"; ctx.fill();
  }
  shikiLabel(ctx, c);
}

function drawElephant(ctx, c, t){
  /* 满象：灰蓝巨象——大耳、长鼻喷水、象牙、四足 */
  var r = c.r, ang = Math.atan2(c.vy, c.vx), step = Math.sin(t*7 + c.uid*2);
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,.42)";
  ctx.beginPath(); ctx.ellipse(c.x, c.y + r*0.95, r*1.05, r*0.22, 0, 0, Math.PI*2); ctx.fill();
  ctx.translate(c.x, c.y); ctx.rotate(ang);
  ctx.fillStyle = "#475569";
  [[0.5,-0.62,step],[0.5,0.62,-step],[-0.58,-0.62,-step],[-0.58,0.62,step]].forEach(function(L){
    ctx.save(); ctx.translate(L[0]*r, L[1]*r); ctx.rotate(L[2]*0.25);
    ctx.beginPath(); ctx.ellipse(0, 0, r*0.34, r*0.24, 0, 0, Math.PI*2); ctx.fill();
    ctx.restore();
  });
  var bg = ctx.createRadialGradient(-r*0.3, -r*0.35, r*0.15, 0, 0, r*1.3);
  bg.addColorStop(0, "#94a3b8"); bg.addColorStop(0.6, "#64748b"); bg.addColorStop(1, "#334155");
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.ellipse(0, 0, r*1.08, r*0.9, 0, 0, Math.PI*2); ctx.fill();
  ctx.strokeStyle = "rgba(125,211,252,.8)"; ctx.lineWidth = 2.4; ctx.stroke();
  [-1,1].forEach(function(sd){
    ctx.fillStyle = "#7c8da6";
    ctx.beginPath(); ctx.ellipse(r*0.52, sd*r*0.78, r*0.5, r*0.34, sd*0.5, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = "#cbd5e1";
    ctx.beginPath(); ctx.ellipse(r*0.52, sd*r*0.78, r*0.32, r*0.2, sd*0.5, 0, Math.PI*2); ctx.fill();
  });
  ctx.save(); ctx.translate(r*0.88, 0);
  var hg = ctx.createRadialGradient(-r*0.15, -r*0.2, r*0.1, 0, 0, r*0.8);
  hg.addColorStop(0, "#a8b8cc"); hg.addColorStop(1, "#475569");
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.ellipse(0, 0, r*0.66, r*0.62, 0, 0, Math.PI*2); ctx.fill();
  ctx.strokeStyle = "#64748b"; ctx.lineCap = "round"; ctx.lineWidth = r*0.3;
  ctx.beginPath();
  ctx.moveTo(r*0.5, 0);
  ctx.quadraticCurveTo(r*1.25, Math.sin(t*5 + c.uid)*r*0.18, r*1.55, r*0.28);
  ctx.stroke();
  ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = r*0.12;
  ctx.beginPath();
  ctx.moveTo(r*1.5, r*0.24); ctx.lineTo(r*1.95, r*0.4 + Math.sin(t*11)*r*0.08);
  ctx.stroke();
  ctx.fillStyle = "#f8fafc";
  [-1,1].forEach(function(sd){
    ctx.beginPath();
    ctx.moveTo(r*0.42, sd*r*0.42); ctx.lineTo(r*1.05, sd*r*0.72); ctx.lineTo(r*0.3, sd*r*0.58);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#111827"; circle(ctx, r*0.24, sd*r*0.34, r*0.1); ctx.fill();
    ctx.fillStyle = "#f8fafc";
  });
  ctx.restore();
  ctx.restore();
  if (c.flash > 0){
    circle(ctx, c.x, c.y, r*1.15);
    ctx.fillStyle = "rgba(255,255,255," + Math.min(0.72, c.flash*4.5) + ")"; ctx.fill();
  }
  shikiLabel(ctx, c);
}
function drawBull(ctx, c, t){
  /* 贯牛：黑牛冲刺——弯角、鼻环、蹄下火花 */
  var r = c.r, ang = Math.atan2(c.vy, c.vx), run = Math.sin(t*18 + c.uid*2);
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,.42)";
  ctx.beginPath(); ctx.ellipse(c.x, c.y + r*0.95, r*1.05, r*0.22, 0, 0, Math.PI*2); ctx.fill();
  ctx.translate(c.x, c.y); ctx.rotate(ang); ctx.scale(1.18, 1.18);
  ctx.strokeStyle = "#292524"; ctx.lineCap = "round"; ctx.lineWidth = r*0.2;
  ctx.beginPath();
  ctx.moveTo(-r*0.95, 0);
  ctx.quadraticCurveTo(-r*1.5, run*r*0.3, -r*1.65, -r*0.55 + run*r*0.25);
  ctx.stroke();
  ctx.fillStyle = "#1c1917";
  [[0.55,-0.6,run],[0.55,0.6,-run],[-0.6,-0.6,-run],[-0.6,0.6,run]].forEach(function(L){
    ctx.save(); ctx.translate(L[0]*r, L[1]*r); ctx.rotate(L[2]*0.55);
    ctx.beginPath(); ctx.ellipse(r*0.14, 0, r*0.44, r*0.2, 0, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = "#fbbf24";
    ctx.beginPath(); ctx.ellipse(r*0.52, 0, r*0.16, r*0.15, 0, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = "#1c1917";
    ctx.restore();
  });
  var bg = ctx.createRadialGradient(-r*0.3, -r*0.35, r*0.15, 0, 0, r*1.25);
  bg.addColorStop(0, "#57534e"); bg.addColorStop(0.55, "#292524"); bg.addColorStop(1, "#0c0a09");
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.ellipse(0, 0, r*1.1, r*0.84, 0, 0, Math.PI*2); ctx.fill();
  ctx.strokeStyle = "rgba(251,191,36,.85)"; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.save(); ctx.translate(r*0.95, 0);
  [-1,1].forEach(function(sd){
    ctx.strokeStyle = "#e7e5e4"; ctx.lineCap = "round"; ctx.lineWidth = r*0.22;
    ctx.beginPath();
    ctx.moveTo(-r*0.1, sd*r*0.5);
    ctx.quadraticCurveTo(r*0.25, sd*r*1.15, r*0.85, sd*r*1.05);
    ctx.stroke();
  });
  var hg = ctx.createRadialGradient(-r*0.15, -r*0.2, r*0.1, 0, 0, r*0.78);
  hg.addColorStop(0, "#44403c"); hg.addColorStop(1, "#1c1917");
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.ellipse(0, 0, r*0.68, r*0.6, 0, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = "#78716c";
  ctx.beginPath(); ctx.ellipse(r*0.58, 0, r*0.42, r*0.36, 0, 0, Math.PI*2); ctx.fill();
  ctx.strokeStyle = "#fbbf24"; ctx.lineWidth = r*0.13;
  circle(ctx, r*0.82, 0, r*0.2); ctx.stroke();
  [-1,1].forEach(function(sd){
    ctx.fillStyle = "#ef4444"; ctx.shadowColor = "#ef4444"; ctx.shadowBlur = 7;
    circle(ctx, r*0.24, sd*r*0.34, r*0.11); ctx.fill();
    ctx.shadowBlur = 0;
  });
  ctx.restore();
  ctx.restore();
  if (c.flash > 0){
    circle(ctx, c.x, c.y, r*1.15);
    ctx.fillStyle = "rgba(255,255,255," + Math.min(0.72, c.flash*4.5) + ")"; ctx.fill();
  }
  shikiLabel(ctx, c);
}
function drawToad(ctx, c, t){
  /* 蟾蜍：绿蛙蹲守——鼓眼、疣点、挡伤光环 */
  var r = c.r, hop = Math.abs(Math.sin(t*6 + c.uid*2)) * r*0.12;
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,.4)";
  ctx.beginPath(); ctx.ellipse(c.x, c.y + r*0.92, r*0.95, r*0.2, 0, 0, Math.PI*2); ctx.fill();
  ctx.translate(c.x, c.y - hop);
  if (c.toadGuard){
    ctx.strokeStyle = "rgba(134,239,172,.8)"; ctx.lineWidth = 3;
    ctx.shadowColor = "#4ade80"; ctx.shadowBlur = 12;
    circle(ctx, 0, 0, r*1.3 + Math.sin(t*6 + c.uid)*r*0.06); ctx.stroke();
    ctx.shadowBlur = 0;
  }
  var bg = ctx.createRadialGradient(-r*0.3, -r*0.4, r*0.12, 0, 0, r*1.15);
  bg.addColorStop(0, "#86efac"); bg.addColorStop(0.6, "#22c55e"); bg.addColorStop(1, "#14532d");
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.ellipse(0, 0, r*1.05, r*0.86, 0, 0, Math.PI*2); ctx.fill();
  ctx.strokeStyle = "rgba(187,247,208,.9)"; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.fillStyle = "rgba(20,83,45,.75)";
  [[-0.45,-0.3],[0.1,0.35],[-0.15,-0.55],[0.45,-0.15],[-0.6,0.25]].forEach(function(pt){
    circle(ctx, pt[0]*r, pt[1]*r, r*0.13); ctx.fill();
  });
  ctx.fillStyle = "#dcfce7";
  ctx.beginPath(); ctx.ellipse(0, r*0.42, r*0.58, r*0.34, 0, 0, Math.PI*2); ctx.fill();
  [-1,1].forEach(function(sd){
    ctx.fillStyle = "#22c55e";
    circle(ctx, sd*r*0.48, -r*0.72, r*0.3); ctx.fill();
    ctx.fillStyle = "#fef9c3";
    circle(ctx, sd*r*0.48, -r*0.72, r*0.21); ctx.fill();
    ctx.fillStyle = "#111827";
    ctx.beginPath(); ctx.ellipse(sd*r*0.48, -r*0.72, r*0.07, r*0.15, 0, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = "#16a34a";
    ctx.beginPath(); ctx.ellipse(sd*r*0.95, r*0.62, r*0.42, r*0.2, sd*0.5, 0, Math.PI*2); ctx.fill();
  });
  ctx.strokeStyle = "#14532d"; ctx.lineWidth = r*0.11; ctx.lineCap = "round";
  ctx.beginPath(); ctx.arc(0, -r*0.05, r*0.52, 0.25, Math.PI - 0.25); ctx.stroke();
  ctx.restore();
  if (c.flash > 0){
    circle(ctx, c.x, c.y, r*1.15);
    ctx.fillStyle = "rgba(255,255,255," + Math.min(0.72, c.flash*4.5) + ")"; ctx.fill();
  }
  shikiLabel(ctx, c);
}
function drawDeer(ctx, c, t){
  /* 圆鹿：白鹿回血——鹿角、绿光环、治愈光点 */
  var r = c.r, ang = Math.atan2(c.vy, c.vx), run = Math.sin(t*11 + c.uid*2);
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,.38)";
  ctx.beginPath(); ctx.ellipse(c.x, c.y + r*0.95, r*0.95, r*0.2, 0, 0, Math.PI*2); ctx.fill();
  ctx.translate(c.x, c.y); ctx.rotate(ang);
  ctx.strokeStyle = "rgba(74,222,128,.75)"; ctx.lineWidth = 3;
  ctx.shadowColor = "#4ade80"; ctx.shadowBlur = 13;
  circle(ctx, 0, 0, r*1.34 + Math.sin(t*5 + c.uid)*r*0.07); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#d6c7b2";
  [[0.5,-0.55,run],[0.5,0.55,-run],[-0.55,-0.55,-run],[-0.55,0.55,run]].forEach(function(L){
    ctx.save(); ctx.translate(L[0]*r, L[1]*r); ctx.rotate(L[2]*0.4);
    ctx.beginPath(); ctx.ellipse(r*0.1, 0, r*0.4, r*0.17, 0, 0, Math.PI*2); ctx.fill();
    ctx.restore();
  });
  var bg = ctx.createRadialGradient(-r*0.3, -r*0.35, r*0.12, 0, 0, r*1.2);
  bg.addColorStop(0, "#fef3c7"); bg.addColorStop(0.6, "#d6c7b2"); bg.addColorStop(1, "#92765a");
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.ellipse(0, 0, r*1.05, r*0.78, 0, 0, Math.PI*2); ctx.fill();
  ctx.strokeStyle = "rgba(253,230,138,.9)"; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,.9)";
  [[-0.4,-0.25],[0.05,0.3],[-0.1,-0.45]].forEach(function(pt){
    circle(ctx, pt[0]*r, pt[1]*r, r*0.13); ctx.fill();
  });
  ctx.save(); ctx.translate(r*0.9, 0);
  [-1,1].forEach(function(sd){
    ctx.strokeStyle = "#b45309"; ctx.lineCap = "round"; ctx.lineWidth = r*0.13;
    ctx.beginPath();
    ctx.moveTo(-r*0.15, sd*r*0.3);
    ctx.quadraticCurveTo(-r*0.65, sd*r*0.85, -r*1.05, sd*r*0.95);
    ctx.moveTo(-r*0.5, sd*r*0.68); ctx.lineTo(-r*0.72, sd*r*1.12);
    ctx.moveTo(-r*0.78, sd*r*0.86); ctx.lineTo(-r*1.12, sd*r*1.18);
    ctx.stroke();
  });
  var hg = ctx.createRadialGradient(-r*0.12, -r*0.2, r*0.08, 0, 0, r*0.72);
  hg.addColorStop(0, "#fff7ed"); hg.addColorStop(1, "#c9b299");
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.ellipse(0, 0, r*0.62, r*0.52, 0, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = "#292524";
  ctx.beginPath(); ctx.ellipse(r*0.55, 0, r*0.18, r*0.2, 0, 0, Math.PI*2); ctx.fill();
  [-1,1].forEach(function(sd){
    ctx.fillStyle = "#111827"; circle(ctx, r*0.2, sd*r*0.3, r*0.1); ctx.fill();
    ctx.fillStyle = "#4ade80"; circle(ctx, r*0.23, sd*r*0.3, r*0.045); ctx.fill();
  });
  ctx.restore();
  ctx.restore();
  if (c.flash > 0){
    circle(ctx, c.x, c.y, r*1.15);
    ctx.fillStyle = "rgba(255,255,255," + Math.min(0.72, c.flash*4.5) + ")"; ctx.fill();
  }
  shikiLabel(ctx, c);
}
function drawShikigami(ctx, c, t){
  if (c.shikiKind === "dogBlack" || c.shikiKind === "dogWhite" ||
      c.shikiKind === "gyokuken"){ drawGyokuken(ctx, c, t); return; }
  if (c.shikiKind === "nue"){ drawNue(ctx, c, t); return; }
  if (c.shikiKind === "snake"){ drawOrochi(ctx, c, t); return; }
  if (c.shikiKind === "elephant"){ drawElephant(ctx, c, t); return; }
  if (c.shikiKind === "bull"){ drawBull(ctx, c, t); return; }
  if (c.shikiKind === "toad"){ drawToad(ctx, c, t); return; }
  if (c.shikiKind === "deer"){ drawDeer(ctx, c, t); return; }
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,.4)";
  ctx.beginPath(); ctx.ellipse(c.x, c.y + c.r*0.92, c.r*0.78, c.r*0.2, 0, 0, Math.PI*2); ctx.fill();
  var x = c.x, y = c.y, r = c.r;
  var fade = c.isMahoraga ? 1 : Math.min(1, c.shikiLife / 1.2);
  ctx.globalAlpha = 0.35 + 0.65*fade;
  if (c.shikiKind === "rabbit"){
    /* 脱兔：长耳 */
    ctx.fillStyle = "#e7e5f4";
    [-1,1].forEach(function(sd){
      ctx.save(); ctx.translate(x + sd*r*0.42, y - r*0.82); ctx.rotate(sd*0.22 + Math.sin(t*9 + x)*0.06);
      ctx.beginPath(); ctx.ellipse(0, -r*0.55, r*0.24, r*0.68, 0, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = "#f9a8d4";
      ctx.beginPath(); ctx.ellipse(0, -r*0.55, r*0.11, r*0.46, 0, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = "#e7e5f4";
      ctx.restore();
    });
  }
  if (c.shikiKind === "gyokuken" || c.shikiKind === "dogBlack" || c.shikiKind === "dogWhite"){
    /* 玉犬：尖耳 */
    ctx.fillStyle = "#141b33";
    [-1,1].forEach(function(sd){
      ctx.beginPath();
      ctx.moveTo(x + sd*r*0.78, y - r*0.5);
      ctx.lineTo(x + sd*r*0.52, y - r*1.28);
      ctx.lineTo(x + sd*r*0.18, y - r*0.78);
      ctx.closePath(); ctx.fill();
    });
  }
  if (c.shikiKind === "nue"){
    /* 鵺：双翼 */
    [-1,1].forEach(function(sd){
      ctx.save(); ctx.translate(x + sd*r*0.8, y - r*0.3);
      ctx.rotate(sd * (0.45 + Math.sin(t*13 + x)*0.3));
      ctx.fillStyle = "#7c2d12";
      ctx.beginPath(); ctx.ellipse(sd*r*0.55, 0, r*0.72, r*0.3, sd*-0.35, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath(); ctx.ellipse(sd*r*0.62, r*0.08, r*0.5, r*0.17, sd*-0.35, 0, Math.PI*2); ctx.fill();
      ctx.restore();
    });
  }
  if (c.isMahoraga){
    /* 魔虚罗：身后大轮廓翼 + 头顶适应轮盘 */
    ctx.fillStyle = "rgba(231,229,228,.28)";
    [-1,1].forEach(function(sd){
      ctx.beginPath();
      ctx.moveTo(x + sd*r*0.7, y - r*0.5);
      ctx.quadraticCurveTo(x + sd*r*1.65, y - r*1.15, x + sd*r*1.5, y + r*0.25);
      ctx.quadraticCurveTo(x + sd*r*1.05, y + r*0.05, x + sd*r*0.78, y + r*0.55);
      ctx.closePath(); ctx.fill();
    });
  }
  /* 影子本体 */
  var bodyCol = c.isMahoraga ? "#e7e5e4" :
                c.shikiKind === "rabbit" ? "#f1f0fa" :
                c.shikiKind === "nue" ? "#450a0a" :
                c.shikiKind === "snake" ? "#1f2937" : "#141b33";
  var sg = ctx.createRadialGradient(x - r*0.35, y - r*0.4, r*0.1, x, y, r*1.12);
  sg.addColorStop(0, bodyCol); sg.addColorStop(1, c.isMahoraga ? "#a8a29e" : "#05081a");
  ctx.beginPath();
  if (c.isMahoraga) ctx.ellipse(x, y, r*0.7, r*1.05, 0, 0, Math.PI*2); /* 魔虚罗身体改瘦 */
  else ctx.arc(x, y, r, 0, Math.PI*2);
  ctx.fillStyle = sg; ctx.fill();
  ctx.save();
  ctx.beginPath();
  if (c.isMahoraga) ctx.ellipse(x, y, r*0.7, r*1.05, 0, 0, Math.PI*2);
  else ctx.arc(x, y, r, 0, Math.PI*2);
  ctx.clip();
  if (c.shikiKind === "gyokuken" || c.shikiKind === "dogBlack" || c.shikiKind === "dogWhite"){
    /* 白色额纹 + 獠牙纹（无表情） */
    ctx.fillStyle = "#f8fafc";
    ctx.beginPath(); ctx.ellipse(x, y - r*0.62, r*0.34, r*0.2, 0, 0, Math.PI*2); ctx.fill();
    for (var i=-2;i<=2;i++){
      ctx.beginPath();
      ctx.moveTo(x + i*r*0.3 - r*0.11, y + r*0.48);
      ctx.lineTo(x + i*r*0.3, y + r*0.82);
      ctx.lineTo(x + i*r*0.3 + r*0.11, y + r*0.48);
      ctx.closePath(); ctx.fill();
    }
  }
  if (c.shikiKind === "nue"){
    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    ctx.moveTo(x - r*0.2, y - r*0.1); ctx.lineTo(x + r*0.55, y + r*0.18); ctx.lineTo(x - r*0.2, y + r*0.42);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "rgba(253,224,71,.9)"; ctx.lineWidth = 2.2; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x - r*0.55, y - r*0.65); ctx.lineTo(x - r*0.25, y - r*0.2); ctx.lineTo(x - r*0.5, y - r*0.15); ctx.lineTo(x - r*0.15, y + r*0.3);
    ctx.stroke();
  }
  if (c.shikiKind === "snake"){
    ctx.strokeStyle = "rgba(165,180,252,.85)"; ctx.lineWidth = r*0.13; ctx.lineCap = "round";
    for (var si=0; si<3; si++){
      ctx.beginPath();
      ctx.arc(x, y + r*0.15, r*(0.82 - si*0.26), Math.PI*0.08, Math.PI*0.92);
      ctx.stroke();
    }
    ctx.strokeStyle = "#ef4444"; ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x + r*0.55, y - r*0.45); ctx.lineTo(x + r*0.95, y - r*0.62);
    ctx.moveTo(x + r*0.95, y - r*0.62); ctx.lineTo(x + r*1.12, y - r*0.78);
    ctx.moveTo(x + r*0.95, y - r*0.62); ctx.lineTo(x + r*1.16, y - r*0.5);
    ctx.stroke();
  }
  if (c.shikiKind === "rabbit"){
    ctx.fillStyle = "#c7d2fe";
    ctx.fillRect(x-r, y+r*0.5, r*2, r*0.5);
  }
  if (c.isMahoraga){
    ctx.fillStyle = "#292524";
    ctx.fillRect(x-r*0.7, y+r*0.42, r*1.4, r*0.66);
    ctx.strokeStyle = "#b45309"; ctx.lineWidth = r*0.07;
    for (var mi=-2; mi<=2; mi++){
      ctx.beginPath();
      ctx.moveTo(x + mi*r*0.28, y + r*0.42); ctx.lineTo(x + mi*r*0.28, y + r*1.08);
      ctx.stroke();
    }
    /* 头部突起 */
    ctx.fillStyle = "#d6d3d1";
    [-1,1].forEach(function(sd){
      ctx.beginPath();
      ctx.moveTo(x + sd*r*0.4, y - r*0.82);
      ctx.lineTo(x + sd*r*0.72, y - r*1.22);
      ctx.lineTo(x + sd*r*0.18, y - r*1.02);
      ctx.closePath(); ctx.fill();
    });
  }
  ctx.restore();
  if (c.isMahoraga){
    /* 适应轮盘：头顶旋转八辐轮 */
    var wy = y - r*1.52, wr = r*0.52;
    ctx.save(); ctx.translate(x, wy); ctx.rotate(t*1.6);
    ctx.strokeStyle = "#fbbf24"; ctx.lineWidth = 4;
    ctx.shadowColor = "#f59e0b"; ctx.shadowBlur = 12;
    circle(ctx, 0, 0, wr); ctx.stroke();
    for (var wi=0; wi<8; wi++){
      var wa = wi*Math.PI/4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(wa)*wr*0.25, Math.sin(wa)*wr*0.25);
      ctx.lineTo(Math.cos(wa)*wr, Math.sin(wa)*wr);
      ctx.stroke();
      ctx.fillStyle = "#fde68a";
      circle(ctx, Math.cos(wa)*wr, Math.sin(wa)*wr, 4.2); ctx.fill();
    }
    ctx.fillStyle = "#fff7ed";
    circle(ctx, 0, 0, wr*0.24); ctx.fill();
    ctx.restore();
    /* 退魔之剑 */
    ctx.save();
    ctx.translate(x + r*1.02, y + r*0.25); ctx.rotate(0.65 + Math.sin(t*3)*0.12);
    ctx.shadowColor = "rgba(231,229,228,.85)"; ctx.shadowBlur = 9;
    ctx.fillStyle = "#e7e5e4";
    ctx.beginPath();
    ctx.moveTo(r*1.25, 0); ctx.lineTo(r*0.25, -r*0.11); ctx.lineTo(0, -r*0.08);
    ctx.lineTo(0, r*0.08); ctx.lineTo(r*0.25, r*0.11);
    ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#44403c";
    ctx.fillRect(-r*0.38, -r*0.08, r*0.38, r*0.16);
    ctx.restore();
  }
  if (c.flash > 0){
    circle(ctx, x, y, r);
    ctx.fillStyle = "rgba(255,255,255," + Math.min(0.72, c.flash*4.5) + ")";
    ctx.fill();
  }
  if (c.bleed > 0){
    circle(ctx, x, y, r);
    ctx.fillStyle = "rgba(220,38,38,.28)"; ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}
/* 十影召唤物：嵌合兽鄂吐（上半身橘红+鹿角+鵺翼+蛇尾+电弧）/ 魔虚罗（瘦长身+适应轮盘+退魔之剑） */
function drawTenSummon(ctx, c, t){
  var x = c.x, y = c.y, r = c.r;
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,.42)";
  ctx.beginPath(); ctx.ellipse(x, y + r*0.94, r*0.82, r*0.2, 0, 0, Math.PI*2); ctx.fill();
  if (c.tenKind === "agito"){
    /* 鵺翼 */
    [-1,1].forEach(function(sd){
      ctx.save(); ctx.translate(x + sd*r*0.78, y - r*0.28);
      ctx.rotate(sd * (0.5 + Math.sin(t*9 + c.uid)*0.22));
      ctx.fillStyle = "#7c2d12";
      ctx.beginPath(); ctx.ellipse(sd*r*0.58, 0, r*0.78, r*0.3, sd*-0.35, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = "#f97316";
      ctx.beginPath(); ctx.ellipse(sd*r*0.66, r*0.1, r*0.52, r*0.16, sd*-0.35, 0, Math.PI*2); ctx.fill();
      ctx.restore();
    });
    /* 蛇尾 */
    ctx.strokeStyle = "#166534"; ctx.lineWidth = r*0.2; ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x - r*0.6, y + r*0.62);
    ctx.quadraticCurveTo(x - r*1.35, y + r*0.95 + Math.sin(t*6 + c.uid)*r*0.14, x - r*1.55, y + r*0.35);
    ctx.stroke();
    ctx.strokeStyle = "#ef4444"; ctx.lineWidth = Math.max(2, r*0.07);
    ctx.beginPath();
    ctx.moveTo(x - r*1.55, y + r*0.35); ctx.lineTo(x - r*1.78, y + r*0.2);
    ctx.moveTo(x - r*1.55, y + r*0.35); ctx.lineTo(x - r*1.8, y + r*0.48);
    ctx.stroke();
    /* 鹿角 */
    ctx.strokeStyle = "#d6c48f"; ctx.lineWidth = Math.max(2.6, r*0.11); ctx.lineCap = "round";
    [-1,1].forEach(function(sd){
      ctx.beginPath();
      ctx.moveTo(x + sd*r*0.42, y - r*0.78);
      ctx.quadraticCurveTo(x + sd*r*0.78, y - r*1.2, x + sd*r*0.72, y - r*1.52);
      ctx.stroke();
      ctx.lineWidth = Math.max(2, r*0.08);
      ctx.beginPath();
      ctx.moveTo(x + sd*r*0.62, y - r*1.08); ctx.lineTo(x + sd*r*1.0, y - r*1.28);
      ctx.moveTo(x + sd*r*0.72, y - r*1.34); ctx.lineTo(x + sd*r*1.04, y - r*1.5);
      ctx.stroke();
      ctx.lineWidth = Math.max(2.6, r*0.11);
    });
    /* 本体：上半身橘红色、下半身深青 + 虎纹 */
    var ag = ctx.createRadialGradient(x - r*0.35, y - r*0.4, r*0.1, x, y, r*1.12);
    ag.addColorStop(0, "#2dd4bf"); ag.addColorStop(0.55, "#0f766e"); ag.addColorStop(1, "#042f2e");
    circle(ctx, x, y, r); ctx.fillStyle = ag; ctx.fill();
    ctx.save(); circle(ctx, x, y, r); ctx.clip();
    var agUp = ctx.createLinearGradient(x, y - r, x, y + r*0.15);
    agUp.addColorStop(0, "#fdba74"); agUp.addColorStop(0.45, "#f97316"); agUp.addColorStop(1, "#c2410c");
    ctx.fillStyle = agUp;
    ctx.fillRect(x - r, y - r, r*2, r*1.08); /* 上半身橘红，分界在腰线稍下 */
    ctx.strokeStyle = "rgba(124,45,18,.9)"; ctx.lineWidth = r*0.13; ctx.lineCap = "round";
    [-0.62,-0.2,0.24,0.64].forEach(function(off){
      ctx.beginPath();
      ctx.moveTo(x + off*r - r*0.16, y - r*0.95);
      ctx.quadraticCurveTo(x + off*r, y, x + off*r - r*0.1, y + r*0.95);
      ctx.stroke();
    });
    ctx.fillStyle = "rgba(254,249,195,.9)";
    ctx.beginPath(); ctx.ellipse(x, y + r*0.52, r*0.52, r*0.34, 0, 0, Math.PI*2); ctx.fill();
    ctx.restore();
    /* 电弧 */
    ctx.strokeStyle = "rgba(253,224,71,.95)"; ctx.lineWidth = 2.4; ctx.lineCap = "round";
    ctx.shadowColor = "#facc15"; ctx.shadowBlur = 9;
    for (var ei=0; ei<3; ei++){
      var ea = t*2.4 + ei*Math.PI*2/3 + c.uid;
      var ex = x + Math.cos(ea)*r*1.08, ey = y + Math.sin(ea)*r*1.02;
      ctx.beginPath();
      ctx.moveTo(ex, ey);
      ctx.lineTo(ex + Math.cos(ea + 0.7)*r*0.34, ey + Math.sin(ea + 0.7)*r*0.34);
      ctx.lineTo(ex + Math.cos(ea + 0.2)*r*0.5, ey + Math.sin(ea + 0.2)*r*0.5);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
  } else {
    /* 魔虚罗：身后大轮廓翼 */
    ctx.fillStyle = "rgba(231,229,228,.28)";
    [-1,1].forEach(function(sd){
      ctx.beginPath();
      ctx.moveTo(x + sd*r*0.7, y - r*0.5);
      ctx.quadraticCurveTo(x + sd*r*1.65, y - r*1.15, x + sd*r*1.5, y + r*0.25);
      ctx.quadraticCurveTo(x + sd*r*1.05, y + r*0.05, x + sd*r*0.78, y + r*0.55);
      ctx.closePath(); ctx.fill();
    });
    /* 身体改瘦：瘦长椭圆，不再是球 */
    var mg = ctx.createRadialGradient(x - r*0.25, y - r*0.4, r*0.1, x, y, r*1.12);
    mg.addColorStop(0, "#e7e5e4"); mg.addColorStop(1, "#a8a29e");
    ctx.beginPath(); ctx.ellipse(x, y, r*0.7, r*1.05, 0, 0, Math.PI*2);
    ctx.fillStyle = mg; ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.ellipse(x, y, r*0.7, r*1.05, 0, 0, Math.PI*2); ctx.clip();
    ctx.fillStyle = "#292524";
    ctx.fillRect(x - r*0.7, y + r*0.42, r*1.4, r*0.66);
    ctx.strokeStyle = "#b45309"; ctx.lineWidth = r*0.07;
    for (var mi=-2; mi<=2; mi++){
      ctx.beginPath();
      ctx.moveTo(x + mi*r*0.28, y + r*0.42); ctx.lineTo(x + mi*r*0.28, y + r*1.08);
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = "#d6d3d1";
    [-1,1].forEach(function(sd){
      ctx.beginPath();
      ctx.moveTo(x + sd*r*0.4, y - r*0.82);
      ctx.lineTo(x + sd*r*0.72, y - r*1.22);
      ctx.lineTo(x + sd*r*0.18, y - r*1.02);
      ctx.closePath(); ctx.fill();
    });
    /* 适应轮盘：平时缓转，转动适应时快转发光 */
    var spinning = S && S.time < (c.tenWheelUntil || 0);
    var wy = y - r*1.52, wr = r*0.52;
    ctx.save(); ctx.translate(x, wy); ctx.rotate(t*(spinning ? 9 : 1.6));
    ctx.strokeStyle = "#fbbf24"; ctx.lineWidth = 4;
    ctx.shadowColor = "#f59e0b"; ctx.shadowBlur = spinning ? 22 : 12;
    circle(ctx, 0, 0, wr); ctx.stroke();
    for (var wi=0; wi<8; wi++){
      var wa = wi*Math.PI/4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(wa)*wr*0.25, Math.sin(wa)*wr*0.25);
      ctx.lineTo(Math.cos(wa)*wr, Math.sin(wa)*wr);
      ctx.stroke();
      ctx.fillStyle = "#fde68a";
      circle(ctx, Math.cos(wa)*wr, Math.sin(wa)*wr, 4.2); ctx.fill();
    }
    ctx.fillStyle = "#fff7ed";
    circle(ctx, 0, 0, wr*0.24); ctx.fill();
    ctx.restore();
    /* 退魔之剑 */
    ctx.save();
    ctx.translate(x + r*1.02, y + r*0.25); ctx.rotate(0.65 + Math.sin(t*3)*0.12);
    ctx.shadowColor = "rgba(231,229,228,.85)"; ctx.shadowBlur = 9;
    ctx.fillStyle = "#e7e5e4";
    ctx.beginPath();
    ctx.moveTo(r*1.25, 0); ctx.lineTo(r*0.25, -r*0.11); ctx.lineTo(0, -r*0.08);
    ctx.lineTo(0, r*0.08); ctx.lineTo(r*0.25, r*0.11);
    ctx.closePath(); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#44403c";
    ctx.fillRect(-r*0.38, -r*0.08, r*0.38, r*0.16);
    ctx.restore();
  }
  if (c.flash > 0 || c.bleed > 0){
    ctx.beginPath();
    if (c.tenKind === "mahoraga") ctx.ellipse(x, y, r*0.7, r*1.05, 0, 0, Math.PI*2);
    else ctx.arc(x, y, r, 0, Math.PI*2);
    if (c.flash > 0){
      ctx.fillStyle = "rgba(255,255,255," + Math.min(0.72, c.flash*4.5) + ")";
      ctx.fill();
    }
    if (c.bleed > 0){ ctx.fillStyle = "rgba(220,38,38,.28)"; ctx.fill(); }
  }
  ctx.restore();
  /* 名字（适应进度看下方血条上方标签） */
  ctx.save();
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
  ctx.font = "900 13px 'PingFang SC','Microsoft YaHei',sans-serif";
  ctx.strokeStyle = "rgba(0,0,0,.75)"; ctx.lineWidth = 4;
  var label, labelY;
  if (c.tenKind === "agito"){
    label = "鄂吐"; labelY = Math.max(14, y - r*1.72 - 8);
    ctx.fillStyle = "#fde68a";
  } else {
    label = "魔虚罗"; labelY = Math.max(14, y - r*2.22 - 12);
    ctx.fillStyle = "#fde68a";
  }
  ctx.strokeText(label, x, labelY);
  ctx.fillText(label, x, labelY);
  ctx.restore();
}
function drawClone(ctx, c, t){
  if (c.isTrueSphere){
    /* 真球：纯黑球体带白色纹路（原地图缩小一半、咒术交流会不变），移动缓慢；不画太极阴阳图案 */
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,.45)";
    ctx.beginPath(); ctx.ellipse(c.x, c.y + c.r*0.94, c.r*0.82, c.r*0.18, 0, 0, Math.PI*2); ctx.fill();
    ctx.translate(c.x, c.y);
    ctx.shadowColor = "rgba(248,250,252,.65)"; ctx.shadowBlur = 22;
    circle(ctx, 0, 0, c.r); ctx.fillStyle = "#050505"; ctx.fill();
    ctx.shadowBlur = 0;
    ctx.save();
    circle(ctx, 0, 0, c.r); ctx.clip();
    /* 白色纹路：缓慢转动的同心断弧 + 纬线弧 */
    ctx.strokeStyle = "rgba(255,255,255,.92)"; ctx.lineCap = "round";
    for (var tsi=0; tsi<3; tsi++){
      ctx.lineWidth = Math.max(2.6, c.r*0.065);
      ctx.beginPath();
      ctx.arc(0, 0, c.r*(0.82 - tsi*0.24), t*0.35 + tsi*1.15, t*0.35 + tsi*1.15 + Math.PI*1.35);
      ctx.stroke();
      ctx.lineWidth = Math.max(1.8, c.r*0.04);
      ctx.beginPath();
      ctx.arc(0, 0, c.r*(0.7 - tsi*0.24), -t*0.28 + tsi*2.1, -t*0.28 + tsi*2.1 + Math.PI*0.8);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = Math.max(1.8, c.r*0.04);
    [-0.55,0,0.55].forEach(function(fy){
      ctx.beginPath();
      ctx.ellipse(0, fy*c.r, c.r*0.96, c.r*0.3, 0, Math.PI*0.08, Math.PI*0.92);
      ctx.stroke();
    });
    ctx.fillStyle = "rgba(255,255,255,.95)";
    circle(ctx, 0, 0, c.r*0.09); ctx.fill();
    ctx.restore();
    if (c.flash > 0){
      ctx.fillStyle = "rgba(255,255,255," + Math.min(0.75, c.flash*3) + ")";
      circle(ctx, 0, 0, c.r); ctx.fill();
    }
    ctx.strokeStyle = "rgba(248,250,252,.95)"; ctx.lineWidth = 3;
    circle(ctx, 0, 0, c.r); ctx.stroke();
    ctx.strokeStyle = "rgba(156,163,175,.85)"; ctx.lineWidth = 2;
    ctx.setLineDash([10,8]); ctx.lineDashOffset = -t*26;
    circle(ctx, 0, 0, c.r + 6); ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    ctx.save();
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    ctx.font = "900 15px 'PingFang SC','Microsoft YaHei',sans-serif";
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "rgba(0,0,0,.78)"; ctx.lineWidth = 4;
    var tsTop = Math.max(16, c.y - c.r - 16);
    ctx.strokeText("真球", c.x, tsTop);
    ctx.fillText("真球", c.x, tsTop);
    ctx.restore();
    return;
  }
  if (c.isShark){
    /* 陀艮鲨鱼：灰蓝鲨鱼形，冲刺时张嘴露齿 */
    ctx.save();
    ctx.translate(c.x, c.y);
    var shA = Math.atan2(c.vy || 0, c.vx || 1);
    ctx.rotate(shA);
    var dashing = S && S.time < c.sharkDashUntil;
    ctx.fillStyle = "rgba(0,0,0,.42)";
    ctx.beginPath(); ctx.ellipse(0, c.r*0.9, c.r*1.15, c.r*0.2, 0, 0, Math.PI*2); ctx.fill();
    /* 尾鳍 */
    var wag = Math.sin(t*9 + c.uid) * c.r*0.18;
    ctx.fillStyle = "#3f5b7a";
    ctx.beginPath();
    ctx.moveTo(-c.r*0.95, 0);
    ctx.lineTo(-c.r*1.55, -c.r*0.62 + wag);
    ctx.lineTo(-c.r*1.38, wag*0.4);
    ctx.lineTo(-c.r*1.55, c.r*0.62 + wag);
    ctx.closePath(); ctx.fill();
    /* 背鳍 */
    ctx.beginPath();
    ctx.moveTo(-c.r*0.15, -c.r*0.55);
    ctx.quadraticCurveTo(c.r*0.15, -c.r*1.25, c.r*0.5, -c.r*0.5);
    ctx.closePath(); ctx.fill();
    /* 身体 */
    var shG = ctx.createLinearGradient(0, -c.r, 0, c.r);
    shG.addColorStop(0, "#7d9bb8"); shG.addColorStop(0.55, "#54748f"); shG.addColorStop(1, "#e8f1f8");
    ctx.fillStyle = shG;
    ctx.beginPath();
    ctx.moveTo(c.r*1.25, 0);
    ctx.quadraticCurveTo(c.r*0.55, -c.r*0.72, -c.r*0.5, -c.r*0.52);
    ctx.quadraticCurveTo(-c.r*1.08, -c.r*0.3, -c.r*1.02, 0);
    ctx.quadraticCurveTo(-c.r*1.08, c.r*0.3, -c.r*0.5, c.r*0.52);
    ctx.quadraticCurveTo(c.r*0.55, c.r*0.72, c.r*1.25, 0);
    ctx.closePath(); ctx.fill();
    if (c.flash > 0){ ctx.fillStyle = "rgba(255,255,255," + Math.min(0.8, c.flash*3.2) + ")"; ctx.fill(); }
    /* 眼睛 + 嘴 + 牙齿 */
    ctx.fillStyle = "#0b1220";
    circle(ctx, c.r*0.72, -c.r*0.22, Math.max(2, c.r*0.1)); ctx.fill();
    ctx.strokeStyle = "#0b1220"; ctx.lineWidth = Math.max(2, c.r*0.08); ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(c.r*0.55, c.r*0.3);
    ctx.quadraticCurveTo(c.r*0.95, c.r*(dashing ? 0.55 : 0.42), c.r*1.22, c.r*0.08);
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    for (var sti=0; sti<4; sti++){
      var stx = c.r*(0.68 + sti*0.15), sty = c.r*(0.36 - sti*0.05) + (dashing ? c.r*0.1 : 0);
      ctx.beginPath();
      ctx.moveTo(stx, sty); ctx.lineTo(stx + c.r*0.1, sty); ctx.lineTo(stx + c.r*0.05, sty + c.r*0.2);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    ctx.save();
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    var shTop = Math.max(16, c.y - c.r - 30);
    ctx.font = "900 13px 'PingFang SC','Microsoft YaHei',sans-serif";
    ctx.fillStyle = "#bae6fd";
    ctx.strokeStyle = "rgba(0,0,0,.72)"; ctx.lineWidth = 4;
    ctx.strokeText("鲨鱼", c.x, shTop + 4);
    ctx.fillText("鲨鱼", c.x, shTop + 4);
    ctx.restore();
    return;
  }
  if (c.isTwin){
    /* 真依：第二球，血量与霰弹进度看底部血条区 */
    ctx.save();
    ctx.fillStyle = "rgba(0,0,0,.42)";
    ctx.beginPath(); ctx.ellipse(c.x, c.y+c.r*0.92, c.r*0.78, c.r*0.2, 0, 0, Math.PI*2); ctx.fill();
    ctx.restore();
    drawBall(ctx, { type:"makimai", twinRole:"mai", x:c.x, y:c.y, r:c.r, hp:null,
      isClone:false, flash:c.flash, distort:0 }, t);
    ctx.save();
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    var maiTop = Math.max(16, c.y - c.r - 34);
    ctx.font = "900 13px 'PingFang SC','Microsoft YaHei',sans-serif";
    ctx.fillStyle = "#bbf7d0";
    ctx.strokeStyle = "rgba(0,0,0,.72)"; ctx.lineWidth = 4;
    var maiLabel = "真依";
    ctx.strokeText(maiLabel, c.x, maiTop + 4);
    ctx.fillText(maiLabel, c.x, maiTop + 4);
    ctx.restore();
    if (S && typeof ctrlIceFrozen === "function" && ctrlIceFrozen(c)){
      drawIceFrozen(ctx, c, t);
    } else if (S && S.time < c.freezeUntil){
      ctx.save();
      var mfs = c.r*2.3;
      ctx.strokeStyle = "#fde68a"; ctx.lineWidth = 4;
      ctx.fillStyle = "rgba(253,230,138,.1)";
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(c.x-mfs/2, c.y-mfs/2, mfs, mfs, 6); else ctx.rect(c.x-mfs/2,c.y-mfs/2,mfs,mfs);
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    return;
  }
  if (c.tenKind){ drawTenSummon(ctx, c, t); return; }
  if (c.isShikigami){ drawShikigami(ctx, c, t); return; }
  if (c.isCurse){ drawCurse(ctx, c, t); return; }
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,.35)";
  ctx.beginPath(); ctx.ellipse(c.x, c.y+c.r*0.92, c.r*0.75, c.r*0.2, 0, 0, Math.PI*2); ctx.fill();
  drawBall(ctx, { type:"mahito", x:c.x, y:c.y, r:c.r, hp:null, isClone:true,
    flash:c.flash, distort:0 }, t);
  ctx.restore();
}
