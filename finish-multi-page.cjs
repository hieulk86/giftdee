const fs=require('fs'),p='dist/multi-preview.html';let h=fs.readFileSync(p,'utf8').replace('<body>','<body class="multi-page">');fs.writeFileSync(p,h);
