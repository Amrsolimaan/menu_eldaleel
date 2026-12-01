/**
 * retail template sprite (plan §9.1 rule 4): the icons only this template
 * uses, copied from design.html's sprite: i-bag (L2066), i-index (L2084),
 * i-flip (L2088), i-gift (L2087, the threshold / gift burst that replaces the
 * leaflet's 🚚 emoji, I-6 / owner D8), d-tag (L2094, the sheet deal line),
 * d-spark (L2096, the «الأكثر طلبًا» tile), and the v1 category doodles
 * (`rc-<id>`, design c-grill … c-cold L2098–2104) for the aisle head icon
 * (`categories[].icon`, A-7). Base icons (search, plus, close,
 * clock, pin, phone, WhatsApp, …) live in src/ui/icons.ts. No hanger: racks
 * are not shipped in retail (owner, 2026-12-01). Paint: currentColor only
 * (scripts/check-tokens.mjs).
 */
const sprite = `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>
<symbol id="r-bag" viewBox="0 0 24 24"><path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/></symbol>
<symbol id="r-show" viewBox="0 0 24 24"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M9 7.5h6M9 11h6M9 14.5h3.5"/></symbol>
<symbol id="r-index" viewBox="0 0 24 24"><path d="M5 6.5h14M5 12h14M5 17.5h9"/></symbol>
<symbol id="r-flip" viewBox="0 0 24 24"><path d="M4.5 11A7.5 7.5 0 0 1 18 7l1.5 1.5"/><path d="M19.5 4v4.5H15"/><path d="M19.5 13A7.5 7.5 0 0 1 6 17l-1.5-1.5"/><path d="M4.5 20v-4.5H9"/></symbol>
<symbol id="r-gift" viewBox="0 0 24 24"><rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M3 9h18M12 9v11"/><path d="M12 9C10 5 7 5 7 7s3 2 5 2c2 0 5 0 5-2s-3-2-5 2z"/></symbol>
<symbol id="r-tag" viewBox="0 0 24 24"><path d="M3.5 12.5V4.5a1 1 0 0 1 1-1h8l8.5 8.5-9 9z"/><circle cx="8" cy="8" r="1.4"/></symbol>
<symbol id="r-spark" viewBox="0 0 24 24"><path d="M12 2.5c.6 4.6 2.9 6.9 7.5 7.5-4.6.6-6.9 2.9-7.5 7.5-.6-4.6-2.9-6.9-7.5-7.5 4.6-.6 6.9-2.9 7.5-7.5z"/><path d="M19.5 17.5c.2 1.4.9 2 2 2.2-1.1.2-1.8.8-2 2.2-.2-1.4-.9-2-2-2.2 1.1-.2 1.8-.8 2-2.2z"/></symbol>
<symbol id="rc-grill" viewBox="0 0 24 24"><path d="M4 20L20 4"/><path d="M6.4 12.6l2.9-2.9 2.6 2.6-2.9 2.9z"/><path d="M10.6 8.4l2.9-2.9 2.6 2.6-2.9 2.9z"/><path d="M17 15c1 1 1 2.5 0 3.5M19.5 13c1.4 1.4 1.4 4 0 5.5"/></symbol>
<symbol id="rc-burger" viewBox="0 0 24 24"><path d="M4 10.5a8 5.5 0 0 1 16 0z"/><path d="M3.5 13.5c1.5 1 3 1 4.3 0s2.9-1 4.2 0 2.9 1 4.2 0 2.8-1 4.3 0"/><path d="M5 16.5h14v1a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 17.5z"/><path d="M9 7.6h.01M12 6.6h.01M15 7.6h.01" stroke-width="2.4"/></symbol>
<symbol id="rc-pizza" viewBox="0 0 24 24"><path d="M12 21.5L3.5 6.5a15 15 0 0 1 17 0z"/><path d="M5.3 9.6a12 12 0 0 1 13.4 0"/><circle cx="10" cy="12" r="1.2"/><circle cx="14" cy="13.5" r="1.2"/><circle cx="12" cy="17" r="1"/></symbol>
<symbol id="rc-salad" viewBox="0 0 24 24"><path d="M3 12.5h18a9 7.5 0 0 1-18 0z"/><path d="M8 12.5c-1.3-3.8.6-6.4 4-7.5 1 3.2-.8 6.2-4 7.5z"/><path d="M13 12.5c.2-3.3 2.3-5.2 6-5.3-.5 3.2-2.6 5.1-6 5.3z"/></symbol>
<symbol id="rc-dessert" viewBox="0 0 24 24"><path d="M4 20.5h16v-7H4z"/><path d="M4 16.5c2 1.4 4-1.4 6 0s4 1.4 6 0 4-1.4 4 0"/><path d="M12 13.5V9.5"/><path d="M12 7c-.9-.9-.9-1.9 0-2.8.9.9.9 1.9 0 2.8z"/></symbol>
<symbol id="rc-hot" viewBox="0 0 24 24"><path d="M4 10h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 11.2h1.6a2.4 2.4 0 0 1 0 4.8H16"/><path d="M8 3c-1 1.2 1 1.8 0 3.4M12 3c-1 1.2 1 1.8 0 3.4"/></symbol>
<symbol id="rc-cold" viewBox="0 0 24 24"><path d="M6 6h12l-1.6 13.2a2 2 0 0 1-2 1.8H9.6a2 2 0 0 1-2-1.8z"/><path d="M6.6 11h10.8"/><path d="M13.5 6l3-3.5"/><path d="M10 14.5h.01M13 16.5h.01" stroke-width="2.2"/></symbol>
</defs></svg>`;
export default sprite;
