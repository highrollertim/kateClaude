// js/art.js — all canvas rendering. Reads world state, never mutates it.
// Virtual coords: World.VIRTUAL_H high, ground at World.GROUND_Y.
(function (root) {
  'use strict';

  const ORANGE = '#D97757';
  const SKIN = '#F6DCC6', HAIR = '#262129', HAIR_HI = '#4A4154',
        TOP = '#26222B', SKIRT = '#6E4D66', LEG = '#5C4458',
        BOOT = '#2E2A33', EYE = '#3E5C50', METAL = '#C9CDD3', CHOKER = '#7A2B33';

  function roundRectPath(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function dot(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    const r = Math.max(0, Math.min(255, (n >> 16) + amt));
    const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
    const b = Math.max(0, Math.min(255, (n & 255) + amt));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function drawStarburst(ctx, x, y, r, color, lw) {
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (Math.PI / 4) * i;
      ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      ctx.lineTo(-Math.cos(a) * r, -Math.sin(a) * r);
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawBackground(ctx, viewW, camX, time) {
    const H = World.VIRTUAL_H;
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#FFF3E9');
    sky.addColorStop(0.65, '#FBD9BC');
    sky.addColorStop(1, '#F6C39A');
    ctx.fillStyle = sky;
    ctx.fillRect(-12, -12, viewW + 24, H + 24);

    const sunX = viewW * 0.8, sunY = 84;
    const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 90);
    halo.addColorStop(0, 'rgba(255,217,168,0.95)');
    halo.addColorStop(1, 'rgba(255,201,135,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sunX - 90, sunY - 90, 180, 180);
    ctx.fillStyle = '#FFCE96';
    ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();

    drawClouds(ctx, viewW, camX, time);
    drawDunes(ctx, viewW, camX * 0.25, 250, 60, '#F0B186', '#E8A172');
    drawDunes(ctx, viewW, camX * 0.5, 292, 42, '#E0905C', '#D5824D');
  }

  function blobCloud(ctx, x, y, s) {
    ctx.beginPath();
    ctx.ellipse(x, y, 44 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 30 * s, y - 8 * s, 26 * s, 10 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawClouds(ctx, viewW, camX, time) {
    ctx.fillStyle = 'rgba(255,239,224,0.85)';
    const SPAN = 520;
    const off = (camX * 0.12 + time * 6) % SPAN;
    for (let x = -off; x < viewW + 80; x += SPAN) {
      blobCloud(ctx, x + 60, 64, 1);
      blobCloud(ctx, x + 320, 110, 0.7);
    }
  }

  function drawDunes(ctx, viewW, off, baseY, amp, c1, c2) {
    const H = World.VIRTUAL_H;
    const WAVE = 300;
    const g = ctx.createLinearGradient(0, baseY - amp, 0, H);
    g.addColorStop(0, c1);
    g.addColorStop(1, c2);
    ctx.fillStyle = g;
    ctx.beginPath();
    const shift = off % WAVE;
    ctx.moveTo(-shift - WAVE, baseY);
    for (let x = -shift - WAVE; x < viewW + WAVE; x += WAVE) {
      ctx.quadraticCurveTo(x + WAVE / 2, baseY - amp, x + WAVE, baseY);
    }
    ctx.lineTo(viewW + WAVE * 2, H);
    ctx.lineTo(-WAVE * 2, H);
    ctx.closePath();
    ctx.fill();
  }

  function drawGround(ctx, viewW, camX) {
    const H = World.VIRTUAL_H, GY = World.GROUND_Y;
    const g = ctx.createLinearGradient(0, GY, 0, H);
    g.addColorStop(0, '#C9763F');
    g.addColorStop(1, '#B5662F');
    ctx.fillStyle = g;
    ctx.fillRect(-12, GY, viewW + 24, H - GY + 12);

    ctx.strokeStyle = 'rgba(163,90,40,0.55)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    const SPAN = 180;
    const off = camX % SPAN;
    ctx.beginPath();
    for (let x = -off; x < viewW; x += SPAN) {
      const k = Math.round((x + camX) / SPAN);
      const y = GY + 14 + (((k % 3) + 3) % 3) * 11;
      ctx.moveTo(x, y);
      ctx.lineTo(x + 26, y);
    }
    ctx.stroke();
  }

  // pose: 'run' | 'jump' | 'dead' | 'idle'
  function drawKate(ctx, x, footY, phase, pose, deathTimer, squash) {
    ctx.save();
    ctx.translate(x, footY);

    if (pose !== 'dead') {
      ctx.fillStyle = 'rgba(142,74,27,0.35)';
      ctx.beginPath();
      ctx.ellipse(0, 2, 26, 6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (pose === 'dead') {
      ctx.translate(0, -34);
      ctx.rotate(Math.min(deathTimer * 7, Math.PI * 0.55));
      ctx.translate(0, 34);
    }

    const run = pose === 'run';
    const swing = run ? Math.sin(phase) : 0;
    const bob = run ? Math.abs(Math.cos(phase)) * 3 : 0;
    const sq = squash || 0;
    ctx.scale(1 + sq * 0.8, 1 - sq * 0.8);
    ctx.translate(0, -bob);

    const hipY = -34, shoulderY = -62;

    drawArm(ctx, -swing * 0.9, shoulderY, true);
    drawLeg(ctx, -swing, hipY, pose, true);

    // skirt
    ctx.fillStyle = SKIRT;
    ctx.beginPath();
    ctx.moveTo(-13, -40);
    ctx.lineTo(13, -40);
    ctx.lineTo(17, -24);
    ctx.quadraticCurveTo(0, -18, -17, -24);
    ctx.closePath();
    ctx.fill();

    // torso: black top with lace-hem hint
    ctx.fillStyle = TOP;
    roundRectPath(ctx, -13, shoulderY - 2, 26, 28, 6);
    ctx.fill();
    ctx.strokeStyle = '#3C3545';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-11, -40);
    ctx.quadraticCurveTo(-6, -37, -2, -40);
    ctx.quadraticCurveTo(3, -37, 7, -40);
    ctx.quadraticCurveTo(10, -38, 11, -40);
    ctx.stroke();

    drawLeg(ctx, swing, hipY, pose, false);
    drawArm(ctx, swing * 0.9, shoulderY, false);

    // neck + choker
    ctx.fillStyle = SKIN;
    ctx.fillRect(-4, shoulderY - 8, 8, 8);
    ctx.fillStyle = CHOKER;
    roundRectPath(ctx, -5.5, shoulderY - 7, 11, 4, 2);
    ctx.fill();

    drawHead(ctx, shoulderY - 8, pose);

    ctx.restore();
  }

  function drawLeg(ctx, swing, hipY, pose, back) {
    const a = pose === 'jump' ? -0.9 + (back ? 0.35 : 0) : swing * 0.7;
    ctx.save();
    ctx.translate(back ? -4 : 4, hipY + 6);
    ctx.rotate(a);
    ctx.fillStyle = back ? shade(LEG, -16) : LEG;
    roundRectPath(ctx, -5, 0, 10, 28, 5);
    ctx.fill();
    ctx.fillStyle = back ? shade(BOOT, -10) : BOOT;
    roundRectPath(ctx, -6, 26, 13, 9, 4);
    ctx.fill();
    ctx.restore();
  }

  function drawArm(ctx, angle, shoulderY, back) {
    ctx.save();
    ctx.translate(back ? -10 : 10, shoulderY + 4);
    ctx.rotate(angle);
    ctx.fillStyle = back ? shade(TOP, 22) : TOP;
    roundRectPath(ctx, -4.5, -2, 9, 22, 4.5);
    ctx.fill();
    ctx.fillStyle = SKIN;
    dot(ctx, 0, 22, 4);
    ctx.restore();
  }

  function drawHead(ctx, neckTop, pose) {
    const cy = neckTop - 10;
    ctx.save();
    ctx.translate(0, cy);

    // face
    ctx.fillStyle = SKIN;
    ctx.beginPath();
    ctx.ellipse(1, 0, 12, 12.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // bob: crown + sides
    ctx.fillStyle = HAIR;
    ctx.beginPath();
    ctx.moveTo(-13, 2);
    ctx.quadraticCurveTo(-15, -14, 0, -14.5);
    ctx.quadraticCurveTo(14, -14, 13, 0);
    ctx.quadraticCurveTo(13.5, 6, 10, 8);
    ctx.quadraticCurveTo(12, -6, 1, -8);
    ctx.quadraticCurveTo(-9, -8, -9, 4);
    ctx.quadraticCurveTo(-9, 8, -7, 10);
    ctx.quadraticCurveTo(-13, 7, -13, 2);
    ctx.closePath();
    ctx.fill();
    // bangs
    ctx.beginPath();
    ctx.moveTo(-9, -4);
    ctx.quadraticCurveTo(-4, -10, 3, -9);
    ctx.quadraticCurveTo(9, -8, 11, -3);
    ctx.quadraticCurveTo(6, -6, 0, -5.5);
    ctx.quadraticCurveTo(-5, -5, -9, -1);
    ctx.closePath();
    ctx.fill();
    // highlight streak
    ctx.strokeStyle = HAIR_HI;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-6, -11);
    ctx.quadraticCurveTo(0, -13.5, 7, -12);
    ctx.stroke();

    if (pose === 'dead') {
      ctx.strokeStyle = EYE;
      ctx.lineWidth = 1.8;
      for (const ex of [-4, 5]) {
        ctx.beginPath();
        ctx.moveTo(ex - 2, -2); ctx.lineTo(ex + 2, 2);
        ctx.moveTo(ex + 2, -2); ctx.lineTo(ex - 2, 2);
        ctx.stroke();
      }
    } else {
      ctx.fillStyle = EYE;
      ctx.beginPath(); ctx.ellipse(-4, 0, 1.8, 2.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(5, 0, 1.8, 2.6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#B06A52';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-1, 6.5);
      ctx.quadraticCurveTo(1.5, 8.2, 4, 6.5);
      ctx.stroke();
    }

    // piercings: brow, nose, lip, ear ring
    ctx.fillStyle = METAL;
    dot(ctx, 7.5, -4.5, 1);
    dot(ctx, 2.5, 3.5, 0.9);
    dot(ctx, 0.5, 8, 0.9);
    dot(ctx, -11, 2, 1.2);

    ctx.restore();
  }

  function drawObstacle(ctx, o, screenX) {
    const x = screenX, y = o.y;
    ctx.save();
    ctx.fillStyle = 'rgba(142,74,27,0.35)';
    ctx.beginPath();
    ctx.ellipse(x + o.w / 2, World.GROUND_Y + 3, o.w * 0.62, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    if (o.type === 'cactus') {
      ctx.fillStyle = '#5E8C5A';
      roundRectPath(ctx, x + o.w * 0.32, y, o.w * 0.36, o.h, 8); ctx.fill();
      roundRectPath(ctx, x, y + o.h * 0.25, o.w * 0.26, o.h * 0.3, 6); ctx.fill();
      ctx.fillStyle = '#527E4F';
      roundRectPath(ctx, x + o.w * 0.74, y + o.h * 0.35, o.w * 0.26, o.h * 0.26, 6); ctx.fill();
      ctx.strokeStyle = '#4C7349';
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = 0.6;
      ctx.beginPath();
      ctx.moveTo(x + o.w * 0.45, y + 8); ctx.lineTo(x + o.w * 0.45, y + o.h - 6);
      ctx.moveTo(x + o.w * 0.56, y + 6); ctx.lineTo(x + o.w * 0.56, y + o.h - 4);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else {
      const cx = x + o.w / 2, cy = y + o.h / 2;
      ctx.save();
      if (o.type === 'roller') {
        ctx.translate(cx, cy);
        ctx.rotate(o.roll);
        ctx.translate(-cx, -cy);
      }
      const g = ctx.createLinearGradient(x, y, x + o.w * 0.6, y + o.h);
      g.addColorStop(0, '#A89B93');
      g.addColorStop(1, '#7E726B');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(x + o.w * 0.08, y + o.h * 0.75);
      ctx.quadraticCurveTo(x - o.w * 0.04, y + o.h * 0.2, x + o.w * 0.4, y + o.h * 0.05);
      ctx.quadraticCurveTo(x + o.w * 0.85, y - o.h * 0.08, x + o.w * 0.97, y + o.h * 0.45);
      ctx.quadraticCurveTo(x + o.w * 1.02, y + o.h * 0.85, x + o.w * 0.7, y + o.h * 0.97);
      ctx.quadraticCurveTo(x + o.w * 0.25, y + o.h * 1.05, x + o.w * 0.08, y + o.h * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(194,182,174,0.7)';
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + o.w * 0.28, y + o.h * 0.22);
      ctx.quadraticCurveTo(x + o.w * 0.5, y + o.h * 0.1, x + o.w * 0.68, y + o.h * 0.16);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(102,91,85,0.6)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + o.w * 0.45, y + o.h * 0.5);
      ctx.lineTo(x + o.w * 0.62, y + o.h * 0.65);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawMascot(ctx, x, y, s) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);

    ctx.fillStyle = ORANGE;
    ctx.save(); ctx.translate(-46, 0); ctx.rotate(0.35);
    ctx.beginPath(); ctx.ellipse(0, 0, 7, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.save(); ctx.translate(46, 0); ctx.rotate(-0.35);
    ctx.beginPath(); ctx.ellipse(0, 0, 7, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#B5572F';
    ctx.beginPath(); ctx.ellipse(-17, 32, 9, 5.5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(17, 32, 9, 5.5, 0, 0, Math.PI * 2); ctx.fill();

    const body = ctx.createLinearGradient(0, -40, 0, 30);
    body.addColorStop(0, '#E8895F');
    body.addColorStop(1, '#CE6A42');
    ctx.fillStyle = body;
    roundRectPath(ctx, -42, -40, 84, 70, 16);
    ctx.fill();
    ctx.fillStyle = 'rgba(244,167,126,0.8)';
    roundRectPath(ctx, -32, -35, 31, 9, 4.5);
    ctx.fill();
    ctx.fillStyle = 'rgba(181,87,47,0.45)';
    roundRectPath(ctx, -42, 14, 84, 16, 14);
    ctx.fill();

    ctx.fillStyle = '#FFF8F2';
    ctx.beginPath(); ctx.ellipse(-13, -14, 7.5, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(13, -14, 7.5, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2E2A33';
    ctx.beginPath(); ctx.ellipse(-11.3, -12, 3.6, 4.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(14.7, -12, 3.6, 4.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#FFF';
    dot(ctx, -10, -14.5, 1.3);
    dot(ctx, 16, -14.5, 1.3);
    ctx.strokeStyle = '#2E2A33';
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, -2);
    ctx.quadraticCurveTo(0, 1, 4, -2);
    ctx.stroke();
    ctx.fillStyle = '#F0A37F';
    dot(ctx, -26, -4, 4.5);
    dot(ctx, 26, -4, 4.5);
    drawStarburst(ctx, 0, 13, 8, '#FFF6F0', 2.8);

    ctx.restore();
  }

  function drawToken(ctx, t, screenX, time) {
    const y = t.y + Math.sin(time * 3 + t.bobSeed) * 5;
    const x = screenX;
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 30);
    glow.addColorStop(0, 'rgba(255,179,136,0.9)');
    glow.addColorStop(1, 'rgba(255,179,136,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 30, y - 30, 60, 60);

    if (t.kind === 'coin') {
      ctx.fillStyle = ORANGE;
      ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#C2643F';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, 15, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(240,163,127,0.8)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(x, y, 11.5, 0, Math.PI * 2); ctx.stroke();
      drawStarburst(ctx, x, y, 8, '#FFF6F0', 2.4);
    } else {
      drawMascot(ctx, x, y, 0.42);
    }
  }

  function drawParticles(ctx, world, camX) {
    for (const q of world.particles) {
      const x = q.x - camX;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, q.life * 2));
      ctx.fillStyle = q.color;
      if (q.kind === 'confetti') {
        ctx.translate(x, q.y);
        ctx.rotate(q.spin);
        ctx.fillRect(-q.size / 2, -q.size / 4, q.size, q.size / 2);
      } else {
        ctx.beginPath();
        ctx.arc(x, q.y, q.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.font = '700 17px "Trebuchet MS", sans-serif';
    for (const u of world.popups) {
      ctx.globalAlpha = Math.max(0, u.life);
      ctx.fillStyle = '#7A3D12';
      ctx.fillText('+$' + World.TOKEN_VALUE.toLocaleString('en-US'), u.x - camX, u.y);
    }
    ctx.restore();
  }

  function drawHUD(ctx, viewW, score, goal) {
    ctx.save();
    ctx.textBaseline = 'middle';

    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    roundRectPath(ctx, 16, 14, 158, 36, 18);
    ctx.fill();
    ctx.fillStyle = ORANGE;
    dot(ctx, 38, 32, 11);
    drawStarburst(ctx, 38, 32, 6, '#FFF', 1.8);
    ctx.fillStyle = '#7A3D12';
    ctx.font = '700 19px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('$' + score.toLocaleString('en-US'), 56, 33);

    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    roundRectPath(ctx, viewW - 170, 14, 154, 36, 18);
    ctx.fill();
    ctx.fillStyle = '#B5662F';
    ctx.font = '700 13px "Trebuchet MS", sans-serif';
    ctx.fillText('GOAL  $' + goal.toLocaleString('en-US'), viewW - 154, 33);

    const barW = Math.min(360, viewW - 380);
    if (barW > 80) {
      const bx = (viewW - barW) / 2;
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      roundRectPath(ctx, bx, 24, barW, 14, 7);
      ctx.fill();
      const f = Math.max(0.04, Math.min(1, score / goal));
      ctx.fillStyle = ORANGE;
      roundRectPath(ctx, bx, 24, barW * f, 14, 7);
      ctx.fill();
    }
    ctx.restore();
  }

  function render(ctx, world, viewW, shake, time) {
    const camX = world.distance;
    ctx.save();
    if (shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }

    drawBackground(ctx, viewW, camX, time);
    drawGround(ctx, viewW, camX);

    for (const t of world.tokens) {
      const sx = t.x - camX;
      if (sx > -60 && sx < viewW + 60) drawToken(ctx, t, sx, time);
    }
    for (const o of world.obstacles) {
      const sx = o.x - camX;
      if (sx > -120 && sx < viewW + 120) drawObstacle(ctx, o, sx);
    }

    const p = world.player;
    const pose = world.status === 'dead' ? 'dead'
      : world.status === 'won' ? 'idle'
      : p.onGround ? 'run' : 'jump';
    const squash = (world.status === 'running' && p.onGround && p.landTimer > 0) ? p.landTimer : 0;
    drawKate(ctx, p.x, p.y, p.runPhase, pose, world.deathTimer, squash);

    drawParticles(ctx, world, camX);
    drawHUD(ctx, viewW, world.score, world.goal);
    ctx.restore();
  }

  root.Art = { render };
})(window);
