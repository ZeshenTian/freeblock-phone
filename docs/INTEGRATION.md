# 接入游戏

## 消息

[示例日程](../demo/town.js)是最小的状态输入。创建手机后保持同一个状态对象，按帧先处理世界事件，再调用 `phone.tick(dt)`。时间单位为秒。关闭界面后也要继续更新，才能收提醒。

| 字段 | 如何填写 |
| --- | --- |
| day、t | 从 1 开始的天数和当天经过的秒数。时钟换算见 [town.js](../src/town.js)。 |
| people | 六个固定居民 ID 对应的状态，含 name、role、task 和各自的工作进度。task.place 对应 places 的键。 |
| player.portraits | 以居民 ID 索引的私人肖像回执，每项含 day、event、choice。 |
| events、serial | 按发生顺序追加含 id、day、time、kind 的事件。id 跨天严格递增，serial 同步到最后一个 id。 |
| baked、shopOpen、stock | 面包店当天是否已出炉、是否营业、还剩几份。 |

消息处理和发帖规则针对双桥镇六人编写。替换居民时要一起修改 [requests、stories 和回答规则](../src/phone-lines.js)、[晨间邀请](../src/phone.js)、[界面里的角色和地点映射](../src/handset.js)。私聊依赖本地规则。动态只从 stories 取文案，新增事件时不要把玩家输入或私有状态拼入公开字段。

## 界面与图片

照 [main.js](../demo/main.js) 初始化一次 townPhone，传入界面挂载与关闭方法、快捷键表、工具栏、地图、相册和声音接口。加载 [phone.css](../src/phone.css)，并保留示例基础样式中的 hidden、按钮重置和面板定位。使用界面时只调用返回对象的 `frame(dt, draw)`，它内部已经更新了手机。每个页面只挂载一次，它会注册窗口键盘监听器。

- **公开配图**。传入 `newsPhoto(kind, camera, canvas, draw, cast)`，返回含 src 和 alt 的对象，或不返回图片。使用 [Three.js 实现](../src/photos.js) 时请安装 three 并通过打包工具或 import map 解析该模块。提供透视相机、渲染画布、同步渲染函数和每项带 group 的角色 Map。按场景修改 scenes 机位。需要确保画布内容允许导出。
- **花桥原片**。在 bridgePhoto 事件发生时把含 day 和 src 的照片放到 diary.prints.roll。只有 cover 事件会让这张图进入公开动态。可选的 bridgePhotos 依赖玛尔塔模型的 group.userData.rangefinder.lens 以及吉诺的 group。其他角色模型可以自行实现相册。
- **私人肖像**。将照片放进传给界面的 roll，写好对应的 player.portraits 回执，再调用 `portrait({id, day, gift, reply})`。手机按居民和日期取图。不要向动态取景函数提供私人相册。
- **导航**。guide.destinations 中每个地点有 id 和 title。地图按钮调用 guide.show(index)，找人调用 guide.find(actor)，跟随调用 diary.follow(id)。示例显示地点文字，接入游戏时可换成地图或跟随镜头。
