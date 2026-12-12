'use strict';
/* Zephyr Ledger — relics (passive treasures) and potions.
   Relics hook into combat events by id; combat.js checks the player's
   relic list at the right moments (turn start, fight start, victory). */
var ZL = window.ZL || {};

ZL.RELICS = [
  { id: 'brass-compass', name: 'Brass Compass', icon: 'compass', color: '#b7950b',
    text: 'Draw 1 extra card on the first turn of each fight.' },
  { id: 'storm-lantern', name: 'Storm Lantern', icon: 'lantern', color: '#f39c12',
    text: 'Gain 1 extra Energy on the first turn of each fight.' },
  { id: 'iron-keel', name: 'Iron Keel', icon: 'anchor', color: '#5d6d7e',
    text: 'Start each fight with 8 Block.' },
  { id: 'gilded-ledger', name: 'Gilded Ledger', icon: 'book', color: '#d4ac0d',
    text: 'Gain 25% more Gold from fights and chests.' },
  { id: 'venom-vial', name: 'Venom Vial', icon: 'flask', color: '#27ae60',
    text: 'Your Poison applies 1 extra stack.' },
  { id: 'ember-heart', name: 'Ember Heart', icon: 'heart', color: '#e74c3c',
    text: 'Heal 4 HP after every fight.' },
  { id: 'captains-coat', name: 'Captain\u2019s Coat', icon: 'coat', color: '#7d3c98',
    text: 'Start each fight with 1 Dexterity.' },
  { id: 'whetstone-wheel', name: 'Whetstone Wheel', icon: 'stone', color: '#a93226',
    text: 'Start each fight with 1 Strength.' },
  { id: 'feather-boots', name: 'Feather Boots', icon: 'boot', color: '#48c9b0',
    text: 'The first card you play each fight costs 0.' },
  { id: 'phoenix-feather', name: 'Phoenix Feather', icon: 'phoenix', color: '#e67e22',
    text: 'Once per run, survive a killing blow at 12 HP.' },
  { id: 'bottomless-flask', name: 'Bottomless Flask', icon: 'rum', color: '#2471a3',
    text: 'Potions you drink also heal 5 HP.' },
  { id: 'cartographers-eye', name: 'Cartographer\u2019s Eye', icon: 'eye', color: '#148f77',
    text: 'Card rewards offer 4 choices instead of 3.' },
  { id: 'anchor-charm', name: 'Anchor Charm', icon: 'anchor', color: '#2e86c1',
    text: 'Rest sites heal 12 extra HP.' },
  { id: 'thunder-coil', name: 'Thunder Coil', icon: 'bolt', color: '#f1c40f',
    text: 'At the start of your turn, deal 3 damage to ALL enemies.' }
];

ZL.relicById = function (id) {
  for (var i = 0; i < ZL.RELICS.length; i++) {
    if (ZL.RELICS[i].id === id) return ZL.RELICS[i];
  }
  return null;
};

ZL.hasRelic = function (run, id) { return run.relics.indexOf(id) !== -1; };

/* A random relic the player does not already own (null if complete). */
ZL.rollRelic = function (rng, owned) {
  var pool = ZL.RELICS.filter(function (r) { return owned.indexOf(r.id) === -1; });
  if (!pool.length) return null;
  return rng.pick(pool).id;
};

ZL.POTIONS = [
  { id: 'fire', name: 'Fire Flask', icon: 'flame', color: '#e74c3c',
    text: 'Deal 20 damage to an enemy.' },
  { id: 'block', name: 'Aegis Draught', icon: 'shield', color: '#2471a3',
    text: 'Gain 12 Block.' },
  { id: 'energy', name: 'Zephyr Tonic', icon: 'bolt', color: '#f1c40f',
    text: 'Gain 2 Energy.' },
  { id: 'strength', name: 'Giant\u2019s Rum', icon: 'rum', color: '#a93226',
    text: 'Gain 2 Strength.' },
  { id: 'heal', name: 'Phoenix Cordial', icon: 'heart', color: '#e84393',
    text: 'Heal 12 HP.' }
];

ZL.potionById = function (id) {
  for (var i = 0; i < ZL.POTIONS.length; i++) {
    if (ZL.POTIONS[i].id === id) return ZL.POTIONS[i];
  }
  return null;
};

ZL.rollPotion = function (rng) { return rng.pick(ZL.POTIONS).id; };
