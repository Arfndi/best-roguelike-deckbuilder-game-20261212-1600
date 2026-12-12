'use strict';
/* Zephyr Ledger — the card pool.
   Each card is plain data: cost, type, rarity, targeting and an fx bag
   that combat.js interprets. The `up` bag overrides fx fields when the
   card is upgraded at a rest site or by an event. Card text is written
   out in full (not generated) so it always reads like a real card. */
var ZL = window.ZL || {};

/* fx vocabulary:
   dmg        damage per hit          hits      number of hits
   block      block gained            draw      cards drawn
   energy     energy gained           poison    poison stacks applied
   burn       burn stacks applied     vuln      vulnerable turns
   weak       weak turns              str       strength gained
   dex        dexterity gained        heal      HP restored
   gold       gold plundered          selfDmg   HP lost by the player
   exhaust    card exhausts itself    power     persistent power id
   discardDraw discard hand, redraw   allBlock  block + hit all foes */
ZL.CARDS = [
  /* ---- starter cards ---- */
  { id: 'cutlass', name: 'Cutlass Slash', cost: 1, type: 'attack', rarity: 'starter', target: 'enemy', icon: 'sword',
    text: 'Deal 6 damage.', upText: 'Deal 9 damage.', fx: { dmg: 6 }, up: { dmg: 9 } },
  { id: 'brace', name: 'Brace the Rigging', cost: 1, type: 'skill', rarity: 'starter', target: 'self', icon: 'shield',
    text: 'Gain 5 Block.', upText: 'Gain 8 Block.', fx: { block: 5 }, up: { block: 8 } },
  { id: 'chart', name: 'Chart the Gusts', cost: 1, type: 'skill', rarity: 'starter', target: 'self', icon: 'compass',
    text: 'Draw 2 cards.', upText: 'Draw 3 cards.', fx: { draw: 2 }, up: { draw: 3 } },

  /* ---- common attacks ---- */
  { id: 'gust', name: 'Gust Jab', cost: 0, type: 'attack', rarity: 'common', target: 'enemy', icon: 'wind',
    text: 'Deal 4 damage.', upText: 'Deal 6 damage.', fx: { dmg: 4 }, up: { dmg: 6 } },
  { id: 'twin', name: 'Twin Rigging Knives', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', icon: 'knives',
    text: 'Deal 4 damage twice.', upText: 'Deal 6 damage twice.', fx: { dmg: 4, hits: 2 }, up: { dmg: 6 } },
  { id: 'broadside', name: 'Broadside', cost: 2, type: 'attack', rarity: 'common', target: 'all', icon: 'cannon',
    text: 'Deal 8 damage to ALL enemies.', upText: 'Deal 11 damage to ALL enemies.', fx: { dmg: 8 }, up: { dmg: 11 } },
  { id: 'venom', name: 'Venom Dart', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', icon: 'dart',
    text: 'Deal 3 damage. Apply 3 Poison.', upText: 'Deal 5 damage. Apply 5 Poison.', fx: { dmg: 3, poison: 3 }, up: { dmg: 5, poison: 5 } },
  { id: 'ember', name: 'Ember Flask', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', icon: 'flask',
    text: 'Deal 5 damage. Apply 2 Burn.', upText: 'Deal 7 damage. Apply 4 Burn.', fx: { dmg: 5, burn: 2 }, up: { dmg: 7, burn: 4 } },
  { id: 'plunder', name: 'Plunder', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', icon: 'coin',
    text: 'Deal 7 damage. Gain 8 Gold.', upText: 'Deal 10 damage. Gain 14 Gold.', fx: { dmg: 7, gold: 8 }, up: { dmg: 10, gold: 14 } },
  { id: 'feint', name: 'Feint and Riposte', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', icon: 'sword',
    text: 'Deal 5 damage. Gain 4 Block.', upText: 'Deal 7 damage. Gain 6 Block.', fx: { dmg: 5, block: 4 }, up: { dmg: 7, block: 6 } },
  { id: 'expose', name: 'Expose the Hull', cost: 1, type: 'attack', rarity: 'common', target: 'enemy', icon: 'target',
    text: 'Deal 4 damage. Apply 2 Vulnerable.', upText: 'Deal 6 damage. Apply 3 Vulnerable.', fx: { dmg: 4, vuln: 2 }, up: { dmg: 6, vuln: 3 } },

  /* ---- common skills ---- */
  { id: 'sails', name: 'Full Sails', cost: 0, type: 'skill', rarity: 'common', target: 'self', icon: 'sail',
    text: 'Gain 1 Energy. Exhaust.', upText: 'Gain 2 Energy. Exhaust.', fx: { energy: 1, exhaust: true }, up: { energy: 2 } },
  { id: 'hull', name: 'Reinforced Hull', cost: 2, type: 'skill', rarity: 'common', target: 'self', icon: 'hull',
    text: 'Gain 12 Block.', upText: 'Gain 16 Block.', fx: { block: 12 }, up: { block: 16 } },
  { id: 'fog', name: 'Fog Bank', cost: 1, type: 'skill', rarity: 'common', target: 'all', icon: 'fog',
    text: 'Apply 2 Weak to ALL enemies.', upText: 'Apply 3 Weak to ALL enemies.', fx: { weak: 2 }, up: { weak: 3 } },
  { id: 'rum', name: 'Captain\u2019s Rum', cost: 1, type: 'skill', rarity: 'common', target: 'self', icon: 'rum',
    text: 'Heal 6 HP. Exhaust.', upText: 'Heal 10 HP. Exhaust.', fx: { heal: 6, exhaust: true }, up: { heal: 10 } },
  { id: 'scout', name: 'Crow\u2019s Nest Scout', cost: 1, type: 'skill', rarity: 'common', target: 'self', icon: 'scope',
    text: 'Draw 1 card. Gain 4 Block.', upText: 'Draw 2 cards. Gain 5 Block.', fx: { draw: 1, block: 4 }, up: { draw: 2, block: 5 } },
  { id: 'ballast', name: 'Drop Ballast', cost: 0, type: 'skill', rarity: 'common', target: 'self', icon: 'weight',
    text: 'Gain 3 Block. Draw 1 card.', upText: 'Gain 5 Block. Draw 1 card.', fx: { block: 3, draw: 1 }, up: { block: 5 } },

  /* ---- uncommon ---- */
  { id: 'harpoon', name: 'Harpoon Volley', cost: 2, type: 'attack', rarity: 'uncommon', target: 'enemy', icon: 'harpoon',
    text: 'Deal 5 damage 3 times.', upText: 'Deal 7 damage 3 times.', fx: { dmg: 5, hits: 3 }, up: { dmg: 7 } },
  { id: 'cyclone', name: 'Cyclone Sweep', cost: 2, type: 'attack', rarity: 'uncommon', target: 'all', icon: 'cyclone',
    text: 'Deal 7 damage to ALL. Apply 1 Vulnerable to ALL.', upText: 'Deal 10 damage to ALL. Apply 2 Vulnerable to ALL.',
    fx: { dmg: 7, vuln: 1 }, up: { dmg: 10, vuln: 2 } },
  { id: 'keelhaul', name: 'Keelhaul', cost: 2, type: 'attack', rarity: 'uncommon', target: 'enemy', icon: 'anchor',
    text: 'Deal 16 damage.', upText: 'Deal 22 damage.', fx: { dmg: 16 }, up: { dmg: 22 } },
  { id: 'toxcloud', name: 'Toxic Cloud', cost: 2, type: 'skill', rarity: 'uncommon', target: 'all', icon: 'cloud',
    text: 'Apply 5 Poison to ALL enemies.', upText: 'Apply 8 Poison to ALL enemies.', fx: { poison: 5 }, up: { poison: 8 } },
  { id: 'wildfire', name: 'Wildfire Rig', cost: 2, type: 'attack', rarity: 'uncommon', target: 'all', icon: 'flame',
    text: 'Deal 6 damage to ALL. Apply 3 Burn to ALL.', upText: 'Deal 8 damage to ALL. Apply 5 Burn to ALL.',
    fx: { dmg: 6, burn: 3 }, up: { dmg: 8, burn: 5 } },
  { id: 'tailwind', name: 'Tailwind', cost: 1, type: 'skill', rarity: 'uncommon', target: 'self', icon: 'wind',
    text: 'Gain 1 Energy. Draw 2 cards. Exhaust.', upText: 'Gain 1 Energy. Draw 3 cards. Exhaust.',
    fx: { energy: 1, draw: 2, exhaust: true }, up: { draw: 3 } },
  { id: 'bulwark', name: 'Aegis Bulwark', cost: 2, type: 'skill', rarity: 'uncommon', target: 'self', icon: 'shield',
    text: 'Gain 10 Block. Gain 1 Dexterity.', upText: 'Gain 13 Block. Gain 2 Dexterity.', fx: { block: 10, dex: 1 }, up: { block: 13, dex: 2 } },
  { id: 'whetstone', name: 'Whetstone Ritual', cost: 1, type: 'skill', rarity: 'uncommon', target: 'self', icon: 'stone',
    text: 'Gain 2 Strength.', upText: 'Gain 3 Strength.', fx: { str: 2 }, up: { str: 3 } },
  { id: 'bloodprice', name: 'Blood Price', cost: 0, type: 'skill', rarity: 'uncommon', target: 'self', icon: 'drop',
    text: 'Lose 3 HP. Gain 2 Energy. Draw 1 card.', upText: 'Lose 3 HP. Gain 2 Energy. Draw 2 cards.',
    fx: { selfDmg: 3, energy: 2, draw: 1 }, up: { draw: 2 } },
  { id: 'reshuffle', name: 'New Heading', cost: 1, type: 'skill', rarity: 'uncommon', target: 'self', icon: 'compass',
    text: 'Discard your hand. Draw that many cards + 1.', upText: 'Discard your hand. Draw that many cards + 2.',
    fx: { discardDraw: 1 }, up: { discardDraw: 2 } },
  { id: 'boarding', name: 'Boarding Party', cost: 2, type: 'attack', rarity: 'uncommon', target: 'enemy', icon: 'rope',
    text: 'Deal 9 damage. Draw 2 cards.', upText: 'Deal 12 damage. Draw 2 cards.', fx: { dmg: 9, draw: 2 }, up: { dmg: 12 } },
  { id: 'siphon', name: 'Siphon Sails', cost: 1, type: 'attack', rarity: 'uncommon', target: 'enemy', icon: 'siphon',
    text: 'Deal 6 damage. Heal 4 HP.', upText: 'Deal 9 damage. Heal 6 HP.', fx: { dmg: 6, heal: 4 }, up: { dmg: 9, heal: 6 } },

  /* ---- powers ---- */
  { id: 'stormheart', name: 'Stormheart Engine', cost: 2, type: 'power', rarity: 'uncommon', target: 'self', icon: 'engine',
    text: 'At the start of your turn, gain 1 Energy.', upText: 'At the start of your turn, gain 1 Energy. Draw 1 extra card.',
    fx: { power: 'stormheart' }, up: { power: 'stormheartPlus' } },
  { id: 'plating', name: 'Living Plating', cost: 1, type: 'power', rarity: 'uncommon', target: 'self', icon: 'plate',
    text: 'At the start of your turn, gain 4 Block.', upText: 'At the start of your turn, gain 6 Block.',
    fx: { power: 'plating' }, up: { power: 'platingPlus' } },
  { id: 'fury', name: 'Gale Fury', cost: 1, type: 'power', rarity: 'rare', target: 'self', icon: 'cyclone',
    text: 'Gain 1 Strength at the start of each turn.', upText: 'Gain 2 Strength at the start of each turn.',
    fx: { power: 'fury' }, up: { power: 'furyPlus' } },
  { id: 'venomveil', name: 'Venom Veil', cost: 1, type: 'power', rarity: 'rare', target: 'self', icon: 'cloud',
    text: 'Apply 2 Poison to ALL enemies each turn.', upText: 'Apply 3 Poison to ALL enemies each turn.',
    fx: { power: 'venomveil' }, up: { power: 'venomveilPlus' } },

  /* ---- rare ---- */
  { id: 'skyfall', name: 'Skyfall Salvo', cost: 3, type: 'attack', rarity: 'rare', target: 'all', icon: 'meteor',
    text: 'Deal 18 damage to ALL enemies.', upText: 'Deal 24 damage to ALL enemies.', fx: { dmg: 18 }, up: { dmg: 24 } },
  { id: 'executioner', name: 'Executioner\u2019s Arc', cost: 2, type: 'attack', rarity: 'rare', target: 'enemy', icon: 'axe',
    text: 'Deal 12 damage. If the enemy has Poison or Burn, deal 12 more.', upText: 'Deal 16 damage. If the enemy has Poison or Burn, deal 16 more.',
    fx: { dmg: 12, bonusStatus: 12 }, up: { dmg: 16, bonusStatus: 16 } },
  { id: 'admiral', name: 'Admiral\u2019s Gambit', cost: 0, type: 'skill', rarity: 'rare', target: 'self', icon: 'star',
    text: 'Gain 2 Energy. Draw 2 cards. Exhaust.', upText: 'Gain 2 Energy. Draw 3 cards. Exhaust.',
    fx: { energy: 2, draw: 2, exhaust: true }, up: { draw: 3 } },
  { id: 'ironclad', name: 'Ironclad Skyfort', cost: 3, type: 'skill', rarity: 'rare', target: 'self', icon: 'fort',
    text: 'Gain 24 Block. Gain 2 Dexterity.', upText: 'Gain 30 Block. Gain 3 Dexterity.', fx: { block: 24, dex: 2 }, up: { block: 30, dex: 3 } },
  { id: 'tempest', name: 'Call the Tempest', cost: 2, type: 'attack', rarity: 'rare', target: 'all', icon: 'storm',
    text: 'Deal 4 damage to ALL 3 times. Apply 2 Weak to ALL.', upText: 'Deal 5 damage to ALL 3 times. Apply 3 Weak to ALL.',
    fx: { dmg: 4, hits: 3, weak: 2 }, up: { dmg: 5, weak: 3 } },
  { id: 'phoenix', name: 'Phoenix Ledger', cost: 2, type: 'skill', rarity: 'rare', target: 'self', icon: 'phoenix',
    text: 'Heal 14 HP. Gain 8 Block. Exhaust.', upText: 'Heal 20 HP. Gain 12 Block. Exhaust.',
    fx: { heal: 14, block: 8, exhaust: true }, up: { heal: 20, block: 12 } },
  { id: 'overcharge', name: 'Overcharge Cannons', cost: 1, type: 'skill', rarity: 'rare', target: 'self', icon: 'cannon',
    text: 'Gain 3 Strength. Lose 4 HP.', upText: 'Gain 4 Strength. Lose 4 HP.', fx: { str: 3, selfDmg: 4 }, up: { str: 4 } }
];

