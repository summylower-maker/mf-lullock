// audio.js — soft code-synthesised sound: a low ambient pad, a bell chime
// when a ring settles, and a slow swell for the breathing cue.
// Everything is made with the Web Audio API; no audio files are loaded.
// Sound starts only after the player's first gesture.

(function () {
  'use strict';

  var CHIME_NOTES = [523.25, 659.25, 783.99]; // C5, E5, G5 — one per ring
  var PAD_FREQS = [110.0, 164.81, 220.0];     // A2, E3, A3 — a soft open chord

  var Audio = {
    ctx: null,
    master: null,
    padGain: null,
    padOscs: [],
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
        this.startPad(ctx);
        this.startBreathVoice(ctx);
      } catch (e) {
        this.ctx = null;
      }
    },

    startPad: function (ctx) {
      var filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 620;
      filter.Q.value = 0.4;
      var padGain = ctx.createGain();
      padGain.gain.value = 0.05;
      filter.connect(padGain);
      padGain.connect(this.master);
      this.padGain = padGain;
      var self = this;
      PAD_FREQS.forEach(function (freq, i) {
        var osc = ctx.createOscillator();
        osc.type = i === 0 ? 'sine' : 'triangle';
        osc.frequency.value = freq;
        osc.detune.value = (i - 1) * 4; // a breath of chorus, never beating fast
        var g = ctx.createGain();
        g.gain.value = i === 0 ? 1 : 0.45;
        osc.connect(g);
        g.connect(filter);
        osc.start();
        self.padOscs.push(osc);
      });
      // A very slow swell, so the pad never sits still.
      var lfo = ctx.createOscillator();
      lfo.frequency.value = 0.07;
      var lfoGain = ctx.createGain();
      lfoGain.gain.value = 0.018;
      lfo.connect(lfoGain);
      lfoGain.connect(padGain.gain);
      lfo.start();
      this.padOscs.push(lfo);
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

    // A soft bell when a ring settles. `step` is 0, 1 or 2 (which ring).
    chime: function (step) {
      if (!this.ctx || this.muted) return;
      var ctx = this.ctx;
      var t = ctx.currentTime;
      var freq = CHIME_NOTES[step % CHIME_NOTES.length];
      [1, 2.76].forEach(function (partial, i) {
        var osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq * partial;
        var g = ctx.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(i === 0 ? 0.11 : 0.035, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 3.0);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 3.1);
      });
    },

    // The breathing swell: 0 = fully out, 1 = fully in. Called every frame.
    setBreath: function (amount) {
      if (!this.ctx || !this.breathGain) return;
      var target = this.muted ? 0 : amount * 0.05;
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

    // Ease the master gain toward its target. Called every frame.
    update: function (dtMs) {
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
