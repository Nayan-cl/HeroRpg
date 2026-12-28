// place(options) runs inside the page and makes a hero with the game's own functions.
//
//   level 1-100, race 'Human'|'Arkan', gender 'Male'|'Female', name
//   at          area id where the hero stands (default: the home town)
//   skills      creation points, such as { Swords: 3, 'Heavy Armor': 2 } (the default)
//   classes     class ids in order, such as ['magician', 'wizard', 'conjurer']; `abilities: true` buys all of them
//   techs       tech ids to know; the first 24 go into the three sets
//   items       item ids for the backpack; wear: item ids to put on
//   stats       a number for all five attributes (default: 10 + 2 per level); 5000 wins any fight in one blow
//   gold, shards, tp, ap    money, Anima Shards, Training Points, Advantage Points (default 0)
//   quests      { questId: 'completed' }
//   more        fields copied onto the character last, such as { fury: 10 }
//   tutorial    true: the tutorial is still offered (default: off)
exports.place = function (options) {
  const Game = window.Game;
  const o = options;
  Game.state.battle = null;
  const c = Game.Character.create({
    race: o.race || 'Human', name: o.name || 'Tester', gender: o.gender || 'Male',
    skillPoints: o.skills || { Swords: 3, 'Heavy Armor': 2 }
  });
  Game.state.character = c;
  c.level = o.level || 1;
  c.xp = window.BALANCE.XP_TO_LEVEL(c.level);
  const stats = o.stats || 10 + 2 * c.level;
  ['strength', 'vitality', 'dexterity', 'intelligence', 'endurance'].forEach(k => { c[k] = Math.max(c[k], stats); });
  Object.keys(c.skills).forEach(k => { c.skills[k].level = Math.max(c.skills[k].level, Math.floor(c.level / 2)); });
  c.gold = o.gold || 0;
  c.animaShards = o.shards || 0;
  c.trainingPoints = o.tp || 0;
  c.ap = o.ap || 0;
  if (!o.tutorial) c.tutorial.status = 'off';
  (o.classes || []).forEach(id => {
    Game.Classes.obtainClass(c, id);
    if (!o.abilities) return;
    c.classes[id].classLevelsEarned = 99;
    Game.Classes.getClass(id).abilities.forEach(a => Game.Classes.buyAbility(c, id, a.id));
  });
  (o.techs || []).forEach(id => { if (c.techs.indexOf(id) === -1) c.techs.push(id); });
  if (o.techs) o.techs.slice(0, 24).forEach((id, i) => { c.techSets[Math.floor(i / 8)][i % 8] = id; });
  (o.wear || []).forEach(id => {
    c.inventory.push(id);
    const res = Game.Inventory.equip(c, id);
    if (!res.ok) throw new Error('cannot wear ' + id + ': ' + res.failures.join('; '));
  });
  (o.items || []).forEach(id => c.inventory.push(id));
  Object.keys(o.quests || {}).forEach(id => {
    c.quests[id] = { status: o.quests[id], progress: { kills: {}, touched: {}, visited: {} } };
  });
  if (o.at) c.currentLocation = o.at;
  Object.assign(c, o.more || {});
  Game.Character.recalcDerived(c);
  c.hitPoints = c.hitPointsMax;
  c.energy = c.energyMax;
  Game.persist();
  Game.Screens.navigate('status');
};
