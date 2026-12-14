// Public data only. Private review records are never fetched in the browser.
export const WA = "https://wa.me/212613106123";
export const money = n => new Intl.NumberFormat("ar-MA-u-nu-latn", {
  useGrouping: false, maximumFractionDigits: 2
}).format(n) + " درهم";

export function fold(value) {
  return String(value ?? "").toLowerCase().normalize("NFKD")
    .replace(/[\u064B-\u065F\u0670\u0640\u0300-\u036F]/gu, "")
    .replace(/[إأآٱ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
    .replace(/[٠-٩]/g, c => c.charCodeAt(0) - 1632)
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function linkTo(id, base) {
  const url = new URL(base);
  url.search = "";
  url.hash = "p/" + encodeURIComponent(id);
  return url.href;
}

export function enquiry(p, base) {
  if (!p) return "السلام عليكم لالة ستور 🌸، بغيت نسول على شي منتوج عندكم، الله يخليكم."
  return [
    "السلام عليكم لالة ستور 🌸، عجبني هاد المنتوج وبغيت نسول عليه:",
    "", "المنتوج: " + p.name, "الثمن: " + money(p.price),
    "المرجع: " + p.id, "رابط المنتوج: " + linkTo(p.id, base),
    "", ...(p.unitNeedsReview ? ["شحال من قطعة داخلة فهاد الثمن؟"] : []), "واش مازال متوفر؟ وكيفاش نقدر ناخدو؟ شكراً بزاف."
  ].join("\n");
}

export function whatsapp(p, base) {
  return WA + "?text=" + encodeURIComponent(enquiry(p, base));
}

export function catalog(products, categories) {
  if (!Array.isArray(products) || !Array.isArray(categories)) throw Error("Malformed catalog");
  const names = new Map(categories.map(c => [c.id, c.name]));
  const keys = new Map();
  const published = products.filter(p => p.status === "published");
  for (const p of published) {
    if (!/^LS-[0-9]{4,8}$/.test(p.id) || keys.has(p.id) || !names.get(p.category) ||
        p.currency !== "MAD" || p.priceConfirmed !== true ||
        !Number.isSafeInteger(Math.round(p.price * 100)) || !(p.price > 0) ||
        p.price !== Math.round(p.price * 100) / 100 || !p.name?.trim() || !p.description?.trim() ||
        !Array.isArray(p.images) || !p.images.length || !p.images.every((im, i) =>
          im.card === "assets/products/" + p.id + "/card-" + (i + 1) + ".webp" &&
          im.full === "assets/products/" + p.id + "/full-" + (i + 1) + ".webp" &&
          im.alt?.trim()) || !Number.isFinite(Date.parse(p.addedAt))) {
      throw Error("Invalid product");
    }
    keys.set(p.id, fold([p.id, p.name, p.description, p.color,
      names.get(p.category), ...(p.aliases || []), ...(p.sizes || [])].join(" ")));
  }
  const visible = categories.filter(c => published.some(p => p.category === c.id));
  function select({ query = "", category = "", order = "new", saved = null } = {}) {
    const terms = fold(query).split(/\s+/);
    return published.filter(p => (!category || p.category === category) &&
      (!saved || saved.has(p.id)) && terms.every(t => keys.get(p.id).includes(t)))
      .sort((a,b) => (order === "asc" ? a.price - b.price :
        order === "desc" ? b.price - a.price : 0) ||
        Date.parse(b.addedAt) - Date.parse(a.addedAt));
  }
  return { products: published, categories: visible, names, select };
}

