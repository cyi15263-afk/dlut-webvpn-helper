import {
  AlertCircle,
  Check,
  ClipboardPaste,
  CopyCheck,
  ExternalLink,
  Info,
  Link2,
  Shield,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  encodeToWebVpn,
  extractAndConvertText,
  getUtf8ByteLength,
  normalizeVpnHost,
} from '../../shared/webvpn';
import { AdvancedSettings } from './components/AdvancedSettings';
import { ResultCard } from './components/ResultCard';
import {
  copyTextToClipboard,
  getDefaultSettings,
  loadSettings,
  saveSettings,
  type WebVpnSettings,
} from './utils/storage';

const SAMPLE_WEBVPN_LINK = encodeToWebVpn('https://pan.dlut.edu.cn/share/notice');

const SAMPLE_NOTICE = `【教务处通知】各位同学：
请于本周五前登录 https://ehall.dlut.edu.cn/fp/s?random=0.202612#/?from=notice 核对个人信息；
本科生选课与课表查询请访问 teach.dlut.edu.cn:8080/student/home（校外请用下方转换链接）。
若群内已分享 WebVPN 链接也可粘贴还原：
${SAMPLE_WEBVPN_LINK}`;

export function App() {
  const [inputText, setInputText] = useState('');
  const [settings, setSettings] = useState<WebVpnSettings>(() => loadSettings());
  const [pasteNotice, setPasteNotice] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    if (!copiedAll) {
      return;
    }
    const timer = window.setTimeout(() => setCopiedAll(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copiedAll]);

  useEffect(() => {
    if (!pasteNotice) {
      return;
    }
    const timer = window.setTimeout(() => setPasteNotice(null), 3500);
    return () => window.clearTimeout(timer);
  }, [pasteNotice]);

  const normalizedVpnHost = useMemo(
    () => normalizeVpnHost(settings.vpnHost),
    [settings.vpnHost],
  );
  const portalUrl = `https://${normalizedVpnHost}`;

  const keyValid = getUtf8ByteLength(settings.key) === 16;
  const ivValid = getUtf8ByteLength(settings.iv) === 16;
  const configValid = keyValid && ivValid;

  const results = useMemo(() => {
    if (!inputText.trim() || !configValid) {
      return [];
    }
    return extractAndConvertText(inputText, {
      vpnHost: settings.vpnHost,
      key: settings.key,
      iv: settings.iv,
    });
  }, [inputText, settings.vpnHost, settings.key, settings.iv, configValid]);

  const validResults = useMemo(
    () => results.filter((item) => item.mode !== 'error'),
    [results],
  );

  const encodedCount = useMemo(
    () => results.filter((item) => item.mode === 'encoded').length,
    [results],
  );
  const decodedCount = useMemo(
    () => results.filter((item) => item.mode === 'decoded').length,
    [results],
  );

  async function handlePasteClipboard() {
    setPasteNotice(null);
    if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
      textareaRef.current?.focus();
      setPasteNotice('当前浏览器不支持一键读取剪贴板，已为您聚焦输入框，请长按输入框粘贴。');
      return;
    }

    try {
      const text = await navigator.clipboard.readText();
      if (!text) {
        setPasteNotice('剪贴板为空，请先复制群通知或链接后再试。');
        return;
      }
      setInputText(text);
    } catch {
      textareaRef.current?.focus();
      setPasteNotice('未能获取剪贴板权限，已为您聚焦输入框，请长按输入框选择「粘贴」。');
    }
  }

  async function handleCopyAll() {
    if (validResults.length === 0) {
      return;
    }
    const joined = validResults.map((item) => item.convertedUrl).join('\n');
    const ok = await copyTextToClipboard(joined);
    if (ok) {
      setCopiedAll(true);
    }
  }

  function handleResetSettings() {
    setSettings(getDefaultSettings());
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-[calc(2rem+env(safe-area-inset-bottom))] text-slate-900">
      {/* Top Bar */}
      <header className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#004b87] text-white shadow-xs">
              <Link2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                大工 WebVPN 链接转换助手
              </h1>
              <p className="text-xs text-slate-500">
                群通知链接智能提取 · 校内外链接双向互转 · 纯本地运算
              </p>
            </div>
          </div>

          <a
            href={portalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#004b87]/25 bg-[#004b87]/5 px-3.5 py-2 text-xs font-semibold text-[#004b87] transition hover:bg-[#004b87]/10 active:scale-[0.99] sm:text-sm"
          >
            <Shield className="h-4 w-4 shrink-0" />
            <span>先登录 WebVPN 门户</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-75" />
          </a>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-5 px-4 pt-5 sm:px-6 sm:pt-6">
        {/* Usage Boundary Hint */}
        <div className="flex items-start gap-2.5 rounded-2xl border border-sky-200/80 bg-sky-50/80 px-4 py-3 text-xs leading-relaxed text-sky-950">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#004b87]" />
          <p>
            <span className="font-semibold">使用提示：</span>
            首次打开转换后的链接前，请先点击右上角「先登录 WebVPN 门户」完成统一身份认证以建立会话；部分强校验校园网 IP 或限制外网代理的系统仍需连接校园网访问。
          </p>
        </div>

        {/* Main Workspace Grid */}
        <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
          {/* Left: Input Area */}
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 lg:sticky lg:top-5 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="notice-input"
                className="text-sm font-semibold text-slate-900"
              >
                粘贴群通知或链接
              </label>
              {!inputText && (
                <button
                  type="button"
                  onClick={() => setInputText(SAMPLE_NOTICE)}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-[#004b87] transition hover:bg-sky-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>填入示例通知</span>
                </button>
              )}
            </div>

            <textarea
              ref={textareaRef}
              id="notice-input"
              rows={6}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={
                '直接粘贴整段微信/QQ通知，或单个内网 / WebVPN 链接...\n\n支持格式：\n• https://ehall.dlut.edu.cn/fp/s?random=123#/\n• teach.dlut.edu.cn:8080/login（自动补全协议）\n• https://webvpn.dlut.edu.cn/http/...（自动还原）'
              }
              className="mt-2.5 w-full resize-y rounded-xl border border-slate-300 bg-slate-50/50 p-3.5 text-base leading-relaxed text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-[#004b87] focus:bg-white focus:ring-2 focus:ring-[#004b87]/15"
            />

            <div className="mt-3 grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => void handlePasteClipboard()}
                className="col-span-2 inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#004b87] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-[#003b6b] active:scale-[0.99]"
              >
                <ClipboardPaste className="h-4 w-4 shrink-0" />
                <span>一键粘贴剪贴板内容</span>
              </button>

              <button
                type="button"
                disabled={!inputText}
                onClick={() => {
                  setInputText('');
                  setPasteNotice(null);
                }}
                className="inline-flex min-h-12 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Trash2 className="h-4 w-4 shrink-0" />
                <span>清空</span>
              </button>
            </div>

            {pasteNotice && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-900">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span>{pasteNotice}</span>
              </div>
            )}

            {!configValid && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs leading-relaxed text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>
                  当前高级设置中的 {!keyValid ? 'Key' : ''}
                  {!keyValid && !ivValid ? ' 与 ' : ''}
                  {!ivValid ? 'IV' : ''} 不是 16 字节 UTF-8 字符串，请在下方「高级设置」中修正或恢复默认配置。
                </span>
              </div>
            )}
          </section>

          {/* Right: Conversion Results */}
          <section className="space-y-3.5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-900">转换结果</h2>
                {results.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-xs">
                    <span className="rounded-full bg-slate-200/80 px-2.5 py-0.5 font-semibold text-slate-700">
                      共 {results.length} 条
                    </span>
                    {encodedCount > 0 && (
                      <span className="rounded-full bg-sky-100 px-2.5 py-0.5 font-medium text-sky-800">
                        {encodedCount} 转 WebVPN
                      </span>
                    )}
                    {decodedCount > 0 && (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-medium text-emerald-800">
                        {decodedCount} 还原内网
                      </span>
                    )}
                  </div>
                )}
              </div>

              {validResults.length > 1 && (
                <button
                  type="button"
                  onClick={() => void handleCopyAll()}
                  className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition active:scale-[0.99] ${
                    copiedAll
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  {copiedAll ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-600" />
                      <span>已复制全部 ({validResults.length} 条)</span>
                    </>
                  ) : (
                    <>
                      <CopyCheck className="h-4 w-4 text-[#004b87]" />
                      <span>复制全部转换结果</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {results.length > 0 ? (
              <div className="space-y-3">
                {results.map((item, idx) => (
                  <ResultCard
                    key={`${item.index}-${item.originalUrl}`}
                    item={item}
                    index={idx}
                  />
                ))}
              </div>
            ) : inputText.trim() && configValid ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-10 text-center">
                <p className="text-sm font-medium text-slate-700">
                  未在文本中识别到有效链接
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                  支持 <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">http(s)://...</code> 或不带协议头的{' '}
                  <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">*.dlut.edu.cn/...</code> 链接。
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white/80 px-5 py-9 text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-500">
                  <Link2 className="h-5 w-5" />
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-800">
                  输入或粘贴后将自动识别并转换
                </p>
                <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-500">
                  自动剔除链接末尾误粘的中文标点与括号，完整保留{' '}
                  <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">?random=...</code> 与{' '}
                  <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">#/...</code> 路由参数，不会对已是 WebVPN 的链接二次加密。
                </p>
              </div>
            )}
          </section>
        </div>

        {/* Advanced Settings */}
        <AdvancedSettings
          settings={settings}
          onChange={setSettings}
          onReset={handleResetSettings}
        />

        <footer className="pb-2 text-center text-xs text-slate-400">
          所有 AES-128-CFB 加解密与文本解析均在浏览器本地完成，不会向任何服务器发送或记录链接数据。
        </footer>
      </main>
    </div>
  );
}

export default App;
