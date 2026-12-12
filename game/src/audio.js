'use strict';
/* Zephyr Ledger — synthesized WebAudio sound, zero audio assets.
   Every effect is a few oscillators / filtered noise bursts shaped
   with gain envelopes. The context is created lazily on the first
   user gesture so browsers never block it, and stays silent during
   screenshot staging and the self-test. */
var ZL = window.ZL || {};

ZL.Audio = {
  ctx: null,
  enabled: true,
  musicTimer: null,
  musicStep: 0,

  ensure: function () {
    if (this.ctx || !this.enabled) return this.ctx;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { this.enabled = false; return null; }
      this.ctx = new AC();
    } catch (e) {
      this.enabled = false;
      return null;
    }
    return this.ctx;
  },

  resume: function () {
    var ctx = this.ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume();
  },

  tone: function (freq, dur, type, volume, slideTo, delay) {
    var ctx = this.ctx;
    if (!ctx) return;
    var t0 = ctx.currentTime + (delay || 0);
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(volume || 0.12, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  },

  noise: function (dur, volume, filterFreq, delay) {
    var ctx = this.ctx;
    if (!ctx) return;
    var t0 = ctx.currentTime + (delay || 0);
    var length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    var buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    var source = ctx.createBufferSource();
    source.buffer = buffer;
    var filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq || 1200;
    var gain = ctx.createGain();
    gain.gain.setValueAtTime(volume || 0.15, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    source.connect(filter).connect(gain).connect(ctx.destination);
    source.start(t0);
  },

  play: function (name) {
    if (!this.enabled) return;
    this.resume();
    if (!this.ctx) return;
    switch (name) {
      case 'card': this.noise(0.12, 0.08, 2400); this.tone(520, 0.08, 'triangle', 0.05, 760); break;
      case 'slash': this.noise(0.16, 0.16, 3200); this.tone(880, 0.14, 'sawtooth', 0.05, 220); break;
      case 'hit': this.noise(0.14, 0.2, 900); this.tone(140, 0.16, 'square', 0.1, 70); break;
      case 'block': this.tone(320, 0.14, 'triangle', 0.12, 240); this.noise(0.08, 0.06, 1800); break;
      case 'poison': this.tone(660, 0.25, 'sine', 0.08, 330); this.tone(990, 0.2, 'sine', 0.05, 495, 0.06); break;
      case 'burn': this.noise(0.35, 0.14, 700); this.tone(180, 0.3, 'sawtooth', 0.05, 90); break;
      case 'heal': this.tone(523, 0.22, 'sine', 0.09); this.tone(659, 0.22, 'sine', 0.09, null, 0.09); this.tone(784, 0.3, 'sine', 0.09, null, 0.18); break;
      case 'gold': this.tone(1320, 0.1, 'square', 0.05); this.tone(1760, 0.16, 'square', 0.05, null, 0.07); break;
      case 'power': this.tone(392, 0.3, 'triangle', 0.1, 784); break;
      case 'hurt': this.tone(220, 0.2, 'sawtooth', 0.11, 110); this.noise(0.12, 0.1, 600); break;
      case 'die': this.tone(440, 0.5, 'triangle', 0.1, 55); this.noise(0.4, 0.1, 500); break;
      case 'win': [523, 659, 784, 1046].forEach(function (f, i) { ZL.Audio.tone(f, 0.35, 'triangle', 0.11, null, i * 0.13); }); break;
      case 'lose': [392, 330, 262, 196].forEach(function (f, i) { ZL.Audio.tone(f, 0.4, 'triangle', 0.11, null, i * 0.16); }); break;
      case 'click': this.tone(740, 0.05, 'triangle', 0.06); break;
      case 'turn': this.noise(0.2, 0.06, 1500); break;
      case 'relic': this.tone(880, 0.25, 'sine', 0.1); this.tone(1175, 0.35, 'sine', 0.1, null, 0.1); break;
    }
  },

  /* A gentle sea-shanty arpeggio loop, very quiet, toggleable with Q. */
  startMusic: function () {
    if (this.musicTimer || !this.enabled) return;
    var self = this;
    var scale = [262, 294, 330, 392, 440, 523, 587, 659];
    var pattern = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 7, 5, 4, 2, 1];
    this.musicTimer = setInterval(function () {
      if (!self.ctx || document.hidden) return;
      var note = scale[pattern[self.musicStep % pattern.length]];
      self.tone(note, 0.42, 'triangle', 0.028);
      if (self.musicStep % 4 === 0) self.tone(note / 2, 0.9, 'sine', 0.035);
      self.musicStep++;
    }, 340);
  },

  stopMusic: function () {
    if (this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; }
  }
};
