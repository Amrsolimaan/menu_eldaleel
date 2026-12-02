/**
 * boutique template sprite (plan §9.1 rule 4): currentColor icons only this
 * template uses, copied from design.html's sprite (L2066, L2086, L2094, L2096).
 * Base icons (search, plus, minus, close, clock, pin, phone, WhatsApp, wifi,
 * socials) live in src/ui/icons.ts. Gradients and multi-part drawings
 * (WoodenHanger, GarmentArt, ObjectArt, PaperBagSvg) live in art.tsx.
 */
const sprite = `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>
<symbol id="lx-bag" viewBox="0 0 24 24"><path d="M5 8h14l-1.2 11.2a2 2 0 0 1-2 1.8H8.2a2 2 0 0 1-2-1.8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/></symbol>
<symbol id="lx-show" viewBox="0 0 24 24"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M9 7.5h6M9 11h6M9 14.5h3.5"/></symbol>
<symbol id="lx-tag" viewBox="0 0 24 24"><path d="M3.5 12.5V4.5a1 1 0 0 1 1-1h8l8.5 8.5-9 9z"/><circle cx="8" cy="8" r="1.4"/></symbol>
<symbol id="lx-spark" viewBox="0 0 24 24"><path d="M12 2.5c.6 4.6 2.9 6.9 7.5 7.5-4.6.6-6.9 2.9-7.5 7.5-.6-4.6-2.9-6.9-7.5-7.5 4.6-.6 6.9-2.9 7.5-7.5z"/><path d="M19.5 17.5c.2 1.4.9 2 2 2.2-1.1.2-1.8.8-2 2.2-.2-1.4-.9-2-2-2.2 1.1-.2 1.8-.8 2-2.2z"/></symbol>
<symbol id="lx-hanger" viewBox="0 0 24 24"><path d="M12 8.5V7.2a2.2 2.2 0 1 1 2.2 2.2"/><path d="M12 9.5 3.5 15.8a1.5 1.5 0 0 0 .9 2.7h15.2a1.5 1.5 0 0 0 .9-2.7z"/></symbol>
</defs></svg>`;
export default sprite;
