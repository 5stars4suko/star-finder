import {scoutCommand,scoutInteraction,scoutTick} from './scout.js';
import {applicationCommand,applicationInteraction,installApplications} from './applications.js';
import { Client, GatewayIntentBits as G, Partials, PermissionFlagsBits as P, ChannelType, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle, ActionRowBuilder, StringSelectMenuBuilder, AttachmentBuilder, OverwriteType } from 'discord.js';
import {randomInt} from 'node:crypto';
import path from 'node:path';
import {commands} from './commands.js';
import {Store,rankFor,validateRanges,inviteCode,inviteStats,inferInviter,owned,voteCount,approved,cut,timestamp,adWait,matches,slug,uid,now,HOUR,DAY,activeBooster,boosterDays,updateBooster,desiredBoosterRoles,boosterRoleKeys,boostMilestones,boosterRewardStatus,cooldownMultiplier,partnerPingFor,setPartnerPingRule,partnershipReviewProblem,agreePartnershipTerms} from './core.js';
import {setup,panel,embed,row,btn,setRankAccess,setSystemChannelAccess,unsafeRole,ticketOverwrites,roleMenuPayload,restyleChannels} from './setup.js';
import {ticketName} from './theme.js';
import {ROLE_CATALOG,STAFF_ROLES,ACTIVITY_ROLES,SPECIAL_ROLES,roleId,roleScopeIds,ticketScope,transcriptKey,activityAward,activityRole,levelForXp,xpForLevel,derivedRecognition,staffAction} from './roles.js';
import {isAdmin,capabilities,must,mustTicket,staffCommand,selfRoles,moderationCommand,memberIds} from './staff.js';

const TOKEN=process.env.DISCORD_TOKEN,GUILD=process.env.GUILD_ID;
if(!TOKEN||!/^\d{17,20}$/.test(GUILD||''))throw Error('Set DISCORD_TOKEN and GUILD_ID before starting.');
const store=new Store(process.env.DATA_DIR||process.env.RAILWAY_VOLUME_MOUNT_PATH||path.resolve('data'),GUILD),d=store.data;
const client=new Client({intents:[G.Guilds,G.GuildMembers,G.GuildInvites,G.GuildMessages,G.MessageContent,G.GuildVoiceStates],partials:[Partials.Channel,Partials.GuildMember],allowedMentions:{parse:[],repliedUser:false}});
const error=e=>console.error(new Date().toISOString(),e?.stack||e);
const getGuild=()=>client.guilds.cache.get(GUILD);
const ch=async(g,key)=>g.channels.fetch(d.config.channels[key]||'0').catch(()=>null);
async function send(g,key,payload){const channel=await ch(g,key);if(!channel?.isTextBased())throw Error('Missing '+key+' channel. Run /setup.');return channel.send(payload);}
async function sendNotified(g,key,roleKey,payload){
 const channel=await ch(g,key);if(!channel?.isTextBased())throw Error('Missing '+key+' channel.');
 const id=roleId(d,roleKey),role=id&&g.roles.cache.get(id),me=g.members.me||await g.members.fetchMe();
 const notify=role&&(role.mentionable||channel.permissionsFor(me)?.has(P.MentionEveryone));
 return channel.send({...payload,...(notify?{content:'<@&'+id+'>',allowedMentions:{roles:[id]}}:{allowedMentions:{parse:[]}})});
}
function isXpSafe(id){
 if(d.config.tiers.some(t=>t.channelId===id)||Object.values(d.tickets).some(t=>t.channel===id))return false;
 return !Object.entries(d.config.channels).some(([k,v])=>v===id&&!['general','boosterlounge'].includes(k));
}
function activityBoard(){
 return Object.entries(d.activity).filter(([,v])=>v.active!==false).sort((a,b)=>b[1].xp-a[1].xp).slice(0,15).map(([u,v],i)=>(i+1)+'. <@'+u+'> — Level **'+levelForXp(v.xp)+'** ('+v.xp+' XP)').join('\n')||'No activity XP yet.';
}
async function earnXp(m){
 if(!d.config.staffInstalledAt||!isXpSafe(m.channelId)||d.config.xpExcludedChannels.includes(m.channelId)||!(m.channelId===d.config.channels.general||d.config.xpChannels.includes(m.channelId))||m.webhookId)return;
 const result=activityAward(d,m.author.id,now(),m.content);if(!result)return;
 store.save();if(result.levelAfter!==result.levelBefore){await reconcile(m.guild,m.author.id,m.member).catch(error);}
}
function partnershipPingSummary(){
 let min=0;return d.config.partnerPingRules.map(v=>{const line=min+'–'+(v.max??'unlimited')+': '+(v.mode==='none'?'No ping':'@'+v.mode);if(v.max!==null)min=v.max+1;return line;}).join('\n');
}
async function publishPartner(g,p){
 const channel=await ch(g,'partners');if(!channel?.isTextBased())throw Error('Missing partnerships channel. Run /setup.');
 const mode=p.termsDecided?p.ourPing:partnerPingFor(p.members,d.config.partnerPingRules);
 if(!['none','here','everyone','role'].includes(mode))throw Error('Partnership ping terms have not been decided.');
 if(mode==='role'){const id=roleId(d,'pingPartnerships'),role=id&&g.roles.cache.get(id),me=await g.members.fetchMe();if(!role||!(role.mentionable||channel.permissionsFor(me)?.has(P.MentionEveryone)))throw Error('Enable Mention Everyone/All Roles for the bot in #partnerships or select no ping.');return channel.send({content:'<@&'+id+'>',allowedMentions:{roles:[id]},embeds:[embed('Partner • '+p.guildName,p.description+'\n'+p.invite+'\nMembers: '+p.members+'\nTerms: '+(p.terms||'Staff approved')+'\nID: '+p.id)]});}
 if(mode!=='none'){
  const me=await g.members.fetchMe();
  if(!channel.permissionsFor(me)?.has(P.MentionEveryone))throw Error('The bot needs Mention @everyone, @here, and All Roles permission in #partnerships to post this bracket. Grant it there, then approve again.');
 }
 return channel.send({...(mode==='none'?{}:{content:'@'+mode}),allowedMentions:{parse:mode==='none'?[]:['everyone']},embeds:[embed('Partner • '+p.guildName,p.description+'\n'+p.invite+'\nMembers: '+p.members+'\nTerms: '+(p.terms||'Staff approved')+'\nID: '+p.id)]});
}
async function log(g,title,description){try{await send(g,'logs',{embeds:[embed(title,cut(description,4000))]});}catch(e){error(e);}}
async function reply(x,msg){
 const payload=typeof msg==='string'?{content:msg}:msg;
 if(x.deferred||x.replied)return x.editReply(payload);
 return x.reply({...payload,ephemeral:true});
}
const admin=isAdmin;
const staff=x=>capabilities(d,x).has('staffView');
function requireStaff(x,cap='staffView'){must(d,x,cap);}
function needRoles(){if(!d.config.staffInstalledAt)throw Error('Run /setup to install the new staff and community roles.');}
function track(x,kind){staffAction(d,x.user.id,kind);store.save();}
async function modLog(g,title,description){try{await send(g,'modlogs',{embeds:[embed(title,cut(description,4000))]});}catch(e){error(e);}}
const helpers={reply,log,modLog};
function needSetup(){if(!d.config.setupAt)throw Error('An administrator must run /setup first.');}
function record(id){const r=d.servers[id];if(!r)throw Error('Server ID not found. Use /myserver or /find.');return r;}
function own(x,id,active=true){const r=id?record(id):owned(d,x.user.id,active).length===1?owned(d,x.user.id,active)[0]:null;if(!r||r.owner!==x.user.id)throw Error('Choose one of your server IDs from /myserver.');if(active&&!approved(r))throw Error('Your registration is not approved.');return r;}
function rank(r){return d.config.tiers.find(t=>t.name===r.override)||rankFor(r.members,d.config.tiers);}
const isPremium=user=>(d.premium[user]||0)>now();
const isBooster=user=>activeBooster(d,user);
const boosterReady=()=>Boolean(d.config.boosterInstalledAt);
const hasAdStyle=user=>isPremium(user)||isBooster(user);
const hasBoosterPartnership=r=>Object.values(d.partnerships).some(p=>p.owner===r.owner&&p.guildId===r.guildId&&p.status==='approved');
function needBoosterSetup(){if(!boosterReady())throw Error('An administrator must run /setup to install the booster system.');}
function safeText(v,n=1000){return cut(v,n);}
function field(id,label,style=TextInputStyle.Short,value='',max=100,required=true){
 const input=new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(style).setRequired(required).setMaxLength(max);
 if(value)input.setValue(cut(value,max));return new ActionRowBuilder().addComponents(input);
}
function modal(id,title,...fields){return new ModalBuilder().setCustomId(id).setTitle(title).addComponents(...fields);}
const registrationDrafts=new Map();
const registrationSteps=[
 ['type','SMP types',['Vanilla','Semi-Vanilla','Lifesteal','Custom Plugin','Modded','Origins','Earth','Factions','Hardcore','Anarchy','Roleplay','Box SMP','Other'],true],
 ['platform','Minecraft edition',['Java','Bedrock','Java & Bedrock']],
 ['version','Minecraft version',['26.x','1.21.x','1.20.x','1.19.x','1.18.x','Older versions','Multiple versions']],
 ['releaseStatus','Server status',['Upcoming','Released','In Development','Between Seasons']],
 ['joinMethod','How players join',['Public','Application Required','Whitelist','Invite Only']],
 ['region','Server region',['North America','Europe','Asia','South America','Oceania','Africa','Other']],
 ['access','Account requirements',['Premium only','Cracked supported']]
];
function registration(r={}){
 return modal(r.id?'guidededit:'+r.id:'guidedregister','Register your SMP',
 field('invite','Permanent Discord invite',TextInputStyle.Short,r.invite,150),
 field('description','Optional SMP description',TextInputStyle.Paragraph,r.description,1100,false));
}
function draftPayload(v){
 const id=v.token, step=registrationSteps[v.step];
 const summary=registrationSteps.map(([key,label])=>label+': '+(v.answers[key]||'Not selected')).join('\n');
 const e=embed('SMP registration • '+v.info.guildName,'Members: '+v.info.members+' • '+v.info.invite+'\n\n'+summary+'\n\n'+(v.description||'No custom description.'));
 if(v.info.guildIcon)e.setThumbnail(v.info.guildIcon);
 const components=[];
 if(step){const [key,label,options,multi]=step; e.setFooter({text:'Step '+(v.step+1)+' of '+registrationSteps.length+' • '+label});
 const selected=(v.answers[key]||'').split(', ');
 components.push(row(new StringSelectMenuBuilder().setCustomId('smpwiz:select:'+id+':'+v.step).setPlaceholder(label).setMinValues(1).setMaxValues(multi?options.length:1).addOptions(options.map(value=>({label:value,value,default:selected.includes(value)})))));}
 const controls=[];if(v.step>0)controls.push(btn('smpwiz:back:'+id+':'+v.step,'Back',ButtonStyle.Secondary));
 if(step)controls.push(btn('smpwiz:next:'+id+':'+v.step,'Next').setDisabled(!v.answers[step[0]]));else controls.push(btn('smpwiz:submit:'+id+':'+v.step,'Submit registration',ButtonStyle.Success));
 controls.push(btn('smpwiz:cancel:'+id+':'+v.step,'Cancel',ButtonStyle.Danger));components.push(row(...controls));return {embeds:[e],components};
}
async function startDraft(x,old){
 const info=await fetchInvite(x.fields.getTextInputValue('invite').trim());
 const token=uid(),answers={};if(old)for(const [key,,options,multi] of registrationSteps){const values=String(old[key]||'').split(', ').filter(a=>options.includes(a));if(values.length)answers[key]=multi?values.join(', '):values[0];}
 for(const [k,v] of registrationDrafts)if(v.expires<now()||v.owner===x.user.id)registrationDrafts.delete(k);
 const v={token,owner:x.user.id,oldId:old?.id,info,description:x.fields.getTextInputValue('description').trim(),answers,step:0,expires:now()+30*60*1000};registrationDrafts.set(token,v);return reply(x,draftPayload(v));
}
async function wizard(x){
 const [,action,id,step]=x.customId.split(':'),v=registrationDrafts.get(id);
 if(!v||v.owner!==x.user.id||v.expires<now())throw Error('Registration expired. Start again with /advertise or /editad.');
 if(Number(step)!==v.step)throw Error('Use the latest registration panel.');
 if(action==='cancel'){registrationDrafts.delete(id);return x.update({content:'Registration cancelled.',embeds:[],components:[]});}
 const current=registrationSteps[v.step];
 if(action==='select'){if(!current||!x.isStringSelectMenu()||x.values.some(a=>!current[2].includes(a))||(!current[3]&&x.values.length!==1))throw Error('Invalid selection.');v.answers[current[0]]=x.values.join(', ');}
 else if(action==='back'){v.step=Math.max(0,v.step-1);}
 else if(action==='next'){if(!current||!v.answers[current[0]])throw Error('Choose an answer first.');v.step++;}
 else if(action==='submit'){
  if(current||registrationSteps.some(([key])=>!v.answers[key]))throw Error('Complete every question first.');
  await x.deferUpdate();const old=v.oldId?own(x,v.oldId,false):null;
  const info=await fetchInvite(v.info.invite);if(info.guildId!==v.info.guildId)throw Error('Invite server changed. Start again.');
  await register(x,old,{...v.answers,info,name:info.guildName,description:v.description||'Discover '+info.guildName+' on Discord.'});registrationDrafts.delete(id);return;
 }else throw Error('Unknown registration action.');
 return x.update(draftPayload(v));
}
const partnerForm=()=>modal('partner','Partner with Star Finder',field('invite','Permanent Discord invite',TextInputStyle.Short,'',150),field('description','Partnership advertisement',TextInputStyle.Paragraph,'',1200));
async function fetchInvite(value){const code=inviteCode(value);let inv;try{inv=await client.fetchInvite(code,{withCounts:true});}catch(e){if(e.code===10006||e.status===404)throw Error('That Discord invite is invalid or expired.');throw e;}if(!inv.guild?.id||!Number.isInteger(inv.memberCount))throw Error('Discord did not provide a server member count. Use a guild invite.');return {code,invite:'https://discord.gg/'+code,guildId:inv.guild.id,members:inv.memberCount,guildName:inv.guild.name,guildIcon:inv.guild.iconURL?.()||null};}
const serverEmbed=(r,title=r.name)=>embed(title, safeText(r.description,1800)).addFields(
 {name:'Server ID',value:r.id,inline:true},{name:'Rank / Members',value:(rank(r)?.name||'Unranked')+' • '+r.members.toLocaleString(),inline:true},
 {name:'Server details',value:[r.type,r.version,r.platform,r.region,r.access,r.releaseStatus,r.joinMethod].filter(Boolean).join(' • ')||'Not specified'},
 {name:'Discord',value:r.invite},{name:'Status',value:r.status+(r.verified?' • ✓ Verified':'')});
