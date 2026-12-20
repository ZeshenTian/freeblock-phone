import { test } from 'node:test';
import assert from 'node:assert/strict';
import { places } from '../src/town.js';
import { exampleTown, destinations } from '../demo/town.js';
import { createPhone, messageLimit } from '../src/phone.js';
import { PerspectiveCamera, Group } from 'three';
import { newsPhoto } from '../src/photos.js';
import { requests, stories } from '../src/phone-lines.js';

function setup() {
  const town = exampleTown(), w = town.state;
  const phone = createPhone(w);
  town.begin();
  const advance = (seconds, paused = false) => {
    for (let k = 0; k < Math.round(seconds / .05); k++) {
      if (!paused) town.step(.05);
      phone.tick(.05);
    }
  };
  return { town, w, phone, advance };
}

test('Contacts are the active residents. Invalid sends and duplicate submits do not queue replies', () => {
  const {phone, w} = setup();
  assert.deepEqual(phone.contacts, Object.keys(requests));
  assert.throws(() => createPhone({}));
  for (const bad of [null, [], ' ', '\n', '字'.repeat(messageLimit + 1)]) assert(!phone.send('Marta', bad));
  for (const bad of ['Player', 'Lucia', 'constructor', '__proto__']) assert(!phone.send(bad, '在吗'));
  const before = structuredClone(w);
  for (const id of phone.contacts) {
    assert(phone.send(id, '  你好！  '));
    assert(!phone.send(id, '你好！'));
    assert.equal(phone.threads[id].messages.at(-1).text, '你好！');
  }
  phone.tick(0);
  assert.equal(phone.unread, 1);
  phone.tick(1);
  assert.equal(phone.unread, 7);
  assert.equal(new Set(phone.contacts.map(id => phone.threads[id].messages.at(-1).text)).size, 6);
  phone.read('Gabriella');
  assert.equal(phone.unread, 5);
  assert.equal(phone.newPosts, 1);
  phone.readNews();
  assert.equal(phone.newPosts, 0);
  assert.equal(phone.unread, 5);
  assert.deepEqual(w, before);
});

test('Location replies use each current job and never expose private coordinates to the feed', () => {
  const {phone, w, advance} = setup();
  for (const id of phone.contacts) assert(phone.send(id, '你在哪儿？'));
  advance(1);
  for (const id of phone.contacts) {
    const last = phone.threads[id].messages.at(-1);
    assert.equal(last.location, true);
    assert(last.text.includes(places[w.people[id].task.place][2]));
    assert(phone.send(id, '在忙什么？'));
  }
  advance(1);
  for (const id of phone.contacts) assert(!phone.threads[id].messages.at(-1).location);
  assert(phone.posts.every(p => !p.location));
});

test('Public stories and promised replies match completed events once each, in order, with valid map stops', () => {
  const {phone, w, advance} = setup();
  for (const id of phone.contacts) assert(phone.send(id, requests[id].ask));
  advance(1);
  for (const id of phone.contacts) assert(phone.threads[id].waiting);
  advance(23);
  const count = phone.serial;
  phone.tick(.1);
  assert.equal(phone.serial, count);
  for (const id of phone.contacts) {
    const thread = phone.threads[id];
    const event = w.events.find(e => e.kind === requests[id].kind);
    assert.ok(event, id);
    const notes = thread.messages.filter(m => m.event === event.id);
    assert.equal(notes.length, 1, id);
    assert.equal(notes[0].time, event.time);
    assert.equal(thread.waiting, false);
  }
  assert(phone.posts.length >= 5);
  let previous = Infinity;
  for (const post of phone.posts) {
    assert.ok(destinations.some(p => p.id === post.stop));
    if (!post.event) {
      assert.equal(post.kind, 'morning');
      continue;
    }
    const event = w.events.find(e => e.id === post.event);
    assert.equal(post.kind, event.kind);
    assert.equal(event.time, post.time);
    assert.ok(phone.contacts.includes(post.author));
    assert(event.id < previous);
    assert(!['shift','breakfast','bridgePhoto'].includes(event.kind));
    previous = event.id;
  }
  assert.equal(phone.posts.find(p => p.photoDay)?.photoDay, 1);
  assert.doesNotMatch(JSON.stringify(phone.posts), /余额|税率|收支|好感|信任|工钱|补贴|外公|钱不够|早饭/);
});

test('Unmet promises wait, cancelling works, and unrelated ledger entries and private text stay out of news', () => {
  const {phone,w,advance} = setup();
  assert(phone.send('Gabriella', '好呀'));
  assert(phone.send('Marta', '拍完照片发给我'));
  advance(1, true);
  assert(phone.threads.Marta.waiting && phone.threads.Gabriella.waiting);
  assert(phone.send('Marta', '不用提醒了'));
  assert(phone.send('Gino', '<b>悄悄话</b>'));
  advance(8, true);
  assert(!phone.threads.Marta.waiting);
  assert(phone.threads.Gabriella.waiting);
  assert.equal(phone.posts.length, 1);
  assert(!JSON.stringify(w).includes('悄悄话'));
  assert(!JSON.stringify(phone.posts).includes('悄悄话'));
  advance(32);
  assert(!phone.threads.Gabriella.waiting);
  assert(!phone.threads.Marta.messages.some(m => m.event));
});

