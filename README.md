# 菜鸡Bot 🐤 — 你的个人 AI 助手

<p align="center">
  <img src="docs/assets/caiji-bot-logo.png" alt="菜鸡Bot logo" width="360">
</p>

菜鸡Bot 是运行在你自己设备上的个人 AI 助手：一个 Gateway 串起模型、工具、消息渠道和配套 App。通过微信直接和它对话，它帮你管理日程、记账、陪练英语、跑定时任务。

> 本项目是 [OpenClaw](https://github.com/openclaw/openclaw) 的个人定制版（MIT 许可，版权声明见 [LICENSE](LICENSE) 与 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)）。内部包名、`~/.openclaw` 状态目录、`OPENCLAW_*` 环境变量与插件协议保持与上游一致，以兼容官方插件生态（含腾讯微信插件）。上游文档同样适用：[docs.openclaw.ai](https://docs.openclaw.ai)。

## 核心功能

| 功能             | 说明                                                                             |
| ---------------- | -------------------------------------------------------------------------------- |
| 📅 日程管理      | 微信里说一句话即可建日程；Control UI 内置 Kanban 看板（workboard）；到点微信提醒 |
| 💰 记账          | 导入支付宝 / 微信官方账单（CSV/Excel），自动解析、分类、去重入账，生成月度报表   |
| 🗣️ 英语陪练      | 美式发音语音陪练（Edge neural TTS），纠错 + 地道表达 + 场景对话                  |
| 🔄 junanex 同步  | 定时抓取 junanex 账户数据，自动更新 shuangshuangstore 的 dashboard 分支          |
| 🧠 DeepSeek 驱动 | 默认模型 `deepseek/deepseek-v4-pro`，OpenAI 兼容接口                             |
| 📲 微信远程控制  | 扫码登录个人微信（腾讯官方 iLink 插件，仅私聊），随时随地发消息指挥              |
| ⬆️ 一键更新      | `openclaw update` 从本仓库拉取最新代码，分步进度显示，微信发「更新」也能触发     |

## 安装（macOS）

前置：Node.js 22.22.3+ / 24.15+ / 25.9+，pnpm。

```bash
git clone https://github.com/SuperGokou/personalclaw.git
cd personalclaw
pnpm install
pnpm build
node openclaw.mjs onboard --install-daemon
```

完整部署步骤（DeepSeek key、微信扫码、TTS、看板启用）见 [SETUP-MAC.md](SETUP-MAC.md)。

## 快速开始

```bash
node openclaw.mjs gateway status
node openclaw.mjs dashboard   # 打开 Control UI（http://localhost:18789）
```

## 更新

```bash
node openclaw.mjs update      # git 拉取 → 安装依赖 → 构建 → 自检 → 重启，带进度显示
```

也可以直接在微信里对菜鸡Bot 说「更新」。

## 安全

- 所有入站消息视为不可信输入；未知发信人默认需要配对审批：`openclaw pairing approve <channel> <code>`
- DeepSeek key、junanex 凭据、GitHub token 一律走环境变量 / 本地配置，绝不提交进仓库
- 对外暴露 Gateway 前请阅读上游 [安全指南](https://docs.openclaw.ai/gateway/security)

## License

MIT — 原始版权归 OpenClaw Foundation 所有，见 [LICENSE](LICENSE)。
