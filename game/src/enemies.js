'use strict';
/* Zephyr Ledger — sky-beasts, rogue crews and the Storm Admiral.
   Each enemy declares a move pattern; combat.js asks for the next
   intent so the player always sees what is coming (attack / block /
   buff / debuff) before committing cards. */
var ZL = window.ZL || {};

/* shape drives the canvas drawing in render.js; hue tints the body. */
ZL.ENEMIES = {
  gull:      { name: 'Cutlass Gull',        hp: 22, shape: 'gull',    hue: '#e8eef2', accent: '#e67e22', tier: 1 },
  imp:       { name: 'Balloon Imp',         hp: 20, shape: 'imp',     hue: '#f39c7a', accent: '#922b21', tier: 1 },
  bat:       { name: 'Sailcloth Bat',       hp: 26, shape: 'bat',     hue: '#8e7cc3', accent: '#4a235a', tier: 1 },
  corsair:   { name: 'Rogue Corsair',       hp: 34, shape: 'corsair', hue: '#5d8aa8', accent: '#f2b63c', tier: 1 },
  jelly:     { name: 'Drift Jelly',         hp: 30, shape: 'jelly',   hue: '#f5a3c7', accent: '#a93272', tier: 2 },
  golem:     { name: 'Ballast Golem',       hp: 52, shape: 'golem',   hue: '#95a5a6', accent: '#2e4053', tier: 2 },
  harpy:     { name: 'Harpy Chart-Thief',   hp: 38, shape: 'harpy',   hue: '#82e0aa', accent: '#1e8449', tier: 2 },
  wyvern:    { name: 'Cinder Wyvern',       hp: 48, shape: 'wyvern',  hue: '#e74c3c', accent: '#7b241c', tier: 2 },
  kraken:    { name: 'Sky Kraken',          hp: 78, shape: 'kraken',  hue: '#48c9b0', accent: '#117a65', tier: 3, elite: true },
  dreadnought:{ name: 'Dreadnought Hulk',   hp: 92, shape: 'ship',    hue: '#7f8c8d', accent: '#c0392b', tier: 3, elite: true },
  admiral:   { name: 'Admiral Vex, Storm Tyrant', hp: 165, shape: 'admiral', hue: '#2e4053', accent: '#f2b63c', tier: 4, boss: true }
};

/* Move tables. kind: attack | attackMulti | block | buff | debuff | heal.
   `scale` is added per act-floor band so late fights bite harder. */
ZL.ENEMY_MOVES = {
  gull: [
    { kind: 'attack', dmg: 6, label: 'Peck' },
    { kind: 'attack', dmg: 6, label: 'Peck' },
    { kind: 'buff', str: 2, label: 'Screech' }
  ],
  imp: [
    { kind: 'attack', dmg: 5, label: 'Pop Shot' },
    { kind: 'debuff', weak: 1, label: 'Giggles' },
    { kind: 'attack', dmg: 7, label: 'Pin Drop' }
  ],
  bat: [
    { kind: 'attackMulti', dmg: 3, hits: 2, label: 'Wing Slaps' },
    { kind: 'attack', dmg: 8, label: 'Dive' },
    { kind: 'block', block: 7, label: 'Fold Wings' }
  ],
  corsair: [
    { kind: 'attack', dmg: 8, label: 'Cutlass' },
    { kind: 'block', block: 8, label: 'Guard' },
    { kind: 'attack', dmg: 11, label: 'Lunge' }
  ],
  jelly: [
    { kind: 'debuff', poison: 3, label: 'Sting' },
    { kind: 'attack', dmg: 7, label: 'Pulse' },
    { kind: 'heal', heal: 8, label: 'Regrow' }
  ],
  golem: [
    { kind: 'block', block: 14, label: 'Harden' },
    { kind: 'attack', dmg: 14, label: 'Slam' },
    { kind: 'buff', str: 3, label: 'Grind' }
  ],
  harpy: [
    { kind: 'attackMulti', dmg: 4, hits: 2, label: 'Talons' },
    { kind: 'debuff', vuln: 2, label: 'Shriek' },
    { kind: 'attack', dmg: 10, label: 'Snatch' }
  ],
  wyvern: [
    { kind: 'debuff', burn: 3, label: 'Cinder Breath' },
    { kind: 'attack', dmg: 13, label: 'Bite' },
    { kind: 'attackMulti', dmg: 5, hits: 2, label: 'Tail Lash' }
  ],
  kraken: [
    { kind: 'attackMulti', dmg: 5, hits: 3, label: 'Tentacles' },
    { kind: 'debuff', weak: 2, vuln: 1, label: 'Ink Squall' },
    { kind: 'attack', dmg: 18, label: 'Crush' },
    { kind: 'block', block: 16, label: 'Submerge' }
  ],
  dreadnought: [
    { kind: 'attack', dmg: 16, label: 'Main Battery' },
    { kind: 'block', block: 18, label: 'Iron Shutters' },
    { kind: 'attackMulti', dmg: 6, hits: 3, label: 'Deck Guns' },
    { kind: 'buff', str: 3, label: 'Overpressure' }
  ],
  admiral: [
    { kind: 'attack', dmg: 15, label: 'Storm Sabre' },
    { kind: 'debuff', weak: 2, vuln: 2, label: 'Tyrant\u2019s Decree' },
    { kind: 'attackMulti', dmg: 6, hits: 3, label: 'Tempest Barrage' },
    { kind: 'block', block: 20, label: 'Aegis of Gales' },
    { kind: 'buff', str: 3, label: 'Rally the Fleet' },
    { kind: 'attack', dmg: 24, label: 'Keelbreaker' }
  ]
};

