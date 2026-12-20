import { createPhone, messageLimit } from './phone.js';
import { requests } from './phone-lines.js';
import { timeOfDay } from './town.js';

const paths = {
  phone: 'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2ZM10 18.5h4',
  people: 'M15 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM3 21v-1c0-3 3-5 8-5s8 2 8 5v1M18 5a4 4 0 0 1 0 7M21 15l1 2',
  news: 'M3 5h15v14a2 2 0 0 0 2 2H5a2 2 0 0 1-2-2ZM18 9h4v10a2 2 0 0 1-2 2M7 10h7M7 14h7M7 17h4',
  pin: 'M20 10c0 5-8 12-8 12s-8-7-8-12a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  chat: 'M20 13a6 6 0 0 1-6 6H9l-6 3V9a6 6 0 0 1 6-6h5a6 6 0 0 1 6 6ZM8 10h7M8 14h4',
  back: 'M15 5l-7 7 7 7', close: 'M6 6l12 12M18 6 6 18',
  send: 'M12 20V4M5 11l7-7 7 7',
  eye: 'M2 12q10-16 20 0Q12 28 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  bars: 'M3 19v-2M8 19v-6M13 19V9M18 19V5',
};
const icon = name => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + paths[name] + '"/></svg>';
const setText = (el, value) => {
  if (el.textContent !== value) el.textContent = value;
};
function element(tag, cls, text) {
  const el = document.createElement(tag);
  el.className = cls;
  if (text) el.textContent = text;
  return el;
}
function badge(el, count) {
  el.hidden = !count;
  setText(el, count > 99 ? '99+' : String(count));
}
const shell = [
  '<div class="phone-top"><time></time><i></i><span>' + icon('bars') + ' 双桥镇</span></div>',
  '<header class="phone-hero"><div><small></small><strong></strong></div></header>',
  '<header class="phone-chat-head" hidden>',
    '<button data-act="back" aria-label="返回">' + icon('back') + '</button>',
    '<div class="phone-contact"></div>',
    '<button data-act="follow">' + icon('eye') + ' 跟随</button>',
  '</header>',
  '<button data-act="close" aria-label="收起手机" title="收起手机 (Esc)">' + icon('close') + '</button>',
  '<main class="phone-pages" tabindex="0"></main>',
  '<button data-act="latest" hidden></button>',
  '<nav aria-label="手机"><button data-tab="contacts">' + icon('people') + '联系人<b hidden></b></button>',
    '<button data-tab="news">' + icon('news') + '小镇动态<b hidden></b></button></nav>',
  '<div class="phone-editor" hidden><div class="suggestions"></div>',
    '<form autocomplete="off"><input type="text" aria-label="写消息" placeholder="写消息…" enterkeyhint="send" maxlength="' + messageLimit + '">',
    '<button type="submit" aria-label="发送" title="发送 (Enter)" disabled>' + icon('send') + '</button></form>',
  '</div>',
].join('');

