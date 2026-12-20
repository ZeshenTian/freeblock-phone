import { places } from './town.js';

// Only the author, public copy and a town map stop may leave a story.
// Each story refers to an action that already settled in the simulation.
export const stories = {
  morning: ['Gabriella', '今天先烤两份。开门的时候，我在这儿喊大家。', 'forno'],
  baked: ['Gabriella', '第一炉出炉了！两份热面包，趁热来拿吧。', 'forno'],
  qualified: ['Leo', '终于学会看火候了。师傅说，以后我能自己看店了！', 'forno'],
  delivered: ['Arturo', '过了花桥，花店的信也送到了。今天这趟路真香。', 'fiorista'],
  closed: ['Gabriella', '今天收摊了。明早路过拱廊，再来闻面包香吧。', 'forno'],
  cover: ['Bianca', '下期的明信片，选了玛尔塔今天在花桥拍的这张。', 'darsena'],
  market: ['Bianca', '钟楼广场刚卖出去一批明信片。谢谢来逛摊的街坊！', 'tower'],
};

// One request per neighbour. They can keep their word on a later day if
// the job never happens today. A reminder itself cannot settle a job.
export const requests = {
  Gabriella: {
    kind: 'baked', ask: '出炉叫我', pattern: /出炉|烤好|开门|面包/,
    promise: '好，下一炉烤好就叫你。', reply: '说好了要喊你的。刚开门，面包出炉啦！',
    stop: 'forno',
  },
  Marta: {
    kind: 'bridgePhoto', ask: '拍好发我看看', pattern: /照片|拍好|花桥|拍完/,
    promise: '好呀。等我在花桥按下快门，就给你发一张。', reply: '给你看！这是我从花桥上拍的。',
    stop: 'flower',
  },
  Gino: {
    kind: 'breakfast', ask: '吃上早饭告诉我', pattern: /早饭|早餐|面包|吃上/,
    promise: '行，玛尔塔把早饭送来我就告诉你。', reply: '收到早饭啦。那孩子还记得给我挑软的。',
  },
  Leo: {
    kind: 'shift', ask: '领到工钱告诉我', pattern: /工钱|工资|发薪/,
    promise: '好，这班拿到工钱，我就给你报个喜。', reply: '师傅把这班的工钱给我啦！',
    stop: 'forno',
  },
  Arturo: {
    kind: 'delivered', ask: '送到花店告诉我', pattern: /送到|送完|花店/,
    promise: '没问题。给花店送到信，我打个招呼。', reply: '这趟送到花店了，信已经交到手上。',
    stop: 'fiorista',
  },
  Bianca: {
    kind: 'cover', ask: '选好封面发给我', pattern: /封面|选好|明信片|收稿/,
    promise: '那就说好了，收到玛尔塔的花桥照、定了稿就发你。', reply: '选好了，玛尔塔的花桥照。做成明信片一定好看。',
    stop: 'darsena',
  },
};

const greetings = {
  Gabriella: '围裙上还有面粉，慢了半拍才回你。',
  Marta: '嗨，今天也带着相机吗？',
  Gino: '哎，是你啊。小字我看得慢，别急。',
  Leo: '嘿，差点把面粉蹭到屏幕上。',
  Arturo: '在呢。难得有一封是寄给我的！',
  Bianca: '正好，帮我想想，下一张明信片该拍哪儿？',
};

export function bakery(w, waiting = false) {
  if (w.people.Gabriella.off) return '今天已经收摊啦。明早再来吧。';
  if (!w.baked) return waiting ? '还在炉子里呢。记着要叫你的。' : '今天第一炉还没好。要不要出炉时叫你？';
  if (!w.shopOpen) return '今天已经收摊啦。明早再来吧。';
  return w.stock ? '今天开过炉了，还剩 ' + w.stock + ' 份面包。' : '最后一份也卖完啦。';
}

function whereabouts(p) {
  const { place, arrived } = p.task;
  const where = places[place][2];
  if (p.done) return '今天忙完了，我在' + where + '歇脚。';
  return (arrived ? '我在' : '我正往') + where + (arrived ? '。' : '走。');
}

