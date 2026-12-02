/**
 * boutique UI dictionary (design.html I18N_LX L3975–4000, adjusted per D18/D19/D21):
 * - No invented fact claims (no «محل ملابس», no «هترجع قريب», no «التعديلات مجانية», no demo footer lead).
 * - Proper Arabic pluralization for piece counts (D21).
 */
import type { Lang } from '@/src/core/types';

export type BoutiqueDict = {
  close: string;
  back: string;
  allDept: string;
  offers: string;
  offersSub: string;
  offerWord: string;
  allOffers: string;
  allOffersSub: string;
  seeItems: string;
  endsIn: string;
  top: string;
  topSub: string;
  priceList: string;
  newTag: string;
  lowTag: string;
  sold: string;
  add: string;
  off: string;
  from: string;
  giftWord: string;
  comboWord: string;
  spendWord: string;
  compWord: string;
  cashier: string;
  onAll: string;
  onItem: string;
  giftLine: string;
  comboItems: string;
  thrLine: string;
  thrGift: string;
  prize: string;
  minSpend: string;
  color: string;
  size: string;
  sizeHint: string;
  sizeChipHint: string;
  sizeOut: string;
  sizeLow: string;
  sizePicked: string;
  oneSize: string;
  extras: string;
  optional: string;
  free: string;
  allergens: string;
  addToBag: string;
  chooseSize: string;
  added: string;
  bag: string;
  bagEmpty: string;
  subtotal: string;
  saved: string;
  total: string;
  thrLeft: string;
  thrDone: string;
  finalNote: string;
  sendWa: string;
  showStaff: string;
  staffSub: string;
  table: string;
  remove: string;
  less: string;
  more: string;
  search: string;
  searchPh: string;
  noResults: string;
  address: string;
  map: string;
  call: string;
  whatsapp: string;
  wifi: string;
  copy: string;
  copied: string;
  website: string;
  hours: string;
  powered: string;
  sections: string;
  departments: string;
  openWard: string;
  openHint: string;
  closeWard: string;
};

const AR: BoutiqueDict = {
  close: 'اقفل',
  back: 'رجوع',
  allDept: 'الكل',
  offers: 'العروض',
  offersSub: 'دوس على التاج عشان تقلبه',
  offerWord: 'عرض',
  allOffers: 'كل العروض',
  allOffersSub: 'عرض كل العروض المتاحة',
  seeItems: 'شوف القطع',
  endsIn: 'باقي {t}',
  top: 'الأكثر طلبًا',
  topSub: 'اختيارات عملائنا',
  priceList: 'قائمة الأسعار',
  newTag: 'جديد',
  lowTag: 'آخر قطعة',
  sold: 'اتباعت',
  add: 'ضيف',
  off: 'خصم',
  from: 'من',
  giftWord: 'هدية',
  comboWord: 'طقم',
  spendWord: 'فوق',
  compWord: 'مسابقة',
  cashier: 'يطبق عند الطلب من الكاشير',
  onAll: 'على كل القطع',
  onItem: 'على {x}',
  giftLine: 'اشتري {a} وخد {b}',
  comboItems: '{n} قطع مع بعض',
  thrLine: 'عند طلب {v} تاخد {x}',
  thrGift: 'هدية',
  prize: 'الجائزة: {p}',
  minSpend: 'الحد الأدنى {v}',
  color: 'اللون',
  size: 'المقاس',
  sizeHint: 'اسحب الشريط واختار المقاس',
  sizeChipHint: 'اختار المقاس',
  sizeOut: 'خلص',
  sizeLow: 'آخر قطعة',
  sizePicked: 'اخترت {s}',
  oneSize: 'مقاس واحد',
  extras: 'الإضافات',
  optional: 'اختياري',
  free: 'مجانًا',
  allergens: 'ملاحظة: {a}',
  addToBag: 'ضيف للشنطة',
  chooseSize: 'اختار المقاس',
  added: 'اتحطت في الشنطة',
  bag: 'شنطتك',
  bagEmpty: 'الشنطة لسه فاضية. اختار قطعة من على الشماعة.',
  subtotal: 'قبل العروض',
  saved: 'وفّرت',
  total: 'الإجمالي',
  thrLeft: 'فاضلك {v} وتاخد {x}',
  thrDone: 'كسبت {x}',
  finalNote: 'المقاس والسعر النهائي بيتأكدوا في المحل.',
  sendWa: 'ابعت الطلب واتساب',
  showStaff: 'اعرض للبائع',
  staffSub: 'جهّزلي القطع دي لو سمحت',
  table: 'ترابيزة {n}',
  remove: 'شيل',
  less: 'نقص',
  more: 'زوّد',
  search: 'دوّر في الدولاب',
  searchPh: 'اكتب اسم القطعة… مثلًا: جاكيت',
  noResults: 'مفيش قطعة بالاسم ده.',
  address: 'العنوان',
  map: 'الخريطة',
  call: 'كلّمنا',
  whatsapp: 'واتساب',
  wifi: 'واي فاي',
  copy: 'نسخ',
  copied: 'اتنسخ الباسورد',
  website: 'الموقع',
  hours: 'مواعيد المحل',
  powered: 'منيو إلكتروني بواسطة الدليل',
  sections: 'الأقسام',
  departments: 'الأقسام الرئيسية',
  openWard: 'افتح الدولاب',
  openHint: 'أو اسحب الأبواب بإيدك',
  closeWard: 'اقفل الدولاب',
};

