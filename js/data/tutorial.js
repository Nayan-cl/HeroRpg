// HeroRPG remake — tutorial tips, in priority order (docs/SPEC-TUTORIAL.md section 4).
// targets/doneBy are data-tip names on the page; {…} is filled by Game.Tutorial.text().

var Game = window.Game || {};

Game.Data = Game.Data || {};

Game.Data.tutorial = [
  { id: 'heal', title: 'You are getting hurt.',
    text: 'Open Item and use a healing potion. It takes your turn, so don\'t wait until the last moment.',
    targets: ['use-heal', 'item'], doneBy: ['use-heal'] },
  { id: 'escape', title: 'This may go wrong.',
    text: 'You can try to escape. It can fail and it ends your trip, but dying costs some of the gold you carry.',
    targets: ['escape'], doneBy: ['escape'] },
  { id: 'wand', title: 'Cast your spell.',
    text: 'Your wand is made for spells and hits weakly by itself. Tap a spell to cast it.',
    targets: ['tech-attack', 'tech-menu'], doneBy: ['tech-attack'] },
  { id: 'attack', title: 'Watch your Energy.',
    text: 'Attack hits with your weapon for {attackCost} Energy. Energy doesn\'t refill during a fight, and at 0 you can only try to escape.',
    targets: ['attack'], doneBy: ['attack'] },
  { id: 'defend', title: 'Block a heavy blow.',
    text: 'Defend halves the next hit and costs only {defendCost} Energy. Use it when a monster gathers strength for a big attack.',
    targets: ['defend'], doneBy: ['defend'] },
  { id: 'tech', title: 'Use a technique.',
    text: 'It does more than a plain attack, but costs more Energy. The ⓘ shows what it does.',
    targets: ['tech', 'tech-menu'], doneBy: ['tech'] },
  { id: 'loot', title: 'The monster dropped something.',
    text: 'Take it before you continue, or it is lost.',
    targets: ['loot'], doneBy: ['loot'] },
  { id: 'turnin', title: 'Quest done.',
    text: 'Go back to {giver} in {town}, open your Journal and hand it in for the reward.',
    targets: ['turn-in', 'journal'], doneBy: ['turn-in'] },
  { id: 'levelup', title: 'You have Stat Points.',
    text: 'Spend them on the Status screen with +. Vitality gives HP, {damageStat} makes you hit harder.',
    targets: ['stat-plus', 'status'], doneBy: ['stat-plus'] },
  { id: 'equip', title: 'You found gear you can wear.',
    text: 'Put it on in your Inventory. It does nothing in your pack.',
    targets: ['equip', 'inventory'], doneBy: ['equip'] },
  { id: 'rest', title: 'Time to rest.',
    text: 'Camp restores {campPct}% of your HP and Energy for free, but thieves or monsters may come. The Inn in town is safe.',
    targets: ['camp', 'explore'], doneBy: ['camp'] },
  { id: 'inn', title: 'Rest at the Inn.',
    text: 'For {innFee} gold it restores all your HP and Energy.',
    targets: ['inn-rest', 'inn', 'town'], doneBy: ['inn-rest'] },
  { id: 'academy', title: 'Learn something new.',
    text: 'Training Points buy techniques at the Academy. Then put them in a slot on the Techs screen to use them in a fight.',
    targets: ['academy', 'town'], doneBy: ['academy'] },
  { id: 'shop', title: 'You can afford better gear.',
    text: 'The Shop sells armor for your empty slots, and healing potions.',
    targets: ['shop', 'town'], doneBy: ['shop'] },
  { id: 'quest', title: 'Start with a quest.',
    text: 'People in the Tavern pay gold and experience. Open it and accept one.',
    targets: ['quest-accept', 'tavern', 'town'], doneBy: ['quest-accept'] },
  // From TUTORIAL_TRAVEL_HOME_LEVEL on, the *High fields apply.
  { id: 'travel', title: 'Monsters live outside town.',
    text: 'Open Explore and go to the {area}.',
    textHigh: 'Open Explore and pick an area that fits your level.',
    targets: ['travel-home', 'explore'], doneBy: ['travel-home'],
    targetsHigh: ['explore'], doneByHigh: ['explore'] },
  { id: 'hunt', title: 'Find a monster.',
    text: 'Set out, and every few seconds you find something or meet a monster. You can go back at any time.',
    targets: ['hunt', 'explore'], doneBy: ['hunt'] }
];

window.Game = Game;
