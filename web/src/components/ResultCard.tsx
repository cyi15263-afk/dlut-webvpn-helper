import {
  AlertTriangle,
  ArrowRightLeft,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Lock,
  Unlock,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ExtractedLinkItem } from '../../../shared/webvpn';
import { copyTextToClipboard } from '../utils/storage';

interface ResultCardProps {
  item: ExtractedLinkItem;
  index: number;
}

const MODE_CONFIG = {
  encoded: {
    label: '已转为 WebVPN 链接',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    accentBorder: 'border-slate-200 hover:border-sky-300',
    Icon: Lock,
  },
  decoded: {
    label: '已还原为原始内网链接',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    accentBorder: 'border-slate-200 hover:border-emerald-300',
    Icon: Unlock,
  },
  'already-webvpn': {
    label: '已是 WebVPN 门户链接',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    accentBorder: 'border-slate-200 hover:border-amber-300',
    Icon: ArrowRightLeft,
  },
  error: {
    label: '链接转换失败',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    accentBorder: 'border-rose-200',
    Icon: AlertTriangle,
  },
} as const;

function getSafeOpenHref(url: string): string | undefined {
  try {
    const parsed = new URL(url);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export function ResultCard({ item, index }: ResultCardProps) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const config = MODE_CONFIG[item.mode];
  const StatusIcon = config.Icon;
  const safeHref = item.mode === 'error' ? undefined : getSafeOpenHref(item.convertedUrl);

  async function handleCopy() {
    const ok = await copyTextToClipboard(item.convertedUrl);
    if (ok) {
      setCopied(true);
    }
  }

  return (
    <article
      className={`rounded-2xl border bg-white p-4 shadow-xs transition-colors sm:p-5 ${config.accentBorder}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-slate-100 px-2 text-xs font-semibold text-slate-600">
            #{index + 1}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${config.badgeClass}`}
          >
            <StatusIcon className="h-3.5 w-3.5 shrink-0" />
            {config.label}
          </span>
          {item.addedDefaultProtocol && (
            <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
              补全 http://
            </span>
          )}
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
          <Globe className="h-3.5 w-3.5 text-slate-400" />
          <span className="max-w-[190px] truncate font-mono">{item.targetHost}</span>
        </span>
      </div>

      <div className="mt-3.5 space-y-2.5">
        <div className="rounded-xl bg-slate-50 px-3 py-2">
          <div className="text-[11px] font-medium tracking-wide text-slate-500">原链接</div>
          <p className="mt-0.5 break-all font-mono text-xs leading-relaxed text-slate-600">
            {item.originalUrl}
          </p>
        </div>

        {item.mode === 'error' ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2.5 text-xs leading-relaxed text-rose-700">
            {item.error ?? '无法解析或转换该链接，请检查高级设置中的 Key / IV 配置。'}
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200/80 bg-slate-50/60 px-3 py-2.5">
            <div className="text-[11px] font-semibold tracking-wide text-[#004b87]">
              目标链接
            </div>
            <p className="mt-0.5 select-all break-all font-mono text-[13px] leading-relaxed text-slate-900">
              {item.convertedUrl}
            </p>
          </div>
        )}
      </div>

      {item.mode !== 'error' && (
        <div className="mt-3.5 grid grid-cols-2 gap-2.5">
          {safeHref ? (
            <a
              href={safeHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#004b87] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition active:scale-[0.99] hover:bg-[#003b6b]"
            >
              <ExternalLink className="h-4 w-4 shrink-0" />
              <span>直接打开</span>
            </a>
          ) : (
            <button
              type="button"
              disabled
              className="inline-flex min-h-12 cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-500"
            >
              <ExternalLink className="h-4 w-4 shrink-0" />
              <span>直接打开</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleCopy()}
            className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition active:scale-[0.99] ${
              copied
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
            }`}
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>已复制</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 shrink-0 text-slate-500" />
                <span>复制链接</span>
              </>
            )}
          </button>
        </div>
      )}
    </article>
  );
}
