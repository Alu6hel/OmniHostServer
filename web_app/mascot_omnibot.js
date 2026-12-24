/**
 * OmniHost Pro — Autonomous Seamless 3D Cyber-Server Mascot ("OmniBot")
 *
 * Modeled faithfully on the 5-view turnaround sheet (1. FRONT, BACK, LEFT SIDE, RIGHT SIDE, 3/4 VIEW):
 * - Plump egg-spheroid satin metallic ice-blue / slate-steel chassis with midnight-navy lower hull,
 *   antique gold piping seams, and glowing cyan/emerald neon contour strips.
 * - Jaunty tilted 5-point metallic golden crown with spring-lag physics (+ Dec 1–31 holly sprig).
 * - Dual angled Wi-Fi signal antennae emitting 3 animated concentric wave arcs reacting live to
 *   server power & speed-test activity.
 * - Two-pass 3D tilted planetary orbital halo ring fading from solar orange-amber (front) to
 *   neon emerald-cyan (sides/back) with an orbiting data-photon spark.
 * - Recessed dark-navy visor with expressive ice-cyan LED eyes (gaze tracking, blinks, knowing wink,
 *   happy ^ ^ overdrive arcs, radar-scan shimmer, amber standby, and cozy sleep crescents).
 * - Live reactive chest Power Core (⏻) and dual 4×4 shoulder server-rack micro-LED matrices.
 * - Strictly 2 articulated robot arms (right arm cradling a rotating 3D holographic Earth globe
 *   with orbital ticks & tiny emerald checkmarks) + strictly 2 chubby articulated robot legs/feet
 *   with cyan ion hover-thruster jets during flight glides.
 * - 100% VirtIO-GPU friendly: zero ctx.filter blur and zero ctx.shadowBlur in the 60fps loop.
 * - Safe MutationObserver (ignores #omnihost-bot-layer, observes 'class' only, 20ms debounced).
 */