test('An event during typing beats the acknowledgement. A later question reads current stock', () => {
  const { phone,w,advance } = setup();
  advance(2.4);
  assert(phone.send('Gabriella','面包出炉时告诉我'));
  advance(1.1);
  const thread = phone.threads.Gabriella;
  assert.equal(thread.messages.length,3);
  assert.equal(thread.messages.at(-1).event,w.events.findLast(e => e.kind === 'baked').id);
  advance(22);
  assert(phone.send('Gabriella','还有面包吗'));
  advance(1);
  assert.match(thread.messages.at(-1).text,/收摊|卖完/);
  assert(phone.send('Gabriella','出炉叫我'));
  advance(1);
  assert(thread.waiting);
  while (w.day === 1 && w.t < 140) advance(1);
  assert.equal(w.day,2);
  advance(4);
  assert.equal(thread.messages.at(-1).event,w.events.findLast(e => e.kind === 'baked').id);
  assert.equal(thread.messages.at(-1).day,2);
  assert.equal(thread.messages[0].day,1);
});

test('A bakery follow-up accepts an invitation, honours refusal and does not offer twice', () => {
  const { phone, w, advance } = setup();
  const thread = phone.threads.Gabriella;
  const reply = text => {
    assert(phone.send('Gabriella',text));
    advance(1,true);
    return thread.messages.at(-1);
  };
  assert.match(reply('不用出炉叫我啦').text,/不提醒/);
  assert(!thread.waiting);
  assert(reply('面包好了吗？').invite);
  assert.match(reply('好呀！').text,/叫你/);
  assert(thread.waiting);
  assert(!reply('还有面包吗').invite);
  advance(4);
  assert.equal(thread.messages.at(-1).event, w.events.findLast(e => e.kind === 'baked').id);
  assert(!thread.waiting);
});

test('Questions about a particular errand change with its actual completion, then reset the next morning', () => {
  const {phone, w, advance} = setup();
  const questions = [
    ['Leo','拿到工钱了吗？',/还没拿到/,/已经拿到/],
    ['Arturo','花店送到了吗？',/还没送到/,/送到啦/],
    ['Gino','有没有吃早饭？',/还没吃/,/吃上啦/],
    ['Marta','花桥照拍完了吗？',/还没拍/,/已经拍好/],
    ['Bianca','封面选好了吗？',/还没定/,/选好了/],
  ];
  function check(expected) {
    for (const [id,question] of questions) assert(phone.send(id,question));
    advance(1);
    for (const row of questions) assert.match(phone.threads[row[0]].messages.at(-1).text,row[expected]);
  }
  check(2);
  advance(23);
  check(3);
  while (w.day === 1 && w.t < 140) advance(.2);
  assert.equal(w.day,2);
  check(2);
});

test('Player choices change replies and keep a portrait private, indexed by its actual receipt', () => {
  for (const choice of ['gift','sell']) {
    const {phone,w} = setup();
    const event = 23;
    w.player.portraits.Marta = {choice, day:1, event};
    const shot = {id:'Marta', day:1, gift:choice==='gift', reply:'我的照片', src:'a private JPEG'};
    phone.portrait(shot);
    phone.portrait(shot);
    assert.equal(phone.threads.Marta.messages.length,2);
    assert.equal(phone.threads.Marta.messages[0].event,event);
    assert(phone.send('Marta','照片好看吗？'));
    phone.tick(1);
    assert.match(phone.threads.Marta.messages.at(-1).text, choice==='gift'?/送给我/:/收好啦/);
    assert(!JSON.stringify(phone.posts).includes('我的照片'));
    assert(!JSON.stringify(phone).includes(shot.src));
  }
});

test('History and feed stay bounded through ledger rollover, with no replay in a fresh town', () => {
  const { phone,w,advance } = setup();
  for (let i = 0; i < 100; i++) {
    phone.send('Leo', '今天打算做什么？');
    phone.tick(1);
  }
  advance(1950);
  assert(w.day > 15);
  assert.equal(w.events.length,300);
  assert.equal(phone.threads.Leo.messages.length,80);
  assert.equal(phone.threads.Leo.unread,40);
  phone.read('Leo');
  assert(phone.send('Leo','你好！'));
  phone.tick(1);
  assert.equal(phone.threads.Leo.unread,1);
  assert.equal(phone.posts.length,40);
  assert.equal(new Set(phone.posts.map(p => p.event || -p.day)).size,40);
  assert.equal(phone.newPosts,40);
  assert.equal(setup().phone.threads.Leo.messages.length,0);
});

test('Public cameras restore the player view and visibility even when a draw fails', () => {
  const camera = new PerspectiveCamera(30, 390 / 844, .048, 1200);
  camera.position.set(4, 2, 8);
  camera.lookAt(0, 1, -2);
  camera.userData.scope = true;
  camera.updateMatrixWorld();
  const before = camera.clone();
  const group = new Group();
  group.visible = false;
  const cast = [{ group }];
  function draw() {
    assert.equal(group.visible, true);
    assert.equal(camera.userData.scope, false);
    assert(!camera.position.equals(before.position));
    throw new Error('interrupted exposure');
  }
  for (const kind of Object.keys(stories)) {
    if (kind === 'cover') continue;
    assert.throws(() => newsPhoto(kind, camera, null, draw, cast), /interrupted exposure/);
    assert.equal(group.visible, false);
    assert.equal(camera.userData.scope, true);
    assert.equal(camera.fov, before.fov);
    assert(camera.matrixWorld.equals(before.matrixWorld));
    assert(camera.projectionMatrix.equals(before.projectionMatrix));
  }
  for (const kind of ['cover', 'portrait', 'bridgePhoto', 'breakfast']) {
    assert.equal(newsPhoto(kind, camera, null, draw, cast), undefined);
  }
});

test('Message chime is a bounded half-second mono signal at 24 kHz', async () => {
  const {phoneChime} = await import('../src/chime.js');
  const signal = phoneChime();
  assert.equal(signal.length, 12000);
  assert(signal.every(v => Math.abs(v) <= 1));
  assert(signal.some(v => Math.abs(v) > .5));
});
