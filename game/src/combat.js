'use strict';
/* Zephyr Ledger — run state and combat rules.
   This file is deliberately free of drawing code: main.js owns input
   and screens, render.js owns pixels, and everything here can be
   exercised headlessly by the ?test=1 self-test. */
var ZL = window.ZL || {};

ZL.PLAYER_MAX_HP = 72;
ZL.BASE_ENERGY = 3;
ZL.HAND_SIZE = 5;
ZL.MAX_POTIONS = 3;

/* ---------- run lifecycle ---------- */

ZL.newRun = function (seedText) {
  var rng = ZL.makeRng(seedText);
  var serial = 1;
  var run = {
    seed: seedText,
    rng: rng,
    nextSerial: function () { return serial++; },
    hp: ZL.PLAYER_MAX_HP, maxHp: ZL.PLAYER_MAX_HP,
    gold: 99,
    deck: null,
    relics: ['brass-compass'],
    potions: ['fire'],
    map: ZL.generateMap(rng),
    currentNodeId: null,
    pathTaken: [],
    floor: 0,
    startedAt: Date.now(),
    elapsedBefore: 0,
    stats: { damageDealt: 0, cardsPlayed: 0, fightsWon: 0, goldEarned: 0, elitesSlain: 0 },
    phoenixUsed: false,
    screen: 'title',
    combat: null,
    reward: null,
    shop: null,
    event: null,
    message: ''
  };
  run.deck = ZL.startingDeck(run.nextSerial);
  return run;
};

ZL.runElapsed = function (run) {
  return run.elapsedBefore + (Date.now() - run.startedAt) / 1000;
};

ZL.gainGold = function (run, amount) {
  var total = amount;
  if (ZL.hasRelic(run, 'gilded-ledger')) total = Math.floor(amount * 1.25);
  run.gold += total;
  run.stats.goldEarned += total;
  return total;
};

ZL.healPlayer = function (run, amount) {
  var before = run.hp;
  run.hp = Math.min(run.maxHp, run.hp + amount);
  return run.hp - before;
};

/* ---------- damage math (shared by cards, enemies, tests) ---------- */

/* Attack damage after strength, weak (-25%) and vulnerable (+50%). */
ZL.attackDamage = function (base, attackerStatus, defenderStatus) {
  var dmg = base + (attackerStatus.str || 0);
  if (attackerStatus.weak > 0) dmg = Math.floor(dmg * 0.75);
  if (defenderStatus.vuln > 0) dmg = Math.floor(dmg * 1.5);
  return Math.max(0, dmg);
};

/* Apply raw damage through block. Returns HP actually lost. */
ZL.dealThroughBlock = function (target, amount) {
  var blocked = Math.min(target.block || 0, amount);
  target.block = (target.block || 0) - blocked;
  var lost = amount - blocked;
  target.hp -= lost;
  return lost;
};

/* ---------- combat setup ---------- */

ZL.startCombat = function (run, node) {
  var ids = ZL.rollEncounter(run.rng, node.kind, node.floor);
  var combat = {
    nodeKind: node.kind,
    floor: node.floor,
    enemies: ids.map(function (id) { return ZL.makeEnemy(id, run.rng, node.floor); }),
    drawPile: run.rng.shuffle(run.deck),
    hand: [], discardPile: [], exhaustPile: [], powers: [],
    energy: ZL.BASE_ENERGY, maxEnergy: ZL.BASE_ENERGY,
    block: 0, turn: 0, over: false, won: false,
    playerStatus: { str: 0, dex: 0, vuln: 0, weak: 0, poison: 0, burn: 0 },
    firstCardFree: ZL.hasRelic(run, 'feather-boots'),
    log: []
  };
  if (ZL.hasRelic(run, 'iron-keel')) combat.block += 8;
  if (ZL.hasRelic(run, 'captains-coat')) combat.playerStatus.dex += 1;
  if (ZL.hasRelic(run, 'whetstone-wheel')) combat.playerStatus.str += 1;
  run.combat = combat;
  combat.enemies.forEach(function (e) { ZL.rollIntent(e, run.rng, node.floor); });
  ZL.beginPlayerTurn(run, true);
  return combat;
};

ZL.combatLog = function (combat, text) {
  combat.log.push(text);
  if (combat.log.length > 6) combat.log.shift();
};

