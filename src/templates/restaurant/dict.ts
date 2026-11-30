/**
 * restaurant UI strings (template namespace, plan §9.2 / §7.6.5): Arabic and
 * English taken from design.html I18N (L2135+), light Egyptian wording.
 * DEMO facts in the design's strings («كل الأسعار بالجنيه المصري وشاملة
 * الضريبة», "Prices include tax") are not here: they come from data
 * (`place.price_note`) or are hidden (D-2). Strings marked (G-7) are new:
 * the contract has no offer sub-lines, so they are generated from the
 * structured offer data. An l2 other than English uses the English strings.
 */
import type { Lang } from '@/src/core/types';

const ar = {
  offersTitle: 'عروض النهارده',
  offersHint: 'دوس على العرض عشان تقلبه',
  flipBack: 'دوس تاني للرجوع',
  offerItems: 'الأصناف اللي في العرض',
  terms: 'الشروط',
  endsIn: 'باقي {t}',
  kind: { percent: 'خصم', fixed: 'خصم ثابت', combo: 'كومبو', bxgy: 'اشتري واكسب', threshold: 'هدية', timed: 'لفترة محدودة', competition: 'مسابقة' },
  add: 'ضيف {name}',
  added: 'اتضاف لاختياراتك',
  stamp: 'خلص النهارده',
  badge: { new: 'جديد', spicy: 'حرّاق', best: 'الأكثر طلبًا', veg: 'نباتي', limited: 'كمية محدودة', chef: 'ترشيح الشيف', offer: 'داخل في عرض' },
  search: 'دوّر في المنيو',
  searchPh: 'اكتب اسم الصنف… مثلًا: كفتة',
  noResults: 'مفيش صنف بالاسم ده. جرّب كلمة أقصر أو اكتبها بطريقة تانية.',
  searchTip: 'تقدر تدوّر بالعربي أو بالإنجليزي.',
  index: 'الفهرس',
  page: 'صفحة {n}',
  quickView: 'عرض سريع بدون صور',
  photoView: 'عرض بالصور',
  endTitle: 'وصلت لآخر صفحة',
  address: 'العنوان',
  map: 'الخريطة',
  hours: 'مواعيد الشغل',
  call: 'اتصل بينا',
  wifi: 'الواي فاي',
  copy: 'انسخ',
  waLabel: 'واتساب',
  copied: 'اتنسخ الباسورد',
  website: 'الموقع',
  powered: 'منيو إلكتروني بواسطة الدليل',
  close: 'اقفل',
  loading: 'بنحمّل الأصناف…',
  closedNow: 'مقفول دلوقتي',
  averagePrice: 'الأسعار متوسط أسعار الفروع.',
  // (G-7) offer lines generated from the offer data
  autoApplied: 'الخصم بيتطبق تلقائي على السعر',
  onAll: 'على كل الأصناف',
  onItem: 'على {name}',
  until: 'لحد {d}',
  spendOver: 'لو طلبك عدّى {v}',
  reward: 'هديتك: {r}',
  giftLine: 'اطلب {a} وخد {b}',
  prize: 'الجايزة: {p}',
  minSpend: 'لطلبات من {v}',
  units: '{n} من {name}',
  // W4: cover, item sheet, picks, waiter, language flip (design I18N L2137+)
  openMenu: 'افتح المنيو',
  coverHint: 'أو اسحب الغلاف',
  coverWelcome: 'أهلاً بيك على سُفرتنا',
  coverPick: 'اختار براحتك واعرض اختياراتك للويتر.',
  closeMenu: 'اقفل المنيو',
  language: 'اللغة',
  langName: 'عربي',
  langFlipHint: 'بنقلب المنيو على الوش التاني',
  addToPicks: 'ضيفه لاختياراتي',
  unavailableNow: 'مش متاح النهارده',
  required: 'مطلوب',
  optional: 'اختياري',
  addons: 'إضافات',
  size: 'الحجم',
  qty: 'الكمية',
  less: 'قلّل',
  more: 'زوّد',
  remove: 'شيل',
  picks: 'اختياراتي',
  picksEmpty: 'لسه ما اخترتش حاجة. دوس + جنب أي صنف يعجبك وهيتجمع هنا.',
  tapToOpen: 'دوس عشان تشوف اختياراتك',
  remaining: 'فاضلك {v} وتاخد {gift}',
  unlocked: 'طلبك كده ياخد {gift}',
  showWaiter: 'اعرض للويتر',
  sendWa: 'ابعت الطلب واتساب',
  waiterSub: 'ممكن تجهّزلنا الطلب ده؟',
  back: 'رجوع',
  share: 'شارك الصنف',
  linkCopied: 'اتنسخ لينك الصنف',
  allergens: 'مسببات الحساسية: {a}',
  prevOffers: 'العروض السابقة',
  nextOffers: 'العروض التالية',
  prevCats: 'الفئات السابقة',
  nextCats: 'الفئات التالية',
  prevTop: 'الأصناف السابقة',
  nextTop: 'الأصناف التالية',
};

