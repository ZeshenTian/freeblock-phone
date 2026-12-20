import { timeOfDay } from './town.js';
import { answer, asksForUpdate, bakery, requests, stories } from './phone-lines.js';

export const messageLimit = 160;
const maxHistory = 80;
const maxNews = 40;
const stamp = w => ({day: w.day, time: timeOfDay(w.t)});

// One mailbox per playthrough. No private text, images or reminders enter
// the town ledger, the public feed, a browser save or a world export.
export function createPhone(w) {
  if (!w.player) throw new Error('Phone requires a player');
  const contacts = Object.keys(w.people);
  const threads = Object.fromEntries(contacts.map(id => [
    id, { messages: [], readThrough: 0, unread: 0, waiting: false, pending: null },
  ]));
  const posts = [];
  let lastEvent = 0, serial = 0, issue = 0, day = 0, latest = null, readPost = 0;

  function message(id, text, mine = false, extra = {}) {
    const thread = threads[id];
    const m = { ...stamp(w), serial: ++serial, mine, text, ...extra };
    thread.messages.push(m);
    if (thread.messages.length > maxHistory) {
      const removed = thread.messages.shift();
      if (!removed.mine && removed.serial > thread.readThrough) thread.unread--;
    }
    if (!mine) {
      thread.unread++;
      latest = { id, message: m };
    }
    return m;
  }

  function post(kind, event) {
    if (!Object.hasOwn(stories, kind)) return;
    const [author, text, stop] = stories[kind];
    posts.unshift({ kind, serial: ++issue, event: event.id, day: event.day, time: event.time, author, text, stop,
      photoDay: kind === 'cover' ? event.day : undefined });
    if (posts.length > maxNews) posts.pop();
  }

  function notify(id, event) {
    const {reply, stop} = requests[id];
    const photoDay = id === 'Marta' || id === 'Bianca' ? event.day : undefined;
    threads[id].waiting = false;
    message(id, reply, false, {event: event.id, stop, photoDay});
  }

  function sync() {
    if (day !== w.day) {
      day = w.day;
      if (w.people.Gabriella.task.baking) {
        post('morning', { day, time: timeOfDay(0) });
        if (day === 1) message('Gabriella', '早呀！今天第一炉还没好，出炉的时候叫你吗？', false, {invite: true});
      }
    }
    if (lastEvent === w.serial) return;
    for (const event of w.events) {
      if (event.id <= lastEvent || !event.kind) continue;
      post(event.kind, event);
      for (const id of contacts) {
        const thread = threads[id];
        if (!thread.waiting || event.kind !== requests[id].kind) continue;
        // A very fast delivery supersedes the "I'll let you know" typing cue.
        if (thread.pending?.request) thread.pending = null;
        notify(id, event);
      }
    }
    lastEvent = w.serial;
  }

  function send(id, raw) {
    if (!Object.hasOwn(threads, id) || typeof raw !== 'string') return false;
    const text = raw.trim();
    const thread = threads[id];
    if (!text || text.length > messageLimit || thread.pending) return false;
    sync();
    const invite = thread.messages.at(-1)?.invite;
    message(id, text, true);
    const asking = asksForUpdate(id, text);
    const cancel = (thread.waiting || invite || asking) && /不用|不必|取消|别提醒|不要|别叫|别喊|算了/.test(text);
    const request = !cancel && (asking || (invite && /^(好[呀啊的哇]?|要|行|可以|嗯|麻烦你了)[！!。～~，,\s]*$/.test(text)));
    if (cancel) thread.waiting = false;
    let recent;
    if (request) {
      recent = w.events.findLast(e => e.day === w.day && e.kind === requests[id].kind);
      // Once the shop has closed the next opening is the useful one.
      if (id === 'Gabriella' && (!w.shopOpen || !w.stock)) recent = undefined;
      thread.waiting = !recent;
    }
    thread.pending = { text, request, recent, cancel, remaining: 0.85 };
    return true;
  }

  function tick(dt) {
    sync();
    if (!(dt > 0)) return;
    for (const id of contacts) {
      const thread = threads[id], pending = thread.pending;
      if (!pending || (pending.remaining -= dt) > 0) continue;
      thread.pending = null;
      if (pending.cancel) message(id, '好，那就不提醒了。');
      else if (pending.recent && id === 'Gabriella') {
        message(id, bakery(w), false, {stop: 'forno'});
      } else if (pending.recent) notify(id, pending.recent);
      else if (pending.request) message(id, requests[id].promise);
      else {
        const {text, ...extra} = answer(w, w.people[id], pending.text, thread.waiting);
        message(id, text, false, extra);
      }
    }
  }

  // Refer to the player's negative, never keep a second copy of a portrait.
  function portrait(shot) {
    const receipt = w.player.portraits[shot.id];
    if (!receipt || receipt.day !== shot.day || !Object.hasOwn(threads, shot.id)) return;
    const thread = threads[shot.id];
    if (thread.lastPortrait === receipt.event) return;
    thread.lastPortrait = receipt.event;
    message(shot.id, shot.gift ? '这张送给你。' : '照片给你，收好啦！', true,
      {portraitDay: shot.day, event: receipt.event});
    message(shot.id, shot.reply, false, {event: receipt.event, receipt: true});
  }

  sync();
  return {
    contacts, threads, posts, tick, send, portrait,
    read(id) {
      threads[id].readThrough = serial;
      threads[id].unread = 0;
    },
    readNews() { readPost = issue; },
    get newPosts() { return Math.min(posts.length, issue - readPost); },
    get unread() { return contacts.reduce((n, id) => n + threads[id].unread, 0); },
    get latest() { return latest; },
    get serial() { return serial; },
    get issue() { return issue; },
  };
}
