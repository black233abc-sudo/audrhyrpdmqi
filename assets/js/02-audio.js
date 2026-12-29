"use strict";
/* 音效：WebAudio 合成，无外部文件。sfx(名字) 播放，名字表在 SFX 里。 */
/* ================= 音效（WebAudio 合成，无外部文件） ================= */
var AC = null, masterGain = null, noiseBuf = null, muted = false;
var sfxLast = {}, sfxVoices = 0, sfxPlayed = {};
function unlockAudio(){
  try{
    if (!AC){
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      AC = new Ctx();
      masterGain = AC.createGain();
      masterGain.gain.value = muted ? 0 : 0.55;
      var comp = AC.createDynamicsCompressor();
      comp.threshold.value = -18; comp.ratio.value = 8; comp.attack.value = 0.003;
      masterGain.connect(comp); comp.connect(AC.destination);
      noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i=0;i<d.length;i++) d[i] = Math.random()*2 - 1;
    }
    if (AC.state === "suspended") AC.resume();
  }catch(e){}
}
function setMuted(m){
  muted = m;
  if (masterGain && AC) masterGain.gain.setTargetAtTime(m ? 0 : 0.55, AC.currentTime, 0.02);
  var btns = document.querySelectorAll(".soundToggle");
  for (var i=0;i<btns.length;i++){
    btns[i].textContent = m ? "🔇" : "🔊";
    btns[i].setAttribute("aria-label", m ? "打开音效" : "静音");
  }
}
function tone(type, f0, f1, dur, vol, delay){
  var t0 = AC.currentTime + (delay || 0);
  var o = AC.createOscillator(), g = AC.createGain();
  o.type = type;
  o.frequency.setValueAtTime(Math.max(20, f0), t0);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(masterGain);
  sfxVoices++; o.onended = function(){ sfxVoices--; };
  o.start(t0); o.stop(t0 + dur + 0.05);
}
function noiseHit(dur, vol, fType, f0, f1, delay, q){
  var t0 = AC.currentTime + (delay || 0);
  var src = AC.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  var flt = AC.createBiquadFilter(); flt.type = fType; flt.Q.value = q || 0.8;
  flt.frequency.setValueAtTime(f0, t0);
  flt.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur);
  var g = AC.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(flt); flt.connect(g); g.connect(masterGain);
  sfxVoices++; src.onended = function(){ sfxVoices--; };
  src.start(t0, Math.random() * 0.5); src.stop(t0 + dur + 0.05);
}
var SFX = {
  click: function(v){ tone("square", 660, 520, 0.06, 0.07*v); },
  wall: function(v){ tone("sine", 150, 85, 0.09, 0.11*v); noiseHit(0.05, 0.045*v, "lowpass", 520, 200); },
  hit: function(v){ tone("sine", 195, 65, 0.16, 0.27*v); noiseHit(0.07, 0.11*v, "bandpass", 950, 420, 0, 1.2); },
  cloneHit: function(v){ tone("sine", 270, 125, 0.09, 0.09*v); },
  pop: function(v){ tone("sine", 520, 85, 0.16, 0.14*v); },
  explode: function(v){ tone("sine", 125, 32, 0.6, 0.42*v); noiseHit(0.5, 0.26*v, "lowpass", 1900, 110); },
  ao: function(v){ tone("sine", 740, 175, 0.55, 0.13*v); noiseHit(0.55, 0.1*v, "bandpass", 1500, 320, 0, 4); },
  aoHit: function(v){ tone("sine", 310, 95, 0.2, 0.18*v); },
  akaCast: function(v){ noiseHit(0.18, 0.11*v, "lowpass", 420, 1700); tone("sawtooth", 175, 430, 0.18, 0.045*v); },
  akaHit: function(v){ tone("sine", 155, 40, 0.35, 0.38*v); noiseHit(0.3, 0.23*v, "lowpass", 1250, 150); },
  murasakiCharge: function(v){ tone("sawtooth", 160, 880, 0.55, 0.06*v); tone("sine", 320, 1760, 0.55, 0.045*v); },
  murasakiCast: function(v){ noiseHit(0.32, 0.13*v, "bandpass", 620, 2500, 0, 2); tone("sine", 880, 440, 0.3, 0.08*v); },
  murasakiHit: function(v){ tone("sine", 118, 29, 0.65, 0.5*v); noiseHit(0.55, 0.3*v, "lowpass", 2100, 95); tone("square", 92, 44, 0.42, 0.11*v); },
  barrierBlock: function(v){ tone("square", 1180, 1180, 0.12, 0.06*v); tone("sine", 1770, 1770, 0.2, 0.05*v, 0.02); },
  barrierUp: function(v){ tone("sine", 520, 1040, 0.25, 0.055*v); },
  slash: function(v){ noiseHit(0.14, 0.15*v, "bandpass", 6200, 1500, 0, 2); tone("triangle", 2400, 920, 0.1, 0.04*v); },
  /* 零解连斩：带通噪声破风 + 低通闷响 + 低音正弦闷击，打击感重；v>=1.6 为最后一斩、闷击更大 */
  zeroSlash: function(v){
    noiseHit(0.16, 0.2*v, "bandpass", 2600, 420, 0, 1.6);
    noiseHit(0.2, 0.16*v, "lowpass", 900, 160);
    if (v >= 1.6){ tone("sine", 96, 36, 0.42, 0.5*v); noiseHit(0.34, 0.22*v, "lowpass", 1300, 110); }
    else tone("sine", 88, 42, 0.24, 0.34*v);
  },
  arrowCast: function(v){ noiseHit(0.2, 0.09*v, "bandpass", 900, 2700, 0, 1.6); },
  arrowHit: function(v){ noiseHit(0.35, 0.17*v, "lowpass", 1650, 380); tone("sine", 300, 90, 0.2, 0.1*v); },
  domainCharge: function(v){ tone("sawtooth", 68, 138, 0.8, 0.07*v); noiseHit(0.8, 0.05*v, "lowpass", 240, 90); },
  domain: function(v){ tone("sine", 64, 48, 1.25, 0.4*v); tone("triangle", 196, 183, 0.95, 0.11*v); noiseHit(0.85, 0.14*v, "lowpass", 320, 75); },
  freeze: function(v){ tone("square", 1560, 1560, 0.16, 0.055*v); tone("sine", 2340, 2340, 0.32, 0.045*v, 0.03); },
  cloneSpawn: function(v){ tone("sine", 430, 140, 0.18, 0.11*v); tone("sine", 300, 520, 0.14, 0.05*v, 0.07); },
  absorb: function(v){ tone("sine", 300, 920, 0.45, 0.11*v); tone("sine", 1320, 1320, 0.3, 0.055*v, 0.36); },
  heal: function(v){ tone("triangle", 880, 880, 0.16, 0.09*v); tone("triangle", 1175, 1175, 0.24, 0.09*v, 0.1); },
  transform: function(v){ tone("sine", 500, 255, 0.22, 0.09*v); tone("sine", 380, 650, 0.2, 0.07*v, 0.11); },
  burnTick: function(v){ noiseHit(0.12, 0.05*v, "lowpass", 950, 300); },
  orbSpawn: function(v){ tone("sine", 380, 620, 0.22, 0.05*v); },
  orbEat: function(v){ tone("sine", 520, 150, 0.18, 0.14*v); tone("sine", 300, 760, 0.24, 0.1*v, 0.13); },
  orbBreak: function(v){ noiseHit(0.16, 0.14*v, "bandpass", 1800, 500, 0, 1.6); tone("sine", 340, 120, 0.16, 0.1*v); },
  curseSummon: function(v){ tone("sine", 220, 90, 0.3, 0.12*v); tone("triangle", 440, 660, 0.2, 0.05*v, 0.08); },
  spit: function(v){ tone("sine", 700, 260, 0.14, 0.07*v); },
  vortexShot: function(v){ noiseHit(0.4, 0.16*v, "bandpass", 500, 2200, 0, 2); tone("sawtooth", 120, 480, 0.38, 0.07*v); },
  slotStart: function(v){ tone("square", 880, 1320, 0.14, 0.07*v); },
  slotTick: function(v){ tone("square", 1560, 1560, 0.04, 0.05*v); },
  train: function(v){ tone("sawtooth", 370, 370, 0.42, 0.1*v); tone("sawtooth", 466, 466, 0.42, 0.1*v, 0.02); noiseHit(0.7, 0.18*v, "lowpass", 700, 180, 0.1); tone("sine", 82, 55, 0.7, 0.3*v, 0.1); },
  door: function(v){ tone("sine", 240, 70, 0.2, 0.32*v); noiseHit(0.14, 0.16*v, "bandpass", 900, 300); tone("square", 1175, 1175, 0.16, 0.06*v, 0.05); },
  fever: function(v){ [659,784,988].forEach(function(f,i){ tone("triangle", f, f, 0.2, 0.12*v, i*0.09); }); },
  jackpot: function(v){ [523,659,784,1047,1319,1568].forEach(function(f,i){ tone("triangle", f, f, 0.36, 0.15*v, i*0.11); }); noiseHit(0.6, 0.08*v, "highpass", 4000, 6000, 0.2); },
  spear: function(v){ noiseHit(0.13, 0.14*v, "bandpass", 5400, 1400, 0, 2.2); tone("triangle", 1900, 620, 0.14, 0.05*v); tone("sine", 220, 70, 0.18, 0.16*v, 0.03); },
  yun: function(v){ noiseHit(0.42, 0.17*v, "bandpass", 500, 2400, 0, 2.4); noiseHit(0.42, 0.12*v, "bandpass", 2400, 600, 0.05, 2.4); },
  teleport: function(v){ noiseHit(0.22, 0.13*v, "bandpass", 3400, 500, 0, 2.4); tone("sine", 1240, 310, 0.2, 0.07*v); tone("sine", 310, 1240, 0.16, 0.05*v, 0.12); },
  chain: function(v){ [2600,3400,2100].forEach(function(f,i){ tone("square", f, f*0.94, 0.07, 0.05*v, i*0.06); }); noiseHit(0.2, 0.08*v, "highpass", 3600, 5200); },
  zap: function(v){ tone("sawtooth", 2400, 480, 0.16, 0.07*v); noiseHit(0.14, 0.12*v, "highpass", 4200, 6800); },
  thunder: function(v){ noiseHit(0.28, 0.3*v, "highpass", 2600, 900); tone("sine", 150, 34, 0.55, 0.46*v, 0.04); noiseHit(0.5, 0.24*v, "lowpass", 1700, 120, 0.04); },
  beast: function(v){ tone("sawtooth", 110, 220, 0.5, 0.1*v); tone("sawtooth", 1650, 520, 0.4, 0.05*v, 0.08); noiseHit(0.45, 0.1*v, "highpass", 3800, 6000, 0.05); },
  bloodShot: function(v){ noiseHit(0.22, 0.15*v, "bandpass", 2600, 700, 0, 2.2); tone("sawtooth", 520, 180, 0.2, 0.06*v); },
  bloodBounce: function(v){ tone("sine", 340, 190, 0.09, 0.07*v); noiseHit(0.07, 0.06*v, "bandpass", 1800, 700, 0, 2); },
  bloodHit: function(v){ tone("sine", 210, 55, 0.3, 0.34*v); noiseHit(0.26, 0.2*v, "lowpass", 1500, 220); },
  supernova: function(v){ tone("sine", 150, 42, 0.5, 0.4*v); noiseHit(0.45, 0.24*v, "lowpass", 1900, 160); tone("sine", 620, 1240, 0.3, 0.06*v); },
  bloodArmor: function(v){ tone("sine", 180, 90, 0.55, 0.28*v); noiseHit(0.5, 0.14*v, "lowpass", 700, 180); tone("triangle", 440, 660, 0.35, 0.08*v, 0.08); },
  shadowSummon: function(v){ tone("sine", 420, 120, 0.34, 0.12*v); noiseHit(0.3, 0.09*v, "lowpass", 900, 240); },
  dogBite: function(v){ tone("sine", 260, 110, 0.12, 0.14*v); noiseHit(0.09, 0.1*v, "bandpass", 1300, 500, 0, 1.6); },
  snakeWrap: function(v){ noiseHit(0.34, 0.12*v, "bandpass", 600, 1800, 0, 2.4); tone("sine", 300, 520, 0.3, 0.07*v); },
  shadowStep: function(v){ noiseHit(0.26, 0.14*v, "bandpass", 500, 2800, 0, 2.6); tone("sine", 240, 720, 0.24, 0.07*v); },
  mahoraga: function(v){ tone("sine", 58, 44, 1.1, 0.42*v); tone("triangle", 174, 165, 0.9, 0.12*v, 0.05); noiseHit(0.8, 0.16*v, "lowpass", 420, 90); [523,659,784].forEach(function(f,i){ tone("triangle", f, f, 0.3, 0.08*v, 0.15+i*0.13); }); },
  adaptWheel: function(v){ [392,523,659].forEach(function(f,i){ tone("triangle", f, f, 0.26, 0.1*v, i*0.1); }); noiseHit(0.3, 0.07*v, "highpass", 3200, 5200); },
  skyNet: function(v){ tone("sine", 920, 1840, 0.22, 0.09*v); noiseHit(0.2, 0.1*v, "bandpass", 1800, 4200, 0, 3); },
  thinIce: function(v){ noiseHit(0.3, 0.2*v, "highpass", 3200, 6800); tone("square", 2100, 900, 0.24, 0.07*v); tone("sine", 170, 60, 0.3, 0.3*v, 0.03); },
  spaceFold: function(v){ noiseHit(0.26, 0.14*v, "bandpass", 4200, 700, 0, 3); tone("sine", 1560, 390, 0.24, 0.08*v); tone("sine", 390, 1560, 0.18, 0.06*v, 0.13); },
  rikaClaw: function(v){ noiseHit(0.18, 0.18*v, "bandpass", 5200, 1100, 0, 2); tone("sawtooth", 320, 110, 0.2, 0.07*v); },
  copyStore: function(v){ tone("triangle", 784, 784, 0.14, 0.09*v); tone("triangle", 1175, 1175, 0.2, 0.09*v, 0.09); },
  copyRelease: function(v){ tone("triangle", 523, 1047, 0.28, 0.11*v); noiseHit(0.24, 0.08*v, "bandpass", 1200, 3000, 0, 2); },
  swordWave: function(v){ noiseHit(0.2, 0.16*v, "bandpass", 6800, 1600, 0, 2); tone("triangle", 2600, 980, 0.16, 0.05*v); },
  gojoDomain: function(v){ tone("sine", 392, 388, 1.4, 0.2*v); tone("sine", 587, 580, 1.2, 0.14*v, 0.05); tone("sine", 98, 82, 1.4, 0.34*v); noiseHit(0.9, 0.09*v, "bandpass", 900, 2400, 0, 3); },
  blackFlash: function(v){ tone("sine", 130, 30, 0.55, 0.5*v); noiseHit(0.4, 0.3*v, "lowpass", 1600, 90); tone("sawtooth", 2200, 300, 0.28, 0.08*v); },
  dashPunch: function(v){ noiseHit(0.22, 0.16*v, "bandpass", 600, 2600, 0, 2); tone("sine", 320, 90, 0.2, 0.16*v); },
  divergent: function(v){ tone("sine", 240, 60, 0.24, 0.3*v); noiseHit(0.16, 0.14*v, "bandpass", 1100, 400, 0, 1.4); },
  soulSlash: function(v){ noiseHit(0.3, 0.18*v, "bandpass", 5200, 900, 0, 2.4); tone("triangle", 1500, 500, 0.3, 0.08*v); },
  hairCannon: function(v){ noiseHit(0.26, 0.18*v, "bandpass", 900, 3200, 0, 1.8); tone("sawtooth", 240, 720, 0.2, 0.06*v); },
  granite: function(v){ tone("sine", 110, 36, 0.5, 0.42*v); noiseHit(0.42, 0.26*v, "lowpass", 1400, 140); },
  overload: function(v){ tone("sawtooth", 180, 880, 0.5, 0.09*v); noiseHit(0.5, 0.12*v, "bandpass", 500, 2400, 0, 2); },
  erupt: function(v){ tone("sine", 95, 34, 0.65, 0.46*v); noiseHit(0.55, 0.28*v, "lowpass", 1800, 120); },
  meteor: function(v){ noiseHit(0.5, 0.14*v, "bandpass", 400, 1800, 0, 1.6); tone("sine", 500, 120, 0.5, 0.1*v); },
  jogoDomain: function(v){ tone("sine", 70, 50, 1.2, 0.4*v); noiseHit(0.9, 0.16*v, "lowpass", 500, 110); tone("triangle", 220, 208, 0.9, 0.1*v, 0.05); },
  nailShot: function(v){ noiseHit(0.12, 0.1*v, "bandpass", 4200, 1600, 0, 2); },
  nailStick: function(v){ tone("square", 1900, 1200, 0.09, 0.07*v); noiseHit(0.08, 0.09*v, "bandpass", 3000, 1200, 0, 2); },
  resonance: function(v){ tone("sine", 150, 42, 0.5, 0.42*v); noiseHit(0.4, 0.22*v, "bandpass", 2600, 600, 0, 2); [1560,2080].forEach(function(f,i){ tone("square", f, f*0.9, 0.16, 0.05*v, i*0.05); }); },
  hairpin: function(v){ noiseHit(0.18, 0.14*v, "bandpass", 4800, 1400, 0, 2.2); tone("sine", 260, 80, 0.22, 0.2*v, 0.06); },
  dollBlock: function(v){ noiseHit(0.2, 0.16*v, "bandpass", 900, 300, 0, 1.6); tone("triangle", 660, 440, 0.2, 0.08*v); },
  ratioCrit: function(v){ noiseHit(0.16, 0.18*v, "bandpass", 5600, 1500, 0, 2); tone("triangle", 2200, 900, 0.14, 0.06*v); },
  dragonRoar: function(v){ tone("sawtooth", 90, 210, 0.65, 0.12*v); noiseHit(0.6, 0.14*v, "bandpass", 300, 1400, 0, 2); tone("triangle", 660, 990, 0.4, 0.06*v, 0.12); },
  slitBind: function(v){ noiseHit(0.3, 0.12*v, "bandpass", 2400, 700, 0, 3); tone("square", 1560, 1560, 0.14, 0.05*v); tone("sine", 196, 98, 0.4, 0.14*v, 0.05); },
  hairMissile: function(v){ noiseHit(0.18, 0.11*v, "bandpass", 1200, 3600, 0, 2); tone("sawtooth", 420, 980, 0.16, 0.045*v); },
  maiShot: function(v){ noiseHit(0.1, 0.16*v, "bandpass", 2600, 700, 0, 1.6); tone("square", 720, 180, 0.09, 0.07*v); },
  makiSweep: function(v){ noiseHit(0.34, 0.18*v, "bandpass", 600, 2600, 0, 2.2); tone("sine", 180, 60, 0.28, 0.22*v, 0.05); },
  makiDash: function(v){ noiseHit(0.24, 0.16*v, "bandpass", 500, 3000, 0, 2); tone("sawtooth", 300, 900, 0.2, 0.05*v); },
  twinAwaken: function(v){ tone("sine", 82, 55, 0.9, 0.4*v); [392,523,659,784].forEach(function(f,i){ tone("triangle", f, f, 0.4, 0.13*v, 0.08+i*0.12); }); noiseHit(0.7, 0.14*v, "lowpass", 900, 160, 0.05); },
  twinResonance: function(v){ tone("triangle", 880, 880, 0.22, 0.12*v); tone("triangle", 1319, 1319, 0.34, 0.12*v, 0.1); },
  wallSlash: function(v){ noiseHit(0.24, 0.18*v, "bandpass", 6400, 1200, 0, 2); tone("triangle", 2400, 800, 0.18, 0.05*v); },
  count: function(v){ tone("square", 440, 440, 0.13, 0.11*v); },
  go: function(v){ tone("square", 880, 880, 0.36, 0.15*v); tone("sine", 440, 440, 0.36, 0.1*v); },
  win: function(v){ [523,659,784,1047].forEach(function(f,i){ tone("triangle", f, f, 0.34, 0.15*v, i*0.13); }); },
  draw: function(v){ tone("triangle", 392, 392, 0.3, 0.13*v); tone("triangle", 370, 370, 0.42, 0.13*v, 0.24); },
  garuda: function(v){ noiseHit(0.3, 0.13*v, "bandpass", 700, 2800, 0, 2.2); tone("triangle", 980, 1560, 0.24, 0.06*v); },
  blackHole: function(v){ tone("sine", 320, 42, 0.9, 0.34*v); noiseHit(0.8, 0.16*v, "lowpass", 1400, 90); },
  hanamiSeed: function(v){ tone("triangle", 520, 880, 0.22, 0.09*v); tone("triangle", 780, 1170, 0.2, 0.07*v, 0.09); },
  hanamiBind: function(v){ noiseHit(0.34, 0.14*v, "bandpass", 500, 1600, 0, 2.2); tone("sine", 240, 120, 0.34, 0.16*v); },
  hanamiField: function(v){ [392,523,659,784].forEach(function(f,i){ tone("triangle", f, f, 0.42, 0.11*v, i*0.11); }); noiseHit(0.6, 0.09*v, "bandpass", 700, 2200, 0, 2); },
  dagonFish: function(v){ noiseHit(0.16, 0.09*v, "bandpass", 900, 2400, 0, 2); tone("sine", 660, 990, 0.14, 0.05*v); },
  dagonAwaken: function(v){ tone("sine", 70, 46, 1.1, 0.4*v); noiseHit(0.9, 0.18*v, "lowpass", 900, 140); [523,659,784].forEach(function(f,i){ tone("triangle", f, f, 0.3, 0.09*v, 0.12+i*0.12); }); },
  judge: function(v){ tone("sine", 82, 58, 1.1, 0.38*v); [330,415,494].forEach(function(f,i){ tone("triangle", f, f, 0.4, 0.1*v, 0.1+i*0.14); }); },
  gavel: function(v){ tone("sine", 190, 70, 0.22, 0.34*v); noiseHit(0.12, 0.2*v, "bandpass", 1100, 420, 0, 1.4); },
  giantIce: function(v){ noiseHit(0.45, 0.16*v, "bandpass", 500, 2600, 0, 2); tone("sine", 880, 180, 0.42, 0.12*v); },
  giantIceHit: function(v){ tone("sine", 105, 32, 0.6, 0.48*v); noiseHit(0.5, 0.3*v, "highpass", 2400, 700); tone("square", 1900, 700, 0.3, 0.08*v, 0.02); },
  yorozuLine: function(v){ noiseHit(0.18, 0.16*v, "bandpass", 5200, 1400, 0, 2.4); tone("triangle", 2100, 760, 0.16, 0.06*v); tone("sine", 320, 120, 0.18, 0.1*v, 0.02); },
  yorozuBind: function(v){ noiseHit(0.34, 0.14*v, "bandpass", 900, 2600, 0, 2.6); [1240,1860,2480].forEach(function(f,i){ tone("square", f, f*0.92, 0.1, 0.05*v, i*0.06); }); },
  yorozuBlock: function(v){ tone("square", 1560, 1560, 0.12, 0.07*v); tone("sine", 780, 780, 0.2, 0.08*v, 0.02); noiseHit(0.14, 0.1*v, "bandpass", 2800, 900, 0, 2); },
  yorozuArmor: function(v){ tone("sine", 140, 70, 0.6, 0.34*v); noiseHit(0.45, 0.16*v, "bandpass", 700, 2200, 0, 2); [880,1175,1568].forEach(function(f,i){ tone("triangle", f, f, 0.28, 0.09*v, 0.06+i*0.09); }); },
  trueSphere: function(v){ tone("sine", 62, 42, 1.1, 0.44*v); tone("triangle", 186, 174, 0.9, 0.12*v, 0.05); noiseHit(0.8, 0.14*v, "lowpass", 520, 110); }
};
var SFX_GAP = { wall:90, hit:80, cloneHit:110, slash:120, zeroSlash:70, /* 零解每 0.1 秒一斩，间隔须小于 100ms 才不吃连斩音效 */
  cloneSpawn:170, transform:190, burnTick:460, pop:120, aoHit:150,
  spit:200, curseSummon:160, slotTick:70,
  zap:90, thunder:200, spear:130, chain:160, bloodBounce:110, dogBite:160, shadowSummon:180,
  skyNet:140, thinIce:180, spaceFold:180, rikaClaw:170, copyStore:200, copyRelease:200, swordWave:150,
  nailShot:160, nailStick:160, divergent:150, hairCannon:180, lavaTick:460, maiShot:140 };
function sfx(name, vol){
  if (!AC || muted || (typeof S !== "undefined" && S && S.headless)) return;
  var now = performance.now();
  var gap = (SFX_GAP[name] || 55) * (typeof speedMul !== "undefined" && speedMul === 2 ? 1.6 : 1);
  if (sfxLast[name] && now - sfxLast[name] < gap) return;
  if (sfxVoices > 14) return;
  sfxLast[name] = now;
  sfxPlayed[name] = (sfxPlayed[name] || 0) + 1;
  try{ if (SFX[name]) SFX[name](vol == null ? 1 : vol); }catch(e){}
}
