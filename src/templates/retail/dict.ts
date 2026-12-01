/**
 * retail UI strings (template namespace, plan §9.2 / §7.6.5): Arabic and
 * English from design.html I18N_RT (L3072–3112), light Egyptian wording.
 * Removed: DEMO facts and what the data cannot back (owner D8 / G-14):
 * «توصيل خلال ٤٥ دقيقة», «استلام من الفرع», delivery areas, the delivery
 * lead, «مفتوح من ٩ الصبح» (the door paint is built from the real hours),
 * «من السبت لحد الجمعة» (dates come from the offers), «عروض الأسبوع» (→
 * «العروض»), «… والتوصيل علينا» (→ the threshold reward text), the demo order
 * number and the racks / colours / sizes strings (no racks in retail, owner
 * 2026-12-01). New: the variant group «اختار النوع» (D14), the most-ordered
 * leaflet and shelf (D17), «كل العروض (N)» (D7), allergens (D24), Wi-Fi /
 * website labels (D22, D23). An l2 other than English uses English strings.
 */
import type { Lang } from '@/src/core/types';

const ar = {
  openShop: 'افتح المحل',
  shutterHint: 'أو اسحب الشيش لفوق',
  paintFrom: 'مفتوح من {t}',
  paintTo: 'لحد {t}',
  openNow: 'مفتوح دلوقتي',
  closedNow: 'مقفول دلوقتي',
  openUntil: 'مفتوح دلوقتي · {a} – {b}',
  offers: 'العروض',
  top: 'الأكثر طلبًا',
  leafletOpen: 'افتح المطوية',
  leafletClose: 'اطوي المطوية',
  leafletTitle: 'مطوية العروض',
  leafletKicker: 'وزّعناها عليك من غير ورق',
  topTitle: 'الأكثر طلبًا',
  topKicker: 'اللي الناس بتطلبه أكتر',
  datesRange: 'من {a} لحد {b}',
  datesTo: 'لحد {b}',
  allOffers: 'كل العروض ({n})',
  allTop: 'كل الأكثر طلبًا ({n})',
  endsIn: 'باقي {t}',
  thrLine: 'اشتري بـ {v} وخد {x}',
  thrGift: 'هدية',
  offersWord: 'عروض',
  productsWord: 'منتجات',
  aisleWord: 'ممر',
  directory: 'دليل المحل',
  off: 'خصم',
  saveWord: 'توفير',
  from: 'من',
  perKg: '/ كيلو',
  kg: 'كيلو',
  byWeight: 'بالوزن',
  optionsN: '{n} اختيارات',
  soldOut: 'نفذت الكمية',
  sticker: 'نفذت',
  lastPieces: 'آخر قطع',
  newTag: 'جديد',
  offerTag: 'عرض',
  weight: 'الوزن',
  weightHint: 'بنوزن قدامك',
  chooseType: 'اختار النوع',
  required: 'مطلوب',
  services: 'خدمات إضافية',
  optional: 'اختياري',
  addToCart: 'ضيف للسلة',
  added: 'اتضاف للسلة',
  unavailable: 'نفذت الكمية',
  qty: 'الكمية',
  less: 'أقل',
  more: 'زوّد',
  search: 'دوّر في المحل',
  searchPh: 'اكتب اسم المنتج… مثلًا: جبنة',
  searchTip: 'تقدر تدوّر بالعربي أو بالإنجليزي.',
  noResults: 'مفيش منتج بالاسم ده. جرّب كلمة أقصر أو اكتبها بطريقة تانية.',
  endTitle: 'شكرًا إنك عدّيت علينا',
  address: 'العنوان',
  map: 'الخريطة',
  call: 'اتصل بينا',
  hours: 'مواعيد المحل',
  wifi: 'الواي فاي',
  copy: 'انسخ',
  copied: 'اتنسخ الباسورد',
  waLabel: 'واتساب',
  website: 'الموقع',
  closeShop: 'اقفل المحل',
  powered: 'كتالوج إلكتروني بواسطة الدليل',
  close: 'اقفل',
  langName: 'عربي',
  language: 'اللغة',
  allergens: 'مسببات الحساسية: {a}',
  averagePrice: 'الأسعار متوسط أسعار الفروع.',
  loading: 'بنحمّل المنتجات…',
  onAll: 'على كل المنتجات',
  onItem: 'على {x}',
  comboItems: 'كومبو {n} منتجات',
  giftLine: 'اشتري {a} وخد {b} ببلاش',
  cashier: 'بيتطبق عند الكاشير',
  prize: 'الجايزة: {p}',
  minSpend: 'لطلب فوق {v}',
  competition: 'مسابقة',
  share: 'شارك المنتج',
  linkCopied: 'اتنسخ لينك المنتج',
};

