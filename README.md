# 绿邮群控 · lvyou-smsweb

把家里或办公室的几块绿邮 X31 板子放进一个网页里管理：看它们在线不在线、收短信、打电话、听录音、给卡保号；板子出问题的时候，它还会自己判断一下要不要动手。

不用再一块一块地打开板子后台，也不用为了看一眼短信去翻手机。

> **两个名字容易混**：**绿邮** 是这套网页面板（本仓库）；**绿芽 / lvyatech** 是做板子和固件的厂商。面板通过局域网和板子通信，不依赖厂商的云服务。

---

## 它能帮你做什么

### 板子的状态一眼扫完

- 所有板子在同一个页面：在线还是掉线、固件版本、两张卡分别是什么运营商、信号几格、卡能不能用。
- 颜色区分轻重：正常绿色；无卡是弱的黄色，不算故障；拒绝、欠费、停机这类才用红色。
- 卡片顺序可以拖动，首页、设置页、下拉框都跟着同一个顺序，不会各排各的。

### 短信

- 选板子、选卡、填号码就能发；收件人能记住，下次不用重填，也可以直接从通讯录里挑。
- 板子收到的短信自动进面板，按板子、卡槽、方向、关键词都能筛。
- 首页右边有实时短信，10 秒自动刷新，也可以点「立即刷新」。
- 发出去了没有、走到哪一步都看得到：已交给板子 → 板子已发出 → 已提交运营商 → 送达或失败。
- 配了 Bark，收短信、发送成功或失败都会推到 iPhone。

### 电话

- 通话记录带录音，网页里直接播放、下载、删除，不用再去板子后台翻。
- 电话响的时候可以在面板上接听、挂断、放一段语音、按数字键。
- 可以让面板替你接听并录音，最长 60 秒（板子自带的模式只有 15 秒），挂断后录音自动传回面板。
- 来电、未接来电，首页顶部直接提示，同时推到手机。

### 号码、通讯录和保号

- 每张卡的本机号、套餐备注、分组都能记下来；板子离线也能先填。
- 通讯录支持一个人多个号码、分组、收藏；短信和通话记录里直接显示姓名。
- **保号**：按卡记下「上次有效使用日期」，到期自动发一条短信。默认周期是 **5 个月零 15 天**，可以自己改。
  - 每张卡单独开关，默认关闭，要自己去启用。
  - 启用时会记下这张卡的身份，之后换了卡就不会继续自动发。
  - 只有确认发出去了才更新日期；结果不明时会提醒你，不会自动反复重发，避免重复扣费。
  - 短信本身可能产生漫游费，运营商是否把它算成「有效使用」需要你自己核对。

### 板子出问题的时候

- 卡槽报 SIM 错误时，面板先观察半分钟，确认不是一时抖动，再决定重启卡槽还是提示你处理；同一天不会反复重启。
- 板子刚开机联网、或者时钟跑偏时会自动对时，校完再读一次确认。
- 板子长时间没消息时才去补拉一次记录；平时靠板子自己报心跳，不会定时去骚扰它。
- 一套只读自检脚本，能回答「面板、五块板、短信和通话现在到底有没有问题」。

---

## 界面

| 页面 | 用来做什么 |
|---|---|
| **设备** | 板子卡片 / 号码列表两种视图、搜索与分组、批量操作、发短信、拨号、实时短信、来电提示 |
| **短信** | 短信记录，按板子 / 卡槽 / 方向 / 关键词筛选，发送状态跟踪 |
| **通话** | 通话记录、录音播放与下载、正在响铃或通话中的线路接管 |
| **保号** | 分卡设置上次使用日期、周期和收件人，查看下次日期与发送状态 |
| **设置** | 通讯录管理、界面与主题、设备接入、Bark 推送、通话录音、SIM 异常自愈 |

顶部导航只有这五个；通讯录在「设置 → 通讯录」里进去，点「返回设置」回到设置页。

**快捷键**

| 键 | 作用 |
|---|---|
| `Ctrl/Cmd + K` | 聚焦搜索框 |
| `Space` | 设备卡片全选 / 取消全选 |
| `Delete` | 批量删除选中设备 |
| `R` | 刷新设备列表 |
| `Esc` | 关闭当前弹窗 |

**设备详情里能做的事**

- **运行状态**（按需读一次，不轮询）：固件版本、运行时长、剩余内存、当前联网通道、WiFi、每日重启时间、两个卡槽的状态 / 信号 / 运营商 / 本机号。
- **卡槽与网络**：重启卡槽、卡槽通电 / 断电、卡槽联网开关。
- **维护**：整机重启、每日定时重启开关与时间、快速拨打。
- **批量**（首页选中板子后）：设置 WiFi、升级固件、改配置、开启消息推送、关闭卡槽联网、改板子管理员密码。

所有会动板子的操作都要二次确认，并写进审计日志。

---

## 装起来

### 用 Docker（推荐）

要让 ARM64 主机在主分支更新后自动部署，可参考 [N1 自动部署说明](./docs/auto-deploy.md)。