ZL.drawCards = function (run, count) {
  var combat = run.combat;
  for (var i = 0; i < count; i++) {
    if (combat.hand.length >= 10) return;
    if (!combat.drawPile.length) {
      if (!combat.discardPile.length) return;
      combat.drawPile = run.rng.shuffle(combat.discardPile);
      combat.discardPile = [];
      ZL.combatLog(combat, 'Discard shuffled into deck.');
    }
    combat.hand.push(combat.drawPile.pop());
  }
};

ZL.beginPlayerTurn = function (run, firstTurn) {
  var combat = run.combat;
  combat.turn++;
  combat.block = firstTurn ? combat.block : 0;
  combat.energy = combat.maxEnergy;
  if (firstTurn && ZL.hasRelic(run, 'storm-lantern')) combat.energy += 1;
  /* Powers tick at turn start. */
  combat.powers.forEach(function (power) {
    if (power === 'stormheart' || power === 'stormheartPlus') combat.energy += 1;
    if (power === 'plating') combat.block += 4 + combat.playerStatus.dex;
    if (power === 'platingPlus') combat.block += 6 + combat.playerStatus.dex;
    if (power === 'fury') combat.playerStatus.str += 1;
    if (power === 'furyPlus') combat.playerStatus.str += 2;
    if (power === 'venomveil' || power === 'venomveilPlus') {
      var stacks = power === 'venomveilPlus' ? 3 : 2;
      combat.enemies.forEach(function (e) { if (e.hp > 0) e.status.poison += stacks; });
    }
  });
  if (ZL.hasRelic(run, 'thunder-coil') && !firstTurn) {
    combat.enemies.forEach(function (e) {
      if (e.hp > 0) { ZL.dealThroughBlock(e, 3); run.stats.damageDealt += 3; }
    });
  }
  var draw = ZL.HAND_SIZE;
  if (firstTurn && ZL.hasRelic(run, 'brass-compass')) draw += 1;
  if (combat.powers.indexOf('stormheartPlus') !== -1) draw += 1;
  ZL.drawCards(run, draw);
  ZL.checkCombatEnd(run);
};

/* Poison/burn tick at the start of the afflicted side's turn and
   decay by 1; vulnerable/weak count down at end of that side's turn. */
ZL.tickDamageOverTime = function (target, label, combat) {
  var total = 0;
  if (target.status.poison > 0) {
    total += target.status.poison;
    target.hp -= target.status.poison;
    target.status.poison--;
    if (combat) ZL.combatLog(combat, label + ' takes poison damage.');
  }
  if (target.status.burn > 0) {
    total += target.status.burn;
    target.hp -= target.status.burn;
    target.status.burn--;
    if (combat) ZL.combatLog(combat, label + ' burns.');
  }
  return total;
};

ZL.decayTurnStatuses = function (status) {
  if (status.vuln > 0) status.vuln--;
  if (status.weak > 0) status.weak--;
};

/* ---------- playing cards ---------- */

ZL.cardCost = function (run, instance) {
  var combat = run.combat;
  if (combat && combat.firstCardFree) return 0;
  return ZL.cardDef(instance).cost;
};

ZL.canPlay = function (run, instance) {
  return run.combat && !run.combat.over &&
    ZL.cardCost(run, instance) <= run.combat.energy;
};

/* Play hand[index] at targetEnemy (required for single-target cards).
   Returns a list of effect tags so main.js can pick sounds/particles. */
