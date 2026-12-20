import { timeOfDay } from '../src/town.js';

// A deterministic host for the phone, with no game engine or pathfinding.
export const destinations = [
  ['forno', '面包店', '西岸拱廊'], ['flower', '花桥', '河面中央'],
  ['darsena', '旧书摊', '西岸码头'], ['tower', '钟楼广场', '旧书摊北边'],
  ['fiorista', '花店', '东岸街角'],
].map(([id, title, address]) => ({id, title, address}));

const residents = {
  Gabriella: ['加布里埃拉', '面包店主', 'oven', '等面包出炉'],
  Marta: ['玛尔塔', '摄影师', 'order', '买早饭'],
  Gino: ['吉诺', '退休磨坊工', 'quay', '等玛尔塔'],
  Leo: ['莱奥', '面包学徒', 'till', '练习烤面包'],
  Arturo: ['阿图罗', '邮差', 'letter', '取信'],
  Bianca: ['比安卡', '明信片编辑', 'books', '整理明信片'],
};
function morning(day) {
  const people = {};
  for (const [id, [name, role, place, label]] of Object.entries(residents)) {
    people[id] = { id, name, role, task: {place, label, arrived:true} };
  }
  people.Gabriella.task.baking = true;
  return { day, people, t:0, stock:0, baked:false, shopOpen:false };
}

const schedule = [
  [3, 'baked', w => Object.assign(w, {baked:true, shopOpen:true, stock:2})],
  [6, 'qualified', w => Object.assign(w.people.Leo, {skill:2, role:'面包师'})],
  [9, 'shift', w => { w.people.Leo.worked = true; }],
  [12, 'breakfast', w => {
    w.people.Gino.fed = w.people.Marta.delivered = true;
    w.people.Marta.task.place = 'portrait';
    w.stock--;
  }],
  [15, 'delivered', w => {
    w.people.Arturo.task = {place:'flower', label:'整理邮袋', arrived:true};
  }],
  [18, 'bridgePhoto', w => {
    w.people.Marta.shot = true;
    w.people.Marta.task.place = 'print';
  }],
  [21, 'cover', w => {
    w.people.Bianca.issue = w.day;
    w.people.Marta.handed = true;
  }],
  [24, 'closed', w => {
    w.shopOpen = false;
    w.stock = 0;
    w.people.Gabriella.off = true;
    w.people.Bianca.task.place = 'square';
  }],
  [30, 'market', w => { w.people.Bianca.off = true; }],
];

export function exampleTown() {
  const state = {...morning(1), serial:0, events:[], player:{portraits:{}}};
  let running = false;
  function step(dt) {
    if (!running) return;
    const start = state.t;
    state.t += dt;
    for (const [at, kind, update] of schedule) {
      if (start >= at || state.t < at) continue;
      update(state);
      state.events.push({id:++state.serial, kind, day:state.day, time:timeOfDay(at)});
      if (state.events.length > 300) state.events.shift();
    }
    if (state.t >= 42) Object.assign(state, morning(state.day + 1));
  }
  return { state, step, begin() { running = true; } };
}
