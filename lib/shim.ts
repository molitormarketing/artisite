import { db } from "./supabase";

// Data saving inside published sites.
// Claude artifacts save with window.storage.get/set/delete/list. Sites here run in a
// sandbox with an opaque origin, so we inject a small script that sends those calls to
// /api/data/<slug> (CORS, no cookies; text/plain so browsers skip the preflight). "Personal" data is keyed to a visitor id that the
// server keeps in an httpOnly cookie and hands to the page. localStorage, which throws
// in a sandbox, gets a stand-in backed by the same personal data. Calls to Claude
// (fetch to api.anthropic.com/v1/messages, window.claude.complete) go to /api/ai/<slug>.

export const VISITOR_COOKIE = "as_v";
export const LS_PREFIX = "__ls:";
const VISITOR = /^[a-f0-9]{32}$/;

export const isVisitor = (v: unknown): v is string => typeof v === "string" && VISITOR.test(v);
export const newVisitor = () => crypto.randomUUID().replace(/-/g, "");

export function visitorFrom(req: Request) {
  const raw = req.headers.get("cookie") ?? "";
  const m = raw.match(new RegExp(`(?:^|;\\s*)${VISITOR_COOKIE}=([^;]+)`));
  const existing = m?.[1];
  if (isVisitor(existing)) return { id: existing, isNew: false };
  return { id: newVisitor(), isNew: true };
}

export function visitorCookie(id: string) {
  return `${VISITOR_COOKIE}=${id}; Path=/; Max-Age=31536000; HttpOnly; Secure; SameSite=Lax`;
}

// This visitor's saved localStorage values, so the stand-in can answer synchronously.
export async function preloadLocalStorage(siteId: string, visitor: string) {
  const admin = db();
  if (!admin) return {};
  const { data } = await admin
    .from("site_data")
    .select("key, value")
    .eq("site_id", siteId)
    .eq("owner", visitor)
    .like("key", `${LS_PREFIX}%`)
    .limit(500);
  const out: Record<string, string> = {};
  for (const row of data ?? []) out[row.key.slice(LS_PREFIX.length)] = row.value;
  return out;
}

const SHIM = String.raw`(function(){
var C=__CFG__,mem={s:{},p:{}},off=!C.save,warned=false;
function note(){if(!warned){warned=true;console.warn("[artisite] This site's plan doesn't save data. Changes last until the page closes.");}}
function bag(sh){return sh?mem.s:mem.p}
function local(b){var m=bag(b.shared);
 if(b.op==="get")return b.key in m?{key:b.key,value:m[b.key],shared:!!b.shared}:null;
 if(b.op==="set"){m[b.key]=b.value;return{key:b.key,value:b.value,shared:!!b.shared}}
 if(b.op==="delete"){delete m[b.key];return{key:b.key,deleted:true,shared:!!b.shared}}
 var p=b.prefix||"";return{keys:Object.keys(m).filter(function(k){return k.indexOf(p)===0}),prefix:p,shared:!!b.shared}}
function call(b){
 if(off){note();return Promise.resolve(local(b))}
 b.visitor=C.v;return fetch(C.api,{method:"POST",headers:{"content-type":"text/plain"},body:JSON.stringify(b)})
 .then(function(r){
  if(r.status===402){off=true;note();return local(b)}
  return r.json().then(function(j){if(!r.ok)throw new Error(j&&j.error||("Storage error "+r.status));return j.result})});
}
function str(v){return typeof v==="string"?v:JSON.stringify(v)}
var storage={
 get:function(k,sh){return call({op:"get",key:String(k),shared:!!sh})},
 set:function(k,v,sh){return call({op:"set",key:String(k),value:str(v),shared:!!sh})},
 delete:function(k,sh){return call({op:"delete",key:String(k),shared:!!sh})},
 list:function(p,sh){return call({op:"list",prefix:p==null?"":String(p),shared:!!sh})}
};
try{Object.defineProperty(window,"storage",{value:storage,configurable:true,writable:true})}catch(e){window.storage=storage}
function shadow(name,persist){
 try{window[name].length;return}catch(e){}
 var d=persist?Object.assign({},C.ls||{}):{};
 function save(k,v){if(!persist)return;call(v==null?{op:"delete",key:C.lp+k}:{op:"set",key:C.lp+k,value:v}).catch(function(){})}
 var s={
  getItem:function(k){k=String(k);return Object.prototype.hasOwnProperty.call(d,k)?d[k]:null},
  setItem:function(k,v){k=String(k);v=String(v);d[k]=v;save(k,v)},
  removeItem:function(k){k=String(k);delete d[k];save(k,null)},
  clear:function(){Object.keys(d).forEach(function(k){delete d[k];save(k,null)})},
  key:function(i){var ks=Object.keys(d);return i<ks.length?ks[i]:null}
 };
 Object.defineProperty(s,"length",{get:function(){return Object.keys(d).length}});
 try{Object.defineProperty(window,name,{value:s,configurable:true})}catch(e){}
}
shadow("localStorage",true);shadow("sessionStorage",false);
var nf=window.fetch.bind(window),AI="https://api.anthropic.com/v1/messages";
function ask(req){return nf(C.ai,{method:"POST",headers:{"content-type":"text/plain"},body:JSON.stringify({visitor:C.v,req:req})})}
window.fetch=function(u,o){
 var url=typeof u==="string"?u:u&&u.url?u.url:String(u);
 if(url.split("?")[0]!==AI)return nf(u,o);
 var b=o&&o.body!=null?Promise.resolve(o.body):(u&&u.clone?u.clone().text():Promise.resolve("{}"));
 return b.then(function(t){return ask(typeof t==="string"?JSON.parse(t||"{}"):t)});
};
window.claude=window.claude||{};
window.claude.complete=function(prompt){
 return ask({model:"claude-opus-5-5",max_tokens:4000,messages:[{role:"user",content:String(prompt)}]})
 .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j&&j.error&&j.error.message||"AI error");return(j.content||[]).map(function(c){return c.text||""}).join("")})});
};
})();`;

export function shimTag(cfg: { api: string; ai: string; visitor: string; save: boolean; ls: Record<string, string> }) {
  const json = JSON.stringify({ api: cfg.api, ai: cfg.ai, v: cfg.visitor, save: cfg.save, ls: cfg.ls, lp: LS_PREFIX })
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
  return `<script>${SHIM.replace("__CFG__", () => json)}</script>`;
}

// Puts the shim first in <head> so it runs before the site's own scripts.
export function injectShim(doc: string, tag: string) {
  if (/<head[^>]*>/i.test(doc)) return doc.replace(/<head[^>]*>/i, (m) => m + tag);
  if (/<html[^>]*>/i.test(doc)) return doc.replace(/<html[^>]*>/i, (m) => `${m}<head>${tag}</head>`);
  return tag + doc;
}

// Which sites may save to the server: live App/Pro sites, and drafts during their free preview.
export function canSave(site: { status: string; tier: string | null; live_until: string | null; draft_expires_at: string }) {
  const now = new Date();
  if (site.status === "live") {
    if (site.live_until && new Date(site.live_until) < now) return false;
    return site.tier === "app" || site.tier === "pro";
  }
  return site.status === "draft" && new Date(site.draft_expires_at) > now;
}
