'use strict';
/* Zephyr Ledger — input, screen flow, screenshot staging, self-test.
   Screens: title -> map -> (battle -> reward | shop | rest | event |
   treasure) -> map ... -> win / lose. All rules live in combat.js;
   this file only routes clicks and keys into those rules and keeps
   the transient UI state (selection, hover, particles, tooltips). */
var ZL = window.ZL || {};

ZL.state = null;

ZL.freshUiState = function (run) {
  return {
    run: run,
    selectedCard: null,
    selectedPotion: null,
    hoverCard: null,
    hoverReward: null,
    hoverAction: null,
    overlay: null,
    overlayCards: [],
    overlayReturn: null,
    mouse: { x: 0, y: 0 },
    tooltip: null,
    message: '',
    eventResult: null,
    treasureText: '',
    particles: [],
    floaters: [],
    shotMode: false
  };
};

ZL.burst = function (x, y, color, count) {
  var state = ZL.state;
  if (!state || state.shotMode) return;
  for (var i = 0; i < (count || 14); i++) {
    var angle = Math.random() * Math.PI * 2;
    var speed = 40 + Math.random() * 130;
    state.particles.push({
      x: x, y: y, r: 2 + Math.random() * 4, color: color, life: 1,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 40
    });
  }
};

ZL.floatText = function (x, y, text, color) {
  if (!ZL.state || ZL.state.shotMode) return;
  ZL.state.floaters.push({ x: x, y: y, text: text, color: color || '#fff', life: 1 });
};

ZL.playTags = function (tags) {
  if (!tags || ZL.state.shotMode) return;
  tags.forEach(function (tag) { ZL.Audio.play(tag); });
};

/* ---------- screen flow ---------- */

ZL.enterNode = function (node) {
  var state = ZL.state;
  var run = state.run;
  run.currentNodeId = node.id;
  run.floor = node.floor;
  node.visited = true;
  run.pathTaken.push(node.id);
  state.selectedCard = null;
  state.selectedPotion = null;
  state.eventResult = null;
  state.message = '';
  if (node.kind === 'fight' || node.kind === 'elite' || node.kind === 'boss') {
    ZL.startCombat(run, node);
    run.screen = 'battle';
  } else if (node.kind === 'shop') {
    run.shop = ZL.makeShop(run);
    run.screen = 'shop';
  } else if (node.kind === 'rest') {
    run.screen = 'rest';
  } else if (node.kind === 'event') {
    run.event = run.rng.pick(ZL.EVENTS);
    run.screen = 'event';
  } else if (node.kind === 'treasure') {
    var relic = ZL.rollRelic(run.rng, run.relics);
    var gold = ZL.gainGold(run, run.rng.range(40, 70));
    var bits = ['+' + gold + ' gold'];
    if (relic) {
      run.relics.push(relic);
      bits.push('Relic: ' + ZL.relicById(relic).name + ' \u2014 ' + ZL.relicById(relic).text);
    }
    if (run.potions.length < ZL.MAX_POTIONS) {
      var potion = ZL.rollPotion(run.rng);
      run.potions.push(potion);
      bits.push('Potion: ' + ZL.potionById(potion).name);
    }
    state.treasureText = bits.join('  \u00b7  ');
    run.screen = 'treasure';
    ZL.Audio.play('relic');
  }
};

ZL.afterBattle = function () {
  var state = ZL.state;
  var run = state.run;
  var combat = run.combat;
  if (!combat.won) {
    run.screen = 'lose';
    ZL.Audio.play('lose');
    return;
  }
  var node = ZL.findNode(run.map, run.currentNodeId);
  if (node.kind === 'boss') {
    run.screen = 'win';
    ZL.Audio.play('win');
    return;
  }
  run.reward = ZL.makeReward(run, node.kind);
  if (run.reward.relic) run.relics.push(run.reward.relic);
  if (run.reward.potion) run.potions.push(run.reward.potion);
  run.screen = 'reward';
  ZL.Audio.play('gold');
};

ZL.backToMap = function () {
  var run = ZL.state.run;
  ZL.state.selectedCard = null;
  ZL.state.selectedPotion = null;
  ZL.state.eventResult = null;
  run.screen = 'map';
};

