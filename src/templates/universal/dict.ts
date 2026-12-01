/**
 * universal UI strings (template namespace, plan §9.2 / §7.6.5): Arabic and
 * English from design.html I18N_UV (L4675–4700), light Egyptian wording.
 * DEMO facts and things the data cannot back are not here (order types,
 * delivery fee, «فاضل N», demo order code: G-14, G-22, D7). New strings:
 * the neutral variant label (owner D2), the most-ordered strip (D4), the type
 * pills (D5), the competition / cashier faces and the desktop order panel.
 * An l2 other than English uses the English strings.
 */
import type { Lang } from '@/src/core/types';

const ar = {
  enter: 'ادخل المنيو',
  enterHint: 'اللمسة بتقلب الفسيفساء',
  openUntil: 'مفتوح دلوقتي · لحد {t}',
  closedNow: 'مقفول دلوقتي',
  offers: 'العروض',
  top: 'الأكثر طلبًا',
  swipe: 'اسحب',
  viewList: 'قايمة',
  viewGrid: 'شبكة',
  view: 'طريقة العرض',
  add: 'ضيف {name}',
  unavailable: 'مش متاح دلوقتي',
  limited: 'كمية محدودة',
  isNew: 'جديد',
  gift: 'عليه هدية',
  required: 'مطلوب',
  optional: 'اختياري',
  chooseType: 'اختر النوع',
  addons: 'إضافات',
  addToOrder: 'ضيف للطلب',
  added: 'اتضاف للطلب',
  notePh: 'أي ملاحظة عايز المكان يعرفها؟',
  order: 'طلبك',
  orderBtn: 'اعرض الطلب',
  empty: 'لسه ماختارتش حاجة. لف في المنيو وضيف اللي يعجبك.',
  subtotal: 'قبل العروض',
  saved: 'وفّرت',
  meterLeft: 'فاضل {v} وتاخد {x}',
  meterDone: 'طلبك كده هياخد {x}',
  sendWa: 'ابعت الطلب واتساب',
  showStaff: 'اعرض الطلب للموظف',
  staffSub: 'من فضلك جهّزلي الطلب ده',
  back: 'رجوع',
  close: 'اقفل',
  remove: 'شيل',
  less: 'أقل',
  more: 'زوّد',
  qty: 'الكمية',
  search: 'دوّر في المنيو',
  searchPh: 'اكتب اسم الصنف…',
  noResults: 'مفيش صنف بالاسم ده. جرّب كلمة تانية.',
  searchTip: 'تقدر تدوّر بالعربي أو بالإنجليزي.',
  seeItems: 'شوف الأصناف',
  seeItem: 'شوف الصنف',
  addCombo: 'ضيف الكومبو',
  openOrder: 'افتح الطلب',
  kick: { percent: 'خصم', timed: 'عرض بوقت', bxgy: 'هدية', combo: 'كومبو', fixed: 'وفّر', threshold: 'ببلاش', competition: 'مسابقة', top: 'الأكثر طلبًا' },
  endsIn: 'باقي {t}',
  over: 'فوق',
  comboOf: '{a} بدل {b}',
  comboLine: 'كومبو',
  address: 'العنوان',
  map: 'الخريطة',
  call: 'كلّمنا',
  hours: 'المواعيد',
  wifi: 'الواي فاي',
  copy: 'انسخ',
  copied: 'اتنسخ الباسورد',
  waLabel: 'واتساب',
  website: 'الموقع',
  toTop: 'ارجع لأول المنيو',
  powered: 'منيو إلكتروني بواسطة الدليل',
  share: 'شارك الصنف',
  linkCopied: 'اتنسخ لينك الصنف',
  allergens: 'مسببات الحساسية: {a}',
  types: 'الأقسام',
  cats: 'الفئات',
  prev: 'السابق',
  next: 'التالي',
  averagePrice: 'الأسعار متوسط أسعار الفروع.',
  langName: 'العربية',
  language: 'اللغة',
  loading: 'بنحمّل الأصناف…',
  onAll: 'على كل الأصناف',
  prize: 'الجايزة: {p}',
};

