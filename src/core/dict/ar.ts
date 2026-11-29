/**
 * Core UI strings, Arabic (bundled). Wording follows design.html I18N
 * (L2135+). Templates add their own namespaces in their phases; this file
 * holds only what core/ itself produces (prices, totals, WhatsApp text,
 * tags, hours). `{n}`-style placeholders are filled by i18n.t().
 */
export const ar = {
  currency: 'ج.م',
  from: 'يبدأ من',
  total: 'الإجمالي التقريبي',
  estimated: 'تقريبي',
  finalNote: 'السعر النهائي بيتأكد عند الكاشير.',
  table: 'ترابيزة {n}',
  cashier: 'يطبق عند الطلب من الكاشير',
  note: 'ملاحظة',
  addons: 'إضافات',
  closed: 'مغلق',
  openNow: 'مفتوح دلوقتي',
  closesAt: 'يقفل {t}',
  opensAt: 'يفتح {t}',
  days: ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'],
  tag: {
    best: 'الأكثر مبيعاً',
    new: 'جديد',
    chef: 'اختيار الشيف',
    spicy: 'حار',
    veg: 'نباتي',
    healthy: 'صحي',
    limited: 'محدود',
    glutenFree: 'بدون جلوتين',
    kids: 'مناسب للأطفال',
    special: 'توصية خاصة',
  },
};

export type Dict = {
  [K in keyof typeof ar]: (typeof ar)[K] extends readonly string[] ? string[] : (typeof ar)[K] extends string ? string : { [T in keyof (typeof ar)[K]]: string };
};