ZL.newGame = function (seed) {
  var run = ZL.newRun(seed || ZL.randomSeedWord());
  run.screen = 'map';
  ZL.state = ZL.freshUiState(run);
  ZL.Audio.resume();
  ZL.Audio.startMusic();
};

/* ---------- actions ---------- */

ZL.tryPlaySelected = function (enemyIndex) {
  var state = ZL.state;
  var run = state.run;
  var combat = run.combat;
  if (state.selectedPotion !== null) {
    var potionId = run.potions[state.selectedPotion];
    var target = potionId === 'fire' ? combat.enemies[enemyIndex] : null;
    if (potionId === 'fire' && (!target || target.hp <= 0)) return;
    var potionTags = ZL.usePotion(run, state.selectedPotion, target);
    state.selectedPotion = null;
    ZL.playTags(potionTags);
    if (combat.over) setTimeout(ZL.afterBattle, state.shotMode ? 0 : 650);
    return;
  }
  if (state.selectedCard === null) return;
  var instance = combat.hand[state.selectedCard];
  if (!instance) { state.selectedCard = null; return; }
  var def = ZL.cardDef(instance);
  var enemy = def.target === 'enemy' ? combat.enemies[enemyIndex] : null;
  if (def.target === 'enemy' && (!enemy || enemy.hp <= 0)) return;
  var hpBefore = combat.enemies.map(function (e) { return e.hp; });
  var tags = ZL.playCard(run, state.selectedCard, enemy);
  state.selectedCard = null;
  ZL.playTags(tags);
  var slots = ZL.enemySlots(combat.enemies.length);
  combat.enemies.forEach(function (e, i) {
    var lost = hpBefore[i] - e.hp;
    if (lost > 0) {
      var slot = e.boss ? { x: 920, y: 268 } : slots[i];
      ZL.floatText(slot.x, slot.y - 120, '-' + lost, '#ffe082');
      ZL.burst(slot.x, slot.y - 60, '#f39c12', 12);
    }
  });
  if (combat.over) setTimeout(ZL.afterBattle, state.shotMode ? 0 : 650);
};

ZL.selectCard = function (index) {
  var state = ZL.state;
  var run = state.run;
  var combat = run.combat;
  if (!combat || combat.over) return;
  var instance = combat.hand[index];
  if (!instance) return;
  if (!ZL.canPlay(run, instance)) {
    ZL.floatText(640, 380, 'Not enough energy!', '#ff8a75');
    return;
  }
  var def = ZL.cardDef(instance);
  if (def.target === 'enemy' && combat.enemies.filter(function (e) { return e.hp > 0; }).length > 1) {
    state.selectedCard = state.selectedCard === index ? null : index;
    state.selectedPotion = null;
    ZL.Audio.play('click');
    return;
  }
  state.selectedCard = index;
  var firstAlive = combat.enemies.findIndex(function (e) { return e.hp > 0; });
  ZL.tryPlaySelected(firstAlive);
};

