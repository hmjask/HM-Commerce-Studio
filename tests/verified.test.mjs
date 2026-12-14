import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { catalog, whatsapp } from "../src/catalog.mjs";
const get = name => readFileSync(new URL("../"+name,import.meta.url));
const json = name => JSON.parse(get(name));
const data = catalog(json("data/products.json"),json("data/categories.json"));
const prices = [50,120,70,125,50,120,70,50,7,100,50];
const approved = json("tests/images.sha256.json");

test("V0.2.0 references match the checked MAD amounts and the two approved image versions",()=>{
  assert.equal(data.products.length, prices.length);
  assert.equal(data.categories.length,7);
  for (const [i,n] of prices.entries()) {
    const id = "LS-"+String(i+1).padStart(4,"0");
    const p = data.products.find(x=>x.id===id);
    assert.equal(p.price,n);
    assert.equal(Boolean(p.unitNeedsReview),i>=8);
    assert.equal(p.images.length,1);
    for(const field of ["card","full"]) {
      const file=p.images[0][field];
      const bytes=get(file);
      assert.equal(createHash("sha256").update(bytes).digest("hex"),approved[file]);
      if(field==="card") assert.ok(bytes.length<100000);
    }
    const url=new URL(whatsapp(p,"https://example.com/ma/"));
    assert.equal(url.pathname,"/393248454214");
    assert.ok(url.searchParams.get("text").includes("/ma/#p/"+id));
  }
  const paths=readdirSync(new URL("../assets/products/",import.meta.url),{recursive:true}).filter(x=>x.endsWith(".webp"));
  assert.equal(paths.length,Object.keys(approved).length);
});
test("price sorting, accent folding and no empty filters",()=>{
  assert.deepEqual(data.select({order:"asc"}).map(p=>p.price),[...prices].sort((a,b)=>a-b));
  assert.deepEqual(data.select({order:"desc"}).map(p=>p.price),[...prices].sort((a,b)=>b-a));
  assert.deepEqual(data.select({query:"شِتوي ny"}).map(p=>p.id),["LS-0001"]);
  assert.ok(data.categories.every(c=>data.select({category:c.id}).length>0));
  const later=data.products.map((p,i)=> i===4 ? {...p,addedAt:"2026-12-15"} : p);
  assert.equal(catalog(later,data.categories).select({order:"new"})[0].id,later[4].id);
});
