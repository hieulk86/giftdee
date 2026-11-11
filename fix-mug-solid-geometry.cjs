const fs=require('fs'),p='dist/product3d.js';let s=fs.readFileSync(p,'utf8');const start=s.indexOf('      const h=2.2,r=.94;'),end=s.indexOf('      for(const [side,angle]',start);if(start<0||end<0)throw Error('Không tìm thấy khối mô hình ly');s=s.slice(0,start)+`      const h=2.2,r=.94,innerR=.86,baseThickness=.16;
      const shell=this.mesh(new T.CylinderGeometry(r,r,h,96,1,true),body);shell.name='mug-shell';
      const base=this.mesh(new T.CylinderGeometry(r,r,baseThickness,96),body,0,-h/2+baseThickness/2);base.name='mug-base';
      const inner=this.material({color:color==='original'?0xf2f0e9:color,side:T.BackSide,roughness:.3});
      const innerWall=this.mesh(new T.CylinderGeometry(innerR,innerR,h-baseThickness,96,1,true),inner,0,baseThickness/2);innerWall.name='mug-inner-wall';
      const rim=this.mesh(new T.TorusGeometry((r+innerR)/2,(r-innerR)/2,16,96),body,0,h/2);rim.rotation.x=Math.PI/2;rim.name='mug-rim';
      // A half torus opens toward the shell. No loop segment enters the cavity.
      const handle=this.mesh(new T.TorusGeometry(.61,.10,16,64,Math.PI),body,r+.10,0);handle.rotation.z=-Math.PI/2;handle.scale.set(.9,1.15,1);handle.name='mug-handle';
      for(const y of [-.61*1.15,.61*1.15]){const join=this.mesh(new T.CylinderGeometry(.10,.10,.18,24),body,r+.06,y,0);join.rotation.z=Math.PI/2;join.name='mug-handle-join'}
`+s.slice(end);fs.writeFileSync(p,s);for(const file of ['dist/index.html','dist/shop.html','dist/multi-preview.html']){let h=fs.readFileSync(file,'utf8').replace('product3d.js?v=wrap-sync-20261013','product3d.js?v=mug-solid-20261013');fs.writeFileSync(file,h)}
