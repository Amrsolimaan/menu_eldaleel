/**
 * Cloudflare Workers Static Assets entry for https://menu.eldaleel.online
 * (plan_menu_web.md §2.7, §2.8, §2.9, §2.10, §2.14, W5).
 *
 * - Static assets (/_next/*, /fonts/*, /icon.svg, /robots.txt, ...) bypass this
 *   Worker completely via `assets.run_worker_first` negative patterns.
 * - Human browsers get a fast pass-through of `out/index.html` (0 upstream
 *   fetches) with `Cache-Control: public, max-age=0, must-revalidate`.
 * - Link-preview crawlers (WhatsApp, Facebook, Telegram, X, Apple, ...) get
 *   streaming `HTMLRewriter` Open Graph & Twitter tags resolved from the
 *   published R2 snapshot on `data.menu.eldaleel.online` (menu root, category,
 *   item, custom host). Drafts and stopped/expired/unknown menus never leak
 *   menu content.
 * - Custom-host forwarding: `X-Menu-Original-Host` is trusted ONLY when
 *   `X-Menu-Proxy-Secret` matches `env.PROXY_SECRET` in constant time;
 *   otherwise the header is ignored and the request's real hostname is used.
 */

export interface Env {
  ASSETS: Fetcher;
  DATA_BASE_URL: string;
  SITE_ORIGIN: string;
  PROXY_SECRET?: string;
}

const CRAWLER_RE =
  /WhatsApp|facebookexternalhit|Facebot|TelegramBot|Twitterbot|Slackbot|Discordbot|LinkedInBot|Applebot|Pinterest/i;
const HOST_RE = /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;
const ID_RE = /^[a-z2-7]{13}$/;
const MENU_KEY_RE = /^[0-9a-f]{20}$/;
const HASH_RE = /^[0-9a-f]{16}$/;
const IMG_PATH_RE = /^i\/[0-9a-f]{20}\/[A-Za-z0-9_-]{1,64}-[tf]\.jpg$/;
const L2_RE = /^[a-z]{2,3}$/;
const RTL_CODES = new Set(['ar', 'he', 'fa', 'ur', 'ku', 'ps', 'sd', 'yi']);

const MAX_ALIAS_HOPS = 2;
const MAX_ITEM_SHARD_SCAN = 6;
const BOT_CACHE_TTL_S = 300;
const FETCH_TIMEOUT_MS = 4000;

const DEFAULT_TITLE_AR = 'المنيو الإلكتروني — الدليل';
const DEFAULT_TITLE_EN = 'El-Daleel Menu';
const DEFAULT_DESC = 'منيو إلكتروني بواسطة الدليل · Digital menu by El-Daleel';

type Lang = 'ar' | 'l2';
type TextObj = { ar?: unknown; l2?: unknown } | null | undefined;
type ImgObj = { t?: unknown; f?: unknown } | null | undefined;

interface OgMeta {
  title: string;
  description: string;
  url: string;
  lang: string;
  dir: 'rtl' | 'ltr';
  siteName: string;
  image?: {
    url: string;
    width: number;
    height: number;
    alt: string;
  };
  twitterCard: 'summary' | 'summary_large_image';
  noindex: boolean;
}

const enc = new TextEncoder();

async function sha256(data: string): Promise<ArrayBuffer> {
  return crypto.subtle.digest('SHA-256', enc.encode(data));
}

/** Constant-time comparison of `X-Menu-Proxy-Secret` against `env.PROXY_SECRET`. */
async function proxySecretOk(req: Request, env: Env): Promise<boolean> {
  const secret = env.PROXY_SECRET;
  const given = req.headers.get('x-menu-proxy-secret') ?? '';
  if (!secret || secret.length < 32 || !given) return false;
  const [a, b] = await Promise.all([sha256(given), sha256(secret)]);
  return crypto.subtle.timingSafeEqual(a, b);
}

function isOwnHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  return h === 'menu.eldaleel.online' || h === 'localhost' || h === '127.0.0.1' || /\.workers\.dev$/.test(h);
}

