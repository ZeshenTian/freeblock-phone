# FreeBlock Phone · 双桥镇手机

[FreeBlock](https://github.com/ZeshenTian/freeblock) Day 19 的游戏内手机。给面包店主回一句「好呀」，等面包出炉，她会主动发来消息。镇上的人能在动态里看到面包出炉的消息，只有你能看到她给你的回复。

An in-game phone for six NPCs with private chats, event reminders, a public feed and optional Three.js scene captures. The browser demo runs locally in Chinese. No API key or model is required.

## 跑起来

使用 Node.js 22 或更高版本。示例使用浏览器原生模块，启动时无需安装依赖。

```sh
git clone https://github.com/ZeshenTian/freeblock-phone.git
cd freeblock-phone
npm start
```

打开 [本地示例](http://127.0.0.1:8419/)。手机默认展开，按 **T** 打开或收起，按 **Esc** 退出大图或收起手机。

1. 点加布里埃拉，回复「好呀」。收到她的确认后收起手机，等出炉通知，点通知回到对话。
2. 让玛尔塔「拍好发我看看」。等她发来花桥照，点开看大图。比安卡选好封面后，动态里会出现同一张图。
3. 问吉诺「你在哪儿？」。点「去找吉诺」查看他的位置。点动态里的地点也能查看地址。

第一次发消息或查看动态时，示例日程开始运行。约 42 秒过一天，刷新页面重置。示例用固定日程、地点文字和程序绘制的明信片演示接入方式。原游戏的三维街景、人物模型、头像、截图和完整居民模拟不在本仓库中。

## 接到自己的游戏

只要消息逻辑，可以直接调用 [createPhone](src/phone.js)。这里用示例日程当作游戏的事件来源。

```js
import { createPhone } from './src/phone.js';
import { exampleTown } from './demo/town.js';

const town = exampleTown();
const phone = createPhone(town.state);
town.begin();
phone.send('Gabriella', '好呀');
for (let i = 0; i < 80; i++) {
  town.step(0.05);
  phone.tick(0.05);
}
console.log(phone.threads.Gabriella.messages.at(-1).text);
console.log(phone.posts[0].text);
```

- [消息与提醒](src/phone.js)按事件编号去重。每人保留 80 条消息、一个待办提醒，动态保留 40 条。私聊和动态分别计算未读，刷新后清空。
- [对话与发帖规则](src/phone-lines.js)按当前任务和事件回答问题。只向动态发布预先定义的公开文案。没有网络聊天、系统短信或真实通讯录访问。
- [手机界面](src/handset.js)管理草稿、快捷回复、图片查看、通知和按键。[示例入口](demo/main.js)连接游戏时钟、地点、相册和[提示音](src/chime.js)。
- [Three.js 拍照模块](src/photos.js)提供独立的动态取景和花桥底片接口。接入其他场景需要调整机位，详见[接入说明](docs/INTEGRATION.md)。

[运行及测试](RUNBOOK.md) · [试玩检查](docs/ACCEPTANCE.md) · [MIT License](LICENSE)
