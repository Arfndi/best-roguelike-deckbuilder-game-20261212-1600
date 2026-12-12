'use strict';
/* Zephyr Ledger — all canvas drawing.
   The whole game renders into a fixed 1280x480 stage (the screenshot
   size), scaled by CSS to fit the window. Every frame rebuilds the
   clickable-region list ZL.ui so main.js can route mouse and keyboard
   without duplicating layout math. Art is hand-drawn vector shapes:
   sky, clouds, floating isles, the airship, hero and sky-beasts. */
var ZL = window.ZL || {};
ZL.W = 1280;
ZL.H = 480;
ZL.ui = [];

ZL.registerHit = function (x, y, w, h, action, data) {
  ZL.ui.push({ x: x, y: y, w: w, h: h, action: action, data: data });
};

ZL.roundRect = function (ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

ZL.text = function (ctx, str, x, y, size, color, align, weight) {
  ctx.fillStyle = color || '#fff';
  ctx.font = (weight || 'bold') + ' ' + size + 'px Georgia, serif';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
};

ZL.wrapText = function (ctx, str, x, y, maxWidth, lineHeight, size, color, align) {
  ctx.font = 'bold ' + size + 'px Georgia, serif';
  var words = String(str).split(' ');
  var lines = [];
  var line = '';
  words.forEach(function (word) {
    var trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  });
  if (line) lines.push(line);
  lines.forEach(function (l, i) {
    ZL.text(ctx, l, x, y + i * lineHeight, size, color, align || 'center');
  });
  return lines.length;
};

/* ---------- scenery ---------- */

ZL.drawSky = function (ctx, mood, time) {
  var grad = ctx.createLinearGradient(0, 0, 0, ZL.H);
  if (mood === 'boss') {
    grad.addColorStop(0, '#2c1a4d'); grad.addColorStop(0.55, '#6c3483'); grad.addColorStop(1, '#c86b4a');
  } else if (mood === 'dusk') {
    grad.addColorStop(0, '#35507a'); grad.addColorStop(0.6, '#c97b5a'); grad.addColorStop(1, '#f2c48d');
  } else {
    grad.addColorStop(0, '#3f8fd2'); grad.addColorStop(0.55, '#79b5d9'); grad.addColorStop(1, '#cdeffd');
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, ZL.W, ZL.H);
  /* sun / storm moon */
  ctx.fillStyle = mood === 'boss' ? '#f5e6c8' : '#fff3b0';
  ctx.beginPath(); ctx.arc(1180, 78, mood === 'boss' ? 34 : 42, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,243,176,0.35)';
  ctx.beginPath(); ctx.arc(1180, 78, 62, 0, Math.PI * 2); ctx.fill();
  if (mood === 'boss') {
    ctx.strokeStyle = 'rgba(255,230,150,0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(300, 40); ctx.lineTo(262, 120); ctx.lineTo(296, 118); ctx.lineTo(250, 210);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(980, 30); ctx.lineTo(946, 104); ctx.lineTo(978, 102); ctx.lineTo(938, 186);
    ctx.stroke();
  }
  /* drifting clouds, positions fixed by index so frames are stable */
  for (var i = 0; i < 14; i++) {
    var cx = ((i * 173 + 60 + (time || 0) * (4 + i % 3)) % 1420) - 70;
    var cy = 56 + (i * 47) % 300;
    var s = 0.7 + (i % 4) * 0.28;
    ZL.drawCloud(ctx, cx, cy, s, mood === 'boss' ? 'rgba(70,50,110,0.75)' : 'rgba(255,255,255,0.88)');
  }
  /* distant floating isles */
  ZL.drawIsle(ctx, 120, 268, 0.8, mood);
  ZL.drawIsle(ctx, 640, 292, 0.55, mood);
  ZL.drawIsle(ctx, 1120, 276, 0.95, mood);
};

ZL.drawCloud = function (ctx, x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, 52 * s, 20 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x - 34 * s, y + 6 * s, 34 * s, 15 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 36 * s, y + 6 * s, 36 * s, 16 * s, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 2 * s, y - 13 * s, 34 * s, 18 * s, 0, 0, Math.PI * 2);
  ctx.fill();
};

