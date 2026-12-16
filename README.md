# dlut-webvpn-helper · 大连理工大学 WebVPN 链接转换助手

**在线访问**：<https://dlut-webvpn-helper.xyz>（打开即用，手机端可在微信 / QQ 或自带浏览器中直接访问，推荐收藏或添加到桌面）

纯本地运行的 **大连理工大学（DLUT）WebVPN 链接双向转换助手**：支持直接整段粘贴微信 / QQ 群通知，自动提取校内链接并完成 **内网 ↔ WebVPN** 双向加解密转换；同时提供零 DOM 依赖的共享 TypeScript 核心算法模块，方便桌面/移动端网页使用及后续浏览器扩展复用。

> **隐私与安全**：所有文本解析与 AES-128-CFB 加解密均在浏览器本地完成，不会向任何服务器发送或记录您的链接与配置数据。

---

## 核心痛点与适用场景

- **校外打不开群通知链接**：教务处、学院或导师在微信 / QQ 群发的通知往往混杂中文说明与多条内网链接（甚至省略了 `http://`），校外直接点击无法访问——整段复制粘贴即可批量转换为可用 WebVPN 链接并一键打开。
- **看不出加密链接原本指向哪**：收到别人转发的 `https://webvpn.dlut.edu.cn/https/57787a78...` 长链接时，粘贴即可一键还原为原始内网域名与路径，方便在校园网环境下直接访问或核对目标系统。
- **多高校 / 自定义网关需求**：支持自定义 WebVPN 网关域名、`Key` 与 `IV`，并提供官方链接比对自检工具。

---

## 功能特性

### 1. 微信 / QQ 群通知智能提取
- **整段文本直接粘贴**：支持包含中文、换行、空格与全半角标点的群通知文本，自动提取并去重，无需人工挑选链接。
- **支持缺省协议头**：自动识别标准 `http(s)://...` 链接以及不带协议头的 `*.dlut.edu.cn/...` 域名链接（缺失协议头时默认补全 `http://` 并在结果卡片标注）。
- **抗噪声边界处理**：
  - 自动跳过邮箱地址（如 `jwc@dlut.edu.cn`），避免误判为网页链接。
  - 自动剥离链接末尾误粘连的中文标点（如 `，`、`。`、`；`、`！`、`、`、`】` 等）与不成对括号，同时完整保留链接本身成对的括号（如 Wikipedia 词条路径）。
  - 完整保留非标准端口（如 `:8080`）、`?random=...` 查询参数以及 `#/...` 前端单页应用路由锚点。

### 2. 双向无损互转与防重复加密
- **普通链接 → WebVPN 链接**：保留原始协议（`http` / `https`）与端口号（如 `http-8080`、`https-8443`），自动拼接为标准 WebVPN 路径。
- **WebVPN 链接 → 原始内网链接**：自动识别并解密还原（支持省略 `https://` 前缀的 WebVPN 链接，也兼容使用随机 32 位十六进制 IV 前缀的官方链接）。
- **门户链接防套娃加密**：对于已指向当前配置 `vpnHost` 网关的链接（如门户登录页或已转换链接），自动识别并禁止二次重复加密。

### 3. Mobile-First 交互与旧内核兼容性
- **剪贴板一键粘贴与降级引导**：提供大尺寸输入框与「一键粘贴剪贴板内容」按钮；在部分权限受限的手机端 / 微信 / QQ 内置 WebView 中无法直接读取剪贴板时，会自动聚焦输入框并给出长按粘贴提示。
- **卡片化操作与安全直达**：每条识别结果独立展示状态标签（`已转为 WebVPN 链接` / `已还原为原始内网链接` / `已是 WebVPN 门户链接`）、目标主机名、原链接与目标链接，并提供大触控区域「直接打开」（仅放行 `http:` / `https:` 协议）与「复制链接」（含 `execCommand` 降级兼容），多条结果支持「复制全部转换结果」。
- **便捷门户入口与示例体验**：顶部提供「先登录 WebVPN 门户」快捷入口（随自定义 `vpnHost` 同步更新），空状态下支持一键「填入示例通知」体验完整流程。
- **老旧移动端浏览器兼容**：样式层采用 **Tailwind CSS v3** 构建（不输出旧内核不识别的 `@layer` / `oklch` 语法），脚本层显式面向 `es2018` / `chrome87` / `safari14` 目标编译，兼顾国产手机自带浏览器内核。

