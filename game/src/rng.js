'use strict';
/* Zephyr Ledger — deterministic seeded random number generation.
   Every run is reproducible from its seed string: the same seed always
   charts the same archipelago, deals the same opening hand and offers
   the same card rewards. Screenshot staging and the self-test lean on
   this determinism. */
var ZL = window.ZL || {};

/* Turn any seed string into a 32-bit integer (xmur3-style hash). */
ZL.hashSeed = function (text) {
  var h = 1779033703 ^ text.length;
  for (var i = 0; i < text.length; i++) {
    h = Math.imul(h ^ text.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
};

/* mulberry32: tiny, fast, good-enough distribution for a card game. */
ZL.makeRng = function (seedText) {
  var state = ZL.hashSeed(String(seedText));
  function next() {
    state = (state + 0x6d2b79f5) | 0;
    var t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  return {
    next: next,
    range: function (lo, hi) { return lo + Math.floor(next() * (hi - lo + 1)); },
    pick: function (list) { return list[Math.floor(next() * list.length)]; },
    chance: function (p) { return next() < p; },
    shuffle: function (list) {
      var a = list.slice();
      for (var i = a.length - 1; i > 0; i--) {
        var j = Math.floor(next() * (i + 1));
        var tmp = a[i]; a[i] = a[j]; a[j] = tmp;
      }
      return a;
    },
    weighted: function (entries) {
      var total = 0, i;
      for (i = 0; i < entries.length; i++) total += entries[i].weight;
      var roll = next() * total;
      for (i = 0; i < entries.length; i++) {
        roll -= entries[i].weight;
        if (roll <= 0) return entries[i].value;
      }
      return entries[entries.length - 1].value;
    }
  };
};

/* A friendly random seed word for fresh runs, e.g. "gale-4821". */
ZL.randomSeedWord = function () {
  var words = ['gale', 'zephyr', 'cumulus', 'ballast', 'rigging', 'harbor',
    'tempest', 'lantern', 'compass', 'squall', 'meridian', 'balloon'];
  var word = words[Math.floor(Math.random() * words.length)];
  return word + '-' + Math.floor(1000 + Math.random() * 9000);
};

ZL.clamp = function (value, lo, hi) {
  return value < lo ? lo : (value > hi ? hi : value);
};

ZL.formatClock = function (totalSeconds) {
  var s = Math.max(0, Math.floor(totalSeconds));
  var m = Math.floor(s / 60);
  var rest = s % 60;
  return m + ':' + (rest < 10 ? '0' : '') + rest;
};
