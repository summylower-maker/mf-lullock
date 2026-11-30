// rings.js — the three concentric rings: their angles, dragging, alignment.
//
// Each ring carries part of the night picture (a slice of the moon and a few
// stars). The rings start turned out of line. The player drags a ring to
// turn it; when its mark reaches the top it settles with a soft snap.
// Angles are in degrees, 0 = aligned (mark at the top).

(function () {
  'use strict';

  var ALIGN_TOLERANCE_DEG = 6;      // within this of 0, the ring settles
  var SNAP_DURATION_MS = 900;       // how long the settle glow lasts

  // Start angles: fixed, so every session opens the same way and the
  // screenshots are reproducible.
  var START_ANGLES = [52, -97, 131];

  // One ring: radius is the middle of its band, halfWidth the band half-size.
  function makeRing(index, radius, halfWidth) {
    return {
      index: index,
      radius: radius,
      halfWidth: halfWidth,
      angle: START_ANGLES[index],        // where the ring is now
      shownAngle: START_ANGLES[index],   // what the eye sees (eases after it)
      aligned: false,
      glow: 0,                           // settle glow, 0..1, fades away
      glowStartedAt: 0,
    };
  }

  var Rings = {
    list: [
      makeRing(0, 300, 22),
      makeRing(1, 215, 22),
      makeRing(2, 132, 22),
    ],

    reset: function () {
      for (var i = 0; i < this.list.length; i++) {
        var r = this.list[i];
        r.angle = START_ANGLES[i];
        r.shownAngle = START_ANGLES[i];
        r.aligned = false;
        r.glow = 0;
      }
    },

    // Which ring, if any, holds the point (x, y) in canvas space.
    ringAt: function (x, y, cx, cy) {
      var dx = x - cx, dy = y - cy;
      var dist = Math.sqrt(dx * dx + dy * dy);
      for (var i = 0; i < this.list.length; i++) {
        var r = this.list[i];
        if (Math.abs(dist - r.radius) <= r.halfWidth + 6) return r;
      }
      return null;
    },

    // Angle of a canvas point around the centre, in degrees, 0 = top.
    angleOf: function (x, y, cx, cy) {
      return Math.atan2(x - cx, -(y - cy)) * 180 / Math.PI;
    },

    // Shortest signed difference between two angles, in degrees.
    diff: function (a, b) {
      var d = (a - b) % 360;
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      return d;
    },

    // Try to settle a ring after a drag ends. Returns the ring if it settled.
    trySettle: function (ring, now) {
      if (ring.aligned) return null;
      if (Math.abs(this.diff(ring.angle, 0)) <= ALIGN_TOLERANCE_DEG) {
        ring.angle = 0;
        ring.shownAngle = 0;
        ring.aligned = true;
        ring.glow = 1;
        ring.glowStartedAt = now;
        return ring;
      }
      return null;
    },

    alignedCount: function () {
      var n = 0;
      for (var i = 0; i < this.list.length; i++) if (this.list[i].aligned) n++;
      return n;
    },

    allAligned: function () {
      return this.alignedCount() === this.list.length;
    },

    // Ease the shown angles toward the real ones, fade the settle glows.
    update: function (now, dtMs) {
      var k = 1 - Math.pow(0.0001, dtMs / 1000); // gentle lag, unhurried feel
      for (var i = 0; i < this.list.length; i++) {
        var r = this.list[i];
        r.shownAngle += this.diff(r.angle, r.shownAngle) * Math.min(1, k * 3);
        if (r.glow > 0) {
          var age = now - r.glowStartedAt;
          r.glow = Math.max(0, 1 - age / SNAP_DURATION_MS);
        }
      }
    },
  };

  window.LullockRings = Rings;
  window.LullockAlignTolerance = ALIGN_TOLERANCE_DEG;
})();
