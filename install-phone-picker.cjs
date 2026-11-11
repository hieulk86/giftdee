const fs=require('node:fs'),assert=require('node:assert/strict');
const file='dist/index.html';let html=fs.readFileSync(file,'utf8');
for(const [anchor,name] of [['new-products.js','phone-models.js'],['checkout.js','phone-model-picker.js']]){
 const tag=`<script src="${anchor}" defer>`;
 if(!html.includes(`<script src="${name}"`)){assert.equal(html.split(tag).length,2);html=html.replace(tag,`<script src="${name}" defer></script>`+tag)}
}
fs.writeFileSync(file,html);