ZL.handleAction = function (action, data) {
  var state = ZL.state;
  var run = state.run;
  ZL.Audio.resume();
  switch (action) {
    case 'start':
      ZL.newGame(run.seed);
      break;
    case 'restart':
      ZL.newGame(ZL.randomSeedWord());
      break;
    case 'node': {
      var node = ZL.findNode(run.map, data);
      var reachable = ZL.reachableNodes(run.map, run.currentNodeId);
      if (node && reachable.some(function (n) { return n.id === node.id; })) {
        ZL.Audio.play('click');
        ZL.enterNode(node);
      }
      break;
    }
    case 'card':
      ZL.selectCard(data);
      break;
    case 'enemy':
      ZL.tryPlaySelected(data);
      break;
    case 'endTurn': {
      var tags = ZL.endPlayerTurn(run);
      state.selectedCard = null;
      ZL.playTags(tags);
      if (run.combat && run.combat.over) setTimeout(ZL.afterBattle, state.shotMode ? 0 : 650);
      break;
    }
    case 'potion': {
      if (run.screen !== 'battle') {
        var potion = ZL.potionById(run.potions[data]);
        if (potion) state.tooltip = potion.name + '\n' + potion.text + '\n(usable in battle)';
        break;
      }
      var potionId = run.potions[data];
      if (potionId === 'fire' &&
          run.combat.enemies.filter(function (e) { return e.hp > 0; }).length > 1) {
        state.selectedPotion = state.selectedPotion === data ? null : data;
        state.selectedCard = null;
      } else {
        state.selectedPotion = data;
        var alive = run.combat.enemies.findIndex(function (e) { return e.hp > 0; });
        ZL.tryPlaySelected(alive);
      }
      break;
    }
    case 'rewardCard': {
      var chosen = run.reward.choices[data];
      if (chosen) {
        run.deck.push(chosen);
        ZL.Audio.play('card');
        ZL.backToMap();
      }
      break;
    }
    case 'rewardSkip':
      ZL.gainGold(run, 15);
      ZL.Audio.play('gold');
      ZL.backToMap();
      break;
    case 'shopCard': {
      var item = run.shop.cards[data];
      if (item && !item.sold && run.gold >= item.price) {
        run.gold -= item.price;
        item.sold = true;
        run.deck.push(item.instance);
        state.message = 'Bought ' + ZL.cardName(item.instance) + '!';
        ZL.Audio.play('gold');
      }
      break;
    }
    case 'shopRelic':
      if (run.shop.relic && !run.shop.relicSold && run.gold >= run.shop.relicPrice) {
        run.gold -= run.shop.relicPrice;
        run.shop.relicSold = true;
        run.relics.push(run.shop.relic);
        state.message = 'Relic claimed: ' + ZL.relicById(run.shop.relic).name;
        ZL.Audio.play('relic');
      }
      break;
    case 'shopPotion':
      if (!run.shop.potionSold && run.gold >= run.shop.potionPrice &&
          run.potions.length < ZL.MAX_POTIONS) {
        run.gold -= run.shop.potionPrice;
        run.shop.potionSold = true;
        run.potions.push(run.shop.potion);
        ZL.Audio.play('gold');
      }
      break;
    case 'shopRemove':
      if (!run.shop.removed && run.gold >= run.shop.removePrice) {
        state.overlay = 'remove';
        state.overlayReturn = 'shop';
      }
      break;
    case 'restHeal': {
      var heal = Math.floor(run.maxHp * 0.3) +
        (ZL.hasRelic(run, 'anchor-charm') ? 12 : 0);
      ZL.healPlayer(run, heal);
      ZL.Audio.play('heal');
      ZL.backToMap();
      break;
    }
    case 'restUpgrade':
      state.overlay = 'upgrade';
      state.overlayReturn = 'rest';
      break;
    case 'eventChoice': {
      state.eventResult = ZL.resolveEventChoice(run, run.event.id, data);
      if (run.hp <= 0) {
        if (ZL.hasRelic(run, 'phoenix-feather') && !run.phoenixUsed) {
          run.phoenixUsed = true;
          run.hp = 12;
          state.eventResult += ' The Phoenix Feather saves you at 12 HP!';
        } else {
          run.screen = 'lose';
        }
      }
      ZL.Audio.play('click');
      break;
    }
    case 'leaveNode':
      ZL.backToMap();
      break;
    case 'deck':
      state.overlay = state.overlay === 'deck' ? null : 'deck';
      break;
    case 'map':
      if (run.screen === 'battle' || run.screen === 'reward') {
        state.message = 'Finish here first, captain.';
      } else if (run.screen !== 'title') {
        state.overlay = null;
        run.screen = 'map';
      }
      break;
    case 'closeOverlay':
      state.overlay = null;
      break;
    case 'overlayCard': {
      var idx = run.deck.findIndex(function (c) { return c.serial === data; });
      if (idx === -1) break;
      if (state.overlay === 'upgrade') {
        run.deck[idx].upgraded = true;
        ZL.Audio.play('power');
        state.overlay = null;
        ZL.backToMap();
      } else if (state.overlay === 'remove') {
        var removed = run.deck.splice(idx, 1)[0];
        run.gold -= run.shop.removePrice;
        run.shop.removed = true;
        state.message = 'Removed ' + ZL.cardName(removed) + ' from your deck.';
        state.overlay = null;
      }
      break;
    }
    case 'relicInfo': {
      var relic = ZL.relicById(data);
      if (relic) state.tooltip = relic.name + '\n' + relic.text;
      break;
    }
    case 'drawPile':
    case 'discardPile':
      state.overlay = 'deck';
      break;
  }
};