function escAttr(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function asRec(v: unknown): Record<string, unknown> | null {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
}

function asStr(v: unknown): string | null {
  return typeof v === 'string' && v.trim() !== '' ? v.trim() : null;
}

function asMoney(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null;
}

function pickText(v: TextObj, lang: Lang): string | null {
  const r = asRec(v);
  if (!r) return null;
  const ar = asStr(r.ar);
  const l2 = asStr(r.l2);
  return lang === 'l2' ? (l2 ?? ar) : (ar ?? l2);
}

function truncate(s: string, max = 160): string {
  const clean = s.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trimEnd()}…`;
}

function ogLocale(iso: string): string {
  if (iso === 'ar') return 'ar_EG';
  if (iso === 'en') return 'en_US';
  if (iso === 'fr') return 'fr_FR';
  if (iso === 'de') return 'de_DE';
  if (iso === 'tr') return 'tr_TR';
  if (iso === 'es') return 'es_ES';
  return iso;
}

function resolveImg(
  dataBase: string,
  v: ImgObj,
  kind: 'cover' | 'square',
  alt: string,
): OgMeta['image'] | undefined {
  const r = asRec(v);
  if (!r) return undefined;
  const f = typeof r.f === 'string' && IMG_PATH_RE.test(r.f) ? r.f : null;
  const t = typeof r.t === 'string' && IMG_PATH_RE.test(r.t) ? r.t : null;
  const chosen = f ?? t;
  if (!chosen) return undefined;
  const isFull = chosen === f;
  const width = kind === 'cover' ? (isFull ? 1440 : 720) : isFull ? 1080 : 480;
  const height = kind === 'cover' ? (isFull ? 480 : 240) : isFull ? 1080 : 480;
  return { url: `${dataBase}/${chosen}`, width, height, alt };
}

function activeOfferPrice(offerTl: unknown, now: number): number | null {
  if (!Array.isArray(offerTl)) return null;
  for (const entry of offerTl) {
    const r = asRec(entry);
    if (!r) continue;
    const price = asMoney(r.price);
    if (price === null) continue;
    const from = typeof r.from === 'string' ? Date.parse(r.from) : null;
    const to = typeof r.to === 'string' ? Date.parse(r.to) : null;
    const afterFrom = from === null || !Number.isFinite(from) || now >= from;
    const beforeTo = to === null || !Number.isFinite(to) || now < to;
    if (afterFrom && beforeTo) return price;
  }
  return null;
}

function formatPriceLabel(item: Record<string, unknown>, currency: string, lang: Lang, now: number): string | null {
  const fmt = (n: number) => {
    const rounded = Math.round(n * 100) / 100;
    const numStr = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace(/0$/, '');
    return `${numStr} ${currency}`;
  };
  const rawVariants = Array.isArray(item.variants) ? item.variants : [];
  const variants = rawVariants.map(asRec).filter((vr): vr is Record<string, unknown> => !!vr && vr.visible !== false);
  if (variants.length) {
    const prices: number[] = [];
    for (const vr of variants) {
      if (vr.hide_price === true) continue;
      const vp = asMoney(vr.price);
      if (vp === null) continue;
      prices.push(activeOfferPrice(vr.offer_tl, now) ?? vp);
    }
    if (prices.length) {
      const min = Math.min(...prices);
      const max = Math.max(...prices);
      if (min < max) return lang === 'ar' ? `من ${fmt(min)}` : `From ${fmt(min)}`;
      return fmt(min);
    }
    return null;
  }
  const base = asMoney(item.price);
  if (base !== null) {
    const active = activeOfferPrice(item.offer_tl, now) ?? base;
    return fmt(active);
  }
  return null;
}

async function fetchJson(url: string): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      cf: { cacheEverything: true },
    });
    if (!res.ok) return null;
    const parsed: unknown = await res.json();
    return asRec(parsed);
  } catch {
    return null;
  }
}

interface ParsedPath {
  slug: string | null;
  itemId: string | null;
  catId: string | null;
  draft: boolean;
  invalid: boolean;
}

function parsePath(url: URL, ownHost: boolean): ParsedPath {
  let segs: string[] = [];
  try {
    segs = url.pathname
      .split('/')
      .filter(Boolean)
      .map((s) => decodeURIComponent(s));
  } catch {
    return { slug: null, itemId: null, catId: null, draft: false, invalid: true };
  }
  let draft = url.searchParams.has('draft');
  let slug: string | null = null;
  if (ownHost) {
    if (!segs.length) return { slug: null, itemId: null, catId: null, draft, invalid: false };
    const [head, ...rest] = segs;
    const tildeIdx = head.indexOf('~');
    const rawSlug = (tildeIdx >= 0 ? head.slice(0, tildeIdx) : head).toLowerCase();
    if (tildeIdx >= 0) draft = true;
    if (!SLUG_RE.test(rawSlug)) return { slug: null, itemId: null, catId: null, draft, invalid: true };
    slug = rawSlug;
    segs = rest;
  }
  let itemId: string | null = null;
  let catId: string | null = null;
  if (segs.length === 2 && (segs[0] === 'item' || segs[0] === 'c') && ID_RE.test(segs[1])) {
    if (segs[0] === 'item') itemId = segs[1];
    else catId = segs[1];
  } else if (segs.length > 0) {
    return { slug, itemId: null, catId: null, draft, invalid: true };
  }
  return { slug, itemId, catId, draft, invalid: false };
}

function neutralMeta(canonicalUrl: string, noindex = false): OgMeta {
  return {
    title: DEFAULT_TITLE_AR,
    description: DEFAULT_DESC,
    url: canonicalUrl,
    lang: 'ar',
    dir: 'rtl',
    siteName: 'الدليل · El-Daleel',
    twitterCard: 'summary',
    noindex,
  };
}

async function resolveOgMeta(
  url: URL,
  effectiveHost: string,
  ownHost: boolean,
  parsed: ParsedPath,
  env: Env,
): Promise<OgMeta> {
  const dataBase = (env.DATA_BASE_URL || 'https://data.menu.eldaleel.online').replace(/\/+$/, '');
  const siteOrigin = (env.SITE_ORIGIN || 'https://menu.eldaleel.online').replace(/\/+$/, '');
  const baseOrigin = ownHost ? siteOrigin : `https://${effectiveHost}`;
  const cleanPath =
    parsed.draft && ownHost ? (parsed.slug ? `/${parsed.slug}` : '/') : url.pathname === '/' ? '/' : url.pathname;
  const fallbackUrl = `${baseOrigin}${cleanPath}`;

  // Drafts never leak unpublished content; home/invalid get neutral El-Daleel tags.
  if (parsed.draft) return neutralMeta(fallbackUrl, true);
  if (parsed.invalid) return neutralMeta(fallbackUrl, false);
  if (ownHost && !parsed.slug) return neutralMeta(`${siteOrigin}/`, false);

  let slug = parsed.slug;
  if (!ownHost) {
    const hostMap = await fetchJson(`${dataBase}/h/${effectiveHost}.json`);
    const mapped = hostMap && typeof hostMap.slug === 'string' ? hostMap.slug.toLowerCase() : null;
    if (!mapped || !SLUG_RE.test(mapped)) return neutralMeta(fallbackUrl, false);
    slug = mapped;
  }

  // Resolve pointer (follow up to MAX_ALIAS_HOPS redirects).
  let pointer: Record<string, unknown> | null = null;
  let canonicalSlug = slug!;
  for (let hop = 0; hop <= MAX_ALIAS_HOPS; hop++) {
    const raw = await fetchJson(`${dataBase}/s/${canonicalSlug}.json`);
    if (!raw) return neutralMeta(fallbackUrl, false);
    if (typeof raw.redirect === 'string') {
      const next = raw.redirect.toLowerCase();
      if (!SLUG_RE.test(next)) return neutralMeta(fallbackUrl, false);
      canonicalSlug = next;
      continue;
    }
    pointer = raw;
    break;
  }
  if (!pointer) return neutralMeta(fallbackUrl, false);

  // Respect service state & valid_until (never expose stopped/expired menus).
  const service = asRec(pointer.service);
  const state = service?.state;
  if (state !== 'ACTIVE' && state !== 'GRACE') return neutralMeta(fallbackUrl, false);
  if (typeof service?.valid_until === 'string') {
    const validUntil = Date.parse(service.valid_until);
    if (Number.isFinite(validUntil) && Date.now() > validUntil) return neutralMeta(fallbackUrl, false);
  }

  const menuKey = typeof pointer.menu === 'string' && MENU_KEY_RE.test(pointer.menu) ? pointer.menu : null;
  const indexHash = typeof pointer.index === 'string' && HASH_RE.test(pointer.index) ? pointer.index : null;
  if (!menuKey || !indexHash) return neutralMeta(fallbackUrl, false);

  const index = await fetchJson(`${dataBase}/m/${menuKey}/${indexHash}.json`);
  if (!index || index.menu !== menuKey) return neutralMeta(fallbackUrl, false);

  const langRec = asRec(index.lang);
  const l2 = langRec && typeof langRec.l2 === 'string' && L2_RE.test(langRec.l2) ? langRec.l2 : null;
  const lang: Lang = langRec?.default === 'l2' && l2 ? 'l2' : 'ar';
  const iso = lang === 'ar' ? 'ar' : (l2 ?? 'en');
  const dir: 'rtl' | 'ltr' = RTL_CODES.has(iso) ? 'rtl' : 'ltr';
  const currency = asStr(index.currency) ?? (lang === 'ar' ? 'ج.م' : 'EGP');

  const place = asRec(index.place) ?? {};
  const placeName = asStr(place.name) ?? (lang === 'ar' ? DEFAULT_TITLE_AR : DEFAULT_TITLE_EN);
  const categories = Array.isArray(index.categories)
    ? index.categories.map(asRec).filter((c): c is Record<string, unknown> => c !== null)
    : [];

  const tail = parsed.itemId ? `/item/${parsed.itemId}` : parsed.catId ? `/c/${parsed.catId}` : '';
  const canonicalUrl = ownHost ? `${siteOrigin}/${canonicalSlug}${tail}` : `https://${effectiveHost}${tail || '/'}`;

  // Menu-level description: tagline / address / top 3 categories / price_note (<= 160 chars).
  const catNames = categories
    .slice(0, 3)
    .map((c) => pickText(c.name as TextObj, lang))
    .filter((s): s is string => !!s);
  const menuDescParts: string[] = [];
  const tagline = pickText(place.tagline as TextObj, lang);
  if (tagline) menuDescParts.push(tagline);
  const address = asStr(place.address);
  if (address) menuDescParts.push(address);
  if (catNames.length) menuDescParts.push(catNames.join(lang === 'ar' ? '، ' : ', '));
  const priceNote = asStr(place.price_note);
  if (priceNote) menuDescParts.push(priceNote);
  const menuDesc = menuDescParts.length
    ? truncate(menuDescParts.join(' · '), 160)
    : lang === 'ar'
      ? `تصفح منيو ${placeName} الإلكتروني`
      : `Browse the digital menu of ${placeName}`;

  const coverImg = resolveImg(dataBase, place.cover as ImgObj, 'cover', placeName);
  const logoImg = resolveImg(dataBase, place.logo as ImgObj, 'square', placeName);
  const menuImg = coverImg ?? logoImg;
  const menuCard: 'summary' | 'summary_large_image' = coverImg ? 'summary_large_image' : 'summary';

  // Category URL (/c/<catId>)
  if (parsed.catId) {
    const cat = categories.find((c) => c.id === parsed.catId);
    const catName = cat ? pickText(cat.name as TextObj, lang) : null;
    if (cat && catName) {
      const title = `${catName} — ${placeName}`;
      const catImg = resolveImg(dataBase, cat.img as ImgObj, 'square', title);
      const catDesc =
        menuDesc === catName
          ? truncate(lang === 'ar' ? `${catName} — منيو ${placeName}` : `${catName} — ${placeName} menu`, 160)
          : menuDesc.startsWith(catName)
            ? menuDesc
            : truncate(`${catName} · ${menuDesc}`, 160);
      return {
        title,
        description: catDesc,
        url: canonicalUrl,
        lang: iso,
        dir,
        siteName: placeName,
        image: catImg ?? menuImg,
        twitterCard: catImg || coverImg ? 'summary_large_image' : 'summary',
        noindex: false,
      };
    }
  }

  // Item URL (/item/<itemId>)
  if (parsed.itemId) {
    const itemShardMap = asRec(index.item_shard);
    const directHash =
      itemShardMap && typeof itemShardMap[parsed.itemId] === 'string' && HASH_RE.test(itemShardMap[parsed.itemId] as string)
        ? (itemShardMap[parsed.itemId] as string)
        : null;

    let shardsToFetch: string[] = [];
    if (directHash) {
      shardsToFetch = [directHash];
    } else {
      const uniqueShards = new Set<string>();
      for (const c of categories) {
        if (!Array.isArray(c.shards)) continue;
        for (const h of c.shards) {
          if (typeof h === 'string' && HASH_RE.test(h)) uniqueShards.add(h);
        }
      }
      if (uniqueShards.size <= MAX_ITEM_SHARD_SCAN) shardsToFetch = [...uniqueShards];
    }

    let foundItem: Record<string, unknown> | null = null;
    let foundCatId: string | null = null;
    if (shardsToFetch.length) {
      const shards = await Promise.all(shardsToFetch.map((h) => fetchJson(`${dataBase}/m/${menuKey}/${h}.json`)));
      for (const sh of shards) {
        if (!sh || !Array.isArray(sh.items)) continue;
        for (const raw of sh.items) {
          const it = asRec(raw);
          if (it && it.id === parsed.itemId) {
            foundItem = it;
            foundCatId = typeof sh.cat === 'string' ? sh.cat : null;
            break;
          }
        }
        if (foundItem) break;
      }
    }

    if (foundItem) {
      const itemName = pickText(foundItem.name as TextObj, lang) ?? placeName;
      const priceLabel = formatPriceLabel(foundItem, currency, lang, Date.now());
      const title = priceLabel ? `${itemName} (${priceLabel}) — ${placeName}` : `${itemName} — ${placeName}`;
      const desc = pickText(foundItem.desc as TextObj, lang);
      const description = desc ? truncate(desc, 160) : menuDesc;
      const cat = foundCatId ? categories.find((c) => c.id === foundCatId) : null;
      const itemImg =
        resolveImg(dataBase, foundItem.img as ImgObj, 'square', itemName) ??
        (cat ? resolveImg(dataBase, cat.img as ImgObj, 'square', itemName) : undefined) ??
        menuImg;
      const card: 'summary' | 'summary_large_image' =
        itemImg && itemImg !== logoImg ? 'summary_large_image' : menuCard;
      return {
        title,
        description,
        url: canonicalUrl,
        lang: iso,
        dir,
        siteName: placeName,
        image: itemImg,
        twitterCard: card,
        noindex: false,
      };
    }
  }

  return {
    title: placeName,
    description: menuDesc,
    url: canonicalUrl,
    lang: iso,
    dir,
    siteName: placeName,
    image: menuImg,
    twitterCard: menuCard,
    noindex: false,
  };
}