function adPayload(r){const e=serverEmbed(r,hasAdStyle(r.owner)&&r.style?.headline||r.name);if(hasAdStyle(r.owner)&&r.style?.color!==undefined)e.setColor(r.style.color);if(isBooster(r.owner))e.addFields({name:'Supporting Star Finder',value:'Star Booster',inline:true});return {embeds:[e],components:[row(btn('join:'+r.id,'Join SMP'),btn('vote:'+r.id,'Vote',ButtonStyle.Secondary))]};}
async function member(g,user){return g.members.fetch(user).catch(e=>{if(e.code===10007)return null;throw e;});}
async function reconcile(g,user,knownMember=null){
 const m=knownMember||await member(g,user);if(!m)return;
 const active=owned(d,user).filter(r=>!d.blacklist[r.guildId]);
 const wanted=new Set(active.map(r=>rank(r)?.roleId).filter(Boolean));
 if(active.length&&d.config.roles.advertiser)wanted.add(d.config.roles.advertiser);
 if(active.some(r=>r.verified)&&d.config.roles.verified)wanted.add(d.config.roles.verified);
 if(d.config.roles.premium&&(isPremium(user)||(!Object.hasOwn(d.premium,user)&&m.roles.cache.has(d.config.roles.premium))))wanted.add(d.config.roles.premium);
 for(const id of desiredBoosterRoles(d,user))wanted.add(id);
 for(const id of derivedRecognition(d,user))wanted.add(id);
 const all=[...d.config.tiers.map(t=>t.roleId),d.config.roles.advertiser,d.config.roles.verified,d.config.roles.premium,...boosterRoleKeys.map(k=>d.config.roles[k]),...ACTIVITY_ROLES.map(r=>roleId(d,r.key)),...SPECIAL_ROLES.filter(r=>r.automatic).map(r=>roleId(d,r.key))].filter(Boolean);
 const remove=all.filter(id=>m.roles.cache.has(id)&&!wanted.has(id)),add=[...wanted].filter(id=>!m.roles.cache.has(id));
 if(remove.length)await m.roles.remove(remove,'Star Finder role synchronization');
 if(add.length){for(const id of add){const r=g.roles.cache.get(id);if(!r?.editable||unsafeRole(r))throw Error('Unsafe or unmanageable automatic role: '+id);}await m.roles.add(add,'Star Finder role synchronization');}
}
async function syncRewards(g,user){
 const m=await member(g,user);if(!m)return;const score=inviteStats(d,user).score;
 for(const r of d.config.rewards){if(!r.roleId)continue;if(score>=r.count&&!m.roles.cache.has(r.roleId))await m.roles.add(r.roleId,'Invite reward');else if(score<r.count&&m.roles.cache.has(r.roleId))await m.roles.remove(r.roleId,'Invite reward threshold');}
}
async function publishAd(g,r,{premium=false,scheduled=false,boosterChannel=null}={}){
 if(!approved(r)||d.blacklist[r.guildId])throw Error('Server is not approved.');
 const t=rank(r);if(!t)throw Error('No rank is configured for that member count.');
 if(boosterReady())await refreshBooster(g,r.owner);
 if(premium&&!isPremium(r.owner))throw Error('Premium membership expired.');
 if(boosterChannel){needBoosterSetup();if(!isBooster(r.owner))throw Error('An active server boost is required.');if(boosterChannel==='boosterpartners'&&!hasBoosterPartnership(r))throw Error('An approved partnership is also required.');}
 const wait=adWait(d,r.owner,t,isPremium(r.owner));if(wait)throw Error('Advertising cooldown: try again '+timestamp(now()+wait)+'.');
 const channel=await g.channels.fetch(boosterChannel?d.config.channels[boosterChannel]:premium?d.config.channels.premiumads:t.channelId);
 if(!channel?.isTextBased())throw Error('Advertising channel is missing. Run /setup.');
 const m=await channel.send(adPayload(r));(r.adMessages??=[]).push({channel:channel.id,id:m.id,time:now()});d.lastAds[r.owner]=now();r.analytics.posts++;r.analytics.lastPost=now();store.save();
 return channel;
}
async function requestReview(g,r){
 await send(g,'approvals',{embeds:[serverEmbed(r,'SMP registration • '+r.name).addFields({name:'Applicant',value:'<@'+r.owner+'>'},{name:'Notice',value:'Check ownership and server content before approval. Member counts are Discord estimates.'})],
 components:[row(btn('approve:'+r.id,'Approve',ButtonStyle.Success),btn('reject:'+r.id,'Reject',ButtonStyle.Danger))]});
}
async function register(x,old=null,guided=null){
 const f=n=>x.fields.getTextInputValue(n).trim(),info=guided?.info||await fetchInvite(f('invite'));
 if(info.guildId===GUILD)throw Error('You cannot advertise Star Finder itself.');
 if(d.blacklist[info.guildId])throw Error('This Discord server is blacklisted.');
 if(Object.values(d.servers).some(r=>r.id!==old?.id&&r.guildId===info.guildId&&!['rejected','removed'].includes(r.status)))throw Error('This Discord server is already registered.');
 if(!old&&!d.config.allowMultiple&&owned(d,x.user.id,false).some(r=>!['rejected','removed'].includes(r.status)))throw Error('You already have a registration. Use /myserver.');
 const details=guided?[guided.version,guided.platform,guided.region,guided.access]:f('details').split('|').map(v=>v.trim());if(details.length!==4||details.some(v=>!v))throw Error('Enter four fields separated by |: Version | Platform | Region | Access.');
 const r={...old,...info,id:old?.id||uid(),owner:x.user.id,name:guided?.name||f('name'),description:guided?.description||f('description'),type:guided?.type||f('type'),releaseStatus:guided?.releaseStatus||old?.releaseStatus,joinMethod:guided?.joinMethod||old?.joinMethod,version:details[0],platform:details[1],region:details[2],access:details[3],status:d.config.reviewRequired?'pending':'approved',created:old?.created||now(),updated:now(),verified:old?.guildId===info.guildId&&!!old?.verified,analytics:old?.analytics||{posts:0,clicks:0,views:0,lastPost:0,history:[]},override:old?.guildId===info.guildId?old?.override:null};
 if(old?.status==='suspended')throw Error('Suspended registrations cannot be edited until staff restore them.');
 d.servers[r.id]=r;store.save();await reconcile(x.guild,r.owner);
 if(r.status==='pending')await requestReview(x.guild,r);
 await reply(x,{content:'Registration **'+r.id+'** '+(r.status==='approved'?'approved. Use /bump to advertise.':'submitted for staff review.'),embeds:[],components:[]});
}
function board(g){
 const users=new Set([...Object.values(d.invites).map(x=>x.inviter),...Object.keys(d.bonus)].filter(Boolean));
 return [...users].map(u=>[u,inviteStats(d,u).score]).sort((a,b)=>b[1]-a[1]).slice(0,15).map(([u,n],i)=>(i+1)+'. <@'+u+'> — **'+n+'**').join('\n')||'No valid invites yet.';
}
function stats(user){const s=inviteStats(d,user);return '**<@'+user+'>**\nValid active: '+s.valid+'\nLeft: '+s.left+'\nExcluded: '+s.suspect+'\nTotal attributed: '+s.total+'\nBonus: '+s.bonus+'\nReward score: **'+s.score+'**';}
function voteBoard(month=new Date().toISOString().slice(0,7)){return Object.values(d.servers).filter(approved).map(r=>[r,voteCount(d,r.id,month)]).sort((a,b)=>b[1]-a[1]).slice(0,15).map(([r,n],i)=>(i+1)+'. **'+r.name+'** ('+r.id+') — '+n+' votes').join('\n')||'No registered servers yet.';}
async function vote(x,id){
 const r=record(id);if(!approved(r))throw Error('Server is not active.');
 const key=x.user.id+':'+id,prev=Object.values(d.votes).filter(v=>v.key===key).sort((a,b)=>b.time-a.time)[0];
 if(prev&&now()-prev.time<DAY)throw Error('You can vote again '+timestamp(prev.time+DAY)+'.');
 d.votes[uid()]={key,server:id,user:x.user.id,time:now()};store.save();await reply(x,'Your vote for **'+r.name+'** was recorded!');
}
async function browse(x,filters={}){
 const list=Object.values(d.servers).filter(r=>approved(r)&&matches({...r,rank:rank(r)?.name,query:r.name+' '+r.description},filters.text||{})&&r.members>=(filters.minimum||0)).sort((a,b)=>Number(b.verified)-Number(a.verified)||b.members-a.members);
 if(!list.length)return reply(x,'No active SMPs match these filters.');
 const page=list.slice(0,8);for(const r of page)r.analytics.views++;store.save();
 return reply(x,{embeds:[embed('SMP directory',page.map(r=>'**'+r.name+'**'+(isBooster(r.owner)?' [Star Booster]':'')+(r.verified?' ✓':'')+' • '+rank(r)?.name+' • '+r.members+' members\n'+cut(r.type+' • '+r.version+' • '+r.platform+' — '+r.description,125)+'\nID: `'+r.id+'`').join('\n\n')+'\n\nShowing '+page.length+' of '+list.length+'. Refine /find filters for more.')],components:page.reduce((arr,r,i)=>{const button=btn('join:'+r.id,cut(r.name,70));if(i%4===0)arr.push(row(button));else arr.at(-1).addComponents(button);return arr;},[])});
}
async function mine(x){
 const list=owned(d,x.user.id,false);if(!list.length)return reply(x,'You have no registered SMPs. Use /advertise.');
 return reply(x,{embeds:[embed('Your registered servers',list.slice(0,20).map(r=>'**'+r.name+'** — '+r.status+' • '+(rank(r)?.name||'Unranked')+'\nID: `'+r.id+'`'+(r.verified?' • ✓ Verified':'')).join('\n\n')+'\n\nUse /editad, /bump, /verify or /analytics with the ID.')]});
}
const ticketCategories=['general','registration','partnership','premium','appeal','report','purchase'];
async function openTicket(g,owner,category,partnership=null){
 const id=uid(),channel=await g.channels.create({name:ticketName(category,id,d.config.channelTheme),type:ChannelType.GuildText,parent:d.config.channels['category:support-tickets'],permissionOverwrites:ticketOverwrites(g,d,owner,category)});
 d.tickets[id]={id,owner,category,channel:channel.id,status:'open',last:now(),reminded:false,partner:partnership?.id};
 if(partnership){partnership.ticketId=id;partnership.ticketChannel=channel.id;}
 store.save();
 const controls=row(btn('claim:'+id,'Claim',ButtonStyle.Secondary),btn('close:'+id,'Close ticket',ButtonStyle.Danger));
 if(partnership){
  await channel.send({content:'<@'+owner+'>',allowedMentions:{users:[owner]},embeds:[embed('Partnership request • '+partnership.guildName,'**Provide your server ownership / authorization proof here**, plus any requested pings or partnership requirements. Staff will discuss the terms with you in this private ticket.\n\nServer invite: '+partnership.invite+'\nReported members: '+partnership.members+'\nRequest ID: '+partnership.id),embed('Submitted advertisement',partnership.description)],components:[row(btn('partnerterms:'+partnership.id,'Decide ping terms',ButtonStyle.Primary),btn('partnerok:'+partnership.id,'Approve & publish',ButtonStyle.Success),btn('partnerno:'+partnership.id,'Reject',ButtonStyle.Danger)),controls]});
 }else await channel.send({content:'<@'+owner+'>',allowedMentions:{users:[owner]},embeds:[embed('Your '+category+' ticket','Describe your request. Staff will reply here.')],components:[controls]});
 return channel;
}
async function createTicket(x,category){
 if(!ticketCategories.includes(category))throw Error('Choose general, registration, partnership, premium, appeal, report or purchase.');
 if(Object.values(d.tickets).some(t=>t.owner===x.user.id&&t.category===category&&t.status==='open'&&!t.partner))throw Error('You already have an open '+category+' ticket.');
 const channel=await openTicket(x.guild,x.user.id,category);
 await reply(x,'Ticket opened: <#'+channel.id+'>');
}
async function closeTicket(x,id){
 const t=d.tickets[id];if(!t||t.status!=='open')throw Error('Ticket is no longer open.');if(t.channel!==x.channelId)throw Error('Use Close inside the ticket.');if(t.owner!==x.user.id)mustTicket(d,x,t,!!t.partner&&d.partnerships[t.partner]?.status==='pending');
 const channel=await x.guild.channels.fetch(t.channel);let before,lines=[];
 while(lines.length<1000){const messages=await channel.messages.fetch({limit:100,...(before?{before}:{})});if(!messages.size)break;for(const m of messages.values()){const embedded=m.embeds.map(e=>[e.title,e.description,...(e.fields||[]).map(f=>f.name+': '+f.value)].filter(Boolean).join('\n')).join('\n');lines.push('['+m.createdAt.toISOString()+'] '+m.author.tag+' ('+m.author.id+'): '+m.content+' '+m.attachments.map(a=>a.url).join(' ')+(embedded?'\n'+embedded:''));}before=messages.last().id;if(messages.size<100)break;}
 await send(x.guild,d.config.staffInstalledAt?transcriptKey(t.category):'transcripts',{content:'Ticket '+id+' • '+t.category+' • owner '+t.owner+' • latest '+lines.length+' messages',files:[new AttachmentBuilder(Buffer.from(lines.reverse().join('\n')||'(empty ticket)'),{name:'ticket-'+id+'.txt'})]});
 t.status='closed';t.closed=now();if(t.owner!==x.user.id)track(x,'support.closed');const p=t.partner&&d.partnerships[t.partner];if(p?.status==='pending'){p.status='withdrawn';p.closedAt=now();}store.save();await reply(x,'Ticket transcript saved. Closing channel.');await channel.delete('Star Finder closed ticket');
}
async function feature(g,r,days){
 if(!approved(r))throw Error('Only approved SMPs can be featured.');
 const m=await sendNotified(g,'featured','pingFeatured',{embeds:[serverEmbed(r,'Featured SMP • '+r.name)],components:[row(btn('join:'+r.id,'Join SMP'))]});
 d.features[uid()]={server:r.id,message:m.id,expires:now()+days*DAY};store.save();await reconcile(g,r.owner).catch(error);
}
// Discord premium_since is the source of truth, never the manually assignable reward role.
async function syncBoosterMember(m,announce=false){
 if(!boosterReady()||m.user.bot)return false;
 const state=updateBooster(d,m.id,m.premiumSinceTimestamp);
 if(state.changed)store.save();
 const hasManagedRole=boosterRoleKeys.some(k=>d.config.roles[k]&&m.roles.cache.has(d.config.roles[k]));
 if(state.active||state.stopped||hasManagedRole)await reconcile(m.guild,m.id,m);
 if(state.started&&announce){
  const entry=d.boosters[m.id];
  if(!entry.lastThanks||now()-entry.lastThanks>=DAY){
   await send(m.guild,'boosterperks',{embeds:[embed('Thank you for boosting!','<@'+m.id+'> is supporting Star Finder and unlocked Star Booster benefits. We appreciate your support!')]}).catch(error);
   entry.lastThanks=now();store.save();
  }
  await log(m.guild,'Boost started','<@'+m.id+'> • active since '+new Date(entry.since).toISOString());
 }
 if(state.stopped){
  await log(m.guild,'Boost ended','<@'+m.id+'> • booster roles and live perks removed.');
  for(const r of owned(d,m.id,false))await cleanAds(m.guild,r).catch(error);
 }
 return state.active;
}
async function refreshBooster(g,user){
 if(!boosterReady())return false;
 let m;
 try{m=await g.members.fetch({user,force:true});}catch(e){if(e.code!==10007)throw e;}
 if(m)return syncBoosterMember(m);
 if(updateBooster(d,user,null).changed)store.save();
 return false;
}
async function syncBoosterRoster(g){
 if(!boosterReady())return {active:0,failed:0};
 // A successful full member fetch permits reconciliation of existing boosters and downtime changes.
 // A failed fetch never revokes current rewards based on an incomplete roster.
 const roster=await g.members.fetch();let failed=0;
 for(const m of roster.values()){
  if(m.premiumSinceTimestamp||d.boosters[m.id]?.active||boosterRoleKeys.some(k=>d.config.roles[k]&&m.roles.cache.has(d.config.roles[k])))await syncBoosterMember(m).catch(e=>{failed++;error(e);});
 }
 for(const [user,b] of Object.entries(d.boosters)){
  if(b.active&&!roster.has(user)&&updateBooster(d,user,null).changed){store.save();for(const r of owned(d,user,false))await cleanAds(g,r).catch(error);}
 }
 return {active:Object.keys(d.boosters).filter(u=>isBooster(u)).length,failed};
}
function boosterBoard(){
 const users=Object.keys(d.boosters).filter(u=>isBooster(u)).sort((a,b)=>d.boosters[a].since-d.boosters[b].since).slice(0,20);
 return users.map((u,i)=>(i+1)+'. <@'+u+'> — **'+boosterDays(d,u)+' days**').join('\n')||'No active boosters found yet.';
}
async function boosterStatus(x){
 needBoosterSetup();await refreshBooster(x.guild,x.user.id);
 if(!isBooster(x.user.id))return reply(x,{embeds:[embed('Star Booster Rewards','You are not currently boosting Star Finder. Start a Discord server boost to unlock the booster role, lounge, advertising, giveaway access, cooldown discount, custom styles and featured reward requests.')]});
 const days=boosterDays(d,x.user.id);
 const milestones=boostMilestones.map(m=>{const s=boosterRewardStatus(d,x.user.id,m.key);return '**'+m.label+'** ('+m.featureDays+' featured days): '+(s.eligible?'Ready to claim':s.reason);}).join('\n');
 return reply(x,{embeds:[embed('Your booster perks','Boosting since <t:'+Math.floor(d.boosters[x.user.id].since/1000)+':D> • **'+days+' continuous days**\nAdvertising cooldown: '+Math.round(cooldownMultiplier(d,x.user.id,isPremium(x.user.id))*100)+'% of normal\nLoyal Booster: '+(days>=30?'Unlocked':'At 30 days')+'\nLegendary Booster: '+(days>=365?'Unlocked':'At 365 days')+'\n\n'+milestones+'\n\nUse /booster claim to request a reward, /booster bump to promote, and /adstyle to customize your ad.')]});
}
async function boosterClaim(x,id,key){
 needBoosterSetup();await refreshBooster(x.guild,x.user.id);
 const r=own(x,id),status=boosterRewardStatus(d,x.user.id,key);
 if(d.blacklist[r.guildId])throw Error('This server is blacklisted.');
 if(!status.eligible)throw Error(status.reason);
 const claim={id:uid(),key:status.claimKey,owner:x.user.id,server:r.id,reward:key,days:status.reward.featureDays,status:'pending',created:now()};
 d.boosterClaims[claim.id]=claim;
 if(key==='monthly')d.monthly[status.claimKey]={server:r.id,status:'pending',source:'booster',claim:claim.id};
 store.save();
 try{
  await send(x.guild,'approvals',{embeds:[serverEmbed(r,'Booster reward • '+status.reward.label).addFields({name:'Requested reward',value:claim.days+' featured days • '+boosterDays(d,x.user.id)+' continuous boosting days'},{name:'Applicant',value:'<@'+claim.owner+'>'})],components:[row(btn('boostok:'+claim.id,'Approve',ButtonStyle.Success),btn('boostno:'+claim.id,'Reject',ButtonStyle.Danger))]});
 }catch(e){delete d.boosterClaims[claim.id];if(key==='monthly')delete d.monthly[status.claimKey];store.save();throw e;}
 return reply(x,'Your '+status.reward.label+' has been sent to staff for approval.');
}
async function boosterCommand(x,o,id){
 needBoosterSetup();const sub=x.options.getSubcommand();
 if(sub==='status')return boosterStatus(x);
 if(sub==='leaderboard')return reply(x,{embeds:[embed('Star Booster leaderboard',boosterBoard())]});
 if(sub==='claim')return boosterClaim(x,id,o.s('reward'));
 if(sub==='bump'){const r=own(x,id),key=o.s('channel')==='partners'?'boosterpartners':'boosterads';const channel=await publishAd(x.guild,r,{boosterChannel:key});return reply(x,'Posted in <#'+channel.id+'>.');}
 throw Error('Unknown booster command.');
}
function draw(ids,n){const pool=[...new Set(ids)],out=[];while(pool.length&&out.length<n)out.push(...pool.splice(randomInt(pool.length),1));return out;}
async function finishGiveaway(g,a,reroll=false){
 const eligible=[];for(const u of a.entries){const m=await member(g,u);if(m&&!m.user.bot&&inviteStats(d,u).score>=a.invites&&(!a.role||m.roles.cache.has(a.role))&&(!a.booster||await refreshBooster(g,u)))eligible.push(u);}
 const winners=draw(eligible.filter(u=>!reroll||!(a.allWinners||[]).includes(u)),a.winners);a.allWinners=[...(a.allWinners||[]),...winners];a.status='ended';a.result=winners;store.save();
 const channel=await ch(g,a.channelKey||'giveaways');const m=await channel?.messages.fetch(a.message).catch(()=>null);if(m)await m.edit({embeds:[embed('Giveaway ended • '+a.prize,winners.length?'Winners: '+winners.map(u=>'<@'+u+'>').join(', '):'No eligible winners remain.')],components:[]});
 await send(g,a.channelKey||'giveaways',{content:'Giveaway **'+a.prize+'**: '+(winners.map(u=>'<@'+u+'>').join(', ')||'no eligible entries'),allowedMentions:{users:winners}});
}

