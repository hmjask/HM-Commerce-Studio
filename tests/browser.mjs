import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
const { chromium } = createRequire(import.meta.url)("playwright");
const root = fileURLToPath(new URL("../dist/",import.meta.url));
const dir = resolve(process.env.EVIDENCE_DIR || "evidence");
await mkdir(dir,{recursive:true});
const items = JSON.parse(await readFile(root+"data/products.json","utf8"));
const categories = JSON.parse(await readFile(root+"data/categories.json","utf8"));
const mimes = {".html":"text/html",".json":"application/json",".mjs":"text/javascript",".js":"text/javascript",".css":"text/css",".woff2":"font/woff2",".svg":"image/svg+xml",".webp":"image/webp"};
const prefix="/HM-Commerce-Studio/";
const server=createServer(async(req,res)=>{
  try {
    const path=new URL(req.url,"http://localhost").pathname;
    if (!path.startsWith(prefix)) throw Error();
    const relative=path.slice(prefix.length)||"index.html";
    if(!/^(index\.html$|(assets|styles|data|src)\/)/.test(relative)) throw Error();
    const file=resolve(root,relative);
    if (!file.startsWith(resolve(root)+sep)) throw Error();
    const data=await readFile(file);
    res.writeHead(200,{"content-type":mimes[extname(file)] || "application/octet-stream"});
    res.end(data);
  } catch {res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));
const base="http://127.0.0.1:"+server.address().port+prefix;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true});
const report={browser:browser.version(),runAt:new Date().toISOString(),origin:"local HTTP, project subpath",products:items.length,views:[],tests:[],errors:[]};
const expected=items.map(p=>p.id);
function check(ok,desc){assert.ok(ok,desc);report.tests.push(desc)}
const errors=report.errors;
const shot=async(p,name,fullPage=false)=>p.screenshot({path:dir+"/"+name+".png",fullPage,animations:"disabled"});
function observe(p) {
  p.setDefaultTimeout(9000);
  p.on("pageerror",err=>errors.push(err.message));
  p.on("console",m=>{if(m.type()==="error")errors.push(m.text())});
  p.on("response",r=>{if(r.status()>=400)errors.push([r.status(),r.url()])});
}
async function ready(page) {
  await page.waitForSelector("#products[aria-busy=false] article");
  return page.evaluate(async()=>{
    await document.fonts.ready;
    await Promise.all([...document.images].map(img=>{img.loading="eager";return img.decode()}));
    const grid=document.querySelector("#products");
    const metrics=performance.getEntriesByType("resource").filter(e=>e.name.includes("/assets/products/"));
    const bounds=[...document.querySelectorAll("header,nav,.hero,#cats,article,.toolbar,.actions,.visual,h3,.price,footer")].map(e=>e.getBoundingClientRect());
    return {
      rtl:getComputedStyle(document.body).direction,scroll:document.documentElement.scrollWidth,
      width:innerWidth,height:innerHeight,columns:getComputedStyle(grid).gridTemplateColumns.split(" ").length,
      products:grid.children.length,firstCardY:Math.round(grid.firstChild.getBoundingClientRect().top),
      outOfBounds:bounds.filter(r=>r.left < -1 || r.right>innerWidth+1).length,
      imagesOK:[...document.querySelectorAll("article img")].filter(e=>e.naturalWidth>0).length,
      visibleSearch:document.querySelector(innerWidth<700 ? "#toggleSearch svg" : "#search").getBoundingClientRect().width>12,
      fonts:document.fonts.check("700 24px Vazir","لالة") && document.fonts.check("400 16px Vazir","سوار"),
      cardBytes:metrics.reduce((n,r)=>n+r.encodedBodySize,0), maxImageMs:Math.round(Math.max(0,...metrics.map(e=>e.duration))),
      domMs:Math.round(performance.getEntriesByType("navigation")[0].domContentLoadedEventEnd)
    };
  });
}
async function rows(page){return page.locator("article").evaluateAll(els=>els.map(e=>({
  id:e.dataset.productId,price:e.querySelector(".price").textContent,
  name:e.querySelector("h3").textContent,src:e.querySelector("img")?.getAttribute("src"),
  link:e.querySelector(".visual").getAttribute("href"),wa:e.querySelector(".contact")?.href
})))}
const ids=async p=>(await rows(p)).map(r=>r.id);
function validWA(href,product) {
  const u=new URL(href);
  assert.equal(u.origin+u.pathname,"https://wa.me/212613106123");
  const text=u.searchParams.get("text");
  if(product) for(const bit of [product.name,product.price+" درهم",product.id,base+"#p/"+product.id,"واش مازال متوفر؟"])
    assert.ok(text.includes(bit), bit);
  if(product?.unitNeedsReview) assert.ok(text.includes("شحال من قطعة"));
}
try {
  for (const [width,height] of [[320,720],[360,800],[390,844],[412,915],[768,1024],[1024,768],[1440,1000]]) {
    const ctx=await browser.newContext({viewport:{width,height},locale:"ar-MA",colorScheme:"light",reducedMotion:"reduce",isMobile:width<700,hasTouch:width<700});
    const p=await ctx.newPage();observe(p);
    await p.goto(base);
    const v=await ready(p);report.views.push(v);
    console.log("layout",v);
    assert.equal(v.width,width);assert.equal(v.scroll,width);assert.equal(v.rtl,"rtl");
    assert.equal(v.products,items.length);assert.equal(v.columns,width<700?2:width<980?3:4);
    assert.equal(v.outOfBounds,0);assert.equal(v.imagesOK,items.length);assert.ok(v.visibleSearch && v.fonts);
    assert.ok(v.firstCardY<height);
    assert.deepEqual(await ids(p),expected);
    for(const row of await rows(p)){
      const product=items.find(a=>a.id===row.id);
      assert.equal(row.price,product.price+" درهم");assert.equal(row.name,product.name);
      assert.equal(row.src,product.images[0].card);assert.equal(row.link,"#p/"+product.id);validWA(row.wa,product);
    }
    validWA(await p.locator("#contact a").getAttribute("href"));
    assert.equal(await p.locator('a[href^="tel:"]').count(),0);
    await shot(p,"home-"+width);
    if([390,1440].includes(width))await shot(p,"full-"+width,true);
    await p.locator("article h3 a").first().click();
    await p.waitForSelector("#detail[open] .mainPhoto img");
    await p.locator(".mainPhoto img").evaluate(im=>im.decode());
    assert.equal(await p.locator("#title").textContent(),items[0].name);
    assert.ok(await p.locator("#detail").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
    if([320,390,768,1440].includes(width))await shot(p,"detail-"+width);
    await p.locator(".mainPhoto").click();
    await p.waitForSelector("#viewer[open] img");
    await p.locator("#zoom").click();
    assert.ok(await p.locator("#photo").evaluate(e=>e.scrollWidth>e.clientWidth));
    if(width===390)await shot(p,"zoom-"+width);
    await p.locator("#zoom").click();
    await p.locator("#exitViewer").click();
    await p.locator("#close").click();
    await p.locator("#theme").click();
    await p.reload();await ready(p);
    assert.equal(await p.locator("html").getAttribute("data-mode"),"dark");
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth===innerWidth));
    if([390,1440].includes(width))await shot(p,"dark-"+width);
    await p.locator("#theme").click();
    if(width<700)await p.locator("#toggleSearch").click();
    await p.fill("#search","بَنْتُوف");
    assert.deepEqual(await ids(p),["LS-0001"]);
    await p.fill("#search","ذَهَبِي");
    await p.locator('[data-category="sets"]').click();
    await p.selectOption("#sort","asc");
    const result=items.filter(a=>a.category==="sets").sort((a,b)=>a.price-b.price).map(a=>a.id);
    assert.deepEqual(await ids(p),result);
    if(width===390)await shot(p,"filtered-"+width);
    await p.selectOption("#sort","desc");
    assert.deepEqual(await ids(p),items.filter(a=>a.category==="sets").sort((a,b)=>b.price-a.price).map(a=>a.id));
    await p.fill("#search","مستحيل-0000000");
    assert.equal(await p.locator("article").count(),0);
    if(width===390)await shot(p,"no-results-"+width);
    await p.locator(".empty button").click();
    assert.deepEqual(await ids(p),expected);
    assert.equal(await p.locator("article .heartButton,article .imageContact").count(),0);
    assert.equal(await p.locator("article .actions .cardContact").count(),items.length);
    assert.ok(await p.locator("article").evaluateAll(els=>els.every(e=>{
      const a=e.querySelector(".actions .cardContact"),d=e.querySelector(".actions .details"),s=a.querySelector("span"),i=a.querySelector("svg");
      const r=a.getBoundingClientRect(),dr=d.getBoundingClientRect(),css=getComputedStyle(a);
      const fits=el=>{const b=el.getBoundingClientRect();return b.left>=r.left-1&&b.right<=r.right+1&&b.top>=r.top-1&&b.bottom<=r.bottom+1};
      return Math.abs(r.width-dr.width)<=1 && r.height>=44 && fits(s)&&fits(i)&&css.color==="rgb(255, 255, 255)"&&css.backgroundColor==="rgb(21, 128, 71)";
    })),"Card WhatsApp label and icon must fit the green button");
    assert.ok(await p.locator("article").evaluateAll(els=>els.every(e=>e.querySelector(".actions .cardContact").getBoundingClientRect().top>=e.querySelector(".visual").getBoundingClientRect().bottom)));
    await p.locator("article .visual").first().click();
    await p.waitForSelector("#detail[open] .detailSave");
    await p.locator(".detailSave").click();
    await p.locator("#close").click();
    await p.reload();await ready(p);await p.locator("#saved").click();
    assert.deepEqual(await ids(p),[items[0].id]);
    await p.locator("article .visual").first().click();
    await p.waitForSelector("#detail[open] .detailSave");
    await p.locator(".detailSave").click();await p.locator("#close").click();
    assert.equal(await p.locator("article").count(),0);
    await ctx.close();
    check(true,width+"px: RTL, images and amounts, search, sort, filter, empty state, reset, detail, zoom, favorites and dark mode");
    await writeFile(dir+"/results.json",JSON.stringify(report,null,2));
  }
  const p=await browser.newPage({viewport:{width:390,height:844},locale:"ar-MA"});observe(p);
  await p.goto(base+"#p/LS-0001");
  await p.waitForSelector("#detail[open] .mainPhoto img");
  await p.evaluate(()=>Object.defineProperty(navigator,"share",{value:undefined,configurable:true}));
  await p.context().grantPermissions(["clipboard-read","clipboard-write"]);
  await p.locator("#share").click();
  await p.waitForFunction(()=>document.querySelector("#shareStatus").textContent.includes("تنسخ"));
  assert.equal(await p.evaluate(()=>navigator.clipboard.readText()),base+"#p/LS-0001");
  check(true,"Shares a product link through Chromium clipboard, no outbound messages");
  for (const item of items) {
    await p.goto(base+"#p/"+item.id);
    await p.waitForFunction(id=>document.querySelector("#detail[open] dd bdi:last-child") && document.querySelector("#info dl").textContent.includes(id),item.id);
    const img=p.locator(".mainPhoto img");
    await img.evaluate(el=>el.decode());
    assert.equal(await img.getAttribute("src"),item.images[0].full);
    assert.equal(await p.locator("#title").textContent(),item.name);
    assert.equal(await p.locator(".description .price").textContent(),item.price+" درهم");
    validWA(await p.locator(".description a").getAttribute("href"),item);
    const similar=await p.locator(".related a").evaluateAll(a=>a.map(e=>e.hash.slice(3)));
    const allowed=items.filter(x=>x.id!==item.id && x.category===item.category).map(x=>x.id);
    assert.equal(similar.length,Math.min(3,allowed.length));assert.ok(similar.every(id=>allowed.includes(id)));
  }
  check(true,"Every direct link, full photo, name, reference, related items, WhatsApp URL and MAD amount");
  await p.goto(base+"#p/LS-9999");await p.waitForSelector("#detail .empty");
  await p.keyboard.press("Escape");await p.waitForSelector("#detail",{state:"hidden"});
  await p.goto(base);await ready(p);
  for (const cat of categories){
    await p.locator('[data-category="'+cat.id+'"]').click();
    assert.deepEqual(await ids(p),items.filter(a=>a.category===cat.id).map(a=>a.id));
  }
  check(true,"Invalid deep link handling and all visible categories");
  const preview=await browser.newPage({viewport:{width:390,height:844}});observe(preview);
  await preview.route("https://hmjask.github.io/**",async route=>{
    const url=new URL(route.request().url());
    const res=await preview.request.get(base+url.pathname.slice(prefix.length));
    await route.fulfill({response:res});
  });
  await preview.goto("https://hmjask.github.io"+prefix);
  await ready(preview);
  await shot(preview,"educational-host-simulation");
  await preview.locator("article .visual").first().click();await preview.waitForSelector("#detail[open]");
  const links=await preview.locator('a[href*="wa.me"]').evaluateAll(els=>els.map(e=>e.href));
  assert.ok(links.length>=items.length+2);
  assert.ok(links.every(href=>new URL(href).origin+new URL(href).pathname==="https://wa.me/212613106123"));
  assert.equal(await preview.locator('a[href^="tel:"]').count(),0);
  check(true,"Hosted preview simulation: WhatsApp links use the Moroccan number; no telephone links");
  assert.deepEqual(errors,[]);
  report.pass=true;console.log("PASS",report.tests.length);
} catch (err) {
  report.pass=false;report.failure=err.message;
  console.error(err);process.exitCode=1;
} finally {
  await writeFile(dir+"/results.json",JSON.stringify(report,null,2));
  await browser.close();server.close();
}