/* Encounter recipes by node kind and floor band. */
ZL.rollEncounter = function (rng, nodeKind, floor) {
  if (nodeKind === 'boss') return ['admiral'];
  if (nodeKind === 'elite') return [rng.pick(['kraken', 'dreadnought'])];
  var early = [['gull'], ['imp', 'gull'], ['bat'], ['corsair'], ['gull', 'gull'], ['imp', 'bat']];
  var mid = [['corsair', 'imp'], ['jelly'], ['bat', 'bat'], ['harpy'], ['golem'], ['corsair', 'gull'], ['jelly', 'imp']];
  var late = [['wyvern'], ['golem', 'harpy'], ['harpy', 'corsair'], ['jelly', 'jelly'], ['wyvern', 'bat'], ['golem', 'jelly']];
  var table = floor <= 4 ? early : (floor <= 9 ? mid : late);
  return rng.pick(table).slice();
};

/* Instantiate a combat enemy with scaled HP and a fresh status bag. */
ZL.makeEnemy = function (id, rng, floor) {
  var def = ZL.ENEMIES[id];
  var bonus = def.boss ? 0 : Math.floor(floor * (def.elite ? 1.2 : 0.9));
  var hp = def.hp + bonus + rng.range(0, 4);
  return {
    id: id, name: def.name, shape: def.shape, hue: def.hue, accent: def.accent,
    hp: hp, maxHp: hp, block: 0,
    status: { poison: 0, burn: 0, vuln: 0, weak: 0, str: 0 },
    moveIndex: rng.range(0, ZL.ENEMY_MOVES[id].length - 1),
    intent: null, flash: 0, bobSeed: rng.next() * Math.PI * 2,
    elite: !!def.elite, boss: !!def.boss
  };
};

/* Pick (and store) the enemy's next intent. Avoids repeating a pure
   block/buff move three times running so fights keep pressure. */
ZL.rollIntent = function (enemy, rng, floor) {
  var moves = ZL.ENEMY_MOVES[enemy.id];
  var move = moves[enemy.moveIndex % moves.length];
  enemy.moveIndex++;
  var scaled = {};
  var key;
  for (key in move) scaled[key] = move[key];
  if (scaled.dmg) scaled.dmg += Math.floor(floor / 5) + (enemy.boss ? 1 : 0);
  enemy.intent = scaled;
  return scaled;
};

/* Human-readable intent for the bubble above the enemy. */
ZL.intentText = function (enemy) {
  var m = enemy.intent;
  if (!m) return '';
  var str = enemy.status.str || 0;
  if (m.kind === 'attack') return '\u2694 ' + (m.dmg + str);
  if (m.kind === 'attackMulti') return '\u2694 ' + (m.dmg + str) + '\u00d7' + m.hits;
  if (m.kind === 'block') return '\u26e8 ' + m.block;
  if (m.kind === 'buff') return '\u2191 STR +' + (m.str || 0);
  if (m.kind === 'heal') return '\u271a +' + m.heal;
  var bits = [];
  if (m.poison) bits.push('Poison ' + m.poison);
  if (m.burn) bits.push('Burn ' + m.burn);
  if (m.weak) bits.push('Weak ' + m.weak);
  if (m.vuln) bits.push('Vuln ' + m.vuln);
  return '\u2620 ' + bits.join(' ');
};

ZL.intentColor = function (enemy) {
  var kind = enemy.intent ? enemy.intent.kind : '';
  if (kind === 'attack' || kind === 'attackMulti') return '#c0392b';
  if (kind === 'block') return '#2471a3';
  if (kind === 'buff') return '#b7950b';
  if (kind === 'heal') return '#1e8449';
  return '#7d3c98';
};