const EN: BoutiqueDict = {
  close: 'Close',
  back: 'Back',
  allDept: 'All',
  offers: 'Offers',
  offersSub: 'Tap a tag to flip it',
  offerWord: 'Offer',
  allOffers: 'All offers',
  allOffersSub: 'View all active offers',
  seeItems: 'See the pieces',
  endsIn: '{t} left',
  top: 'Most popular',
  topSub: 'Customer favourites',
  priceList: 'Price list',
  newTag: 'New',
  lowTag: 'Last piece',
  sold: 'Sold',
  add: 'Add',
  off: 'off',
  from: 'From',
  giftWord: 'Gift',
  comboWord: 'Look',
  spendWord: 'Over',
  compWord: 'Draw',
  cashier: 'Applied at checkout',
  onAll: 'On all pieces',
  onItem: 'On {x}',
  giftLine: 'Buy {a} get {b}',
  comboItems: '{n} pieces together',
  thrLine: 'Spend {v} for {x}',
  thrGift: 'a gift',
  prize: 'Prize: {p}',
  minSpend: 'Min. spend {v}',
  color: 'Color',
  size: 'Size',
  sizeHint: 'Drag the tape to pick a size',
  sizeChipHint: 'Choose a size',
  sizeOut: 'Out',
  sizeLow: 'Last',
  sizePicked: 'Selected {s}',
  oneSize: 'One size',
  extras: 'Extras',
  optional: 'Optional',
  free: 'Free',
  allergens: 'Note: {a}',
  addToBag: 'Add to bag',
  chooseSize: 'Choose a size',
  added: 'In your bag',
  bag: 'Your bag',
  bagEmpty: 'Your bag is empty. Pick a piece from the rail.',
  subtotal: 'Before offers',
  saved: 'You saved',
  total: 'Total',
  thrLeft: '{v} more for {x}',
  thrDone: 'Unlocked {x}',
  finalNote: 'Final size and price are confirmed in store.',
  sendWa: 'Send order on WhatsApp',
  showStaff: 'Show the staff',
  staffSub: 'Please prepare these pieces',
  table: 'Table {n}',
  remove: 'Remove',
  less: 'Decrease',
  more: 'Increase',
  search: 'Search the wardrobe',
  searchPh: 'Type a piece… e.g. jacket',
  noResults: 'No piece with that name.',
  address: 'Address',
  map: 'Map',
  call: 'Contact us',
  whatsapp: 'WhatsApp',
  wifi: 'Wi-Fi',
  copy: 'Copy',
  copied: 'Password copied',
  website: 'Website',
  hours: 'Shop hours',
  powered: 'Digital menu by El-Daleel',
  sections: 'Sections',
  departments: 'Departments',
  openWard: 'Open the wardrobe',
  openHint: 'Or drag the doors open',
  closeWard: 'Close the wardrobe',
};

export const bdict = (lang: Lang): BoutiqueDict => (lang === 'ar' ? AR : EN);

export function bt(d: BoutiqueDict, key: keyof BoutiqueDict, vars?: Record<string, string>): string {
  let s = d[key];
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, v);
  return s;
}

/** Localized piece count (D21): Arabic 1/2/3–10/11+ forms, English 1 piece / N pieces. */
export function piecesCount(n: number, lang: Lang, num: (x: number) => string): string {
  if (lang !== 'ar') return n === 1 ? `${num(1)} piece` : `${num(n)} pieces`;
  if (n === 1) return 'قطعة واحدة';
  if (n === 2) return 'قطعتين';
  const mod = n % 100;
  return mod >= 3 && mod <= 10 ? `${num(n)} قطع` : `${num(n)} قطعة`;
}
