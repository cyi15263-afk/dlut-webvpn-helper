import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Settings2,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useState } from 'react';
import {
  DEFAULT_IV,
  DEFAULT_KEY,
  DEFAULT_VPN_HOST,
  getUtf8ByteLength,
  verifyKeyAndIv,
  type KeyVerificationResult,
} from '../../../shared/webvpn';
import { isDefaultSettings, type WebVpnSettings } from '../utils/storage';

interface AdvancedSettingsProps {
  settings: WebVpnSettings;
  onChange: (next: WebVpnSettings) => void;
  onReset: () => void;
}

export function AdvancedSettings({
  settings,
  onChange,
  onReset,
}: AdvancedSettingsProps) {
  const [expanded, setExpanded] = useState(false);
  const [sampleDomain, setSampleDomain] = useState('');
  const [officialVpnUrl, setOfficialVpnUrl] = useState('');
  const [verifyResult, setVerifyResult] = useState<KeyVerificationResult | null>(null);

  const keyBytes = getUtf8ByteLength(settings.key);
  const ivBytes = getUtf8ByteLength(settings.iv);
  const customized = !isDefaultSettings(settings);

  function handleVerify() {
    if (!sampleDomain.trim() || !officialVpnUrl.trim()) {
      setVerifyResult({
        valid: false,
        ivExactMatch: false,
        expectedHost: sampleDomain.trim(),
        reason: '请同时输入原始内网域名（或链接）和对应的官方 WebVPN 链接。',
      });
      return;
    }

    const result = verifyKeyAndIv(sampleDomain, officialVpnUrl, {
      vpnHost: settings.vpnHost,
      key: settings.key,
      iv: settings.iv,
    });
    setVerifyResult(result);
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition hover:bg-slate-50/80 sm:px-5"
      >
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
            <Settings2 className="h-4 w-4" />
          </span>
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <span>高级设置与密钥自检</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                  customized
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-slate-100 text-slate-600'
                }`}
              >
                {customized ? '已自定义配置' : '默认大工配置'}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              自定义网关域名 / Key / IV（自动保存至本地），支持与学校官方链接比对自检
            </p>
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="h-5 w-5 shrink-0 text-slate-400" />
        ) : (
          <ChevronDown className="h-5 w-5 shrink-0 text-slate-400" />
        )}
      </button>

      {expanded && (
        <div className="space-y-6 border-t border-slate-200 px-4 py-5 sm:px-5">
          {/* Parameters config */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900">加密参数配置</h3>
              <button
                type="button"
                onClick={() => {
                  onReset();
                  setVerifyResult(null);
                }}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>恢复默认大工配置</span>
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="setting-vpnhost"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  WebVPN 网关域名 (`vpnHost`)
                </label>
                <input
                  id="setting-vpnhost"
                  type="text"
                  value={settings.vpnHost}
                  placeholder={DEFAULT_VPN_HOST}
                  onChange={(e) =>
                    onChange({ ...settings, vpnHost: e.target.value })
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-mono text-base text-slate-900 outline-none transition focus:border-[#004b87] focus:ring-2 focus:ring-[#004b87]/15 sm:text-sm"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="setting-key"
                    className="text-xs font-semibold text-slate-700"
                  >
                    AES-128 Key
                  </label>
                  <span
                    className={`text-[11px] font-medium ${
                      keyBytes === 16 ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  >
                    {keyBytes} / 16 字节
                  </span>
                </div>
                <input
                  id="setting-key"
                  type="text"
                  value={settings.key}
                  placeholder={DEFAULT_KEY}
                  onChange={(e) => {
                    onChange({ ...settings, key: e.target.value });
                    setVerifyResult(null);
                  }}
                  className={`w-full rounded-xl border bg-white px-3 py-2.5 font-mono text-base text-slate-900 outline-none transition focus:ring-2 sm:text-sm ${
                    keyBytes === 16
                      ? 'border-slate-300 focus:border-[#004b87] focus:ring-[#004b87]/15'
                      : 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                  }`}
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="setting-iv"
                    className="text-xs font-semibold text-slate-700"
                  >
                    AES-128 IV
                  </label>
                  <span
                    className={`text-[11px] font-medium ${
                      ivBytes === 16 ? 'text-emerald-700' : 'text-rose-600'
                    }`}
                  >
                    {ivBytes} / 16 字节
                  </span>
                </div>
                <input
                  id="setting-iv"
                  type="text"
                  value={settings.iv}
                  placeholder={DEFAULT_IV}
                  onChange={(e) => {
                    onChange({ ...settings, iv: e.target.value });
                    setVerifyResult(null);
                  }}
                  className={`w-full rounded-xl border bg-white px-3 py-2.5 font-mono text-base text-slate-900 outline-none transition focus:ring-2 sm:text-sm ${
                    ivBytes === 16
                      ? 'border-slate-300 focus:border-[#004b87] focus:ring-[#004b87]/15'
                      : 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                  }`}
                />
              </div>
            </div>
          </div>

          {/* Key self-check tool */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#004b87]" />
              <h3 className="text-sm font-semibold text-slate-900">密钥自检工具</h3>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-600">
              从学校 WebVPN 门户打开任意校内系统后复制地址栏链接，与原始内网域名比对，可验证当前 Key / IV 是否与学校线上规则一致。
            </p>

            <div className="mt-3.5 grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="verify-domain"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  原始内网域名或链接
                </label>
                <input
                  id="verify-domain"
                  type="text"
                  value={sampleDomain}
                  onChange={(e) => {
                    setSampleDomain(e.target.value);
                    setVerifyResult(null);
                  }}
                  placeholder="例如：ehall.dlut.edu.cn"
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-mono text-base text-slate-900 outline-none transition focus:border-[#004b87] focus:ring-2 focus:ring-[#004b87]/15 sm:text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="verify-official"
                  className="mb-1 block text-xs font-medium text-slate-700"
                >
                  对应的官方 WebVPN 链接
                </label>
                <input
                  id="verify-official"
                  type="text"
                  value={officialVpnUrl}
                  onChange={(e) => {
                    setOfficialVpnUrl(e.target.value);
                    setVerifyResult(null);
                  }}
                  placeholder="例如：https://webvpn.dlut.edu.cn/https/57787a78..."
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-mono text-base text-slate-900 outline-none transition focus:border-[#004b87] focus:ring-2 focus:ring-[#004b87]/15 sm:text-sm"
                />
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleVerify}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800 active:scale-[0.99]"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>验证密钥</span>
              </button>
            </div>

            {verifyResult && (
              <div
                className={`mt-3 rounded-xl border px-3.5 py-3 text-xs leading-relaxed ${
                  verifyResult.valid
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-rose-200 bg-rose-50 text-rose-900'
                }`}
              >
                <div className="flex items-start gap-2">
                  {verifyResult.valid ? (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  )}
                  <div className="min-w-0 space-y-1">
                    <div className="font-semibold">
                      {verifyResult.valid
                        ? verifyResult.ivExactMatch
                          ? '验证通过：Key 与 IV 完全匹配'
                          : '验证通过：Key 有效（IV 前缀与官方示例不同）'
                        : '验证未通过'}
                    </div>
                    <p>{verifyResult.reason}</p>
                    {verifyResult.decryptedHost && (
                      <p className="font-mono text-[11px] opacity-85">
                        官方链接解密域名：{verifyResult.decryptedHost}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
