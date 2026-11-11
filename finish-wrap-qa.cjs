const fs=require('fs'),p='create-wrap-fixture.cjs';let s=fs.readFileSync(p,'utf8');s += "\nfs.copyFileSync('.qa/wrap-sync/qa-wrap-probe.js','dist/qa-wrap-probe.js');\n";fs.writeFileSync(p,s);
