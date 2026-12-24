import {ChannelType, PermissionFlagsBits as P, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, OverwriteType, StringSelectMenuBuilder} from 'discord.js';
import {slug} from './core.js';
import {themes,categoryName,channelName,categoryAliases,channelAliases} from './theme.js';
import {ROLE_CATALOG,SELF_ROLES,roleScopeIds,ticketScope} from './roles.js';
export const PURPLE=0x9b72ff;
export const embed=(title,description)=>new EmbedBuilder().setColor(PURPLE).setTitle(title).setDescription(description).setFooter({text:'Star Finder • by 5stars4suko'});
export const row=(...buttons)=>new ActionRowBuilder().addComponents(...buttons);
export const btn=(id,label,style=ButtonStyle.Primary)=>new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style);
const systemRoles={staff:['Star Finder Staff',0xfecb73],premium:['Star Finder Premium',0xc481ff],verified:['Verified SMP Owner',0x72ebae],advertiser:['SMP Advertiser',0x8ca7ff],booster:['Star Booster',0xff73c4],loyalbooster:['Loyal Booster',0xd18cff],legendarybooster:['Legendary Booster',0xff9fec]};
const groups=[
 ['START HERE',[['welcome','welcome','read'],['rules','rules','read'],['announcements','announcements','notification'],['rolepanel','choose-your-roles','read'],['register','register-your-smp','read'],['support','support','read']]],
 ['COMMUNITY',[['general','general','write'],['search','find-an-smp','read'],['featured','featured-servers','notification'],['launches','upcoming-smps','notification'],['votes','smp-leaderboard','read'],['reviews','server-reviews','read'],['activityboard','activity-leaderboard','read']]],
 ['PARTNERS & RECRUITMENT',[['partnerrequests','partnership-requests','read'],['partners','partnerships','partnerfeed'],['recruitment','staff-recruitment','read'],['profiles','staff-profiles','read']]],
 ['REWARDS & PREMIUM',[['giveaways','giveaways','notification'],['inviteboard','invite-leaderboard','read'],['premium','premium-info','read'],['premiumad','premium-ad','premiumprivate'],['premiumads','premium-advertising','read']]],
 ['STAR BOOSTERS',[['boosterperks','booster-perks','read'],['boosterlounge','booster-lounge','boosterprivate'],['boosterads','booster-advertising','booster'],['boosterpartners','booster-partnerships','booster'],['boostergiveaways','booster-giveaways','read']]],
 ['STAR FINDER STAFF',[['approvals','registration-approvals','staff:advertising'],['partnerreview','partnership-approvals','staff:partnership'],['reviewqueue','review-approvals','staff:review'],['reports','server-reports','staff:moderation'],['logs','bot-logs','staff:management'],['transcripts','ticket-transcripts','staff:premium'],['modlogs','moderation-logs','staff:moderation']]],
 ['STAFF DEPARTMENTS',[['staffchat','staff-chat','staff:all'],['managementchat','management-chat','staff:management'],['partnershipchat','partnership-team','staff:partnership'],['advertisingchat','advertising-team','staff:advertising'],['moderationchat','moderation-team','staff:moderation'],['communitychat','community-team','staff:community'],['supportchat','support-team','staff:support'],['partnertranscripts','partnership-transcripts','staff:partnership'],['adtranscripts','advertising-transcripts','staff:advertising'],['modtranscripts','moderation-transcripts','staff:moderation'],['supporttranscripts','support-transcripts','staff:support']]]
];
const isStaffMode=mode=>mode==='staff'||(typeof mode==='string'&&mode.startsWith('staff:'));
const privateMode=mode=>isStaffMode(mode)||mode==='boosterprivate'||mode==='premiumprivate';
const validModes=new Set(['read','write','notification','partnerfeed','premium','premiumprivate','booster','boosterprivate','staff','staff:all','staff:advertising','staff:partnership','staff:review','staff:moderation','staff:management','staff:premium','staff:community','staff:support']);
function assertMode(mode,resource){
 if(!validModes.has(mode))throw Error('Invalid setup permission mode for '+resource+': '+String(mode)+'. No permissions were changed for this resource.');
}
const everyone=(guild,mode)=>({id:guild.id,type:OverwriteType.Role,allow:privateMode(mode)?[]:[P.ViewChannel],deny:privateMode(mode)?[P.ViewChannel]:mode==='write'?[]:[P.SendMessages]});
const bot=(guild)=>({id:guild.client.user.id,type:OverwriteType.Member,allow:[P.ViewChannel,P.SendMessages,P.ReadMessageHistory,P.EmbedLinks,P.AttachFiles,P.ManageMessages,P.ManageChannels]});
const allowRole=(id)=>({id,type:OverwriteType.Role,allow:[P.ViewChannel,P.SendMessages,P.ReadMessageHistory,P.EmbedLinks,P.AttachFiles]});
export function unsafeRole(r){return r.permissions.any([P.Administrator,P.ManageGuild,P.ManageRoles,P.ManageChannels,P.ManageMessages,P.ManageWebhooks,P.KickMembers,P.BanMembers,P.ModerateMembers,P.MentionEveryone]);}
function access(guild,d,mode,tier,existingChannel=null){
 assertMode(mode,existingChannel?.name||'channel');
 const arr=[everyone(guild,mode),bot(guild)];
 if(isStaffMode(mode))for(const id of roleScopeIds(d,mode.split(':')[1]||'all'))arr.push(allowRole(id));
 if(mode==='premiumprivate')arr.push({id:d.config.roles.premium,type:OverwriteType.Role,allow:[P.ViewChannel,P.ReadMessageHistory],deny:[P.SendMessages]});
 if(mode==='premium')arr.push(allowRole(d.config.roles.premium));
 if(mode==='booster'||mode==='boosterprivate')arr.push(allowRole(d.config.roles.booster));
 if(mode==='boosterprivate')for(const id of roleScopeIds(d,'all'))arr.push(allowRole(id));
 // Preserve a channel-only mention grant on reruns without granting it server-wide.
 if(['partnerfeed','notification'].includes(mode)&&(guild.members.me?.permissions.has(P.MentionEveryone)||existingChannel?.permissionsFor(guild.members.me)?.has(P.MentionEveryone)))arr[1].allow.push(P.MentionEveryone);
 if(tier)arr.push(allowRole(tier.roleId));
 return arr;
}
export function ticketOverwrites(g,d,owner,category){
 const arr=[everyone(g,'staff'),bot(g),{id:owner,type:OverwriteType.Member,allow:[P.ViewChannel,P.SendMessages,P.ReadMessageHistory,P.AttachFiles]}];
 for(const id of roleScopeIds(d,ticketScope(category)))arr.push(allowRole(id));
 return arr;
}
export function roleMenuPayload(d){
 const components=Object.entries(SELF_ROLES).map(([key,items])=>row(new StringSelectMenuBuilder().setCustomId('roles:'+key).setPlaceholder(key==='notifications'?'Choose notification roles':'Choose Minecraft interests').setMinValues(0).setMaxValues(items.length).addOptions(items.map(r=>({label:r.name,value:r.key})))));
 return {embeds:[embed('Choose Your Roles','Select all the roles you want in each menu. Submitting a menu replaces your selections for that category only. Clear the selection to remove its roles.')],components};
}
async function catalogRole(guild,store,r){
 const d=store.data,ids=d.config.catalogRoles;let role=guild.roles.cache.get(ids[r.key]);
 const used=new Set([...Object.values(d.config.roles),...d.config.tiers.map(t=>t.roleId),...d.config.rewards.map(t=>t.roleId),...Object.entries(ids).filter(([key])=>key!==r.key).map(([,id])=>id)]);
 if(role&&used.has(role.id))throw Error('Conflicting managed role ID: '+r.name);
 if(!role){
  // Do not silently give an unrelated, pre-existing role new staff privileges.
  const name=guild.roles.cache.some(x=>x.name===r.name)?'SF | '+r.name:r.name;
  role=await guild.roles.create({name,color:r.color,permissions:[],mentionable:false,hoist:!!r.department,reason:'Star Finder role catalog'});
 }
 if(!role.editable)throw Error('Move the bot above '+role.name+' and rerun /setup.');
 if(!r.department&&unsafeRole(role))throw Error('Remove privileged permissions from '+role.name+' before allowing automated role assignment.');
 ids[r.key]=role.id;store.save();
}
async function role(guild,store,key,name,color,config){
 let r=guild.roles.cache.get(config[key]);
 if(!r)r=guild.roles.cache.find(x=>x.name===name&&!x.managed&&x.id!==guild.id);
 if(!r)r=await guild.roles.create({name,color,mentionable:false,permissions:[],reason:'Star Finder setup'});
 if(!r.editable)throw Error('Move the bot role above '+r.name+' and run /setup again.');
 if(key!=='staff'&&unsafeRole(r))throw Error('Role '+r.name+' has moderation or mass-mention permissions. Remove those permissions or assign a dedicated safe role in /config.');
 config[key]=r.id;store.save();return r;
}
async function category(guild,store,name,mode){
 assertMode(mode,'category '+name);
 const d=store.data,key='category:'+slug(name),display=categoryName(name,d.config.channelTheme);let ch=guild.channels.cache.get(d.config.channels[key]);
 if(!ch)ch=guild.channels.cache.find(x=>x.type===ChannelType.GuildCategory&&x.name===display)||guild.channels.cache.find(x=>x.type===ChannelType.GuildCategory&&categoryAliases(name).includes(x.name));
 if(!ch)ch=await guild.channels.create({name:display,type:ChannelType.GuildCategory,permissionOverwrites:access(guild,d,mode),reason:'Star Finder setup'});
 else {
  if(ch.type!==ChannelType.GuildCategory)throw Error(name+' is not a category.');
  if(privateMode(mode))await ch.permissionOverwrites.set(access(guild,d,mode,null,ch),'Star Finder private category access');
  if(ch.name!==display)await ch.setName(display,'Star Finder channel theme');
 }
 d.config.channels[key]=ch.id;store.save();return ch;
}
async function channel(guild,store,parent,key,name,mode,tier){
 assertMode(mode,'channel '+name);
 const d=store.data,display=channelName(key,name,d.config.channelTheme,!!tier);let ch=guild.channels.cache.get(tier?.channelId||d.config.channels[key]);
 if(!ch)ch=guild.channels.cache.find(x=>x.type===ChannelType.GuildText&&x.name===display&&x.parentId===parent.id)||guild.channels.cache.find(x=>x.type===ChannelType.GuildText&&channelAliases(key,name,!!tier).includes(x.name)&&x.parentId===parent.id);
 // Only change the dedicated channel itself: never purge or move unrelated channels.
 if(!ch)ch=await guild.channels.create({name:display,type:ChannelType.GuildText,parent:parent.id,permissionOverwrites:access(guild,d,mode,tier),reason:'Star Finder setup'});
 else {if(ch.type!==ChannelType.GuildText)throw Error(name+' is not a standard text channel.'); await ch.permissionOverwrites.set(access(guild,d,mode,tier,ch),'Star Finder managed channel setup');if(ch.name!==display)await ch.setName(display,'Star Finder channel theme');}
 if(tier)tier.channelId=ch.id;else d.config.channels[key]=ch.id;
 store.save();return ch;
}
export async function panel(guild,store,key,payload){
 const d=store.data,ch=guild.channels.cache.get(d.config.channels[key]);
 if(!ch)return;
 const prior=d.panels[key]&&await ch.messages.fetch(d.panels[key]).catch(()=>null);
 if(prior)await prior.edit(payload);else {const m=await ch.send(payload);d.panels[key]=m.id;store.save();}
}
export async function setup(guild,store,update){
 const d=store.data,me=await guild.members.fetchMe();
 for(const p of [P.ManageRoles,P.ManageChannels,P.ManageGuild,P.ManageMessages,P.ViewChannel,P.SendMessages,P.ReadMessageHistory,P.EmbedLinks,P.AttachFiles]){
  if(!me.permissions.has(p))throw Error('Missing required bot permissions. Re-invite using the README permissions and try again.');
 }
 await guild.roles.fetch();await guild.channels.fetch();
 await update('Creating system and advertising roles…');
 for(const [key,[name,color]] of Object.entries(systemRoles))await role(guild,store,key,name,color,d.config.roles);
 for(const t of d.config.tiers)await role(guild,store,'roleId',t.name+' Advertiser',t.color,t);
 for(const r of d.config.rewards)await role(guild,store,'roleId',r.name,0x9674ef,r);
 await update('Creating staff, activity, recognition and self-assignable roles...');
 for(const r of ROLE_CATALOG)await catalogRole(guild,store,r);
 await guild.roles.fetch();
 // Never reorder roles during setup. Discord inserts new roles near the bottom;
 // existing roles retain their relative order, including custom staff ranks.
 d.config.staffHierarchyWarning=null;
 store.save();
 await update('Creating community, recruitment, support and staff channels…');
 for(const [name,list] of groups){
  const cat=await category(guild,store,name,name==='STAR FINDER STAFF'||name==='STAFF DEPARTMENTS'?'staff:all':'write');
  for(const [key,chname,mode] of list)await channel(guild,store,cat,key,chname,mode);
 }
 const adcat=await category(guild,store,'RANKED ADVERTISING','read');
 for(const t of d.config.tiers)await channel(guild,store,adcat,slug(t.name),slug(t.name)+'-advertising','read',t);
 await category(guild,store,'SUPPORT TICKETS','staff:all');
 d.config.ticketMigrationWarnings=0;
 for(const t of Object.values(d.tickets).filter(t=>t.status==='open')){
  try{const existing=await guild.channels.fetch(t.channel);if(existing?.type===ChannelType.GuildText)await existing.permissionOverwrites.set(ticketOverwrites(guild,d,t.owner,t.category),'Star Finder department ticket permissions');}
  catch(e){console.error('Ticket migration',t.id,e.message);d.config.ticketMigrationWarnings++;}
 }
 await update('Publishing interactive panels and instructions…');
 await panel(guild,store,'welcome',{embeds:[embed('Welcome to Star Finder','Discover your next Minecraft SMP, promote your server, recruit staff, and build partnerships.\n\nRegister in <#'+d.config.channels.register+'> or use /find to browse.') ]});
 await panel(guild,store,'rolepanel',roleMenuPayload(d));
 await panel(guild,store,'activityboard',{embeds:[embed('Activity levels','Earn XP by chatting in enabled community channels. Spam, repeated messages, tickets, and advertisements do not earn XP. Use /rank or /levelleaderboard to check progress.')]});
 await panel(guild,store,'rules',{embeds:[embed('Community rules','• Respect all members. No slurs, harassment, NSFW or harmful links.\n• Advertise only in your assigned rank channel. No unsolicited DMs or spam.\n• Do not fake member counts, reviews, invites or giveaways.\n• Use accurate server information and follow Discord’s Terms.\n• Staff may remove listings that violate these rules.') ]});
 await panel(guild,store,'register',{embeds:[embed('Register your SMP','Enter your Discord invite and optional description, then choose answers from dropdown menus. Preview and submit your server for approval. Star Finder checks the Discord invite’s reported member count and assigns an advertising rank.\n\n'+d.config.tiers.map(t=>'**'+t.name+'** • '+t.min.toLocaleString()+'–'+(t.max?.toLocaleString()??'∞')).join('\n'))],components:[row(btn('panel:register','Register SMP'),btn('panel:mine','My servers',ButtonStyle.Secondary))]});
 await panel(guild,store,'premiumad',{embeds:[embed('Premium automatic advertising','Register your SMP separately for automatic advertising every hour without pings. Register again to replace your listing, or stop advertising at any time.')],components:[row(btn('premiumauto:register','Register SMP'),btn('premiumauto:status','My advertisement',ButtonStyle.Secondary),btn('premiumauto:stop','Stop advertising',ButtonStyle.Danger))]});
 await panel(guild,store,'search',{embeds:[embed('Find an SMP','Use /find with optional filters for game mode, version, platform, region, rank and more. Use /vote to support a server.')],components:[row(btn('panel:find','Browse SMPs'))]});
 await panel(guild,store,'support',{embeds:[embed('Star Finder support','Open a private ticket for a registration, partnership, advertising appeal, purchase inquiry or general question.')],components:[row(btn('ticket:general','General'),btn('ticket:registration','Registration'),btn('panel:partner','Partnership'),btn('ticket:premium','Premium'),btn('ticket:appeal','Appeal'))]});
 await panel(guild,store,'partnerrequests',{embeds:[embed('Request a partnership','Fill out the form to open a private partnership ticket. Send your ownership proof and requested ping conditions inside that ticket. Staff will review the proof, agree on pings with you, and publish approved advertisements in <#'+d.config.channels.partners+'>.')],components:[row(btn('panel:partner','Request partnership'))]});
 // Migrate ONLY the old bot-authored request panel from the public ad feed.
 if(d.panels.partners){
  const feed=guild.channels.cache.get(d.config.channels.partners);
  if(feed){
   let old=null;try{old=await feed.messages.fetch(d.panels.partners);}catch(e){if(e.code!==10008)throw e;}
   if(old&&old.author?.id===guild.client.user.id&&old.components.some(r=>r.components.some(c=>c.customId==='panel:partner')))await old.delete();
  }
  delete d.panels.partners;store.save();
 }
 await panel(guild,store,'premium',{embeds:[embed('Star Finder Premium','Premium members receive reduced advertising cooldowns, a dedicated promotion channel, ad scheduling and eligibility for featured placements. Open a Premium support ticket for access; staff grant memberships manually. ')],components:[row(btn('ticket:premium','Premium inquiry'))]});
 await panel(guild,store,'boosterperks',{embeds:[embed('Star Booster Rewards','Thanks for supporting Star Finder! Active boosters receive the Star Booster role, a private lounge, booster-only advertising and partnerships, exclusive giveaways, custom ad colors, a directory badge and a reduced advertising cooldown.\n\n**Loyalty rewards**\n30 days: Loyal Booster role\n90 days: claim 3 featured days\n180 days: claim 7 featured days\n365 days: Legendary Booster role and claim 14 featured days\n\nActive boosters can also request a 7-day featured placement each calendar month. Claims are staff-reviewed and milestones can only be claimed once per account. Premium and booster cooldown benefits do not stack. Use /booster claim with your registered server ID, /booster bump to promote, or /adstyle to customize your advertisement.')],components:[row(btn('panel:booststatus','My booster perks'),btn('panel:boostboard','Booster leaderboard',ButtonStyle.Secondary))]});
 await panel(guild,store,'boosterlounge',{embeds:[embed('Star Booster Lounge','A private lounge for active boosters. Thank you for supporting Star Finder!')]});
 await panel(guild,store,'boosterads',{embeds:[embed('Booster advertising','Active boosters with an approved SMP may post an advertisement with their exact registered invite, or use /booster bump. All advertising channels share the same cooldown.') ]});
 await panel(guild,store,'boosterpartners',{embeds:[embed('Booster partnerships','Exclusive promotion for active boosters with an approved SMP and approved partnership. Use /booster bump channel:Booster partnerships.') ]});
 await panel(guild,store,'boostergiveaways',{embeds:[embed('Booster giveaways','Staff can launch exclusive giveaways here. Only active server boosters can enter or win.') ]});
 await panel(guild,store,'recruitment',{embeds:[embed('Staff recruitment','Use /recruit with your registered server ID to post openings. Applicants can publish their experience using /profile.') ]});
 await panel(guild,store,'inviteboard',{embeds:[embed('Invite rewards','Bring real members into Star Finder. Bots, repeat joins and young accounts are not rewarded.\n\n'+d.config.rewards.map(r=>r.count+' invites → <@&'+r.roleId+'>').join('\n'))],components:[row(btn('panel:invites','My invites'),btn('panel:inviteboard','Leaderboard',ButtonStyle.Secondary))],allowedMentions:{parse:[]}});
 d.config.setupAt=Date.now();d.config.boosterInstalledAt=Date.now();d.config.staffInstalledAt=Date.now();store.save();
}
export async function setRankAccess(guild,store,tier){
 const ch=await guild.channels.fetch(tier.channelId);if(ch?.type!==ChannelType.GuildText)throw Error('Choose a standard text channel.');
 await ch.permissionOverwrites.set(access(guild,store.data,'read',tier),'Star Finder rank configuration');
}
export async function setSystemChannelAccess(guild,store,key,ch){
 const definition=groups.flatMap(([,list])=>list).find(v=>v[0]===key);
 if(!definition)throw Error('Unknown managed channel.');
 await ch.permissionOverwrites.set(access(guild,store.data,definition[2],null,ch),'Star Finder system channel access');
}