ZL.cardById = function (id) {
  for (var i = 0; i < ZL.CARDS.length; i++) {
    if (ZL.CARDS[i].id === id) return ZL.CARDS[i];
  }
  return null;
};

/* A deck instance: definition id + upgrade flag + unique serial. */
ZL.makeCardInstance = function (id, upgraded, serial) {
  return { id: id, upgraded: !!upgraded, serial: serial };
};

ZL.cardDef = function (instance) { return ZL.cardById(instance.id); };

ZL.cardName = function (instance) {
  var def = ZL.cardDef(instance);
  return def.name + (instance.upgraded ? '+' : '');
};

ZL.cardText = function (instance) {
  var def = ZL.cardDef(instance);
  return instance.upgraded && def.upText ? def.upText : def.text;
};

/* Effective fx for an instance (base merged with upgrade overrides). */
ZL.cardFx = function (instance) {
  var def = ZL.cardDef(instance);
  var fx = {};
  var key;
  for (key in def.fx) fx[key] = def.fx[key];
  if (instance.upgraded && def.up) {
    for (key in def.up) fx[key] = def.up[key];
  }
  return fx;
};

/* The 10-card starting deck: 4 strikes, 4 guards, 2 charting tools. */
ZL.startingDeck = function (nextSerial) {
  var ids = ['cutlass', 'cutlass', 'cutlass', 'cutlass',
             'brace', 'brace', 'brace', 'brace',
             'chart', 'gust'];
  return ids.map(function (id) { return ZL.makeCardInstance(id, false, nextSerial()); });
};

