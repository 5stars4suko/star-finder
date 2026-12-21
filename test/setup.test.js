import test from 'node:test';
import assert from 'node:assert/strict';
import * as moduleApi from 'node:module';
import {defaults,slug} from '../src/core.js';
import {categoryName,channelName,ticketName,themes,smallCaps} from '../src/theme.js';
import {commands} from '../src/commands.js';

// Use real discord.js builders if installed; otherwise use a small offline SDK
// stand-in. Guild/role/channel operations are mocked in both cases.
let sdk;
try{sdk=await import('discord.js');}
catch(e){
 if(e.code!=='ERR_MODULE_NOT_FOUND'||!moduleApi.registerHooks)throw e;
 const source=`
 export const ChannelType={GuildText:0,GuildCategory:4};
 export const OverwriteType={Role:0,Member:1};
 export const PermissionFlagsBits=Object.fromEntries('ViewChannel SendMessages ReadMessageHistory EmbedLinks AttachFiles ManageMessages ManageChannels Administrator ManageGuild ManageRoles ManageWebhooks KickMembers BanMembers ModerateMembers MentionEveryone'.split(' ').map((x,i)=>[x,1n<<BigInt(i)]));
 export const ButtonStyle={Primary:1,Secondary:2};
 class Builder {
  constructor(){this.data={};}
  setColor(x){this.data.color=x;return this;}
  setTitle(x){this.data.title=x;return this;}
  setDescription(x){this.data.description=x;return this;}
  setFooter(x){this.data.footer=x;return this;}
  addComponents(...x){this.data.components=x;return this;}
  setCustomId(x){this.data.custom_id=x;return this;}
  setLabel(x){this.data.label=x;return this;}
  setStyle(x){this.data.style=x;return this;}
  setPlaceholder(x){this.data.placeholder=x;return this;}
  setMinValues(x){this.data.min_values=x;return this;}
  setMaxValues(x){this.data.max_values=x;return this;}
  addOptions(x){this.data.options=x;return this;}
 }
 export class EmbedBuilder extends Builder {}
 export class ButtonBuilder extends Builder {}
 export class ActionRowBuilder extends Builder {}
 export class StringSelectMenuBuilder extends Builder {}
 `;
 const url='data:text/javascript;base64,'+Buffer.from(source).toString('base64');
 moduleApi.registerHooks({resolve(specifier,context,next){return specifier==='discord.js'?{url,shortCircuit:true}:next(specifier,context);}});
 sdk=await import('discord.js');
}
const {ChannelType,PermissionFlagsBits:P}=sdk;
const {setup,restyleChannels}=await import('../src/setup.js');
class Collection extends Map {
 find(fn){return [...this.values()].find(fn);}
 some(fn){return [...this.values()].some(fn);}
}
function fixture(){
 let n=100000000000000000n;
 const next=()=>String(++n),roles=new Collection(),channels=new Collection();
 const guild={id:next(),client:{user:{id:next()}}},me={permissions:{has:()=>true},roles:{highest:{position:250}}};
 guild.members={me,fetchMe:async()=>me};
 const counters={roles:0,channels:0,messages:0,edits:0,renames:0,permissionEdits:0},fail={category:false};
 guild.roles={cache:roles,fetch:async()=>roles,setPositions:async()=>roles,create:async cfg=>{
  counters.roles++;
  const role={...cfg,id:next(),editable:true,managed:false,permissions:{any:()=>false}};
  roles.set(role.id,role);return role;
 }};
 guild.channels={cache:channels,fetch:async id=>channels.get(id),create:async cfg=>{
  if(cfg.type===ChannelType.GuildCategory&&fail.category)throw Error('simulated interrupted setup');
  assert.ok(cfg.name&&cfg.permissionOverwrites.length>=2);
  counters.channels++;
  const messages=new Collection();
  const ch={id:next(),name:cfg.name,type:cfg.type,parentId:cfg.parent??null,overwrites:cfg.permissionOverwrites,permissionOverwrites:{set:async list=>{counters.permissionEdits++;ch.overwrites=list;}},setName:async name=>{counters.renames++;ch.name=name;return ch;},permissionsFor:()=>me.permissions,
   messages:{fetch:async id=>{if(!messages.has(id))throw Object.assign(Error('Unknown Message'),{code:10008});return messages.get(id);}},
   send:async payload=>{counters.messages++;const m={id:next(),payload,edit:async p=>{counters.edits++;m.payload=p;}};messages.set(m.id,m);return m;}
  };
  channels.set(ch.id,ch);return ch;
 }};
 const store={data:defaults(),save(){}};
 return {guild,store,counters,fail};
}
const categoryNames=['START HERE','COMMUNITY','PARTNERS & RECRUITMENT','REWARDS & PREMIUM','STAR BOOSTERS','STAR FINDER STAFF','STAFF DEPARTMENTS','RANKED ADVERTISING','SUPPORT TICKETS'];
function assertStructure({guild,store}){
 const d=store.data,cache=guild.channels.cache;
 const categories=[...cache.values()].filter(x=>x.type===ChannelType.GuildCategory);
 assert.deepEqual(categories.map(x=>x.name),categoryNames.map(name=>categoryName(name,d.config.channelTheme)));
 for(const ch of categories){
  const everyone=ch.overwrites.find(x=>x.id===guild.id),privateCategory=['STAR FINDER STAFF','STAFF DEPARTMENTS','SUPPORT TICKETS'].map(name=>categoryName(name,d.config.channelTheme)).includes(ch.name);
  assert.equal(everyone.deny.includes(P.ViewChannel),privateCategory,ch.name);
  assert.equal(everyone.allow.includes(P.ViewChannel),!privateCategory,ch.name);
 }
 const request=cache.get(d.config.channels.partnerrequests),feed=cache.get(d.config.channels.partners);
 assert.equal(request.name,channelName('partnerrequests','partnership-requests',d.config.channelTheme));assert.equal(feed.name,channelName('partners','partnerships',d.config.channelTheme));assert.notEqual(request.id,feed.id);
 assert.ok(d.panels.partnerrequests);
 assert.ok(!d.panels.partners);
 for(const tier of d.config.tiers){
  const channel=cache.get(tier.channelId);
  assert.equal(channel.name,channelName(slug(tier.name),slug(tier.name)+'-advertising',d.config.channelTheme,true));
  assert.ok(channel.overwrites.find(x=>x.id===tier.roleId).allow.includes(P.SendMessages));
  assert.ok(channel.overwrites.find(x=>x.id===guild.id).deny.includes(P.SendMessages));
 }
 const staff=cache.get(d.config.channels.partnerreview);
 assert.ok(staff.overwrites.find(x=>x.id===guild.id).deny.includes(P.ViewChannel));
 assert.ok(staff.overwrites.some(x=>x.id===d.config.catalogRoles.partnershipstaff));
 assert.ok(!staff.overwrites.some(x=>x.id===d.config.catalogRoles.helper));
 assert.ok(d.config.setupAt);
}
test('setup completes on a fresh guild with correctly named and scoped categories',async()=>{
 const f=fixture(),updates=[];
 await setup(f.guild,f.store,async x=>updates.push(x));
 assertStructure(f);
 assert.ok(updates.some(x=>x.includes('Publishing')));
});
test('setup resumes after roles were saved and can be run again without duplicates',async()=>{
 const f=fixture(),update=async()=>{};
 f.store.data.partnerships.p={status:'approved',owner:'original'};
 f.store.data.bonus.u=12;
 f.fail.category=true;
 await assert.rejects(setup(f.guild,f.store,update),/simulated interrupted setup/);
 const roles=f.counters.roles,priorRoleIds=structuredClone(f.store.data.config.roles);
 assert.ok(roles>0);assert.equal(f.counters.channels,0);
 f.fail.category=false;
 await setup(f.guild,f.store,update);
 assertStructure(f);assert.deepEqual(f.store.data.config.roles,priorRoleIds);
 assert.equal(f.counters.roles,roles);
 const previous={...f.counters};
 await setup(f.guild,f.store,update);
 assertStructure(f);
 for(const key of ['roles','channels','messages','renames'])assert.equal(f.counters[key],previous[key],key);
 assert.ok(f.counters.edits>previous.edits);
 assert.deepEqual(f.store.data.partnerships.p,{status:'approved',owner:'original'});
 assert.equal(f.store.data.bonus.u,12);
});