### 4. 高级设置与密钥自检
- **参数持久化**：可展开「高级设置与密钥自检」面板，自定义 `vpnHost`、`AES-128 Key` 与 `AES-128 IV`（实时校验 16 字节 UTF-8 长度），配置自动保存至浏览器 `localStorage`，支持一键「恢复默认大工配置」。
- **密钥自检工具**：输入原始内网域名/链接及学校 WebVPN 门户中对应的官方链接，即可验证当前 `Key` 能否正确解密并判断是否与当前 `IV` 完全匹配。

---

## 转换效果示例

将如下群通知整段粘贴到输入框：

```text
请登录 https://ehall.dlut.edu.cn/fp/s?random=0.202612#/?from=notice 或 teach.dlut.edu.cn:8080/student/home（校外用WebVPN），群里发的 https://webvpn.dlut.edu.cn/https/57787a7876706e323032336b6579402468190c56f80f865ae449fe2ddfb88b/share/notice 也能还原
```

助手会自动识别出 3 条链接并分别处理：

| 原链接 | 识别模式 | 转换结果 |
| :--- | :--- | :--- |
| `https://ehall.dlut.edu.cn/fp/s?random=0.202612#/?from=notice` | 已转为 WebVPN 链接 | `https://webvpn.dlut.edu.cn/https/57787a7876706e323032336b657940247d100314f04d9742bf58b43d95aecb24c1/fp/s?random=0.202612#/?from=notice` |
| `teach.dlut.edu.cn:8080/student/home` | 已转为 WebVPN 链接（补全 `http://`） | `https://webvpn.dlut.edu.cn/http-8080/57787a7876706e323032336b657940246c1d031bf44d9742bf58b43d95aecb2474/student/home` |
| `https://webvpn.dlut.edu.cn/https/57787a7876706e323032336b6579402468190c56f80f865ae449fe2ddfb88b/share/notice` | 已还原为原始内网链接 | `https://pan.dlut.edu.cn/share/notice` |

---

## 加解密原理简述

WebVPN 链接采用如下路径结构：

```text
https://<vpnHost>/<protocol[-port]>/<ivHex(32位)><cipherHex><pathname><search><hash>
```

- **算法**：使用 `crypto-js` 执行标准 `AES-128-CFB`（`NoPadding`），仅对原始 URL 的 `hostname` 进行加密或解密。
- **加密**：将 16 字节 UTF-8 `IV` 转为 32 位十六进制字符串作为前缀，后接主机名密文十六进制字符串；若包含非标准端口（如 `:8080`），协议段记为 `http-8080` 或 `https-8443`。
- **解密**：直接截取路径中前 32 位十六进制作为 `IV`，使用当前 16 字节 `Key` 解密后续密文还原主机名，再拼回协议、端口与原始路径参数（因此只要 `Key` 正确，官方随机 `IV` 生成的链接同样可还原）。
- **大工默认参数**：
  - `DEFAULT_VPN_HOST` = `"webvpn.dlut.edu.cn"`
  - `DEFAULT_KEY` = `"Wxzxvpn2023key@$"`
  - `DEFAULT_IV` = `"Wxzxvpn2023key@$"`

---

## 技术栈与目录结构

- **前端应用**：React 19 + TypeScript 5.7 + Vite 7 + Tailwind CSS v3（PostCSS + Autoprefixer）+ lucide-react
- **核心算法与测试**：零 DOM 依赖纯 TypeScript + `crypto-js` + Vitest 3（含与 Node 原生 `node:crypto` `aes-128-cfb` 的一致性测试）

