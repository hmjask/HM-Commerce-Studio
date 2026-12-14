import test from "node:test";
import assert from "node:assert/strict";
import {catalog, fold, linkTo, whatsapp, WA} from "../src/catalog.mjs";
const categories = [{id:"slippers",name:"البانطوف"}, {id:"unused",name:"غير مستعمل"}];
const item = {
  id:"LS-0001",name:"بانطوف شتوي رمادي بنقشة NY",category:"slippers",price:50,
  aliases:["بنتوف", "صباط الدار"],description:"بانطوف ديال الدار",color:"رمادي",
  status:"published", currency:"MAD", priceConfirmed:true,addedAt:"2026-12-14",
  images:[{card:"assets/products/LS-0001/card-1.webp",full:"assets/products/LS-0001/full-1.webp",alt:"بانطوف"}]
};
test("includes only published, verified entries and nonempty categories",()=>{
  const data = catalog([item,{status:"review"}],categories);
  assert.equal(data.products.length,1);
  assert.equal(data.categories.length,1);
  for(const replace of [{price:null},{price:0},{price:"50"},{priceConfirmed:false},{currency:"USD"},
    {images:[]},{images:[{full:"https://example.org"}]},{category:"unknown"}])
    assert.throws(()=>catalog([{...item,...replace}],categories));
  assert.throws(()=>catalog([item,item],categories));
});
test("Arabic spelling, search, price order and saved filter",()=>{
  assert.equal(fold("إِكْسِسْوَارَات ١٢"),"اكسسوارات 12");
  const data = catalog([item],categories);
  for (const query of ["بَنْتُوف","NY رمادي","صباط الدار","LS-٠٠٠١"])
    assert.equal(data.select({query,category:"slippers",order:"asc"}).length,1);
  assert.equal(data.select({query:"غير موجود"}).length,0);
  assert.equal(data.select({saved:new Set()}).length,0);
});
test("links keep the deployment subdirectory, use the requested WhatsApp number and encode Arabic",()=>{
  const base="https://example.org/shop/?q=x#catalog";
  const link=linkTo(item.id,base);
  assert.equal(link,"https://example.org/shop/#p/LS-0001");
  const url=new URL(whatsapp(item,base));
  assert.equal(url.origin + url.pathname, WA);
  assert.equal(WA,"https://wa.me/393248454214");
  for(const value of [item.name, "50 درهم", item.id, link, "واش مازال متوفر؟"])
    assert.ok(url.searchParams.get("text").includes(value));
});