function plans(w, p) {
  const place = p.task.place;
  if (p.off) return p.done ? '今天收工了，歇一会儿。你也早点休息。' : '我正往回走，今天的事忙完了。';
  switch (p.id) {
    case 'Gabriella': return w.baked ? bakery(w) : '正盯着烤箱呢，今天先烤两份。';
    case 'Marta':
      if (p.carrying) return '面包拿到了，得趁热送去给外公。';
      if (p.checkIn) return '我得先去见见外公，让他安心。';
      if (p.handed) return '照片交给比安卡了，我俩在书摊再看一遍。';
      if (place === 'print') return p.shot ? '带着花桥照去找比安卡，看看她喜不喜欢。' : '先到旧书摊修几张老照片，挣够买面包的钱。';
      if (place === 'order') return '去买热面包，外公还等着和我吃早饭呢。';
      if (place === 'portrait') return p.lead ? '试着给比安卡拍一张花桥的明信片。' : '想练练构图，拍一张花桥。';
      break;
    case 'Gino':
      if (place === 'counter') return '去书摊看看，想买一张外孙女拍的明信片。';
      if (!p.fed) return p.tired ? '站久了腿酸，换到梧桐树下等玛尔塔。' : '我在河边等外孙女，说好一起吃早饭的。';
      break;
    case 'Leo':
      if (place === 'till') return p.skill >= 2 ? '我已经能独自看店啦，火候刚好。' : '跟着师傅练一炉，别再烤焦了。';
      if (place === 'bench') return '站了一班，想在钟楼石阶歇歇脚。';
      break;
    case 'Arturo':
      if (place === 'letter') return '去旧书摊取件，看看比安卡有没有要带的话。';
      if (place === 'stop') return '帮街坊捎个口信。信里的话得当面讲。';
      if (place === 'round') return '去买点面包垫垫肚子，过桥还得走好远。';
      break;
    case 'Bianca':
      if (place === 'books' && p.issue === w.day) return '花桥照收到了，正在挑明信片用的纸。';
      if (place === 'books') return p.commission ? '在等一张能做明信片的花桥照。' : '给书摊上的明信片排排顺序。';
      if (place === 'square') return '带些明信片去钟楼广场摆摊。';
      break;
  }
  return '我这会儿要' + p.task.label + '。';
}

export function asksForUpdate(id, text) {
  const request = requests[id];
  return text === request.ask || (request.pattern.test(text) && /叫我|喊我|告诉我|说一声|提醒我|通知我|发我|发给我/.test(text));
}

export function answer(w, p, text, waiting) {
  if (/在哪|哪里|哪儿|位置|找你|怎么走|定位|在什么地方|where/i.test(text)) {
    return { text: whereabouts(p), location: true };
  }
  if (p.id === 'Gabriella' && /面包|还有|开门|出炉|收摊|烤好/.test(text)) {
    return { text: bakery(w, waiting), invite: !waiting && !w.baked && !p.off };
  }
  return { text: chat(w, p, text) };
}

function chat(w, p, text) {
  if (p.id === 'Gino' && /面包|早饭|早餐|吃了/.test(text)) return p.fed ? '吃上啦，是玛尔塔送的。' : '还没吃呢。' + plans(w, p);
  if (p.id === 'Marta' && /外公|早饭|早餐/.test(text)) return p.delivered ? '早饭已经交给外公啦。' : '还没送到。' + plans(w, p);
  if (p.id === 'Marta' && /拍好|拍完|花桥照/.test(text)) return p.shot ? '花桥那张已经拍好啦！' : '还没拍呢。' + plans(w, p);
  if (p.id === 'Leo' && /工钱|工资|发薪/.test(text)) return p.worked ? '这班的工钱已经拿到了！' : '这一班还没拿到钱。' + plans(w, p);
  if (p.id === 'Arturo' && /送到|送完|花店/.test(text)) {
    return w.events.some(e => e.day === w.day && e.kind === 'delivered') ? '送到啦，今天的信都送完了。' : '花店那封还没送到。' + plans(w, p);
  }
  if (p.id === 'Bianca' && /封面|选好|花桥照/.test(text)) return p.issue === w.day ? '选好了，就是玛尔塔拍的花桥。' : '今天的封面还没定。' + plans(w, p);
  if (/照片|好看|拍照|相片/.test(text)) {
    const last = w.player.portraits[p.id];
    if (last) return last.choice === 'gift' ? '你还把照片送给我了，谢谢你！' : '你拍的那张我收好啦，留个纪念。';
    return '碰面时帮我拍张照吧！' + whereabouts(p);
  }
  if (/在忙|做什么|干[嘛吗啥]|忙什么|计划|打算|行程|去哪|今天|接下来/.test(text)) return plans(w, p);
  if (/谢谢|多谢|辛苦/.test(text)) return '不客气，街上见！';
  if (/再见|回头见|拜拜|晚安/.test(text)) return '回头见，路上慢点。';
  if (/你好|早|嗨|在吗|哈[啰喽]|hello|^hi\b/i.test(text)) return greetings[p.id];
  return '收到啦。' + plans(w, p);
}