```bash
git clone https://github.com/iamvicliu/lvyou_smsweb.git
cd lvyou_smsweb

# 面板登录密码，不设置则默认 admin
echo "BMUIPASS=你的强密码" > .env

docker compose up -d --build      # 构建并启动 lvyou-smsweb:local
docker compose logs -f
```

装好后访问 `http://<主机IP>:8000/`。容器使用 host 网络，这样才能扫描局域网；数据存在 `./data`。

### 用安装脚本

适用于 Ubuntu / Debian：

```bash
sudo bash install.sh install
```

安装时会问端口（默认 8000）和登录密码。

```bash
sudo bash install.sh status    # 查看状态
sudo bash install.sh restart   # 重启
sudo bash install.sh logs      # 查看日志
lvyou pass                     # 更改密码
lvyou port                     # 更改端口
lvyou config                   # 查看配置
```

### 手动部署

```bash
cd backend && pip install -r requirements.txt
cd ../frontend && pnpm install && pnpm run build
cd .. && ./start.sh            # 可选：./start.sh 9000 指定端口
```

录音转 MP3 需要 `ffmpeg`。容器里没有的话，可以放在数据目录的 `bin/ffmpeg`，或用 `BMRECORDINGFFMPEG` 指定路径；找不到时保留 AMR 原文件，Safari 能直接播放。

---

## 新板子怎么接进来

把板子扫描进面板之后，选中它点「开启消息推送」，面板会自动把推送地址和消息号写进板子，并回读确认。

只有跨网段、桥接网络这类算不出面板地址的情况，才需要手敲命令：

1. **把推送地址指向本面板**（`<BOARD_TOKEN>` 是板子的管理员 Token）：

   ```
   GET http://<板子IP>/ctrl?token=<BOARD_TOKEN>&cmd=setinf
       &p1=http://<面板IP>:<端口>/webhook?k=<WEBHOOK_TOKEN>&p2=post&p3=json
   ```

   用 `cmd=askinf` 复查，`method` 应为 `1`、`ctype` 应为 `1`。

2. **打开消息号上报**：

   ```
   GET http://<板子IP>/ctrl?token=<BOARD_TOKEN>&cmd=setallmsgcode
       &p1=204,205,209,402,501,502,503,601,602,603,620,621,622,623,695,696,998&p2=on&p3=replace
   ```

   用 `cmd=askallmsgcode` 复查。少一个消息号就少一类事件：没有 `998` 面板不知道板子在线，没有 `501/502` 短信进不了面板，没有 `209` 就收不到 SIM 异常通知。

3. **录音上传**（只有用面板录音时才需要）：在「设置 → 通话录音」里看上传地址，下发到板子。上传令牌随时可以换。

短信回执依赖板子的 `402`（板子已处理）和 `502/503`（运营商回执）；只在面板点发送，拿到的响应只有 `type=401 / sending...`。

---

## 常见问题

| 现象 | 优先检查 |
|---|---|
| 板子在线但短信不进面板 | 板子是否开了 `501/502`，推送地址是否指向本面板（跑一遍自检脚本对账） |
| 短信只在通话后才出现 | 板子用的是 Bark 自定义模板，面板会解析文本并补拉；仍缺就查推送地址 |
| Bark 不推送 | 跑面板的主机能不能上外网；短信入库本身不依赖 Bark |
| 录音只有 15 秒 | 用的是板子自带「接听并录音」，改开面板的自动接听 / 录音，上限 60 秒 |
| 开了自动接听，人抢不到电话 | 板子会先接走；不想这样就把那张卡的自动接听改回「不自动」 |
| 保号保存失败 | 板子离线时无法核验卡的身份，等它上线再启用 |
| 面板里的条数和板子对不上 | 用自检脚本逐条对账，不要只看设备卡片上的缓存 |
| 登录一段时间后失效 | 默认 30 天有效期，访问自动续期；改 `BMTOKENTTL` 可调整 |
| 板子时间老是跑偏 | 面板会在板子联网和时钟异常时校时；仍偏差就看板子是否刚断电重启 |

---

## 技术说明

### 架构

- **后端**：FastAPI + SQLAlchemy + SQLite + httpx
- **前端**：Vue 3 + Vite + Pinia + Vue Router + axios
- **部署**：systemd / Docker，容器与日志固定使用北京时间（Asia/Shanghai）

板子和面板之间由**板子主动推送**事件（短信、来电、心跳、SIM 异常），面板只在下发指令时访问板子。短信、通话这类关键记录，面板收到推送后入库，必要时用查询命令补拉并去重。

### 模块地图

```
backend/
├── main.py           # FastAPI 入口、中间件、生命周期
├── config.py         # 环境变量
├── device_client.py  # 板子通信（token / 配置 / OTA / WiFi）
├── messages.py       # 短信与通话入库、补拉、推送解析
├── keepalive.py      # 按卡保号，定时检查与发送
├── autorecord.py     # 面板接听来电并录音
├── recordings.py     # 录音存储与 AMR→MP3
├── simguard.py       # 209 SIM 异常自愈
├── clockguard.py     # 板子时钟校正
├── linkhealth.py     # 链路健康缓存
├── pushhealth.py     # 推送成功率与失败重试
└── routes/           # auth / devices / scan / config / settings / messages
                      # recordings / control / contacts / overview
```

