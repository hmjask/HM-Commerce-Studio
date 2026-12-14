// Smoke-test only the project's own educational Pages URL after a push.
import {chromium} from "playwright";
import {readFile,writeFile} from "node:fs/promises";
import assert from "node:assert/strict";
const expected = JSON.parse(await readFile("data/products.json","utf8"));
const browser = await chromium.launch();
const url = "https://hmjask.github.io/HM-Commerce-Studio/";
try {
  const page = await browser.newPage({viewport:{width:390,height:844},locale:"ar-MA"});
  const errors = [];
  page.on("pageerror",err=>errors.push(err.message));
  for (let i=0;i<8;i++){
    const res=await page.goto(url+"?v="+process.env.GITHUB_SHA,{waitUntil:"domcontentloaded",timeout:20000});
    if (res.ok() && await page.locator('meta[name=version][content="0.2.4"]').count()) break;
    await page.waitForTimeout(8000);
  }
  await page.waitForSelector("#products article",{timeout:15000});
  assert.equal(await page.locator("article").count(),expected.length);
  const remote=await page.evaluate(async()=>{
    await document.fonts.ready;
    await Promise.all([...document.images].map(im=>{im.loading="eager";return im.decode()}));
    return {width:innerWidth,scroll:document.documentElement.scrollWidth,
      images:document.querySelectorAll("article img").length,
      data:await (await fetch("./data/products.json")).json()};
  });
  assert.equal(remote.scroll,remote.width);
  assert.deepEqual(remote.data,expected);
  assert.equal(remote.images,expected.length);
  assert.equal(await page.locator("article .heartButton,article .imageContact").count(),0);
  assert.equal(await page.locator("article .actions .cardContact").count(),expected.length);
  await page.screenshot({path:"evidence/pages-live.png",fullPage:true});
  await page.goto(url+"#p/LS-0001");
  await page.waitForSelector("#detail[open]");
  const links=await page.locator('a[href*="wa.me"]').evaluateAll(els=>els.map(e=>e.href));
  assert.ok(links.length>=expected.length+2);
  assert.ok(links.every(href=>new URL(href).origin+new URL(href).pathname==="https://wa.me/212613106123"));
  assert.equal(await page.locator('a[href^="tel:"]').count(),0);
  assert.deepEqual(errors,[]);
  const result={url,commit:process.env.GITHUB_SHA,images:remote.images,products:expected.length,errors,whatsappLinksVerified:true};
  console.log("Verified live educational preview",JSON.stringify(result));
  await writeFile("evidence/pages-live.json",JSON.stringify(result,null,2));
} finally { await browser.close(); }
