/**
 * DEV ONLY — comprehensive per-variant settings fixture (VW measurement).
 * Exercised via `/dev/fixtures?template=<id>&state=menu&variants=1[&lang=l2][&motion=full|lite|none]`.
 * Never imported by production code (`page.dev.tsx` is excluded from `output: 'export'`).
 */
import type { MenuData } from '@/src/core/store';
import type { Img } from '@/src/core/types';

const MENU_KEY = '0123456789abcdef0123';
const BRANCH = 'b222222222222';
const CAT = 'caaaaaaaaaa22';
const SHARD = 'abcdef0123456789';
const OFFER_20 = 'off2222222222';

const rawImg = (key: string) => ({
  t: `i/${MENU_KEY}/${key}-t.jpg`,
  f: `i/${MENU_KEY}/${key}-f.jpg`,
});

const svgDataUrl = (bg: string, fg: string, label: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="480" viewBox="0 0 480 480">` +
      `<rect width="480" height="480" fill="${bg}"/>` +
      `<circle cx="240" cy="210" r="110" fill="${fg}" opacity="0.22"/>` +
      `<text x="240" y="230" text-anchor="middle" font-family="sans-serif" font-size="38" font-weight="700" fill="${fg}">${label}</text>` +
      `<text x="240" y="285" text-anchor="middle" font-family="sans-serif" font-size="22" fill="${fg}" opacity="0.85">1:1 · 480×480</text>` +
    `</svg>`,
  )}`;

const SWATCH_MAP: Record<string, string> = {
  'item-base': svgDataUrl('#2B5B84', '#FFFFFF', 'ITEM BASE'),
  'var-red': svgDataUrl('#B8104A', '#FFFFFF', 'VAR RED'),
  'var-green': svgDataUrl('#0E5B52', '#FFFFFF', 'VAR GREEN'),
  'var-gold': svgDataUrl('#B5690A', '#FFFFFF', 'VAR GOLD'),
};

/** Maps decoded placeholder R2 image URLs to real loadable 1:1 SVG data URLs (dev only). */
export function resolveFixtureSvgImages(data: MenuData): MenuData {
  const mapImg = (im: Img | null): Img | null => {
    if (!im) return null;
    for (const [k, uri] of Object.entries(SWATCH_MAP)) {
      if (im.t.includes(`/${k}-t.jpg`)) return { t: uri, f: uri };
    }
    return im;
  };
  for (const it of Object.values(data.items)) {
    it.img = mapImg(it.img);
    for (const v of it.variants) {
      if ('img' in v && v.img) v.img = mapImg(v.img);
    }
  }
  return data;
}

export function buildVariantScenarioRaw(templateId: string) {
  const pastTo = '2025-01-01T00:00:00Z';
  const futureTo = '2030-12-31T23:59:59Z';
  const items = [
    // S1: same price on all variants (plain price 100, never "from", never dead parent 999)
    {
      id: 'vaaaaaaaaaa22',
      name: { ar: 'س١ نفس السعر لكل الأحجام', l2: 'S1 Same Price Variants' },
      desc: { ar: 'صنف بحجمين بنفس السعر', l2: 'Two variants with identical price' },
      img: rawImg('item-base'),
      price: 999,
      stock_tracked: false,
      variants: [
        { id: 'v2a2222222222', name: { ar: 'عادي', l2: 'Regular' }, price: 100 },
        { id: 'v2b2222222222', name: { ar: 'مشوي', l2: 'Grilled' }, price: 100 },
      ],
    },
    // S2: different prices (card: "من 70", detail updates per selection: 70 / 110 / 150)
    {
      id: 'vbbbbbbbbbb22',
      name: { ar: 'س٢ أسعار مختلفة للأحجام', l2: 'S2 Different Prices' },
      desc: { ar: 'أسعار مختلفة حسب الحجم', l2: 'Prices differ by size' },
      img: rawImg('item-base'),
      price: 999,
      stock_tracked: false,
      variants: [
        { id: 'v3a2222222222', name: { ar: 'صغير', l2: 'Small' }, price: 70 },
        { id: 'v3b2222222222', name: { ar: 'وسط', l2: 'Medium' }, price: 110 },
        { id: 'v3c2222222222', name: { ar: 'كبير', l2: 'Large' }, price: 150 },
      ],
    },
    // S3: variant offer on SOME (V1 has offer 100 -> 80 with strike-through; V2 plain 160 no strike-through)
    {
      id: 'vcccccccccc22',
      name: { ar: 'س٣ عرض على بعض الأحجام', l2: 'S3 Offer On Some Variants' },
      img: rawImg('item-base'),
      price: 999,
      stock_tracked: false,
      variants: [
        {
          id: 'v4a2222222222',
          name: { ar: 'كومبو صغير', l2: 'Small Combo' },
          price: 100,
          offer_tl: [{ from: null, to: futureTo, price: 80, offer: OFFER_20 }],
        },
        { id: 'v4b2222222222', name: { ar: 'كومبو كبير', l2: 'Large Combo' }, price: 160 },
      ],
    },
    // S4: variant offers on ALL active + expired offer_tl (no strike-through on expired V3)
    {
      id: 'vdddddddddd22',
      name: { ar: 'س٤ عروض على الأحجام ومنتهي', l2: 'S4 Offers All And Expired' },
      img: rawImg('item-base'),
      price: 999,
      stock_tracked: false,
      variants: [
        {
          id: 'v5a2222222222',
          name: { ar: 'عبوة ٢٥٠ جم', l2: '250g Pack' },
          price: 120,
          offer_tl: [{ from: null, to: futureTo, price: 96, offer: OFFER_20 }],
        },
        {
          id: 'v5b2222222222',
          name: { ar: 'عبوة ٥٠٠ جم', l2: '500g Pack' },
          price: 200,
          offer_tl: [{ from: null, to: futureTo, price: 160, offer: OFFER_20 }],
        },
        {
          id: 'v5c2222222222',
          name: { ar: 'عبوة ١ كجم (منتهي)', l2: '1kg Pack (Expired)' },
          price: 350,
          offer_tl: [{ from: null, to: pastTo, price: 280, offer: OFFER_20 }],
        },
      ],
    },
    // S5: different images on ALL / SOME / NONE (V1 red, V2 green, V3 inherits item-base)
    {
      id: 'veeeeeeeeee22',
      name: { ar: 'س٥ صور مختلفة وبديل الصنف', l2: 'S5 Variant Images And Fallback' },
      img: rawImg('item-base'),
      price: 999,
      stock_tracked: false,
      variants: [
        { id: 'v6a2222222222', name: { ar: 'نكهة فراولة', l2: 'Strawberry' }, price: 85, img: rawImg('var-red') },
        { id: 'v6b2222222222', name: { ar: 'نكهة فستق', l2: 'Pistachio' }, price: 95, img: rawImg('var-green') },
        { id: 'v6c2222222222', name: { ar: 'نكهة فانيليا', l2: 'Vanilla' }, price: 80 },
      ],
    },
    // S6: variant WITH an image whose parent item has NO image (CLS 0 on swap)
    {
      id: 'vffffffffff22',
      name: { ar: 'س٦ حجم بصورة وصنف بدون صورة', l2: 'S6 Variant Photo No Item Photo' },
      price: 999,
      stock_tracked: false,
      variants: [
        { id: 'v7a2222222222', name: { ar: 'كلاسيك بدون صورة', l2: 'Classic No Photo' }, price: 60 },
        { id: 'v7b2222222222', name: { ar: 'سبيشيال بصورة', l2: 'Special With Photo' }, price: 90, img: rawImg('var-gold') },
      ],
    },
    // S7: variant desc / tags / allergens present vs absent (inherit item)
    {
      id: 'vgggggggggg22',
      name: { ar: 'س٧ وصف ووسوم وحساسية الحجم', l2: 'S7 Variant Desc Tags Allergens' },
      desc: { ar: 'وصف الصنف الأساسي', l2: 'Base item description' },
      tags: ['جديد'],
      allergens: { ar: 'جلوتين', l2: 'Gluten' },
      img: rawImg('item-base'),
      price: 999,
      stock_tracked: false,
      variants: [
        {
          id: 'vaa2222222222',
          name: { ar: 'بالفلفل الحار (مخصص)', l2: 'Spicy Custom' },
          price: 115,
          desc: { ar: 'وصف خاص بالحجم الحار مع صوص سري', l2: 'Custom spicy variant description' },
          tags: ['حار', 'اختيار الشيف'],
          allergens: { ar: 'فلفل وحليب', l2: 'Chili and dairy' },
        },
        { id: 'vab2222222222', name: { ar: 'عادي (يرث الصنف)', l2: 'Plain Inherit' }, price: 105 },
      ],
    },
    // S8: each per-variant hide-flag (hide_img, hide_desc, hidden price, hide_badge)
    {
      id: 'vhhhhhhhhhh22',
      name: { ar: 'س٨ أعلام إخفاء الحجم', l2: 'S8 Per-Variant Hide Flags' },
      desc: { ar: 'وصف الصنف الظاهر افتراضياً', l2: 'Default visible item description' },
      tags: ['نباتي'],
      img: rawImg('item-base'),
      price: 999,
      stock_tracked: true,
      variants: [
        { id: 'vba2222222222', name: { ar: 'عادي محدود', l2: 'Normal Limited' }, price: 100 },
        { id: 'vbb2222222222', name: { ar: 'إخفاء الصورة', l2: 'Hide Image' }, price: 110, hide_img: true },
        { id: 'vbc2222222222', name: { ar: 'إخفاء الوصف', l2: 'Hide Desc' }, price: 120, hide_desc: true },
        { id: 'vbd2222222222', name: { ar: 'إخفاء السعر', l2: 'Hide Price' }, hide_price: true },
        { id: 'vbe2222222222', name: { ar: 'إخفاء شارة التوفر', l2: 'Hide Badge' }, price: 130, hide_badge: true },
      ],
    },
    // S9a: one hidden variant among 3 (only 2 listed; min price is 90, not hidden 50)
    {
      id: 'viiiiiiiiii22',
      name: { ar: 'س٩أ حجم مخفي ضمن أحجام', l2: 'S9a One Hidden Variant' },
      img: rawImg('item-base'),
      price: 999,
      stock_tracked: false,
      variants: [
        { id: 'v22a222222222', name: { ar: 'ظاهر ١', l2: 'Visible 1' }, price: 90 },
        { id: 'v22b222222222', name: { ar: 'مخفي لا يظهر', l2: 'Hidden Never Listed' }, price: 50, visible: false },
        { id: 'v22c222222222', name: { ar: 'ظاهر ٢', l2: 'Visible 2' }, price: 130 },
      ],
    },
    // S9b: ALL variants hidden -> behaves as plain item (price 75, no picker)
    {
      id: 'vjjjjjjjjjj22',
      name: { ar: 'س٩ب كل الأحجام مخفية', l2: 'S9b All Variants Hidden' },
      desc: { ar: 'يعمل كصنف عادي بدون أحجام', l2: 'Behaves as a plain item' },
      img: rawImg('item-base'),
      price: 75,
      stock_tracked: false,
      variants: [{ id: 'v23a222222222', name: { ar: 'مخفي وحيد', l2: 'Only Hidden' }, price: 40, visible: false }],
    },
    // S10: sold-out variant (ONE sold out -> disabled, V2 preselected)
    {
      id: 'vkkkkkkkkkk22',
      name: { ar: 'س١٠ حجم واحد نافد', l2: 'S10 One Sold Out Variant' },
      img: rawImg('item-base'),
      price: 999,
      stock_tracked: true,
      variants: [
        { id: 'v24a222222222', name: { ar: 'صغير نافد', l2: 'Small Sold Out' }, price: 60 },
        { id: 'v24b222222222', name: { ar: 'كبير متاح', l2: 'Large Available' }, price: 100 },
      ],
    },
    // S11: sold-out variant (ALL sold out -> add disabled, unavailable)
    {
      id: 'vllllllllll22',
      name: { ar: 'س١١ كل الأحجام نافدة', l2: 'S11 All Variants Sold Out' },
      img: rawImg('item-base'),
      price: 999,
      stock_tracked: true,
      variants: [
        { id: 'v25a222222222', name: { ar: 'صغير نافد', l2: 'Small Out' }, price: 60 },
        { id: 'v25b222222222', name: { ar: 'كبير نافد', l2: 'Large Out' }, price: 90 },
      ],
    },
    // S12: one variant only (mango case, Pitfall 27: card plain 70 not 80, detail applies variant img/desc/tags/hide_badge)
    {
      id: 'vmmmmmmmmmm22',
      name: { ar: 'س١٢ عصير مانجو (حجم واحد)', l2: 'S12 Mango Juice (Single Variant)' },
      desc: { ar: 'وصف المانجو العام', l2: 'General mango description' },
      img: rawImg('item-base'),
      price: 80,
      stock_tracked: true,
      variants: [
        {
          id: 'v26a222222222',
          name: { ar: 'صغير طازج', l2: 'Fresh Small' },
          price: 70,
          img: rawImg('var-gold'),
          desc: { ar: 'عصير مانجو عويس طبيعي ١٠٠٪', l2: '100% fresh Owais mango juice' },
          tags: ['الأكثر مبيعاً'],
          hide_badge: true,
        },
      ],
    },
    // S13: 12 variants (stress picker at 320px)
    {
      id: 'vnnnnnnnnnn22',
      name: { ar: 'س١٣ اثنا عشر حجماً', l2: 'S13 Twelve Variants' },
      img: rawImg('item-base'),
      price: 999,
      stock_tracked: false,
      variants: Array.from({ length: 12 }, (_, idx) => ({
        id: `v3${String.fromCharCode(97 + idx)}2222222222`,
        name: { ar: `خيار رقم ${idx + 1} مميز`, l2: `Option #${idx + 1} Special` },
        price: 50 + idx * 5,
      })),
    },
    // S14: long names + display name translation AR & EN
    {
      id: 'voooooooooo22',
      name: { ar: 'س١٤ أسماء أحجام طويلة جداً', l2: 'S14 Very Long Variant Names' },
      img: rawImg('item-base'),
      price: 999,
      stock_tracked: false,
      variants: [
        {
          id: 'v44a222222222',
          name: {
            ar: 'حجم عائلي سوبر جامبو مشوي على الفحم مع أرز بسمتي وسلطة طحينة وخبز بلدي طازج',
            l2: 'Super Jumbo Charcoal-Grilled Family Platter with Basmati Rice, Tahini & Fresh Bread',
          },
          price: 240,
          offer_tl: [{ from: null, to: futureTo, price: 199, offer: OFFER_20 }],
        },
        {
          id: 'v44b222222222',
          name: {
            ar: 'حجم اقتصادي خفيف بدون إضافات SupercalifragilisticexpialidociousPack2026',
            l2: 'Light Economy Pack Without Extras SupercalifragilisticexpialidociousPack2026',
          },
          price: 125,
        },
      ],
    },
    // S15: all variants hide price (must NEVER fall back to dead parent 999)
    {
      id: 'vpppppppppp22',
      name: { ar: 'س١٥ كل الأحجام تخفي السعر', l2: 'S15 All Variants Hide Price' },
      img: rawImg('item-base'),
      price: 999,
      stock_tracked: false,
      variants: [
        { id: 'v45a222222222', name: { ar: 'بدون سعر ١', l2: 'Unpriced 1' } },
        { id: 'v45b222222222', name: { ar: 'بدون سعر ٢', l2: 'Unpriced 2' } },
      ],
    },
    // S16: real `variants[].color` (#RRGGBB) shared across sizes (2-step colour -> size) + invalid color ignored
    {
      id: 'vqqqqqqqqqq22',
      name: { ar: 'س١٦ ألوان حقيقية بمقاسات', l2: 'S16 Real Color Two-Step' },
      img: rawImg('item-base'),
      price: 999,
      stock_tracked: true,
      variants: [
        { id: 'v46a222222222', name: { ar: 'أسود - S', l2: 'Black - S' }, color: '#26272B', price: 450, img: rawImg('var-red') },
        { id: 'v46b222222222', name: { ar: 'أسود - M', l2: 'Black - M' }, color: '#26272B', price: 450, img: rawImg('var-red') },
        { id: 'v46c222222222', name: { ar: 'مريمي - S', l2: 'Sage - S' }, color: '#5E7560', price: 480, img: rawImg('var-green') },
        { id: 'v46d222222222', name: { ar: 'مريمي - L', l2: 'Sage - L' }, color: '#5E7560', price: 520, img: rawImg('var-green') },
      ],
    },
    // S17: no `color` field -> display-only bilingual colour inference from variant names
    {
      id: 'vrrrrrrrrrr22',
      name: { ar: 'س١٧ استنتاج اللون من الاسم', l2: 'S17 Inferred Color Names' },
      img: rawImg('item-base'),
      price: 999,
      stock_tracked: false,
      variants: [
        { id: 'v47a222222222', name: { ar: 'كحلي - S', l2: 'Navy - S' }, price: 320 },
        { id: 'v47b222222222', name: { ar: 'كحلي - M', l2: 'Navy - M' }, price: 320 },
        { id: 'v47c222222222', name: { ar: 'بيج - M', l2: 'Beige - M' }, price: 340 },
        { id: 'v47d222222222', name: { ar: 'بيج - L', l2: 'Beige - L' }, price: 360 },
      ],
    },
  ];

  return {
    pointer: {
      schema: 1,
      menu: MENU_KEY,
      version: 1,
      published_at: '2026-12-02T00:00:00Z',
      index: '0011223344556677',
      lang: { default: 'ar', l2: 'en' },
      branches: [BRANCH],
      service: { state: 'ACTIVE', valid_until: null },
      theme: { id: templateId },
    },
    index: {
      schema: 1,
      menu: MENU_KEY,
      kind: 'BRANCH',
      lang: { default: 'ar', l2: 'en' },
      place: { name: 'اختبار الأحجام', name_l2: 'Variant Test Venue' },
      identity: {},
      ordering: { mode: 'WHATSAPP', number: '01012345678' },
      theme: { id: templateId },
      branches: [{ id: BRANCH, name: 'Main' }],
      types: [],
      categories: [{ id: CAT, type: null, name: { ar: 'سيناريوهات الأحجام', l2: 'Variant Scenarios' }, shards: [SHARD] }],
      extras: [],
      offers: [
        {
          id: OFFER_20,
          kind: 'DISCOUNT_AUTO',
          title: { ar: 'خصم ٢٠٪ على الحجم', l2: '20% Variant Discount' },
          window: { from: null, to: futureTo },
          discount: { kind: 'PERCENT', value: 20, all: true },
        },
      ],
      search: {},
      item_shard: Object.fromEntries(items.map((it) => [it.id, SHARD])),
    },
    shards: {
      [SHARD]: { schema: 1, cat: CAT, part: 0, items },
    },
    availability: {
      [BRANCH]: {
        seq: 1,
        items: {},
        variants: {
          vba2222222222: 'L', // S8 V1 normal limited
          vbe2222222222: 'L', // S8 V5 limited + hide_badge
          v24a222222222: 'U', // S10 V1 sold out
          v25a222222222: 'U', // S11 V1 sold out
          v25b222222222: 'U', // S11 V2 sold out
          v26a222222222: 'L', // S12 mango limited + hide_badge
        },
      },
    },
  };
}