test('cosmetic-only theme upgrade retains existing IDs, permissions, parents and panels',async()=>{
 const f=fixture(),d=f.store.data;
 d.config.channelTheme='classic';await setup(f.guild,f.store,async()=>{});
 const unrelated=await f.guild.channels.create({name:'owner-only-channel',type:ChannelType.GuildText,permissionOverwrites:[{id:'unrelated'},{id:'admin'}]});
 const privateTicket=await f.guild.channels.create({name:'ticket-partnership-12345',type:ChannelType.GuildText,parent:d.config.channels['category:support-tickets'],permissionOverwrites:[{id:'customer'},{id:'staff'}]});
 const saved=structuredClone(d), before={...f.counters};
 const existing=[...f.guild.channels.cache.values()].map(ch=>({id:ch.id,parentId:ch.parentId,overwrites:structuredClone(ch.overwrites)}));
 const result=await restyleChannels(f.guild,f.store,'star');
 assert.equal(result.renamed,before.channels-2);assert.equal(result.skipped,0);assert.equal(result.failed.length,0);
 assertStructure({...f,guild:{...f.guild,channels:{...f.guild.channels,cache:f.guild.channels.cache}}});
 assert.equal(unrelated.name,'owner-only-channel');assert.equal(privateTicket.name,'ticket-partnership-12345');
 for(const key of ['roles','channels','messages','edits','permissionEdits'])assert.equal(f.counters[key],before[key],key);
 for(const previous of existing){const ch=f.guild.channels.cache.get(previous.id);assert.equal(ch.parentId,previous.parentId);assert.deepEqual(ch.overwrites,previous.overwrites);}
 assert.deepEqual(d,{...saved,config:{...saved.config,channelTheme:'star'}});
 const rerun=await restyleChannels(f.guild,f.store,'star');assert.equal(rerun.renamed,0);assert.equal(rerun.unchanged,result.renamed);
 await restyleChannels(f.guild,f.store,'clean');
 assert.equal(f.guild.channels.cache.get(d.config.channels.welcome).name,'👋・welcome');
 await restyleChannels(f.guild,f.store,'classic');
 assert.equal(f.guild.channels.cache.get(d.config.channels.welcome).name,'welcome');
});
test('setup migrates a classic installation using its saved IDs and can recover theme aliases',async()=>{
 const f=fixture(),d=f.store.data;
 d.config.channelTheme='classic';await setup(f.guild,f.store,async()=>{});
 const before={...f.counters},savedChannels=structuredClone(d.config.channels),savedTiers=structuredClone(d.config.tiers);
 // Simulate two missing saved IDs with the original channels still present.
 delete d.config.channels['category:start-here'];delete d.config.channels.welcome;
 d.config.channelTheme='star';
 await setup(f.guild,f.store,async()=>{});
 assertStructure(f);
 assert.deepEqual(d.config.channels,savedChannels);assert.deepEqual(d.config.tiers,savedTiers);
 for(const key of ['roles','channels','messages'])assert.equal(f.counters[key],before[key],key);
 assert.ok(f.counters.renames>before.renames);
});
test('theme choices are registered as admin-only; text variants and ticket IDs are valid',()=>{
 const c=commands.find(c=>c.name==='channelstyle');assert.equal(c.default_member_permissions,'8');
 assert.deepEqual(c.options[0].choices.map(x=>x.value),themes);
 assert.equal(smallCaps('abcdefghijklmnopqrstuvwxyz').length,26);
 assert.equal(channelName('welcome','welcome'),'👋・ᴡᴇʟᴄᴏᴍᴇ');
 assert.equal(categoryName('START HERE'),'🌟・𝗦𝗧𝗔𝗥𝗧 𝗛𝗘𝗥𝗘');
 assert.equal(ticketName('partnership','123456789','classic'),'ticket-partnership-12345');
 assert.match(ticketName('partnership','123456789'),/^🤝・.*-12345$/u);
 for(const theme of themes)for(const t of defaults().config.tiers){const key=slug(t.name);assert.ok(channelName(key,key+'-advertising',theme,true).length<=100);}
});
test('cosmetic theme skips missing, shared and wrong-type channel IDs',async()=>{
 const f=fixture(),d=f.store.data;d.config.channelTheme='classic';await setup(f.guild,f.store,async()=>{});
 const general=f.guild.channels.cache.get(d.config.channels.general),category=f.guild.channels.cache.get(d.config.channels['category:community']);
 d.config.channels.search=d.config.channels.general;
 d.config.channels.rules=d.config.channels['category:community'];
 delete d.config.channels.welcome;
 const result=await restyleChannels(f.guild,f.store,'star');
 assert.equal(result.skipped,5);assert.equal(general.name,'general');assert.equal(category.name,'COMMUNITY');
});