/* ---------- keyboard ---------- */

ZL.handleKey = function (event) {
  var state = ZL.state;
  var run = state.run;
  var key = event.key;
  if (key === ' ') event.preventDefault();
  if (state.overlay) {
    if (key === 'Escape' || key === 'd' || key === 'D') state.overlay = null;
    return;
  }
  if (run.screen === 'title') {
    if (key === 'Enter') ZL.handleAction('start');
    if (key === 'r' || key === 'R') {
      run.seed = ZL.randomSeedWord();
      ZL.state = ZL.freshUiState(ZL.newRun(run.seed));
    }
    return;
  }
  if (run.screen === 'win' || run.screen === 'lose') {
    if (key === 'Enter') ZL.handleAction('restart');
    return;
  }
  if (key === 'd' || key === 'D') { state.overlay = 'deck'; return; }
  if (key === 'm' || key === 'M') { ZL.handleAction('map'); return; }
  if (key === 'q' || key === 'Q') {
    if (ZL.Audio.musicTimer) ZL.Audio.stopMusic();
    else { ZL.Audio.resume(); ZL.Audio.startMusic(); }
    return;
  }
  if (key === 'Escape') {
    if (state.selectedCard !== null || state.selectedPotion !== null) {
      state.selectedCard = null;
      state.selectedPotion = null;
    } else if (run.screen === 'shop' || run.screen === 'event' || run.screen === 'treasure') {
      if (run.screen !== 'event' || state.eventResult) ZL.backToMap();
    }
    return;
  }
  if (run.screen === 'battle') {
    if (key >= '1' && key <= '9') {
      var index = Number(key) - 1;
      if (index < run.combat.hand.length) ZL.selectCard(index);
      else if (index - 5 < run.potions.length) ZL.handleAction('potion', index - 5);
      return;
    }
    if (key === 'e' || key === 'E' || key === ' ') { ZL.handleAction('endTurn'); return; }
    if (key === 'Enter' && state.selectedCard !== null) {
      var alive = run.combat.enemies.findIndex(function (e) { return e.hp > 0; });
      ZL.tryPlaySelected(alive);
    }
    return;
  }
  if (run.screen === 'reward') {
    if (key >= '1' && key <= '4') ZL.handleAction('rewardCard', Number(key) - 1);
    if (key === 's' || key === 'S') ZL.handleAction('rewardSkip');
    return;
  }
  if (run.screen === 'rest') {
    if (key === '1') ZL.handleAction('restHeal');
    if (key === '2') ZL.handleAction('restUpgrade');
    return;
  }
  if (run.screen === 'event' && !state.eventResult) {
    if (key >= '1' && key <= '3') ZL.handleAction('eventChoice', Number(key) - 1);
    return;
  }
  if ((run.screen === 'event' || run.screen === 'treasure') && key === 'Enter') {
    ZL.backToMap();
  }
};

/* ---------- mouse ---------- */

ZL.hitTest = function (x, y) {
  for (var i = ZL.ui.length - 1; i >= 0; i--) {
    var region = ZL.ui[i];
    if (x >= region.x && x <= region.x + region.w &&
        y >= region.y && y <= region.y + region.h) return region;
  }
  return null;
};

ZL.updateHover = function (x, y) {
  var state = ZL.state;
  state.mouse = { x: x, y: y };
  state.hoverCard = null;
  state.hoverReward = null;
  state.hoverAction = null;
  var hit = ZL.hitTest(x, y);
  if (!hit) { if (!state.stickyTooltip) state.tooltip = null; return; }
  state.hoverAction = hit.action;
  if (hit.action === 'card') {
    state.hoverCard = hit.data;
    var instance = state.run.combat.hand[hit.data];
    if (instance) {
      var def = ZL.cardDef(instance);
      state.tooltip = ZL.cardName(instance) + ' (' + def.type + ', ' + def.rarity + ')\n' +
        ZL.cardText(instance) +
        (def.target === 'enemy' ? '\nClick, then click an enemy.' : '\nClick to play.');
    }
  } else if (hit.action === 'rewardCard') {
    state.hoverReward = hit.data;
  } else if (hit.action === 'relicInfo') {
    var relic = ZL.relicById(hit.data);
    state.tooltip = relic.name + '\n' + relic.text;
  } else if (hit.action === 'potion') {
    var potion = ZL.potionById(state.run.potions[hit.data]);
    if (potion) state.tooltip = potion.name + '\n' + potion.text;
  } else if (hit.action === 'enemy') {
    var enemy = state.run.combat.enemies[hit.data];
    if (enemy) {
      state.tooltip = enemy.name + '\nIntent: ' + enemy.intent.label + ' ' +
        ZL.intentText(enemy) + '\nHP ' + enemy.hp + '/' + enemy.maxHp +
        (enemy.block ? ' \u00b7 Block ' + enemy.block : '');
    }
  } else if (hit.action === 'node') {
    var node = ZL.findNode(state.run.map, hit.data);
    if (node) {
      state.tooltip = 'Floor ' + node.floor + ': ' + ZL.NODE_STYLE[node.kind].label +
        '\nClick to sail here.';
    }
  } else if (!state.stickyTooltip) {
    state.tooltip = null;
  }
};

