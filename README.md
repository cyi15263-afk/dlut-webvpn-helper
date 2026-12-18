# dlut-webvpn-helper · 大连理工大学 WebVPN 链接转换助手

纯本地运行的 **大连理工大学（DLUT）WebVPN 链接双向转换工具套件**，提供 **在线网页版** 与 **Edge / Chrome 浏览器扩展（Manifest V3）** 两种使用方式，共用零 DOM 依赖的 TypeScript 核心算法模块。

| 使用端 | 适用场景 | 获取与访问方式 |
| :--- | :--- | :--- |
| **在线网页版** | 手机微信 / QQ 群通知粘贴、国产手机旧内核浏览器、桌面免安装即开即用 | **在线访问**：<https://dlut-webvpn-helper.xyz> |
| **Edge / Chrome 扩展** | 电脑端当前网页秒级切换、快捷键、网页右键菜单直达、弹窗提取 | **Microsoft Edge 扩展商店**：[点击直达安装](https://microsoftedge.microsoft.com/addons/detail/gibhnlmnbilakaonpmjoeibmpokmjnkb)（Chrome / 开发者可按下方本地加载） |

> **隐私与安全**：所有文本解析与 AES-128-CFB 加解密均在您的设备本地完成，无任何后端服务器，不会发送、收集或记录您的链接、浏览历史与校园账号密码。

---

## 核心痛点与适用场景

- **校外打不开微信 / QQ 群通知里的链接**：教务处、学院或导师发的通知常混杂中文、标点、邮箱与多条内网地址（甚至省略 `http://`），校外无法直连——整段复制粘贴进网页版或扩展弹窗即可批量转换为 WebVPN 链接并一键打开。
- **电脑端浏览内网页面突然打不开**：打开 `ehall.dlut.edu.cn` 等校内地址提示超时，无需手动复制粘贴，直接按 **`Alt+Shift+V`** 或点击浏览器工具栏扩展图标，当前标签页瞬间切换为 WebVPN 访问。
- **看不出加密链接原本指向哪里**：收到他人转发的 `https://webvpn.dlut.edu.cn/https/57787a78...` 长链接时，粘贴或点击即可无损还原为原始内网域名与路径，方便校内直连或核对目标系统。
- **跨高校 / 自定义网关复用**：网页版与扩展端均支持自定义 `vpnHost`、`Key` 与 `IV`，并提供与官方链接比对的自检工具。

---

## 功能特性

### 1. 在线网页版（`web/` · <https://dlut-webvpn-helper.xyz>）
- **群通知智能提取与抗噪声处理**：
  - 支持直接整段粘贴含中文、换行、空格与标点的通知，自动识别 `http(s)://...` 与无协议头的 `*.dlut.edu.cn/...` 域名（缺失协议头自动补全 `http://` 并标注）。
  - 自动跳过邮箱地址（如 `jwc@dlut.edu.cn`），剥离链接末尾误粘连的中文标点与不成对括号，同时保留 URL 本身成对的括号（如 Wikipedia 词条）、非标准端口（如 `:8080`）、`?random=...` 查询参数及 `#/...` 单页路由锚点。
- **双向无损互转与防重复加密**：
  - 普通链接自动转 WebVPN（保留 `http` / `https` 与 `http-8080` 等端口段）；WebVPN 链接自动还原（支持省略 `https://` 前缀的 WebVPN 链接与随机 32 位十六进制 IV 前缀）。
  - 已指向当前配置 `vpnHost` 网关的链接自动识别为门户链接，禁止二次重复加密。
- **Mobile-First 交互与旧内核兼容性**：
  - 提供大尺寸输入框、「填入示例通知」、「一键粘贴剪贴板内容」（受限手机端 / 微信 / QQ 内置 WebView 自动降级聚焦并给出长按粘贴提示）、「直接打开」（仅放行 `http:` / `https:` 安全协议）、「复制链接」（含 `execCommand` 降级）与多链接「复制全部转换结果」。
  - 顶部内置「先登录 WebVPN 门户」快捷入口，底部提供折叠式「高级设置与密钥自检」面板（`localStorage` 本地持久化）。
  - 样式采用 **Tailwind CSS v3**（无 `@layer` / `oklch` 等高版本 CSS 语法），脚本面向 `es2018 / chrome87 / safari14` 目标编译，兼容国产手机自带旧内核浏览器。

### 2. Edge / Chrome 浏览器扩展（`extension/` · Manifest V3）
正式名称：**大工 WebVPN 链接转换助手**（已配置简体中文 `_locales/zh_CN` 语言包，仅申请最小必要权限 `activeTab`、`tabs`、`contextMenus`、`storage`）：
- **点击图标一键转换当前页（Popup 弹窗）**：
  - 普通 `http(s)` 页面显示 **「用 WebVPN 打开当前页」** 与 **「新标签页打开」**。
  - 已是 WebVPN 加密链接时自动切换为 **「还原为原始校内网址」**（支持当前页跳转或新标签页打开）。
  - 浏览器内置页面（`edge://`、`chrome://`、`about:` 等）给出清晰提示并禁用跳转按钮，下方手动粘贴区仍可正常使用。
  - 顶部附 **「打开 WebVPN 门户」** 快捷按钮，方便未认证时快速登录。
- **快捷键一键切换**：默认 **`Alt+Shift+V`**（可在 `edge://extensions/shortcuts` 或 `chrome://extensions/shortcuts` 自定义），无需打开弹窗即可在原始链接与 WebVPN 链接之间切换当前标签页。
- **网页右键菜单直达**：
  - 在任意链接上右键 → **「通过大工 WebVPN 打开此链接」**（若目标已是 WebVPN 链接则自动执行还原），转换后在新标签页打开。
  - 选中通知文本右键 → **「提取选中文本中的链接并用 WebVPN 打开」**，自动提取首个有效链接并在新标签页打开。
- **弹窗粘贴提取与配置同步**：Popup 下方支持整段文本提取与单条打开/复制，折叠式「高级设置」将 `vpnHost` / `Key` / `IV` 持久化至 `chrome.storage.local`，弹窗与后台 Service Worker 实时同步生效。

---

## 浏览器扩展安装指南

### 方式一：Microsoft Edge 扩展商店安装（推荐）

本扩展已正式上架 **Microsoft Edge Add-ons** 商店，点击直达安装：

- **商店地址**：[大工 WebVPN 链接转换助手 - Microsoft Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/gibhnlmnbilakaonpmjoeibmpokmjnkb)

也可在 Edge 浏览器打开扩展商店搜索 **「大工 WebVPN 链接转换助手」** 点击「获取」，并自动接收后续更新。

### 方式二：本地构建加载（Chrome / 开发者调试）

```bash
# 1. 进入扩展目录并安装依赖
cd extension
npm install

# 2. 构建产物（输出至 extension/dist/）
npm run build
```

1. 打开 Edge 浏览器访问 `edge://extensions`（Chrome 访问 `chrome://extensions`）。
2. 开启页面中的 **「开发人员模式」** 开关。
3. 点击 **「加载解压缩的扩展」**，选择项目下的 `extension/dist/` 目录即可使用。

---

## 转换效果示例

将如下群通知整段粘贴到网页端或扩展弹窗输入框：

```text
请登录 https://ehall.dlut.edu.cn/fp/s?random=0.202612#/?from=notice 或 teach.dlut.edu.cn:8080/student/home（校外用WebVPN），群里发的 https://webvpn.dlut.edu.cn/https/57787a7876706e323032336b6579402468190c56f80f865ae449fe2ddfb88b/share/notice 也能还原
```

会自动识别出 3 条链接并分别处理：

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

- **算法**：使用 `crypto-js` 执行标准 `AES-128-CFB`（`NoPadding`），仅对原始 URL 的 `hostname` 进行加解密。
- **加密**：将 16 字节 UTF-8 `IV` 转为 32 位十六进制字符串作为前缀，后接主机名密文十六进制字符串；若包含非标准端口（如 `:8080`），协议段记为 `http-8080` 或 `https-8443`。
- **解密**：直接截取路径中前 32 位十六进制作为 `IV`，使用当前 16 字节 `Key` 解密后续密文还原主机名，再拼回协议、端口与原始路径参数（因此只要 `Key` 正确，官方随机 `IV` 生成的链接同样可还原）。
- **大工默认参数**：
  - `DEFAULT_VPN_HOST` = `"webvpn.dlut.edu.cn"`
  - `DEFAULT_KEY` = `"Wxzxvpn2023key@$"`
  - `DEFAULT_IV` = `"Wxzxvpn2023key@$"`

---

## 技术栈与目录结构

- **核心算法与单测**：零 DOM 依赖纯 TypeScript + `crypto-js` + Vitest 3（含与 Node 原生 `node:crypto` `aes-128-cfb` 的一致性校验）
- **网页端（`web/`）**：React 19 + TypeScript 5.7 + Vite 7 + Tailwind CSS v3（PostCSS + Autoprefixer）+ lucide-react
- **浏览器扩展（`extension/`）**：Manifest V3 + TypeScript 5.7 + Vite 7 + esbuild（单文件打包 Service Worker）+ 原生轻量 CSS

```text
dlut-webvpn-helper/
├── package.json                         # npm workspaces 根配置与脚本入口
├── tsconfig.shared.json                 # 共享模块无 DOM（ES2022 + WebWorker）TS 配置
├── shared/
│   ├── webvpn.ts                        # 纯 TypeScript 核心算法（零 DOM / window 依赖）
│   └── webvpn.test.ts                   # 单元测试（含与 Node 原生 aes-128-cfb 一致性校验）
├── web/                                 # 纯静态网页前端（部署于 dlut-webvpn-helper.xyz）
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── vite.config.ts
│   ├── wrangler.jsonc                   # Cloudflare Workers Static Assets 部署配置
│   └── src/
│       ├── App.tsx
│       ├── index.css
│       ├── main.tsx
│       ├── components/
│       │   ├── AdvancedSettings.tsx
│       │   └── ResultCard.tsx
│       └── utils/
│           └── storage.ts
└── extension/                           # Edge / Chrome Manifest V3 浏览器扩展
    ├── manifest.json                    # MV3 配置（含 default_locale 与 Alt+Shift+V）
    ├── popup.html                       # 扩展弹窗入口
    ├── package.json
    ├── vite.config.ts                   # 打包 popup 并通过 esbuild 生成单文件 background.js
    ├── tsconfig*.json
    ├── public/_locales/zh_CN/
    │   └── messages.json                # 简体中文语言包
    ├── scripts/
    │   └── generate-icons.mjs           # 纯 Node 生成 16/48/128 PNG 图标
    └── src/
        ├── background.ts                # Service Worker（右键菜单与快捷键监听）
        ├── popup.ts                     # 弹窗逻辑与实时提取交互
        ├── popup.css
        └── storage.ts                   # chrome.storage.local 配置持久化与 URL 分析
```

---

## 快速开始

环境要求：Node.js 20.19+ 或 22.12+（推荐 22 / 24）与 npm。

### 网页端与核心测试（仓库根目录）

```bash
# 1. 安装依赖（根目录使用 npm workspaces）
npm install

# 2. 启动网页端本地开发服务器
npm run dev

# 3. 运行类型检查（shared 无 DOM 检查 + web 检查）与单元测试
npm run check

# 4. 构建网页端静态产物（输出至 web/dist/）
npm run build

# 5. 本地预览网页端构建产物
npm run preview
```

### 浏览器扩展（`extension/`）

```bash
cd extension
npm install
npm run build   # 生成可加载产物至 extension/dist/
npm run dev     # 监听文件变更自动增量构建
```

---

## Cloudflare 部署（网页端）

网页端为纯前端静态站点（零后端依赖），支持以下两种 Cloudflare 部署方式：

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

1. **首次访问需先建立认证会话**：首次打开转换后的 WebVPN 链接前，请先点击「先登录 WebVPN 门户」（或访问 `https://webvpn.dlut.edu.cn`）完成统一身份认证。
2. **部分内网系统的访问限制**：部分强校验校园网出口 IP、或学校策略限制校外 WebVPN 代理访问的系统，仍需连接校园网或学校 VPN 客户端后访问。