type UniversalDict = typeof ar;

const en: UniversalDict = {
  enter: 'Open the menu',
  enterHint: 'Your tap flips the mosaic',
  openUntil: 'Open now · until {t}',
  closedNow: 'Closed now',
  offers: 'Offers',
  top: 'Most ordered',
  swipe: 'swipe',
  viewList: 'List',
  viewGrid: 'Grid',
  view: 'View',
  add: 'Add {name}',
  unavailable: 'Not available now',
  limited: 'Limited quantity',
  isNew: 'New',
  gift: 'Comes with a gift',
  required: 'Required',
  optional: 'Optional',
  chooseType: 'Choose an option',
  addons: 'Add-ons',
  addToOrder: 'Add to order',
  added: 'Added to your order',
  notePh: 'Anything the place should know?',
  order: 'Your order',
  orderBtn: 'View order',
  empty: 'Nothing here yet. Browse the menu and add what you like.',
  subtotal: 'Before offers',
  saved: 'You saved',
  meterLeft: '{v} more to get {x}',
  meterDone: 'Your order gets {x}',
  sendWa: 'Send order on WhatsApp',
  showStaff: 'Show order to staff',
  staffSub: 'Please prepare this order',
  back: 'Back',
  close: 'Close',
  remove: 'Remove',
  less: 'Less',
  more: 'More',
  qty: 'Quantity',
  search: 'Search the menu',
  searchPh: 'Type an item name…',
  noResults: 'No item with that name. Try another word.',
  searchTip: 'Search in Arabic or English.',
  seeItems: 'See items',
  seeItem: 'See item',
  addCombo: 'Add combo',
  openOrder: 'Open order',
  kick: { percent: 'Discount', timed: 'Limited time', bxgy: 'Free gift', combo: 'Combo', fixed: 'Save', threshold: 'Free', competition: 'Competition', top: 'Most ordered' },
  endsIn: '{t} left',
  over: 'over',
  comboOf: '{a} instead of {b}',
  comboLine: 'Combo',
  address: 'Address',
  map: 'Map',
  call: 'Contact us',
  hours: 'Hours',
  wifi: 'Wi-Fi',
  copy: 'Copy',
  copied: 'Password copied',
  waLabel: 'WhatsApp',
  website: 'Website',
  toTop: 'Back to the top',
  powered: 'Digital menu by El-Daleel',
  share: 'Share this item',
  linkCopied: 'Item link copied',
  allergens: 'Allergens: {a}',
  types: 'Sections',
  cats: 'Categories',
  prev: 'Previous',
  next: 'Next',
  averagePrice: 'Prices are the average of the branches.',
  langName: 'Arabic',
  language: 'Language',
  loading: 'Loading items…',
  onAll: 'On every item',
  prize: 'Prize: {p}',
};

export type { UniversalDict };

export const udict = (lang: Lang): UniversalDict => (lang === 'ar' ? ar : en);

type Key = { [K in keyof UniversalDict]: UniversalDict[K] extends string ? K : never }[keyof UniversalDict];

/** `ut(d, 'add', {name})`: fills `{x}` placeholders. */
export function ut(d: UniversalDict, key: Key, vars?: Record<string, string>): string {
  let s = d[key];
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, v);
  return s;
}

/** Item count (Arabic dual / plural forms, as the restaurant path). */
export function itemsCount(n: number, lang: Lang, num: (n: number) => string): string {
  if (lang !== 'ar') return n === 1 ? '1 item' : `${num(n)} items`;
  if (n === 1) return 'صنف واحد';
  if (n === 2) return 'صنفين';
  if (n <= 10) return `${num(n)} أصناف`;
  return `${num(n)} صنف`;
}

/** Offer count of the strip head (design `offersCount`). */
export function offersCount(n: number, lang: Lang, num: (n: number) => string): string {
  if (lang !== 'ar') return n === 1 ? '1 offer' : `${num(n)} offers`;
  if (n === 1) return 'عرض واحد';
  if (n === 2) return 'عرضين';
  if (n <= 10) return `${num(n)} عروض`;
  return `${num(n)} عرض`;
}