type RestaurantDict = typeof ar;

const en: RestaurantDict = {
  offersTitle: "Today's offers",
  offersHint: 'Tap an offer to flip it',
  flipBack: 'Tap again to flip back',
  offerItems: 'Included items',
  terms: 'Terms',
  endsIn: '{t} left',
  kind: { percent: 'Off', fixed: 'Flat off', combo: 'Combo', bxgy: 'Buy & get', threshold: 'Gift', timed: 'Limited time', competition: 'Competition' },
  add: 'Add {name}',
  added: 'Added to your picks',
  stamp: 'Sold out today',
  badge: { new: 'New', spicy: 'Spicy', best: 'Most ordered', veg: 'Vegetarian', limited: 'Limited', chef: "Chef's pick", offer: 'In an offer' },
  search: 'Search the menu',
  searchPh: 'Type a dish… e.g. kofta',
  noResults: 'No dish with that name. Try a shorter word or a different spelling.',
  searchTip: 'Search in Arabic or English.',
  index: 'Contents',
  page: 'Page {n}',
  quickView: 'Quick text view',
  photoView: 'Photo view',
  endTitle: "You've reached the last page",
  address: 'Address',
  map: 'Map',
  hours: 'Opening hours',
  call: 'Call us',
  wifi: 'Wi-Fi',
  copy: 'Copy',
  waLabel: 'WhatsApp',
  copied: 'Password copied',
  website: 'Website',
  powered: 'Digital menu by El-Daleel',
  close: 'Close',
  loading: 'Loading the dishes…',
  closedNow: 'Closed now',
  averagePrice: 'Prices are the average across branches.',
  autoApplied: 'Applied automatically to the price',
  onAll: 'On every item',
  onItem: 'On {name}',
  until: 'Until {d}',
  spendOver: 'When your order passes {v}',
  reward: 'Your gift: {r}',
  giftLine: 'Order {a}, get {b}',
  prize: 'Prize: {p}',
  minSpend: 'On orders from {v}',
  units: '{n} × {name}',
  openMenu: 'Open the menu',
  coverHint: 'or swipe the cover',
  coverWelcome: 'Welcome to our table',
  coverPick: 'Take your time and show your picks to the waiter.',
  closeMenu: 'Close the menu',
  language: 'Language',
  langName: 'English',
  langFlipHint: 'Flipping the menu to its other side',
  addToPicks: 'Add to my picks',
  unavailableNow: 'Not available today',
  required: 'Required',
  optional: 'Optional',
  addons: 'Add-ons',
  size: 'Size',
  qty: 'Quantity',
  less: 'Decrease',
  more: 'Increase',
  remove: 'Remove',
  picks: 'My picks',
  picksEmpty: 'Nothing picked yet. Tap + next to any item and it will gather here.',
  tapToOpen: 'Tap to see your picks',
  remaining: '{v} more to get {gift}',
  unlocked: 'Your order gets {gift}',
  showWaiter: 'Show the waiter',
  sendWa: 'Send order on WhatsApp',
  waiterSub: 'Could you prepare this order for us?',
  back: 'Back',
  share: 'Share this dish',
  linkCopied: 'Dish link copied',
  allergens: 'Allergens: {a}',
  prevOffers: 'Previous offers',
  nextOffers: 'Next offers',
  prevCats: 'Previous categories',
  nextCats: 'Next categories',
  prevTop: 'Previous items',
  nextTop: 'Next items',
};

export type { RestaurantDict };

export const rdict = (lang: Lang): RestaurantDict => (lang === 'ar' ? ar : en);

type Key = { [K in keyof RestaurantDict]: RestaurantDict[K] extends string ? K : never }[keyof RestaurantDict];

/** `rt(d, 'page', {n})`: fills `{x}` placeholders. */
export function rt(d: RestaurantDict, key: Key, vars?: Record<string, string>): string {
  let s = d[key];
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, v);
  return s;
}

/** Item count of a section (design `itemsCount`, L2370–2373: Arabic dual/plural forms). */
export function itemsCount(n: number, lang: Lang, num: (n: number) => string): string {
  if (lang !== 'ar') return n === 1 ? '1 item' : `${num(n)} items`;
  if (n === 1) return 'صنف واحد';
  if (n === 2) return 'صنفين';
  if (n <= 10) return `${num(n)} أصناف`;
  return `${num(n)} صنف`;
}