/* ---------- screenshot staging (?shot=...) ---------- */

/* Build a rich, deterministic mid-run state for one screenshot.
   Everything is seeded, animations are frozen (shotMode), and the
   state is reached through the real rules where practical. */
ZL.stageShot = function (kind) {
  var run = ZL.newRun('zephyr-ledger-shot');
  run.elapsedBefore = 754;
  run.startedAt = Date.now();
  run.floor = kind === 'boss' ? 14 : kind === 'map' ? 7 : kind === 'reward' ? 6 : 5;
  run.gold = 187;
  run.hp = kind === 'boss' ? 41 : 58;
  run.relics = ['brass-compass', 'storm-lantern', 'ember-heart', 'venom-vial', 'thunder-coil'];
  run.potions = ['fire', 'energy'];
  var extra = ['harpoon', 'toxcloud', 'broadside', 'whetstone', 'tailwind', 'venom'];
  extra.forEach(function (id, i) {
    run.deck.push(ZL.makeCardInstance(id, i === 0 || i === 3, run.nextSerial()));
  });
  run.deck[0].upgraded = true;
  ZL.state = ZL.freshUiState(run);
  ZL.state.shotMode = true;
  ZL.Audio.enabled = false;

  /* Mark a believable path through the chart. */
  var node = null;
  for (var f = 1; f <= run.floor; f++) {
    var options = f === 1 ? run.map[0] : ZL.reachableNodes(run.map, node.id);
    node = options[Math.min(1, options.length - 1)];
    node.visited = true;
    run.pathTaken.push(node.id);
  }
  run.currentNodeId = node.id;

  if (kind === 'map') {
    run.screen = 'map';
    return;
  }
  if (kind === 'reward') {
    run.reward = {
      choices: [
        ZL.makeCardInstance('skyfall', true, run.nextSerial()),
        ZL.makeCardInstance('stormheart', false, run.nextSerial()),
        ZL.makeCardInstance('cyclone', false, run.nextSerial())
      ],
      gold: 64, relic: 'gilded-ledger', potion: 'strength', nodeKind: 'elite'
    };
    run.screen = 'reward';
    return;
  }
  /* battle / boss */
  var fakeNode = { kind: kind === 'boss' ? 'boss' : 'fight', floor: run.floor };
  ZL.startCombat(run, fakeNode);
  var combat = run.combat;
  if (kind === 'battle') {
    combat.enemies = ['harpy', 'corsair', 'imp'].map(function (id) {
      return ZL.makeEnemy(id, run.rng, 5);
    });
    combat.enemies[0].hp -= 9;
    combat.enemies[0].status.poison = 4;
    combat.enemies[0].status.vuln = 2;
    combat.enemies[1].block = 8;
    combat.enemies[1].status.weak = 1;
    combat.enemies[2].status.burn = 3;
    combat.block = 11;
    combat.playerStatus.str = 2;
    combat.playerStatus.dex = 1;
    combat.turn = 3;
    combat.energy = 3;
    combat.hand = ['harpoon', 'broadside', 'brace', 'venom', 'chart'].map(function (id, i) {
      return ZL.makeCardInstance(id, i === 0, run.nextSerial());
    });
    combat.drawPile = run.deck.slice(0, 7);
    combat.discardPile = run.deck.slice(7, 11);
    combat.exhaustPile = [ZL.makeCardInstance('sails', false, run.nextSerial())];
    combat.log = ['Harpy Chart-Thief is poisoned.', 'Played Whetstone Ritual+.'];
  } else {
    combat.enemies[0].hp = 118;
    combat.enemies[0].block = 14;
    combat.enemies[0].status.poison = 6;
    combat.enemies[0].status.burn = 4;
    combat.enemies[0].status.vuln = 2;
    combat.enemies[0].status.str = 3;
    combat.block = 17;
    combat.playerStatus.str = 3;
    combat.playerStatus.dex = 2;
    combat.playerStatus.weak = 1;
    combat.powers = ['stormheart', 'plating', 'fury'];
    combat.turn = 6;
    combat.energy = 4;
    combat.maxEnergy = 3;
    combat.hand = ['executioner', 'skyfall', 'ironclad', 'admiral', 'tempest'].map(function (id, i) {
      return ZL.makeCardInstance(id, i === 0 || i === 2, run.nextSerial());
    });
    combat.drawPile = run.deck.slice(0, 5);
    combat.discardPile = run.deck.slice(5, 12);
    combat.exhaustPile = ['sails', 'tailwind', 'rum'].map(function (id) {
      return ZL.makeCardInstance(id, false, run.nextSerial());
    });
    combat.log = ['Admiral Vex rallies the fleet!', 'Venom Veil poisons the Admiral.'];
  }
  combat.enemies.forEach(function (e) { ZL.rollIntent(e, run.rng, run.floor); });
  if (kind === 'boss') {
    combat.enemies[0].intent = { kind: 'attackMulti', dmg: 6, hits: 3, label: 'Tempest Barrage' };
  }
  run.screen = 'battle';
};