ZL.playCard = function (run, handIndex, targetEnemy) {
  var combat = run.combat;
  var instance = combat.hand[handIndex];
  if (!instance || !ZL.canPlay(run, instance)) return null;
  var def = ZL.cardDef(instance);
  var fx = ZL.cardFx(instance);
  combat.energy -= ZL.cardCost(run, instance);
  combat.firstCardFree = false;
  combat.hand.splice(handIndex, 1);
  run.stats.cardsPlayed++;
  var tags = ['card'];
  var targets = def.target === 'all'
    ? combat.enemies.filter(function (e) { return e.hp > 0; })
    : (def.target === 'enemy' ? [targetEnemy] : []);

  if (fx.discardDraw) {
    var discarded = combat.hand.length;
    combat.discardPile = combat.discardPile.concat(combat.hand);
    combat.hand = [];
    ZL.drawCards(run, discarded + fx.discardDraw);
  }
  targets.forEach(function (enemy) {
    if (!enemy || enemy.hp <= 0) return;
    if (fx.dmg) {
      var hits = fx.hits || 1;
      for (var h = 0; h < hits; h++) {
        var base = fx.dmg;
        if (fx.bonusStatus && h === 0 && (enemy.status.poison > 0 || enemy.status.burn > 0)) {
          base += fx.bonusStatus;
        }
        var amount = ZL.attackDamage(base, combat.playerStatus, enemy.status);
        var lost = ZL.dealThroughBlock(enemy, amount);
        run.stats.damageDealt += lost;
        enemy.flash = 1;
      }
      tags.push('slash');
    }
    if (fx.poison) {
      enemy.status.poison += fx.poison + (ZL.hasRelic(run, 'venom-vial') ? 1 : 0);
      tags.push('poison');
    }
    if (fx.burn) { enemy.status.burn += fx.burn; tags.push('burn'); }
    if (fx.vuln) enemy.status.vuln += fx.vuln;
    if (fx.weak) enemy.status.weak += fx.weak;
  });
  if (fx.block) { combat.block += fx.block + combat.playerStatus.dex; tags.push('block'); }
  if (fx.str) combat.playerStatus.str += fx.str;
  if (fx.dex) combat.playerStatus.dex += fx.dex;
  if (fx.heal) { ZL.healPlayer(run, fx.heal); tags.push('heal'); }
  if (fx.gold) { ZL.gainGold(run, fx.gold); tags.push('gold'); }
  if (fx.selfDmg) { run.hp -= fx.selfDmg; tags.push('hurt'); }
  if (fx.energy) combat.energy += fx.energy;
  if (fx.power) { combat.powers.push(fx.power); tags.push('power'); }
  if (fx.draw) ZL.drawCards(run, fx.draw);

  if (def.type === 'power' || fx.exhaust) combat.exhaustPile.push(instance);
  else combat.discardPile.push(instance);
  ZL.combatLog(combat, 'Played ' + ZL.cardName(instance) + '.');
  ZL.checkCombatEnd(run);
  return tags;
};

ZL.usePotion = function (run, potionIndex, targetEnemy) {
  var combat = run.combat;
  var id = run.potions[potionIndex];
  if (!id || !combat || combat.over) return null;
  run.potions.splice(potionIndex, 1);
  var tags = ['card'];
  if (id === 'fire' && targetEnemy) {
    run.stats.damageDealt += ZL.dealThroughBlock(targetEnemy, 20);
    targetEnemy.flash = 1;
    tags.push('burn');
  }
  if (id === 'block') { combat.block += 12; tags.push('block'); }
  if (id === 'energy') combat.energy += 2;
  if (id === 'strength') combat.playerStatus.str += 2;
  if (id === 'heal') { ZL.healPlayer(run, 12); tags.push('heal'); }
  if (ZL.hasRelic(run, 'bottomless-flask')) ZL.healPlayer(run, 5);
  ZL.combatLog(combat, 'Drank ' + ZL.potionById(id).name + '.');
  ZL.checkCombatEnd(run);
  return tags;
};

/* ---------- enemy turn ---------- */

ZL.endPlayerTurn = function (run) {
  var combat = run.combat;
  if (!combat || combat.over) return [];
  var tags = ['turn'];
  combat.discardPile = combat.discardPile.concat(combat.hand);
  combat.hand = [];
  ZL.decayTurnStatuses(combat.playerStatus);

  combat.enemies.forEach(function (enemy) {
    if (enemy.hp <= 0) return;
    enemy.block = 0;
    ZL.tickDamageOverTime(enemy, enemy.name, combat);
    if (enemy.hp <= 0) { tags.push('die'); return; }
    var move = enemy.intent;
    if (!move) return;
    if (move.kind === 'attack' || move.kind === 'attackMulti') {
      var hits = move.hits || 1;
      for (var h = 0; h < hits; h++) {
        var amount = ZL.attackDamage(move.dmg, enemy.status,
          { vuln: combat.playerStatus.vuln });
        var holder = { hp: run.hp, block: combat.block };
        var lost = ZL.dealThroughBlock(holder, amount);
        run.hp = holder.hp;
        combat.block = holder.block;
        if (lost > 0) tags.push('hurt');
        else tags.push('block');
      }
      ZL.combatLog(combat, enemy.name + ' uses ' + move.label + '.');
    } else if (move.kind === 'block') {
      enemy.block += move.block;
    } else if (move.kind === 'buff') {
      enemy.status.str += move.str || 0;
    } else if (move.kind === 'heal') {
      enemy.hp = Math.min(enemy.maxHp, enemy.hp + move.heal);
    } else if (move.kind === 'debuff') {
      if (move.poison) combat.playerStatus.poison += move.poison;
      if (move.burn) combat.playerStatus.burn += move.burn;
      if (move.weak) combat.playerStatus.weak += move.weak;
      if (move.vuln) combat.playerStatus.vuln += move.vuln;
      ZL.combatLog(combat, enemy.name + ' afflicts you!');
    }
    ZL.decayTurnStatuses(enemy.status);
    ZL.rollIntent(enemy, run.rng, combat.floor);
  });

  if (ZL.checkCombatEnd(run)) return tags;
  /* Player damage-over-time ticks as their new turn begins. */
  var holder = { hp: run.hp, status: combat.playerStatus };
  ZL.tickDamageOverTime(holder, 'You', combat);
  run.hp = holder.hp;
  if (ZL.checkCombatEnd(run)) return tags;
  ZL.beginPlayerTurn(run, false);
  return tags;
};

