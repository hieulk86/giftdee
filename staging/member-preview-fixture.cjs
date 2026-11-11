'use strict';
// Disposable local UI fixture, never runs against the store's database.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{DatabaseSync}=require('node:sqlite');
const folder=fs.mkdtempSync(path.resolve(__dirname,'../.staging/qa-reward-ui-'));fs.writeFileSync(path.join(folder,'ai-paused'),'QA');
process.env.PORT='4196';process.env.GOIGHEM_TEST_DATA=folder;
require('./server.cjs');
const db=new DatabaseSync(path.join(folder,'orders.sqlite')),salt=crypto.randomBytes(16).toString('hex');db.prepare('INSERT INTO members(id,email,phone,name,salt,password_hash,created_at) VALUES(?,?,?,?,?,?,?)').run('qa-reward-ui','reward-demo@example.test',null,'Khách demo ưu đãi',salt,crypto.scryptSync('Demo-only-123456',salt,64).toString('hex'),Date.now());db.prepare('INSERT INTO member_reward_ledger VALUES(?,?,NULL,?,?,?)').run('qa-reward-ui','welcome',1000000,'welcome',Date.now());db.close();