ZL.drawIsle = function (ctx, x, y, s, mood) {
  ctx.fillStyle = mood === 'boss' ? '#4a3566' : '#7a5c3e';
  ctx.beginPath();
  ctx.moveTo(x - 78 * s, y);
  ctx.lineTo(x + 78 * s, y);
  ctx.lineTo(x + 18 * s, y + 58 * s);
  ctx.lineTo(x - 8 * s, y + 74 * s);
  ctx.lineTo(x - 44 * s, y + 40 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = mood === 'boss' ? '#5d7a52' : '#58a65c';
  ctx.beginPath();
  ctx.ellipse(x, y, 80 * s, 15 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  /* pine trees */
  ctx.fillStyle = mood === 'boss' ? '#2f4a2e' : '#2e7d46';
  [-46, -12, 30].forEach(function (dx) {
    ctx.beginPath();
    ctx.moveTo(x + dx * s, y - 44 * s);
    ctx.lineTo(x + (dx + 13) * s, y - 6 * s);
    ctx.lineTo(x + (dx - 13) * s, y - 6 * s);
    ctx.closePath(); ctx.fill();
  });
};

/* The player's airship with the captain standing on deck. */
ZL.drawAirship = function (ctx, x, y, s, time) {
  var bob = Math.sin((time || 0) * 1.4) * 4;
  y += bob;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  /* balloon */
  var grad = ctx.createLinearGradient(-90, -120, 90, -30);
  grad.addColorStop(0, '#e67e22'); grad.addColorStop(0.5, '#f39c4a'); grad.addColorStop(1, '#c0392b');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.ellipse(0, -78, 96, 44, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(120,40,20,0.55)'; ctx.lineWidth = 3;
  [-58, -20, 20, 58].forEach(function (dx) {
    ctx.beginPath();
    ctx.moveTo(dx, -118);
    ctx.quadraticCurveTo(dx * 1.25, -78, dx, -40);
    ctx.stroke();
  });
  ctx.fillStyle = '#f7dc6f';
  ctx.beginPath(); ctx.ellipse(0, -78, 20, 44, 0, 0, Math.PI * 2); ctx.fill();
  /* rigging */
  ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 2.5;
  [[-78, -52, -62, 6], [-30, -38, -34, 6], [30, -38, 34, 6], [78, -52, 62, 6]].forEach(function (l) {
    ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(l[2], l[3]); ctx.stroke();
  });
  /* hull */
  ctx.fillStyle = '#8b5a2b';
  ctx.beginPath();
  ctx.moveTo(-78, 4); ctx.lineTo(84, 4); ctx.lineTo(58, 40); ctx.lineTo(-44, 40);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#a9713a';
  ctx.fillRect(-78, 4, 162, 10);
  ctx.fillStyle = '#6e451f';
  [-46, -14, 18, 48].forEach(function (dx) {
    ctx.beginPath(); ctx.arc(dx, 26, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f9e79f';
    ctx.beginPath(); ctx.arc(dx, 26, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6e451f';
  });
  /* stern flag + propeller */
  ctx.fillStyle = '#2471a3';
  ctx.beginPath();
  ctx.moveTo(-78, 4); ctx.lineTo(-112, -6 + Math.sin((time || 0) * 6) * 3); ctx.lineTo(-78, 18);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 4;
  var spin = (time || 0) * 14;
  ctx.beginPath();
  ctx.moveTo(-88 + Math.cos(spin) * 4, 22 + Math.sin(spin) * 20);
  ctx.lineTo(-88 - Math.cos(spin) * 4, 22 - Math.sin(spin) * 20);
  ctx.stroke();
  /* captain */
  ZL.drawCaptain(ctx, 16, 4);
  ctx.restore();
};

ZL.drawCaptain = function (ctx, x, y) {
  ctx.save();
  ctx.translate(x, y);
  /* coat */
  ctx.fillStyle = '#7d3c98';
  ctx.beginPath();
  ctx.moveTo(-13, 0); ctx.lineTo(-9, -34); ctx.lineTo(9, -34); ctx.lineTo(14, 0);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2b63c';
  ctx.fillRect(-2, -34, 4, 34);
  /* arm + cutlass */
  ctx.strokeStyle = '#7d3c98'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(9, -28); ctx.lineTo(24, -18); ctx.stroke();
  ctx.strokeStyle = '#d5dbdb'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(24, -18); ctx.lineTo(44, -34); ctx.stroke();
  ctx.strokeStyle = '#f2b63c'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(20, -13); ctx.lineTo(28, -23); ctx.stroke();
  /* head + tricorn hat */
  ctx.fillStyle = '#f5c99b';
  ctx.beginPath(); ctx.arc(0, -44, 11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2e4053';
  ctx.beginPath(); ctx.ellipse(0, -52, 19, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillRect(-11, -66, 22, 14);
  ctx.fillStyle = '#f2b63c';
  ctx.beginPath(); ctx.arc(0, -59, 4, 0, Math.PI * 2); ctx.fill();
  /* scarf */
  ctx.fillStyle = '#e74c3c';
  ctx.fillRect(-8, -36, 16, 6);
  ctx.restore();
};

/* ---------- enemies ---------- */

ZL.drawEnemy = function (ctx, enemy, x, y, s, time) {
  var bob = Math.sin((time || 0) * 1.8 + enemy.bobSeed) * 5;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(s, s);
  if (enemy.flash > 0) {
    ctx.fillStyle = 'rgba(255,80,60,' + (0.45 * enemy.flash) + ')';
    ctx.beginPath(); ctx.arc(0, -30, 62, 0, Math.PI * 2); ctx.fill();
  }
  var shape = enemy.shape;
  if (shape === 'gull') ZL.drawGull(ctx, enemy, time);
  else if (shape === 'imp') ZL.drawImp(ctx, enemy, time);
  else if (shape === 'bat') ZL.drawBat(ctx, enemy, time);
  else if (shape === 'corsair') ZL.drawCorsair(ctx, enemy, time);
  else if (shape === 'jelly') ZL.drawJelly(ctx, enemy, time);
  else if (shape === 'golem') ZL.drawGolem(ctx, enemy, time);
  else if (shape === 'harpy') ZL.drawHarpy(ctx, enemy, time);
  else if (shape === 'wyvern') ZL.drawWyvern(ctx, enemy, time);
  else if (shape === 'kraken') ZL.drawKraken(ctx, enemy, time);
  else if (shape === 'ship') ZL.drawDreadnought(ctx, enemy, time);
  else ZL.drawAdmiral(ctx, enemy, time);
  ctx.restore();
};

ZL.enemyEyes = function (ctx, x, y, gap, angry) {
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(x - gap, y, 7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + gap, y, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1b2631';
  ctx.beginPath(); ctx.arc(x - gap - 2, y, 3.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + gap - 2, y, 3.4, 0, Math.PI * 2); ctx.fill();
  if (angry) {
    ctx.strokeStyle = '#1b2631'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x - gap - 8, y - 11); ctx.lineTo(x - gap + 6, y - 5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + gap + 8, y - 11); ctx.lineTo(x + gap - 6, y - 5); ctx.stroke();
  }
};

ZL.drawGull = function (ctx, e, time) {
  var flap = Math.sin((time || 0) * 7 + e.bobSeed) * 16;
  ctx.fillStyle = '#d6e4ec';
  ctx.beginPath(); ctx.ellipse(-42, -34 - flap, 40, 13, -0.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(42, -34 - flap, 40, 13, 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = e.hue;
  ctx.beginPath(); ctx.ellipse(0, -26, 38, 30, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.ellipse(0, -14, 24, 18, 0, 0, Math.PI * 2); ctx.fill();
  ZL.enemyEyes(ctx, 0, -40, 13, true);
  ctx.fillStyle = e.accent;
  ctx.beginPath(); ctx.moveTo(-8, -30); ctx.lineTo(-34, -22); ctx.lineTo(-8, -18); ctx.closePath(); ctx.fill();
  /* tiny cutlass in wing */
  ctx.strokeStyle = '#d5dbdb'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(34, -16); ctx.lineTo(58, -34); ctx.stroke();
  ctx.fillStyle = e.accent;
  ctx.fillRect(-14, -66, 28, 8);
  ctx.beginPath(); ctx.arc(0, -66, 10, Math.PI, 0); ctx.fill();
};

ZL.drawImp = function (ctx, e, time) {
  ctx.fillStyle = '#c0392b';
  ctx.beginPath(); ctx.ellipse(0, -84, 34, 40, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e74c3c';
  ctx.beginPath(); ctx.ellipse(-10, -92, 12, 24, 0.3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-22, -52); ctx.lineTo(-14, -26); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(22, -52); ctx.lineTo(14, -26); ctx.stroke();
  ctx.fillStyle = '#8b5a2b';
  ctx.fillRect(-18, -28, 36, 24);
  ctx.fillStyle = e.hue;
  ctx.beginPath(); ctx.arc(0, -38, 17, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-15, -50); ctx.lineTo(-24, -66); ctx.lineTo(-6, -54); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(15, -50); ctx.lineTo(24, -66); ctx.lineTo(6, -54); ctx.closePath(); ctx.fill();
  ZL.enemyEyes(ctx, 0, -40, 8, true);
  ctx.strokeStyle = '#7b241c'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, -30, 8, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
};

ZL.drawBat = function (ctx, e, time) {
  var flap = Math.sin((time || 0) * 9 + e.bobSeed) * 14;
  ctx.fillStyle = '#6c5b9e';
  [-1, 1].forEach(function (dir) {
    ctx.beginPath();
    ctx.moveTo(dir * 14, -38);
    ctx.quadraticCurveTo(dir * 58, -66 - flap, dir * 84, -40 - flap);
    ctx.quadraticCurveTo(dir * 62, -30, dir * 52, -14);
    ctx.quadraticCurveTo(dir * 36, -26, dir * 16, -16);
    ctx.closePath(); ctx.fill();
  });
  ctx.fillStyle = e.hue;
  ctx.beginPath(); ctx.ellipse(0, -30, 26, 30, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-16, -54); ctx.lineTo(-20, -78); ctx.lineTo(-4, -60); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(16, -54); ctx.lineTo(20, -78); ctx.lineTo(4, -60); ctx.closePath(); ctx.fill();
  ZL.enemyEyes(ctx, 0, -40, 10, false);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.moveTo(-8, -24); ctx.lineTo(-4, -14); ctx.lineTo(0, -24); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(8, -24); ctx.lineTo(4, -14); ctx.lineTo(0, -24); ctx.closePath(); ctx.fill();
};

ZL.drawCorsair = function (ctx, e, time) {
  ctx.fillStyle = '#34495e';
  ctx.beginPath(); ctx.ellipse(0, -92, 52, 24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = e.hue;
  ctx.beginPath(); ctx.ellipse(0, -92, 20, 24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-40, -78); ctx.lineTo(-32, -34); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(40, -78); ctx.lineTo(32, -34); ctx.stroke();
  ctx.fillStyle = '#6e451f';
  ctx.beginPath(); ctx.moveTo(-44, -32); ctx.lineTo(44, -32); ctx.lineTo(30, -4); ctx.lineTo(-30, -4); ctx.closePath(); ctx.fill();
  /* rogue captain */
  ctx.fillStyle = '#922b21';
  ctx.beginPath(); ctx.moveTo(-11, -32); ctx.lineTo(-8, -60); ctx.lineTo(8, -60); ctx.lineTo(11, -32); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8b088';
  ctx.beginPath(); ctx.arc(0, -68, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1b2631';
  ctx.fillRect(-10, -76, 20, 6);
  ctx.beginPath(); ctx.arc(-4, -68, 4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#d5dbdb'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(10, -52); ctx.lineTo(-26, -38); ctx.stroke();
};

ZL.drawJelly = function (ctx, e, time) {
  var pulse = 1 + Math.sin((time || 0) * 3 + e.bobSeed) * 0.06;
  ctx.save(); ctx.scale(pulse, 2 - pulse);
  ctx.fillStyle = 'rgba(245,163,199,0.9)';
  ctx.beginPath(); ctx.arc(0, -52, 40, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.ellipse(-14, -72, 12, 8, -0.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = e.accent; ctx.lineWidth = 5; ctx.lineCap = 'round';
  for (var i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 15, -50);
    ctx.quadraticCurveTo(i * 15 + Math.sin((time || 0) * 4 + i) * 8, -26, i * 15, -4);
    ctx.stroke();
  }
  ZL.enemyEyes(ctx, 0, -62, 13, false);
  ctx.fillStyle = '#f9e79f';
  ctx.beginPath(); ctx.arc(24, -84, 6, 0, Math.PI * 2); ctx.fill();
};

ZL.drawGolem = function (ctx, e, time) {
  ctx.fillStyle = '#7f8c8d';
  ZL.roundRect(ctx, -36, -64, 72, 62, 14); ctx.fill();
  ctx.fillStyle = '#95a5a6';
  ZL.roundRect(ctx, -24, -96, 48, 38, 10); ctx.fill();
  ctx.fillStyle = '#616a6b';
  ZL.roundRect(ctx, -58, -58, 24, 52, 11); ctx.fill();
  ZL.roundRect(ctx, 34, -58, 24, 52, 11); ctx.fill();
  ctx.fillStyle = '#f39c12';
  ctx.beginPath(); ctx.arc(-11, -80, 5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(11, -80, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#2e4053';
  ctx.fillRect(-14, -66, 28, 5);
  /* sandbags + anchor emblem */
  ctx.fillStyle = '#b7950b';
  ctx.beginPath(); ctx.arc(0, -34, 13, 0, Math.PI * 2); ctx.fill();
  ZL.text(ctx, '\u2693', 0, -33, 18, '#5d4037', 'center');
  ctx.fillStyle = '#58a65c';
  ctx.beginPath(); ctx.ellipse(-16, -98, 16, 7, 0, 0, Math.PI * 2); ctx.fill();
};

ZL.drawHarpy = function (ctx, e, time) {
  var flap = Math.sin((time || 0) * 8 + e.bobSeed) * 12;
  ctx.fillStyle = '#229954';
  ctx.beginPath(); ctx.ellipse(-44, -52 - flap, 42, 15, -0.55, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(44, -52 - flap, 42, 15, 0.55, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = e.hue;
  ctx.beginPath(); ctx.ellipse(0, -36, 26, 34, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f5c99b';
  ctx.beginPath(); ctx.arc(0, -74, 15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1e8449';
  ctx.beginPath(); ctx.arc(0, -82, 15, Math.PI, 0); ctx.fill();
  for (var i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 7, -92);
    ctx.lineTo(i * 9, -108);
    ctx.lineTo(i * 7 + 5, -92);
    ctx.closePath(); ctx.fill();
  }
  ZL.enemyEyes(ctx, 0, -74, 7, true);
  ctx.strokeStyle = '#b7950b'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-12, -6); ctx.lineTo(-18, 8); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(12, -6); ctx.lineTo(18, 8); ctx.stroke();
  /* stolen chart scroll */
  ctx.fillStyle = '#f9e79f';
  ZL.roundRect(ctx, 18, -46, 30, 14, 6); ctx.fill();
};

ZL.drawWyvern = function (ctx, e, time) {
  var flap = Math.sin((time || 0) * 6 + e.bobSeed) * 12;
  ctx.fillStyle = '#922b21';
  [-1, 1].forEach(function (dir) {
    ctx.beginPath();
    ctx.moveTo(dir * 16, -56);
    ctx.quadraticCurveTo(dir * 66, -96 - flap, dir * 92, -62 - flap);
    ctx.quadraticCurveTo(dir * 60, -58, dir * 50, -34);
    ctx.quadraticCurveTo(dir * 32, -48, dir * 16, -36);
    ctx.closePath(); ctx.fill();
  });
  ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(26, -18); ctx.quadraticCurveTo(66, -6, 78, -34); ctx.stroke();
  ctx.fillStyle = '#e67e22';
  ctx.beginPath(); ctx.moveTo(78, -46); ctx.lineTo(92, -30); ctx.lineTo(70, -26); ctx.closePath(); ctx.fill();
  ctx.fillStyle = e.hue;
  ctx.beginPath(); ctx.ellipse(0, -38, 34, 36, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f5b041';
  ctx.beginPath(); ctx.ellipse(-4, -26, 19, 24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = e.hue;
  ctx.beginPath(); ctx.ellipse(-30, -72, 24, 17, -0.25, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  [-44, -34, -24].forEach(function (dx) {
    ctx.beginPath(); ctx.moveTo(dx, -60); ctx.lineTo(dx + 4, -50); ctx.lineTo(dx + 8, -60); ctx.closePath(); ctx.fill();
  });
  ctx.fillStyle = '#f9e79f';
  ctx.beginPath(); ctx.arc(-36, -78, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1b2631';
  ctx.beginPath(); ctx.arc(-38, -78, 3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7b241c'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-18, -88); ctx.lineTo(-8, -104); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-4, -90); ctx.lineTo(4, -106); ctx.stroke();
};

ZL.drawKraken = function (ctx, e, time) {
  ctx.strokeStyle = '#117a65'; ctx.lineWidth = 15; ctx.lineCap = 'round';
  for (var i = -3; i <= 3; i++) {
    var sway = Math.sin((time || 0) * 2.6 + i * 1.3) * 14;
    ctx.beginPath();
    ctx.moveTo(i * 17, -38);
    ctx.quadraticCurveTo(i * 24 + sway, -4, i * 20 + sway * 1.6, 22);
    ctx.stroke();
  }
  ctx.fillStyle = e.hue;
  ctx.beginPath(); ctx.ellipse(0, -64, 52, 46, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#76d7c4';
  ctx.beginPath(); ctx.ellipse(-16, -88, 20, 13, -0.4, 0, Math.PI * 2); ctx.fill();
  ZL.enemyEyes(ctx, 0, -70, 18, true);
  ctx.strokeStyle = '#0e6655'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(0, -42, 16, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke();
  ctx.fillStyle = '#f2b63c';
  ctx.beginPath(); ctx.moveTo(-26, -104); ctx.lineTo(-18, -126); ctx.lineTo(-6, -108);
  ctx.lineTo(4, -130); ctx.lineTo(14, -108); ctx.lineTo(26, -124); ctx.lineTo(28, -100);
  ctx.closePath(); ctx.fill();
};

ZL.drawDreadnought = function (ctx, e, time) {
  ctx.fillStyle = '#4d5656';
  ctx.beginPath(); ctx.ellipse(0, -104, 78, 30, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#616a6b';
  ctx.beginPath(); ctx.ellipse(0, -104, 30, 30, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#2e4053'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-64, -86); ctx.lineTo(-52, -38); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(64, -86); ctx.lineTo(52, -38); ctx.stroke();
  ctx.fillStyle = '#5d6d7e';
  ctx.beginPath(); ctx.moveTo(-72, -36); ctx.lineTo(76, -36); ctx.lineTo(48, 8); ctx.lineTo(-44, 8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2e4053';
  ctx.fillRect(-72, -36, 148, 10);
  /* cannons aimed at the player */
  ctx.fillStyle = '#1b2631';
  [-40, -8, 24].forEach(function (dx) {
    ctx.fillRect(dx - 34, -22, 36, 9);
    ctx.beginPath(); ctx.arc(dx, -18, 10, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = '#f39c12';
  [-52, -20, 12, 44].forEach(function (dx) {
    ctx.beginPath(); ctx.arc(dx, -2, 5, 0, Math.PI * 2); ctx.fill();
  });
  ctx.fillStyle = '#c0392b';
  ctx.beginPath(); ctx.moveTo(0, -136); ctx.lineTo(34, -126); ctx.lineTo(0, -116); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#2e4053'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, -136); ctx.lineTo(0, -104); ctx.stroke();
};

ZL.drawAdmiral = function (ctx, e, time) {
  /* storm cloak */
  ctx.fillStyle = '#1b2631';
  ctx.beginPath();
  ctx.moveTo(-16, -78);
  ctx.quadraticCurveTo(-84, -50, -70, 26);
  ctx.quadraticCurveTo(-30, 8, 0, 26);
  ctx.quadraticCurveTo(34, 8, 72, 26);
  ctx.quadraticCurveTo(82, -52, 16, -78);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6c3483';
  ctx.beginPath();
  ctx.moveTo(-14, -76); ctx.lineTo(14, -76); ctx.lineTo(24, 24); ctx.lineTo(-24, 24);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f2b63c';
  ctx.fillRect(-3, -76, 6, 100);
  [-58, -34, -10, 14].forEach(function (dy) {
    ctx.beginPath(); ctx.arc(0, dy, 4, 0, Math.PI * 2); ctx.fill();
  });
  /* epaulettes */
  ctx.fillStyle = '#f2b63c';
  ctx.beginPath(); ctx.ellipse(-26, -72, 17, 9, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(26, -72, 17, 9, 0.4, 0, Math.PI * 2); ctx.fill();
  /* arm + storm sabre */
  ctx.strokeStyle = '#1b2631'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-24, -64); ctx.lineTo(-56, -38); ctx.stroke();
  ctx.strokeStyle = '#aed6f1'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(-56, -38); ctx.lineTo(-104, -76); ctx.stroke();
  ctx.strokeStyle = '#f9e79f'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-88, -62); ctx.lineTo(-76, -84); ctx.lineTo(-66, -64); ctx.stroke();
  /* head, beard, bicorne */
  ctx.fillStyle = '#e8b088';
  ctx.beginPath(); ctx.arc(0, -94, 19, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d5dbdb';
  ctx.beginPath(); ctx.ellipse(0, -78, 15, 13, 0, 0, Math.PI); ctx.fill();
  ZL.enemyEyes(ctx, 0, -96, 8, true);
  ctx.fillStyle = '#1b2631';
  ctx.beginPath(); ctx.ellipse(0, -110, 38, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0, -118, 24, 13, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#f2b63c';
  ctx.beginPath(); ctx.arc(0, -112, 6, 0, Math.PI * 2); ctx.fill();
  ZL.text(ctx, '\u2620', 0, -111, 11, '#1b2631', 'center');
};

/* ---------- icons & small widgets ---------- */

ZL.ICON_GLYPH = {
  sword: '\u2694', shield: '\u26e8', compass: '\u2726', wind: '\u224b',
  knives: '\u2694', cannon: '\u25c9', dart: '\u27b6', flask: '\u2697',
  coin: '\u25cf', target: '\u25ce', sail: '\u25b2', hull: '\u26f5',
  fog: '\u2601', rum: '\u2615', scope: '\u2295', weight: '\u2693',
  harpoon: '\u27b6', cyclone: '\u21bb', anchor: '\u2693', cloud: '\u2601',
  flame: '\u2668', stone: '\u25a0', drop: '\u25cf', rope: '\u221e',
  siphon: '\u2665', engine: '\u2699', plate: '\u26e8', meteor: '\u2604',
  axe: '\u2692', star: '\u2605', fort: '\u265c', storm: '\u2608',
  phoenix: '\u2726', lantern: '\u2600', book: '\u25a4', heart: '\u2665',
  coat: '\u25b2', boot: '\u25b6', eye: '\u25c9', bolt: '\u26a1'
};

ZL.drawIconBadge = function (ctx, icon, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, r - 1, 0, Math.PI * 2); ctx.stroke();
  ZL.text(ctx, ZL.ICON_GLYPH[icon] || '\u2605', x, y + 1, r * 1.15, '#fff', 'center');
};

ZL.drawHpBar = function (ctx, x, y, w, hp, maxHp, block) {
  ctx.fillStyle = 'rgba(20,28,40,0.82)';
  ZL.roundRect(ctx, x, y, w, 22, 7); ctx.fill();
  var frac = ZL.clamp(hp / maxHp, 0, 1);
  ctx.fillStyle = frac > 0.5 ? '#27ae60' : (frac > 0.25 ? '#e67e22' : '#c0392b');
  if (frac > 0) { ZL.roundRect(ctx, x + 2, y + 2, (w - 4) * frac, 18, 5); ctx.fill(); }
  ZL.text(ctx, hp + ' / ' + maxHp + ' HP', x + w / 2, y + 11, 14, '#fff', 'center');
  if (block > 0) {
    ctx.fillStyle = '#2471a3';
    ctx.beginPath(); ctx.arc(x - 4, y + 11, 15, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#aed6f1'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x - 4, y + 11, 14, 0, Math.PI * 2); ctx.stroke();
    ZL.text(ctx, String(block), x - 4, y + 11, 15, '#fff', 'center');
  }
};

ZL.STATUS_STYLE = {
  poison: { label: 'Poison', color: '#27ae60', glyph: '\u2620' },
  burn:   { label: 'Burn',   color: '#e67e22', glyph: '\u2668' },
  vuln:   { label: 'Vuln',   color: '#c0392b', glyph: '\u25ce' },
  weak:   { label: 'Weak',   color: '#7d3c98', glyph: '\u2193' },
  str:    { label: 'STR',    color: '#b7950b', glyph: '\u2191' },
  dex:    { label: 'DEX',    color: '#148f77', glyph: '\u2191' }
};

ZL.drawStatusChips = function (ctx, status, cx, y) {
  var chips = [];
  Object.keys(ZL.STATUS_STYLE).forEach(function (key) {
    if (status[key]) chips.push({ key: key, value: status[key] });
  });
  if (!chips.length) return;
  var widths = chips.map(function (c) { return 58 + String(c.value).length * 8; });
  var total = widths.reduce(function (a, b) { return a + b + 5; }, -5);
  var x = cx - total / 2;
  chips.forEach(function (chip, i) {
    var style = ZL.STATUS_STYLE[chip.key];
    ctx.fillStyle = style.color;
    ZL.roundRect(ctx, x, y, widths[i], 20, 9); ctx.fill();
    ZL.text(ctx, style.glyph + ' ' + style.label + ' ' + chip.value,
      x + widths[i] / 2, y + 10, 12, '#fff', 'center');
    x += widths[i] + 5;
  });
};

ZL.drawIntentBubble = function (ctx, enemy, cx, y) {
  var label = ZL.intentText(enemy);
  var moveLabel = enemy.intent ? enemy.intent.label : '';
  ctx.font = 'bold 17px Georgia, serif';
  var w = Math.max(ctx.measureText(label).width, ctx.measureText(moveLabel).width) + 30;
  ctx.fillStyle = 'rgba(255,250,235,0.96)';
  ZL.roundRect(ctx, cx - w / 2, y, w, 46, 12); ctx.fill();
  ctx.strokeStyle = ZL.intentColor(enemy); ctx.lineWidth = 3;
  ZL.roundRect(ctx, cx - w / 2, y, w, 46, 12); ctx.stroke();
  ctx.fillStyle = 'rgba(255,250,235,0.96)';
  ctx.beginPath();
  ctx.moveTo(cx - 8, y + 45); ctx.lineTo(cx + 8, y + 45); ctx.lineTo(cx, y + 57);
  ctx.closePath(); ctx.fill();
  ZL.text(ctx, label, cx, y + 15, 19, ZL.intentColor(enemy), 'center');
  ZL.text(ctx, moveLabel, cx, y + 35, 12, '#5d4037', 'center');
};

ZL.drawButton = function (ctx, x, y, w, h, label, action, data, opts) {
  opts = opts || {};
  ctx.fillStyle = opts.disabled ? 'rgba(90,100,115,0.85)' : (opts.color || '#7d3c98');
  ZL.roundRect(ctx, x, y, w, h, 10); ctx.fill();
  ctx.strokeStyle = opts.hot ? '#ffe082' : 'rgba(255,255,255,0.75)';
  ctx.lineWidth = opts.hot ? 3.5 : 2;
  ZL.roundRect(ctx, x, y, w, h, 10); ctx.stroke();
  ZL.text(ctx, label, x + w / 2, y + h / 2 + 1, opts.size || 17, '#fff', 'center');
  if (!opts.disabled) ZL.registerHit(x, y, w, h, action, data);
};

/* ---------- cards ---------- */

ZL.CARD_W = 152;
ZL.CARD_H = 176;

ZL.drawCard = function (ctx, instance, x, y, opts) {
  opts = opts || {};
  var def = ZL.cardDef(instance);
  var w = opts.w || ZL.CARD_W;
  var h = opts.h || ZL.CARD_H;
  var scale = w / ZL.CARD_W;
  ctx.save();
  ctx.translate(x, y);
  if (opts.lift) ctx.translate(0, -opts.lift);
  if (opts.tilt) ctx.rotate(opts.tilt);
  /* shadow + body */
  ctx.fillStyle = 'rgba(10,20,35,0.4)';
  ZL.roundRect(ctx, 4, 6, w, h, 12 * scale); ctx.fill();
  var grad = ctx.createLinearGradient(0, 0, 0, h);
  if (def.type === 'attack') { grad.addColorStop(0, '#f6e3d4'); grad.addColorStop(1, '#eec9ae'); }
  else if (def.type === 'power') { grad.addColorStop(0, '#eadcf5'); grad.addColorStop(1, '#d2b8e8'); }
  else { grad.addColorStop(0, '#d9ecf7'); grad.addColorStop(1, '#b3d4ea'); }
  ctx.fillStyle = grad;
  ZL.roundRect(ctx, 0, 0, w, h, 12 * scale); ctx.fill();
  ctx.strokeStyle = opts.selected ? '#ffe082' : ZL.rarityColor(def.rarity);
  ctx.lineWidth = opts.selected ? 5 : 3.5;
  ZL.roundRect(ctx, 1, 1, w - 2, h - 2, 12 * scale); ctx.stroke();
  if (opts.dim) {
    ctx.fillStyle = 'rgba(30,40,55,0.45)';
    ZL.roundRect(ctx, 0, 0, w, h, 12 * scale); ctx.fill();
  }
  /* title band */
  ctx.fillStyle = ZL.typeColor(def.type);
  ZL.roundRect(ctx, 5 * scale, 5 * scale, w - 10 * scale, 34 * scale, 8 * scale); ctx.fill();
  var nameSize = def.name.length > 20 ? 13.5 : 15.5;
  ZL.wrapText(ctx, ZL.cardName(instance), w / 2 + 11 * scale, 15 * scale, w - 52 * scale,
    15 * scale, nameSize * scale, '#fff', 'center');
  /* cost orb */
  var cost = opts.costOverride !== undefined ? opts.costOverride : def.cost;
  ctx.fillStyle = opts.unaffordable ? '#922b21' : '#2471a3';
  ctx.beginPath(); ctx.arc(17 * scale, 17 * scale, 15 * scale, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#f9e79f'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.arc(17 * scale, 17 * scale, 14 * scale, 0, Math.PI * 2); ctx.stroke();
  ZL.text(ctx, String(cost), 17 * scale, 17 * scale, 19 * scale, '#fff', 'center');
  /* art window */
  var artGrad = ctx.createLinearGradient(0, 44 * scale, 0, 104 * scale);
  artGrad.addColorStop(0, '#7fb8dd'); artGrad.addColorStop(1, '#dceefb');
  ctx.fillStyle = artGrad;
  ZL.roundRect(ctx, 9 * scale, 44 * scale, w - 18 * scale, 58 * scale, 8 * scale); ctx.fill();
  ZL.drawCloud(ctx, w * 0.3, 84 * scale, 0.42 * scale, 'rgba(255,255,255,0.9)');
  ZL.drawCloud(ctx, w * 0.72, 66 * scale, 0.34 * scale, 'rgba(255,255,255,0.8)');
  ZL.drawIconBadge(ctx, def.icon, w / 2, 73 * scale, 23 * scale, ZL.typeColor(def.type));
  /* type + rarity line */
  ZL.text(ctx, def.type.toUpperCase() + ' \u00b7 ' + def.rarity.toUpperCase(),
    w / 2, 112 * scale, 11.5 * scale, '#5d4037', 'center');
  /* rules text */
  ZL.wrapText(ctx, ZL.cardText(instance), w / 2, 128 * scale, w - 20 * scale,
    16 * scale, 14 * scale, '#263238', 'center');
  if (opts.keyHint) {
    ctx.fillStyle = 'rgba(20,28,40,0.85)';
    ctx.beginPath(); ctx.arc(w - 15 * scale, h - 15 * scale, 11 * scale, 0, Math.PI * 2); ctx.fill();
    ZL.text(ctx, opts.keyHint, w - 15 * scale, h - 15 * scale, 13 * scale, '#ffe082', 'center');
  }
  ctx.restore();
};

/* ---------- top bar (shared by most screens) ---------- */

ZL.drawTopBar = function (ctx, state) {
  var run = state.run;
  ctx.fillStyle = 'rgba(16,28,51,0.92)';
  ctx.fillRect(0, 0, ZL.W, 46);
  ctx.fillStyle = '#f2b63c';
  ctx.fillRect(0, 46, ZL.W, 3);
  ZL.text(ctx, '\u2693 ZEPHYR LEDGER', 14, 23, 19, '#f7dc6f', 'left');
  ZL.text(ctx, '\u2665 ' + run.hp + '/' + run.maxHp, 218, 23, 18,
    run.hp <= run.maxHp * 0.3 ? '#ff8a75' : '#fff', 'left');
  ZL.text(ctx, '\u25cf ' + run.gold + ' gold', 322, 23, 17, '#f9e79f', 'left');
  ZL.text(ctx, 'Floor ' + Math.max(1, run.floor) + '/' + ZL.MAP_FLOORS, 448, 23, 17, '#aed6f1', 'left');
  ZL.text(ctx, '\u23f1 ' + ZL.formatClock(ZL.runElapsed(run)), 566, 23, 17, '#d5dbdb', 'left');
  ZL.text(ctx, 'seed ' + run.seed, 652, 23, 13, '#95a5a6', 'left');
  /* relics */
  run.relics.forEach(function (id, i) {
    var relic = ZL.relicById(id);
    var x = 800 + i * 34;
    if (x > 1010) return;
    ZL.drawIconBadge(ctx, relic.icon, x, 23, 14, relic.color);
    ZL.registerHit(x - 15, 6, 30, 34, 'relicInfo', id);
  });
  /* potions */
  run.potions.forEach(function (id, i) {
    var potion = ZL.potionById(id);
    var x = 1052 + i * 36;
    ZL.drawIconBadge(ctx, potion.icon, x, 23, 14, potion.color);
    ZL.text(ctx, String(i + 6), x + 11, 38, 10, '#ffe082', 'center');
    ZL.registerHit(x - 15, 6, 30, 34, 'potion', i);
  });
  ZL.drawButton(ctx, 1168, 7, 48, 32, 'Deck', 'deck', null, { size: 14, color: '#2471a3' });
  ZL.drawButton(ctx, 1222, 7, 48, 32, 'Map', 'map', null, { size: 14, color: '#1e8449' });
};

ZL.drawFooterHint = function (ctx, text) {
  ctx.fillStyle = 'rgba(16,28,51,0.88)';
  ctx.fillRect(0, ZL.H - 26, ZL.W, 26);
  ZL.text(ctx, text, ZL.W / 2, ZL.H - 13, 13.5, '#d6eaf8', 'center');
};

/* ---------- battle screen ---------- */

ZL.enemySlots = function (count) {
  if (count === 1) return [{ x: 930, y: 240, s: 1.25 }];
  if (count === 2) return [{ x: 790, y: 240, s: 1.08 }, { x: 1040, y: 240, s: 1.08 }];
  return [{ x: 690, y: 240, s: 0.95 }, { x: 895, y: 232, s: 0.98 }, { x: 1095, y: 240, s: 0.95 }];
};

ZL.drawBattle = function (ctx, state, time) {
  var run = state.run;
  var combat = run.combat;
  var bossFight = combat.enemies.some(function (e) { return e.boss; });
  ZL.drawSky(ctx, bossFight ? 'boss' : 'day', time);
  /* deck of the ship the fight happens over */
  ctx.fillStyle = 'rgba(90,60,35,0.85)';
  ctx.beginPath(); ctx.ellipse(640, 336, 600, 26, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(160,110,60,0.9)';
  ctx.beginPath(); ctx.ellipse(640, 330, 600, 22, 0, 0, Math.PI * 2); ctx.fill();
  ZL.drawAirship(ctx, 205, 226, 1.0, time);
  ZL.drawHpBar(ctx, 104, 274, 196, run.hp, run.maxHp, combat.block);
  ZL.drawStatusChips(ctx, combat.playerStatus, 202, 248);
  if (combat.powers.length) {
    ctx.fillStyle = 'rgba(74,35,90,0.9)';
    ZL.roundRect(ctx, 118, 130, 168, 24, 11); ctx.fill();
    ZL.text(ctx, '\u2605 ' + combat.powers.length + ' powers in play', 202, 142, 13.5, '#f4ecf7', 'center');
  }
  /* enemies */
  var slots = ZL.enemySlots(combat.enemies.length);
  combat.enemies.forEach(function (enemy, i) {
    var slot = slots[i];
    if (enemy.boss) slot = { x: 905, y: 252, s: 1.18 };
    if (enemy.hp <= 0) {
      ctx.save(); ctx.globalAlpha = 0.35;
      ZL.drawCloud(ctx, slot.x, slot.y - 40, 1.1, 'rgba(120,130,140,0.9)');
      ctx.restore();
      ZL.text(ctx, 'defeated', slot.x, slot.y - 38, 15, '#5d6d7e', 'center');
      return;
    }
    var targetable = state.selectedCard !== null &&
      ZL.cardDef(combat.hand[state.selectedCard]).target === 'enemy';
    if (targetable || state.selectedPotion !== null) {
      ctx.strokeStyle = '#ffe082'; ctx.lineWidth = 4;
      ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(slot.x, slot.y - 52 * slot.s, 78 * slot.s, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    ZL.drawEnemy(ctx, enemy, slot.x, slot.y, slot.s, time);
    ZL.drawIntentBubble(ctx, enemy, slot.x, Math.max(54, slot.y - 182 * slot.s));
    var plateY = slot.y - (enemy.boss ? 22 : 2);
    ctx.fillStyle = 'rgba(255,250,235,0.88)';
    ZL.roundRect(ctx, slot.x - 110, plateY, 220, 20, 9); ctx.fill();
    ZL.text(ctx, enemy.name, slot.x, plateY + 10, enemy.boss ? 16 : 15, '#10203a', 'center');
    ZL.drawHpBar(ctx, slot.x - 82, plateY + 22, 164, enemy.hp, enemy.maxHp, enemy.block);
    ZL.drawStatusChips(ctx, enemy.status, slot.x, plateY + 47);
    ZL.registerHit(slot.x - 85 * slot.s, slot.y - 150 * slot.s, 170 * slot.s, 190 * slot.s, 'enemy', i);
  });
  /* turn banner + log */
  ctx.fillStyle = 'rgba(16,28,51,0.88)';
  ZL.roundRect(ctx, 14, 56, 372, 62, 12); ctx.fill();
  ZL.text(ctx, 'Turn ' + combat.turn + (bossFight ? ' \u00b7 BOSS FIGHT' : ' \u00b7 Floor ' + combat.floor),
    28, 72, 16, '#f7dc6f', 'left');
  combat.log.slice(-2).forEach(function (line, i) {
    ZL.text(ctx, line, 28, 92 + i * 17, 13, '#eaf2f8', 'left');
  });
  ZL.drawHand(ctx, state);
  ZL.drawTopBar(ctx, state);
};

ZL.drawHand = function (ctx, state) {
  var run = state.run;
  var combat = run.combat;
  /* hand tray */
  var grad = ctx.createLinearGradient(0, 372, 0, 480);
  grad.addColorStop(0, 'rgba(16,28,51,0.25)');
  grad.addColorStop(1, 'rgba(16,28,51,0.88)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 372, ZL.W, 108);
  /* energy orb */
  ctx.fillStyle = '#f39c12';
  ctx.beginPath(); ctx.arc(86, 424, 40, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#f9e79f'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(86, 424, 38, 0, Math.PI * 2); ctx.stroke();
  ZL.text(ctx, combat.energy + '/' + combat.maxEnergy, 86, 418, 27, '#fff', 'center');
  ZL.text(ctx, 'ENERGY', 86, 442, 12, '#7e5109', 'center');
  /* piles */
  ZL.drawPile(ctx, 150, 388, combat.drawPile.length, 'DRAW', '#2471a3', 'drawPile');
  ZL.drawPile(ctx, 1048, 388, combat.discardPile.length, 'DISCARD', '#7d3c98', 'discardPile');
  ZL.text(ctx, 'Exhaust ' + combat.exhaustPile.length, 1079, 376, 12.5, '#e8daef', 'center');
  /* cards */
  var hand = combat.hand;
  var spacing = hand.length > 6 ? 128 : 162;
  var startX = 640 - ((hand.length - 1) * spacing) / 2 - ZL.CARD_W / 2;
  hand.forEach(function (instance, i) {
    var x = startX + i * spacing;
    var selected = state.selectedCard === i;
    var hovered = state.hoverCard === i;
    var cost = ZL.cardCost(run, instance);
    var y = 302 - (selected ? 26 : hovered ? 14 : 0);
    ZL.drawCard(ctx, instance, x, y, {
      selected: selected,
      costOverride: cost,
      unaffordable: cost > combat.energy,
      dim: cost > combat.energy && !selected,
      keyHint: String(i + 1)
    });
    ZL.registerHit(x, y, ZL.CARD_W, ZL.CARD_H, 'card', i);
  });
  if (!hand.length) {
    ZL.text(ctx, 'No cards in hand \u2014 end your turn (E)', 640, 420, 18, '#d6eaf8', 'center');
  }
  ZL.drawButton(ctx, 1128, 398, 132, 52, 'End Turn \u25b6', 'endTurn', null,
    { color: '#c0392b', size: 19, hot: state.hoverAction === 'endTurn' });
  ZL.text(ctx, 'E / Space', 1194, 464, 12.5, '#f5b7b1', 'center');
};

ZL.drawPile = function (ctx, x, y, count, label, color, action) {
  ctx.fillStyle = color;
  ZL.roundRect(ctx, x, y, 62, 72, 8); ctx.fill();
  ctx.strokeStyle = '#f9e79f'; ctx.lineWidth = 2.5;
  ZL.roundRect(ctx, x + 4, y + 4, 54, 64, 6); ctx.stroke();
  ZL.text(ctx, '\u2693', x + 31, y + 26, 24, '#fff', 'center');
  ZL.text(ctx, String(count), x + 31, y + 52, 19, '#fff', 'center');
  ZL.text(ctx, label, x + 31, y + 84, 11.5, '#fff', 'center');
  ZL.registerHit(x, y, 62, 72, action, null);
};

/* ---------- title screen ---------- */

ZL.drawTitle = function (ctx, state, time) {
  ZL.drawSky(ctx, 'dusk', time);
  ZL.drawAirship(ctx, 300, 300, 1.5, time);
  var sample = ['skyfall', 'harpoon', 'stormheart'];
  sample.forEach(function (id, i) {
    ZL.drawCard(ctx, ZL.makeCardInstance(id, i === 1, 0), 880 + i * 118, 238 - (i % 2) * 22,
      { w: 132, h: 153, tilt: (i - 1) * 0.07 });
  });
  ZL.text(ctx, 'ZEPHYR LEDGER', 640, 92, 64, '#10203a', 'center');
  ZL.text(ctx, 'ZEPHYR LEDGER', 637, 89, 64, '#f7dc6f', 'center');
  ZL.text(ctx, 'Chart the storm archipelago. Draft a deck. Dethrone Admiral Vex.',
    640, 138, 20, '#10203a', 'center');
  ctx.fillStyle = 'rgba(16,28,51,0.88)';
  ZL.roundRect(ctx, 392, 162, 496, 118, 14); ctx.fill();
  ZL.text(ctx, 'HOW TO PLAY', 640, 184, 16, '#f7dc6f', 'center');
  ZL.wrapText(ctx,
    'Sail the branching chart (14 floors) to the boss. In battle, play cards with energy, ' +
    'watch enemy intents, stack Poison / Burn / Vulnerable, draft 1 of 3 cards after fights, ' +
    'collect relics, rest, shop and gamble at events.',
    640, 206, 456, 19, 14.5, '#eaf2f8', 'center');
  ZL.drawButton(ctx, 510, 300, 260, 56, '\u2693  Set Sail  (Enter)', 'start', null,
    { color: '#1e8449', size: 21, hot: true });
  ZL.text(ctx, 'Seed: ' + state.run.seed + '   \u00b7   R = new seed   \u00b7   Q = music on/off',
    640, 380, 15, '#10203a', 'center');
  ZL.drawFooterHint(ctx,
    'Mouse: click card, click target \u00b7 Keys 1-9 select card \u00b7 E end turn \u00b7 M map \u00b7 D deck \u00b7 6-8 potions \u00b7 Esc cancel');
};

/* ---------- map screen ---------- */

ZL.mapNodePos = function (node, floorCount) {
  var x = 120 + (node.floor - 1) * (1010 / (ZL.MAP_FLOORS - 1));
  var centre = (floorCount - 1) / 2;
  var y = 252 + (node.index - centre) * 74 + node.xJitter * 26;
  return { x: x, y: y };
};

ZL.drawMap = function (ctx, state, time) {
  var run = state.run;
  ZL.drawSky(ctx, 'day', time);
  ctx.fillStyle = 'rgba(246,238,214,0.92)';
  ZL.roundRect(ctx, 36, 58, 1208, 392, 16); ctx.fill();
  ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 3;
  ZL.roundRect(ctx, 36, 58, 1208, 392, 16); ctx.stroke();
  ZL.text(ctx, 'Chart of the Storm Archipelago \u2014 choose your next isle',
    640, 84, 21, '#5d4037', 'center');
  var reachable = ZL.reachableNodes(run.map, run.currentNodeId);
  var reachableIds = reachable.map(function (n) { return n.id; });
  /* edges */
  run.map.forEach(function (floorNodes) {
    floorNodes.forEach(function (node) {
      var from = ZL.mapNodePos(node, floorNodes.length);
      node.next.forEach(function (nextId) {
        var target = ZL.findNode(run.map, nextId);
        var to = ZL.mapNodePos(target, run.map[target.floor - 1].length);
        var travelled = node.visited && target.visited;
        var open = node.id === run.currentNodeId || (!run.currentNodeId && node.floor === 1);
        ctx.strokeStyle = travelled ? '#c0392b'
          : (open && reachableIds.indexOf(nextId) !== -1 ? '#1e8449' : 'rgba(120,90,60,0.45)');
        ctx.lineWidth = travelled || open ? 4 : 2.5;
        ctx.setLineDash(travelled || open ? [] : [6, 6]);
        ctx.beginPath();
        ctx.moveTo(from.x, from.y);
        ctx.quadraticCurveTo((from.x + to.x) / 2, (from.y + to.y) / 2 - 14, to.x, to.y);
        ctx.stroke();
        ctx.setLineDash([]);
      });
    });
  });
  /* nodes */
  run.map.forEach(function (floorNodes) {
    floorNodes.forEach(function (node) {
      var pos = ZL.mapNodePos(node, floorNodes.length);
      var style = ZL.NODE_STYLE[node.kind];
      var isReachable = reachableIds.indexOf(node.id) !== -1;
      var isCurrent = node.id === run.currentNodeId;
      var r = node.kind === 'boss' ? 34 : 24;
      if (isReachable) {
        ctx.fillStyle = 'rgba(46,204,113,' + (0.35 + Math.sin(time * 5) * 0.15) + ')';
        ctx.beginPath(); ctx.arc(pos.x, pos.y, r + 11, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = node.visited ? '#aeb6bf' : style.color;
      ctx.beginPath(); ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = isCurrent ? '#f39c12' : '#fff';
      ctx.lineWidth = isCurrent ? 5 : 3;
      ctx.beginPath(); ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2); ctx.stroke();
      ZL.text(ctx, style.icon, pos.x, pos.y + 1, node.kind === 'boss' ? 30 : 21, '#fff', 'center');
      if (node.kind === 'boss' || node.kind === 'elite') {
        ZL.text(ctx, style.label, pos.x, pos.y + r + 13, 13, style.color, 'center');
      }
      if (isCurrent) ZL.text(ctx, 'YOU', pos.x, pos.y - r - 13, 13, '#b9770e', 'center');
      if (isReachable) ZL.registerHit(pos.x - r - 6, pos.y - r - 6, (r + 6) * 2, (r + 6) * 2, 'node', node.id);
    });
  });
  /* legend */
  var legend = ['fight', 'elite', 'rest', 'shop', 'event', 'treasure', 'boss'];
  legend.forEach(function (kind, i) {
    var style = ZL.NODE_STYLE[kind];
    var x = 210 + i * 128;
    ctx.fillStyle = style.color;
    ctx.beginPath(); ctx.arc(x, 424, 13, 0, Math.PI * 2); ctx.fill();
    ZL.text(ctx, style.icon, x, 425, 14, '#fff', 'center');
    ZL.text(ctx, style.label, x + 18, 424, 14, '#5d4037', 'left');
  });
  ZL.text(ctx, 'Deck ' + run.deck.length + ' cards \u00b7 Relics ' + run.relics.length +
    ' \u00b7 ' + run.gold + ' gold \u00b7 HP ' + run.hp + '/' + run.maxHp,
    640, 112, 15, '#7e5109', 'center');
  ZL.drawTopBar(ctx, state);
  ZL.drawFooterHint(ctx, 'Click a glowing isle to sail there \u00b7 D deck \u00b7 Esc back');
};

/* ---------- reward / shop / rest / event / treasure ---------- */

ZL.drawReward = function (ctx, state, time) {
  var run = state.run;
  var reward = run.reward;
  ZL.drawSky(ctx, 'dusk', time);
  ZL.drawAirship(ctx, 170, 330, 0.9, time);
  ctx.fillStyle = 'rgba(16,28,51,0.9)';
  ZL.roundRect(ctx, 300, 60, 680, 54, 14); ctx.fill();
  ZL.text(ctx, reward.nodeKind === 'boss' ? '\u2605 THE ADMIRAL FALLS \u2605' : 'Victory! Choose a card for your deck',
    640, 80, 23, '#f7dc6f', 'center');
  var extras = ['+' + reward.gold + ' gold'];
  if (reward.relic) extras.push('Relic: ' + ZL.relicById(reward.relic).name);
  if (reward.potion) extras.push('Potion: ' + ZL.potionById(reward.potion).name);
  extras.push('Deck: ' + run.deck.length + ' cards');
  ZL.text(ctx, extras.join('   \u00b7   '), 640, 102, 15, '#eaf2f8', 'center');
  var choices = reward.choices;
  var spacing = choices.length > 3 ? 196 : 230;
  var startX = 640 - ((choices.length - 1) * spacing) / 2 - 86;
  choices.forEach(function (instance, i) {
    var x = startX + i * spacing;
    var hovered = state.hoverReward === i;
    ZL.drawCard(ctx, instance, x, 132 - (hovered ? 12 : 0), { w: 172, h: 199, keyHint: String(i + 1) });
    ZL.registerHit(x, 120, 172, 212, 'rewardCard', i);
  });
  ZL.drawButton(ctx, 520, 402, 240, 44, 'Skip \u00b7 take +15 gold', 'rewardSkip', null,
    { color: '#7e5109', size: 16 });
  ZL.drawTopBar(ctx, state);
  ZL.drawFooterHint(ctx, 'Click a card (or press 1-' + choices.length + ') to add it to your deck \u00b7 S skip');
};

ZL.drawShop = function (ctx, state, time) {
  var run = state.run;
  var shop = run.shop;
  ZL.drawSky(ctx, 'dusk', time);
  ctx.fillStyle = 'rgba(16,28,51,0.9)';
  ZL.roundRect(ctx, 330, 56, 620, 50, 14); ctx.fill();
  ZL.text(ctx, 'The Floating Bazaar', 640, 74, 24, '#f7dc6f', 'center');
  ZL.text(ctx, 'You carry ' + run.gold + ' gold \u00b7 deck ' + run.deck.length + ' cards',
    640, 95, 14.5, '#eaf2f8', 'center');
  shop.cards.forEach(function (item, i) {
    var x = 120 + i * 196;
    if (item.sold) {
      ctx.fillStyle = 'rgba(16,28,51,0.75)';
      ZL.roundRect(ctx, x, 126, 152, 176, 12); ctx.fill();
      ZL.text(ctx, 'SOLD', x + 76, 214, 22, '#f5b7b1', 'center');
    } else {
      ZL.drawCard(ctx, item.instance, x, 126, { dim: run.gold < item.price });
      ZL.registerHit(x, 126, 152, 176, 'shopCard', i);
    }
    ZL.text(ctx, '\u25cf ' + item.price, x + 76, 320, 18,
      run.gold >= item.price && !item.sold ? '#f9e79f' : '#95a5a6', 'center');
  });
  /* side stall: relic, potion, card removal */
  ctx.fillStyle = 'rgba(16,28,51,0.88)';
  ZL.roundRect(ctx, 924, 118, 316, 232, 14); ctx.fill();
  if (shop.relic && !shop.relicSold) {
    var relic = ZL.relicById(shop.relic);
    ZL.drawIconBadge(ctx, relic.icon, 962, 152, 20, relic.color);
    ZL.text(ctx, relic.name, 992, 146, 16.5, '#fff', 'left');
    ZL.wrapText(ctx, relic.text, 1082, 172, 270, 16, 13, '#d6eaf8', 'center');
    ZL.drawButton(ctx, 1010, 196, 140, 36, 'Buy \u25cf ' + shop.relicPrice, 'shopRelic', null,
      { color: '#7d3c98', size: 15, disabled: run.gold < shop.relicPrice });
  } else {
    ZL.text(ctx, 'Relic stall empty', 1082, 156, 15, '#95a5a6', 'center');
  }
  if (!shop.potionSold) {
    var potion = ZL.potionById(shop.potion);
    ZL.drawIconBadge(ctx, potion.icon, 962, 262, 18, potion.color);
    ZL.text(ctx, potion.name, 990, 256, 15.5, '#fff', 'left');
    ZL.text(ctx, potion.text, 990, 276, 12.5, '#d6eaf8', 'left');
    ZL.drawButton(ctx, 1010, 292, 140, 36, 'Buy \u25cf ' + shop.potionPrice, 'shopPotion', null,
      { color: '#2471a3', size: 15, disabled: run.gold < shop.potionPrice || run.potions.length >= ZL.MAX_POTIONS });
  }
  ZL.drawButton(ctx, 120, 362, 300, 48,
    shop.removed ? 'Card removal used' : 'Remove a card \u00b7 \u25cf ' + shop.removePrice,
    'shopRemove', null,
    { color: '#922b21', size: 16, disabled: shop.removed || run.gold < shop.removePrice });
  ZL.drawButton(ctx, 980, 382, 220, 52, 'Leave shop \u25b6', 'leaveNode', null,
    { color: '#1e8449', size: 18 });
  if (state.message) ZL.text(ctx, state.message, 640, 386, 16, '#10203a', 'center');
  ZL.drawTopBar(ctx, state);
  ZL.drawFooterHint(ctx, 'Click a card to buy it \u00b7 Esc / Leave to return to the chart');
};

ZL.drawRest = function (ctx, state, time) {
  var run = state.run;
  ZL.drawSky(ctx, 'dusk', time);
  ZL.drawIsle(ctx, 640, 330, 2.1, 'dusk');
  ZL.drawAirship(ctx, 330, 300, 0.95, time);
  /* campfire */
  ctx.fillStyle = '#5d4037';
  ctx.fillRect(600, 330, 80, 10);
  [0, 1, 2].forEach(function (i) {
    ctx.fillStyle = ['#e67e22', '#f39c12', '#f7dc6f'][i];
    var flicker = Math.sin(time * 9 + i * 2) * 5;
    ctx.beginPath();
    ctx.moveTo(612 + i * 22, 332);
    ctx.quadraticCurveTo(622 + i * 22 + flicker, 282 - i * 8, 632 + i * 22, 332);
    ctx.closePath(); ctx.fill();
  });
  ctx.fillStyle = 'rgba(16,28,51,0.9)';
  ZL.roundRect(ctx, 390, 62, 500, 66, 14); ctx.fill();
  ZL.text(ctx, 'A quiet isle. The crew rests.', 640, 84, 22, '#f7dc6f', 'center');
  ZL.text(ctx, 'HP ' + run.hp + '/' + run.maxHp + ' \u00b7 deck ' + run.deck.length + ' cards',
    640, 108, 15, '#eaf2f8', 'center');
  var healAmount = Math.floor(run.maxHp * 0.3) + (ZL.hasRelic(run, 'anchor-charm') ? 12 : 0);
  ZL.drawButton(ctx, 330, 368, 290, 58, '\u2668 Rest \u00b7 heal ' + healAmount + ' HP (1)',
    'restHeal', null, { color: '#1e8449', size: 17 });
  ZL.drawButton(ctx, 660, 368, 290, 58, '\u2692 Upgrade a card (2)',
    'restUpgrade', null, { color: '#7d3c98', size: 17 });
  ZL.drawTopBar(ctx, state);
  ZL.drawFooterHint(ctx, 'Choose one: heal, or upgrade a card in your deck');
};

ZL.drawEvent = function (ctx, state, time) {
  var run = state.run;
  var event = run.event;
  ZL.drawSky(ctx, 'dusk', time);
  ZL.drawAirship(ctx, 210, 320, 1.0, time);
  ctx.fillStyle = 'rgba(246,238,214,0.96)';
  ZL.roundRect(ctx, 400, 66, 640, 330, 16); ctx.fill();
  ctx.strokeStyle = '#8b5a2b'; ctx.lineWidth = 3;
  ZL.roundRect(ctx, 400, 66, 640, 330, 16); ctx.stroke();
  ZL.text(ctx, event.title, 720, 98, 25, '#5d4037', 'center');
  ZL.wrapText(ctx, event.body, 720, 132, 560, 21, 16, '#4e342e', 'center');
  if (state.eventResult) {
    ZL.wrapText(ctx, state.eventResult, 720, 216, 540, 22, 17, '#1e8449', 'center');
    ZL.drawButton(ctx, 600, 316, 240, 52, 'Sail on \u25b6 (Enter)', 'leaveNode', null,
      { color: '#1e8449', size: 18 });
  } else {
    event.choices.forEach(function (choice, i) {
      var y = 196 + i * 64;
      ZL.drawButton(ctx, 470, y, 500, 54, '', 'eventChoice', i, { color: '#2471a3' });
      ZL.text(ctx, (i + 1) + '. ' + choice.label, 720, y + 18, 17.5, '#fff', 'center');
      ZL.text(ctx, choice.detail, 720, y + 39, 13.5, '#d6eaf8', 'center');
    });
  }
  ZL.drawTopBar(ctx, state);
  ZL.drawFooterHint(ctx, 'Choose with mouse or keys 1-' + event.choices.length);
};

ZL.drawTreasure = function (ctx, state, time) {
  var run = state.run;
  ZL.drawSky(ctx, 'dusk', time);
  ZL.drawIsle(ctx, 640, 340, 2.0, 'dusk');
  /* chest */
  ctx.fillStyle = '#8b5a2b';
  ZL.roundRect(ctx, 540, 252, 200, 96, 10); ctx.fill();
  ctx.fillStyle = '#a9713a';
  ctx.beginPath(); ctx.ellipse(640, 254, 100, 42, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#f2b63c';
  ctx.fillRect(628, 216, 24, 132);
  ctx.beginPath(); ctx.arc(640, 292, 17, 0, Math.PI * 2); ctx.fill();
  ZL.text(ctx, '\u2726', 640, 292, 20, '#7e5109', 'center');
  ctx.fillStyle = 'rgba(16,28,51,0.9)';
  ZL.roundRect(ctx, 380, 70, 520, 86, 14); ctx.fill();
  ZL.text(ctx, 'A treasure isle!', 640, 96, 26, '#f7dc6f', 'center');
  ZL.wrapText(ctx, state.treasureText || 'The chest creaks open...',
    640, 126, 470, 20, 16, '#eaf2f8', 'center');
  ZL.drawButton(ctx, 520, 384, 240, 52, 'Take it \u25b6 (Enter)', 'leaveNode', null,
    { color: '#b7950b', size: 18 });
  ZL.drawTopBar(ctx, state);
  ZL.drawFooterHint(ctx, 'Relics and gold, straight into the ledger');
};

/* ---------- end screens & overlays ---------- */

ZL.drawEnd = function (ctx, state, time, won) {
  var run = state.run;
  ZL.drawSky(ctx, won ? 'day' : 'boss', time);
  ZL.drawAirship(ctx, 300, 320, 1.25, time);
  if (won) {
    var ghost = ZL.makeEnemy('admiral', ZL.makeRng('end'), 14);
    ctx.save(); ctx.globalAlpha = 0.5;
    ZL.drawEnemy(ctx, ghost, 1020, 320, 1.1, time);
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(16,28,51,0.92)';
  ZL.roundRect(ctx, 420, 62, 560, 300, 16); ctx.fill();
  ZL.text(ctx, won ? '\u2605 SKY LEGEND \u2605' : 'THE LEDGER CLOSES',
    700, 102, 34, won ? '#f7dc6f' : '#f5b7b1', 'center');
  ZL.text(ctx, won
    ? 'Admiral Vex falls. The archipelago is yours, captain.'
    : 'Your ship drifts down through the clouds on floor ' + run.floor + '.',
    700, 136, 16, '#eaf2f8', 'center');
  var rows = [
    ['Time', ZL.formatClock(ZL.runElapsed(run))],
    ['Floors charted', run.floor + ' / ' + ZL.MAP_FLOORS],
    ['Fights won', String(run.stats.fightsWon) + ' (elites ' + run.stats.elitesSlain + ')'],
    ['Damage dealt', String(run.stats.damageDealt)],
    ['Cards played', String(run.stats.cardsPlayed)],
    ['Final deck', run.deck.length + ' cards \u00b7 ' + run.relics.length + ' relics'],
    ['Gold earned', String(run.stats.goldEarned)],
    ['Seed', run.seed]
  ];
  rows.forEach(function (row, i) {
    var y = 172 + i * 23;
    ZL.text(ctx, row[0], 520, y, 15.5, '#aed6f1', 'left');
    ZL.text(ctx, row[1], 880, y, 15.5, '#fff', 'right');
  });
  ZL.drawButton(ctx, 560, 388, 280, 54, 'New Run \u25b6 (Enter)', 'restart', null,
    { color: '#1e8449', size: 19, hot: true });
  ZL.drawFooterHint(ctx, 'Enter / click for a fresh chart \u00b7 R rerolls the seed');
};

ZL.drawDeckOverlay = function (ctx, state) {
  var run = state.run;
  ctx.fillStyle = 'rgba(10,18,32,0.9)';
  ctx.fillRect(0, 0, ZL.W, ZL.H);
  var mode = state.overlay; /* 'deck' | 'upgrade' | 'remove' */
  var title = mode === 'upgrade' ? 'Choose a card to UPGRADE'
    : mode === 'remove' ? 'Choose a card to REMOVE'
    : 'Your Deck (' + run.deck.length + ' cards)';
  ZL.text(ctx, title, 640, 34, 24, '#f7dc6f', 'center');
  var sorted = run.deck.slice().sort(function (a, b) {
    var da = ZL.cardDef(a), db = ZL.cardDef(b);
    if (da.cost !== db.cost) return da.cost - db.cost;
    return da.name < db.name ? -1 : 1;
  });
  state.overlayCards = sorted;
  var perRow = Math.max(8, Math.ceil(sorted.length / 2));
  var cw = Math.min(138, Math.floor(1200 / perRow) - 12);
  var ch = Math.round(cw * 160 / 138);
  sorted.forEach(function (instance, i) {
    var col = i % perRow;
    var row = Math.floor(i / perRow);
    var rowCount = Math.min(perRow, sorted.length - row * perRow);
    var x = 640 - (rowCount * (cw + 12) - 12) / 2 + col * (cw + 12);
    var y = 58 + row * (ch + 14);
    if (y + ch > 452) return;
    var blocked = mode === 'upgrade' && instance.upgraded;
    ZL.drawCard(ctx, instance, x, y, { w: cw, h: ch, dim: blocked });
    if (mode !== 'deck' && !blocked) {
      ZL.registerHit(x, y, cw, ch, 'overlayCard', instance.serial);
    }
  });
  ZL.drawButton(ctx, 1090, 16, 150, 42, 'Close (Esc)', 'closeOverlay', null,
    { color: '#922b21', size: 15 });
  ZL.drawFooterHint(ctx, mode === 'deck'
    ? 'Esc / D closes \u00b7 sorted by cost'
    : 'Click a card to confirm \u00b7 Esc cancels');
};

ZL.drawTooltip = function (ctx, state) {
  if (!state.tooltip) return;
  var lines = state.tooltip.split('\n');
  ctx.font = 'bold 14px Georgia, serif';
  var w = Math.max.apply(null, lines.map(function (l) { return ctx.measureText(l).width; })) + 26;
  var h = lines.length * 19 + 16;
  var x = ZL.clamp(state.mouse.x + 16, 8, ZL.W - w - 8);
  var y = ZL.clamp(state.mouse.y - h - 10, 52, ZL.H - h - 8);
  ctx.fillStyle = 'rgba(16,28,51,0.95)';
  ZL.roundRect(ctx, x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = '#f2b63c'; ctx.lineWidth = 2;
  ZL.roundRect(ctx, x, y, w, h, 9); ctx.stroke();
  lines.forEach(function (line, i) {
    ZL.text(ctx, line, x + 13, y + 17 + i * 19, 14, i === 0 ? '#f7dc6f' : '#eaf2f8', 'left');
  });
};

ZL.drawParticles = function (ctx, state) {
  state.particles.forEach(function (p) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  });
  state.floaters.forEach(function (f) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, f.life);
    ZL.text(ctx, f.text, f.x, f.y, 20, f.color, 'center');
    ctx.restore();
  });
};

/* Master frame: pick the screen, then overlays, particles, tooltip. */
ZL.render = function (ctx, state, time) {
  ZL.ui = [];
  var screen = state.run.screen;
  if (screen === 'title') ZL.drawTitle(ctx, state, time);
  else if (screen === 'map') ZL.drawMap(ctx, state, time);
  else if (screen === 'battle') ZL.drawBattle(ctx, state, time);
  else if (screen === 'reward') ZL.drawReward(ctx, state, time);
  else if (screen === 'shop') ZL.drawShop(ctx, state, time);
  else if (screen === 'rest') ZL.drawRest(ctx, state, time);
  else if (screen === 'event') ZL.drawEvent(ctx, state, time);
  else if (screen === 'treasure') ZL.drawTreasure(ctx, state, time);
  else if (screen === 'win') ZL.drawEnd(ctx, state, time, true);
  else if (screen === 'lose') ZL.drawEnd(ctx, state, time, false);
  if (state.overlay) ZL.drawDeckOverlay(ctx, state);
  ZL.drawParticles(ctx, state);
  ZL.drawTooltip(ctx, state);
};
