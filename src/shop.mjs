import { catalog, money, linkTo } from "./catalog.mjs?v=024";
import { $, node, icon, button, picture, card, contact, empty, productLink } from "./ui.mjs?v=024";

const root = document.documentElement;
const title = document.title;
let db, current, previousFocus, category = "", onlySaved = false;
let saved = new Set();
try {
  const values = JSON.parse(localStorage.getItem("lalla-saved") || "[]");
  if (Array.isArray(values)) saved = new Set(values.filter(x => typeof x === "string"));
} catch { /* Leave a usable in-memory collection. */ }

function applyTheme(mode) {
  root.dataset.mode = mode;
  const dark = mode === "dark";
  $("theme").replaceChildren(icon(dark ? "sun" : "moon"));
  $("theme").setAttribute("aria-label", dark ? "المظهر الفاتح" : "المظهر الداكن");
  document.querySelector('meta[name="theme-color"]').content = dark ? "#231820" : "#FFF9F0";
}
applyTheme(root.dataset.mode || "light");
$("theme").onclick = () => {
  applyTheme(root.dataset.mode === "dark" ? "light" : "dark");
  try { localStorage.setItem("lalla-theme", root.dataset.mode); } catch {}
};
document.querySelectorAll("[data-icon]").forEach(el => el.append(icon(el.dataset.icon)));
$("contact").append(contact());

function favorite(id) {
  if (saved.has(id)) saved.delete(id);
  else saved.add(id);
  try { localStorage.setItem("lalla-saved", JSON.stringify([...saved])); } catch {}
  if (onlySaved) render();
  document.querySelectorAll("[data-like]").forEach(b => {
    const active=saved.has(b.dataset.like);
    b.setAttribute("aria-pressed",String(active));
    b.setAttribute("aria-label",active?"حيدي من المفضلة":"حفظي فالمفضلة");
    b.replaceChildren(icon("bookmark"),active?"حيدي من المفضلة":"حفظي فالمفضلة");
  });
}

function reset() {
  category = ""; onlySaved = false;
  $("sort").value = "new"; $("search").value = "";
  render();
}
function render() {
  if (!db) return;
  const query = $("search").value.trim();
  const order = $("sort").value;
  const items = db.select({query,category,order,saved:onlySaved ? saved : null});
  $("clear").hidden = !$("search").value;
  $("toggleSearch").classList.toggle("active", !!query);
  $("saved").setAttribute("aria-pressed", String(onlySaved));
  $("sortLabel").hidden = db.products.length < 2;
  $("count").textContent = db.products.length ? "(" + items.length + ")" : "";
  $("heading").textContent = onlySaved ? "المفضلة" : query ? "نتائج البحث" : db.names.get(category) || "شوفي التشكيلة";
  $("reset").hidden = !(query || onlySaved || category || order !== "new") || !items.length;
  for (const b of $("cats").children) b.setAttribute("aria-pressed", String(b.dataset.category === category));
  const grid = $("products");
  grid.setAttribute("aria-busy","false");
  if (!db.products.length) {
    grid.replaceChildren(empty("كنوجّدو التشكيلة ديالنا", "رجعي قريب باش تلقاي الصور والأثمنة."));
  } else if (!items.length) {
    grid.replaceChildren(empty(onlySaved && !query && !category ? "المفضّلة باقا خاوية" : "ما لقيناش نتيجة",
      onlySaved ? "ضغطي على القلب باش تحفظي المنتوج هنا." : "جرّبي كلمة أخرى أو بدّلي الصنف.",
      button("عرض الكل","primary",reset,"عرض الكل")));
  } else {
    grid.replaceChildren(...items.map((p,i) => card(p, i < 4, saved, favorite)));
  }
}
function searchBox(open) {
  $("searchBox").classList.toggle("open", open);
  $("toggleSearch").setAttribute("aria-expanded", String(open));
  if (open) $("search").focus(); else $("toggleSearch").focus();
}
$("toggleSearch").onclick = () => searchBox(!$("searchBox").classList.contains("open"));
$("clear").onclick = () => { $("search").value = ""; render(); $("search").focus(); };
$("search").oninput = render;
$("search").onkeydown = event => {
  if (event.key === "Enter") { event.preventDefault(); $("search").blur(); $("catalog").scrollIntoView(); }
  if (event.key === "Escape" && !$("search").value && matchMedia("(max-width:699px)").matches) searchBox(false);
};
$("sort").onchange = render;
$("reset").onclick = reset;
$("saved").onclick = () => { onlySaved = !onlySaved; render(); };
document.querySelector(".logo").addEventListener("click", reset);

function zoom(enlarge) {
  $("photo").classList.toggle("enlarged", enlarge);
  $("zoom").setAttribute("aria-pressed",String(enlarge));
  $("zoom").setAttribute("aria-label",enlarge ? "تصغير الصورة" : "تكبير الصورة");
  $("zoom").replaceChildren(icon(enlarge ? "minus" : "zoom"));
  const box = $("photo");
  box.scrollTo((box.scrollWidth-box.clientWidth)/2, (box.scrollHeight-box.clientHeight)/2);
}
$("zoom").onclick = () => zoom(!$("photo").classList.contains("enlarged"));
$("exitViewer").onclick = () => $("viewer").close();
$("photo").onclick = () => $("zoom").click();
$("viewer").onclose = () => $("photo").replaceChildren();
function gallery(p) {
  const wrap = node("div");
  let selected = p.images[0];
  const main = button("شوفي الصورة كاملة","mainPhoto",() => {
    $("photo").replaceChildren(picture(selected,"full",true));
    $("viewer").showModal(); zoom(false);
  });
  const strip = node("div","thumbs");
  function choose(i) {
    selected = p.images[i];
    main.replaceChildren(picture(selected,"full",true),node("span","",icon("zoom")));
    [...strip.children].forEach((el,j) => el.setAttribute("aria-pressed", String(i === j)));
  }
  wrap.append(main);
  if (p.images.length > 1) {
    p.images.forEach((im, i) => strip.append(button(im.alt,"",() => choose(i),picture(im))));
    wrap.append(strip);
  }
  choose(0);
  return wrap;
}