(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.OmniHostBot = factory();
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this), function () {
  'use strict';

  var CANVAS_SIZE = 112;
  var HALF_CANVAS = CANVAS_SIZE / 2;
  var EDGE_INSET = 24.5;
  var CORNER_RADIUS = 30;
  var SLEEP_IDLE_MS = 18000;
  var DOUBLE_TAP_MS = 320;

  var STORAGE_MODE_KEY = 'omnihost_bot_mode';
  var STORAGE_ROAM_AREA_KEY = 'omnihost_bot_roam_area';
  var STORAGE_MUTED_KEY = 'omnihost_bot_muted';

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function smoothstep(t) {
    var x = clamp(t, 0, 1);
    return x * x * (3 - 2 * x);
  }

  function easeOutCubic(t) {
    var x = 1 - clamp(t, 0, 1);
    return 1 - x * x * x;
  }

  function normalizeAngle(rad) {
    var a = rad;
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function lerpAngle(from, to, t) {
    return normalizeAngle(from + normalizeAngle(to - from) * t);
  }

  function getEdgeAngle(edge) {
    if (edge === 'right') return -Math.PI / 2;
    if (edge === 'top') return Math.PI;
    if (edge === 'left') return Math.PI / 2;
    return 0;
  }

  function getEdgeHeading(edge, dir) {
    var ea = getEdgeAngle(edge);
    return dir >= 0 ? ea : normalizeAngle(ea + Math.PI);
  }

  function getNextEdgeForCorner(edge, dir) {
    if (dir >= 0) {
      if (edge === 'bottom') return 'right';
      if (edge === 'right') return 'top';
      if (edge === 'top') return 'left';
      return 'bottom';
    }
    if (edge === 'bottom') return 'left';
    if (edge === 'left') return 'top';
    if (edge === 'top') return 'right';
    return 'bottom';
  }

  var holidayDateOverride = null;

  function isHolidaySeason() {
    var d = holidayDateOverride instanceof Date ? holidayDateOverride : new Date();
    return d.getMonth() === 11 && d.getDate() >= 1 && d.getDate() <= 31;
  }

  function drawRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(x, y, w, h, r);
    } else {
      var rad = Math.min(r || 0, w / 2, h / 2);
      ctx.moveTo(x + rad, y);
      ctx.lineTo(x + w - rad, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
      ctx.lineTo(x + w, y + h - rad);
      ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
      ctx.lineTo(x + rad, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
      ctx.lineTo(x, y + rad);
      ctx.quadraticCurveTo(x, y, x + rad, y);
      ctx.closePath();
    }
  }

  function getPalette(themeClass, serversRunning) {
    var base = {
      bodyLight: '#a9daf7',
      bodyMid: '#5b8db8',
      bodyDark: '#23456b',
      hullDark: '#0f1f36',
      hullEdge: '#07111f',
      visorBg: '#0b1628',
      visorRim: '#254a73',
      goldBright: '#ffe58a',
      goldMain: '#e5b63c',
      goldDark: '#9a6e14',
      neonPrimary: '#38bdf8',
      neonCore: '#e6fcff',
      neonSecondary: '#34d399',
      orbitFrontA: '#ff7b29',
      orbitFrontB: '#ffb347',
      orbitBackA: '#2ef2a0',
      orbitBackB: '#38bdf8',
      holoCore: '#7dd3fc',
      holoWire: 'rgba(125, 211, 252, 0.72)',
      holoGlow: 'rgba(56, 189, 248, 0.28)',
      shadowColor: 'rgba(0, 0, 0, 0.45)',
      bubbleBg: 'rgba(10, 16, 28, 0.96)',
      bubbleBorder: '#38bdf8',
      bubbleText: '#f8fafc',
    };

    if (themeClass && themeClass.indexOf('theme-secret-christmas') !== -1) {
      base.neonPrimary = '#F0C973';
      base.neonCore = '#FFFDF5';
      base.neonSecondary = '#34D399';
      base.orbitFrontA = '#DC2626';
      base.orbitFrontB = '#F0C973';
      base.orbitBackA = '#34D399';
      base.orbitBackB = '#E2E8F0';
      base.holoCore = '#FDE68A';
      base.holoWire = 'rgba(240, 201, 115, 0.72)';
      base.holoGlow = 'rgba(52, 211, 153, 0.28)';
      base.bubbleBg = 'rgba(8, 24, 18, 0.96)';
      base.bubbleBorder = '#F0C973';
      base.isWinterTheme = isHolidaySeason();
    } else if (themeClass && themeClass.indexOf('theme-cyberpunk') !== -1) {
      base.neonPrimary = '#00f5ff';
      base.orbitFrontA = '#ff007f';
      base.orbitFrontB = '#ff66b2';
      base.orbitBackA = '#00f5ff';
      base.orbitBackB = '#ffe600';
      base.holoGlow = 'rgba(0, 245, 255, 0.30)';
      base.bubbleBg = 'rgba(18, 8, 34, 0.96)';
      base.bubbleBorder = '#00f5ff';
    } else if (themeClass && themeClass.indexOf('theme-gold') !== -1) {
      base.neonPrimary = '#fbbf24';
      base.neonCore = '#fffbeb';
      base.neonSecondary = '#f59e0b';
      base.orbitFrontA = '#ff9a1f';
      base.orbitFrontB = '#ffe066';
      base.orbitBackA = '#fbbf24';
      base.orbitBackB = '#38bdf8';
      base.holoCore = '#fde68a';
      base.holoWire = 'rgba(253, 230, 138, 0.72)';
      base.holoGlow = 'rgba(251, 191, 36, 0.28)';
      base.bubbleBg = 'rgba(24, 18, 8, 0.96)';
      base.bubbleBorder = '#fbbf24';
    } else if (themeClass && themeClass.indexOf('theme-nord') !== -1) {
      base.neonPrimary = '#7dd3fc';
      base.neonSecondary = '#6ee7b7';
      base.bubbleBg = 'rgba(20, 28, 42, 0.96)';
      base.bubbleBorder = '#7dd3fc';
    } else if (themeClass && themeClass.indexOf('theme-slate') !== -1) {
      base.neonPrimary = '#e4e4e7';
      base.neonSecondary = '#34d399';
      base.bubbleBg = 'rgba(22, 22, 26, 0.96)';
      base.bubbleBorder = '#a1a1aa';
    }

    if (!serversRunning) {
      base.neonPrimary = '#f59e0b';
      base.neonCore = '#fef3c7';
      base.neonSecondary = '#94a3b8';
      base.holoGlow = 'rgba(245, 158, 11, 0.20)';
      base.holoCore = '#fcd34d';
      base.holoWire = 'rgba(251, 191, 36, 0.55)';
    }
    return base;
  }

  // ---------- Lightweight Procedural Audio Synthesizer ----------
  var audioCtx = null;
  function getAudioCtx(muted) {
    if (muted) return null;
    try {
      if (!audioCtx) {
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) audioCtx = new Ctx();
      }
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume().catch(function () {});
      }
      return audioCtx;
    } catch (_) {
      return null;
    }
  }

  function playChirp(muted) {
    var ctx = getAudioCtx(muted);
    if (!ctx) return;
    var now = ctx.currentTime;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.085);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  function playPowerTone(muted, online) {
    var ctx = getAudioCtx(muted);
    if (!ctx) return;
    var now = ctx.currentTime;
    var freqs = online ? [392, 587.3, 784] : [520, 340, 210];
    freqs.forEach(function (f, i) {
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = online ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.065);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.setValueAtTime(0.09, now + i * 0.065);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.065 + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.065);
      osc.stop(now + i * 0.065 + 0.24);
    });
  }

  function playOverdriveChord(muted) {
    var ctx = getAudioCtx(muted);
    if (!ctx) return;
    var now = ctx.currentTime;
    var notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach(function (n, idx) {
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n, now + idx * 0.045);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.setValueAtTime(0.08, now + idx * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.48);
    });
  }

  // ---------- Reusable High-Craft Drawing Primitives ----------

  function drawHolidayHolly(ctx, x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    function leaf(rot) {
      ctx.save();
      ctx.rotate(rot);
      ctx.fillStyle = '#15803d';
      ctx.strokeStyle = '#052e16';
      ctx.lineWidth = 0.55;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(3.4, -2.2, 6.4, -0.2);
      ctx.quadraticCurveTo(3.2, 2.0, 0, 0);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    leaf(-0.52);
    leaf(0.45);
    var berries = [
      { bx: -0.9, by: 0.6 },
      { bx: 1.1, by: 0.7 },
      { bx: 0.1, by: -0.8 },
    ];
    for (var i = 0; i < berries.length; i++) {
      var b = berries[i];
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(b.bx, b.by, 1.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fca5a5';
      ctx.beginPath();
      ctx.arc(b.bx - 0.3, b.by - 0.32, 0.38, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  /** Jaunty tilted 5-point metallic golden crown with pearl spire tips */
  function drawGoldenCrown(ctx, x, y, tilt, scale, p) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    ctx.scale(scale, scale);

    // Cozy miniature crimson-velvet Santa cap peeking jauntily behind the golden crown in Winter theme
    if (p && p.isWinterTheme) {
      ctx.save();
      ctx.fillStyle = '#B91C1C';
      ctx.strokeStyle = '#7F1D1D';
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(-8.4, 1.0);
      ctx.quadraticCurveTo(-2.5, -14.8, 12.6, -8.8);
      ctx.quadraticCurveTo(6.2, -3.5, 8.2, 1.0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Fluffy white pom-pom
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      ctx.arc(13.2, -8.4, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    var cg = ctx.createLinearGradient(-10, -8, 10, 4);
    cg.addColorStop(0, p.goldDark);
    cg.addColorStop(0.28, p.goldBright);
    cg.addColorStop(0.62, p.goldMain);
    cg.addColorStop(1, p.goldDark);

    ctx.fillStyle = cg;
    ctx.strokeStyle = p.goldDark;
    ctx.lineWidth = 0.75;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-9.2, 3.2);
    ctx.lineTo(-10.4, -4.4);
    ctx.lineTo(-5.2, -0.6);
    ctx.lineTo(-3.2, -6.2);
    ctx.lineTo(0, -1.5);
    ctx.lineTo(3.2, -6.2);
    ctx.lineTo(5.2, -0.6);
    ctx.lineTo(10.4, -4.4);
    ctx.lineTo(9.2, 3.2);
    ctx.quadraticCurveTo(0, 5.2, -9.2, 3.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Base band highlight
    ctx.strokeStyle = p.goldBright;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-8.2, 1.5);
    ctx.quadraticCurveTo(0, 3.1, 8.2, 1.5);
    ctx.stroke();

    // 5 gold spire beads
    var tips = [
      [-10.4, -4.8],
      [-3.2, -6.6],
      [0, -2.1],
      [3.2, -6.6],
      [10.4, -4.8],
    ];
    for (var i = 0; i < tips.length; i++) {
      ctx.fillStyle = p.goldBright;
      ctx.beginPath();
      ctx.arc(tips[i][0], tips[i][1], i === 1 || i === 3 ? 1.15 : 1.0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Center tiny cyan/amber gem
    ctx.fillStyle = p.neonPrimary;
    ctx.beginPath();
    ctx.arc(0, 1.0, 1.1, 0, Math.PI * 2);
    ctx.fill();

    if (isHolidaySeason()) {
      drawHolidayHolly(ctx, -6.5, 2.2, 0.72);
    }

    ctx.restore();
  }

  /** Angled metallic stub antenna with gold collar and 3 animated Wi-Fi wave arcs */
  function drawWifiAntenna(ctx, x, y, rot, time, activeSpeed, p, serversRunning, waveBoost) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);

    // Gold collar mount
    ctx.fillStyle = p.goldMain;
    ctx.strokeStyle = p.goldDark;
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.ellipse(0, 0, 2.8, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Blue-steel antenna stalk
    var ag = ctx.createLinearGradient(-1.8, -9, 1.8, 0);
    ag.addColorStop(0, p.bodyDark);
    ag.addColorStop(0.5, p.bodyLight);
    ag.addColorStop(1, p.bodyDark);
    ctx.fillStyle = ag;
    ctx.strokeStyle = p.hullEdge;
    ctx.lineWidth = 0.55;
    drawRoundRect(ctx, -1.6, -9.2, 3.2, 9.2, 1.2);
    ctx.fill();
    ctx.stroke();

    // Glowing emitter tip
    var tipGlow = ctx.createRadialGradient(0, -9.6, 0.3, 0, -9.6, 4.2 + waveBoost * 2.5);
    tipGlow.addColorStop(0, p.neonCore);
    tipGlow.addColorStop(0.45, p.neonPrimary);
    tipGlow.addColorStop(1, 'rgba(56,189,248,0)');
    ctx.fillStyle = tipGlow;
    ctx.beginPath();
    ctx.arc(0, -9.6, 4.2 + waveBoost * 2.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = p.neonCore;
    ctx.beginPath();
    ctx.arc(0, -9.6, 1.55, 0, Math.PI * 2);
    ctx.fill();

    // 3 concentric animated Wi-Fi wave arcs radiating outward
    var freq = serversRunning ? activeSpeed : 0.75;
    for (var w = 0; w < 3; w++) {
      var phase = ((time * freq) - w * 0.28) % 1;
      if (phase < 0) phase += 1;
      var alpha = serversRunning ? (1 - Math.abs(phase * 2 - 1)) * 0.92 + 0.12 : 0.22 + 0.18 * Math.sin(time * 2 - w);
      var rad = 4.4 + w * 3.1;
      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0.08, 1);
      ctx.strokeStyle = w === 2 ? p.neonSecondary : p.neonPrimary;
      ctx.lineWidth = 1.45 - w * 0.18;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, -10.5, rad, -Math.PI * 0.78, -Math.PI * 0.22, false);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  /** Dual 4×4 Shoulder Server-Rack Micro-LED Matrix */
  function drawShoulderLedMatrix(ctx, x, y, w, h, rot, time, activityBoost, p, serversRunning) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);

    // Dark-navy rounded shoulder pauldron housing
    ctx.fillStyle = p.hullDark;
    ctx.strokeStyle = p.bodyDark;
    ctx.lineWidth = 0.85;
    drawRoundRect(ctx, -w / 2, -h / 2, w, h, 3.0);
    ctx.fill();
    ctx.stroke();

    // 4×4 grid of 16 micro-LED squares
    var cols = 4;
    var rows = 4;
    var pad = 1.8;
    var cellW = (w - pad * 2 - (cols - 1) * 0.9) / cols;
    var cellH = (h - pad * 2 - (rows - 1) * 0.9) / rows;
    for (var r = 0; r < rows; r++) {
      for (var c = 0; c < cols; c++) {
        var cx = -w / 2 + pad + c * (cellW + 0.9);
        var cy = -h / 2 + pad + r * (cellH + 0.9);
        var hash = Math.sin(time * (2.6 + activityBoost * 5.0) + r * 3.1 + c * 1.9);
        if (!serversRunning) {
          ctx.fillStyle = (r === 0 && c === 0 && Math.sin(time * 2) > 0) ? p.neonPrimary : '#1f2d42';
        } else if (hash > 0.45) {
          ctx.fillStyle = p.neonSecondary;
        } else if (hash > -0.15) {
          ctx.fillStyle = p.neonPrimary;
        } else {
          ctx.fillStyle = '#183452';
        }
        drawRoundRect(ctx, cx, cy, cellW, cellH, 0.5);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  /** Floating 3D Holographic Earth/Network Globe with lat/lon grid, packet orbits & emerald checkmarks */
  function drawHoloGlobe(ctx, x, y, radius, time, p, expandFactor, serversRunning) {
    var r = radius * (1 + expandFactor * 0.34);
    ctx.save();
    ctx.translate(x, y);

    // Outer translucent atmospheric aura (no shadowBlur!)
    var aura = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r * 1.65);
    aura.addColorStop(0, serversRunning ? 'rgba(125, 211, 252, 0.46)' : 'rgba(251, 191, 36, 0.30)');
    aura.addColorStop(0.55, p.holoGlow);
    aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
    ctx.fill();

    // Inner glass globe body
    var gg = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
    gg.addColorStop(0, serversRunning ? 'rgba(224, 242, 254, 0.85)' : 'rgba(254, 243, 199, 0.65)');
    gg.addColorStop(0.6, serversRunning ? 'rgba(14, 165, 233, 0.52)' : 'rgba(217, 119, 6, 0.40)');
    gg.addColorStop(1, serversRunning ? 'rgba(2, 132, 199, 0.72)' : 'rgba(146, 64, 14, 0.62)');
    ctx.fillStyle = gg;
    ctx.strokeStyle = p.neonCore;
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Clipped wireframe latitude / longitude & rotating continent patches
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r - 0.3, 0, Math.PI * 2);
    ctx.clip();

    // Moving continent-like translucent silhouettes
    var spin = (time * (serversRunning ? 1.1 : 0.25)) % (Math.PI * 2);
    ctx.fillStyle = serversRunning ? 'rgba(186, 230, 253, 0.42)' : 'rgba(253, 230, 138, 0.32)';
    for (var m = 0; m < 3; m++) {
      var mx = Math.sin(spin + m * 2.1) * r * 0.62;
      var my = (m - 1) * r * 0.32;
      ctx.beginPath();
      ctx.ellipse(mx, my, r * 0.28, r * 0.22, m * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Latitude bands
    ctx.strokeStyle = p.holoWire;
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.35, r * 0.9, r * 0.18, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, r * 0.35, r * 0.9, r * 0.18, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Rotating longitude meridian ellipses
    for (var k = 0; k < 2; k++) {
      var mer = Math.cos(spin + k * Math.PI * 0.5);
      ctx.beginPath();
      ctx.ellipse(0, 0, Math.max(0.8, Math.abs(mer) * r), r, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // 2 tilted glowing packet-orbit rings around globe
    ctx.save();
    ctx.strokeStyle = p.neonCore;
    ctx.globalAlpha = serversRunning ? 0.68 : 0.35;
    ctx.lineWidth = 0.85;
    ctx.rotate(time * 0.45 + 0.35);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.38, r * 0.42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(-0.95);
    ctx.strokeStyle = p.neonSecondary;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.30, r * 0.38, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Tiny orbiting emerald packet checkmarks/sparks
    if (serversRunning) {
      for (var c = 0; c < 3; c++) {
        var ca = time * 1.6 + c * 2.1;
        var px = Math.cos(ca) * r * 1.32;
        var py = Math.sin(ca) * r * 0.92;
        ctx.strokeStyle = c === 1 ? p.neonCore : p.neonSecondary;
        ctx.lineWidth = 1.05;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px - 1.5, py);
        ctx.lineTo(px - 0.3, py + 1.2);
        ctx.lineTo(px + 1.6, py - 1.2);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  /** Half of the 3D tilted planetary orbital halo ring (pass='back' or 'front') */
  function drawOrbitalRing(ctx, pass, rx, ry, tilt, time, p, boost) {
    ctx.save();
    ctx.translate(0, -3.5);
    ctx.rotate(tilt);

    var startA = pass === 'back' ? Math.PI : 0;
    var endA = pass === 'back' ? Math.PI * 2 : Math.PI;

    var g = ctx.createLinearGradient(-rx, 0, rx, 0);
    if (pass === 'back') {
      g.addColorStop(0, p.orbitFrontA);
      g.addColorStop(0.45, p.orbitBackA);
      g.addColorStop(1, p.orbitBackB);
    } else {
      g.addColorStop(0, p.orbitFrontA);
      g.addColorStop(0.5, p.orbitFrontB);
      g.addColorStop(1, p.orbitBackA);
    }

    // Soft outer halo stroke
    ctx.save();
    ctx.globalAlpha = 0.28 + boost * 0.25;
    ctx.strokeStyle = g;
    ctx.lineWidth = 4.6 + boost * 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, startA, endA, false);
    ctx.stroke();
    ctx.restore();

    // Crisp core neon ring stroke
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.9 + boost * 0.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, startA, endA, false);
    ctx.stroke();

    // Orbiting bright data-photon spark racing around ring
    var sparkA = (time * (1.8 + boost * 2.6)) % (Math.PI * 2);
    var isBackSpark = sparkA >= Math.PI;
    if ((pass === 'back' && isBackSpark) || (pass === 'front' && !isBackSpark)) {
      var sx = Math.cos(sparkA) * rx;
      var sy = Math.sin(sparkA) * ry;
      var sg = ctx.createRadialGradient(sx, sy, 0.3, sx, sy, 4.5 + boost * 2);
      sg.addColorStop(0, '#ffffff');
      sg.addColorStop(0.45, p.neonPrimary);
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sx, sy, 4.5 + boost * 2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  /** Chubby segmented robotic leg/foot with gold hip/ankle rings (+ ion jet when flying) */
  function drawRobotFoot(ctx, x, y, scale, rot, p, flightBlend, time) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.scale(scale, scale);

    // Cyan ion hover-thruster plume under sole during flight/hover glides
    if (flightBlend > 0.08) {
      var pulse = 0.85 + Math.sin(time * 28 + x) * 0.22;
      var jh = (7.5 + pulse * 4.5) * flightBlend;
      var jg = ctx.createLinearGradient(0, 2.5, 0, 2.5 + jh);
      jg.addColorStop(0, 'rgba(230, 252, 255, 0.92)');
      jg.addColorStop(0.45, p.neonPrimary);
      jg.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = jg;
      ctx.beginPath();
      ctx.moveTo(-4.0, 2.4);
      ctx.lineTo(4.0, 2.4);
      ctx.lineTo(1.8, 2.4 + jh);
      ctx.lineTo(-1.8, 2.4 + jh);
      ctx.closePath();
      ctx.fill();
    }

    // Gold hip/ankle collar ring
    ctx.fillStyle = p.goldMain;
    ctx.strokeStyle = p.goldDark;
    ctx.lineWidth = 0.55;
    ctx.beginPath();
    ctx.ellipse(0, -3.2, 4.4, 2.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Metallic blue-steel rounded boot
    var fg = ctx.createLinearGradient(-5, -3, 5, 4);
    fg.addColorStop(0, p.bodyLight);
    fg.addColorStop(0.55, p.bodyMid);
    fg.addColorStop(1, p.hullDark);
    ctx.fillStyle = fg;
    ctx.strokeStyle = p.hullEdge;
    ctx.lineWidth = 0.7;
    drawRoundRect(ctx, -5.2, -3.2, 10.4, 6.2, 3.0);
    ctx.fill();
    ctx.stroke();

    // Grooved dark sole plate
    ctx.fillStyle = p.hullDark;
    drawRoundRect(ctx, -4.6, 1.4, 9.2, 1.9, 0.9);
    ctx.fill();

    // Specular toe glint
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.beginPath();
    ctx.ellipse(-1.6, -1.2, 2.1, 0.85, -0.25, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /** Reactive glowing chest Power Core icon (⏻) */
  function drawChestPowerCore(ctx, x, y, r, p, serversRunning, turboPulse) {
    ctx.save();
    ctx.translate(x, y);

    // Outer recessed bezel
    ctx.fillStyle = p.hullDark;
    ctx.strokeStyle = p.bodyDark;
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Inner soft radial glow (zero shadowBlur!)
    var glow = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r * 1.15);
    if (serversRunning) {
      glow.addColorStop(0, 'rgba(230, 252, 255, ' + (0.65 + turboPulse * 0.3) + ')');
      glow.addColorStop(0.5, 'rgba(56, 189, 248, 0.35)');
      glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    } else {
      glow.addColorStop(0, 'rgba(253, 230, 138, 0.42)');
      glow.addColorStop(0.55, 'rgba(245, 158, 11, 0.22)');
      glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    }
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
    ctx.fill();

    // Iconic ⏻ arc + vertical stem
    ctx.strokeStyle = p.neonCore;
    ctx.lineWidth = r * 0.22;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0.4, r * 0.56, -Math.PI * 0.30, Math.PI * 1.30, false);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.68);
    ctx.lineTo(0, -r * 0.08);
    ctx.stroke();

    ctx.restore();
  }

  /**
   * 1. FRONT & 3/4 VIEW — Iconic hero turnaround portrait
   * Strictly 2 articulated robot arms (right holds holographic globe) + 2 chubby robot feet.
   */
  function drawBotFront3Quarter(ctx, opts) {
    var p = opts.p;
    var time = opts.time;
    var breath = opts.breath;
    var crownBob = opts.crownBob;
    var headTilt = opts.headTilt;
    var lookX = opts.lookX;
    var lookY = opts.lookY;
    var blinkAmt = opts.blinkAmt;
    var winkAmt = opts.winkAmt;
    var sleepBlend = opts.sleepBlend;
    var happyEyes = opts.happyEyes;
    var flightBlend = opts.flightBlend;
    var turboBoost = opts.turboBoost;
    var serversRunning = opts.serversRunning;
    var wavePhase = opts.wavePhase;
    var activityBoost = opts.activityBoost;
    var footStride = opts.footStride;
    var scale = opts.scale || 1;
    var showProps = opts.showProps !== false;

    ctx.save();
    ctx.scale(scale, scale);

    var bobY = breath * 1.1 + sleepBlend * 3.8 - flightBlend * 3.0;
    var squashY = 1 + sleepBlend * -0.07 + breath * 0.014;
    var squashX = 1 + sleepBlend * 0.06;
    var orbitTilt = -0.14 + Math.sin(time * 0.9) * 0.04;
    var wifiRate = serversRunning ? (1.2 + activityBoost * 2.2 + turboBoost * 2.5) : 0.6;

    // 1. Back half of planetary orbital halo ring
    if (showProps) {
      drawOrbitalRing(ctx, 'back', 28.5 + turboBoost * 5, 8.2 + turboBoost * 2, orbitTilt, time, p, turboBoost);
    }

    // 2. Strictly 2 chubby articulated robotic legs/feet
    if (sleepBlend < 0.88) {
      var legAlpha = 1 - smoothstep(sleepBlend * 1.15);
      ctx.save();
      ctx.globalAlpha = legAlpha;
      var sL = Math.sin(footStride) * 1.5 * (1 - flightBlend);
      var sR = -sL;
      drawRobotFoot(ctx, -9.8, 22.0 + sL - flightBlend * 1.5, 0.98, 0.08 + flightBlend * 0.14, p, flightBlend, time);
      drawRobotFoot(ctx, 9.8, 22.0 + sR - flightBlend * 1.5, 0.98, -0.08 - flightBlend * 0.14, p, flightBlend, time);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(0, bobY);
    ctx.rotate(headTilt * 0.45);
    ctx.scale(squashX, squashY);

    // 3. Dual Angled Wi-Fi Signal Antennae
    drawWifiAntenna(ctx, -14.2, -14.6, -0.66 + breath * 0.03, time, wifiRate, p, serversRunning, turboBoost);
    drawWifiAntenna(ctx, 14.2, -14.6, 0.66 - breath * 0.03, time, wifiRate, p, serversRunning, turboBoost);

    // 4. Right Arm (viewer's left) + Floating 3D Holographic Earth Globe
    if (showProps) {
      ctx.save();
      var rArmY = 4.2 + Math.sin(time * 2.4) * 1.0 - flightBlend * 2.2;
      ctx.translate(-21.2, rArmY);
      ctx.rotate(-0.22 - turboBoost * 0.18 - sleepBlend * -0.35);

      // Arm cylinder & gold cuff
      ctx.fillStyle = p.bodyMid;
      ctx.strokeStyle = p.hullEdge;
      ctx.lineWidth = 0.65;
      drawRoundRect(ctx, -4.4, -2.5, 7.6, 10.2, 3.2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = p.goldMain;
      ctx.beginPath();
      ctx.ellipse(-1.4, 5.2, 3.6, 1.3, 0.35, 0, Math.PI * 2);
      ctx.fill();

      // Mechanical palm cradling holographic globe
      drawHoloGlobe(ctx, -4.8, -5.8 - turboBoost * 2.2, 8.6, time, p, turboBoost * 0.85, serversRunning);
      ctx.restore();
    }

    // 5. Left Arm (viewer's right) — waves playfully on idle or pumps in overdrive
    if (showProps) {
      ctx.save();
      var waveRot = Math.sin(wavePhase) * 0.36;
      ctx.translate(21.2, 4.2 - flightBlend * 1.8);
      ctx.rotate(0.24 - waveRot - turboBoost * 0.65 + sleepBlend * 0.25);

      ctx.fillStyle = p.bodyMid;
      ctx.strokeStyle = p.hullEdge;
      ctx.lineWidth = 0.65;
      drawRoundRect(ctx, -3.2, -2.2, 7.8, 10.8, 3.2);
      ctx.fill();
      ctx.stroke();

      // Glowing cyan forearm accent pill
      ctx.fillStyle = p.neonPrimary;
      drawRoundRect(ctx, 1.2, 1.8, 1.8, 4.2, 0.9);
      ctx.fill();

      ctx.fillStyle = p.goldMain;
      ctx.beginPath();
      ctx.ellipse(0.7, 7.6, 3.6, 1.3, 0, 0, Math.PI * 2);
      ctx.fill();

      // Tiny mechanical 3-finger hand
      ctx.fillStyle = p.hullDark;
      ctx.beginPath();
      ctx.arc(0.7, 9.8, 2.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 6. Dual 4×4 Shoulder Server-Rack LED Matrices
    drawShoulderLedMatrix(ctx, -19.2, 0.4, 9.2, 9.0, -0.22, time, activityBoost + turboBoost, p, serversRunning);
    drawShoulderLedMatrix(ctx, 19.2, 0.4, 9.2, 9.0, 0.22, time, activityBoost + turboBoost, p, serversRunning);

    // 7. Plump Egg-Spheroid Metallic Ice-Blue Chassis
    var bodyG = ctx.createRadialGradient(-7, -10, 3, 0, 2, 26);
    bodyG.addColorStop(0, p.bodyLight);
    bodyG.addColorStop(0.55, p.bodyMid);
    bodyG.addColorStop(1, p.bodyDark);
    ctx.fillStyle = bodyG;
    ctx.strokeStyle = p.hullEdge;
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.ellipse(0, 1.0, 20.8, 21.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Midnight-navy lower belly hull plate
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 1.0, 20.5, 21.5, 0, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = p.hullDark;
    ctx.beginPath();
    ctx.ellipse(0, 19.5, 21.5, 11.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Gold waist piping seam separating lower navy hull
    ctx.strokeStyle = p.goldMain;
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    ctx.moveTo(-21, 12.2);
    ctx.quadraticCurveTo(0, 20.2, 21, 12.2);
    ctx.stroke();

    // Glowing emerald / cyan lower contour accent lines
    ctx.strokeStyle = p.neonSecondary;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(-18.5, 8.2);
    ctx.quadraticCurveTo(-11, 11.2, -7.8, 12.5);
    ctx.moveTo(18.5, 8.2);
    ctx.quadraticCurveTo(11, 11.2, 7.8, 12.5);
    ctx.stroke();

    // Specular metallic sheen on crown forehead
    ctx.fillStyle = 'rgba(255, 255, 255, 0.34)';
    ctx.beginPath();
    ctx.ellipse(-6.5, -14.8, 7.2, 3.2, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 8. Front half of planetary orbital halo ring wrapping across shoulders/waist
    if (showProps) {
      drawOrbitalRing(ctx, 'front', 28.5 + turboBoost * 5, 8.2 + turboBoost * 2, orbitTilt, time, p, turboBoost);
    }

    // 9. Recessed Dark-Navy Visor & Expressive Ice-Cyan LED Eyes
    ctx.fillStyle = p.visorBg;
    ctx.strokeStyle = p.goldMain;
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.ellipse(0, -7.6, 13.8, 8.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Subtle glass glint on upper visor edge
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(0, -6.4, 11.2, Math.PI * 1.18, Math.PI * 1.62, false);
    ctx.stroke();

    // Eyes
    var lx = -5.6 + clamp(lookX, -1, 1) * 1.5;
    var rx = 5.6 + clamp(lookX, -1, 1) * 1.5;
    var ey = -8.0 + clamp(lookY, -1, 1) * 1.0;

    function drawLedEye(ex, closeAmt, isWink) {
      if (sleepBlend > 0.62) {
        ctx.strokeStyle = p.neonPrimary;
        ctx.globalAlpha = 0.72;
        ctx.lineWidth = 1.85;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(ex, ey - 0.2, 3.6, 0.22, Math.PI - 0.22, false);
        ctx.stroke();
        ctx.globalAlpha = 1;
      } else if (happyEyes > 0.5 || (isWink && closeAmt > 0.62)) {
        // Joyful ^ arc or playful wink smile!
        ctx.strokeStyle = p.neonCore;
        ctx.lineWidth = 2.1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(ex, ey + 1.8, 3.8, Math.PI + 0.26, -0.26, false);
        ctx.stroke();
      } else {
        ctx.save();
        ctx.translate(ex, ey);
        ctx.scale(1, Math.max(0.18, 1 - closeAmt * 0.85));

        var eg = ctx.createRadialGradient(0, 0, 0.5, 0, 0, 5.2);
        eg.addColorStop(0, p.neonCore);
        eg.addColorStop(0.65, p.neonPrimary);
        eg.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = eg;
        ctx.beginPath();
        ctx.arc(0, 0, 5.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = p.neonCore;
        ctx.beginPath();
        ctx.ellipse(0, 0, 3.9, 4.1, 0, 0, Math.PI * 2);
        ctx.fill();

        // Subtle dark cute inner iris ring
        ctx.fillStyle = p.visorBg;
        ctx.beginPath();
        ctx.ellipse(clamp(lookX, -1, 1) * 0.9, clamp(lookY, -1, 1) * 0.7, 1.55, 1.9, 0, 0, Math.PI * 2);
        ctx.fill();

        // Specular catchlight dot
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(-1.1, -1.3, 0.95, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    drawLedEye(lx, blinkAmt, false);
    drawLedEye(rx, Math.max(blinkAmt, winkAmt), true);

    // Cute glowing smile mouth inside lower visor
    if (sleepBlend < 0.7) {
      ctx.strokeStyle = p.neonPrimary;
      ctx.lineWidth = 1.05;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, -4.1, 2.5, 0.25, Math.PI - 0.25, false);
      ctx.stroke();
    }

    // 10. Live Reactive Chest Power Core (⏻)
    drawChestPowerCore(ctx, 0, 9.2, 7.6, p, serversRunning, turboBoost);

    // 11. Jaunty Tilted 5-Point Golden Crown with spring-lag bob
    drawGoldenCrown(ctx, 2.8, -22.2 + crownBob * 2.2, 0.22 + headTilt * 0.55 + crownBob * 0.08, 0.95, p);

    ctx.restore(); // body bob/squash
    ctx.restore(); // scale
  }

  /**
   * 2. SIDE PROFILE VIEW — Matches LEFT SIDE / RIGHT SIDE turnaround panels
   * Stride-locked strictly 2 chubby articulated robot feet flush at footBaseY = 24.5.
   */
  function drawBotSideLocal(ctx, opts) {
    var p = opts.p;
    var time = opts.time;
    var breath = opts.breath;
    var stridePhase = opts.stridePhase;
    var crownBob = opts.crownBob;
    var blinkAmt = opts.blinkAmt;
    var flightBlend = opts.flightBlend;
    var serversRunning = opts.serversRunning;
    var activityBoost = opts.activityBoost;
    var facingDir = opts.facingDir;

    ctx.save();
    ctx.scale(facingDir, 1);

    var bobY = breath * 0.8 + Math.abs(Math.sin(stridePhase)) * -1.4 * (1 - flightBlend) - flightBlend * 2.6;
    var strideX = Math.sin(stridePhase) * 4.5 * (1 - flightBlend);
    var liftA = Math.max(0, Math.cos(stridePhase)) * 2.4 * (1 - flightBlend);
    var liftB = Math.max(0, -Math.cos(stridePhase)) * 2.4 * (1 - flightBlend);

    // Back foot (slightly darker/behind)
    ctx.save();
    ctx.globalAlpha = 0.86;
    drawRobotFoot(ctx, -strideX * 0.9, 22.0 - liftB - flightBlend * 1.4, 0.94, strideX * -0.05, p, flightBlend, time);
    ctx.restore();

    ctx.save();
    ctx.translate(0, bobY);

    // Back half orbital ring
    drawOrbitalRing(ctx, 'back', 24.5, 6.2, -0.08, time, p, 0);

    // Side Wi-Fi antenna
    drawWifiAntenna(ctx, -2.5, -16.2, -0.22, time, serversRunning ? (1.2 + activityBoost * 2.0) : 0.6, p, serversRunning, 0);

    // Plump egg-profile metallic blue chassis
    var bg = ctx.createRadialGradient(-4, -8, 3, 0, 2, 24);
    bg.addColorStop(0, p.bodyLight);
    bg.addColorStop(0.58, p.bodyMid);
    bg.addColorStop(1, p.bodyDark);
    ctx.fillStyle = bg;
    ctx.strokeStyle = p.hullEdge;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.ellipse(0, 1.0, 18.2, 21.6, -0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Navy lower hull + gold waist seam
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(0, 1.0, 18.0, 21.4, -0.04, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = p.hullDark;
    ctx.beginPath();
    ctx.ellipse(0, 19.5, 19.5, 11.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = p.goldMain;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-19, 13.0);
    ctx.quadraticCurveTo(0, 17.5, 19, 11.8);
    ctx.stroke();
    ctx.strokeStyle = p.neonSecondary;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(-18, 8.8);
    ctx.lineTo(18, 8.0);
    ctx.stroke();
    ctx.restore();

    // Front orbital ring
    drawOrbitalRing(ctx, 'front', 24.5, 6.2, -0.08, time, p, 0);

    // Side visor edge & glowing cyan eye profile
    ctx.fillStyle = p.visorBg;
    ctx.strokeStyle = p.goldMain;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.ellipse(11.6, -7.2, 7.2, 7.8, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (blinkAmt > 0.6) {
      ctx.strokeStyle = p.neonCore;
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      ctx.moveTo(9.2, -7.2);
      ctx.lineTo(15.2, -7.2);
      ctx.stroke();
    } else {
      ctx.fillStyle = p.neonCore;
      ctx.beginPath();
      ctx.ellipse(12.8, -7.4, 3.2, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.visorBg;
      ctx.beginPath();
      ctx.ellipse(14.0, -7.4, 1.3, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4×4 Shoulder LED matrix on near side
    drawShoulderLedMatrix(ctx, -1.5, 1.2, 10.6, 10.0, 0, time, activityBoost, p, serversRunning);

    // Near arm holding miniature hologram globe forward when facing right
    ctx.save();
    ctx.translate(0.5, 7.8);
    ctx.rotate(facingDir === 1 ? -0.58 : Math.sin(stridePhase) * 0.25);
    ctx.fillStyle = p.bodyMid;
    ctx.strokeStyle = p.hullEdge;
    ctx.lineWidth = 0.65;
    drawRoundRect(ctx, -3.2, -1.6, 6.4, 9.2, 2.8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = p.goldMain;
    ctx.beginPath();
    ctx.ellipse(0, 6.2, 3.1, 1.15, 0, 0, Math.PI * 2);
    ctx.fill();
    if (facingDir === 1) {
      drawHoloGlobe(ctx, 1.8, 12.2, 6.8, time, p, 0, serversRunning);
    }
    ctx.restore();

    // Tilted Golden Crown on side profile
    drawGoldenCrown(ctx, -0.8, -22.2 + crownBob * 2.0, -0.14, 0.90, p);

    ctx.restore(); // body

    // Front foot (drawn last on top)
    drawRobotFoot(ctx, strideX + 2.0, 22.0 - liftA - flightBlend * 1.4, 1.02, strideX * 0.05, p, flightBlend, time);

    ctx.restore(); // flip
  }

  /**
   * 3. BACK / BIRD'S-EYE HOVER-DRONE VIEW — Matches BACK turnaround panel
   * Shows rear circular core port, horizontal neon seam, full 360° orbital ring & dual hover jets.
   */
  function drawBotHoverTopBack(ctx, opts) {
    var p = opts.p;
    var time = opts.time;
    var breath = opts.breath;
    var flightBlend = opts.flightBlend;
    var turnBend = opts.turnBend;
    var serversRunning = opts.serversRunning;
    var activityBoost = opts.activityBoost;

    ctx.save();
    ctx.rotate(turnBend * 0.35);

    // Twin cyan ion hover-jet wakes trailing behind feet
    if (flightBlend > 0.05) {
      for (var s = -1; s <= 1; s += 2) {
        var jlen = 11 + Math.sin(time * 28 + s) * 3.5;
        var jg = ctx.createLinearGradient(s * 9.5, 16, s * 9.5, 16 + jlen);
        jg.addColorStop(0, 'rgba(230, 252, 255, 0.92)');
        jg.addColorStop(0.45, p.neonPrimary);
        jg.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = jg;
        ctx.beginPath();
        ctx.moveTo(s * 9.5 - 3.6, 16);
        ctx.lineTo(s * 9.5 + 3.6, 16);
        ctx.lineTo(s * 9.5 + 1.2, 16 + jlen);
        ctx.lineTo(s * 9.5 - 1.2, 16 + jlen);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Back orbital ring arc
    drawOrbitalRing(ctx, 'back', 28.5, 9.2, 0.04, time, p, 0.15);

    // Dual angled Wi-Fi antennae
    drawWifiAntenna(ctx, -13.5, -13.8, -0.68, time, serversRunning ? (1.3 + activityBoost * 2.0) : 0.6, p, serversRunning, 0);
    drawWifiAntenna(ctx, 13.5, -13.8, 0.68, time, serversRunning ? (1.3 + activityBoost * 2.0) : 0.6, p, serversRunning, 0);

    // Outstretched arms holding holographic Earth globe on right
    drawHoloGlobe(ctx, -23.5, -6.5, 7.2, time, p, 0, serversRunning);
    ctx.fillStyle = p.bodyMid;
    ctx.strokeStyle = p.hullEdge;
    ctx.lineWidth = 0.7;
    drawRoundRect(ctx, -24.5, -1.5, 7.2, 8.8, 2.8);
    ctx.fill();
    ctx.stroke();
    drawRoundRect(ctx, 17.3, -1.5, 7.2, 8.8, 2.8);
    ctx.fill();
    ctx.stroke();

    // Rear egg-spheroid metallic back shell (matching BACK panel!)
    var bg = ctx.createRadialGradient(-4, -8, 3, 0, 2, 24);
    bg.addColorStop(0, p.bodyLight);
    bg.addColorStop(0.55, p.bodyMid);
    bg.addColorStop(1, p.bodyDark);
    ctx.fillStyle = bg;
    ctx.strokeStyle = p.hullEdge;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.ellipse(0, 1.0, 20.0 + breath * 0.4, 20.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Rear horizontal neon contour & panel seam with circular core port
    ctx.strokeStyle = p.orbitFrontA;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-19.2, -5.0);
    ctx.quadraticCurveTo(0, -3.0, 19.2, -5.0);
    ctx.stroke();

    ctx.strokeStyle = p.hullDark;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-19.2, 2.5);
    ctx.quadraticCurveTo(0, 4.5, 19.2, 2.5);
    ctx.stroke();

    // Central circular rear maintenance core port
    ctx.fillStyle = p.bodyDark;
    ctx.strokeStyle = p.goldMain;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(0, 3.6, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Front orbital ring arc
    drawOrbitalRing(ctx, 'front', 28.5, 9.2, 0.04, time, p, 0.15);

    // Shoulder LED matrix edges visible from back
    drawShoulderLedMatrix(ctx, -18.5, 2.2, 6.2, 8.2, -0.1, time, activityBoost, p, serversRunning);
    drawShoulderLedMatrix(ctx, 18.5, 2.2, 6.2, 8.2, 0.1, time, activityBoost, p, serversRunning);

    // Lower navy hull & gold hem
    ctx.strokeStyle = p.goldMain;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(-15.5, 14.5);
    ctx.quadraticCurveTo(0, 19.0, 15.5, 14.5);
    ctx.stroke();

    // Crown perched on top
    drawGoldenCrown(ctx, 1.5, -20.6, 0.16, 0.92, p);

    ctx.restore();
  }

  /** Compact 32×32 circular docked header portrait */
  function drawBotDockedOnCanvas(ctx, size, p, time, hopOffset, winkAmt, blinkAmt, serversRunning) {
    var dpr = clamp(window.devicePixelRatio || 1, 1, 2.5);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.translate(size / 2, size * 0.60 - hopOffset);
    drawBotFront3Quarter(ctx, {
      p: p,
      time: time,
      breath: Math.sin(time * 2.2),
      crownBob: Math.sin(time * 2.2 + 0.6) * 0.4,
      headTilt: Math.sin(time * 1.1) * 0.06,
      lookX: Math.sin(time * 0.8) * 0.35,
      lookY: Math.cos(time * 0.6) * 0.15,
      blinkAmt: blinkAmt,
      winkAmt: winkAmt,
      sleepBlend: 0,
      happyEyes: 0,
      flightBlend: 0,
      turboBoost: 0,
      serversRunning: serversRunning,
      wavePhase: 0,
      activityBoost: 0.25,
      footStride: 0,
      showProps: false,
      scale: size / 66,
    });
    ctx.restore();
  }

  // ---------- Autonomous Engine Controller ----------

  function OmniHostBotEngine() {
    this.layerEl = null;
    this.actorEl = null;
    this.canvasEl = null;
    this.ctx = null;
    this.bubbleEl = null;
    this.bubbleTimer = null;

    this.dockCanvas = null;
    this.dockAnimFrame = null;
    this.dockHop = 0;
    this.dockHopVel = 0;
    this.dockWinkTimer = 0;

    this.animFrame = null;
    this.lastTs = 0;
    this.elapsed = 0;
    this.destroyed = false;
    this.modalObserver = null;
    this.pendingModalCheck = null;

    this.mode = 'roaming';
    this.roamArea = 'all';
    this.soundMuted = false;

    this.context = {
      themeClass: 'theme-fluent-dark',
      currentTab: 'hotspot',
      serversRunning: true,
      lanIp: '127.0.0.1',
      activeSite: 'default',
      tunnelActive: false,
      tunnelUrl: '',
      qps: 0,
      totalRequests: 0,
      batteryPct: 100,
      isCharging: false,
      speedTestActive: false,
      speedMbps: 0,
      lastDownloadMbps: 0,
      lastPingMs: 0,
    };

    // Spatial kinematics
    this.x = 200;
    this.y = 500;
    this.targetX = 200;
    this.targetY = 500;
    this.edge = 'bottom';
    this.dir = 1;
    this.visualAngle = 0;
    this.heading = 0;
    this.surfaceBlend = 0; // 0 = rim edge, 1 = workspace page
    this.flightBlend = 0;  // 0 = standing/walking, 1 = hover-jet flying
    this.stridePhase = 0;
    this.turnBend = 0;

    // Corner turn state
    this.cornerStartEdge = 'bottom';
    this.cornerEndEdge = 'right';
    this.cornerCx = 0;
    this.cornerCy = 0;
    this.cornerStartA = 0;
    this.cornerEndA = 0;
    this.cornerProgress = 0;

    // Flight Bezier state
    this.flightStartX = 0;
    this.flightStartY = 0;
    this.flightCtrlX = 0;
    this.flightCtrlY = 0;
    this.flightEndX = 0;
    this.flightEndY = 0;
    this.flightProgress = 0;
    this.flightDuration = 0.85;
    this.flightGoalEdge = 'bottom';
    this.flightOnComplete = 'page_perch';

    // Yaw turn state
    this.yawProgress = 0;
    this.yawToDir = -1;

    // Behavior state machine
    this.state = 'perch';
    this.stateTimer = 3.0;
    this.lastActivityMs = Date.now();
    this.sleepBlend = 0;
    this.isModalDodging = false;

    // Micro-expressions & effects
    this.blinkTimer = 3.2;
    this.blinkProgress = 0;
    this.winkTimer = 4.8;
    this.winkActive = 0;
    this.headTilt = 0;
    this.targetHeadTilt = 0;
    this.crownBob = 0;
    this.wavePhase = 0;
    this.turboBoost = 0;
    this.happyEyes = 0;
    this.cursorX = 200;
    this.cursorY = 300;
    this.sparkles = [];
    this.zGlyphs = [];
    this.zSpawnTimer = 0;
    this.bubbleIndex = 0;
    this.lastTapMs = 0;
    this.singleTapTimer = null;

    // Dragging
    this.dragPointerId = null;
    this.dragStartX = 0;
    this.dragStartY = 0;
    this.dragPrevX = 0;
    this.dragPrevY = 0;
    this.dragOffsetX = 0;
    this.dragOffsetY = 0;
    this.dragMoved = false;

    var self = this;
    this._onResize = function () { self.handleResize(); };
    this._onPointerMove = function (e) {
      self.cursorX = e.clientX;
      self.cursorY = e.clientY;
      if (self.dragPointerId === e.pointerId) self.handleDragMove(e);
    };
    this._onPointerUp = function (e) {
      if (self.dragPointerId === e.pointerId) self.handleDragEnd(e);
    };
    this._onVisibility = function () {
      if (!document.hidden && self.mode === 'roaming' && !self.destroyed) {
        self.lastTs = performance.now();
        self.scheduleFrame();
      }
    };

    try {
      var savedMode = localStorage.getItem(STORAGE_MODE_KEY);
      if (savedMode === 'roaming' || savedMode === 'docked' || savedMode === 'off') {
        this.mode = savedMode;
      }
      var savedArea = localStorage.getItem(STORAGE_ROAM_AREA_KEY);
      if (savedArea === 'all' || savedArea === 'edges') {
        this.roamArea = savedArea;
      }
      var savedMuted = localStorage.getItem(STORAGE_MUTED_KEY);
      if (savedMuted === 'true' || savedMuted === 'false') {
        this.soundMuted = savedMuted === 'true';
      }
    } catch (_) {}
  }

  OmniHostBotEngine.prototype.init = function () {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    if (this.layerEl && document.body.contains(this.layerEl)) return;

    this.destroyed = false;
    var layer = document.createElement('div');
    layer.id = 'omnihost-bot-layer';
    layer.setAttribute('aria-hidden', 'false');

    var actor = document.createElement('div');
    actor.id = 'omnihost-bot-actor';
    actor.setAttribute('role', 'button');
    actor.setAttribute('aria-label', 'OmniBot — Tap for live server status, double-tap for overdrive, or drag to perch');

    var canvas = document.createElement('canvas');
    canvas.id = 'omnihost-bot-canvas';
    canvas.width = CANVAS_SIZE;
    canvas.height = CANVAS_SIZE;
    canvas.style.width = CANVAS_SIZE + 'px';
    canvas.style.height = CANVAS_SIZE + 'px';
    canvas.style.display = 'block';

    var bubble = document.createElement('div');
    bubble.id = 'omnihost-bot-bubble';
    bubble.setAttribute('role', 'status');

    actor.appendChild(canvas);
    layer.appendChild(actor);
    layer.appendChild(bubble);
    document.body.appendChild(layer);

    this.layerEl = layer;
    this.actorEl = actor;
    this.canvasEl = canvas;
    this.ctx = canvas.getContext('2d');
    this.bubbleEl = bubble;

    this.syncCanvasDpr();
    var b = this.getSafeBounds();
    this.edge = 'bottom';
    this.x = clamp(b.right - 66, b.left + EDGE_INSET, b.right - EDGE_INSET);
    this.y = b.bottom - EDGE_INSET;
    this.visualAngle = 0;
    this.state = 'perch';
    this.stateTimer = 2.8;
    this.lastActivityMs = Date.now();
    this.applyActorTransform();

    var self = this;
    actor.addEventListener('pointerdown', function (e) { self.handleDragStart(e); });

    window.addEventListener('resize', this._onResize);
    window.addEventListener('pointermove', this._onPointerMove, { passive: true });
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
    document.addEventListener('visibilitychange', this._onVisibility);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', this._onResize);
    }

    // Safe debounced MutationObserver: ignores #omnihost-bot-layer and 'style' spam!
    if (typeof MutationObserver !== 'undefined') {
      this.modalObserver = new MutationObserver(function (mutations) {
        if (self.pendingModalCheck !== null) return;
        var relevant = false;
        for (var i = 0; i < mutations.length; i++) {
          var t = mutations[i].target;
          if (self.layerEl && (t === self.layerEl || self.layerEl.contains(t))) continue;
          relevant = true;
          break;
        }
        if (!relevant) return;
        self.pendingModalCheck = window.setTimeout(function () {
          self.pendingModalCheck = null;
          if (!self.destroyed) self.checkAutoDodge();
        }, 20);
      });
      this.modalObserver.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class'],
      });
    }

    // Hook header docked button if present
    var headerBtn = document.getElementById('omnihost-bot-header-btn');
    if (headerBtn) {
      headerBtn.addEventListener('click', function () { self.triggerDockedTap(); });
    }

    this.applyModeUI();
    this.checkAutoDodge();
    this.lastTs = performance.now();
    this.scheduleFrame();

    // Festive seasonal greeting in December
    if (this.mode === 'roaming' && !this.isModalDodging && isHolidaySeason()) {
      this.winkActive = 1.0;
      window.setTimeout(function () {
        if (!self.destroyed && self.mode === 'roaming' && !self.isModalDodging) {
          self.showBubble('Happy Holidays! Cloud node humming cleanly. 🎄👑', 4000);
        }
      }, 1500);
    }
  };

  OmniHostBotEngine.prototype.syncCanvasDpr = function () {
    if (!this.canvasEl || !this.ctx) return;
    var dpr = clamp(window.devicePixelRatio || 1, 1, 2.5);
    this.canvasEl.width = Math.round(CANVAS_SIZE * dpr);
    this.canvasEl.height = Math.round(CANVAS_SIZE * dpr);
    this.canvasEl.style.width = CANVAS_SIZE + 'px';
    this.canvasEl.style.height = CANVAS_SIZE + 'px';
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  OmniHostBotEngine.prototype.getSafeBounds = function () {
    var vw = window.innerWidth || 412;
    var vh = window.visualViewport ? window.visualViewport.height : (window.innerHeight || 915);
    var left = 0;
    var right = vw;
    var top = 56;
    var bottom = vh - 60;

    var layout = document.querySelector('.app-layout');
    if (layout) {
      var lr = layout.getBoundingClientRect();
      if (lr.width > 180) {
        left = Math.max(0, Math.round(lr.left));
        right = Math.min(vw, Math.round(lr.right));
      }
    }

    var topBar = document.querySelector('.top-bar');
    if (topBar) {
      var tr = topBar.getBoundingClientRect();
      if (tr.height > 20) top = Math.max(48, Math.round(tr.bottom));
    }

    var nav = document.querySelector('.bottom-nav');
    if (nav) {
      var nr = nav.getBoundingClientRect();
      if (nr.height > 20 && nr.top < vh) bottom = Math.min(bottom, Math.round(nr.top));
    }

    return {
      left: left,
      right: Math.max(left + 160, right),
      top: Math.min(top, vh - 180),
      bottom: Math.max(bottom, top + 120),
    };
  };

  OmniHostBotEngine.prototype.getKeepOutRects = function () {
    var els = document.querySelectorAll('[data-bot-keepout="true"]');
    var rects = [];
    for (var i = 0; i < els.length; i++) {
      var r = els[i].getBoundingClientRect();
      if (r.width > 24 && r.height > 24 && r.bottom > 0 && r.top < window.innerHeight) {
        rects.push(r);
      }
    }
    return rects;
  };

  OmniHostBotEngine.prototype.findSafePageSpot = function (prefX, prefY) {
    var b = this.getSafeBounds();
    var minX = b.left + 58;
    var maxX = Math.max(minX + 10, b.right - 58);
    var minY = b.top + 64;
    var maxY = Math.max(minY + 10, b.bottom - 62);
    var keepOuts = this.getKeepOutRects();

    function isClear(px, py) {
      for (var i = 0; i < keepOuts.length; i++) {
        var r = keepOuts[i];
        if (px > r.left - 34 && px < r.right + 34 && py > r.top - 34 && py < r.bottom + 34) {
          return false;
        }
      }
      return true;
    }

    if (prefX !== undefined && prefY !== undefined) {
      var cx = clamp(prefX, minX, maxX);
      var cy = clamp(prefY, minY, maxY);
      if (isClear(cx, cy)) return { x: cx, y: cy };
    }

    for (var t = 0; t < 20; t++) {
      var tx = lerp(minX, maxX, 0.14 + Math.random() * 0.72);
      var ty = lerp(minY, maxY, 0.22 + Math.random() * 0.68);
      if (isClear(tx, ty)) return { x: tx, y: ty };
    }

    return { x: maxX - 16, y: maxY - 12 };
  };

  OmniHostBotEngine.prototype.checkAutoDodge = function () {
    var dodged = false;
    var drawer = document.getElementById('drawer');
    var drawerOverlay = document.getElementById('drawer-overlay');
    if ((drawer && drawer.classList.contains('open')) || (drawerOverlay && drawerOverlay.classList.contains('open'))) {
      dodged = true;
    }

    if (!dodged) {
      var modals = document.querySelectorAll('.modal-container.open');
      if (modals && modals.length > 0) dodged = true;
    }

    if (!dodged && window.visualViewport) {
      var ih = window.innerHeight || 0;
      if (ih > 300 && window.visualViewport.height < ih * 0.72) dodged = true;
    }

    var changed = this.isModalDodging !== dodged;
    this.isModalDodging = dodged;
    if (this.layerEl) {
      var hasCls = this.layerEl.classList.contains('bot-dodged');
      if (hasCls !== dodged) this.layerEl.classList.toggle('bot-dodged', dodged);
    }
    if (changed && dodged) this.hideBubble();
    return dodged;
  };

  OmniHostBotEngine.prototype.applyModeUI = function () {
    if (this.layerEl) {
      this.layerEl.style.display = this.mode === 'roaming' ? 'block' : 'none';
    }

    var headerWrap = document.getElementById('omnihost-bot-header-wrap');
    var headerCanvas = document.getElementById('canvas-omnihost-bot-header');
    if (headerWrap) {
      if (this.mode === 'docked') {
        headerWrap.style.display = 'flex';
        if (headerCanvas) this.attachHeaderCanvas(headerCanvas);
      } else {
        headerWrap.style.display = 'none';
        if (headerCanvas) this.detachHeaderCanvas(headerCanvas);
      }
    }

    var pill = document.getElementById('bot-status-pill');
    if (pill) {
      pill.textContent = this.mode === 'roaming' ? 'ROAMING' : (this.mode === 'docked' ? 'HEADER' : 'OFF');
      pill.className = 'bot-status-pill is-' + this.mode;
    }

    var modes = ['roaming', 'docked', 'off'];
    for (var i = 0; i < modes.length; i++) {
      var b = document.getElementById('btn-bot-mode-' + modes[i]);
      if (b) b.classList.toggle('active', this.mode === modes[i]);
    }

    var areaWrap = document.getElementById('bot-roam-area-wrap');
    if (areaWrap) {
      areaWrap.style.display = this.mode === 'roaming' ? 'block' : 'none';
    }
    var btnAll = document.getElementById('btn-bot-area-all');
    var btnEdges = document.getElementById('btn-bot-area-edges');
    if (btnAll) btnAll.classList.toggle('active', this.roamArea === 'all');
    if (btnEdges) btnEdges.classList.toggle('active', this.roamArea === 'edges');

    var desc = document.getElementById('bot-roam-desc');
    if (desc) {
      desc.textContent = this.roamArea === 'all'
        ? 'Walks app rims and hovers across tabs (dodges modals & power dial).'
        : 'Stays cleanly on the outer app rims without hovering over cards.';
    }

    var muteBtn = document.getElementById('btn-bot-sound-toggle');
    if (muteBtn) {
      muteBtn.textContent = this.soundMuted ? '🔇' : '🔊';
      muteBtn.title = this.soundMuted ? 'Unmute OmniBot chimes' : 'Mute OmniBot chimes';
    }
  };

  OmniHostBotEngine.prototype.attachHeaderCanvas = function (canvas) {
    this.dockCanvas = canvas;
    if (this.dockAnimFrame !== null) cancelAnimationFrame(this.dockAnimFrame);
    var self = this;
    var last = performance.now();
    var blinkT = 3.0;
    var blinkP = 0;

    function tick(ts) {
      if (self.destroyed || !self.dockCanvas || self.dockCanvas !== canvas || self.mode !== 'docked') return;
      var dt = clamp((ts - last) / 1000, 0.001, 0.05);
      last = ts;

      var size = 32;
      var dpr = clamp(window.devicePixelRatio || 1, 1, 2.5);
      if (canvas.width !== Math.round(size * dpr) || canvas.height !== Math.round(size * dpr)) {
        canvas.width = Math.round(size * dpr);
        canvas.height = Math.round(size * dpr);
      }

      if (self.dockHop > 0 || self.dockHopVel !== 0) {
        self.dockHop += self.dockHopVel * dt;
        self.dockHopVel -= 620 * dt;
        if (self.dockHop <= 0) { self.dockHop = 0; self.dockHopVel = 0; }
      }

      blinkT -= dt;
      if (blinkT <= 0) {
        blinkP += dt * 7.2;
        if (blinkP >= 1.8) { blinkP = 0; blinkT = 2.8 + Math.random() * 3.5; }
      }
      var bAmt = blinkP > 0 ? Math.sin(clamp(blinkP, 0, 1) * Math.PI) : 0;

      if (self.dockWinkTimer > 0) self.dockWinkTimer = Math.max(0, self.dockWinkTimer - dt);
      var wAmt = self.dockWinkTimer > 0 ? 1 : 0;

      var dctx = canvas.getContext('2d');
      if (dctx) {
        drawBotDockedOnCanvas(
          dctx,
          size,
          getPalette(self.context.themeClass, self.context.serversRunning),
          ts / 1000,
          self.dockHop * 0.14,
          wAmt,
          bAmt,
          self.context.serversRunning
        );
      }
      self.dockAnimFrame = requestAnimationFrame(tick);
    }
    this.dockAnimFrame = requestAnimationFrame(tick);
  };

  OmniHostBotEngine.prototype.detachHeaderCanvas = function (canvas) {
    if (this.dockCanvas === canvas) {
      this.dockCanvas = null;
      if (this.dockAnimFrame !== null) {
        cancelAnimationFrame(this.dockAnimFrame);
        this.dockAnimFrame = null;
      }
    }
  };

  OmniHostBotEngine.prototype.triggerDockedTap = function () {
    this.dockHopVel = 185;
    this.dockWinkTimer = 1.6;
    playChirp(this.soundMuted);
    var tipEl = document.getElementById('omnihost-bot-header-tip');
    if (tipEl) {
      tipEl.textContent = this.pickContextTip();
      tipEl.classList.add('visible');
      if (this.bubbleTimer !== null) window.clearTimeout(this.bubbleTimer);
      this.bubbleTimer = window.setTimeout(function () {
        tipEl.classList.remove('visible');
      }, 3200);
    }
  };

  OmniHostBotEngine.prototype.setMode = function (mode) {
    if (mode !== 'roaming' && mode !== 'docked' && mode !== 'off') return;
    this.mode = mode;
    try { localStorage.setItem(STORAGE_MODE_KEY, mode); } catch (_) {}
    this.applyModeUI();
    if (mode === 'roaming') {
      this.checkAutoDodge();
      this.wakeUp();
      this.lastTs = performance.now();
      this.scheduleFrame();
    } else if (mode === 'off') {
      this.hideBubble();
    }
  };

  OmniHostBotEngine.prototype.setRoamArea = function (area) {
    if (area !== 'all' && area !== 'edges') return;
    this.roamArea = area;
    try { localStorage.setItem(STORAGE_ROAM_AREA_KEY, area); } catch (_) {}
    this.applyModeUI();
    if (area === 'edges' && (this.surfaceBlend > 0.08 || this.state === 'page_glide' || this.state === 'page_perch' || this.state === 'hover_to_page')) {
      this.returnToEdge();
    }
  };

  OmniHostBotEngine.prototype.setSoundMuted = function (muted) {
    this.soundMuted = !!muted;
    try { localStorage.setItem(STORAGE_MUTED_KEY, String(this.soundMuted)); } catch (_) {}
    this.applyModeUI();
  };

  OmniHostBotEngine.prototype.updateContext = function (partial) {
    if (!partial) return;
    for (var k in partial) {
      if (Object.prototype.hasOwnProperty.call(partial, k)) {
        this.context[k] = partial[k];
      }
    }
  };

  OmniHostBotEngine.prototype.triggerEvent = function (detail) {
    if (!detail || !detail.type) return;
    if (this.mode === 'docked') {
      this.dockHopVel = 155;
      this.dockWinkTimer = 1.4;
      return;
    }
    if (this.mode !== 'roaming') return;

    if (detail.type === 'power_toggled') {
      var running = !!detail.running;
      this.context.serversRunning = running;
      playPowerTone(this.soundMuted, running);
      if (running) {
        this.celebrate('All systems ignited! Serving :8090 & :2121 🚀');
      } else {
        this.wakeUp();
        this.winkNow();
        this.showBubble('Standby mode engaged. Power core cooling down. 💤', 3600);
      }
    } else if (detail.type === 'tunnel_changed') {
      this.context.tunnelActive = !!detail.active;
      if (detail.active) {
        this.celebrate('Cloudflare Tunnel live! Origin IP masked. 🛡️');
      } else {
        this.showBubble('Public tunnel closed. LAN stays online. 📡', 3200);
      }
    } else if (detail.type === 'site_switched') {
      this.showBubble('Live site switched to "' + (detail.site || 'default') + '" — 0ms swap! 🌐', 3200);
      this.winkNow();
    } else if (detail.type === 'ftp_activity') {
      this.spawnSparkles(this.x, this.y - 12, 6);
    } else if (detail.type === 'speedtest_start') {
      this.wakeUp();
      this.context.speedTestActive = true;
      this.state = 'turbo_scan';
      this.stateTimer = 8.0;
      this.showBubble('Scanning ' + (detail.mode === 'lan' ? 'local bus' : 'Cloudflare Edge') + ' throughput... ⚡', 3600);
    } else if (detail.type === 'speedtest_progress') {
      this.context.speedMbps = detail.mbps || 0;
      this.turboBoost = clamp((detail.mbps || 0) / 150, 0.25, 1.0);
    } else if (detail.type === 'speedtest_done') {
      this.context.speedTestActive = false;
      this.context.lastDownloadMbps = detail.downloadMbps || 0;
      this.context.lastPingMs = detail.pingMs || 0;
      this.overdrive('Test complete: ' + (detail.downloadMbps || 0).toFixed(1) + ' Mbps ↓ • ' + (detail.pingMs || 0) + ' ms ⚡');
    } else if (detail.type === 'limit_saved') {
      this.celebrate('Guard rule updated (' + (detail.limitType || 'limit') + '). I’ve got watch! 🔋');
    }
  };

  OmniHostBotEngine.prototype.resume = function () {
    if (!this.destroyed && this.mode === 'roaming' && !document.hidden) {
      this.lastTs = performance.now();
      this.scheduleFrame();
    }
  };

  OmniHostBotEngine.prototype.wakeUp = function () {
    this.lastActivityMs = Date.now();
    this.sleepBlend = 0;
    if (this.state === 'sleep') {
      this.state = this.surfaceBlend > 0.5 ? 'page_perch' : 'perch';
      this.stateTimer = 2.8 + Math.random() * 2.0;
    }
  };

  OmniHostBotEngine.prototype.winkNow = function () {
    this.wakeUp();
    this.winkActive = 1.0;
    this.winkTimer = 1.6;
    this.spawnSparkles(this.x + 8, this.y - 16, 6);
  };

  OmniHostBotEngine.prototype.sleepNow = function () {
    this.sleepBlend = 1.0;
    this.state = 'sleep';
    this.flightBlend = 0;
    this.turboBoost = 0;
    this.happyEyes = 0;
    this.hideBubble();
  };

  OmniHostBotEngine.prototype.celebrate = function (message) {
    this.wakeUp();
    this.state = 'celebrate';
    this.stateTimer = 2.2;
    this.winkActive = 1.0;
    this.winkTimer = 1.8;
    this.turboBoost = 0.45;
    this.spawnSparkles(this.x, this.y - 18, 12);
    playChirp(this.soundMuted);
    this.showBubble(message || this.pickContextTip(), 3900);
  };

  OmniHostBotEngine.prototype.overdrive = function (message) {
    this.wakeUp();
    this.state = 'overdrive';
    this.stateTimer = 2.6;
    this.happyEyes = 1.0;
    this.turboBoost = 1.0;
    this.spawnSparkles(this.x, this.y - 8, 22);
    playOverdriveChord(this.soundMuted);
    this.showBubble(message || ('Overdrive! ' + (this.context.serversRunning ? 'HTTP :8090 & FTP :2121 humming!' : 'Standing by for launch!') + ' 👑⚡'), 4300);
  };

  OmniHostBotEngine.prototype.hoverToPage = function (tx, ty) {
    this.wakeUp();
    var spot = this.findSafePageSpot(tx, ty);
    this.flightStartX = this.x;
    this.flightStartY = this.y;
    this.flightEndX = spot.x;
    this.flightEndY = spot.y;
    this.flightCtrlX = (this.x + spot.x) * 0.5 + (Math.random() - 0.5) * 44;
    this.flightCtrlY = Math.min(this.y, spot.y) - 56 - Math.random() * 22;
    this.flightProgress = 0;
    this.flightDuration = clamp(Math.hypot(spot.x - this.x, spot.y - this.y) / 290, 0.65, 1.3);
    this.flightOnComplete = 'page_perch';
    this.state = 'hover_to_page';
    this.spawnSparkles(this.x, this.y + 12, 8);
  };

  OmniHostBotEngine.prototype.glideOnPage = function (tx, ty) {
    this.wakeUp();
    if (this.surfaceBlend < 0.72) {
      this.hoverToPage(tx, ty);
      this.flightOnComplete = 'page_glide';
      return;
    }
    var spot = this.findSafePageSpot(tx, ty);
    this.targetX = spot.x;
    this.targetY = spot.y;
    this.state = 'page_glide';
    this.stateTimer = 5.5;
  };

  OmniHostBotEngine.prototype.returnToEdge = function (targetEdge) {
    this.wakeUp();
    var b = this.getSafeBounds();
    var best = targetEdge || 'bottom';
    if (!targetEdge) {
      var dists = [
        { edge: 'bottom', d: Math.abs(b.bottom - EDGE_INSET - this.y) },
        { edge: 'top', d: Math.abs(this.y - (b.top + EDGE_INSET)) },
        { edge: 'left', d: Math.abs(this.x - (b.left + EDGE_INSET)) },
        { edge: 'right', d: Math.abs(b.right - EDGE_INSET - this.x) },
      ];
      dists.sort(function (a, z) { return a.d - z.d; });
      best = dists[0].edge;
    }

    var ex = this.x;
    var ey = this.y;
    if (best === 'bottom') {
      ex = clamp(this.x, b.left + CORNER_RADIUS, b.right - CORNER_RADIUS);
      ey = b.bottom - EDGE_INSET;
    } else if (best === 'top') {
      ex = clamp(this.x, b.left + CORNER_RADIUS, b.right - CORNER_RADIUS);
      ey = b.top + EDGE_INSET;
    } else if (best === 'left') {
      ex = b.left + EDGE_INSET;
      ey = clamp(this.y, b.top + CORNER_RADIUS, b.bottom - CORNER_RADIUS);
    } else {
      ex = b.right - EDGE_INSET;
      ey = clamp(this.y, b.top + CORNER_RADIUS, b.bottom - CORNER_RADIUS);
    }

    this.flightStartX = this.x;
    this.flightStartY = this.y;
    this.flightEndX = ex;
    this.flightEndY = ey;
    this.flightCtrlX = (this.x + ex) * 0.5;
    this.flightCtrlY = Math.min(this.y, ey) - 44;
    this.flightProgress = 0;
    this.flightDuration = clamp(Math.hypot(ex - this.x, ey - this.y) / 290, 0.55, 1.2);
    this.flightGoalEdge = best;
    this.flightOnComplete = 'patrol';
    this.state = 'hover_to_edge';
  };

  OmniHostBotEngine.prototype.pickContextTip = function () {
    var c = this.context;
    var tips = [];
    if (isHolidaySeason()) {
      tips.push('Happy Holidays! Cloud node humming cleanly. 🎄👑');
    }
    if (!c.serversRunning) {
      tips.push('Servers are in standby — tap the Power core to ignite :8090 & :2121!');
    } else if (c.currentTab === 'hotspot') {
      tips.push('Live on ' + c.lanIp + ':8090 • FTP :2121 ready! Double-tap me for Overdrive ⚡');
      tips.push('Serving "' + c.activeSite + '" • ' + c.totalRequests + ' reqs • Battery ' + c.batteryPct + '%');
    } else if (c.currentTab === 'sites') {
      tips.push('Active template: "' + c.activeSite + '". Switch instantly with 0ms downtime! 🌐');
    } else if (c.currentTab === 'ftp') {
      tips.push('WiFi FTP :2121 & WebDAV ready — drag files wirelessly from PC/Mac! 📡');
    } else if (c.currentTab === 'speed') {
      tips.push(c.lastDownloadMbps > 0
        ? 'Last benchmark: ' + c.lastDownloadMbps.toFixed(1) + ' Mbps ↓ (' + c.lastPingMs + ' ms ping) ⚡'
        : 'Switch between WAN (Cloudflare) and LAN bus speed tests!');
    } else if (c.currentTab === 'data') {
      tips.push('QPS ' + c.qps + ' req/s • ' + c.totalRequests + ' served • Battery ' + c.batteryPct + '% 📊');
    }
    if (c.tunnelActive) {
      tips.push('Cloudflare Tunnel active! Your origin IP stays 100% masked. 🛡️');
    }
    tips.push('Tip: Drag me to any rim, or double-tap for Orbital Overdrive! 👑');
    var msg = tips[this.bubbleIndex % tips.length];
    this.bubbleIndex++;
    return msg;
  };

  OmniHostBotEngine.prototype.showBubble = function (text, durationMs) {
    if (!this.bubbleEl || this.isModalDodging || this.mode !== 'roaming') return;
    this.bubbleEl.textContent = text;
    this.bubbleEl.classList.add('visible');
    this.positionBubble();
    if (this.bubbleTimer !== null) window.clearTimeout(this.bubbleTimer);
    var self = this;
    this.bubbleTimer = window.setTimeout(function () { self.hideBubble(); }, durationMs || 3800);
  };

  OmniHostBotEngine.prototype.hideBubble = function () {
    if (this.bubbleEl) this.bubbleEl.classList.remove('visible');
    if (this.bubbleTimer !== null) {
      window.clearTimeout(this.bubbleTimer);
      this.bubbleTimer = null;
    }
  };

  OmniHostBotEngine.prototype.positionBubble = function () {
    if (!this.bubbleEl || !this.bubbleEl.classList.contains('visible')) return;
    var b = this.getSafeBounds();
    var bw = Math.min(232, (b.right - b.left) - 24);
    this.bubbleEl.style.maxWidth = bw + 'px';
    var bh = this.bubbleEl.offsetHeight || 44;
    var bx = clamp(this.x - bw * 0.5, b.left + 12, b.right - bw - 12);
    var by = this.y - 52 - bh;
    if (by < b.top + 8) {
      by = Math.min(b.bottom - bh - 8, this.y + 42);
    }
    this.bubbleEl.style.transform = 'translate3d(' + Math.round(bx) + 'px, ' + Math.round(by) + 'px, 0)';
  };

  OmniHostBotEngine.prototype.spawnSparkles = function (cx, cy, count) {
    var p = getPalette(this.context.themeClass, this.context.serversRunning);
    for (var i = 0; i < count; i++) {
      var a = Math.random() * Math.PI * 2;
      var spd = 28 + Math.random() * 72;
      this.sparkles.push({
        x: cx,
        y: cy,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 20,
        life: 0,
        maxLife: 0.42 + Math.random() * 0.42,
        size: 1.8 + Math.random() * 2.4,
        color: i % 3 === 0 ? p.goldBright : (i % 3 === 1 ? p.neonPrimary : p.neonSecondary),
      });
    }
  };

  OmniHostBotEngine.prototype.handleResize = function () {
    this.syncCanvasDpr();
    this.checkAutoDodge();
    var b = this.getSafeBounds();
    this.x = clamp(this.x, b.left + EDGE_INSET, b.right - EDGE_INSET);
    this.y = clamp(this.y, b.top + EDGE_INSET, b.bottom - EDGE_INSET);
    this.applyActorTransform();
  };

  OmniHostBotEngine.prototype.handleDragStart = function (e) {
    if (this.mode !== 'roaming' || this.isModalDodging) return;
    e.stopPropagation();
    this.wakeUp();
    this.dragPointerId = e.pointerId;
    this.dragStartX = e.clientX;
    this.dragStartY = e.clientY;
    this.dragPrevX = e.clientX;
    this.dragPrevY = e.clientY;
    this.dragOffsetX = this.x - e.clientX;
    this.dragOffsetY = this.y - e.clientY;
    this.dragMoved = false;
    try { this.actorEl.setPointerCapture(e.pointerId); } catch (_) {}
  };

  OmniHostBotEngine.prototype.handleDragMove = function (e) {
    if (!this.dragMoved && Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY) > 6) {
      this.dragMoved = true;
      this.state = 'drag';
      this.hideBubble();
    }
    if (!this.dragMoved) return;
    var b = this.getSafeBounds();
    this.x = clamp(e.clientX + this.dragOffsetX, b.left + 22, b.right - 22);
    this.y = clamp(e.clientY + this.dragOffsetY, b.top + 22, b.bottom - 22);
    this.turnBend = clamp((e.clientX - this.dragPrevX) * 0.04, -0.5, 0.5);
    this.dragPrevX = e.clientX;
    this.dragPrevY = e.clientY;
    this.applyActorTransform();
  };

  OmniHostBotEngine.prototype.handleDragEnd = function (e) {
    try { this.actorEl.releasePointerCapture(e.pointerId); } catch (_) {}
    this.dragPointerId = null;

    if (!this.dragMoved) {
      var now = Date.now();
      var self = this;
      if (now - this.lastTapMs < DOUBLE_TAP_MS) {
        if (this.singleTapTimer) { window.clearTimeout(this.singleTapTimer); this.singleTapTimer = null; }
        this.lastTapMs = 0;
        this.overdrive();
      } else {
        this.lastTapMs = now;
        this.singleTapTimer = window.setTimeout(function () {
          self.singleTapTimer = null;
          self.celebrate();
        }, 230);
      }
      return;
    }

    this.lastActivityMs = Date.now();
    var b = this.getSafeBounds();
    var dBottom = Math.abs(b.bottom - EDGE_INSET - this.y);
    var dTop = Math.abs(this.y - (b.top + EDGE_INSET));
    var dLeft = Math.abs(this.x - (b.left + EDGE_INSET));
    var dRight = Math.abs(b.right - EDGE_INSET - this.x);
    var minD = Math.min(dBottom, dTop, dLeft, dRight);

    if (this.roamArea === 'edges' || minD < 64) {
      var targetEdge = 'bottom';
      if (minD === dTop) targetEdge = 'top';
      else if (minD === dLeft) targetEdge = 'left';
      else if (minD === dRight) targetEdge = 'right';
      this.returnToEdge(targetEdge);
      this.flightOnComplete = 'perch';
    } else {
      var spot = this.findSafePageSpot(this.x, this.y);
      this.targetX = spot.x;
      this.targetY = spot.y;
      this.state = 'settle_page';
      this.stateTimer = 0.45;
    }
  };

  OmniHostBotEngine.prototype.applyActorTransform = function () {
    if (!this.actorEl) return;
    this.actorEl.style.transform =
      'translate3d(' + (this.x - HALF_CANVAS).toFixed(2) + 'px, ' + (this.y - HALF_CANVAS).toFixed(2) + 'px, 0)';
    if (this.bubbleEl && this.bubbleEl.classList.contains('visible')) {
      this.positionBubble();
    }
  };

  OmniHostBotEngine.prototype.scheduleFrame = function () {
    if (this.destroyed || this.animFrame !== null) return;
    var self = this;
    this.animFrame = requestAnimationFrame(function (ts) {
      self.animFrame = null;
      self.tick(ts);
    });
  };

  OmniHostBotEngine.prototype.tick = function (ts) {
    if (this.destroyed || document.hidden || this.mode !== 'roaming') return;
    var dt = clamp((ts - this.lastTs) / 1000, 0.001, 0.05);
    this.lastTs = ts;
    this.elapsed += dt;

    if (this.state !== 'sleep' && this.state !== 'drag' && this.state !== 'turbo_scan' &&
        Date.now() - this.lastActivityMs > SLEEP_IDLE_MS) {
      this.state = 'sleep';
      this.hideBubble();
    }

    this.crownBob = Math.sin(this.elapsed * 2.2 + 0.5) * 0.42;
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinkProgress += dt * 7.6;
      if (this.blinkProgress >= 1.8) {
        this.blinkProgress = 0;
        this.blinkTimer = 2.8 + Math.random() * 4.0;
      }
    }
    this.winkTimer -= dt;
    if (this.winkTimer <= 0) {
      this.winkActive = 1.0;
      this.winkTimer = 4.5 + Math.random() * 3.8;
    } else if (this.state !== 'celebrate' && this.state !== 'overdrive') {
      this.winkActive = Math.max(0, this.winkActive - dt * 1.4);
    }

    if (this.state !== 'overdrive' && this.state !== 'turbo_scan' && this.state !== 'celebrate') {
      this.turboBoost = lerp(this.turboBoost, 0, dt * 3.5);
      this.happyEyes = lerp(this.happyEyes, 0, dt * 4.5);
    }

    if (this.state === 'perch' || this.state === 'page_perch') {
      this.wavePhase += dt * 2.8;
      if (Math.random() < dt * 0.45) {
        this.targetHeadTilt = (Math.random() - 0.5) * 0.30;
      }
    } else {
      this.targetHeadTilt = 0;
    }
    this.headTilt = lerp(this.headTilt, this.targetHeadTilt, dt * 3.2);

    this.updateMotion(dt);
    this.updateParticles(dt);
    this.applyActorTransform();
    this.render();
    this.scheduleFrame();
  };

  OmniHostBotEngine.prototype.updateMotion = function (dt) {
    var b = this.getSafeBounds();
    var minRimX = b.left + CORNER_RADIUS;
    var maxRimX = Math.max(minRimX + 20, b.right - CORNER_RADIUS);
    var minRimY = b.top + CORNER_RADIUS;
    var maxRimY = Math.max(minRimY + 20, b.bottom - CORNER_RADIUS);

    switch (this.state) {
      case 'sleep':
        this.sleepBlend = lerp(this.sleepBlend, 1, dt * 2.4);
        this.flightBlend = lerp(this.flightBlend, 0, dt * 5);
        this.zSpawnTimer -= dt;
        if (this.zSpawnTimer <= 0) {
          this.zSpawnTimer = 1.05;
          this.zGlyphs.push({
            x: 10 + Math.random() * 6,
            y: -20,
            vy: -16 - Math.random() * 8,
            life: 0,
            maxLife: 1.9,
            size: 10 + Math.random() * 4.5,
            char: this.zGlyphs.length % 2 === 0 ? 'z' : 'Z',
          });
        }
        break;

      case 'perch':
        this.sleepBlend = lerp(this.sleepBlend, 0, dt * 6);
        this.surfaceBlend = lerp(this.surfaceBlend, 0, dt * 5);
        this.flightBlend = lerp(this.flightBlend, 0, dt * 6);
        this.visualAngle = lerpAngle(this.visualAngle, getEdgeAngle(this.edge), dt * 6);
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          var roll = Math.random();
          if (this.roamArea === 'all' && roll < 0.34) {
            this.hoverToPage();
          } else if (roll < 0.56) {
            this.yawToDir = this.dir === 1 ? -1 : 1;
            this.yawProgress = 0;
            this.state = 'yaw_turn';
          } else {
            this.state = 'patrol';
            this.stateTimer = 4.0 + Math.random() * 3.8;
          }
        }
        break;

      case 'patrol':
        this.surfaceBlend = lerp(this.surfaceBlend, 0, dt * 6);
        this.flightBlend = lerp(this.flightBlend, 0, dt * 6);
        var spd = 50;
        this.stridePhase += dt * 7.6;
        this.visualAngle = lerpAngle(this.visualAngle, getEdgeAngle(this.edge), dt * 7);
        this.heading = getEdgeHeading(this.edge, this.dir);
        this.stateTimer -= dt;

        if (this.edge === 'bottom') {
          this.x += this.dir * spd * dt;
          this.y = b.bottom - EDGE_INSET;
          if ((this.dir > 0 && this.x >= maxRimX) || (this.dir < 0 && this.x <= minRimX)) this.startCornerTurn(b);
        } else if (this.edge === 'right') {
          this.y -= this.dir * spd * dt;
          this.x = b.right - EDGE_INSET;
          if ((this.dir > 0 && this.y <= minRimY) || (this.dir < 0 && this.y >= maxRimY)) this.startCornerTurn(b);
        } else if (this.edge === 'top') {
          this.x -= this.dir * spd * dt;
          this.y = b.top + EDGE_INSET;
          if ((this.dir > 0 && this.x <= minRimX) || (this.dir < 0 && this.x >= maxRimX)) this.startCornerTurn(b);
        } else {
          this.y += this.dir * spd * dt;
          this.x = b.left + EDGE_INSET;
          if ((this.dir > 0 && this.y >= maxRimY) || (this.dir < 0 && this.y <= minRimY)) this.startCornerTurn(b);
        }

        if (this.state === 'patrol' && this.stateTimer <= 0) {
          this.state = 'perch';
          this.stateTimer = 3.0 + Math.random() * 2.5;
        }
        break;

      case 'corner_turn':
        this.cornerProgress += dt * 2.1;
        this.stridePhase += dt * 8.2;
        var ct = smoothstep(this.cornerProgress);
        var ca = lerpAngle(this.cornerStartA, this.cornerEndA, ct);
        var cr = Math.max(4, CORNER_RADIUS - EDGE_INSET);
        this.x = this.cornerCx + Math.cos(ca) * cr;
        this.y = this.cornerCy + Math.sin(ca) * cr;
        this.visualAngle = lerpAngle(getEdgeAngle(this.cornerStartEdge), getEdgeAngle(this.cornerEndEdge), ct);
        if (this.cornerProgress >= 1) {
          this.edge = this.cornerEndEdge;
          this.visualAngle = getEdgeAngle(this.edge);
          this.state = 'patrol';
          this.stateTimer = 3.5 + Math.random() * 2.5;
        }
        break;

      case 'yaw_turn':
        this.yawProgress += dt * 2.5;
        if (this.yawProgress >= 0.5 && this.dir !== this.yawToDir) {
          this.dir = this.yawToDir;
        }
        if (this.yawProgress >= 1) {
          this.yawProgress = 0;
          this.state = 'patrol';
          this.stateTimer = 3.5 + Math.random() * 2.5;
        }
        break;

      case 'hover_to_page':
        this.flightProgress += dt / this.flightDuration;
        var ft = smoothstep(this.flightProgress);
        var finv = 1 - ft;
        var fpx = finv * finv * this.flightStartX + 2 * finv * ft * this.flightCtrlX + ft * ft * this.flightEndX;
        var fpy = finv * finv * this.flightStartY + 2 * finv * ft * this.flightCtrlY + ft * ft * this.flightEndY;
        var fdx = fpx - this.x;
        var fdy = fpy - this.y;
        if (Math.hypot(fdx, fdy) > 0.3) this.heading = lerpAngle(this.heading, Math.atan2(fdy, fdx), dt * 9);
        this.x = fpx;
        this.y = fpy;
        this.surfaceBlend = ft;
        this.flightBlend = Math.sin(clamp(this.flightProgress, 0, 1) * Math.PI);
        if (Math.random() < dt * 11) this.spawnSparkles(this.x, this.y + 18, 1);
        if (this.flightProgress >= 1) {
          this.surfaceBlend = 1;
          this.flightBlend = 0;
          this.x = this.flightEndX;
          this.y = this.flightEndY;
          if (this.flightOnComplete === 'page_glide') this.glideOnPage();
          else { this.state = 'page_perch'; this.stateTimer = 3.2 + Math.random() * 2.4; }
        }
        break;

      case 'hover_to_edge':
        this.flightProgress += dt / this.flightDuration;
        var et = smoothstep(this.flightProgress);
        var einv = 1 - et;
        this.x = einv * einv * this.flightStartX + 2 * einv * et * this.flightCtrlX + et * et * this.flightEndX;
        this.y = einv * einv * this.flightStartY + 2 * einv * et * this.flightCtrlY + et * et * this.flightEndY;
        this.surfaceBlend = 1 - et;
        this.flightBlend = Math.sin(clamp(this.flightProgress, 0, 1) * Math.PI);
        this.visualAngle = lerpAngle(this.visualAngle, getEdgeAngle(this.flightGoalEdge), et);
        if (this.flightProgress >= 1) {
          this.edge = this.flightGoalEdge;
          this.surfaceBlend = 0;
          this.flightBlend = 0;
          this.x = this.flightEndX;
          this.y = this.flightEndY;
          this.visualAngle = getEdgeAngle(this.edge);
          this.state = this.flightOnComplete === 'patrol' ? 'patrol' : 'perch';
          this.stateTimer = 3.0 + Math.random() * 2.4;
        }
        break;

      case 'page_glide':
        this.surfaceBlend = lerp(this.surfaceBlend, 1, dt * 6);
        this.flightBlend = lerp(this.flightBlend, 0.72, dt * 5);
        var gx = this.targetX - this.x;
        var gy = this.targetY - this.y;
        var keepOuts = this.getKeepOutRects();
        for (var k = 0; k < keepOuts.length; k++) {
          var r = keepOuts[k];
          var pad = 42;
          if (this.x > r.left - pad && this.x < r.right + pad && this.y > r.top - pad && this.y < r.bottom + pad) {
            var rx = this.x - (r.left + r.right) * 0.5;
            var ry = this.y - (r.top + r.bottom) * 0.5;
            var len = Math.max(1, Math.hypot(rx, ry));
            gx += (rx / len) * 100;
            gy += (ry / len) * 100;
          }
        }
        var dist = Math.hypot(this.targetX - this.x, this.targetY - this.y);
        var gLen = Math.max(1, Math.hypot(gx, gy));
        var dHead = Math.atan2(gy, gx);
        this.turnBend = lerp(this.turnBend, clamp(normalizeAngle(dHead - this.heading), -0.5, 0.5), dt * 6);
        this.heading = lerpAngle(this.heading, dHead, dt * 5.2);
        this.x = clamp(this.x + (gx / gLen) * 48 * dt, b.left + 44, b.right - 44);
        this.y = clamp(this.y + (gy / gLen) * 48 * dt, b.top + 50, b.bottom - 50);
        this.stateTimer -= dt;
        if (dist < 16 || this.stateTimer <= 0) {
          this.state = 'page_perch';
          this.stateTimer = 3.2 + Math.random() * 2.4;
        }
        break;

      case 'page_perch':
        this.surfaceBlend = lerp(this.surfaceBlend, 1, dt * 6);
        this.flightBlend = lerp(this.flightBlend, 0.08, dt * 5);
        this.turnBend = lerp(this.turnBend, 0, dt * 5);
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          if (this.roamArea === 'edges') { this.returnToEdge(); break; }
          var pr = Math.random();
          if (pr < 0.45) this.glideOnPage();
          else if (pr < 0.78) this.returnToEdge();
          else this.hoverToPage();
        }
        break;

      case 'celebrate':
        this.flightBlend = lerp(this.flightBlend, 0.45, dt * 8);
        this.winkActive = 1.0;
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.flightBlend = 0;
          this.state = this.surfaceBlend > 0.5 ? 'page_perch' : 'perch';
          this.stateTimer = 3.0;
        }
        break;

      case 'overdrive':
        this.flightBlend = lerp(this.flightBlend, 0.85, dt * 8);
        this.turboBoost = lerp(this.turboBoost, 1.0, dt * 10);
        this.happyEyes = 1.0;
        this.stateTimer -= dt;
        if (Math.random() < dt * 18) this.spawnSparkles(this.x, this.y, 1);
        if (this.stateTimer <= 0) {
          this.flightBlend = 0;
          this.state = this.surfaceBlend > 0.5 ? 'page_perch' : 'perch';
          this.stateTimer = 3.0;
        }
        break;

      case 'turbo_scan':
        this.flightBlend = lerp(this.flightBlend, 0.75, dt * 8);
        this.turboBoost = 0.75 + Math.sin(this.elapsed * 10) * 0.2;
        this.stateTimer -= dt;
        if (!this.context.speedTestActive || this.stateTimer <= 0) {
          this.state = this.surfaceBlend > 0.5 ? 'page_perch' : 'perch';
          this.stateTimer = 2.8;
        }
        break;

      case 'drag':
        this.flightBlend = lerp(this.flightBlend, 1.0, dt * 10);
        this.visualAngle = lerpAngle(this.visualAngle, this.turnBend * 0.26, dt * 8);
        break;

      case 'settle_page':
        this.surfaceBlend = lerp(this.surfaceBlend, 1, dt * 8);
        this.flightBlend = lerp(this.flightBlend, 0, dt * 7);
        this.x = lerp(this.x, this.targetX, dt * 9);
        this.y = lerp(this.y, this.targetY, dt * 9);
        this.stateTimer -= dt;
        if (this.stateTimer <= 0) {
          this.spawnSparkles(this.x, this.y + 14, 5);
          this.state = 'page_perch';
          this.stateTimer = 3.0;
        }
        break;

      default:
        this.state = 'perch';
        this.stateTimer = 2.8;
    }
  };

  OmniHostBotEngine.prototype.startCornerTurn = function (b) {
    var nextEdge = getNextEdgeForCorner(this.edge, this.dir);
    this.cornerStartEdge = this.edge;
    this.cornerEndEdge = nextEdge;
    this.cornerProgress = 0;

    if (this.edge === 'bottom' && nextEdge === 'right') {
      this.cornerCx = b.right - CORNER_RADIUS; this.cornerCy = b.bottom - CORNER_RADIUS;
      this.cornerStartA = Math.PI / 2; this.cornerEndA = 0;
    } else if (this.edge === 'right' && nextEdge === 'top') {
      this.cornerCx = b.right - CORNER_RADIUS; this.cornerCy = b.top + CORNER_RADIUS;
      this.cornerStartA = 0; this.cornerEndA = -Math.PI / 2;
    } else if (this.edge === 'top' && nextEdge === 'left') {
      this.cornerCx = b.left + CORNER_RADIUS; this.cornerCy = b.top + CORNER_RADIUS;
      this.cornerStartA = -Math.PI / 2; this.cornerEndA = Math.PI;
    } else if (this.edge === 'left' && nextEdge === 'bottom') {
      this.cornerCx = b.left + CORNER_RADIUS; this.cornerCy = b.bottom - CORNER_RADIUS;
      this.cornerStartA = Math.PI; this.cornerEndA = Math.PI / 2;
    } else if (this.edge === 'bottom' && nextEdge === 'left') {
      this.cornerCx = b.left + CORNER_RADIUS; this.cornerCy = b.bottom - CORNER_RADIUS;
      this.cornerStartA = Math.PI / 2; this.cornerEndA = Math.PI;
    } else if (this.edge === 'left' && nextEdge === 'top') {
      this.cornerCx = b.left + CORNER_RADIUS; this.cornerCy = b.top + CORNER_RADIUS;
      this.cornerStartA = Math.PI; this.cornerEndA = -Math.PI / 2;
    } else if (this.edge === 'top' && nextEdge === 'right') {
      this.cornerCx = b.right - CORNER_RADIUS; this.cornerCy = b.top + CORNER_RADIUS;
      this.cornerStartA = -Math.PI / 2; this.cornerEndA = 0;
    } else {
      this.cornerCx = b.right - CORNER_RADIUS; this.cornerCy = b.bottom - CORNER_RADIUS;
      this.cornerStartA = 0; this.cornerEndA = Math.PI / 2;
    }
    this.state = 'corner_turn';
  };

  OmniHostBotEngine.prototype.updateParticles = function (dt) {
    for (var i = this.sparkles.length - 1; i >= 0; i--) {
      var s = this.sparkles[i];
      s.life += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 58 * dt;
      if (s.life >= s.maxLife) this.sparkles.splice(i, 1);
    }
    for (var j = this.zGlyphs.length - 1; j >= 0; j--) {
      var z = this.zGlyphs[j];
      z.life += dt;
      z.y += z.vy * dt;
      z.x += Math.sin(z.life * 3.5) * 7 * dt;
      if (z.life >= z.maxLife) this.zGlyphs.splice(j, 1);
    }
  };

  OmniHostBotEngine.prototype.render = function () {
    var ctx = this.ctx;
    if (!ctx) return;

    var dpr = clamp(window.devicePixelRatio || 1, 1, 2.5);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    var p = getPalette(this.context.themeClass, this.context.serversRunning);
    var breath = Math.sin(this.elapsed * 2.2);
    var blinkAmt = this.blinkProgress > 0 ? Math.sin(clamp(this.blinkProgress, 0, 1) * Math.PI) : 0;
    var lookX = clamp((this.cursorX - this.x) / 180, -1, 1);
    var lookY = clamp((this.cursorY - this.y) / 180, -1, 1);
    var activityBoost = clamp((this.context.qps || 0) / 10 + (this.context.speedTestActive ? 0.9 : 0), 0, 1);
    var hopLift = (this.state === 'celebrate' || this.state === 'overdrive')
      ? Math.sin(clamp((2.6 - this.stateTimer) * 5.6, 0, Math.PI * 2)) * -7.5
      : 0;

    // Ground contact shadow (detaches & shrinks softly while hovering)
    ctx.save();
    ctx.translate(HALF_CANVAS, HALF_CANVAS);
    var shScale = clamp(1 - this.flightBlend * 0.42 + hopLift * 0.015, 0.45, 1.1);
    var shY = 26.0 + this.flightBlend * 10.5;
    if (this.surfaceBlend > 0.1 || this.edge === 'bottom' || this.flightBlend > 0.1) {
      ctx.fillStyle = p.shadowColor;
      ctx.globalAlpha = 0.7 * (1 - this.flightBlend * 0.4);
      ctx.beginPath();
      ctx.ellipse(0, shY, 19.0 * shScale, 4.8 * shScale, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Main OmniBot body
    ctx.save();
    ctx.translate(HALF_CANVAS, HALF_CANVAS + hopLift);

    // Expanding double-tap overdrive shockwave ring
    if (this.state === 'overdrive') {
      var op = 1 - clamp(this.stateTimer / 2.6, 0, 1);
      var orad = 22 + op * 32;
      ctx.save();
      ctx.globalAlpha = clamp((1 - op) * 0.85, 0, 1);
      ctx.strokeStyle = p.orbitFrontA;
      ctx.lineWidth = 2.6 * (1 - op) + 0.5;
      ctx.beginPath();
      ctx.arc(0, 0, orad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = p.neonPrimary;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(4, orad - 7), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    var yawScaleX = 1;
    var yawLift = 0;
    if (this.state === 'yaw_turn') {
      var ya = this.yawProgress * Math.PI;
      yawScaleX = Math.max(0.28, Math.abs(Math.cos(ya)));
      yawLift = -Math.sin(ya) * 6;
    }
    ctx.translate(0, yawLift);

    var drawSide = this.state === 'patrol' || this.state === 'corner_turn' ||
      (this.state === 'yaw_turn' && Math.abs(this.yawProgress - 0.5) > 0.18);
    var drawBackHover = this.state === 'page_glide' && this.surfaceBlend > 0.45;

    if (drawBackHover) {
      drawBotHoverTopBack(ctx, {
        p: p,
        time: this.elapsed,
        breath: breath,
        flightBlend: this.flightBlend,
        turnBend: this.turnBend,
        serversRunning: this.context.serversRunning,
        activityBoost: activityBoost,
      });
    } else if (drawSide) {
      ctx.rotate(this.visualAngle);
      ctx.scale(yawScaleX, 1);
      drawBotSideLocal(ctx, {
        p: p,
        time: this.elapsed,
        breath: breath,
        stridePhase: this.stridePhase,
        crownBob: this.crownBob,
        blinkAmt: blinkAmt,
        flightBlend: this.flightBlend,
        serversRunning: this.context.serversRunning,
        activityBoost: activityBoost,
        facingDir: this.dir,
      });
    } else {
      if (this.surfaceBlend < 0.4 && this.state !== 'drag') {
        ctx.rotate(this.visualAngle);
      } else {
        ctx.rotate(this.turnBend * 0.24);
      }
      ctx.scale(yawScaleX, 1);
      drawBotFront3Quarter(ctx, {
        p: p,
        time: this.elapsed,
        breath: breath,
        crownBob: this.crownBob,
        headTilt: this.headTilt,
        lookX: lookX,
        lookY: lookY,
        blinkAmt: blinkAmt,
        winkAmt: this.winkActive,
        sleepBlend: this.sleepBlend,
        happyEyes: this.happyEyes,
        flightBlend: this.flightBlend,
        turboBoost: this.turboBoost,
        serversRunning: this.context.serversRunning,
        wavePhase: this.wavePhase,
        activityBoost: activityBoost,
        footStride: this.stridePhase,
        showProps: true,
        scale: 0.94,
      });
    }
    ctx.restore();

    // Upright screen-space neon sparkles
    for (var i = 0; i < this.sparkles.length; i++) {
      var s = this.sparkles[i];
      var alpha = clamp(1 - s.life / s.maxLife, 0, 1);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = s.color;
      ctx.translate(HALF_CANVAS + (s.x - this.x), HALF_CANVAS + (s.y - this.y));
      ctx.rotate(s.life * 6);
      ctx.beginPath();
      ctx.moveTo(0, -s.size);
      ctx.lineTo(s.size * 0.35, -s.size * 0.35);
      ctx.lineTo(s.size, 0);
      ctx.lineTo(s.size * 0.35, s.size * 0.35);
      ctx.lineTo(0, s.size);
      ctx.lineTo(-s.size * 0.35, s.size * 0.35);
      ctx.lineTo(-s.size, 0);
      ctx.lineTo(-s.size * 0.35, -s.size * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Upright high-contrast sleep "z Z" glyphs
    if (this.zGlyphs.length > 0) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (var z = 0; z < this.zGlyphs.length; z++) {
        var zg = this.zGlyphs[z];
        var za = easeOutCubic(1 - zg.life / zg.maxLife);
        ctx.globalAlpha = clamp(za * 1.15, 0, 1);
        ctx.font = '700 ' + (zg.size + 1.5).toFixed(1) + 'px -apple-system, BlinkMacSystemFont, sans-serif';
        ctx.fillStyle = p.neonCore;
        ctx.strokeStyle = p.hullEdge;
        ctx.lineWidth = 2.0;
        ctx.lineJoin = 'round';
        ctx.strokeText(zg.char, HALF_CANVAS + zg.x, HALF_CANVAS + zg.y);
        ctx.fillText(zg.char, HALF_CANVAS + zg.x, HALF_CANVAS + zg.y);
      }
      ctx.restore();
    }
  };

  var engine = new OmniHostBotEngine();

  var publicApi = {
    getState: function () {
      return {
        mode: engine.mode,
        roamArea: engine.roamArea,
        soundMuted: engine.soundMuted,
        state: engine.state,
        edge: engine.edge,
        x: Math.round(engine.x),
        y: Math.round(engine.y),
        surfaceBlend: Number(engine.surfaceBlend.toFixed(2)),
        flightBlend: Number(engine.flightBlend.toFixed(2)),
        sleepBlend: Number(engine.sleepBlend.toFixed(2)),
        serversRunning: engine.context.serversRunning,
        isModalDodging: engine.isModalDodging,
        visualAngleDeg: Math.round((engine.visualAngle * 180) / Math.PI),
        layerOpacity: engine.layerEl ? getComputedStyle(engine.layerEl).opacity : '0',
      };
    },
    setMode: function (mode) { engine.setMode(mode); },
    setRoamArea: function (area) { engine.setRoamArea(area); },
    setSoundMuted: function (muted) { engine.setSoundMuted(muted); },
    updateContext: function (partial) { engine.updateContext(partial); },
    triggerEvent: function (detail) { engine.triggerEvent(detail); },
    hoverToPage: function (x, y) { engine.hoverToPage(x, y); },
    glideOnPage: function (x, y) { engine.glideOnPage(x, y); },
    returnToEdge: function (edge) { engine.returnToEdge(edge); },
    celebrate: function (msg) { engine.celebrate(msg); },
    overdrive: function (msg) { engine.overdrive(msg); },
    winkNow: function () { engine.winkNow(); },
    sleepNow: function () { engine.sleepNow(); },
    checkAutoDodge: function () { return engine.checkAutoDodge(); },
    setHolidayDateOverride: function (dateStrOrNull) {
      holidayDateOverride = dateStrOrNull ? new Date(dateStrOrNull) : null;
      return isHolidaySeason();
    },
    resume: function () { engine.resume(); },
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () { engine.init(); });
    } else {
      engine.init();
    }
  }

  return publicApi;
});