function renderMetaTags(meta: OgMeta): string {
  const tags = [
    `<meta name="description" content="${escAttr(meta.description)}"/>`,
    `<meta property="og:type" content="website"/>`,
    `<meta property="og:site_name" content="${escAttr(meta.siteName)}"/>`,
    `<meta property="og:title" content="${escAttr(meta.title)}"/>`,
    `<meta property="og:description" content="${escAttr(meta.description)}"/>`,
    `<meta property="og:url" content="${escAttr(meta.url)}"/>`,
    `<meta property="og:locale" content="${escAttr(ogLocale(meta.lang))}"/>`,
    `<meta name="twitter:card" content="${escAttr(meta.twitterCard)}"/>`,
    `<meta name="twitter:title" content="${escAttr(meta.title)}"/>`,
    `<meta name="twitter:description" content="${escAttr(meta.description)}"/>`,
  ];
  if (!meta.noindex) {
    tags.push(`<link rel="canonical" href="${escAttr(meta.url)}"/>`);
  }
  if (meta.image) {
    tags.push(
      `<meta property="og:image" content="${escAttr(meta.image.url)}"/>`,
      `<meta property="og:image:width" content="${meta.image.width}"/>`,
      `<meta property="og:image:height" content="${meta.image.height}"/>`,
      `<meta property="og:image:type" content="image/jpeg"/>`,
      `<meta property="og:image:alt" content="${escAttr(meta.image.alt)}"/>`,
      `<meta name="twitter:image" content="${escAttr(meta.image.url)}"/>`,
    );
  }
  if (meta.noindex) {
    tags.push(`<meta name="robots" content="noindex, nofollow"/>`);
  }
  return tags.join('');
}