/* Victory / defeat, including the Phoenix Feather save. */
ZL.checkCombatEnd = function (run) {
  var combat = run.combat;
  if (!combat || combat.over) return combat ? combat.over : false;
  if (run.hp <= 0) {
    if (ZL.hasRelic(run, 'phoenix-feather') && !run.phoenixUsed) {
      run.phoenixUsed = true;
      run.hp = 12;
      ZL.combatLog(combat, 'The Phoenix Feather flares — you rise at 12 HP!');
      return false;
    }
    combat.over = true;
    combat.won = false;
    return true;
  }
  var alive = combat.enemies.some(function (e) { return e.hp > 0; });
  if (!alive) {
    combat.over = true;
    combat.won = true;
    run.stats.fightsWon++;
    if (combat.nodeKind === 'elite') run.stats.elitesSlain++;
    if (ZL.hasRelic(run, 'ember-heart')) ZL.healPlayer(run, 4);
    return true;
  }
  return false;
};

/* ---------- rewards, shop, rest, events ---------- */

ZL.makeReward = function (run, nodeKind) {
  var quality = nodeKind === 'boss' ? 'boss' : (nodeKind === 'elite' ? 'elite' : 'normal');
  var choices = ZL.rollRewardChoices(run.rng, quality);
  if (ZL.hasRelic(run, 'cartographers-eye')) {
    var extra = ZL.rollRewardCard(run.rng, quality);
    if (choices.indexOf(extra) === -1) choices.push(extra);
  }
  var goldBase = nodeKind === 'boss' ? 120 : nodeKind === 'elite' ? run.rng.range(55, 80) : run.rng.range(18, 38);
  return {
    choices: choices.map(function (id) {
      return ZL.makeCardInstance(id, run.rng.chance(quality === 'boss' ? 0.5 : 0.12), run.nextSerial());
    }),
    gold: ZL.gainGold(run, goldBase),
    relic: (nodeKind === 'elite' || nodeKind === 'boss')
      ? ZL.rollRelic(run.rng, run.relics) : null,
    potion: run.rng.chance(0.35) && run.potions.length < ZL.MAX_POTIONS
      ? ZL.rollPotion(run.rng) : null,
    nodeKind: nodeKind
  };
};

ZL.makeShop = function (run) {
  var cards = ZL.rollRewardChoices(run.rng, 'elite').concat(
    [ZL.rollRewardCard(run.rng, 'normal')]);
  return {
    cards: cards.map(function (id) {
      var def = ZL.cardById(id);
      var price = def.rarity === 'rare' ? run.rng.range(140, 175)
        : def.rarity === 'uncommon' ? run.rng.range(70, 95) : run.rng.range(40, 60);
      return { instance: ZL.makeCardInstance(id, run.rng.chance(0.2), run.nextSerial()),
               price: price, sold: false };
    }),
    relic: ZL.rollRelic(run.rng, run.relics),
    relicPrice: run.rng.range(150, 190),
    relicSold: false,
    potion: ZL.rollPotion(run.rng),
    potionPrice: 48,
    potionSold: false,
    removePrice: 75,
    removed: false
  };
};