// Cosmetic-only upgrade: only saved, correctly typed managed IDs are touched.
export async function restyleChannels(guild,store,theme='star'){
 if(!themes.includes(theme))throw Error('Choose Star, Clean or Classic.');
 const d=store.data,config=d.config,me=await guild.members.fetchMe();
 if(!me.permissions.has(P.ManageChannels))throw Error('Star Finder needs Manage Channels to rename channels.');
 await guild.channels.fetch();
 config.channelTheme=theme;store.save();
 const targets=[];
 for(const [name,list] of groups){
  targets.push({id:config.channels['category:'+slug(name)],type:ChannelType.GuildCategory,name:categoryName(name,theme)});
  for(const [key,name] of list)targets.push({id:config.channels[key],type:ChannelType.GuildText,name:channelName(key,name,theme)});
 }
 for(const name of ['RANKED ADVERTISING','SUPPORT TICKETS'])targets.push({id:config.channels['category:'+slug(name)],type:ChannelType.GuildCategory,name:categoryName(name,theme)});
 for(const tier of config.tiers){const key=slug(tier.name);targets.push({id:tier.channelId,type:ChannelType.GuildText,name:channelName(key,key+'-advertising',theme,true)});}
 const counts=new Map();for(const target of targets)if(target.id)counts.set(target.id,(counts.get(target.id)||0)+1);
 const result={renamed:0,unchanged:0,skipped:0,failed:[]};
 for(const target of targets){
  const ch=guild.channels.cache.get(target.id);
  if(!ch||ch.type!==target.type||counts.get(target.id)!==1){result.skipped++;continue;}
  if(ch.name===target.name){result.unchanged++;continue;}
  try{await ch.setName(target.name,'Star Finder channel theme');result.renamed++;}
  catch(e){console.error('Theme rename failed for '+target.id,e);result.failed.push(target.name);}
 }
 return result;
}