function rewriteHtml(shellRes: Response, meta: OgMeta): Response {
  const metaHtml = renderMetaTags(meta);
  const rewriter = new HTMLRewriter()
    .on('html', {
      element(el) {
        el.setAttribute('lang', meta.lang);
        el.setAttribute('dir', meta.dir);
      },
    })
    .on('title', {
      element(el) {
        el.setInnerContent(meta.title);
      },
    })
    .on(
      'meta[name="description"], meta[property^="og:"], meta[name^="twitter:"], meta[name="robots"], link[rel="canonical"]',
      {
        element(el) {
          el.remove();
        },
      },
    )
    .on('head', {
      element(el) {
        el.append(metaHtml, { html: true });
      },
    });
  return rewriter.transform(shellRes);
}

function looksLikeStaticFile(pathname: string): boolean {
  const last = pathname.split('/').pop() ?? '';
  return last.includes('.');
}

const worker = {
  async fetch(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
    }

    const url = new URL(req.url);

    // Any file-like path that reached the Worker passes straight through to Static Assets.
    if (looksLikeStaticFile(url.pathname)) {
      return env.ASSETS.fetch(req);
    }

    // Step 2: Trust X-Menu-Original-Host ONLY when X-Menu-Proxy-Secret matches PROXY_SECRET.
    const rawOrigHost = (req.headers.get('x-menu-original-host') ?? '').trim().toLowerCase();
    const proxyVerified = rawOrigHost !== '' && HOST_RE.test(rawOrigHost) && (await proxySecretOk(req, env));
    const effectiveHost = proxyVerified ? rawOrigHost : url.hostname.toLowerCase();
    const ownHost = isOwnHost(effectiveHost);
    const parsed = parsePath(url, ownHost);

    const ua = req.headers.get('user-agent') ?? '';
    const isCrawler = CRAWLER_RE.test(ua);

    // Fast path for human browsers: 0 upstream fetches, serves static SPA shell directly.
    if (!isCrawler) {
      const shell = await env.ASSETS.fetch(new Request(new URL('/', req.url), { method: req.method, headers: req.headers }));
      const headers = new Headers(shell.headers);
      headers.set('Cache-Control', parsed.draft ? 'no-store' : 'public, max-age=0, must-revalidate');
      headers.set('X-Content-Type-Options', 'nosniff');
      headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
      headers.set('Vary', 'User-Agent');
      if (parsed.draft) headers.set('X-Robots-Tag', 'noindex, nofollow');
      return new Response(shell.body, { status: shell.status, headers });
    }

    // Crawler path: check Worker cache first (non-draft only).
    const cache = caches.default;
    const cacheKey = new Request(`https://og-cache.internal/${effectiveHost}${url.pathname}`, { method: 'GET' });
    if (!parsed.draft) {
      const cached = await cache.match(cacheKey);
      if (cached) {
        const hitHeaders = new Headers(cached.headers);
        hitHeaders.set('Cache-Control', `public, max-age=${BOT_CACHE_TTL_S}, must-revalidate`);
        if (req.method === 'HEAD') return new Response(null, { status: cached.status, headers: hitHeaders });
        return new Response(cached.body, { status: cached.status, headers: hitHeaders });
      }
    }

    const [shell, meta] = await Promise.all([
      env.ASSETS.fetch(new Request(new URL('/', req.url), { method: 'GET' })),
      resolveOgMeta(url, effectiveHost, ownHost, parsed, env),
    ]);

    const transformed = rewriteHtml(shell, meta);
    const headers = new Headers(transformed.headers);
    headers.set('Content-Type', 'text/html; charset=utf-8');
    headers.set('Cache-Control', parsed.draft ? 'no-store' : `public, max-age=${BOT_CACHE_TTL_S}, must-revalidate`);
    headers.set('X-Content-Type-Options', 'nosniff');
    headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
    headers.set('Vary', 'User-Agent');
    if (meta.noindex) headers.set('X-Robots-Tag', 'noindex, nofollow');

    const finalRes = new Response(transformed.body, { status: 200, headers });

    if (!parsed.draft) {
      ctx.waitUntil(cache.put(cacheKey, finalRes.clone()));
    }
    if (req.method === 'HEAD') {
      return new Response(null, { status: 200, headers });
    }
    return finalRes;
  },
};

export default worker;
