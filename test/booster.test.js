import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {defaults,Store,DAY,tiers,adWait,activeBooster,boosterDays,updateBooster,desiredBoosterRoles,boosterRewardStatus,monthlyFeatureKey,cooldownMultiplier,partnerPingFor,setPartnerPingRule,partnershipReviewProblem,agreePartnershipTerms} from '../src/core.js';
import {commands} from '../src/commands.js';
const time=Date.parse('2027-04-30T12:00:00Z');
const user='123456789';
test('active boost is determined by Discord timestamp, not reward role',()=>{
 const d=defaults();d.config.roles.booster='booster-role';
 assert.equal(activeBooster(d,user),false);
 assert.deepEqual(desiredBoosterRoles(d,user,time),[]);
 assert.equal(updateBooster(d,user,time+DAY,time).active,false);
 const s=updateBooster(d,user,time-2*DAY,time);
 assert.equal(s.started,true);assert.equal(activeBooster(d,user),true);
 assert.deepEqual(desiredBoosterRoles(d,user,time),['booster-role']);
 assert.equal(updateBooster(d,user,time-2*DAY,time).changed,false);
 assert.equal(updateBooster(d,user,null,time).stopped,true);
 assert.equal(activeBooster(d,user),false);
 assert.deepEqual(desiredBoosterRoles(d,user,time),[]);
});
test('loyal and legendary milestone roles are cumulative and removed on stop',()=>{
 const d=defaults();Object.assign(d.config.roles,{booster:'B',loyalbooster:'L',legendarybooster:'X'});
 updateBooster(d,user,time-29*DAY,time);assert.deepEqual(desiredBoosterRoles(d,user,time),['B']);
 updateBooster(d,user,time-30*DAY,time);assert.deepEqual(desiredBoosterRoles(d,user,time),['B','L']);
 updateBooster(d,user,time-364*DAY,time);assert.deepEqual(desiredBoosterRoles(d,user,time),['B','L']);
 updateBooster(d,user,time-365*DAY,time);assert.deepEqual(desiredBoosterRoles(d,user,time),['B','L','X']);
 updateBooster(d,user,null,time);assert.deepEqual(desiredBoosterRoles(d,user,time),[]);
});
test('booster and premium advertising discounts choose the better multiplier',()=>{
 const d=defaults();d.lastAds[user]=time;const t=tiers[0];
 assert.equal(adWait(d,user,t,false,time),3600000);
 updateBooster(d,user,time-DAY,time);
 assert.equal(adWait(d,user,t,false,time),1800000);
 assert.equal(adWait(d,user,t,true,time),1800000);
 d.config.premiumCooldown=0.35;assert.equal(cooldownMultiplier(d,user,true),0.35);
 d.config.boosterCooldown=0.25;assert.equal(cooldownMultiplier(d,user,true),0.25);
 updateBooster(d,user,null,time);assert.equal(cooldownMultiplier(d,user,true),0.35);
});
test('featured loyalty rewards are gated by continuous boost days',()=>{
 const d=defaults();
 assert.equal(boosterRewardStatus(d,user,'monthly',time).eligible,false);
 updateBooster(d,user,time-89*DAY,time);
 assert.equal(boosterRewardStatus(d,user,'monthly',time).eligible,true);
 assert.equal(boosterRewardStatus(d,user,'three-months',time).eligible,false);
 updateBooster(d,user,time-90*DAY,time);
 assert.equal(boosterRewardStatus(d,user,'three-months',time).reward.featureDays,3);
 assert.equal(boosterRewardStatus(d,user,'three-months',time).eligible,true);
 assert.equal(boosterRewardStatus(d,user,'six-months',time).eligible,false);
 updateBooster(d,user,time-365*DAY,time);
 assert.equal(boosterRewardStatus(d,user,'six-months',time).reward.featureDays,7);
 assert.equal(boosterRewardStatus(d,user,'twelve-months',time).reward.featureDays,14);
});
test('milestone claims survive stop/reboost and cannot be double requested',()=>{
 const d=defaults();updateBooster(d,user,time-180*DAY,time);
 const result=boosterRewardStatus(d,user,'three-months',time);
 d.boosterClaims.a={key:result.claimKey,status:'pending'};
 assert.equal(boosterRewardStatus(d,user,'three-months',time).eligible,false);
 d.boosterClaims.a.status='approved';updateBooster(d,user,null,time);
 updateBooster(d,user,time,time);const later=time+365*DAY;
 assert.equal(boosterRewardStatus(d,user,'three-months',later).eligible,false);
 assert.equal(boosterRewardStatus(d,user,'six-months',later).eligible,true);
});
test('monthly booster and premium claims share one allowance, reset next UTC month',()=>{
 const d=defaults();updateBooster(d,user,time-30*DAY,time);
 d.monthly[monthlyFeatureKey(user,time)]={status:'approved',source:'premium'};
 assert.equal(boosterRewardStatus(d,user,'monthly',time).eligible,false);
 assert.equal(boosterRewardStatus(d,user,'monthly',time+2*DAY).eligible,true);
});
test('v1.0 data upgrades safely, preserving configuration, registrations and invite counts',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'star-finder-upgrade-'));
 try{
  const old={schema:1,version:1,config:{setupAt:123,channels:{register:'c1'},roles:{staff:'r1'},tiers:structuredClone(tiers),premiumCooldown:0.4},servers:{abc:{id:'abc',status:'approved'}},bonus:{[user]:7},premium:{[user]:time+DAY}};
  fs.writeFileSync(path.join(dir,'guild.json'),JSON.stringify(old));
  const s=new Store(dir,'guild');
  assert.equal(s.data.schema,2);assert.equal(s.data.config.setupAt,123);
  assert.equal(s.data.config.channels.register,'c1');assert.equal(s.data.config.roles.staff,'r1');
  assert.equal(s.data.config.premiumCooldown,0.4);assert.equal(s.data.config.boosterCooldown,0.5);
  assert.equal(s.data.servers.abc.status,'approved');assert.equal(s.data.bonus[user],7);
  updateBooster(s.data,user,time-15*DAY,time);s.save();
  assert.equal(boosterDays(new Store(dir,'guild').data,user,time),15);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('new Discord subcommands and booster giveaway option are present',()=>{
 const cmd=commands.find(c=>c.name==='booster');
 assert.deepEqual(cmd.options.map(o=>o.name),['status','bump','claim','leaderboard']);
 assert.equal(cmd.options.find(o=>o.name==='claim').options[0].choices.length,4);
 assert.equal(commands.find(c=>c.name==='giveaway').options.find(o=>o.name==='booster').type,5);
});
test('partnership pings are disabled by default and configurable by exact brackets',()=>{
 const d=defaults();assert.equal(partnerPingFor(0,d.config.partnerPingRules),'none');assert.equal(partnerPingFor(100000,d.config.partnerPingRules),'none');
 let rules=setPartnerPingRule(d.config.partnerPingRules,100,'none');rules=setPartnerPingRule(rules,500,'here');rules=setPartnerPingRule(rules,-1,'everyone');
 assert.equal(partnerPingFor(100,rules),'none');assert.equal(partnerPingFor(101,rules),'here');assert.equal(partnerPingFor(500,rules),'here');assert.equal(partnerPingFor(501,rules),'everyone');
 rules=setPartnerPingRule(rules,500,'remove');assert.equal(partnerPingFor(101,rules),'everyone');assert.throws(()=>setPartnerPingRule(rules,-1,'remove'));
});
test('new partnership approval requires an open matching ticket and reviewed terms',()=>{
 const p={id:'p1',status:'pending',ticketId:'t1',ticketChannel:'private-channel',termsDecided:false};
 const t={id:'t1',partner:p.id,status:'open'};
 assert.match(partnershipReviewProblem(p,t,'private-channel',true),/proof/);
 assert.match(partnershipReviewProblem(p,t,'public-channel',true),/ticket/);
 assert.equal(partnershipReviewProblem(p,t,'private-channel',false),null);
 assert.throws(()=>agreePartnershipTerms(p,{ourPing:'@everyone',partnerPing:'@here',proof:'no',staff:'staff'},time),/evidence/);
 assert.equal(p.termsDecided,false);
 agreePartnershipTerms(p,{ourPing:'@HERE',partnerPing:'@everyone',conditions:'One post each',proof:'YES',staff:'staff'},time);
 assert.equal(p.ourPing,'here');assert.equal(p.termsDecided,true);assert.match(p.terms,/@here/);
 assert.equal(partnershipReviewProblem(p,t,'private-channel',true),null);
 t.status='closed';assert.match(partnershipReviewProblem(p,t,'private-channel',true),/ticket/);
 p.status='approved';assert.match(partnershipReviewProblem(p,t,'private-channel',true),/reviewed/);
});
