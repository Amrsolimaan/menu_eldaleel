/**
 * universal template sprite (plan §9.1 rule 4): the icons only this template
 * uses, from design.html L2082 (i-show), L2094 (d-tag) and the view toggle
 * glyphs (L4984). Base icons (search, plus, close, phone, WhatsApp, …) live in
 * src/ui/icons.ts. Paint: currentColor only (scripts/check-tokens.mjs).
 */
const sprite = `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>
<symbol id="u-show" viewBox="0 0 24 24"><rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M9 7.5h6M9 11h6M9 14.5h3.5"/></symbol>
<symbol id="u-tag" viewBox="0 0 24 24"><path d="M3.5 12.5V4.5a1 1 0 0 1 1-1h8l8.5 8.5-9 9z"/><circle cx="8" cy="8" r="1.4"/></symbol>
<symbol id="u-list" viewBox="0 0 24 24"><path d="M4 6.5h4M4 12h4M4 17.5h4M11 6.5h9M11 12h9M11 17.5h9"/></symbol>
<symbol id="u-grid" viewBox="0 0 24 24"><rect x="4" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.6"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.6"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.6"/></symbol>
</defs></svg>`;
export default sprite;