/* ---------- self-test (?test=1) ---------- */

ZL.runSelfTest = function () {
  var failures = [];
  function check(name, condition) {
    if (!condition) failures.push(name);
  }
  try {
    /* deterministic seed */
    var a = ZL.makeRng('ledger'), b = ZL.makeRng('ledger');
    check('seed-determinism', a.next() === b.next() && a.range(1, 100) === b.range(1, 100));
    /* card pool depth */
    check('card-pool-30+', ZL.CARDS.length >= 30);
    check('relic-pool-10+', ZL.RELICS.length >= 10);
    var rarities = {};
    ZL.CARDS.forEach(function (c) { rarities[c.rarity] = true; });
    check('rarities', rarities.common && rarities.uncommon && rarities.rare);
    /* starting deck */
    var run = ZL.newRun('test-seed');
    check('starting-deck-10', run.deck.length === 10);
    /* map shape + boss reachability */
    check('map-floors', run.map.length === 14);
    check('map-boss-node', run.map[13][0].kind === 'boss');
    check('map-reachable', ZL.mapBossReachable(run.map));
    /* damage math: strength, weak, vulnerable */
    check('dmg-plain', ZL.attackDamage(6, {}, {}) === 6);
    check('dmg-str', ZL.attackDamage(6, { str: 2 }, {}) === 8);
    check('dmg-weak', ZL.attackDamage(8, { weak: 1 }, {}) === 6);
    check('dmg-vuln', ZL.attackDamage(8, {}, { vuln: 1 }) === 12);
    check('dmg-both', ZL.attackDamage(10, { weak: 1 }, { vuln: 1 }) === 10);
    /* block absorbs first */
    var target = { hp: 20, block: 5 };
    check('block-absorb', ZL.dealThroughBlock(target, 8) === 3 && target.hp === 17 && target.block === 0);
    /* combat: energy, hand, playing a card */
    var node = { kind: 'fight', floor: 1, id: 'f1n0' };
    ZL.startCombat(run, node);
    var combat = run.combat;
    check('hand-drawn', combat.hand.length >= 5);
    check('energy-3', combat.energy === 3);
    check('intents', combat.enemies.every(function (e) { return !!e.intent; }));
    var enemyHp = combat.enemies[0].hp;
    combat.hand = [ZL.makeCardInstance('cutlass', false, 999)];
    combat.energy = 3;
    ZL.playCard(run, 0, combat.enemies[0]);
    check('card-damage', combat.enemies[0].hp === enemyHp - 6);
    check('energy-spent', combat.energy === 2);
    check('discard', combat.discardPile.length === 1);
    /* poison application + tick */
    combat.hand = [ZL.makeCardInstance('venom', false, 1000)];
    combat.energy = 3;
    ZL.playCard(run, 0, combat.enemies[0]);
    check('poison-applied', combat.enemies[0].status.poison === 3);
    var beforeTick = combat.enemies[0].hp;
    ZL.tickDamageOverTime(combat.enemies[0], 'test', null);
    check('poison-tick', combat.enemies[0].hp === beforeTick - 3 &&
      combat.enemies[0].status.poison === 2);
    /* block card + dexterity */
    combat.hand = [ZL.makeCardInstance('brace', true, 1001)];
    combat.energy = 3;
    combat.block = 0;
    combat.playerStatus.dex = 2;
    ZL.playCard(run, 0, null);
    check('block-plus-dex', combat.block === 10);
    /* reward pool */
    var choices = ZL.rollRewardChoices(ZL.makeRng('rewards'), 'normal');
    check('reward-3-distinct', choices.length === 3 &&
      new Set(choices).size === 3);
    /* upgrade changes fx */
    var upgraded = ZL.makeCardInstance('cutlass', true, 1002);
    check('upgrade-fx', ZL.cardFx(upgraded).dmg === 9);
    /* end turn cycles back with fresh energy */
    combat.hand = [];
    combat.enemies.forEach(function (e) { e.hp = Math.max(e.hp, 30); });
    run.hp = run.maxHp;
    ZL.endPlayerTurn(run);
    check('turn-cycle', combat.turn >= 2 && combat.energy === combat.maxEnergy &&
      combat.hand.length >= 5);
  } catch (err) {
    failures.push('exception:' + (err && err.message));
  }
  if (failures.length) {
    document.title = 'TEST FAIL: ' + failures.join(', ');
  } else {
    document.title = 'TEST PASS';
  }
  return failures;
};

