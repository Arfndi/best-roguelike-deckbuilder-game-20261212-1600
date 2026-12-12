'use strict';
/* Zephyr Ledger — the branching chart of the storm archipelago.
   Fourteen floors of floating isles; each floor holds 2-4 nodes and
   edges only ever climb one floor, so every path ends at the boss.
   Node kinds: fight, elite, rest, shop, event, treasure, boss. */
var ZL = window.ZL || {};

ZL.MAP_FLOORS = 14;

ZL.NODE_STYLE = {
  fight:    { label: 'Fight',    icon: '\u2694', color: '#c0392b' },
  elite:    { label: 'Elite',    icon: '\u2620', color: '#7d3c98' },
  rest:     { label: 'Rest',     icon: '\u2668', color: '#1e8449' },
  shop:     { label: 'Shop',     icon: '\u25c9', color: '#b7950b' },
  event:    { label: 'Event',    icon: '?',      color: '#2471a3' },
  treasure: { label: 'Treasure', icon: '\u2726', color: '#d4ac0d' },
  boss:     { label: 'BOSS',     icon: '\u2620', color: '#922b21' }
};

/* Choose a node kind for a floor, honouring pacing rules:
   floor 1 is always a fight, treasure sits mid-run, rests and shops
   never crowd the first floors, elites only from floor 5. */
ZL.rollNodeKind = function (rng, floor) {
  if (floor === 1) return 'fight';
  if (floor === ZL.MAP_FLOORS) return 'boss';
  if (floor === 8) return rng.chance(0.6) ? 'treasure' : 'rest';
  var entries = [{ value: 'fight', weight: 46 }, { value: 'event', weight: 16 }];
  if (floor >= 5) entries.push({ value: 'elite', weight: 13 });
  if (floor >= 3) entries.push({ value: 'rest', weight: 13 });
  if (floor >= 3) entries.push({ value: 'shop', weight: 12 });
  if (floor >= 6) entries.push({ value: 'treasure', weight: 5 });
  return rng.weighted(entries);
};

/* Build the whole chart. Nodes get stable ids "f<floor>n<index>" and
   a jittered x position so the map looks hand-charted, not gridded. */
ZL.generateMap = function (rng) {
  var floors = [];
  var floor, i;
  for (floor = 1; floor <= ZL.MAP_FLOORS; floor++) {
    var count;
    if (floor === 1) count = 3;
    else if (floor === ZL.MAP_FLOORS) count = 1;
    else if (floor === ZL.MAP_FLOORS - 1) count = 2;
    else count = rng.range(2, 4);
    var nodes = [];
    for (i = 0; i < count; i++) {
      nodes.push({
        id: 'f' + floor + 'n' + i,
        floor: floor, index: i,
        kind: ZL.rollNodeKind(rng, floor),
        xJitter: (rng.next() - 0.5) * 0.5,
        next: [], visited: false
      });
    }
    floors.push(nodes);
  }
  /* Guarantee at least one rest and one shop in the back half. */
  ZL.ensureNodeKind(floors, rng, 'rest', 9, 12);
  ZL.ensureNodeKind(floors, rng, 'shop', 6, 11);
  ZL.ensureNodeKind(floors, rng, 'elite', 6, 12);
  /* Edges: every node links to 1-2 nodes on the next floor; then any
     orphan on the next floor adopts its nearest neighbour below. */
  for (floor = 0; floor < floors.length - 1; floor++) {
    var here = floors[floor];
    var above = floors[floor + 1];
    for (i = 0; i < here.length; i++) {
      var frac = here.length === 1 ? 0.5 : i / (here.length - 1);
      var centre = Math.round(frac * (above.length - 1));
      var targets = [centre];
      if (rng.chance(0.55)) {
        var extra = centre + (rng.chance(0.5) ? 1 : -1);
        if (extra >= 0 && extra < above.length && targets.indexOf(extra) === -1) {
          targets.push(extra);
        }
      }
      here[i].next = targets.map(function (t) { return above[t].id; });
    }
    for (i = 0; i < above.length; i++) {
      var linked = here.some(function (n) { return n.next.indexOf(above[i].id) !== -1; });
      if (!linked) {
        var nearest = here[Math.min(here.length - 1,
          Math.round((above.length === 1 ? 0.5 : i / (above.length - 1)) * (here.length - 1)))];
        nearest.next.push(above[i].id);
      }
    }
  }
  return floors;
};

ZL.ensureNodeKind = function (floors, rng, kind, fromFloor, toFloor) {
  var f, i, found = false;
  for (f = fromFloor; f <= toFloor && !found; f++) {
    for (i = 0; i < floors[f - 1].length; i++) {
      if (floors[f - 1][i].kind === kind) found = true;
    }
  }
  if (found) return;
  var floor = rng.range(fromFloor, toFloor);
  var node = rng.pick(floors[floor - 1]);
  node.kind = kind;
};

ZL.findNode = function (floors, id) {
  for (var f = 0; f < floors.length; f++) {
    for (var i = 0; i < floors[f].length; i++) {
      if (floors[f][i].id === id) return floors[f][i];
    }
  }
  return null;
};

/* Nodes the player may sail to next: floor 1 at run start, otherwise
   the current node's outgoing edges. */
ZL.reachableNodes = function (floors, currentId) {
  if (!currentId) return floors[0].slice();
  var current = ZL.findNode(floors, currentId);
  if (!current) return [];
  return current.next.map(function (id) { return ZL.findNode(floors, id); });
};

/* True when every floor-1 node can reach the boss (self-test check). */
ZL.mapBossReachable = function (floors) {
  var bossId = floors[floors.length - 1][0].id;
  function reaches(id, seen) {
    if (id === bossId) return true;
    if (seen[id]) return false;
    seen[id] = true;
    var node = ZL.findNode(floors, id);
    return node.next.some(function (n) { return reaches(n, seen); });
  }
  return floors[0].every(function (n) { return reaches(n.id, {}); });
};
