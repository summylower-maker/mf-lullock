// main.js — Lullock's session: one slow rotating puzzle.
// The player turns three rings until each settles; the night dims and
// quiets a little with every ring, and the session closes on a short
// breathing cue. No score, no timer, no fail state.

(function () {
  'use strict';

  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var hintEl = document.getElementById('hint');
  var muteBtn = document.getElementById('muteBtn');
  var resetBtn = document.getElementById('resetBtn');
  var againBtn = document.getElementById('againBtn');

  var Rings = window.LullockRings;
  var Audio = window.LullockAudio;
  var Render = window.LullockRender;
  var Breath = window.LullockBreath;
  var Shots = window.LullockShots;

  // Dim targets: the veil deepens a little with every settled ring.
  var DIM_STEPS = [0, 0.18, 0.36, 0.55];
  // The sound quiets a little with every settled ring.
  var LEVEL_STEPS = [1, 0.85, 0.7, 0.55];

  var HINTS = [
    'drag a ring to turn it  ·  line up the moon and stars',
    'one ring settled  ·  the night grows a little darker',
    'two rings settled  ·  almost there, softly',
    'the night is lined up  ·  breathe with it',
  ];

  var S = {
    phase: 'play',      // play | breath | done
    dim: 0,
    dimTarget: 0,
    rings: Rings,
    selectedRing: null,
    drag: null,         // { ring, grabPointerAngle, grabRingAngle }
    introAlpha: 1,      // fades the opening veil out
    startedAt: 0,
  };

  var lastNow = 0;
  var shotMode = Shots.read();

  function canvasPoint(e) {
    var rect = canvas.getBoundingClientRect();
    var x = (e.clientX - rect.left) * (canvas.width / rect.width);
    var y = (e.clientY - rect.top) * (canvas.height / rect.height);
    return { x: x, y: y };
  }

  function setHint() {
    var n = Rings.alignedCount();
    hintEl.textContent = HINTS[n];
  }

  function onRingSettled(ring, now) {
    var n = Rings.alignedCount();
    S.dimTarget = DIM_STEPS[n];
    Audio.setLevel(LEVEL_STEPS[n]);
    Audio.chime(n - 1);
    setHint();
    if (Rings.allAligned()) {
      // A breath of stillness before the cue begins.
      setTimeout(function () {
        if (S.phase !== 'play') return;
        S.phase = 'breath';
        Breath.start(performance.now());
        Audio.setBreath(0);
        hintEl.style.opacity = '0';
      }, 1400);
    }
  }

  function restart() {
    Rings.reset();
    Breath.reset();
    Audio.setLevel(1);
    Audio.setBreath(0);
    S.phase = 'play';
    S.dim = 0;
    S.dimTarget = 0;
    S.selectedRing = null;
    S.drag = null;
    hintEl.style.opacity = '1';
    againBtn.style.display = 'none';
    setHint();
  }

  // ---- pointer input: drag a ring to turn it (mouse and touch) ----
  canvas.addEventListener('pointerdown', function (e) {
    Audio.ensure();
    if (S.phase !== 'play') return;
    var p = canvasPoint(e);
    var ring = Rings.ringAt(p.x, p.y, Render.CX, Render.CY);
    if (!ring || ring.aligned) {
      // A tap on empty sky only wakes the sound.
      return;
    }
    S.selectedRing = ring;
    S.drag = {
      ring: ring,
      grabPointerAngle: Rings.angleOf(p.x, p.y, Render.CX, Render.CY),
      grabRingAngle: ring.angle,
    };
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('dragging');
    e.preventDefault();
  });

  canvas.addEventListener('pointermove', function (e) {
    if (!S.drag || S.phase !== 'play') return;
    var p = canvasPoint(e);
    var pointerAngle = Rings.angleOf(p.x, p.y, Render.CX, Render.CY);
    var delta = Rings.diff(pointerAngle, S.drag.grabPointerAngle);
    S.drag.ring.angle = S.drag.grabRingAngle + delta;
    e.preventDefault();
  });

  function endDrag(e) {
    if (!S.drag) return;
    var ring = S.drag.ring;
    S.drag = null;
    canvas.classList.remove('dragging');
    var settled = Rings.trySettle(ring, performance.now());
    if (settled) onRingSettled(settled, performance.now());
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  // ---- keyboard: click a ring to pick it, arrows turn it slowly ----
  canvas.addEventListener('click', function (e) {
    if (S.phase !== 'play') return;
    var p = canvasPoint(e);
    var ring = Rings.ringAt(p.x, p.y, Render.CX, Render.CY);
    if (ring && !ring.aligned) S.selectedRing = ring;
  });
  window.addEventListener('keydown', function (e) {
    if (S.phase !== 'play') return;
    var ring = S.selectedRing;
    if (!ring || ring.aligned) {
      // No pick yet: the arrows wake the outermost ring still turning.
      for (var i = 0; i < Rings.list.length; i++) {
        if (!Rings.list[i].aligned) { ring = Rings.list[i]; S.selectedRing = ring; break; }
      }
      if (!ring) return;
    }
    if (e.key === 'ArrowLeft') { Audio.ensure(); ring.angle -= 2; e.preventDefault(); }
    if (e.key === 'ArrowRight') { Audio.ensure(); ring.angle += 2; e.preventDefault(); }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      // Move the pick between rings.
      var idx = Rings.list.indexOf(ring);
      var next = e.key === 'ArrowUp'
        ? Rings.list[(idx + 2) % 3]
        : Rings.list[(idx + 1) % 3];
      if (!next.aligned) S.selectedRing = next;
      e.preventDefault();
    }
  });

  // ---- buttons ----
  muteBtn.addEventListener('click', function () {
    Audio.ensure();
    Audio.setMuted(!Audio.muted);
    muteBtn.innerHTML = Audio.muted ? '&#215;' : '&#9834;';
    muteBtn.title = Audio.muted ? 'sound off' : 'sound on';
  });
  resetBtn.addEventListener('click', function () { Audio.ensure(); restart(); });
  againBtn.addEventListener('click', function () { Audio.ensure(); restart(); });

  // ---- the loop ----
  function frame(now) {
    var dtMs = lastNow ? now - lastNow : 16;
    lastNow = now;
    if (!shotMode) {
      // The opening veil lifts gently.
      if (S.introAlpha > 0) S.introAlpha = Math.max(0, S.introAlpha - dtMs / 2600);
    }
    Rings.update(now, dtMs);
    Audio.update(dtMs);
    // The veil deepens toward its target, never in a jump.
    var k = 1 - Math.pow(0.5, dtMs / 1600);
    S.dim += (S.dimTarget - S.dim) * k;
    if (S.phase === 'breath') {
      var res = Breath.update(now);
      Audio.setBreath(Breath.amount);
      if (res === 'done') {
        S.phase = 'done';
        Audio.setBreath(0);
        againBtn.style.display = 'block';
      }
    }
    if (S.phase === 'done') Breath.updateGoodNight(dtMs);
    Render.draw(ctx, S, now);
    if (S.phase === 'breath' || S.phase === 'done') {
      Breath.draw(ctx, Render.CX, Render.CY, S.dim);
    }
    if (S.introAlpha > 0 && !shotMode) {
      ctx.fillStyle = 'rgba(5, 7, 15, ' + S.introAlpha.toFixed(3) + ')';
      ctx.fillRect(0, 0, Render.W, Render.H);
    }
    requestAnimationFrame(frame);
  }

  // ---- start ----
  Rings.reset();
  setHint();
  S.startedAt = performance.now();
  if (shotMode) {
    S.introAlpha = 0;
    Shots.apply(S, performance.now());
    setHint();
    if (S.phase === 'done') againBtn.style.display = 'none';
  }
  requestAnimationFrame(frame);

  // A small probe for smoke tests: window.__lullockProbe.
  // It never changes how the game plays.
  window.__lullockProbe = {
    state: S,
    rings: Rings,
    breath: Breath,
    audio: Audio,
    settleAll: function () {
      for (var i = 0; i < Rings.list.length; i++) {
        var r = Rings.list[i];
        if (!r.aligned) {
          r.angle = 0; r.shownAngle = 0;
          var settled = Rings.trySettle(r, performance.now());
          if (settled) onRingSettled(settled, performance.now());
        }
      }
    },
  };
})();
