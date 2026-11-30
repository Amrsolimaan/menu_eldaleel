'use client';
/**
 * Venue info rows, hours and socials (design L625–638, L2554–2562). Every
 * row exists only when its data does (address/map, each phone, WhatsApp
 * from `ordering.number` as a pill on the first phone row (its own row only
 * when there is no phone), Wi-Fi, hours, socials); nothing is invented.
 * Hours: all ranges of a day joined (G-31), a day without ranges reads
 * «مغلق», today on the venue clock is highlighted; the week starts on
 * Saturday as in the design.
 */
import { venueClock } from '@/src/core/hours';
import { dictFor, formatTime, pickStr } from '@/src/core/i18n';
import type { MenuData } from '@/src/core/store';
import { waDigits } from '@/src/core/submit';
import { Icon } from './icon';

export type InfoLabels = { address: string; map: string; hours: string; call: string; wifi: string; copy: string; whatsapp: string };

const WEEK = [6, 0, 1, 2, 3, 4, 5];
const tel = (p: string) => `tel:${p.replace(/[^\d+]/g, '')}`;

export function InfoList({ menu, labels, onCopy }: { menu: MenuData; labels: InfoLabels; onCopy: (text: string) => void }) {
  const { place, ordering } = menu.index;
  const dict = dictFor(menu.index, menu.lang);
  const today = venueClock(place.tz).day;
  const address = pickStr(place.address, place.addressL2, menu.lang);
  const wa = ordering.mode === 'WHATSAPP' ? waDigits(ordering.number) : null;
  const join = menu.lang === 'ar' ? '، ' : ', ';
  if (!place.address && !place.map && !place.phones.length && !wa && !place.wifi && !place.hours) return null;
  return (
    <ul className="info">
      {place.address || place.map ? (
        <li>
          {place.map ? (
            <a className="info__row" href={place.map} target="_blank" rel="noopener noreferrer">
              <Icon id="i-pin" />
              <span className="info__main">
                <span className="info__label">{labels.address}</span>
                <span className="info__val">{place.address ? address : labels.map}</span>
              </span>
              <span className="info__btn">{labels.map}</span>
            </a>
          ) : (
            <div className="info__row">
              <Icon id="i-pin" />
              <span className="info__main">
                <span className="info__label">{labels.address}</span>
                <span className="info__val">{address}</span>
              </span>
            </div>
          )}
        </li>
      ) : null}
      {place.phones.map((p, i) => {
        const call = (
          <>
            <Icon id="i-phone" />
            <span className="info__main">
              <span className="info__label">{labels.call}</span>
              <bdi className="info__val info__val--ltr">{p}</bdi>
            </span>
          </>
        );
        // The WhatsApp chat (no prefilled text) is a pill on the first phone row; the row keeps tap-to-call.
        return (
          <li key={p}>
            {i === 0 && wa ? (
              <div className="info__row">
                <a className="info__link" href={tel(p)}>
                  {call}
                </a>
                <a className="info__btn info__btn--wa" href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" aria-label={labels.whatsapp}>
                  <Icon id="i-whatsapp" />
                  {labels.whatsapp}
                </a>
              </div>
            ) : (
              <a className="info__row" href={tel(p)}>
                {call}
              </a>
            )}
          </li>
        );
      })}
      {wa && !place.phones.length ? (
        <li>
          <a className="info__row" href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer">
            <Icon id="i-whatsapp" />
            <span className="info__main">
              <span className="info__label">{labels.whatsapp}</span>
              <bdi className="info__val info__val--ltr">{ordering.number}</bdi>
            </span>
          </a>
        </li>
      ) : null}
      {place.wifi ? (
        <li>
          <div className="info__row">
            <Icon id="i-wifi" />
            <span className="info__main">
              <span className="info__label">
                {labels.wifi} · <bdi>{place.wifi.name}</bdi>
              </span>
              {place.wifi.pass !== null ? <bdi className="info__val info__val--ltr">{place.wifi.pass}</bdi> : null}
            </span>
            {place.wifi.pass !== null ? (
              <button type="button" className="info__btn" onClick={() => onCopy(place.wifi!.pass!)}>
                {labels.copy}
              </button>
            ) : null}
          </div>
        </li>
      ) : null}
      {place.hours ? (
        <li>
          <div className="info__row info__row--top">
            <Icon id="i-clock" />
            <span className="info__main">
              <span className="info__label">{labels.hours}</span>
              <ul className="hours">
                {WEEK.map((d) => {
                  const ranges = place.hours![d] ?? [];
                  return (
                    <li key={d} className={d === today ? 'is-today' : undefined}>
                      <span>{dict.days[d]}</span>
                      <span>{ranges.length ? ranges.map((r) => `${formatTime(r.from, menu.index, menu.lang)} – ${formatTime(r.to, menu.index, menu.lang)}`).join(join) : dict.closed}</span>
                    </li>
                  );
                })}
              </ul>
            </span>
          </div>
        </li>
      ) : null}
    </ul>
  );
}

const SOCIAL: { key: 'facebook' | 'instagram' | 'tiktok' | 'website'; icon: string; label: string }[] = [
  { key: 'facebook', icon: 'i-fb', label: 'Facebook' },
  { key: 'instagram', icon: 'i-insta', label: 'Instagram' },
  { key: 'tiktok', icon: 'i-tiktok', label: 'TikTok' },
  { key: 'website', icon: 'i-web', label: 'Website' },
];

/** Social links: only the published, validated http(s) ones. */
export function Socials({ menu, websiteLabel }: { menu: MenuData; websiteLabel: string }) {
  const s = menu.index.place.socials;
  const list = SOCIAL.filter((x) => s[x.key]);
  if (!list.length) return null;
  return (
    <div className="socials">
      {list.map((x) => (
        <a key={x.key} href={s[x.key]} target="_blank" rel="noopener noreferrer" aria-label={x.key === 'website' ? websiteLabel : x.label}>
          <Icon id={x.icon} />
        </a>
      ))}
    </div>
  );
}
