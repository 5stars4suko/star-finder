import test from 'node:test';
import assert from 'node:assert/strict';
import {defaults} from '../src/core.js';
import {ROLE_CATALOG,STAFF_ROLES,SELF_ROLES,ACTIVITY_ROLES,staffCaps,roleScopeIds,canManageStaffRole,timeoutLimit,levelForXp,xpForLevel,activityAward,activityRole,derivedRecognition,staffAction,newCase,ticketScope,transcriptKey} from '../src/roles.js';
const d0=()=>{const d=defaults();d.config.staffInstalledAt=1;d.config.roles.staff='legacy';for(const r of ROLE_CATALOG)d.config.catalogRoles[r.key]='id-'+r.key;return d;};
const defs=(...keys)=>STAFF_ROLES.filter(r=>keys.includes(r.key));
test('catalog keys and names are unique and select menus fit Discord limits',()=>{
 assert.equal(new Set(ROLE_CATALOG.map(r=>r.key)).size,ROLE_CATALOG.length);
 assert.equal(new Set(ROLE_CATALOG.map(r=>r.name)).size,ROLE_CATALOG.length);
 assert.equal(STAFF_ROLES.length,31);for(const list of Object.values(SELF_ROLES))assert.ok(list.length<=25);
});
test('department staff have scoped permissions and legacy staff is support-only',()=>{
 const d=d0(),part=staffCaps(d,new Set(['id-partnershipstaff'])),ad=staffCaps(d,new Set(['id-advertisingstaff'])),trial=staffCaps(d,new Set(['id-trialpartnership']));
 assert.ok(part.has('partnerDecide'));assert.ok(!part.has('adDecide'));assert.ok(!part.has('ban'));
 assert.ok(ad.has('adDecide'));assert.ok(!ad.has('partnerDecide'));
 assert.ok(trial.has('partnerView'));assert.ok(!trial.has('partnerDecide'));
 assert.deepEqual([...staffCaps(d,new Set(['legacy']))],['staffView','support']);
 assert.ok(staffCaps(d,new Set(),true).has('ban'));
});
test('ticket scopes and transcripts are department-specific',()=>{
 const d=d0();assert.equal(ticketScope('partnership'),'partnership');assert.equal(ticketScope('registration'),'advertising');
 assert.ok(roleScopeIds(d,'partnership').includes('id-trialpartnership'));assert.ok(!roleScopeIds(d,'partnership').includes('id-helper'));
 assert.ok(!roleScopeIds(d,'premium').includes('id-partnershipstaff'));assert.equal(transcriptKey('partnership'),'partnertranscripts');
});
test('staff management cannot elevate across departments or to protected ownership',()=>{
 assert.ok(canManageStaffRole(defs('headpartnership'),defs('partnershipstaff')[0]));
 assert.ok(!canManageStaffRole(defs('headpartnership'),defs('moderator')[0]));
 assert.ok(!canManageStaffRole(defs('headpartnership'),defs('partnershipmanager')[0]));
 assert.ok(!canManageStaffRole(defs('director'),defs('founder')[0]));
 assert.ok(!canManageStaffRole([],defs('coowner')[0],true,false));
 assert.ok(canManageStaffRole([],defs('founder')[0],true,true));
 assert.ok(canManageStaffRole(defs('staffmanager'),defs('moderator')[0]));
});
test('moderation capability and timeout limits distinguish staff ranks',()=>{
 const d=d0();assert.equal(timeoutLimit(defs('trialmoderator')),30);assert.equal(timeoutLimit(defs('moderator')),1440);assert.equal(timeoutLimit(defs('administrator')),40320);
 assert.equal(timeoutLimit(defs('helper')),0);assert.ok(!staffCaps(d,new Set(['id-moderator'])).has('ban'));
 assert.ok(staffCaps(d,new Set(['id-seniormoderator'])).has('ban'));
});
test('level curve boundaries match every milestone',()=>{
 for(const r of ACTIVITY_ROLES){assert.equal(levelForXp(xpForLevel(r.level)),r.level);assert.equal(levelForXp(xpForLevel(r.level)-1),r.level-1);}
});
test('XP cooldown, duplicate and short/command-message rejection',()=>{
 const d=d0(),t=Date.now();
 assert.equal(activityAward(d,'u',t,'hi'),null);assert.equal(activityAward(d,'u',t,'!somecommand'),null);
 assert.equal(activityAward(d,'u',t,'A meaningful message').record.xp,15);
 assert.equal(activityAward(d,'u',t+1000,'A different message'),null);
 assert.equal(activityAward(d,'u',t+60000,'  A meaningful message '),null);
 assert.equal(activityAward(d,'u',t+60000,'A different message').record.xp,30);
 assert.ok(!JSON.stringify(d.activity).includes('meaningful message'));
 d.config.xpEnabled=false;assert.equal(activityAward(d,'u',t+7200000,'A third message'),null);
});
test('activity milestone and recognition roles reflect current data',()=>{
 const d=d0(),time=Date.now();d.activity.u={xp:xpForLevel(20)};
 d.partnerships.p={owner:'u',status:'approved',guildId:'g'};
 d.servers.s={owner:'u',status:'approved',guildId:'h'};d.features.f={server:'s',expires:time+1000};
 assert.equal(activityRole(d,'u').name,'Shooting Star');
 assert.ok(derivedRecognition(d,'u',time).includes('id-verifiedPartner'));assert.ok(derivedRecognition(d,'u',time).includes('id-featuredOwner'));
 d.partnerships.p.status='ended';assert.deepEqual(derivedRecognition(d,'u',time+2000),['id-level20']);
});
test('moderation cases and staff activity persist monotonic case IDs and audit data',()=>{
 const d=d0();assert.equal(newCase(d,{actor:'a',target:'u',reason:'test',action:'warn'},100).id,'1');
 assert.equal(newCase(d,{actor:'a',target:'u',reason:'test2',action:'timeout'},101).id,'2');
 staffAction(d,'a','moderation.warn',100);staffAction(d,'a','moderation.warn',120);
 assert.equal(d.staffStats.a.counts['moderation.warn'],2);assert.equal(d.staffStats.a.last,120);
});
