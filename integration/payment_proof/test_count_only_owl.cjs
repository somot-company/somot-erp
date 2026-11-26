// Requires jsdom via NODE_PATH; args: combined product Kanban XML, bundled owl.js.
const fs=require('fs');const {JSDOM}=require('jsdom');
const dom=new JSDOM('<!doctype html><html><body></body></html>',{runScripts:'outside-only',pretendToBeVisual:true,url:'http://localhost'});
const win=dom.window;
let owl=fs.readFileSync(process.argv[3] || '/home/jimmy/projects/somot-erp/odoo/addons/web/static/lib/owl/owl.js','utf8');
owl=owl.replace('exports.App = App;','exports.__compile = compile; exports.App = App;');win.eval(owl);
const xml=fs.readFileSync(process.argv[2] || '/tmp/somot-owl-check/product-kanban.xml','utf8');
const doc=new win.DOMParser().parseFromString(xml,'text/xml');
if(doc.querySelector('parsererror'))throw Error('XML invalid');
const card=doc.querySelector('t[t-name="card"]').outerHTML;
let reproduced=false;
try {win.owl.__compile(card.replace('!record.somot_count_only.raw_value','not record.somot_count_only.raw_value'));}
catch(error){if(!error.message.includes('Failed to compile'))throw error;reproduced=true;}
if(!reproduced)throw Error('Original invalid not expression was not reproduced');
win.owl.__compile(card);
console.log('PASS bundled Owl: original not/ctx compile failure reproduced; actual combined product Kanban card compiles with !');
dom.window.close();
