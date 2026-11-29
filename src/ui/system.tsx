'use client';
/**
 * Neutral system screens (plan §2.3, §2.10, §1.3): shown before a template
 * applies or when no menu can be shown. Part of no template; reads only the
 * `--sys-*` base tokens. Messages never reveal billing or suspension state.
 */
import './ui.css';

export type SystemKind = 'entry' | 'not-found' | 'stopped' | 'reload' | 'offline' | 'skeleton';

type Copy = { title: string; text: string; action?: string };
const COPY: Record<Exclude<SystemKind, 'skeleton'>, { ar: Copy; en: Copy }> = {
  entry: {
    ar: { title: 'المنيو الإلكتروني', text: 'امسح كود المنيو أو افتح الرابط اللي وصلك من المكان.' },
    en: { title: 'Digital menu', text: 'Scan the menu QR code or open the link the venue shared with you.' },
  },
  'not-found': {
    ar: { title: 'لم نتمكن من العثور على هذه القائمة', text: 'يُرجى التأكد من صحة الرابط.' },
    en: { title: "We couldn't find this menu", text: 'Please check the link.' },
  },
  stopped: {
    ar: { title: 'القائمة غير متاحة حالياً', text: 'نعتذر عن الإزعاج، يُرجى المحاولة لاحقاً أو التواصل مع المكان.' },
    en: { title: 'This menu is currently unavailable', text: 'Please check back later or contact the venue directly.' },
  },
  reload: {
    ar: { title: 'يوجد تحديث جديد للقائمة', text: 'اضغط للتحديث.', action: 'تحديث' },
    en: { title: 'A newer menu version is available', text: 'Tap to reload.', action: 'Reload' },
  },
  offline: {
    ar: { title: 'تعذّر تحميل القائمة', text: 'تأكد من الاتصال بالإنترنت وحاول مرة أخرى.', action: 'إعادة المحاولة' },
    en: { title: "We couldn't load the menu", text: 'Check your connection and try again.', action: 'Try again' },
  },
};

function Mark() {
  return (
    <svg className="sys__mark" viewBox="0 0 48 48" aria-hidden="true">
      <rect x="11" y="7" width="26" height="34" rx="5" />
      <path d="M17 16h14M17 23h14M17 30h9" />
    </svg>
  );
}

function Skeleton() {
  return (
    <div className="sys sys--skeleton" role="status" aria-busy="true">
      <span className="sr-only" lang="ar">جارٍ تحميل القائمة…</span>
      <span className="sr-only" lang="en">Loading the menu…</span>
      <div className="skel">
        <div className="skel__row">
          <i className="skel__dot" />
          <i className="skel__bar skel__bar--title" />
        </div>
        <div className="skel__chips">
          <i className="skel__bar" />
          <i className="skel__bar" />
          <i className="skel__bar" />
        </div>
        {[0, 1, 2, 3, 4].map((n) => (
          <div className="skel__item" key={n}>
            <i className="skel__thumb" />
            <div className="skel__lines">
              <i className="skel__bar" />
              <i className="skel__bar skel__bar--short" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Draft preview ribbon (plan §2.9): sticky, shown only for a draft pointer
 * (`MenuData.draft`). Neutral system look; templates offset their sticky
 * header by `--sys-ribbon-h` (set while `data-draft` is on <html>).
 */
export function DraftRibbon({ version, publishedAt }: { version: number | null; publishedAt: string | null }) {
  const when = publishedAt ? new Date(publishedAt) : null;
  const stamp = when && !Number.isNaN(when.getTime()) ? when.toLocaleString('en-GB', { dateStyle: 'short', timeStyle: 'short' }) : null;
  const meta = [version !== null ? `v${version}` : null, stamp].filter(Boolean).join(' · ');
  return (
    <div className="sys-ribbon" role="status">
      <span lang="ar" dir="rtl">معاينة مسودة — غير منشورة للزوار</span>
      <span aria-hidden="true">·</span>
      <span lang="en" dir="ltr">Draft preview — not live</span>
      {meta ? <bdi className="sys-ribbon__meta">{meta}</bdi> : null}
    </div>
  );
}

/**
 * Stale / offline notice: a saved copy is on screen because the network
 * failed (`MenuData.offline`). Compact, dismissible; the menu stays usable.
 */
export function OfflineNotice({ onDismiss }: { onDismiss: () => void }) {
  return (
    <div className="sys-notice" role="status">
      <span className="sys-notice__text">
        <span lang="ar" dir="rtl">بتتصفح نسخة محفوظة — مفيش اتصال دلوقتي</span>
        <span lang="en" dir="ltr">Showing a saved copy — you are offline</span>
      </span>
      <button type="button" className="sys-notice__close" aria-label="إخفاء · Dismiss" onClick={onDismiss}>
        <span aria-hidden="true">×</span>
      </button>
    </div>
  );
}

/** Retries by reloading the page: the static shell and data are re-fetched. */
const reloadPage = () => window.location.reload();

export function SystemScreen({ kind, onAction = reloadPage }: { kind: SystemKind; onAction?: () => void }) {
  if (kind === 'skeleton') return <Skeleton />;
  const { ar, en } = COPY[kind];
  return (
    <main className="sys" data-system={kind}>
      <div className="sys__card">
        <Mark />
        <div lang="ar" dir="rtl">
          <h1 className="sys__title">{ar.title}</h1>
          <p className="sys__text">{ar.text}</p>
        </div>
        <div lang="en" dir="ltr" className="sys__en">
          <p className="sys__title sys__title--en">{en.title}</p>
          <p className="sys__text">{en.text}</p>
        </div>
        {ar.action && en.action ? (
          <button type="button" className="sys__btn" onClick={onAction}>
            <span lang="ar">{ar.action}</span>
            <span aria-hidden="true"> · </span>
            <span lang="en">{en.action}</span>
          </button>
        ) : null}
      </div>
    </main>
  );
}
