// shots.js — deterministic states for the submission screenshots.
// ?shot=start     the puzzle as it opens: rings turned out of line, bright sky
// ?shot=dimmed    two rings settled, the scene dimmed and quieted
// ?shot=breath    all three settled, mid-breath, "breathe in…"
// ?shot=goodnight the close: all settled, "good night" showing
// In shot mode the intro fade is skipped and the frame is held still, so a
// screenshot always catches the same picture.

(function () {
  'use strict';

  function hideHint() {
    // In live play the hint fades out when the breathing cue begins; a
    // screenshot of the cue should match.
    var hint = document.getElementById('hint');
    if (hint) hint.style.opacity = '0';
  }

  var Shots = {
    // The ?shot= value, or null when the player is playing for real.
    name: null,

    read: function () {
      try {
        // window.__shotName is set only by the screenshot harness, which
        // loads the app as a data: URL and so has no query string.
        var s = window.__shotName || new URLSearchParams(window.location.search).get('shot');
        this.name = (s === 'start' || s === 'dimmed' || s === 'breath' || s === 'goodnight') ? s : null;
      } catch (e) {
        this.name = null;
      }
      return this.name;
    },

    // Put the session into the named state. `S` is the session object from
    // main.js (rings, dim targets, breath, phase).
    apply: function (S, now) {
      var rings = window.LullockRings;
      var breath = window.LullockBreath;
      if (this.name === 'start') {
        rings.reset();
        S.dimTarget = 0;
        S.dim = 0;
        S.phase = 'play';
      } else if (this.name === 'dimmed') {
        rings.reset();
        rings.list[0].angle = 0; rings.list[0].shownAngle = 0; rings.list[0].aligned = true;
        rings.list[1].angle = 0; rings.list[1].shownAngle = 0; rings.list[1].aligned = true;
        rings.list[2].angle = 61; rings.list[2].shownAngle = 61;
        S.dimTarget = 0.36;
        S.dim = 0.36;
        S.phase = 'play';
      } else if (this.name === 'breath') {
        rings.reset();
        for (var i = 0; i < rings.list.length; i++) {
          rings.list[i].angle = 0; rings.list[i].shownAngle = 0; rings.list[i].aligned = true;
        }
        S.dimTarget = 0.55;
        S.dim = 0.55;
        S.phase = 'breath';
        hideHint();
        breath.start(now - 2600); // mid-inhale, circle mostly grown
        breath.update(now);
      } else if (this.name === 'goodnight') {
        rings.reset();
        for (var j = 0; j < rings.list.length; j++) {
          rings.list[j].angle = 0; rings.list[j].shownAngle = 0; rings.list[j].aligned = true;
        }
        S.dimTarget = 0.55;
        S.dim = 0.55;
        S.phase = 'done';
        hideHint();
        breath.start(now - 30000);
        breath.finished = true;
        breath.goodNightAlpha = 1;
        breath.text = '';
      }
    },
  };

  window.LullockShots = Shots;
})();