ZL.EVENTS = [
  { id: 'wreck', title: 'The Wreck of the Albatross',
    body: 'A gilded wreck drifts in the clouds, its hold still sealed. Something glitters — and something scratches inside.',
    choices: [
      { label: 'Pry open the hold', detail: 'Gain a random relic, lose 8 HP' },
      { label: 'Salvage the rigging', detail: 'Gain 45 Gold' },
      { label: 'Sail on', detail: 'Nothing happens' }
    ] },
  { id: 'shrine', title: 'Shrine of the Four Winds',
    body: 'Four stone faces breathe warm air over a marble basin. Pilgrims leave cards here and take blessings instead.',
    choices: [
      { label: 'Offer a card', detail: 'Remove a random card from your deck, heal 10 HP' },
      { label: 'Drink the wind-water', detail: 'Heal 18 HP' },
      { label: 'Study the carvings', detail: 'Upgrade a random card' }
    ] },
  { id: 'gambler', title: 'The Cloud Gambler',
    body: 'A masked figure shuffles a deck of glass cards on a floating table. "One wager, captain. The sky provides."',
    choices: [
      { label: 'Wager 40 Gold', detail: '50%: win 110 Gold. 50%: lose the wager' },
      { label: 'Ask for a reading', detail: 'Gain a random potion' },
      { label: 'Decline politely', detail: 'Nothing happens' }
    ] },
  { id: 'forge', title: 'The Drifting Forge',
    body: 'A smithy hangs from a balloon the size of a house. The smith nods at your deck. "I can temper one of those."',
    choices: [
      { label: 'Temper a card (30 Gold)', detail: 'Upgrade a random card' },
      { label: 'Buy a tonic (25 Gold)', detail: 'Gain a random potion' },
      { label: 'Warm your hands', detail: 'Heal 6 HP' }
    ] }
];

ZL.resolveEventChoice = function (run, eventId, choiceIndex) {
  var rng = run.rng;
  if (eventId === 'wreck') {
    if (choiceIndex === 0) {
      var relic = ZL.rollRelic(rng, run.relics);
      run.hp -= 8;
      if (relic) { run.relics.push(relic); return 'You claim the ' + ZL.relicById(relic).name + ', bloodied but richer.'; }
      return 'The hold holds only splinters. You lose 8 HP.';
    }
    if (choiceIndex === 1) return 'You salvage rigging worth ' + ZL.gainGold(run, 45) + ' Gold.';
    return 'You sail on, untempted.';
  }
  if (eventId === 'shrine') {
    if (choiceIndex === 0 && run.deck.length > 5) {
      var removed = run.deck.splice(rng.range(0, run.deck.length - 1), 1)[0];
      ZL.healPlayer(run, 10);
      return 'The winds accept your ' + ZL.cardName(removed) + '. You heal 10 HP.';
    }
    if (choiceIndex === 1) { ZL.healPlayer(run, 18); return 'Warmth floods your chest. Heal 18 HP.'; }
    return ZL.upgradeRandomCard(run) || 'Your deck is already fully tempered.';
  }
  if (eventId === 'gambler') {
    if (choiceIndex === 0) {
      if (run.gold < 40) return 'You cannot cover the wager.';
      run.gold -= 40;
      if (rng.chance(0.5)) { ZL.gainGold(run, 110); return 'The glass card lands face-up — you win 110 Gold!'; }
      return 'The card shatters. The wager is gone.';
    }
    if (choiceIndex === 1) {
      if (run.potions.length < ZL.MAX_POTIONS) {
        var potion = ZL.rollPotion(rng);
        run.potions.push(potion);
        return 'The gambler presses a ' + ZL.potionById(potion).name + ' into your hand.';
      }
      return 'Your potion belt is full.';
    }
    return 'The gambler bows and drifts away.';
  }
  if (eventId === 'forge') {
    if (choiceIndex === 0) {
      if (run.gold < 30) return 'You cannot pay the smith.';
      run.gold -= 30;
      return ZL.upgradeRandomCard(run) || 'Nothing left to temper.';
    }
    if (choiceIndex === 1) {
      if (run.gold < 25) return 'You cannot pay the smith.';
      if (run.potions.length >= ZL.MAX_POTIONS) return 'Your potion belt is full.';
      run.gold -= 25;
      var tonic = ZL.rollPotion(rng);
      run.potions.push(tonic);
      return 'You buy a ' + ZL.potionById(tonic).name + '.';
    }
    ZL.healPlayer(run, 6);
    return 'The forge-fire warms you. Heal 6 HP.';
  }
  return '';
};

ZL.upgradeRandomCard = function (run) {
  var candidates = run.deck.filter(function (c) { return !c.upgraded; });
  if (!candidates.length) return null;
  var card = run.rng.pick(candidates);
  card.upgraded = true;
  return 'Your ' + ZL.cardName(card) + ' gleams with new temper.';
};
