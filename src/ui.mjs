import { money, whatsapp } from "./catalog.mjs";

const paths = {
  search:'<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
  close:'<path d="M5 5l14 14m0-14L5 19"/>',
  heart:'<path d="M20.7 5.7a5.6 5.6 0 0 0-8 0L12 6.5l-.7-.8a5.6 5.6 0 0 0-8 8L12 22l8.7-8.3a5.6 5.6 0 0 0 0-8Z"/>',
  sun:'<circle cx="12" cy="12" r="4.3"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4.2 4.2l1.5 1.5m12.6 12.6 1.5 1.5M4.2 19.8l1.5-1.5M18.3 5.7l1.5-1.5"/>',
  moon:'<path d="M20.8 14.5A9.4 9.4 0 0 1 9.5 3.2a9.5 9.5 0 1 0 11.3 11.3Z"/>',
  sort:'<path d="M7 20V4m-4 4 4-4 4 4m6-4v16m-4-4 4 4 4-4"/>',
  share:'<circle cx="5" cy="12" r="2.8"/><circle cx="18" cy="5" r="2.8"/><circle cx="18" cy="19" r="2.8"/><path d="m7.6 10.6 7.8-4.2m-7.8 7 7.8 4.2"/>',
  zoom:'<circle cx="10" cy="10" r="7.6"/><path d="m16 16 5 5M6.5 10h7M10 6.5v7"/>',
  minus:'<circle cx="10" cy="10" r="7.6"/><path d="m16 16 5 5M6.5 10h7"/>',
  wa:'<path d="M3.3 16.8a9.7 9.7 0 1 1 3.9 3.8L2 22Z"/><path stroke="none" fill="currentColor" d="M8.2 6.4c-.5.1-1.8 1.4-1.7 3.1.1 2.4 3.4 6.9 7.7 8 1.8.5 3.9-.6 3.9-2.5 0-.3-.1-.5-.4-.7l-2.6-1.2c-.3-.1-.5 0-.7.3l-1 1.2c-1.6-.6-3.1-2-3.9-3.6l.9-1.2c.2-.3.2-.5.1-.8L9.4 6.6c-.2-.3-.6-.3-1.2-.2Z"/>'
};

export const $ = id => document.getElementById(id);
export function node(tag, cls, ...children) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  el.append(...children);
  return el;
}
export function icon(name) {
  const holder = node("span");
  // Only private, static SVG paths appear in this markup.
  holder.innerHTML = '<svg aria-hidden="true" class="glyph-'+name+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'+paths[name]+'</svg>';
  return holder.firstChild;
}
export function button(label, cls, fn, ...children) {
  const b = node("button", cls, ...children);
  b.type="button";
  b.setAttribute("aria-label",label);
  b.onclick=fn;
  return b;
}
export const preview = /(^|\.)github\.io$/i.test(location.hostname);
export function contact(p) {
  if (preview) return null;
  const link = node("a","btn contact",icon("wa"),node("span","",p && $("detail").open ? "سولي على هاد المنتوج" : "واتساب"));
  link.href = whatsapp(p, location.href);
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.setAttribute("aria-label",p ? "سولي على " + p.name + " فالواتساب" : "تواصلي معنا فالواتساب");
  return link;
}
export function picture(im, size="card", eager=false) {
  const img = node("img");
  img.alt=im.alt;
  img.loading=eager ? "eager" : "lazy";
  img.decoding="async";
  img.onerror=()=>img.replaceWith(node("span","missing","تعذّر تحميل الصورة"));
  img.src=im[size];
  return img;
}
export function productLink(p, cls, child) {
  const a=node("a",cls,child);
  a.href="#p/"+encodeURIComponent(p.id);
  return a;
}
export function card(p, eager, saved, toggle) {
  const like=button("حفظ " + p.name,"icon heartButton",()=>toggle(p.id),icon("heart"));
  like.setAttribute("aria-pressed",String(saved.has(p.id)));
  like.dataset.like=p.id;
  const actions=node("div","actions",productLink(p,"btn details","التفاصيل"));
  if(!preview) actions.append(contact(p));
  const imageAnchor=productLink(p,"visual",picture(p.images[0],"card",eager));
  imageAnchor.setAttribute("aria-label","شوفي "+p.name);
  return node("article","",imageAnchor,like,node("h3","",productLink(p,"",p.name)),
    node("p","price",money(p.price)),...(p.unitNeedsReview ? [node("small","unit","عدد القطع خاصّو تأكيد")] : []),actions);
}
export function empty(title, hint, action) {
  const img = node("img");
  img.width=46;img.height=46;img.alt="";img.src="assets/branding/rosette.svg";
  const el=node("div","empty",img,node("h3","",title),node("p","",hint));
  el.setAttribute("role","status");
  if(action) el.append(action);
  return el;
}