export function townPhone({life, ui, camera, canvas, guide, diary, roll, tools, audio, newsPhoto}) {
  const w = life.state, phone = createPhone(w), drafts = new Map();
  const scenes = new WeakMap();
  let photographed = 0;
  const toggle = element('button', '');
  toggle.id = 'phone-toggle';
  toggle.setAttribute('aria-keyshortcuts','T');
  toggle.innerHTML = '<kbd>T</kbd>' + icon('phone') + '手机<b hidden></b><i hidden></i>';
  const alert = element('button', '');
  alert.id = 'phone-notice';
  alert.hidden = true;
  tools.append(toggle, alert);
  const screen = element('section', '');
  screen.id = 'handset';
  screen.tabIndex = -1;
  screen.setAttribute('role', 'dialog');
  screen.setAttribute('aria-modal','true');
  screen.setAttribute('aria-label','双桥镇手机');
  screen.innerHTML = shell;
  const get = selector => screen.querySelector(selector);
  const pages = get('main'), latest = get('[data-act=latest]');
  const input = get('input'), submit = get('[type=submit]');
  const suggestions = get('.suggestions'), contact = get('.phone-contact');
  const chatHead = get('.phone-chat-head'), hero = get('.phone-hero');
  const newsTab = get('[data-tab=news]'), contactsTab = get('[data-tab=contacts]');
  const viewer = element('dialog','phone-viewer');
  viewer.setAttribute('aria-label','查看照片');
  viewer.onclick = () => viewer.close();
  viewer.onclose = () => {
    viewer.replaceChildren();
    checkRead();
  };
  screen.append(viewer);
  const stops = new Map(guide.destinations.map((p,i) => [p.id, {...p, index:i}]));
  let tab = 'contacts', selected = '', last = phone.latest, noticeTime = 0;
  let version = '', newsAnchor = null, unreadKey = '', lastDay = w.day;
  function avatar(id) {
    const face = element('i', 'phone-avatar face-' + id, w.people[id].name[0]);
    face.setAttribute('aria-hidden', 'true');
    return face;
  }
  function heading(id, detail) {
    const person = w.people[id], title = element('span', 'phone-name');
    title.append(element('strong','',person.name),element('small','',detail));
    return title;
  }
  function when(m) {
    return (m.day === w.day ? '' : '第' + m.day + '天 ') + m.time;
  }
  function button(cls, action, label, glyph) {
    const el = element('button',cls);
    el.dataset.act = action;
    if (glyph) el.innerHTML = icon(glyph);
    el.append(label);
    return el;
  }
  function mapButton(stop) {
    const link = button('phone-map','map',stops.get(stop).title,'pin');
    link.dataset.stop = stop;
    return link;
  }
  function picture(src, alt, portrait = false) {
    if (!src) return element('small','photo-expired','这张照片已移出底片');
    const open = button('phone-photo','photo','');
    open.setAttribute('aria-label','查看' + alt);
    const image = element('img','');
    // Reserve the exposure's actual geometry before measuring the scroll
    // position. Decoding a new JPEG must not push its caption off screen.
    image.width = 900;
    image.height = portrait ? 1200 : 600;
    image.style.aspectRatio = portrait ? '3 / 4' : '3 / 2';
    image.src = src;
    image.alt = alt;
    open.append(image);
    return open;
  }
  const bridge = day => diary.prints.roll.find(p => p.day === day)?.src;
  function contacts() {
    const byTime = id => phone.threads[id].messages.at(-1)?.serial || 0;
    for (const id of [...phone.contacts].sort((a,b) => byTime(b)-byTime(a))) {
      const t = phone.threads[id], m = t.messages.at(-1), p = w.people[id];
      const row = element('button','phone-row');
      row.dataset.contact = id;
      const title = heading(id, drafts.get(id) ? '草稿 · ' + drafts.get(id) :
        m ? (m.mine ? '我：' : '') + m.text : p.role);
      const meta = element('span','phone-meta'), count = element('b','');
      if (m) {
        title.firstChild.append(element('em','',p.role));
        meta.append(element('time','',when(m)));
      }
      badge(count,t.unread);
      meta.append(count);
      row.append(avatar(id),title,meta);
      pages.append(row);
    }
  }
  function news() {
    for (const item of phone.posts) {
      const entry = element('article','phone-story');
      entry.dataset.post = item.serial;
      const post = element('div','');
      const author = button('phone-author','chat',w.people[item.author].name);
      author.dataset.contact = item.author;
      const chat = button('','chat','私聊','chat');
      chat.dataset.contact = item.author;
      chat.setAttribute('aria-label','私聊' + w.people[item.author].name);
      const links = element('div','phone-links');
      links.append(mapButton(item.stop),chat);
      post.append(author,element('time','',when(item)),element('div','phone-body',item.text));
      const scene = scenes.get(item);
      if (scene) post.append(picture(scene.src, scene.alt));
      else if (item.photoDay) post.append(picture(bridge(item.photoDay),'本期花桥明信片'));
      post.append(links);
      entry.append(avatar(item.author),post);
      pages.append(entry);
    }
  }
  function canSend() {
    submit.disabled = !input.value.trim() || !!phone.threads[selected]?.pending;
  }
  function conversation() {
    const p = w.people[selected], t = phone.threads[selected];
    contact.replaceChildren(avatar(selected),heading(selected,t.pending ? '正在输入…' : p.role));
    suggestions.replaceChildren();
    const quick = t.waiting ? '取消提醒' : requests[selected].ask;
    for (const label of [quick, '你在哪儿？', '在忙什么？']) {
      const b = button('','quick',label);
      b.disabled = !!t.pending;
      suggestions.append(b);
    }
    canSend();
    if (!t.messages.length) {
      const intro = element('div','phone-intro');
      intro.append(avatar(selected),element('strong','',p.name),element('small','',p.role + ' · 双桥镇'));
      pages.append(intro);
    }
    let date = 0;
    for (const m of t.messages) {
      if (date !== m.day) {
        date = m.day;
        pages.append(element('time','phone-day','第 ' + date + ' 天'));
      }
      const row = element('div','phone-line' + (m.mine ? ' mine' : ''));
      if (!m.mine) row.append(avatar(selected));
      const bubble = element('div','bubble');
      if (m.photoDay) bubble.append(picture(bridge(m.photoDay),'玛尔塔的花桥照'));
      if (m.portraitDay) bubble.append(picture(roll.find(s=>s.day===m.portraitDay && s.id===selected)?.src, p.name + '的街拍',true));
      bubble.append(element('span','',m.text),element('time','',m.time));
      if (m.stop) bubble.append(mapButton(m.stop));
      if (m.location) bubble.append(button('phone-map','meet','去找' + p.name,'pin'));
      row.append(bubble);
      pages.append(row);
    }
    if (t.pending) pages.append(element('div','phone-typing','正在输入…'));
  }
  const nearEnd = () => pages.scrollHeight - pages.scrollTop - pages.clientHeight < 14;
  // Keep the same story under the reader's eyes, including after a detour
  // to a private chat. New posts, expired images and dates can all resize it.
  function rememberStory() {
    if (pages.scrollTop < 12) return null;
    const edge = pages.getBoundingClientRect().top;
    for (const row of pages.children) {
      const box = row.getBoundingClientRect();
      if (box.bottom > edge) return {id: row.dataset.post, offset: box.top - edge};
    }
    return null;
  }
  function restoreStory(anchor) {
    const row = anchor && pages.querySelector('[data-post="' + anchor.id + '"]');
    if (row) pages.scrollTop += row.getBoundingClientRect().top - pages.getBoundingClientRect().top - anchor.offset;
    else pages.scrollTop = anchor ? pages.scrollHeight : 0;
  }
  function checkRead() {
    if (ui.modal !== 'phone' || viewer.open) return;
    if (selected && nearEnd()) phone.read(selected);
    if (!selected && tab === 'news' && pages.scrollTop < 12) phone.readNews();
    const count = selected ? phone.threads[selected].unread : tab === 'news' ? phone.newPosts : 0;
    latest.hidden = !count;
    if (count) setText(latest,count + (selected ? ' 条新消息 ↓' : ' 条新动态 ↑'));
    badge(newsTab.querySelector('b'),phone.newPosts);
    badge(contactsTab.querySelector('b'),phone.unread);
  }
  // A late image decode can grow a thread after the first layout. Follow
  // the bottom only while the reader has not moved away from it.
  function scrollToLastMessage() {
    pages.scrollTop = pages.scrollHeight;
    let pinned = pages.scrollTop;
    for (const image of pages.querySelectorAll('img')) {
      if (image.complete) continue;
      image.onload = () => {
        if (!pages.contains(image) || pages.scrollTop !== pinned) return;
        pages.scrollTop = pages.scrollHeight;
        pinned = pages.scrollTop;
        checkRead();
      };
    }
  }
  function render(reset = false) {
    const p = w.people[selected], t = phone.threads[selected];
    const key = [selected,tab,w.day,p?.role || w.people.Leo.role,
      selected ? t.messages.at(-1)?.serial : tab === 'news' ? phone.issue : phone.serial].join('/');
    if (!reset && version === key) return;
    version = key;
    const before = pages.scrollTop;
    if (!reset && tab === 'news' && !selected) newsAnchor = rememberStory();
    const atBottom = nearEnd(), focus = pages.contains(document.activeElement) ? document.activeElement : null;
    screen.dataset.view = selected ? 'thread' : tab;
    chatHead.hidden = get('.phone-editor').hidden = !selected;
    hero.hidden = get('nav').hidden = !!selected;
    contactsTab.setAttribute('aria-pressed',tab === 'contacts');
    newsTab.setAttribute('aria-pressed',tab === 'news');
    setText(hero.querySelector('strong'),tab === 'contacts' ? '联系人' : '小镇动态');
    setText(hero.querySelector('small'),'第 ' + w.day + ' 天');
    pages.replaceChildren();
    if (selected) {
      conversation();
      if (reset || atBottom) scrollToLastMessage();
      else pages.scrollTop = before;
    } else if (tab === 'news') {
      news();
      restoreStory(newsAnchor);
    } else {
      contacts();
      pages.scrollTop = reset ? 0 : before;
    }
    if (focus && !reset) {
      const story = focus.closest('[data-post]')?.dataset.post;
      const scope = story ? pages.querySelector('[data-post="' + story + '"]') : pages;
      const next = scope && [...scope.querySelectorAll('button')].find(b =>
        b.dataset.contact === focus.dataset.contact && b.dataset.stop === focus.dataset.stop && b.className === focus.className);
      (next || pages).focus({preventScroll:true});
    }
    checkRead();
  }
  function go(next, id = '') {
    if (tab === 'news' && !selected) newsAnchor = rememberStory();
    tab = next;
    selected = id;
    input.value = drafts.get(id) || '';
    screen.focus({preventScroll:true});
    render(true);
  }
  function open(id = '') {
    if (ui.modal || camera.userData.scope) return;
    const panel = ui.mount('phone',() => {
      if (viewer.open) viewer.close();
      screen.remove();
      selected = '';
    });
    panel.replaceChildren(screen);
    alert.hidden = true;
    tab = 'contacts';
    newsAnchor = null;
    go('contacts',id);
  }
  function send(text, typed = false) {
    if (!phone.send(selected,text)) return;
    if (typed) {
      drafts.delete(selected);
      input.value = '';
    }
    life.begin();
    render(true);
    if (typed) input.focus();
  }
  input.oninput = () => {
    if (input.value.trim()) drafts.set(selected,input.value);
    else drafts.delete(selected);
    canSend();
  };
  get('form').onsubmit = e => {
    e.preventDefault();
    if (!submit.disabled) send(input.value,true);
  };
  screen.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    const { act, contact, tab: next, stop } = b.dataset;
    if (contact) go(tab,contact);
    else if (next) {
      if (next === 'news') life.begin();
      go(next);
    } else if (act === 'close') ui.close();
    else if (act === 'back') go(tab);
    else if (act === 'quick') send(b.textContent);
    else if (act === 'photo') {
      const image = b.querySelector('img');
      viewer.replaceChildren(image.cloneNode(),button('','dismiss','收起照片','close'));
      viewer.showModal();
    }
    else if (act === 'follow') {
      const id = selected;
      ui.close();
      diary.follow(id);
    } else if (act === 'meet') {
      const actor = life.cast.get(selected);
      ui.close();
      diary.view.leave();
      guide.find(actor);
    } else if (act === 'map') {
      ui.close();
      diary.view.leave();
      guide.show(stops.get(stop).index);
    } else if (act === 'latest') {
      pages.scrollTop = selected ? pages.scrollHeight : 0;
      checkRead();
    }
  };
  pages.onscroll = checkRead;
  ui.shortcuts.set('KeyT', () => open());
  toggle.onclick = () => open();
  alert.onclick = () => open(last.id);
  canvas.addEventListener('pointerdown',e => {
    if (ui.modal !== 'phone' || e.button !== 0) return;
    e.stopImmediatePropagation();
    ui.close();
  },true);
  // Consume editing keys before the walker and the ordinary HUD see them.
  // Outside the input, hand a fresh movement press through on this same event.
  window.addEventListener('keydown',e => {
    if (ui.modal !== 'phone') return;
    if (viewer.open) {
      e.stopImmediatePropagation();
      return;
    }
    const editing = e.target === input;
    if (!e.isComposing && e.keyCode !== 229 && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if (!editing && !e.repeat && ['KeyW','KeyA','KeyS','KeyD','KeyR'].includes(e.code)) {
        ui.close();
        diary.view.leave();
        return;
      }
      if (e.code === 'Escape' || (!editing && e.code === 'KeyT')) {
        if (!e.repeat) ui.close();
        e.preventDefault();
      } else if (e.code === 'Tab') {
        const items = [...screen.querySelectorAll('button:enabled,input,main')].filter(el=>el.getClientRects().length);
        const i = items.indexOf(document.activeElement);
        if (i === -1 || i === (e.shiftKey ? 0 : items.length - 1)) {
          items[e.shiftKey ? items.length-1 : 0].focus();
          e.preventDefault();
        }
      } else if (e.code === 'Enter' && selected && e.target === screen) {
        input.focus();
        e.preventDefault();
      } else if (e.repeat && (e.code === 'Enter' || e.code === 'Space') && !editing) e.preventDefault();
    }
    e.stopImmediatePropagation();
  },true);

  function frame(dt, draw) {
    phone.tick(dt);
    // Expose only new events, even when the phone is closed. Dropping a
    // story from the bounded feed also releases its photograph.
    if (photographed !== phone.issue) {
      for (const item of phone.posts) {
        if (item.serial <= photographed) break;
        const scene = newsPhoto?.(item.kind, camera, canvas, draw, life.cast);
        if (scene) scenes.set(item, scene);
      }
      photographed = phone.issue;
    }
    if (ui.modal === 'phone') {
      setText(get('.phone-top time'),timeOfDay(w.t));
      render();
    }
    if (last !== phone.latest) {
      last = phone.latest;
      alert.hidden = true;
      if (phone.threads[last.id].unread && !ui.modal && !ui.hidden && !diary.view.selected) {
        const text = last.message.receipt ? '已收下你的照片，点开查看' : last.message.text;
        alert.replaceChildren(avatar(last.id),heading(last.id,text));
        alert.hidden = false;
        noticeTime = 4;
        audio.sample('message',0.145);
      }
    }
    if (!alert.hidden && ((noticeTime -= dt) <= 0 || ui.modal || lastDay !== w.day)) alert.hidden = true;
    lastDay = w.day;
    const key = phone.unread + '/' + phone.newPosts;
    if (key !== unreadKey) {
      unreadKey = key;
      if (ui.modal === 'phone') checkRead();
      badge(toggle.querySelector('b'),phone.unread);
      toggle.querySelector('i').hidden = phone.unread || !phone.newPosts;
      toggle.setAttribute('aria-label','手机' + (phone.unread ? '，' + phone.unread + ' 条未读' : phone.newPosts ? '，有新动态' : ''));
    }
  }
  return {frame, portrait: phone.portrait};
}