function show(p) {
  if (!p) {
    const error = empty("هاد الرابط ما بقاش متاح","رجعي للتشكيلة باش تشوفي المنتوجات.",
      button("عرض الكل","primary",dismiss,"عرض الكل"));
    error.querySelector("h3").id = "title";
    $("info").replaceChildren(error);
    $("share").hidden = true;
    return;
  }
  $("share").hidden = false;
  document.title = p.name + " | لالة ستور";
  const name = node("h2","",p.name);
  name.id = "title";
  const info = node("div","description",name,node("div","price",money(p.price)),node("p","",p.description));
  const specs = node("dl");
  for (const [label,value] of [
    ["الصنف",db.names.get(p.category)],["اللون",p.color],["المقاسات",p.sizes?.join(" · ")],
    [p.unitNeedsReview ? "عدد القطع" : "الثمن ديال",p.unit],["المرجع",p.id]
  ]) {
    if (value) specs.append(node("dt","",label),node("dd","",node("bdi","",value)));
  }
  info.append(specs);
  info.append(contact(p));
  const bookmark=button(saved.has(p.id)?"حيدي من المفضلة":"حفظي فالمفضلة","secondary detailSave",()=>favorite(p.id),icon("bookmark"),saved.has(p.id)?"حيدي من المفضلة":"حفظي فالمفضلة");
  bookmark.dataset.like=p.id;
  bookmark.setAttribute("aria-pressed",String(saved.has(p.id)));
  info.append(bookmark);
  $("info").replaceChildren(node("div","split",gallery(p),info));
  const others = db.select({category:p.category}).filter(x => x.id !== p.id).slice(0,3);
  if (others.length) {
    const section = node("div","related");
    others.forEach(x => section.append(productLink(x,"",node("div","",
      node("div","visual",picture(x.images[0])),node("h3","",x.name),node("span","price",money(x.price))))));
    $("info").append(node("h3","","من نفس الصنف"),section);
  }
}
function route() {
  if (!db) return;
  if ($("viewer").open) $("viewer").close();
  const active = location.hash.startsWith("#p/");
  if (!active) {
    current = undefined;
    document.title = title;
    if ($("detail").open) {
      $("detail").close();
      if (previousFocus?.isConnected) previousFocus.focus({preventScroll:true});
    }
    return;
  }
  current = db.products.find(p => p.id === location.hash.slice(3));
  if (!$("detail").open) {
    previousFocus = document.activeElement;
    $("detail").showModal();
  }
  $("shareStatus").replaceChildren();
  show(current);
  $("detail").scrollTop = 0;
  $("close").focus({preventScroll:true});
}
function dismiss() {
  history.replaceState(null,"",location.pathname + location.search + "#catalog");
  route();
}
$("close").onclick = dismiss;
$("detail").oncancel = event => { event.preventDefault(); dismiss(); };
for (const modal of [$("viewer"),$("detail")]) {
  modal.onclick = event => {
    if (event.target !== modal) return;
    const r = modal.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom)
      modal === $("detail") ? dismiss() : modal.close();
  };
}
$("share").onclick = async () => {
  if (!current) return;
  const url = linkTo(current.id,location.href);
  const title = current.name;
  const status = $("shareStatus");
  if (navigator.share) {
    try { await navigator.share({title,url}); return; }
    catch (e) { if (e.name === "AbortError") return; }
  }
  try {
    await navigator.clipboard.writeText(url);
    status.textContent = "تنسخ رابط المنتوج";
  } catch {
    const box = node("input");
    box.readOnly = true; box.dir = "ltr"; box.value = url;
    box.setAttribute("aria-label","رابط المنتوج");
    status.replaceChildren("نسخي الرابط من هنا",box); box.select();
  }
};
window.addEventListener("hashchange",route);
async function get(name) {
  const res = await fetch("./data/" + name + ".json", {cache:"no-cache"});
  if (!res.ok) throw Error("Catalog request failed");
  return res.json();
}
async function load() {
  $("products").setAttribute("aria-busy","true");
  try {
    db = catalog(...await Promise.all([get("products"),get("categories")]));
    $("cats").replaceChildren();
    if (db.categories.length > 1) for (const c of [{id:"",name:"الكل"},...db.categories]) {
      const b = button(c.name,"",() => { category=c.id; render(); },c.name);
      b.dataset.category = c.id; $("cats").append(b);
    }
    render(); route();
  } catch {
    $("products").setAttribute("aria-busy","false");
    $("products").replaceChildren(empty("ما قدرناش نحمّلو التشكيلة","تأكدي من الاتصال وعاودي المحاولة.",
      button("عاودي المحاولة","primary",load,"عاودي المحاولة")));
  }
}
load();
