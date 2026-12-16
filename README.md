# dlut-webvpn-helper

大连理工大学（DLUT）WebVPN 链接转换助手：纯前端静态网页应用 + 零 DOM 依赖的共享核心算法模块，针对手机端微信/QQ 群通知粘贴场景优化，也兼容桌面浏览器与后续浏览器扩展 Service Worker 复用。

## 功能特性

- **纯本地离线加解密**：基于 `crypto-js` 实现标准 AES-128-CFB（NoPadding）域名加解密，所有运算均在本地浏览器完成，不向任何服务器发送链接数据。
- **群通知智能提取**：支持直接粘贴包含中文、换行、空格与标点的整段微信/QQ 通知，自动识别 `http(s)://...` 与无协议头的 `*.dlut.edu.cn/...` 链接，自动过滤邮箱地址并剥离链接末尾误粘的中文标点与不成对括号，完整保留 `?random=...` 查询参数与 `#/...` 路由锚点。
- **双向自动识别与防重复加密**：
  - 普通内网/公网链接自动加密为 WebVPN 链接（缺失协议头默认补全 `http://`，保留显式 `https://` 与非标准端口如 `http-8080`）。
  - WebVPN 链接自动还原为原始内网链接（兼容固定 IV 与随机 32 位十六进制 IV 前缀）。
  - 已属于配置 `vpnHost` 的链接直接识别，禁止二次重复加密。
- **Mobile-First 交互体验**：大尺寸多行输入框、一键粘贴剪贴板（含受限 WebView 降级聚焦提示）、大触控按钮「直接打开」与「复制链接」、多链接「复制全部转换结果」、右上角「先登录 WebVPN 门户」快捷入口。
- **高级设置与密钥自检**：支持自定义 `vpnHost`、`Key`、`IV` 并保存至 `localStorage`（含 16 字节 UTF-8 长度校验与「恢复默认大工配置」），内置「密钥自检工具」可对比官方 WebVPN 链接验证密钥有效性。

## 目录结构

```text
dlut-webvpn-helper/
├── package.json                 # npm workspaces 根配置与脚本入口
├── tsconfig.shared.json         # 共享模块无 DOM 约束的 TS 校验配置
├── shared/
│   ├── webvpn.ts                # 纯 TypeScript 核心算法（零 DOM / window 依赖）
│   └── webvpn.test.ts           # 单元测试（含与 Node 原生 aes-128-cfb 一致性校验）
└── web/                         # Vite + React + TypeScript + Tailwind CSS 纯静态前端
    ├── index.html
    ├── package.json
    ├── vite.config.ts
    └── src/
        ├── App.tsx
        ├── index.css
        ├── main.tsx
        ├── components/
        │   ├── AdvancedSettings.tsx
        │   └── ResultCard.tsx
        └── utils/
            └── storage.ts
```

## 快速开始

环境要求：Node.js 18+（推荐 20/22/24）与 npm。

```bash
# 1. 安装依赖（根目录使用 npm workspaces）
npm install

# 2. 启动本地开发服务器
npm run dev

# 3. 运行类型检查与单元测试
npm run check

# 4. 构建纯静态产物（输出至 web/dist/）
npm run build

# 5. 本地预览构建产物
npm run preview
```

也可以在 `web/` 目录下直接运行 `npm run build` 构建静态站点产物；部署时只需将 `web/dist/` 目录托管至任意静态页面服务（如 GitHub Pages、Cloudflare Pages、Vercel 或 Nginx）。

## 共享核心模块 API（`shared/webvpn.ts`）

- 默认常量：`DEFAULT_VPN_HOST = "webvpn.dlut.edu.cn"`、`DEFAULT_KEY = "Wxzxvpn2023key@$"`、`DEFAULT_IV = "Wxzxvpn2023key@$"`
- `encodeToWebVpn(rawUrl, options?)`：将普通链接转换为 WebVPN 链接（若已是目标 `vpnHost` 链接则直接返回，不二次加密）。
- `decodeFromWebVpn(vpnUrl, options?)`：将 WebVPN 链接还原为原始 URL。
- `extractAndConvertText(rawText, options?)`：从混排文本中提取所有链接并自动分类执行加密或还原，返回结构化结果数组。
- `verifyKeyAndIv(domainOrUrl, officialVpnUrl, options?)`：校验当前 `Key` / `IV` 与官方链接是否匹配。

## 使用说明

1. 首次使用转换后的 WebVPN 链接前，需先访问一次 `https://webvpn.dlut.edu.cn` 完成统一身份认证以建立浏览器会话。
2. 部分强校验校园网 IP 或限制校外代理访问的校内系统，仍需连接校园网或学校 VPN 客户端。