```
frontend/src/
├── views/        # Dashboard / Numbers / Messages / Calls / Keepalive / Contacts / Settings
├── components/   # 设备卡片、实时短信、来电面板、录音播放器、各类弹窗
├── composables/  # 业务逻辑与键盘快捷键
├── stores/       # Pinia
└── styles/
```

### 环境变量

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `SERVER_PORT` | 8000 | 服务端口 |
| `BMUIUSER` | admin | 面板登录用户名 |
| `BMUIPASS` | admin | 面板登录密码，建议首次部署就改掉 |
| `BMDEVUSER` / `BMDEVPASS` | admin | 访问板子 `/ctrl` 的凭据 |
| `BMDB` | /opt/board-manager/data/data.db | SQLite 数据库路径 |
| `BMSTATIC` | /opt/board-manager/static | 前端静态文件目录 |
| `BMPANELURL` | （自动推断） | 面板对板子可达的地址，用于生成推送和录音上传地址；桥接网络算不出来时手动指定 |
| `BMHTTPTIMEOUT` | 5.0 | 访问板子的超时（秒） |
| `BMSCANCONCURRENCY` | 64 | 扫描并发数 |
| `BMSMSRATELIMIT` | 10 | 短信频率限制（次 / 分钟） |
| `BMDIALRATELIMIT` | 5 | 拨号频率限制（次 / 分钟） |
| `BMLOGINRATELIMIT` | 5 | 登录频率限制（次 / 分钟） |
| `BMSMSMAXLEN` | 500 | 单条短信长度上限 |
| `BMTOKENTTL` | 2592000 | 登录有效期（秒，默认 30 天） |
| `BMALLOWORIGINS` | （空） | CORS 允许的源 |
| `BMSIMGUARD` | 1 | 设为 0 关闭 SIM 异常自愈 |
| `BMRECORDINGMAX` | 8388608 | 单个录音上传大小上限（字节） |
| `BMRECORDINGSDIR` | `<数据目录>/recordings` | 录音存放目录 |
| `BMRECORDINGFFMPEG` | （自动查找） | 指定 ffmpeg 路径 |
| `BMAUTOSCAN` | 1 | 设为 0 关闭自动扫描 |
| `BMAUTOSCANINTERVAL` | 900 | 自动扫描间隔（秒） |
| `BMMETRICS_TOKEN` | （空） | 设置后 `/metrics` 需要携带该 Token |
| `BMAUDITLOGFILE` | `<数据目录>/audit.log` | 审计日志路径 |

### 安全

- 密码、Webhook Token、上传令牌都不回显完整值；访问日志里的 `k=` 会掩码成 `k=***`
- 认证使用 httpOnly Cookie + CSRF Token
- 设备 IP 必须在本机子网范围内（SSRF 防护）
- 登录、短信、拨号、OTA 各自独立限流
- 审计日志为结构化 JSON，支持轮转

### 自检

想确认面板、每块板、信号和记录入库都正常，跑这个**只读**脚本：

```bash
cd <仓库目录>
./scripts/selfcheck.sh
```

它会检查面板健康、Bark 能不能通、每块板的心跳 / 时钟 / 存储 / 推送开关 / 推送地址，再把板子上的短信和通话与面板数据库逐条对账。全程只读，不发短信、不拨号、不重启卡槽。细节见 [docs/selfcheck.md](./docs/selfcheck.md)。

### 部署与升级

本仓库从 **v6.0.0** 起使用自己的版本号（上游停在 v5.2），镜像名是 `iamvicliu/lvyou-smsweb`，和板子固件的版本号没有关系。

- 从本仓库直接构建镜像：`docker compose up -d --build`，标签是 `lvyou-smsweb:local`。
- 需要用脚本构建多平台镜像时：`./build-docker.sh -t v6.0.0`（加 `-p` 才会推送到 Docker Hub）。
- 需要固定一个可回滚的版本时，可以自己打标签，例如：

  ```bash
  docker build -t lvyou-smsweb:<日期或版本> .
  docker tag lvyou-smsweb:<日期或版本> lvyou-smsweb:local
  ```

- 升级前备份数据目录里的 `data.db`，出问题时把镜像和数据库一起回退即可。
- 板子固件走厂商（绿芽）的升级通道，面板只负责下发和读回版本，不是同一个版本号体系。

---

## 来历与许可

这套面板最初从 [lovexme/lvyou_smsweb](https://github.com/lovexme/lvyou_smsweb) 的 v5.2 起步，之后按自己的用法持续改造，现在已经是独立维护的分支：设备详情、短信回执、通话录音、通讯录、保号、SIM 自愈、时钟校正、自检等都是自己加的。历史差异见 [CHANGELOG.md](./CHANGELOG.md)。

- 上游原作者：lovexme，MIT License
- 本分支：[iamvicliu/lvyou_smsweb](https://github.com/iamvicliu/lvyou_smsweb)，同样以 MIT License 发布
