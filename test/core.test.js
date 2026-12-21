import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {tiers,rankFor,validateRanges,inviteCode,inviteStats,inferInviter,defaults,Store,adWait,voteCount,matches,DAY} from '../src/core.js';
import {commands} from '../src/commands.js';
test('all 13 advertising ranks cover boundary values correctly',()=>{
 assert.equal(tiers.length,13);assert.equal(validateRanges(tiers),true);
 for(const t of tiers){assert.equal(rankFor(t.min,tiers).name,t.name);if(t.max!==null)assert.equal(rankFor(t.max,tiers).name,t.name);}
 assert.equal(rankFor(100,tiers).name,'Copper');assert.equal(rankFor(101,tiers).name,'Bronze');
 assert.equal(rankFor(500,tiers).name,'Bronze');assert.equal(rankFor(501,tiers).name,'Gold');
 assert.equal(rankFor(800,tiers).name,'Gold');assert.equal(rankFor(801,tiers).name,'Platinum');
 assert.equal(rankFor(900,tiers).name,'Platinum');assert.equal(rankFor(901,tiers).name,'Diamond');
 assert.equal(rankFor(100001,tiers).name,'Stellar');assert.equal(rankFor(9999999,tiers).name,'Stellar');
 const bad=structuredClone(tiers);bad[0].max=101;assert.equal(validateRanges(bad),false);
});
test('invite URL normalization rejects unrelated URLs',()=>{
 for(const s of ['abc-123','https://discord.gg/abc-123','https://discord.com/invite/abc-123?x=y'])assert.equal(inviteCode(s),'abc-123');
 assert.throws(()=>inviteCode('https://notdiscord.gg/abc-123'));assert.throws(()=>inviteCode('https://discord.gg.evil.com/abc-123'));
});
test('invite attribution fails closed on simultaneous or unknown joins',()=>{
 const base={a:{uses:2,inviter:'one'},b:{uses:0,inviter:'two'}};
 assert.equal(inferInviter(base,{a:{uses:3,inviter:'one'},b:base.b}),'one');
 assert.equal(inferInviter(base,{a:{uses:3,inviter:'one'},b:{uses:1,inviter:'two'}}),null);
 assert.equal(inferInviter(base,{a:{uses:4,inviter:'one'},b:base.b}),null);
 assert.equal(inferInviter({},base),null);
});
test('reward score counts active valid joins and bonus only',()=>{
 const d=defaults();d.invites={a:{inviter:'x',valid:true,active:true},b:{inviter:'x',valid:true,active:false},c:{inviter:'x',valid:false,active:true},z:{inviter:'z',valid:true,active:true}};d.bonus.x=2;
 assert.deepEqual(inviteStats(d,'x'),{total:3,valid:1,left:1,suspect:1,bonus:2,score:3});
 d.invites.b.active=true;assert.equal(inviteStats(d,'x').score,4);
});
test('standard and premium ad cooldowns',()=>{
 const d=defaults();const t=tiers[0];d.lastAds.x=100000;
 assert.equal(adWait(d,'x',t,false,100000),3600000);
 assert.equal(adWait(d,'x',t,true,100000),1800000);
 assert.equal(adWait(d,'x',t,false,3700000),0);
});
test('filter and monthly vote counts',()=>{
 const d=defaults();d.votes.a={server:'x',time:Date.parse('2026-12-01')};d.votes.b={server:'x',time:Date.parse('2027-01-01')};d.votes.c={server:'y',time:Date.parse('2026-12-02')};
 assert.equal(voteCount(d,'x'),2);assert.equal(voteCount(d,'x','2026-12'),1);
 assert.ok(matches({type:'Vanilla',platform:'Java & Bedrock'},{type:'van',platform:'bedrock'}));assert.ok(!matches({type:'Vanilla'},{type:'modded'}));
});
test('persistent store survives reopen with configuration intact',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'star-finder-test-'));
 try{const s=new Store(dir,'guild');s.data.config.tiers[0].cooldown=99;s.data.bonus.x=7;s.save();const next=new Store(dir,'guild');assert.equal(next.data.config.tiers[0].cooldown,99);assert.equal(next.data.bonus.x,7);assert.ok(!fs.existsSync(next.file+'.tmp'));}finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('slash command payload uniqueness and required-option ordering',()=>{
 assert.equal(new Set(commands.map(c=>c.name)).size,commands.length);assert.ok(commands.length<100);
 const verify=(opts)=>{let optional=false;assert.ok(opts.length<=25);for(const o of opts){assert.match(o.name,/^[a-z0-9_-]{1,32}$/);assert.ok(o.description.length<=100);if(o.type===1){verify(o.options||[]);continue;}if(!o.required)optional=true;else assert.equal(optional,false,'required option after optional: '+o.name);}};
 for(const c of commands){assert.match(c.name,/^[a-z0-9_-]{1,32}$/);assert.ok(c.description.length<=100);verify(c.options);}
 assert.equal(commands.find(c=>c.name==='setup').default_member_permissions,'8');
});
