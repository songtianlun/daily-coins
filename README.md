# 今天的财富 · Daily Coins

You get 86,400 coins a day, one per second. Watch a cat throw them away, and see how many you have left.

每个人每天都有 86,400 枚金币，一秒一枚。打开网页，看猫猫一枚一枚把它们扔进垃圾桶。

![预览](docs/preview.png)

![六个角色](docs/cast.png)

- 按浏览器时区计算到当地午夜还剩多少秒，也可以在设置里换时区
- 可选猫猫、鸭子、兔子、熊猫、柴犬、青蛙
- 角色有固定长度的骨骼，够远处的金币靠弯腰和移重心，见 `public/characters.js`
- 小桌上摆着这一分钟的 60 枚，每秒拿走一枚；拿完就从金币堆里取一枚，换成新的 60 枚
- 金币堆按剩余比例缩小，共画 1,440 枚，每分钟少一枚
- 中文和英文界面，默认跟随浏览器语言，可在设置里切换；文案都在 `public/i18n.js`
- 天色跟随所选时区的当地时间
- 夏令时切换日按真实的 23 或 25 小时计算

纯静态网页，没有依赖，也不需要构建。设置只保存在浏览器本地。访问统计使用 Google Analytics，代码在 `public/index.html`；自己部署时请换成你的衡量 ID 或删掉。

## 本地预览

```bash
python3 -m http.server 8000 -d public
```

## 部署到 Cloudflare

在 Cloudflare 控制台的 Workers & Pages 里连接这个仓库：

- **Workers**：构建命令留空，部署命令用默认的 `npx wrangler deploy`，配置已写在 `wrangler.jsonc`
- **Pages**：构建命令留空，输出目录填 `public`

## 字体

Fredoka 与站酷快乐体（ZCOOL KuaiLe），均为 SIL OFL 1.1 许可，许可证在 `public/fonts/`。
Fredoka 保留了基本拉丁字符，快乐体只保留了页面用到的字。修改中文标题、按钮或底部文案后，新出现的字会回退到系统字体，需要重新裁剪字体。
