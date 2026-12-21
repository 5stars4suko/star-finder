import {ChannelType, PermissionFlagsBits as P, EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, OverwriteType} from 'discord.js';
import {slug} from './core.js';
export const PURPLE=0x9b72ff;
export const embed=(title,description)=>new EmbedBuilder().setColor(PURPLE).setTitle(title).setDescription(description).setFooter({text:'Star Finder • by 5stars4suko'});
export const row=(...buttons)=>new ActionRowBuilder().addComponents(...buttons);
export const btn=(id,label,style=ButtonStyle.Primary)=>new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style);
const systemRoles={staff:['Star Finder Staff',0xfecb73],premium:['Star Finder Premium',0xc481ff],verified:['Verified SMP Owner',0x72ebae],advertiser:['SMP Advertiser',0x8ca7ff]};
const groups=[
 ['START HERE',[['welcome','welcome','read'],['rules','rules','read'],['announcements','announcements','read'],['register','register-your-smp','read'],['support','support','read']]],
 ['COMMUNITY',[['general','general','write'],['search','find-an-smp','read'],['featured','featured-servers','read'],['launches','upcoming-smps','read'],['votes','smp-leaderboard','read'],['reviews','server-reviews','read']]],
 ['PARTNERS & RECRUITMENT',[['partners','partnerships','read'],['recruitment','staff-recruitment','read'],['profiles','staff-profiles','read']]],
 ['REWARDS & PREMIUM',[['giveaways','giveaways','read'],['inviteboard','invite-leaderboard','read'],['premium','premium-info','read'],['premiumads','premium-advertising','premium']]],
 ['STAR FINDER STAFF',[['approvals','registration-approvals','staff'],['partnerreview','partnership-approvals','staff'],['reviewqueue','review-approvals','staff'],['reports','server-reports','staff'],['logs','bot-logs','staff'],['transcripts','ticket-transcripts','staff']]]
];
const everyone=(guild,mode)=>({id:guild.id,type:OverwriteType.Role,allow:mode==='staff'?[]:[P.ViewChannel],deny:mode==='staff'?[P.ViewChannel]:mode==='write'?[]:[P.SendMessages]});
const bot=(guild)=>({id:guild.client.user.id,type:OverwriteType.Member,allow:[P.ViewChannel,P.SendMessages,P.ReadMessageHistory,P.EmbedLinks,P.AttachFiles,P.ManageMessages,P.ManageChannels]});
const allowRole=(id)=>({id,type:OverwriteType.Role,allow:[P.ViewChannel,P.SendMessages,P.ReadMessageHistory,P.EmbedLinks,P.AttachFiles]});
export function unsafeRole(r){return r.permissions.any([P.Administrator,P.ManageGuild,P.ManageRoles,P.ManageChannels,P.ManageMessages,P.ManageWebhooks,P.KickMembers,P.BanMembers,P.ModerateMembers,P.MentionEveryone]);}
function access(guild,d,mode,tier){
 const arr=[everyone(guild,mode),bot(guild)];
 if(mode==='staff')arr.push(allowRole(d.config.roles.staff));
 if(mode==='premium')arr.push(allowRole(d.config.roles.premium));
 if(tier)arr.push(allowRole(tier.roleId));
 return arr;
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
 const d=store.data,key='category:'+slug(name);let ch=guild.channels.cache.get(d.config.channels[key]);
 if(!ch)ch=guild.channels.cache.find(x=>x.type===ChannelType.GuildCategory&&x.name===name);
 if(!ch)ch=await guild.channels.create({name,type:ChannelType.GuildCategory,permissionOverwrites:access(guild,d,mode),reason:'Star Finder setup'});
 d.config.channels[key]=ch.id;store.save();return ch;
}
async function channel(guild,store,parent,key,name,mode,tier){
 const d=store.data;let ch=guild.channels.cache.get(tier?.channelId||d.config.channels[key]);
 if(!ch)ch=guild.channels.cache.find(x=>x.type===ChannelType.GuildText&&x.name===name&&x.parentId===parent.id);
 // Only change the dedicated channel itself: never purge or move unrelated channels.
 if(!ch)ch=await guild.channels.create({name,type:ChannelType.GuildText,parent:parent.id,permissionOverwrites:access(guild,d,mode,tier),reason:'Star Finder setup'});
 else {if(ch.type!==ChannelType.GuildText)throw Error(name+' is not a standard text channel.'); await ch.permissionOverwrites.set(access(guild,d,mode,tier),'Star Finder managed channel setup');}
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
 await update('Creating community, recruitment, support and staff channels…');
 for(const [name,list] of groups){
  const cat=await category(guild,store,name,name==='STAR FINDER STAFF'?'staff':'write');
  for(const [key,chname,mode] of list)await channel(guild,store,cat,key,chname,mode);
 }
 const adcat=await category(guild,store,'RANKED ADVERTISING','read');
 for(const t of d.config.tiers)await channel(guild,store,adcat,slug(t.name),slug(t.name)+'-advertising','read',t);
 await category(guild,store,'SUPPORT TICKETS','staff');
 await update('Publishing interactive panels and instructions…');
 await panel(guild,store,'welcome',{embeds:[embed('Welcome to Star Finder','Discover your next Minecraft SMP, promote your server, recruit staff, and build partnerships.\n\nRegister in <#'+d.config.channels.register+'> or use /find to browse.') ]});
 await panel(guild,store,'rules',{embeds:[embed('Community rules','• Respect all members. No slurs, harassment, NSFW or harmful links.\n• Advertise only in your assigned rank channel. No unsolicited DMs or spam.\n• Do not fake member counts, reviews, invites or giveaways.\n• Use accurate server information and follow Discord’s Terms.\n• Staff may remove listings that violate these rules.') ]});
 await panel(guild,store,'register',{embeds:[embed('Register your SMP','Submit your server for approval. Star Finder checks the Discord invite’s reported member count and assigns an advertising rank.\n\n'+d.config.tiers.map(t=>'**'+t.name+'** • '+t.min.toLocaleString()+'–'+(t.max?.toLocaleString()??'∞')).join('\n'))],components:[row(btn('panel:register','Register SMP'),btn('panel:mine','My servers',ButtonStyle.Secondary))]});
 await panel(guild,store,'search',{embeds:[embed('Find an SMP','Use /find with optional filters for game mode, version, platform, region, rank and more. Use /vote to support a server.')],components:[row(btn('panel:find','Browse SMPs'))]});
 await panel(guild,store,'support',{embeds:[embed('Star Finder support','Open a private ticket for a registration, partnership, advertising appeal, purchase inquiry or general question.')],components:[row(btn('ticket:general','General'),btn('ticket:registration','Registration'),btn('ticket:partnership','Partnership'),btn('ticket:premium','Premium'),btn('ticket:appeal','Appeal'))]});
 await panel(guild,store,'partners',{embeds:[embed('Partnerships','Apply to partner with Star Finder. Staff review each request and agree on advertising and ping conditions.')],components:[row(btn('panel:partner','Request partnership'))]});
 await panel(guild,store,'premium',{embeds:[embed('Star Finder Premium','Premium members receive reduced advertising cooldowns, a dedicated promotion channel, ad scheduling and eligibility for featured placements. Open a Premium support ticket for access; staff grant memberships manually. ')],components:[row(btn('ticket:premium','Premium inquiry'))]});
 await panel(guild,store,'recruitment',{embeds:[embed('Staff recruitment','Use /recruit with your registered server ID to post openings. Applicants can publish their experience using /profile.') ]});
 await panel(guild,store,'inviteboard',{embeds:[embed('Invite rewards','Bring real members into Star Finder. Bots, repeat joins and young accounts are not rewarded.\n\n'+d.config.rewards.map(r=>r.count+' invites → <@&'+r.roleId+'>').join('\n'))],components:[row(btn('panel:invites','My invites'),btn('panel:inviteboard','Leaderboard',ButtonStyle.Secondary))],allowedMentions:{parse:[]}});
 d.config.setupAt=Date.now();store.save();
}
export async function setRankAccess(guild,store,tier){
 const ch=await guild.channels.fetch(tier.channelId);if(ch?.type!==ChannelType.GuildText)throw Error('Choose a standard text channel.');
 await ch.permissionOverwrites.set(access(guild,store.data,'read',tier),'Star Finder rank configuration');
}