/* Roll one reward card: rarity odds shift for elites and the boss. */
ZL.rollRewardCard = function (rng, quality) {
  var table = quality === 'elite'
    ? [{ value: 'common', weight: 35 }, { value: 'uncommon', weight: 45 }, { value: 'rare', weight: 20 }]
    : quality === 'boss'
      ? [{ value: 'uncommon', weight: 40 }, { value: 'rare', weight: 60 }]
      : [{ value: 'common', weight: 62 }, { value: 'uncommon', weight: 30 }, { value: 'rare', weight: 8 }];
  var rarity = rng.weighted(table);
  var pool = ZL.CARDS.filter(function (c) { return c.rarity === rarity; });
  return rng.pick(pool).id;
};

/* Three distinct reward choices (choose 1, or skip for gold). */
ZL.rollRewardChoices = function (rng, quality) {
  var chosen = [];
  var guard = 0;
  while (chosen.length < 3 && guard++ < 60) {
    var id = ZL.rollRewardCard(rng, quality);
    if (chosen.indexOf(id) === -1) chosen.push(id);
  }
  while (chosen.length < 3) chosen.push('cutlass');
  return chosen;
};

ZL.rarityColor = function (rarity) {
  if (rarity === 'rare') return '#f2b63c';
  if (rarity === 'uncommon') return '#57c7e3';
  if (rarity === 'starter') return '#b8c4d4';
  return '#e8e2d0';
};

ZL.typeColor = function (type) {
  if (type === 'attack') return '#c0392b';
  if (type === 'power') return '#7d3c98';
  return '#2471a3';
};
