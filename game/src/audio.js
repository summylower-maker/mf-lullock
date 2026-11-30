// audio.js — soft code-synthesised sound: a slow cello line for the night,
// a clear warm chime when a ring settles, and a slow swell for the breathing cue.
// Everything is made with the Web Audio API; no audio files are loaded.
// Sound starts only after the player's first gesture.

(function () {
  'use strict';

  var CHIME_NOTES = [523.25, 659.25, 783.99]; // C5, E5, G5 — one per ring
  // A slow cello line, one long note every few seconds, in A minor:
  // a gentle arc that sings and settles, then starts again.
  var CELLO_LINE = [110.00, 130.81, 164.81, 196.00, 164.81, 146.83, 130.81, 110.00];
  var CELLO_EVERY = 5.0; // seconds between cello notes
  var CELLO_LEN = 6.5;   // each note rings a little past the next one, so the line never breaks
  var CELLO_ROOT = 55.00; // A1 — a low root under the line

  var Audio = {
    ctx: null,
    master: null,
    celloBus: null,
    celloIdx: 0,
    nextCelloAt: 0,
    muted: false,
    level: 1,          // 1 -> 0.55 as rings settle; the session quiets
    levelTarget: 1,
    breathGain: null,
    breathOsc: null,
    started: false,

    // Call on the first pointer gesture. Safe to call more than once.
    ensure: function () {
      if (this.started) {
        if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
        return;
      }
      this.started = true;
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        var ctx = new AC();
        this.ctx = ctx;
        this.master = ctx.createGain();
        this.master.gain.value = this.muted ? 0 : this.level;
        this.master.connect(ctx.destination);
        this.startCello(ctx);
        this.startBreathVoice(ctx);
      } catch (e) {
        this.ctx = null;
      }
    },

    // A slow cello: a bowed sawtooth through a soft lowpass, one long
    // singing note every few seconds, over a low root.
    startCello: function (ctx) {
      var filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 950;
      filter.Q.value = 1.0;
      var bus = ctx.createGain();
      bus.gain.value = 1;
      filter.connect(bus);
      bus.connect(this.master);
      this.celloBus = filter;
      // A low root under the line.
      var root = ctx.createOscillator();
      root.type = 'sine';
      root.frequency.value = CELLO_ROOT;
      var rg = ctx.createGain();
      rg.gain.value = 0.02;
      root.connect(rg);
      rg.connect(this.master);
      root.start();
      this.nextCelloAt = ctx.currentTime + 0.5;
      this.celloIdx = 0;
    },

    // One long cello note: a slow bowed attack, a hold, a gentle release.
    playCelloNote: function (freq, t) {
      var ctx = this.ctx;
      var osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.06, t + 1.5);
      g.gain.setValueAtTime(0.06, t + 4.0);
      g.gain.linearRampToValueAtTime(0, t + CELLO_LEN);
      // A slow vibrato, the way a bowed string sings.
      var lfo = ctx.createOscillator();
      lfo.frequency.value = 5.2;
      var lfoGain = ctx.createGain();
      lfoGain.gain.value = 5; // cents
      lfo.connect(lfoGain);
      lfoGain.connect(osc.detune);
      osc.connect(g);
      g.connect(this.celloBus);
      osc.start(t);
      lfo.start(t);
      osc.stop(t + CELLO_LEN + 0.1);
      lfo.stop(t + CELLO_LEN + 0.1);
    },

    startBreathVoice: function (ctx) {
      var osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = 220;
      var g = ctx.createGain();
      g.gain.value = 0;
      osc.connect(g);
      g.connect(this.master);
      osc.start();
      this.breathOsc = osc;
      this.breathGain = g;
    },

    // A clear warm chime when a ring settles: two bells, a fifth apart,
    // the second a breath later — a prompt you can actually hear.
    // `step` is 0, 1 or 2 (which ring).
    chime: function (step) {
      if (!this.ctx || this.muted) return;
      var ctx = this.ctx;
      var t = ctx.currentTime;
      var freq = CHIME_NOTES[step % CHIME_NOTES.length];
      [0, 0.12].forEach(function (delay, i) {
        var f = i === 0 ? freq : freq * 1.5;
        [1, 2.76].forEach(function (partial, j) {
          var osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = f * partial;
          var g = ctx.createGain();
          var start = t + delay;
          g.gain.setValueAtTime(0, start);
          g.gain.linearRampToValueAtTime(j === 0 ? 0.14 : 0.045, start + 0.02);
          g.gain.exponentialRampToValueAtTime(0.0001, start + 4.0);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start(start);
          osc.stop(start + 4.1);
        });
      });
    },

    // The breathing swell: 0 = fully out, 1 = fully in. Called every frame.
    setBreath: function (amount) {
      if (!this.ctx || !this.breathGain) return;
      var target = this.muted ? 0 : amount * 0.04;
      this.breathGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.4);
    },

    // The session quiets a little each time a ring settles.
    setLevel: function (level) {
      this.levelTarget = level;
    },

    setMuted: function (muted) {
      this.muted = muted;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(muted ? 0 : this.level, this.ctx.currentTime, 0.2);
      }
    },

    // Ease the master gain toward its target, and keep the cello line
    // singing. Called every frame.
    update: function (dtMs) {
      if (this.ctx) {
        // If the tab was asleep, skip ahead instead of piling up notes.
        if (this.nextCelloAt && this.ctx.currentTime - this.nextCelloAt > CELLO_EVERY * 2) {
          this.nextCelloAt = this.ctx.currentTime + 0.1;
        }
        while (this.nextCelloAt && this.ctx.currentTime >= this.nextCelloAt) {
          this.playCelloNote(CELLO_LINE[this.celloIdx % CELLO_LINE.length], this.nextCelloAt);
          this.celloIdx++;
          this.nextCelloAt += CELLO_EVERY;
        }
      }
      if (!this.ctx || !this.master || this.muted) return;
      var k = 1 - Math.pow(0.5, dtMs / 1200);
      this.level += (this.levelTarget - this.level) * k;
      this.master.gain.setTargetAtTime(this.level, this.ctx.currentTime, 0.5);
    },

    stopAll: function () {
      if (this.ctx) this.ctx.suspend();
    },
  };

  window.LullockAudio = Audio;
})();