```text
dlut-webvpn-helper/
├── package.json                    # npm workspaces 根配置与统一脚本入口
├── tsconfig.shared.json            # 共享模块无 DOM（仅 ES2022）的 TS 校验配置
├── shared/
│   ├── webvpn.ts                   # 纯 TypeScript 核心算法（零 DOM / window 依赖）
│   └── webvpn.test.ts              # 单元测试（含与 Node 原生 aes-128-cfb 一致性校验）
└── web/                            # Vite + React + TypeScript + Tailwind CSS v3 纯静态前端
    ├── index.html
    ├── package.json
    ├── postcss.config.js           # PostCSS 配置（tailwindcss + autoprefixer）
    ├── tailwind.config.js          # Tailwind CSS v3 内容扫描配置
    ├── vite.config.ts              # Vite 构建配置（含 es2018/chrome87/safari14 兼容目标）
    ├── wrangler.jsonc              # Cloudflare Workers Static Assets 部署配置
    └── src/
        ├── App.tsx                 # 主界面、剪贴板粘贴、批量复制与状态汇总
        ├── index.css               # Tailwind v3 样式入口与移动端基础交互样式
        ├── main.tsx
        ├── components/
        │   ├── AdvancedSettings.tsx # 自定义配置持久化与密钥自检面板
        │   └── ResultCard.tsx      # 单条转换结果卡片与降级复制逻辑
        └── utils/
            └── storage.ts          # localStorage 读写与剪贴板兼容工具
```

---

## 快速开始

环境要求：Node.js 20.19+ 或 22.12+（推荐 22 / 24）与 npm。

```bash
# 1. 安装依赖（根目录使用 npm workspaces）
npm install

# 2. 启动本地开发服务器
npm run dev

# 3. 运行类型检查（shared 无 DOM 检查 + web 检查）与单元测试
npm run check

# 4. 构建纯静态产物（输出至 web/dist/）
npm run build

# 5. 本地预览构建产物
npm run preview
```

---

## Cloudflare 部署

本项目为纯前端静态站点（零后端依赖），支持以下两种 Cloudflare 部署方式：

- **Cloudflare Workers Builds（配合 [`web/wrangler.jsonc`](web/wrangler.jsonc)）**：
  - **Root directory**：`web`
  - **Build command**：`npm run build`
  - **Deploy command**：`npx wrangler deploy`（自动读取 `web/wrangler.jsonc` 中的 `assets.directory = "./dist"` 与 SPA 路由配置）
- **Cloudflare Pages / 通用静态托管**：
  - 若从仓库根目录构建：Build command 填 `npm run build`，Build output directory 填 `web/dist`，环境变量 `NODE_VERSION` 设为 `24`（或 `22`）；也可将 `web/dist/` 直接上传至 GitHub Pages、Vercel 或 Nginx。

---

## 共享核心模块 API（`shared/webvpn.ts`）

核心模块不依赖浏览器 DOM，可直接导入到 Node.js、浏览器扩展 Service Worker 或其他前端框架中：

| 导出成员 | 说明 |
| :--- | :--- |
| `DEFAULT_VPN_HOST` / `DEFAULT_KEY` / `DEFAULT_IV` | 大连理工大学默认 WebVPN 网关域名与 16 字节密钥常量 |
| `encodeToWebVpn(rawUrl, options?)` | 将普通 URL 加密为 WebVPN 链接；若已属于目标 `vpnHost` 则直接标准化返回，避免重复加密 |
| `decodeFromWebVpn(vpnUrl, options?)` | 将 WebVPN 链接解密还原为原始 URL |
| `extractAndConvertText(rawText, options?)` | 从混排通知文本中提取全部链接并自动分类执行加密、还原或直通，返回 `ExtractedLinkItem[]` |
| `verifyKeyAndIv(domainOrUrl, officialVpnUrl, options?)` | 对比原始域名/链接与官方 WebVPN 链接，验证当前 `Key` 与 `IV` 匹配情况 |
| `isWebVpnUrl(rawUrl, vpnHost?)` / `isVpnHostUrl(rawUrl, vpnHost?)` | 判断链接是否已是加密格式或已属于网关域名 |
| `normalizeVpnHost(vpnHost?)` / `getUtf8ByteLength(value)` | 规范化网关域名 / 基于 `CryptoJS` 计算 UTF-8 字节长度 |

---

## 使用说明与限制

1. **首次访问需先建立认证会话**：首次打开转换后的 WebVPN 链接前，请先点击页面右上角「先登录 WebVPN 门户」（或访问 `https://webvpn.dlut.edu.cn`）完成统一身份认证。
2. **部分内网系统的访问限制**：部分强校验校园网出口 IP、或学校策略限制校外 WebVPN 代理访问的系统，仍需连接校园网或学校 VPN 客户端后访问。