// Serialize state-changing interactions and invite snapshots to avoid races.
let queue=Promise.resolve();
function serial(fn){const task=queue.then(fn);queue=task.catch(error);return task;}
const pendingModal=new Set(['advertise','editad','partner','recruit','profile','reportserver']);
const opts=x=>({s:n=>x.options.getString(n),i:n=>x.options.getInteger(n),u:n=>x.options.getUser(n),b:n=>x.options.getBoolean(n),r:n=>x.options.getRole(n),c:n=>x.options.getChannel(n)});
function parseDate(value){const t=Date.parse(value);if(!/T.*(?:Z|[+-]\d\d:\d\d)$/i.test(value)||!Number.isFinite(t)||t<=now()||t>now()+365*DAY)throw Error('Use a future ISO timestamp with timezone, within one year.');return t;}
async function handleCommand(x){
 const o=opts(x),name=x.commandName,id=o.s('id'); // undefined option names are safe in discord.js
 if(name==='channelstyle'){
  if(!admin(x))throw Error('Administrator permission required.');
  needSetup();
  const theme=o.s('theme')||'star';
  await reply(x,'Applying the '+theme+' channel theme. Existing messages and permissions will stay intact.');
  const r=await restyleChannels(x.guild,store,theme);
  return reply(x,'Channel theme: **'+theme+'**. Renamed '+r.renamed+'; already matching '+r.unchanged+'; skipped '+r.skipped+'; failed '+r.failed.length+'.'+(r.skipped?' Missing or shared channel IDs were left untouched; check /setup or /config.':'')+(r.failed.length?' Some names could not be updated. Check Railway logs and rerun /channelstyle.':'')+' Existing tickets remain unchanged; new tickets use this theme.');
 }
 if(name==='setup'){
  if(!admin(x))throw Error('Administrator permission required.');
  await setup(x.guild,store,content=>reply(x,content));await installApplications(x.guild,store);for(const u of new Set([...Object.values(d.partnerships).map(p=>p.owner),...Object.values(d.servers).map(r=>r.owner),...Object.keys(d.activity)]))await reconcile(x.guild,u).catch(error);await refreshSnapshot(x.guild);await reply(x,'Syncing existing server boosters...');const summary=await syncBoosterRoster(x.guild).catch(e=>{error(e);return null;});await reply(x,'✅ Star Finder setup complete. Roles, permissions, channels and panels are ready. Assign each staff member their specific department rank. Legacy Star Finder Staff is support-only. Use /staradmin to configure.'+(summary?' Booster sync: '+summary.active+' active, '+summary.failed+' role-sync warnings.':' Existing booster sync could not be completed; check SERVER MEMBERS INTENT, role hierarchy and logs. Hourly sync will retry.')+(d.config.staffHierarchyWarning?' Staff ordering needs review: '+d.config.staffHierarchyWarning:'')+(d.config.ticketMigrationWarnings?' Some existing ticket permissions need manual review: '+d.config.ticketMigrationWarnings:''));return;
 }
 needSetup();
 switch(name){
  case 'roles':needRoles();return reply(x,roleMenuPayload(d));
  case 'rank':{needRoles();const user=o.u('user')?.id||x.user.id,a=d.activity[user]||{xp:0,messages:0},level=levelForXp(a.xp),role=activityRole(d,user);return reply(x,{embeds:[embed('Activity rank','<@'+user+'> • Level **'+level+'**\nXP: '+a.xp+' / '+xpForLevel(level+1)+'\nEligible messages: '+a.messages+'\nCurrent rank: '+(role?.name||'None yet'))]});}
  case 'levelleaderboard':needRoles();return reply(x,{embeds:[embed('Activity leaderboard',activityBoard())]});
  case 'staff':needRoles();return staffCommand(x,d,store,helpers);
  case 'mod':needRoles();return moderationCommand(x,d,store,helpers);
  case 'announce':{needRoles();const topic=o.s('topic');requireStaff(x,topic==='pingEvents'?'events':'management');await sendNotified(x.guild,'announcements',topic,{embeds:[embed('Star Finder announcement',cut(o.s('message'),3500))]});track(x,'community.announcement');return reply(x,'Announcement posted.');}
  case 'advertise':return x.showModal(registration());
  case 'myserver':return mine(x);
  case 'editad':return x.showModal(registration(own(x,id,false)));
  case 'partner':return x.showModal(partnerForm());
  case 'recruit':{const r=own(x,id);return x.showModal(modal('recruit:'+r.id,'Advertise a staff position',field('position','Position(s) available'),field('requirements','Requirements / how to apply',TextInputStyle.Paragraph,'',1200)));}
  case 'profile':return x.showModal(modal('profile','Staff recruitment profile',field('skills','Preferred positions and skills'),field('experience','Experience / availability',TextInputStyle.Paragraph,'',1200)));
  case 'reportserver':{record(id);return x.showModal(modal('report:'+id,'Report an SMP',field('reason','Reason for report'),field('evidence','Evidence / links / context',TextInputStyle.Paragraph,'',1500)));}
  case 'bump':{const r=own(x,id);const channel=await publishAd(x.guild,r,{premium:o.b('premium')===true});return reply(x,'Posted in <#'+channel.id+'>.');}
  case 'cooldown':{const r=own(x,id);if(boosterReady())await refreshBooster(x.guild,x.user.id);const wait=adWait(d,x.user.id,rank(r),isPremium(x.user.id));return reply(x,wait?'You can advertise again '+timestamp(now()+wait)+'.':'You can advertise now.');}
  case 'booster':return boosterCommand(x,o,id);
  case 'find':return browse(x,{text:Object.fromEntries(['type','version','platform','region','access','rank','query'].map(k=>[k,o.s(k)])),minimum:o.i('minimum')});
  case 'invites':return reply(x,{embeds:[embed('Invite statistics',stats(o.u('user')?.id||x.user.id))]});
  case 'inviteleaderboard':return reply(x,{embeds:[embed('Invite leaderboard',board(x.guild))]});
  case 'inviteadmin':{requireStaff(x,'inviteAdmin');const u=o.u('user').id;d.bonus[u]=(d.bonus[u]||0)+o.i('amount');store.save();await syncRewards(x.guild,u);await log(x.guild,'Invite bonus updated',u+' • '+o.i('amount'));return reply(x,stats(u));}
  case 'vote':return vote(x,id);
  case 'leaderboard':return reply(x,{embeds:[embed('Monthly SMP leaderboard',voteBoard())]});
  case 'review':{
   const r=record(id),stars=o.i('stars');if(!approved(r)||stars<1||stars>5||r.owner===x.user.id)throw Error('Review an active SMP you do not own, with 1–5 stars.');
   if(Object.values(d.reviews).some(v=>v.user===x.user.id&&v.server===id&&['pending','approved'].includes(v.status)))throw Error('You already submitted a review for this server.');
   const v={id:uid(),user:x.user.id,server:id,stars,text:cut(o.s('review'),1500),status:'pending'};d.reviews[v.id]=v;store.save();
   await send(x.guild,'reviewqueue',{embeds:[embed('Review • '+r.name,'★'.repeat(stars)+'\n'+v.text+'\nReviewer: <@'+v.user+'>')],components:[row(btn('reviewok:'+v.id,'Approve',ButtonStyle.Success),btn('reviewno:'+v.id,'Reject',ButtonStyle.Danger))]});return reply(x,'Review submitted for moderation.');
  }
  case 'launch':{
   const r=own(x,id),time=parseDate(o.s('date'));if(Object.values(d.launches).some(a=>a.server===id&&!a.done))throw Error('You already scheduled a launch.');
   const l={id:uid(),server:id,time,interested:[],done:false};d.launches[l.id]=l;store.save();
   const m=await send(x.guild,'launches',{embeds:[embed('Launching soon • '+r.name,'Launches <t:'+Math.floor(time/1000)+':F> ('+timestamp(time)+')\n'+r.invite)],components:[row(btn('launch:'+l.id,'Remind me'),btn('join:'+id,'Join SMP',ButtonStyle.Secondary))]});l.message=m.id;store.save();return reply(x,'Launch registered.');
  }
  case 'feature':{requireStaff(x,'feature');const days=o.i('days');if(days<1||days>30)throw Error('Choose 1–30 days.');await feature(x.guild,record(id),days);track(x,'advertising.feature');return reply(x,'SMP featured.');}
  case 'premium':{requireStaff(x,'premium');const days=o.i('days'),user=o.u('user').id;if(days<0||days>3650)throw Error('Days must be 0–3650.');if(!days)d.premium[user]=0;else d.premium[user]=now()+days*DAY;store.save();await reconcile(x.guild,user);return reply(x,days?'Premium active until '+timestamp(d.premium[user])+'.':'Premium removed.');}
  case 'adstyle':{const r=own(x,id);if(boosterReady())await refreshBooster(x.guild,x.user.id);if(!hasAdStyle(x.user.id))throw Error('Custom ad styling requires an active boost or Premium.');const color=o.s('color').replace(/^#/,'');if(!/^[\da-f]{6}$/i.test(color))throw Error('Enter six hexadecimal digits, like A080FF.');r.style={color:parseInt(color,16),headline:cut(o.s('headline'),120)};store.save();return reply(x,'Custom ad styling saved.');}
  case 'requestfeature':{const r=own(x,id);if(!isPremium(x.user.id))throw Error('Premium is required.');const month=new Date().toISOString().slice(0,7),key='feature:'+x.user.id+':'+month;if(d.monthly[key])throw Error('Monthly featured placement already requested.');d.monthly[key]={server:id,status:'pending',source:'premium'};store.save();await send(x.guild,'approvals',{embeds:[serverEmbed(r,'Premium featured request')],components:[row(btn('featureok:'+id,'Approve',ButtonStyle.Success),btn('featureno:'+id,'Reject',ButtonStyle.Danger))]});return reply(x,'Monthly featured request sent to staff.');}
  case 'schedulead':{const r=own(x,id);if(!isPremium(x.user.id))throw Error('Scheduling requires Premium.');const time=parseDate(o.s('date'));if(time>d.premium[x.user.id])throw Error('Your premium expires before this date.');if(Object.values(d.scheduled).some(a=>a.server===id&&!a.done))throw Error('A scheduled advertisement already exists.');d.scheduled[uid()]={server:r.id,time,done:false};store.save();return reply(x,'Advertisement scheduled '+timestamp(time)+'.');}
  case 'analytics':{const r=own(x,id,false),a=r.analytics;return reply(x,{embeds:[embed('Analytics • '+r.name,'Posts: '+a.posts+'\nDirectory appearances: '+a.views+'\nJoin-button clicks: '+a.clicks+'\nVotes: '+voteCount(d,id)+'\nLatest rank: '+rank(r)?.name+'\nHighest recorded members: '+Math.max(r.members,...a.history.map(h=>h.members))+'\nRecent count history: '+a.history.slice(-7).map(h=>h.members+' ('+new Date(h.time).toISOString().slice(0,10)+')').join(', '))]});}
  case 'verify':{const r=own(x,id);await send(x.guild,'approvals',{embeds:[serverEmbed(r,'Verification request • '+r.name).addFields({name:'Ownership evidence',value:cut(o.s('proof'),1000)})],components:[row(btn('verifyok:'+id,'Verify ownership',ButtonStyle.Success),btn('verifyno:'+id,'Reject',ButtonStyle.Danger))]});return reply(x,'Verification request sent to staff.');}
  case 'ticket':return createTicket(x,o.s('category').toLowerCase());
  case 'giveaway':{requireStaff(x,'events');const minutes=o.i('minutes'),winners=o.i('winners'),invites=o.i('invites')||0;if(minutes<1||minutes>43200||winners<1||winners>20||invites<0)throw Error('Invalid duration, winner count or invite requirement.');
   const booster=o.b('booster')===true;if(booster)needBoosterSetup();const a={id:uid(),prize:cut(o.s('prize'),160),time:now()+minutes*60000,winners,invites,role:o.r('role')?.id,entries:[],status:'open',booster,channelKey:booster?'boostergiveaways':'giveaways'};const m=await (booster?send:((g,k,p)=>sendNotified(g,k,'pingGiveaways',p)))(x.guild,a.channelKey,{embeds:[embed('Giveaway • '+a.prize,'Ends '+timestamp(a.time)+'\nWinners: '+winners+'\nRequired valid invites: '+invites+(booster?'\nActive server boost required.':'')+'\nID: '+a.id)],components:[row(btn('giveaway:'+a.id,'Enter / leave'))]});a.message=m.id;d.giveaways[a.id]=a;track(x,'community.giveaway');return reply(x,'Giveaway started: '+a.id);}
  case 'reroll':{requireStaff(x,'events');const a=d.giveaways[id];if(!a||a.status!=='ended')throw Error('Choose an ended giveaway ID.');await finishGiveaway(x.guild,a,true);track(x,'community.reroll');return reply(x,'Giveaway rerolled.');}
  case 'staradmin':return adminPanel(x);
  case 'config':return configure(x,o);
  case 'moderate':return moderate(x,o);
  case 'help':return reply(x,{embeds:[embed('Star Finder commands','**Discovery** /find /vote /review /leaderboard\n**Owners** /advertise /myserver /editad /bump /cooldown /launch /recruit /verify /analytics /schedulead\n**Community** /invites /inviteleaderboard /partner /profile /ticket /reportserver /booster status /booster bump /booster claim /booster leaderboard /rank /levelleaderboard /roles\n**Staff** /staff /mod /announce\n**Admins** /setup /staradmin /config /moderate /inviteadmin /feature /premium /giveaway /reroll')]});
  default:throw Error('Unknown command.');
 }
}
async function adminPanel(x){
 if(!admin(x))throw Error('Administrator permission required.');
 return reply(x,{embeds:[embed('Star Finder administration','**Configuration**\n/config tier — role, channel, time and boundaries\n/config reward — invite milestones\n/config channel / role — system assignments\n/config settings — approval, account age, premium/booster cooldown, rotation\n/config partnershipping — suggested ping brackets by member count\n\n**Management**\n/moderate — suspend, restore, blacklist, rank overrides, partnership termination, reports\n/premium • /feature • /inviteadmin • /giveaway\n\nRegistered SMPs: '+Object.keys(d.servers).length+' • Pending: '+Object.values(d.servers).filter(r=>r.status==='pending').length+'\n\nChannel keys: '+Object.keys(d.config.channels).filter(k=>!k.startsWith('category:')).join(', ')+'\nRole keys: '+Object.keys(d.config.roles).join(', '))],
 components:[row(btn('admin:tiers','Ranks'),btn('admin:rewards','Invite rewards'),btn('admin:pending','Pending registrations'),btn('admin:settings','Settings'))]});
}
async function configure(x,o){
 if(!admin(x))throw Error('Administrator permission required.');const sub=x.options.getSubcommand();
 if(sub==='tier'){
  const t=d.config.tiers.find(t=>t.name.toLowerCase()===o.s('rank').toLowerCase());if(!t)throw Error('Unknown rank.');
  const clone=structuredClone(d.config.tiers),ct=clone.find(v=>v.name===t.name);const min=o.i('min'),max=o.i('max'),cooldown=o.i('cooldown');
  if(min!==null)ct.min=min;if(max!==null)ct.max=max===-1?null:max;
  // Automatically update adjoining boundaries so the full range remains gap-free.
  const index=clone.indexOf(ct);
  if(min!==null&&index>0)clone[index-1].max=min-1;
  if(max!==null&&index<clone.length-1)clone[index+1].min=max+1;
  if(!validateRanges(clone))throw Error('Ranges must cover zero to infinity without gaps or overlaps.');
  if(cooldown!==null){if(cooldown<0||cooldown>604800)throw Error('Cooldown must be between 0 and 604800 seconds.');ct.cooldown=cooldown;}
  if(o.r('role')){if(Object.values(d.config.catalogRoles).includes(o.r('role').id))throw Error('Choose a role outside the staff/community catalog.');if(!o.r('role').editable||unsafeRole(o.r('role'))||clone.some(v=>v!==ct&&v.roleId===o.r('role').id)||Object.values(d.config.roles).includes(o.r('role').id)||d.config.rewards.some(v=>v.roleId===o.r('role').id))throw Error('Choose a unique manageable non-administrator role.');ct.roleId=o.r('role').id;}
  if(o.c('channel')){if(o.c('channel').type!==ChannelType.GuildText||clone.some(v=>v!==ct&&v.channelId===o.c('channel').id)||Object.values(d.config.channels).includes(o.c('channel').id))throw Error('Choose a unique text channel.');ct.channelId=o.c('channel').id;}
  const priorRole=t.roleId,priorChannel=t.channelId;d.config.tiers=clone;store.save();await setRankAccess(x.guild,store,ct);
  if(priorChannel!==ct.channelId){const old=await x.guild.channels.fetch(priorChannel).catch(()=>null);if(old)await old.permissionOverwrites.delete(priorRole).catch(error);}
  if(priorRole!==ct.roleId){const old=x.guild.roles.cache.get(priorRole);if(old)for(const m of old.members.values())await m.roles.remove(priorRole,'Rank role replaced');}
  for(const user of new Set(Object.values(d.servers).map(r=>r.owner)))await reconcile(x.guild,user);
 }else if(sub==='reward'){
  const count=o.i('count'),r=o.r('role');if(Object.values(d.config.catalogRoles).includes(r.id))throw Error('Choose a role outside the staff/community catalog.');if(count<1||!r.editable||unsafeRole(r)||d.config.tiers.some(t=>t.roleId===r.id)||Object.values(d.config.roles).includes(r.id)||d.config.rewards.some(t=>t.roleId===r.id&&t.count!==count))throw Error('Use a positive milestone and unique manageable role.');
  const prior=d.config.rewards.find(x=>x.count===count);if(prior&&prior.roleId!==r.id){const old=x.guild.roles.cache.get(prior.roleId);if(old)for(const m of old.members.values())await m.roles.remove(old,'Invite milestone changed');}
  d.config.rewards=d.config.rewards.filter(x=>x.count!==count);d.config.rewards.push({count,name:r.name,roleId:r.id});d.config.rewards.sort((a,b)=>a.count-b.count);store.save();
  for(const u of new Set([...Object.values(d.invites).map(v=>v.inviter),...Object.keys(d.bonus)].filter(Boolean)))await syncRewards(x.guild,u);
 }else if(sub==='channel'){
  const key=o.s('key'),channel=o.c('channel');if(!d.config.channels[key]||key.startsWith('category:')||channel.type!==ChannelType.GuildText)throw Error('Choose a valid channel key and standard text channel.');
  if(d.config.tiers.some(t=>t.channelId===channel.id)||Object.entries(d.config.channels).some(([k,v])=>k!==key&&v===channel.id))throw Error('Choose a unique channel.');
  if(['approvals','partnerreview','reviewqueue','reports','logs','transcripts'].includes(key)&&channel.permissionsFor(x.guild.roles.everyone)?.has(P.ViewChannel))throw Error('Staff logs and reports must be private before assigning the channel.');
  await setSystemChannelAccess(x.guild,store,key,channel);d.config.channels[key]=channel.id;delete d.panels[key];store.save();
 }else if(sub==='role'){
  const key=o.s('key'),r=o.r('role');if(Object.values(d.config.catalogRoles).includes(r.id))throw Error('Choose a role outside the staff/community catalog.');if(!d.config.roles[key]||!r.editable||unsafeRole(r)||d.config.tiers.some(v=>v.roleId===r.id)||d.config.rewards.some(v=>v.roleId===r.id)||Object.entries(d.config.roles).some(([k,v])=>k!==key&&v===r.id))throw Error('Choose a valid key and unique manageable non-admin role.');
  const prior=d.config.roles[key];d.config.roles[key]=r.id;store.save();
  if(key!=='staff'){const old=x.guild.roles.cache.get(prior);if(old)for(const m of old.members.values())await m.roles.remove(prior,'System role replaced');for(const u of new Set([...Object.values(d.servers).map(v=>v.owner),...Object.keys(d.premium),...Object.keys(d.boosters)]))await reconcile(x.guild,u);}
  return reply(x,'Role configured. Run /setup to refresh managed channel access. Assign the new staff role to moderators manually.');
 }else if(sub==='partnership'){
  const max=o.i('maximum'),bracket=d.config.partnerTerms.find(v=>v.max===(max===-1?null:max));if(!bracket)throw Error('Use 600, 2000, or -1.');bracket.terms=cut(o.s('terms'),150);
 }else if(sub==='partnershipping'){
  d.config.partnerPingRules=setPartnerPingRule(d.config.partnerPingRules,o.i('maximum'),o.s('mode'));store.save();await log(x.guild,'Suggested partnership pings changed',partnershipPingSummary());return reply(x,{embeds:[embed('Suggested partnership pings',partnershipPingSummary())]});
 }else if(sub==='xp'){
  const amount=o.i('amount'),cooldown=o.i('cooldown'),enabled=o.b('enabled'),channel=o.c('channel'),include=o.b('channelenabled');if(amount!==null&&(amount<1||amount>100)||cooldown!==null&&(cooldown<15||cooldown>3600))throw Error('Choose XP amount 1–100 and cooldown 15–3600 seconds.');if(enabled!==null)d.config.xpEnabled=enabled;if(amount!==null)d.config.xpAmount=amount;if(cooldown!==null)d.config.xpCooldown=cooldown;if(channel){if(channel.type!==ChannelType.GuildText||!isXpSafe(channel.id)||!channel.permissionsFor(x.guild.roles.everyone)?.has(P.ViewChannel))throw Error('Choose a community discussion channel, not a managed ad, staff or ticket channel.');if(include===null)throw Error('Set channelenabled true or false.');d.config.xpChannels=d.config.xpChannels.filter(id=>id!==channel.id);d.config.xpExcludedChannels=d.config.xpExcludedChannels.filter(id=>id!==channel.id);if(include)d.config.xpChannels.push(channel.id);else d.config.xpExcludedChannels.push(channel.id);}
 }else if(sub==='settings'){
  const a=o.i('minage'),p=o.i('premiumpercent'),b=o.i('boosterpercent');if(a!==null&&(a<0||a>365)||p!==null&&(p<1||p>100)||b!==null&&(b<1||b>100))throw Error('Invalid account age or cooldown percent.');
  if(a!==null)d.config.minAgeDays=a;if(p!==null)d.config.premiumCooldown=p/100;if(b!==null)d.config.boosterCooldown=b/100;
  for(const [input,key] of [['approval','reviewRequired'],['multiple','allowMultiple'],['weeklyfeature','weeklyFeature']])if(o.b(input)!==null)d.config[key]=o.b(input);
 }
 store.save();await log(x.guild,'Configuration changed',x.user.id+' • '+sub);return reply(x,'Settings saved. Run /setup again if you want to refresh the information panels.');
}
async function removePublic(g,key,id){if(!id)return;const channel=await ch(g,key);const msg=await channel?.messages.fetch(id).catch(()=>null);if(msg)await msg.delete().catch(error);}
async function moderate(x,o){
 const sub=x.options.getSubcommand(),id=o.s('id');requireStaff(x,sub==='partnerend'?'partnerDecide':sub==='reviewremove'?'review':sub==='reportclose'?'report':'adModerate');
 if(sub==='partnerend'){const p=d.partnerships[id];if(!p)throw Error('Partnership not found.');p.status='ended';store.save();await removePublic(x.guild,'partners',p.message);await reconcile(x.guild,p.owner).catch(error);}
 else if(sub==='reviewremove'){const v=d.reviews[id];if(!v)throw Error('Review not found.');v.status='removed';await removePublic(x.guild,'reviews',v.message);}
 else if(sub==='reportclose'){const v=d.reports[id];if(!v)throw Error('Report not found.');v.status='resolved';v.resolution=o.s('resolution');}
 else if(sub==='unblacklist'){delete d.blacklist[o.s('guildid')];}
 else {
  const r=record(id);
  if(sub==='rank'){const t=o.s('rank');if(t.toLowerCase()==='auto')r.override=null;else {const v=d.config.tiers.find(v=>v.name.toLowerCase()===t.toLowerCase());if(!v)throw Error('Rank not found.');r.override=v.name;}}
  if(sub==='suspend'||sub==='blacklist'){r.status='suspended';r.suspension=o.s('reason');if(sub==='blacklist')d.blacklist[r.guildId]=r.suspension;}
  if(sub==='restore'){if(d.blacklist[r.guildId])throw Error('Unblacklist this Discord first.');if(r.status!=='suspended')throw Error('Only suspended records can be restored.');r.status='approved';delete r.suspension;}
  store.save();await reconcile(x.guild,r.owner);
 }
 track(x,sub==='partnerend'?'partnership.ended':sub==='reportclose'?'moderation.report':'advertising.'+sub);await log(x.guild,'Moderation action',sub+' • '+(id||o.s('guildid'))+' • '+x.user.id);return reply(x,'Moderation action recorded.');
}
async function handleModal(x){
 needSetup();const [action,id]=x.customId.split(':'),f=n=>x.fields.getTextInputValue(n).trim();
 if(action==='guidedregister')return startDraft(x);
 if(action==='guidededit')return startDraft(x,own(x,id,false));
 if(action==='register')return register(x);
 if(action==='edit')return register(x,own(x,id,false));
 if(action==='partner'){
  const info=await fetchInvite(f('invite'));if(info.guildId===GUILD||d.blacklist[info.guildId])throw Error('This Discord server cannot partner.');
  if(Object.values(d.partnerships).some(v=>v.guildId===info.guildId&&['pending','approved'].includes(v.status)))throw Error('That server already has a partnership request.');
  if(Object.values(d.partnerships).some(v=>v.owner===x.user.id&&now()-v.created<d.config.partnerCooldown*1000))throw Error('Please wait before submitting another partnership request.');
  const p={...info,id:uid(),owner:x.user.id,description:f('description'),status:'pending',termsDecided:false,created:now()};d.partnerships[p.id]=p;store.save();
  let channel;
  try{channel=await openTicket(x.guild,x.user.id,'partnership',p);}catch(e){if(!p.ticketId){delete d.partnerships[p.id];store.save();throw e;}error(e);return reply(x,'Partnership ticket created: <#'+p.ticketChannel+'>. Please send your proof and ping requests there. Staff can review your request.');}
  await send(x.guild,'partnerreview',{embeds:[embed('Partnership ticket • '+info.guildName,'Applicant: <@'+p.owner+'>\nMembers: '+info.members+'\nRequest ID: '+p.id+'\nReview evidence, agree on pings and publish from <#'+channel.id+'>.')] }).catch(error);
  return reply(x,'Partnership ticket opened: <#'+channel.id+'>. Send your ownership proof and requested pings there.');
 }
 if(action==='partnerterms'){
  requireStaff(x,'partnerDecide');const p=d.partnerships[id];if(!p||p.status!=='pending'||p.ticketChannel!==x.channelId||d.tickets[p.ticketId]?.status!=='open')throw Error('Set terms inside the open partnership ticket.');
  agreePartnershipTerms(p,{ourPing:f('ourping'),partnerPing:f('partnerping'),conditions:f('conditions'),proof:f('proof'),staff:x.user.id});store.save();
  await x.channel.send({embeds:[embed('Agreed partnership terms',p.terms+'\n\nOwnership evidence reviewed by staff. Staff can now approve and publish, or revise these terms before posting.')],allowedMentions:{parse:[]}});
  return reply(x,'Terms saved. An administrator or Star Finder staff member can now approve the partnership.');
 }
 if(action==='recruit'){
  const r=own(x,id);if(Object.values(d.jobs).some(v=>v.server===id&&now()-v.created<DAY))throw Error('One recruitment post per SMP per day.');
  const v={id:uid(),server:id,position:f('position'),requirements:f('requirements'),created:now()};d.jobs[v.id]=v;store.save();await send(x.guild,'recruitment',{embeds:[embed(r.name+' • '+v.position,v.requirements+'\n'+r.invite+'\nContact: <@'+r.owner+'>')],components:[row(btn('join:'+id,'Join SMP'))]});return reply(x,'Recruitment listing posted.');
 }
 if(action==='profile'){
  const old=d.profiles[x.user.id];if(old&&now()-old.created<DAY)throw Error('You can update your profile once per day.');
  const p={skills:f('skills'),experience:f('experience'),created:now()};await removePublic(x.guild,'profiles',old?.message);const m=await send(x.guild,'profiles',{embeds:[embed('Staff available • '+x.user.username,p.skills+'\n'+p.experience+'\nContact: <@'+x.user.id+'>')]});p.message=m.id;d.profiles[x.user.id]=p;store.save();return reply(x,'Staff profile published.');
 }
 if(action==='report'){
  record(id);if(Object.values(d.reports).some(v=>v.server===id&&v.user===x.user.id&&v.status==='open'))throw Error('You already have an open report for this SMP.');
  const r={id:uid(),server:id,user:x.user.id,reason:f('reason'),evidence:f('evidence'),status:'open',created:now()};d.reports[r.id]=r;store.save();await send(x.guild,'reports',{embeds:[embed('SMP report • '+r.id,r.reason+'\n'+r.evidence+'\nServer: '+id+'\nReporter: <@'+r.user+'>')],components:[row(btn('reportclose:'+r.id,'Resolve',ButtonStyle.Success))]});return reply(x,'Report privately submitted to staff.');
 }
 if(action==='resolve'){requireStaff(x,'report');const r=d.reports[id];if(!r||r.status!=='open')throw Error('Report already resolved.');r.status='resolved';r.resolution=f('resolution');track(x,'moderation.report');return reply(x,'Report resolved.');}
 throw Error('Unknown form.');
}
async function handleButton(x){
 needSetup();const [action,id]=x.customId.split(':');
 if(action==='panel'){
  if(id==='register')return x.showModal(registration());if(id==='partner')return x.showModal(partnerForm());if(id==='mine')return mine(x);if(id==='find')return browse(x);
  if(id==='invites')return reply(x,{embeds:[embed('Invite statistics',stats(x.user.id))]});if(id==='inviteboard')return reply(x,{embeds:[embed('Invite leaderboard',board(x.guild))]});
  if(id==='booststatus')return boosterStatus(x);if(id==='boostboard'){needBoosterSetup();return reply(x,{embeds:[embed('Star Booster leaderboard',boosterBoard())]});}
 }
 if(action==='admin'){if(!admin(x))throw Error('Administrator permission required.');if(id==='tiers')return reply(x,{embeds:[embed('Advertising tiers',d.config.tiers.map(t=>t.name+' • '+t.min+'–'+(t.max??'∞')+' • '+t.cooldown+'s • <#'+t.channelId+'>').join('\n'))]});
  if(id==='rewards')return reply(x,{embeds:[embed('Invite rewards',d.config.rewards.map(t=>t.count+' → <@&'+t.roleId+'>').join('\n'))]});
  if(id==='pending')return reply(x,{embeds:[embed('Pending registrations',Object.values(d.servers).filter(r=>r.status==='pending').slice(0,25).map(r=>r.name+' • '+r.id+' • '+r.members+' members').join('\n')||'No pending registrations.')]});
  return reply(x,{embeds:[embed('Settings','Approval: '+d.config.reviewRequired+'\nMultiple servers: '+d.config.allowMultiple+'\nMin account age: '+d.config.minAgeDays+' days\nPremium cooldown: '+d.config.premiumCooldown*100+'%\nBooster cooldown: '+d.config.boosterCooldown*100+'%\nWeekly rotation: '+d.config.weeklyFeature+'\n\nPartnership ping rules:\n'+partnershipPingSummary()+'\nUse /config settings or /config partnershipping to edit.')]});
 }
 if(action==='ticket')return createTicket(x,id);
 if(action==='claim'){const t=d.tickets[id];mustTicket(d,x,t);if(!t||t.status!=='open')throw Error('Ticket closed.');if(t.claimed&&t.claimed!==x.user.id)throw Error('Already claimed.');if(t.claimed===x.user.id)return reply(x,'You already claimed this ticket.');t.claimed=x.user.id;track(x,'support.claimed');await x.channel.send('Ticket claimed by <@'+x.user.id+'>.');return reply(x,'Ticket claimed.');}
 if(action==='close')return closeTicket(x,id);
 if(action==='join'){const r=record(id);if(!approved(r))throw Error('This listing is inactive.');r.analytics.clicks++;store.save();return reply(x,'Join **'+r.name+'**: '+r.invite);}
 if(action==='vote')return vote(x,id);
 if(action==='launch'){const l=d.launches[id];if(!l||l.done)throw Error('Launch already ended.');if(l.interested.includes(x.user.id)){l.interested=l.interested.filter(u=>u!==x.user.id);store.save();return reply(x,'Launch reminder removed.');}l.interested.push(x.user.id);store.save();return reply(x,'Launch reminder enabled. Allow server DMs to receive it.');}
 if(action==='giveaway'){const a=d.giveaways[id];if(!a||a.status!=='open'||a.time<=now())throw Error('Giveaway is closed.');if(a.entries.includes(x.user.id)){a.entries=a.entries.filter(u=>u!==x.user.id);store.save();return reply(x,'Entry withdrawn.');}if(inviteStats(d,x.user.id).score<a.invites||a.role&&!x.member.roles.cache.has(a.role)||a.booster&&!await refreshBooster(x.guild,x.user.id))throw Error('You do not meet giveaway requirements.');a.entries.push(x.user.id);store.save();return reply(x,'Giveaway entry recorded.');}
 const access={reportclose:'report',partnerterms:'partnerDecide',boostok:'feature',boostno:'feature',featureok:'feature',featureno:'feature',approve:'adDecide',reject:'adDecide',verifyok:'adDecide',verifyno:'adDecide',partnerok:'partnerDecide',partnerno:'partnerDecide',reviewok:'review',reviewno:'review'};if(!access[action])throw Error('Unknown action.');requireStaff(x,access[action]);
 if(action==='reportclose')return x.showModal(modal('resolve:'+id,'Resolve report',field('resolution','Resolution',TextInputStyle.Paragraph,'',1200)));
 if(action==='partnerterms'){
  const p=d.partnerships[id];if(!p||p.status!=='pending'||p.ticketChannel!==x.channelId||d.tickets[p.ticketId]?.status!=='open')throw Error('Set terms inside the open partnership ticket.');
  return x.showModal(modal('partnerterms:'+id,'Decide partnership terms',field('ourping','Our ping: none / here / everyone / role',TextInputStyle.Short,p.ourPing||partnerPingFor(p.members,d.config.partnerPingRules),12),field('partnerping','Partner’s agreed ping',TextInputStyle.Short,p.partnerPing||'',100),field('conditions','Additional agreed conditions',TextInputStyle.Paragraph,p.conditions||'',500,false),field('proof','Ownership proof reviewed? Type YES',TextInputStyle.Short,'',3)));
 }
 if(action==='boostok'||action==='boostno'){
  const claim=d.boosterClaims[id];if(!claim||claim.status!=='pending')throw Error('Booster reward already reviewed.');
  const r=record(claim.server);
  if(action==='boostok'){
   await refreshBooster(x.guild,claim.owner);const reward=boostMilestones.find(v=>v.key===claim.reward);
   if(!isBooster(claim.owner)||!reward||boosterDays(d,claim.owner)<reward.days||r.owner!==claim.owner||!approved(r)||d.blacklist[r.guildId])throw Error('This member or listing no longer qualifies. Reject the claim or wait until eligible.');
   await feature(x.guild,r,claim.days);claim.status='approved';
  }else claim.status='rejected';
  claim.reviewed=now();claim.reviewer=x.user.id;track(x,'advertising.featureReview');
  if(claim.reward==='monthly'&&d.monthly[claim.key]?.claim===claim.id)d.monthly[claim.key].status=claim.status;
  store.save();await log(x.guild,'Booster reward '+claim.status,'<@'+claim.owner+'> • '+claim.reward+' • '+claim.days+' days');
 }else if(action==='featureok'||action==='featureno'){
  const r=record(id),key=Object.keys(d.monthly).find(k=>k.startsWith('feature:')&&d.monthly[k]?.server===id&&d.monthly[k]?.status==='pending'&&d.monthly[k]?.source!=='booster');
  if(!key)throw Error('Featured request already reviewed.');
  if(action==='featureok'){if(!isPremium(r.owner))throw Error('Premium expired.');await feature(x.guild,r,7);d.monthly[key].status='approved';}else d.monthly[key].status='rejected';track(x,'advertising.featureReview');
 }else if(['approve','reject','verifyok','verifyno'].includes(action)){
  const r=record(id);
  if(action==='approve'||action==='reject'){
   if(r.status!=='pending')throw Error('Registration already reviewed.');if(action==='approve'){if(d.blacklist[r.guildId])throw Error('Server blacklisted.');const info=await fetchInvite(r.invite);if(info.guildId!==r.guildId)throw Error('Invite guild changed.');Object.assign(r,info);r.status='approved';}else r.status='rejected';
  }else{if(!approved(r))throw Error('Registration inactive.');if(action==='verifyok')r.verified=true;}
  track(x,'advertising.'+action);await reconcile(x.guild,r.owner);await log(x.guild,'Registration decision',r.name+' • '+action+' • '+x.user.id);
  const m=await member(x.guild,r.owner);await m?.send('Star Finder: '+r.name+' • '+action+(approved(r)?' • '+rank(r)?.name+' rank. Use /bump.':'')).catch(()=>{});
 }else if(action==='partnerok'||action==='partnerno'){
  const p=d.partnerships[id],problem=partnershipReviewProblem(p,d.tickets[p?.ticketId],x.channelId,action==='partnerok');if(problem)throw Error(problem);
  if(action==='partnerok'){if(d.blacklist[p.guildId])throw Error('Server blacklisted.');const info=await fetchInvite(p.invite);if(info.guildId!==p.guildId)throw Error('Invite guild changed.');Object.assign(p,info);const m=await publishPartner(x.guild,p);p.message=m.id;p.status='approved';}else p.status='rejected';track(x,'partnership.'+action);await reconcile(x.guild,p.owner).catch(error);
  if(p.ticketChannel){
   await x.channel.send({embeds:[embed(action==='partnerok'?'Partnership approved':'Partnership rejected',action==='partnerok'?'Your partnership ad has been published in <#'+d.config.channels.partners+'> with the agreed ping. You can close this ticket when ready.':'Staff have rejected this request. Discuss the decision here if needed, or close the ticket.') ]}).catch(error);
   await x.message.edit({components:[row(btn('claim:'+p.ticketId,'Claim',ButtonStyle.Secondary),btn('close:'+p.ticketId,'Close ticket',ButtonStyle.Danger))]}).catch(error);
   return reply(x,'Partnership decision saved.');
  }
 }else if(action==='reviewok'||action==='reviewno'){
  const v=d.reviews[id];if(!v||v.status!=='pending')throw Error('Review already moderated.');
  if(action==='reviewok'){const r=record(v.server);if(!approved(r))throw Error('Server is not active.');const m=await send(x.guild,'reviews',{embeds:[embed('Review • '+r.name,'★'.repeat(v.stars)+'\n'+v.text+'\nFrom <@'+v.user+'> • Review ID '+v.id)]});v.message=m.id;v.status='approved';}else v.status='rejected';track(x,'advertising.review');
 }else throw Error('Unknown action.');
 await x.message.edit({components:[]}).catch(error);return reply(x,'Decision saved.');
}
async function refreshSnapshot(g){
 const list=await g.invites.fetch({cache:false});
 const next=Object.fromEntries(list.map(i=>[i.code,{uses:i.uses||0,inviter:i.inviterId||i.inviter?.id||null}]));
 d.inviteSnapshot=next;store.save();return next;
}
async function joined(m){
 if(!d.config.setupAt||m.user.bot)return;
 const before=d.inviteSnapshot;
 let after;try{after=await refreshSnapshot(m.guild);}catch(e){await log(m.guild,'Invite tracking unavailable','Could not fetch invites for '+m.id);throw e;}
 const prior=d.invites[m.id];
 if(prior){prior.active=true;store.save();if(prior.inviter)await syncRewards(m.guild,prior.inviter);}
 else {
  const inviter=inferInviter(before,after);
  const valid=!!inviter&&inviter!==m.id&&now()-m.user.createdTimestamp>=d.config.minAgeDays*DAY;
  d.invites[m.id]={member:m.id,inviter,valid,active:true,joined:now(),reason:!inviter?'unattributed':valid?'valid':'account age or self-invite'};store.save();
  if(inviter)await syncRewards(m.guild,inviter);
  await log(m.guild,'Invite tracked','<@'+m.id+'> • '+(inviter?'<@'+inviter+'>':'Unknown invite')+' • '+d.invites[m.id].reason);
 }
 if(d.activity[m.id]){d.activity[m.id].active=true;store.save();}await reconcile(m.guild,m.id);await syncRewards(m.guild,m.id);if(boosterReady())await syncBoosterMember(m,true);
}
async function left(m){
 if(d.activity[m.id]){d.activity[m.id].active=false;store.save();}
 if(updateBooster(d,m.id,null).changed){store.save();await log(m.guild,'Boost ended','<@'+m.id+'> left Star Finder.');}
 const r=d.invites[m.id];if(r&&r.active){r.active=false;r.left=now();store.save();if(r.inviter)await syncRewards(m.guild,r.inviter);}
 for(const p of Object.values(d.partnerships).filter(v=>v.owner===m.id&&v.status==='approved')){p.status='ended';store.save();await removePublic(m.guild,'partners',p.message);await log(m.guild,'Partnership ended','Representative left Star Finder • '+p.id);}
 for(const r of owned(d,m.id)){r.status='suspended';r.suspension='Advertiser left Star Finder.';store.save();await cleanAds(m.guild,r).catch(error);}
}
async function manualPost(m,edited=false){
 if(m.author.bot||!m.guild||m.guild.id!==GUILD||!d.config.setupAt)return;
 const t=d.config.tiers.find(t=>t.channelId===m.channelId),premium=m.channelId===d.config.channels.premiumads,boosterChannel=['boosterads','boosterpartners'].find(k=>d.config.channels[k]===m.channelId);
 const ticket=Object.values(d.tickets).find(v=>v.channel===m.channelId&&v.status==='open');
 if(ticket){ticket.last=now();ticket.reminded=false;store.save();}
 if(!t&&!premium&&!boosterChannel){if(!edited&&!ticket)await earnXp(m);return;}
 if(boosterReady()){try{await refreshBooster(m.guild,m.author.id);}catch(e){error(e);await m.delete().catch(error);await m.author.send('Could not verify promotion eligibility. Try again shortly.').catch(()=>{});return;}}
 // Only allow registered server promotions containing their own registered invite.
 const candidates=owned(d,m.author.id).filter(r=>!d.blacklist[r.guildId]&&(premium?isPremium(r.owner):boosterChannel?(isBooster(r.owner)&&(boosterChannel!=='boosterpartners'||hasBoosterPartnership(r))):rank(r)?.name===t.name));
 const links=[...m.content.matchAll(/(?:https?:\/\/)?(?:www\.)?(?:discord\.gg\/|discord(?:app)?\.com\/invite\/)([\w-]+)/gi)].map(v=>v[1]);
 const r=candidates.find(v=>links.includes(v.code)),wait=r?adWait(d,r.owner,rank(r),isPremium(r.owner)):0;
 if(!r||(!edited&&wait)||links.some(code=>code!==r?.code)){
  await m.delete().catch(error);await m.author.send(!r?'Star Finder: post an approved server’s exact registered Discord invite in its correct advertising channel.':wait?'Star Finder: you can advertise again '+timestamp(now()+wait)+'.':'Star Finder: only the registered invite is allowed in your advertisement.').catch(()=>{});return;
 }
 if(!edited){(r.adMessages??=[]).push({channel:m.channelId,id:m.id,time:now()});d.lastAds[m.author.id]=now();r.analytics.posts++;r.analytics.lastPost=now();store.save();}
}
async function cleanAds(g,r){
 const keep=[];for(const a of r.adMessages||[]){
  const correct=a.channel===rank(r)?.channelId||(a.channel===d.config.channels.premiumads&&isPremium(r.owner))||(a.channel===d.config.channels.boosterads&&isBooster(r.owner))||(a.channel===d.config.channels.boosterpartners&&isBooster(r.owner)&&hasBoosterPartnership(r));
  if(approved(r)&&correct&&now()-a.time<d.config.adLifetimeDays*DAY){keep.push(a);continue;}
  try{const channel=await g.channels.fetch(a.channel);if(channel?.isTextBased())await channel.messages.delete(a.id);}
  catch(e){if(![10003,10008].includes(e.code)){keep.push(a);error(e);}}
 }
 r.adMessages=keep;store.save();
}
async function hourly(g){
 await syncBoosterRoster(g).catch(error);
 for(const r of Object.values(d.servers).filter(approved)){
  try{
   const old=rank(r)?.name,info=await fetchInvite(r.invite);
   if(info.guildId!==r.guildId)throw Error('Invite resolves to a different server.');
   Object.assign(r,info);r.analytics.history.push({time:now(),members:r.members});r.analytics.history=r.analytics.history.slice(-720);r.invalid=0;store.save();
   const next=rank(r)?.name;if(old!==next){await reconcile(g,r.owner);await log(g,'Automatic rank change',r.name+' • '+old+' → '+next+' • '+r.members+' reported members');}
  }catch(e){
   // Do not suspend on transport outages, rate limits, or transient API errors.
   if(/invalid or expired|different server/.test(e.message)){r.invalid=(r.invalid||0)+1;if(r.invalid>=3){r.status='suspended';r.suspension='Invalid invite (three checks).';store.save();await reconcile(g,r.owner);await log(g,'Invite invalid • suspension',r.name+' • '+r.id);}store.save();}else error(e);
  }
 }
 for(const p of Object.values(d.partnerships).filter(v=>v.status==='approved')){
  try{const info=await fetchInvite(p.invite);if(info.guildId!==p.guildId)throw Error('different server');Object.assign(p,info);p.invalid=0;store.save();}
  catch(e){if(/invalid or expired|different server/.test(e.message)){p.invalid=(p.invalid||0)+1;if(p.invalid>=3){p.status='ended';await removePublic(g,'partners',p.message);await log(g,'Partnership expired',p.guildName+' • '+p.id);}store.save();}else error(e);}
 }
 for(const u of new Set([...Object.values(d.servers).map(r=>r.owner),...Object.keys(d.premium),...Object.values(d.partnerships).map(p=>p.owner),...Object.keys(d.activity)])){try{await reconcile(g,u);}catch(e){error(e);}}
 for(const r of Object.values(d.servers))await cleanAds(g,r).catch(error);
 // Reconcile known invitees after downtime so old departed members stop counting.
 const inviteUsers=new Set();for(const r of Object.values(d.invites)){if(r.inviter)inviteUsers.add(r.inviter);try{const m=await member(g,r.member);if(r.active!==!!m){r.active=!!m;store.save();}}catch(e){error(e);}}
 for(const u of new Set([...inviteUsers,...Object.keys(d.bonus)]))await syncRewards(g,u).catch(error);
}
async function premiumAccess(g,user){
 const m=await g.members.fetch({user,force:true}).catch(e=>{if(e.code===10007)return null;throw e;});
 return !!(m&&d.config.roles.premium&&m.roles.cache.has(d.config.roles.premium));
}
async function premiumInteraction(x){
 if(x.channelId!==d.config.channels.premiumad||!await premiumAccess(x.guild,x.user.id))throw Error('The Premium role is required.');
 const user=x.user.id,action=x.customId.split(':')[1],old=d.premiumAuto[user];
 if(action==='register')return x.showModal(modal('premiumauto:save','Register Premium SMP',field('invite','Permanent Discord invite',TextInputStyle.Short,old?.invite,150),field('description','SMP advertisement',TextInputStyle.Paragraph,old?.description,1800),field('details','Minecraft version, type and edition',TextInputStyle.Short,old?.details,100,false)));
 if(action==='stop'){delete d.premiumAuto[user];store.save();return reply(x,'Automatic advertising stopped.');}
 if(action==='status')return reply(x,old?'Registered: '+old.guildName+' • '+old.invite+' • Next attempt '+timestamp(old.next):'No automatic advertisement registered.');
 if(action!=='save'||!x.isModalSubmit())throw Error('Unknown action.');
 const info=await fetchInvite(x.fields.getTextInputValue('invite'));
 if(info.guildId===GUILD||d.blacklist[info.guildId])throw Error('This server cannot be advertised.');
 if(Object.values(d.premiumAuto).some(a=>a.owner!==user&&a.guildId===info.guildId))throw Error('This SMP already has a Premium advertisement.');
 if(Object.values(d.servers).some(r=>r.guildId===info.guildId&&(r.owner!==user||['suspended','rejected','removed'].includes(r.status))))throw Error('This SMP is restricted or registered to another owner.');
 d.premiumAuto[user]={...info,owner:user,description:x.fields.getTextInputValue('description').trim(),details:x.fields.getTextInputValue('details').trim(),next:Math.max(now(),old?.next||0)};store.save();
 return reply(x,'Premium advertisement saved. First eligible post '+timestamp(d.premiumAuto[user].next)+'.');
}
async function premiumTick(g){
 for(const [user,a] of Object.entries(d.premiumAuto)){
  if(a.next>now())continue;
  try{
   if(!await premiumAccess(g,user)){delete d.premiumAuto[user];store.save();continue;}
   if(d.blacklist[a.guildId]||Object.values(d.servers).some(r=>r.guildId===a.guildId&&(r.owner!==user||['suspended','rejected','removed'].includes(r.status)))){delete d.premiumAuto[user];store.save();continue;}
   const info=await fetchInvite(a.invite);if(info.guildId!==a.guildId)throw Error('Invite resolves to a different server.');
   const e=embed('💎 Premium SMP • '+cut(info.guildName,200),a.description||'Discover this SMP.').addFields({name:'Discord',value:info.invite},{name:'Members',value:String(info.members),inline:true});if(a.details)e.addFields({name:'Minecraft details',value:a.details});if(info.guildIcon)e.setThumbnail(info.guildIcon);
   await send(g,'premiumads',{embeds:[e],allowedMentions:{parse:[],users:[],roles:[],repliedUser:false}});
   a.next=now()+HOUR;store.save();
  }catch(e){a.next=now()+HOUR;store.save();error(e);}
 }
}
async function tick(g){
 if(!d.config.setupAt)return;const t=now();
 for(const [user,end] of Object.entries(d.premium)){if(end>0&&end<=t){d.premium[user]=0;store.save();await reconcile(g,user).catch(error);}}
 await premiumTick(g);
 for(const [id,a] of Object.entries(d.scheduled)){
  if(!a.done&&a.time<=t){try{await publishAd(g,record(a.server),{scheduled:true});a.done=true;a.result='posted';}catch(e){if(/cooldown/i.test(e.message)&&t-a.time<DAY)continue;a.done=true;a.result=e.message;await log(g,'Scheduled ad failed',a.server+' • '+e.message);}store.save();}
 }
 for(const f of Object.values(d.features)){if(!f.done&&f.expires<=t){await removePublic(g,'featured',f.message);f.done=true;store.save();const r=d.servers[f.server];if(r)await reconcile(g,r.owner).catch(error);}}
 for(const a of Object.values(d.giveaways)){if(a.status==='open'&&a.time<=t)await finishGiveaway(g,a).catch(error);}
 for(const l of Object.values(d.launches)){if(!l.done&&l.time<=t){
  const r=d.servers[l.server];l.done=true;store.save();
  if(approved(r)){
   const channel=await ch(g,'launches');const m=await channel?.messages.fetch(l.message).catch(()=>null);if(m)await m.edit({embeds:[embed('Recently launched • '+r.name,'Now open! '+r.invite)],components:[row(btn('join:'+r.id,'Join SMP'))]});
   await sendNotified(g,'launches','pingLaunches',{embeds:[embed('SMP launch • '+r.name,'The server has launched! '+r.invite)]}).catch(error);
   for(const u of l.interested){const m=await member(g,u).catch(()=>null);await m?.send('Star Finder launch reminder: '+r.name+' has launched! '+r.invite).catch(()=>{});}
  }
 }}
 for(const a of Object.values(d.tickets)){if(a.status==='open'&&!a.reminded&&t-a.last>d.config.ticketIdleHours*HOUR){const channel=await g.channels.fetch(a.channel).catch(()=>null);if(channel){await channel.send('This ticket has been inactive. Please reply if you still need help, or use Close Ticket.').catch(error);a.reminded=true;store.save();}}}
 const month=new Date(t).toISOString().slice(0,7);
 if(d.monthly.current&&d.monthly.current!==month){
  const prev=d.monthly.current,top=Object.values(d.servers).filter(approved).sort((a,b)=>voteCount(d,b.id,prev)-voteCount(d,a.id,prev))[0];
  if(top&&voteCount(d,top.id,prev)>0){await feature(g,top,7).catch(error);await send(g,'votes',{embeds:[embed('Monthly winner • '+top.name,prev+' • '+voteCount(d,top.id,prev)+' votes\nAward: seven days featured advertising.')] }).catch(error);}
 }
 d.monthly.current=month;
 if(!d.monthly.lastBoards||t-d.monthly.lastBoards>=HOUR){
  // Separate leaderboard panel keys to preserve the invite reward instructions.
  const inviteChannel=await ch(g,'inviteboard');if(inviteChannel){
   const old=d.panels.inviteRanking&&await inviteChannel.messages.fetch(d.panels.inviteRanking).catch(()=>null),payload={embeds:[embed('Top inviters',board(g))]};
   if(old)await old.edit(payload);else d.panels.inviteRanking=(await inviteChannel.send(payload)).id;
  }
  await panel(g,store,'votes',{embeds:[embed('Monthly SMP leaderboard • '+month,voteBoard(month))]});
  if(d.config.staffInstalledAt)await panel(g,store,'activityboard',{embeds:[embed('Activity leaderboard',activityBoard()+'\n\nUse /rank to view your level.')]});d.monthly.lastBoards=t;store.save();
 }
 if(d.config.weeklyFeature&&(!d.monthly.lastWeek||t-d.monthly.lastWeek>=7*DAY)){
  const active=Object.values(d.servers).filter(approved);if(active.length){const r=active[randomInt(active.length)];await feature(g,r,7).catch(error);}d.monthly.lastWeek=t;store.save();
 }
 store.save();
}

client.once('ready',async()=>{
 try{
  const g=getGuild();if(!g)throw Error('Bot is not in the configured GUILD_ID.');
  await g.commands.set([...commands,applicationCommand,scoutCommand]);console.log('Star Finder v1.7.0 online in '+g.name+'; '+commands.length+' guild commands registered.');
  if(d.config.setupAt)await refreshSnapshot(g).catch(error);
  await serial(async()=>{await syncBoosterRoster(g).catch(error);await tick(g);}).catch(error);
  setInterval(()=>serial(()=>tick(g)).catch(error),60000).unref();
  setInterval(()=>serial(()=>hourly(g)).catch(error),HOUR).unref();
  setInterval(()=>serial(()=>scoutTick(g,store)).catch(error),60000).unref();
 }catch(e){error(e);process.exitCode=1;client.destroy();}
});
client.on('interactionCreate',async x=>{
 if(x.guildId!==GUILD||(!x.isChatInputCommand()&&!x.isButton()&&!x.isModalSubmit()&&!x.isStringSelectMenu()))return;
 if((x.isChatInputCommand()&&x.commandName==='scout')||x.customId?.startsWith('scout:')){try{await serial(()=>scoutInteraction(x,store));}catch(e){error(e);await reply(x,cut(e.message,1800)).catch(error);}return;}
 if((x.isChatInputCommand()&&x.commandName==='applications')||x.customId?.startsWith('sfapp:')){try{if(x.isStringSelectMenu())await applicationInteraction(x,store);else await serial(()=>applicationInteraction(x,store));}catch(e){error(e);try{await reply(x,cut(e.message,1800));}catch(err){error(err);}}return;}
 if(x.customId?.startsWith('premiumauto:')){try{if(x.isButton()&&x.customId==='premiumauto:register')await premiumInteraction(x);else{await x.deferReply({ephemeral:true});await serial(()=>premiumInteraction(x));}}catch(e){error(e);await reply(x,cut(e.message,1800)).catch(error);}return;}
 if(x.customId?.startsWith('smpwiz:')){try{await serial(()=>wizard(x));}catch(e){error(e);try{await reply(x,cut(e.message,1800));}catch(err){error(err);}}return;}
 const opensModal=x.isChatInputCommand()&&pendingModal.has(x.commandName)||x.isButton()&&['panel:register','panel:partner'].includes(x.customId)||x.isButton()&&['reportclose:','partnerterms:'].some(prefix=>x.customId.startsWith(prefix));
 try{
  if(!opensModal)await x.deferReply({ephemeral:true});
  const fn=()=>x.isChatInputCommand()?handleCommand(x):x.isButton()?handleButton(x):x.isStringSelectMenu()?(needRoles(),selfRoles(x,d,helpers)):handleModal(x);
  if(opensModal)await fn();else await serial(fn);
 }catch(e){error(e);try{await reply(x,cut(e?.message||'Something went wrong. Check bot logs.',1800));}catch(err){error(err);}}
});
client.on('guildMemberAdd',m=>{if(m.guild.id===GUILD)serial(()=>joined(m)).catch(error);});
client.on('guildMemberUpdate',(oldMember,newMember)=>{
 if(newMember.guild.id!==GUILD||!boosterReady())return;
 const changedBoost=oldMember.premiumSinceTimestamp!==newMember.premiumSinceTimestamp;
 const changedRole=boosterRoleKeys.some(k=>{const id=d.config.roles[k];return id&&oldMember.roles.cache.has(id)!==newMember.roles.cache.has(id);});
 const changedRecognition=[...ACTIVITY_ROLES,...SPECIAL_ROLES.filter(r=>r.automatic)].some(r=>{const id=roleId(d,r.key);return id&&oldMember.roles.cache.has(id)!==newMember.roles.cache.has(id);});
 if(changedBoost||changedRole)serial(()=>syncBoosterMember(newMember,changedBoost)).catch(error);else if(changedRecognition)serial(()=>reconcile(newMember.guild,newMember.id,newMember)).catch(error);
});
client.on('guildMemberRemove',m=>{if(m.guild.id===GUILD)serial(()=>left(m)).catch(error);});
client.on('inviteCreate',i=>{if(i.guild?.id===GUILD&&d.config.setupAt)serial(()=>refreshSnapshot(i.guild)).catch(error);});
client.on('inviteDelete',i=>{if(i.guild?.id===GUILD&&d.config.setupAt)serial(()=>refreshSnapshot(i.guild)).catch(error);});
client.on('messageCreate',m=>{if(m.guild?.id===GUILD&&!m.author.bot)serial(()=>manualPost(m)).catch(error);});
client.on('messageUpdate',(_,m)=>{if(m.guild?.id===GUILD&&m.author&&!m.author.bot)serial(()=>manualPost(m,true)).catch(error);});
client.on('error',error);
process.on('unhandledRejection',error);
client.login(TOKEN).catch(e=>{error(e);process.exitCode=1;});

