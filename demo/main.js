import { phoneChime } from '../src/chime.js';
import { townPhone } from '../src/handset.js';
import { places, timeOfDay } from '../src/town.js';
import { destinations, exampleTown } from './town.js';

const life = exampleTown(), w = life.state;
const panel = document.querySelector('#panel'), town = document.querySelector('#town');
const tools = document.querySelector('#player-tools'), status = document.querySelector('#status');
const ui = {
  shortcuts: new Map(),
  mount(name, cleanup) {
    this.modal = name;
    town.inert = true;
    this.close = () => {
      cleanup();
      this.modal = null;
      town.inert = false;
      tools.firstElementChild.focus();
    };
    return panel;
  },
};
life.cast = new Map(Object.keys(w.people).map(id => [id,id]));
let tracking, address;
function track(id) {
  tracking = id;
  address = '';
}
const guide = {
  destinations, find:track,
  show(index) {
    const stop = destinations[index];
    address = stop.title + ' · ' + stop.address;
  },
};
const diary = {prints:{roll:[]}, view:{leave:() => track(null)}, follow:track};

// Draw sample postcards in memory. For a live scene, pass photos.js's
// newsPhoto and the game's actual camera, canvas, cast and draw function.
const captions = {morning:'面包店的清晨', baked:'第一炉热面包', qualified:'学徒出师了',
  delivered:'花店来信', closed:'明早见', market:'钟楼早市', bridgePhoto:'花桥上的风'};
function postcard(kind) {
  const alt = captions[kind];
  if (!alt) return;
  const card = document.createElement('canvas');
  card.width = 900; card.height = 600;
  const ctx = card.getContext('2d');
  ctx.fillStyle = '#fbe4b9'; ctx.fillRect(0,0,900,600);
  ctx.fillStyle = '#e37b48'; ctx.beginPath(); ctx.arc(646,199,106,0,Math.PI*2); ctx.fill();
  ctx.fillStyle = '#67a7a0'; ctx.fillRect(0,340,900,260);
  ctx.strokeStyle = '#174842'; ctx.lineWidth = 36;
  ctx.beginPath(); ctx.moveTo(-15,400); ctx.quadraticCurveTo(450,40,915,400); ctx.stroke();
  ctx.fillStyle = '#174842'; ctx.font = 'bold 53px serif'; ctx.fillText(alt,50,101);
  ctx.fillStyle = '#fff8de'; ctx.font = '30px sans-serif';
  ctx.fillText('双桥镇   /   第 ' + w.day + ' 天     ' + timeOfDay(w.t),50,540);
  return {src:card.toDataURL(),alt};
}
let context, chime;
function unlock() {
  if (!window.AudioContext) return;
  if (!context) {
    context = new AudioContext();
    const samples = phoneChime();
    chime = context.createBuffer(1, samples.length, 24000);
    chime.copyToChannel(samples, 0);
  }
  if (context.state === 'suspended') context.resume();
}
window.addEventListener('pointerdown', unlock, true);
window.addEventListener('keydown', unlock, true);
const audio = {
  sample(name, volume) {
    if (!context || name !== 'message') return;
    const source = context.createBufferSource(), gain = context.createGain();
    source.buffer = chime;
    gain.gain.value = volume;
    source.connect(gain).connect(context.destination);
    source.start();
  },
};
const phone = townPhone({life,ui,camera:{userData:{}},canvas:town,guide,diary,roll:[],
  tools,audio,newsPhoto:postcard});
window.addEventListener('keydown',e => {
  if (!e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey) ui.shortcuts.get(e.code)?.();
});
let previous = performance.now(), event = 0;
function frame(now) {
  const dt = Math.min(.1,(now-previous)/1000);
  previous = now;
  life.step(dt);
  if (event !== w.serial) {
    event = w.serial;
    if (w.events.at(-1).kind === 'bridgePhoto') {
      diary.prints.roll.unshift({...postcard('bridgePhoto'),day:w.day});
      diary.prints.roll.splice(8);
    }
  }
  phone.frame(dt);
  const person = w.people[tracking];
  const detail = person ? person.name + ' · ' + places[person.task.place][2] :
    address || (w.shopOpen ? '面包出炉了' : w.baked ? '面包店已收摊' : '面包还在炉子里');
  const label = '第 ' + w.day + ' 天　' + timeOfDay(w.t) + '　' + detail;
  if (status.textContent !== label) status.textContent = label;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
ui.shortcuts.get('KeyT')();