/* ---------- boot & main loop ---------- */

ZL.boot = function () {
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  var params = new URLSearchParams(window.location.search);
  var shot = params.get('shot');
  var test = params.get('test');

  function fitCanvas() {
    var scale = Math.min(window.innerWidth / ZL.W, window.innerHeight / ZL.H);
    canvas.style.width = Math.floor(ZL.W * scale) + 'px';
    canvas.style.height = Math.floor(ZL.H * scale) + 'px';
  }
  window.addEventListener('resize', fitCanvas);
  fitCanvas();

  if (shot) {
    ZL.stageShot(shot);
  } else {
    var run = ZL.newRun(ZL.randomSeedWord());
    run.screen = 'title';
    ZL.state = ZL.freshUiState(run);
  }
  if (test) {
    ZL.runSelfTest();
    if (!shot) ZL.stageShot('battle');
  }

  function toStage(event) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (ZL.W / rect.width),
      y: (event.clientY - rect.top) * (ZL.H / rect.height)
    };
  }
  canvas.addEventListener('mousemove', function (event) {
    var pos = toStage(event);
    ZL.updateHover(pos.x, pos.y);
  });
  canvas.addEventListener('click', function (event) {
    var pos = toStage(event);
    var hit = ZL.hitTest(pos.x, pos.y);
    if (hit) ZL.handleAction(hit.action, hit.data);
    else if (ZL.state.selectedCard !== null) ZL.state.selectedCard = null;
    ZL.updateHover(pos.x, pos.y);
  });
  window.addEventListener('keydown', ZL.handleKey);

  var start = performance.now();
  function frame(now) {
    var dt = Math.min(0.05, (now - (frame.last || now)) / 1000);
    frame.last = now;
    var state = ZL.state;
    if (state) {
      state.particles = state.particles.filter(function (p) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 160 * dt; p.life -= dt * 1.4;
        return p.life > 0;
      });
      state.floaters = state.floaters.filter(function (f) {
        f.y -= 42 * dt; f.life -= dt * 0.9;
        return f.life > 0;
      });
      if (state.run.combat) {
        state.run.combat.enemies.forEach(function (e) {
          if (e.flash > 0) e.flash = Math.max(0, e.flash - dt * 2.2);
        });
      }
      var time = state.shotMode ? 2.5 : (now - start) / 1000;
      ZL.render(ctx, state, time);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', ZL.boot);
} else {
  ZL.boot();
}
