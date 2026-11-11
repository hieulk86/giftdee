'use strict';
const defaults=new Set(['engraved-pen','figurine-3d','hoodie','hawaiian-shirt','bandana','baseball-cap','lighter-3d','leather-wallet']);
const init=db=>db.exec('CREATE TABLE IF NOT EXISTS product_price_confirmations(id TEXT PRIMARY KEY,price INTEGER NOT NULL,at TEXT NOT NULL,actor TEXT NOT NULL)');
const temporary=(db,c,id)=>defaults.has(id)&&c.prices[id]===350000&&!db.prepare('SELECT id FROM product_price_confirmations WHERE id=? AND price=?').get(id,c.prices[id]);
module.exports={init,temporary};
