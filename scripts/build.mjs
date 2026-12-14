import { readFile, mkdir, writeFile, rm } from "node:fs/promises";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { catalog } from "../src/catalog.mjs";

const root = fileURLToPath(new URL("../",import.meta.url));
const read = f => readFile(resolve(root,f));
const products = JSON.parse(await read("data/products.json"));
const categories = JSON.parse(await read("data/categories.json"));
const data = catalog(products,categories);
if (!data.products.length || data.products.length !== products.length ||
    data.categories.length !== categories.length || data.names.size !== categories.length)
  throw new Error("Keep reviews, drafts and empty or duplicate categories outside the public directory.");
const fields = new Set(["id","name","description","images","price","currency","category",
  "color","unit","unitNeedsReview","status","priceConfirmed","addedAt","aliases","sizes"]);
const allowed = [
  "index.html","styles/shop.css","src/shop.mjs","src/catalog.mjs","src/ui.mjs","src/theme.js",
  "assets/branding/rosette.svg","assets/branding/riad.svg",
  "assets/fonts/amiri-arabic-700-normal.woff2","assets/fonts/amiri-OFL.txt",
  "assets/fonts/vazirmatn-arabic-400-normal.woff2","assets/fonts/vazirmatn-arabic-700-normal.woff2",
  "assets/fonts/vazirmatn-OFL.txt","data/categories.json","data/products.json"
];
for (const c of categories) {
  if(Object.keys(c).some(k=>!["id","name"].includes(k)))throw Error("Unexpected category field");
}
for (const p of products) {
  if(Object.keys(p).some(k=>!fields.has(k)))throw Error("Unexpected product field");
  for (const im of p.images) {
    if(Object.keys(im).some(k=>!["card","full","alt"].includes(k))) throw Error("Unexpected image field");
    allowed.push(im.card,im.full);
  }
}
const files = await Promise.all(allowed.map(async f=>{
  const bytes=await read(f);
  if(!bytes.length)throw Error("Empty public file "+f);
  if (f.endsWith(".webp") && (bytes.toString("ascii",0,4)!=="RIFF" ||
    bytes.toString("ascii",8,12)!=="WEBP" || bytes.includes(Buffer.from("EXIF")) ||
    bytes.includes(Buffer.from("XMP ")))) throw Error("Invalid WebP or unstripped metadata "+f);
  if(f.endsWith(".json") && /Screenshot_|IMG-\d+|Conversation|\.jpe?g/i.test(bytes.toString()))
    throw Error("Private source reference found");
  return [f,bytes];
}));
const output=resolve(root,"dist");
await rm(output,{force:true,recursive:true});
for (const [name,bytes] of files) {
  const dst=resolve(output,name);
  await mkdir(dirname(dst),{recursive:true});
  await writeFile(dst,bytes);
}
console.log("Ready in dist/",files.length,"files",data.products.length,"products",data.categories.length,"categories");
