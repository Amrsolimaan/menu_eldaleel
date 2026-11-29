'use client';
/**
 * restaurant covers. W3: the BackCover (design L618–640, L2548–2565): venue
 * info from data only. The design's lead «الأسعار شاملة الضريبة» is a demo
 * fact, replaced by `place.price_note` and hidden without it (D-2); a MERGED
 * menu with average prices adds a short note (S-4). The «اقفل المنيو»
 * button closes the cover (coverClose), which ships with the cover in W4.
 */
import { InfoList, Socials } from '@/src/ui/info';
import { toast } from '@/src/ui/toast';
import type { Kit } from './kit';

export function BackCover({ kit }: { kit: Kit }) {
  const { place, display } = kit.menu.index;
  const { d } = kit;
  const copy = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    toast(d.copied);
  };
  return (
    <footer className="back-cover">
      <div className="back-cover__pattern" aria-hidden="true" />
      <h2 className="back-cover__end">{d.endTitle}</h2>
      {place.priceNote || display.averagePrice ? (
        <p className="back-cover__lead">{[place.priceNote, display.averagePrice ? d.averagePrice : null].filter(Boolean).join(' ')}</p>
      ) : null}
      <InfoList
        menu={kit.menu}
        labels={{ address: d.address, map: d.map, hours: d.hours, call: d.call, wifi: d.wifi, copy: d.copy, whatsapp: 'WhatsApp' }}
        onCopy={copy}
      />
      <Socials menu={kit.menu} websiteLabel={d.website} />
      <p className="powered">{d.powered}</p>
    </footer>
  );
}