type RetailDict = typeof ar;

const en: RetailDict = {
  openShop: 'Open the shop',
  shutterHint: 'or swipe the shutter up',
  paintFrom: 'Open from {t}',
  paintTo: 'till {t}',
  openNow: 'Open now',
  closedNow: 'Closed now',
  openUntil: 'Open now · {a} – {b}',
  offers: 'Offers',
  top: 'Most ordered',
  leafletOpen: 'Unfold the leaflet',
  leafletClose: 'Fold the leaflet',
  leafletTitle: 'Offers leaflet',
  leafletKicker: 'Delivered to you, paper-free',
  topTitle: 'Most ordered',
  topKicker: 'What people order the most',
  datesRange: 'From {a} to {b}',
  datesTo: 'Until {b}',
  allOffers: 'All offers ({n})',
  allTop: 'All most ordered ({n})',
  endsIn: '{t} left',
  thrLine: 'Spend {v} and get {x}',
  thrGift: 'a gift',
  offersWord: 'offers',
  productsWord: 'items',
  aisleWord: 'Aisle',
  directory: 'Store directory',
  off: 'OFF',
  saveWord: 'SAVE',
  from: 'from',
  perKg: '/ kg',
  kg: 'kg',
  byWeight: 'By weight',
  optionsN: '{n} options',
  soldOut: 'Sold out',
  sticker: 'Sold out',
  lastPieces: 'Last pieces',
  newTag: 'New',
  offerTag: 'Offer',
  weight: 'Weight',
  weightHint: 'Weighed in front of you',
  chooseType: 'Choose an option',
  required: 'Required',
  services: 'Extra services',
  optional: 'Optional',
  addToCart: 'Add to cart',
  added: 'Added to cart',
  unavailable: 'Sold out',
  qty: 'Quantity',
  less: 'Less',
  more: 'More',
  search: 'Search the shop',
  searchPh: 'Type a product… e.g. cheese',
  searchTip: 'Search in Arabic or English.',
  noResults: 'No product with that name. Try a shorter word or a different spelling.',
  endTitle: 'Thanks for stopping by',
  address: 'Address',
  map: 'Map',
  call: 'Call us',
  hours: 'Store hours',
  wifi: 'Wi-Fi',
  copy: 'Copy',
  copied: 'Password copied',
  waLabel: 'WhatsApp',
  website: 'Website',
  closeShop: 'Close the shop',
  powered: 'Digital catalog by El-Daleel',
  close: 'Close',
  langName: 'English',
  language: 'Language',
  allergens: 'Allergens: {a}',
  averagePrice: 'Prices are the average of the branches.',
  loading: 'Loading products…',
  onAll: 'On every product',
  onItem: 'On {x}',
  comboItems: 'Combo of {n} items',
  giftLine: 'Buy {a}, get {b} free',
  cashier: 'Applied at the cashier',
  prize: 'Prize: {p}',
  minSpend: 'On orders over {v}',
  competition: 'Competition',
  share: 'Share this product',
  linkCopied: 'Product link copied',
};

export type { RetailDict };

export const rdict = (lang: Lang): RetailDict => (lang === 'ar' ? ar : en);

type Key = { [K in keyof RetailDict]: RetailDict[K] extends string ? K : never }[keyof RetailDict];

/** `rt(d, 'thrLine', {v, x})`: fills `{x}` placeholders. */
export function rt(d: RetailDict, key: Key, vars?: Record<string, string>): string {
  let s = d[key];
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, v);
  return s;
}

/** Product count (design rtCount L3108: Arabic dual / plural forms). */
export function productsCount(n: number, lang: Lang, num: (n: number) => string): string {
  if (lang !== 'ar') return n === 1 ? '1 product' : `${num(n)} products`;
  if (n === 1) return 'منتج واحد';
  if (n === 2) return 'منتجين';
  if (n <= 10) return `${num(n)} منتجات`;
  return `${num(n)} منتج`;
}
