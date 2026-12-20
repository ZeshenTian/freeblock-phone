# 本地运行

使用 Node.js 22 或更高版本和现代浏览器。执行 `npm start`，访问 http://127.0.0.1:8419/ 。终端按 Ctrl+C 停止。若端口已占用，在 macOS 或 Linux 下用 `PORT=8429 npm start` 更换端口。

示例只从本机加载 HTML、CSS 和 JavaScript。用 HTTP 服务启动，以便浏览器能加载 ES 模块。

## 测试

```sh
npm ci
npm test
```

测试会用到 Three.js。安装后可断网运行。开发时直接修改源码后刷新浏览器。检查页面交互请看[试玩清单](docs/ACCEPTANCE.md)。
