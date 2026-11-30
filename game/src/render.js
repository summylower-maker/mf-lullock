// render.js — draws the night: sky, background stars, the three rings with
// their slices of moon and stars, the settle glow, and the dimming veil.
// Everything is drawn on one canvas; no images are loaded.

(function () {
  'use strict';

  var W = 1280, H = 800;
  var CX = 640, CY = 410;

  // The moon: a disc in the rings' own frame, cut into a crescent by a
  // second disc. Its centre sits at radius 215 from the middle, 45 degrees
  // clockwise from the top, so it crosses all three rings.
  var MOON_R = 215, MOON_ANGLE_DEG = 45, MOON_DISC_R = 108, MOON_CUT_DX = -38, MOON_CUT_DY = -30;

  // Small stars carried by each ring, in the ring's own frame.
  // angle: degrees clockwise from the top. radius: distance from centre.
  var RING_STARS = [
    // outer ring
    [{ a: 95, r: 300 }, { a: 150, r: 300 }, { a: 205, r: 300 }, { a: 260, r: 300 }, { a: 315, r: 300 }],
    // middle ring
    [{ a: 120, r: 215 }, { a: 175, r: 215 }, { a: 235, r: 215 }, { a: 290, r: 215 }],
    // inner ring
    [{ a: 140, r: 132 }, { a: 200, r: 132 }, { a: 265, r: 132 }, { a: 330, r: 132 }],
  ];

  // Background stars, fixed so the sky is the same every session.
  var BG_STARS = (function () {
    var stars = [];
    var seed = 1234567;
    function rnd() {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    }
    for (var i = 0; i < 110; i++) {
      var x = rnd() * W, y = rnd() * H;
      var dx = x - CX, dy = y - CY;
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d < 360 && d > 60) continue; // keep the rings' own sky clear
      stars.push({ x: x, y: y, r: 0.6 + rnd() * 1.4, p: rnd() * Math.PI * 2, s: 0.4 + rnd() * 0.9 });
    }
    return stars;
  })();

  function deg2rad(d) { return d * Math.PI / 180; }

  // A point in a ring's own frame: `localDeg` clockwise from the top.
  function framePoint(radius, localDeg) {
    var a = deg2rad(localDeg);
    return { x: CX + radius * Math.sin(a), y: CY - radius * Math.cos(a) };
  }

  function drawSparkle(ctx, x, y, r, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#f4ead0';
    ctx.lineWidth = Math.max(1, r * 0.35);
    ctx.beginPath();
    ctx.moveTo(x - r, y); ctx.lineTo(x + r, y);
    ctx.moveTo(x, y - r); ctx.lineTo(x, y + r);
    ctx.stroke();
    ctx.fillStyle = '#fff8e2';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function annulusPath(ctx, radius, halfWidth) {
    ctx.beginPath();
    ctx.arc(CX, CY, radius + halfWidth, 0, Math.PI * 2);
    ctx.arc(CX, CY, radius - halfWidth, 0, Math.PI * 2, true);
  }

  function drawRing(ctx, ring, now, dim) {
    var shown = ring.shownAngle;
    // Band.
    ctx.save();
    annulusPath(ctx, ring.radius, ring.halfWidth);
    ctx.fillStyle = ring.aligned
      ? 'rgba(52, 70, 128, 0.62)'
      : 'rgba(34, 46, 92, 0.52)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(165, 180, 228, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.clip();

    // The ring's own pattern, turned with it.
    ctx.save();
    ctx.translate(CX, CY);
    ctx.rotate(deg2rad(shown));
    ctx.translate(-CX, -CY);

    // Slice of the moon: a pale disc, cut into a crescent by a dark disc.
    var mc = framePoint(MOON_R, MOON_ANGLE_DEG);
    ctx.save();
    ctx.shadowColor = 'rgba(244, 224, 170, 0.55)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#f2dfae';
    ctx.beginPath();
    ctx.arc(mc.x, mc.y, MOON_DISC_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#0d1330';
    ctx.beginPath();
    ctx.arc(mc.x + MOON_CUT_DX, mc.y + MOON_CUT_DY, MOON_DISC_R - 4, 0, Math.PI * 2);
    ctx.fill();

    // The ring's own small stars.
    var stars = RING_STARS[ring.index];
    for (var i = 0; i < stars.length; i++) {
      var sp = framePoint(stars[i].r, stars[i].a);
      var tw = 0.75 + 0.25 * Math.sin(now / 900 + i * 1.7 + ring.index * 2.1);
      drawSparkle(ctx, sp.x, sp.y, 7, tw * (1 - dim * 0.4));
    }
    ctx.restore(); // un-rotate

    // The notch: a gold dot that belongs at the top when the ring is settled.
    var np = framePoint(ring.radius, shown);
    ctx.save();
    ctx.shadowColor = 'rgba(240, 200, 110, 0.8)';
    ctx.shadowBlur = 10;
    ctx.fillStyle = ring.aligned ? '#ffd98a' : '#d9b96a';
    ctx.beginPath();
    ctx.arc(np.x, np.y, ring.aligned ? 7 : 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Settle glow, fading away.
    if (ring.glow > 0) {
      ctx.save();
      ctx.globalAlpha = ring.glow * 0.4;
      ctx.strokeStyle = '#ffd98a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(CX, CY, ring.radius + ring.halfWidth + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore(); // un-clip
  }

  function drawSky(ctx, now, dim) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#0a0f2a');
    g.addColorStop(0.55, '#131a3d');
    g.addColorStop(1, '#1b2142');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    // Soft glow at the middle, where the night gathers.
    var rg = ctx.createRadialGradient(CX, CY, 40, CX, CY, 420);
    rg.addColorStop(0, 'rgba(120, 130, 200, 0.20)');
    rg.addColorStop(1, 'rgba(120, 130, 200, 0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);
    // Background stars, twinkling slowly.
    for (var i = 0; i < BG_STARS.length; i++) {
      var s = BG_STARS[i];
      var a = (0.35 + 0.4 * (0.5 + 0.5 * Math.sin(now / (700 + s.s * 500) + s.p))) * (1 - dim * 0.55);
      ctx.globalAlpha = Math.max(0.05, a);
      ctx.fillStyle = '#e6ecff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawTopMarker(ctx) {
    // The fixed mark every ring's notch must reach.
    ctx.save();
    ctx.fillStyle = '#e8d194';
    ctx.shadowColor = 'rgba(240, 200, 110, 0.7)';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.moveTo(CX, CY - 300 - 40);
    ctx.lineTo(CX - 7, CY - 300 - 54);
    ctx.lineTo(CX + 7, CY - 300 - 54);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  var Render = {
    W: W, H: H, CX: CX, CY: CY,

    draw: function (ctx, state, now) {
      var dim = state.dim;
      drawSky(ctx, now, dim);
      // Rings, outermost first so the inner ones sit on top.
      for (var i = 0; i < state.rings.list.length; i++) {
        drawRing(ctx, state.rings.list[i], now, dim);
      }
      // Selected ring: a soft outline so keyboard play can see its pick.
      if (state.selectedRing) {
        var r = state.selectedRing;
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = '#e8d194';
        ctx.setLineDash([4, 10]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(CX, CY, r.radius + r.halfWidth + 9, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      drawTopMarker(ctx);
      // The dimming veil, and a vignette that deepens with it.
      var vg = ctx.createRadialGradient(CX, CY, 180, CX, CY, 640);
      vg.addColorStop(0, 'rgba(3, 5, 14, ' + (dim * 0.55).toFixed(3) + ')');
      vg.addColorStop(1, 'rgba(3, 5, 14, ' + (0.30 + dim * 0.5).toFixed(3) + ')');
      ctx.fillStyle = vg;
      ctx.fillRect(0, 0, W, H);
    },
  };

  window.LullockRender = Render;
})();
