# 菜鸡Bot — macOS 部署指南

按顺序执行即可从零跑起来。所有命令都在仓库根目录运行。

## 0. 前置

- macOS（Apple Silicon / Intel 均可）
- Node.js 22.22.3+ / 24.15+ / 25.9+（推荐 `brew install node`）
- pnpm（`npm i -g pnpm`）

## 1. 克隆与构建

```bash
git clone https://github.com/SuperGokou/personalclaw.git
cd personalclaw
pnpm install
pnpm build
```

## 2. 配置密钥（.env）

在仓库根目录创建 `.env`（已被 .gitignore 忽略，永不入库）：

```bash
DEEPSEEK_API_KEY=sk-你的key
# junanex 抓取任务用（可选，启用 junanex-sync 时必填）
JUNANEX_USERNAME=你的junanex账号
JUNANEX_PASSWORD=你的junanex密码
```

## 3. 初始化（onboard）

```bash
node openclaw.mjs onboard --install-daemon
```

- 模型选择 **DeepSeek API key**（会读取 .env 的 `DEEPSEEK_API_KEY`），默认模型 `deepseek/deepseek-v4-flash`
- 助手名字填 **菜鸡Bot**（写入工作区 IDENTITY.md，决定它在聊天中的自称）
- `--install-daemon` 会注册 launchd 服务，开机自启

## 4. TTS（美式发音，免费）

把 [config/caiji-bot.example.json5](config/caiji-bot.example.json5) 中的 `tts` 段合并进 `~/.openclaw/openclaw.json`，然后：

```bash
node openclaw.mjs gateway restart
node openclaw.mjs tts status   # 应显示 provider: microsoft
```

英语陪练时机器人会用 `en-US-AriaNeural` 美音发语音条。

## 5. 微信接入（腾讯官方插件）

```bash
node openclaw.mjs plugins install "@tencent-weixin/openclaw-weixin"
node openclaw.mjs channels login --channel openclaw-weixin
```

用手机微信扫码登录。注意：

- 仅支持**私聊**（插件不支持群聊）
- 登录 token 存在 `~/.openclaw`，不要把这台 Mac 的状态目录同步给别人
- 陌生发信人默认需要配对审批：`node openclaw.mjs pairing approve openclaw-weixin <code>`

## 6. 日程看板（workboard）

```bash
node openclaw.mjs plugins enable workboard
node openclaw.mjs gateway restart
node openclaw.mjs dashboard    # 打开 Control UI，左侧出现 Workboard 看板
```

微信里对菜鸡Bot 说「明天下午3点提醒我开会」即可建卡 + 定时提醒（schedule-assistant skill）。

## 7. 记账

把支付宝 / 微信支付官方导出的账单文件（CSV）发给微信里的菜鸡Bot，或放到 `~/.openclaw/ledger/inbox/`，然后说「记账」。报表：说「本月账单」。详见 [skills/bookkeeping/SKILL.md](skills/bookkeeping/SKILL.md)。

- 支付宝：App → 我的 → 账单 → 右上角 … → 开具交易流水证明 → 用于个人对账（邮箱收 CSV）
- 微信：我 → 服务 → 钱包 → 账单 → 常见问题 → 下载账单 → 用于个人对账

## 8. junanex 定时同步（可选）

`.env` 填好 `JUNANEX_USERNAME/PASSWORD` 后，对菜鸡Bot 说「启用 junanex 同步」，或手动建 cron 任务（详见 [skills/junanex-sync/SKILL.md](skills/junanex-sync/SKILL.md)）。需要这台 Mac 的 git 有权限 push 到 `SuperGokou/shuangshuangstore`。

## 9. 更新

```bash
node openclaw.mjs update
```

git 模式更新：拉取本仓库 main → 安装依赖 → 构建 → 自检（doctor）→ 重启 gateway，每一步带进度显示。也可以在微信里对菜鸡Bot 说「更新」。

## 10. 桌面 App（点图标即用）

一条命令编译并安装到「应用程序」：

```bash
bash scripts/install-caiji-mac-app.sh
```

完成后 `/Applications/CaijiBot.app` 就位，Finder、Dock、Spotlight 里显示为**菜鸡Bot**（图标即你的 logo）。双击图标启动，之后：

- Dock 里会出现菜鸡Bot 图标，点击打开主窗口（Control UI / 聊天 / 看板）
- 菜单栏也有常驻图标，`⌥ Space` 唤出快速聊天
- 首次启动 macOS 会依次询问通知、麦克风、屏幕录制、辅助功能权限——按需允许

前置：macOS 15+、Xcode 命令行工具（`xcode-select --install`）。首次编译 Swift 需要几分钟。

重装/更新 App（改了代码或 `git pull` 之后）：重新跑同一条命令即可，脚本会先退出旧进程再覆盖安装。

> App 内的 Sparkle 自动更新已**关闭**——上游的更新源会把菜鸡Bot 覆盖成原版 OpenClaw。App 和 Gateway 的更新统一走 `node openclaw.mjs update`（见第 9 节）。

App 是可选的：CLI 与 Gateway 不依赖它，微信控制也不需要它。

## 故障排查

```bash
node openclaw.mjs doctor          # 全面自检 + 自动修复建议
node openclaw.mjs gateway status  # gateway 状态
node openclaw.mjs channels status # 微信等渠道状态
```
