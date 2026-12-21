import {PermissionFlagsBits as P, ChannelType} from 'discord.js';
import {embed,unsafeRole} from './setup.js';
import {cut} from './core.js';
import {STAFF_ROLES,SPECIAL_ROLES,SELF_ROLES,roleId,staffDefinitions,staffCaps,maxRank,canManageStaffRole,timeoutLimit,staffAction,newCase,ticketScope} from './roles.js';

export function memberIds(member){return new Set(member?.roles?.cache?.keys?.()|| (Array.isArray(member?.roles)?member.roles:[]));}
export function isAdmin(x){return !!x.memberPermissions?.has(P.Administrator)||x.user.id===x.guild.ownerId;}
export function capabilities(d,x){return staffCaps(d,memberIds(x.member),isAdmin(x));}
export function must(d,x,cap='staffView'){if(!capabilities(d,x).has(cap))throw Error('Your staff role does not have permission for this action ('+cap+').');}
export const scopeCap={partnership:'partnerView',advertising:'adView',moderation:'modView',premium:'premium',support:'support'};
export function mustTicket(d,x,t,decision=false){
 if(!t||t.status!=='open'||t.channel!==x.channelId)throw Error('Use this control inside the open ticket.');
 const scope=ticketScope(t.category);
 const cap=decision&&scope==='partnership'?'partnerDecide':scopeCap[scope];
 must(d,x,cap);
}
export async function targetMember(d,x,userId){
 if(userId===x.user.id||userId===x.guild.ownerId||userId===x.client.user.id)throw Error('You cannot target yourself, the guild owner or Star Finder.');
 const target=await x.guild.members.fetch({user:userId,force:true});
 if(target.user.bot||target.permissions.has(P.Administrator))throw Error('Bot accounts and Discord administrators are protected; the guild owner can manage them directly.');
 const actor=await x.guild.members.fetch({user:x.user.id,force:true});
 if(x.user.id!==x.guild.ownerId){
  if(actor.roles.highest.comparePositionTo(target.roles.highest)<=0)throw Error('Your Discord role must be above the target’s role.');
  const targetRank=maxRank(staffDefinitions(d,memberIds(target)));
  if(!isAdmin(x)&&targetRank>0&&targetRank>=maxRank(staffDefinitions(d,memberIds(actor))))throw Error('You cannot act on an equal or higher staff rank.');
 }
 return {target,actor};
}
function safeRole(x,role){if(!role?.editable||unsafeRole(role))throw Error('Choose a bot-manageable role without native privileged permissions.');if(x.user.id!==x.guild.ownerId&&x.member.roles.highest.comparePositionTo(role)<=0)throw Error('You cannot assign or remove roles at or above your own Discord role.');}
export async function staffCommand(x,d,store,h){
 must(d,x);
 const sub=x.options.getSubcommand(),user=x.options.getUser('user')?.id||x.user.id;
 if(sub==='stats'){
  const v=d.staffStats[user],counts=Object.entries(v?.counts||{});
  return h.reply(x,{embeds:[embed('Staff activity','<@'+user+'>\n'+(counts.map(([k,n])=>k+': **'+n+'**').join('\n')||'No recorded actions yet.')+(v?.last?'\nLast action: <t:'+Math.floor(v.last/1000)+':R>':''))]});
 }
 if(sub==='leaderboard'){
  const filter=x.options.getString('department')||'all';
  const top=Object.entries(d.staffStats).map(([id,v])=>[id,Object.entries(v.counts).filter(([k])=>filter==='all'||k.startsWith(filter)).reduce((n,[,v])=>n+v,0)]).filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]).slice(0,15);
  return h.reply(x,{embeds:[embed('Staff leaderboard • '+filter,top.map(([id,n],i)=>(i+1)+'. <@'+id+'> — **'+n+'** recorded actions').join('\n')||'No recorded actions yet.')]});
 }
 const {target,actor}=await targetMember(d,x,user),selected=x.options.getRole('role');
 if(sub==='recognition'){
  must(d,x,'recognition');const special=SPECIAL_ROLES.find(r=>!r.automatic&&roleId(d,r.key)===selected.id);
  if(!special)throw Error('Choose a manual recognition role: Content Creator, Server Developer, Founding Member or VIP.');
  safeRole(x,selected);
  if(x.options.getBoolean('grant'))await target.roles.add(selected,'Star Finder staff recognition');else await target.roles.remove(selected,'Star Finder staff recognition');
  staffAction(d,x.user.id,'community.recognition');store.save();await h.log(x.guild,'Recognition role changed','<@'+user+'> • '+selected.name+' • by <@'+x.user.id+'>');return h.reply(x,'Recognition role updated.');
 }
 must(d,x,'manageStaff');
 const role=STAFF_ROLES.find(r=>roleId(d,r.key)===selected.id),actorDefs=staffDefinitions(d,memberIds(actor));
 const can=r=>canManageStaffRole(actorDefs,r,isAdmin(x),x.user.id===x.guild.ownerId);
 if(!can(role))throw Error('You cannot manage this staff rank or department.');
 safeRole(x,selected);
 const reason=cut(x.options.getString('reason'),400),targetDefs=staffDefinitions(d,memberIds(target));
 if(sub==='promote'){
  if(targetDefs.some(r=>r.department===role.department&&r.level>=role.level))throw Error('The member already holds this rank or a higher rank in this department.');
  const old=targetDefs.filter(r=>r.department===role.department&&r.level<role.level);
  for(const r of old){if(!can(r))throw Error('You cannot replace the current staff rank.');safeRole(x,x.guild.roles.cache.get(roleId(d,r.key)));}
  await target.roles.add(selected,reason);if(old.length)await target.roles.remove(old.map(r=>roleId(d,r.key)),reason);
 }else if(sub==='demote'){
  if(!target.roles.cache.has(selected.id))throw Error('The member does not have that rank.');
  const replacement=x.options.getRole('replacement');
  if(replacement){const r=STAFF_ROLES.find(r=>roleId(d,r.key)===replacement.id);if(!can(r)||r.department!==role.department||r.level>=role.level)throw Error('The replacement must be a manageable lower rank in the same department.');safeRole(x,replacement);await target.roles.add(replacement,reason);}
  await target.roles.remove(selected,reason);
 }else throw Error('Unknown staff action.');
 staffAction(d,x.user.id,'management.'+sub);store.save();await h.log(x.guild,'Staff '+sub,'<@'+user+'> • '+selected.name+' • '+reason+' • by <@'+x.user.id+'>');return h.reply(x,'Staff rank updated.');
}
export async function selfRoles(x,d,h){
 const key=x.customId.split(':')[1],group=SELF_ROLES[key];if(!group)throw Error('Unknown role menu.');
 const wanted=new Set(x.values),valid=new Set(group.map(r=>r.key));if([...wanted].some(v=>!valid.has(v)))throw Error('Invalid selection.');
 const m=await x.guild.members.fetch({user:x.user.id,force:true}),add=[],remove=[];
 for(const r of group){const id=roleId(d,r.key),role=x.guild.roles.cache.get(id);if(!role)throw Error('A role is missing. Run /setup again.');
  if(wanted.has(r.key)&&!m.roles.cache.has(id)){if(!role.editable||unsafeRole(role))throw Error('A selected role is not safe or manageable.');add.push(id);}
  if(!wanted.has(r.key)&&m.roles.cache.has(id)){if(!role.editable)throw Error('The bot cannot remove '+role.name+'.');remove.push(id);}
 }
 if(remove.length)await m.roles.remove(remove,'Self-role selection');if(add.length)await m.roles.add(add,'Self-role selection');
 return h.reply(x,'Your '+key+' roles have been updated.');
}
const modCap={warn:'warn',timeout:'timeout',mute:'timeout',unmute:'timeout',untimeout:'timeout',kick:'kick',ban:'ban',unban:'unban',voicemute:'voiceMute',voiceunmute:'voiceMute',purge:'purge',slowmode:'slowmode',history:'modView',clearwarning:'warningClear'};
export async function moderationCommand(x,d,store,h){
 const sub=x.options.getSubcommand(),cap=modCap[sub];if(!cap)throw Error('Unknown moderation action.');must(d,x,cap);
 const user=x.options.getUser('user')?.id,reason=cut(x.options.getString('reason'),400),audit='Star Finder • '+x.user.id+' • '+reason;
 if(sub==='history'){
  const cases=Object.values(d.modCases).filter(c=>c.target===user).sort((a,b)=>b.time-a.time).slice(0,10);
  return h.reply(x,{embeds:[embed('Moderation history',cases.map(c=>'#'+c.id+' **'+c.action+'**'+(c.cleared?' (cleared)':'')+' — '+cut(c.reason,200)+'\nBy <@'+c.actor+'> • <t:'+Math.floor(c.time/1000)+':R>').join('\n\n')||'No recorded cases for this user.')]});
 }
 const me=await x.guild.members.fetchMe();let targetId=user,detail='';
 if(sub==='clearwarning'){
  const c=d.modCases[x.options.getString('caseid')];if(!c||c.action!=='warn'||c.cleared)throw Error('Choose an active warning case ID.');
  await targetMember(d,x,c.target);c.cleared={by:x.user.id,reason,time:Date.now()};targetId=c.target;detail='Warning #'+c.id;
 }else if(sub==='unban'){
  targetId=x.options.getString('userid');if(!/^\d{17,20}$/.test(targetId)||targetId===x.user.id||targetId===x.guild.ownerId||targetId===x.client.user.id)throw Error('Enter a valid non-protected Discord user ID.');
  if(!me.permissions.has(P.BanMembers))throw Error('The bot requires Ban Members.');
  await x.guild.members.unban(targetId,audit);
 }else if(sub==='purge'||sub==='slowmode'){
  const channel=x.channel;if(channel?.type!==ChannelType.GuildText)throw Error('Use a standard text channel.');
  const ticket=Object.values(d.tickets).find(t=>t.status==='open'&&t.channel===channel.id);if(ticket)throw Error('Do not purge or change slowmode in private evidence tickets.');
  if(sub==='purge'){const n=x.options.getInteger('amount');if(n<1||n>100)throw Error('Choose 1–100 messages.');if(!channel.permissionsFor(me)?.has(P.ManageMessages))throw Error('The bot needs Manage Messages here.');const result=await channel.bulkDelete(n,true);detail=result.size+' messages deleted (older messages excluded)';}
  else {const n=x.options.getInteger('seconds');if(n<0||n>21600)throw Error('Choose 0–21600 seconds.');if(!channel.permissionsFor(me)?.has(P.ManageChannels))throw Error('The bot needs Manage Channels here.');await channel.setRateLimitPerUser(n,audit);detail=n+' seconds';}
  targetId=channel.id;
 }else {
  const {target,actor}=await targetMember(d,x,user);
  if(sub==='warn'){await target.send('Star Finder staff warning: '+reason).catch(()=>{});}
  else if(['timeout','mute','unmute','untimeout'].includes(sub)){
   if(!me.permissions.has(P.ModerateMembers)||!target.moderatable)throw Error('The bot needs Moderate Members and must be above the target.');
   const minutes=['unmute','untimeout'].includes(sub)?0:x.options.getInteger('minutes'),limit=timeoutLimit(staffDefinitions(d,memberIds(actor)),isAdmin(x));
   if(minutes!==0&&(minutes<1||minutes>Math.min(limit,40320)))throw Error('Your timeout limit is '+limit+' minutes.');
   if(minutes===0&&!['unmute','untimeout'].includes(sub))throw Error('Choose a positive duration.');
   if(minutes===0&&!isAdmin(x)&&Math.max(0,Math.ceil(((target.communicationDisabledUntilTimestamp||0)-Date.now())/60000))>limit)throw Error('A higher-ranked moderator must remove this longer timeout.');
   await target.timeout(minutes?minutes*60000:null,audit);detail=minutes?minutes+' minutes':'Timeout removed';
  }else if(sub==='kick'){
   if(!me.permissions.has(P.KickMembers)||!target.kickable)throw Error('The bot needs Kick Members and must be above the target.');await target.kick(audit);
  }else if(sub==='ban'){
   const days=x.options.getInteger('deletedays')||0;if(days<0||days>7)throw Error('Message deletion must be 0–7 days.');
   if(!me.permissions.has(P.BanMembers)||!target.bannable)throw Error('The bot needs Ban Members and must be above the target.');await target.ban({deleteMessageSeconds:days*86400,reason:audit});detail=days+' days of messages selected for deletion';
  }else if(sub==='voicemute'||sub==='voiceunmute'){
   if(!target.voice.channelId)throw Error('The member must be connected to voice.');
   if(!target.voice.channel?.permissionsFor(me)?.has(P.MuteMembers))throw Error('The bot needs Mute Members in the voice channel.');await target.voice.setMute(sub==='voicemute',audit);
  }
 }
 const c=newCase(d,{action:sub,target:targetId,actor:x.user.id,reason,detail});staffAction(d,x.user.id,'moderation.'+sub);store.save();
 await h.modLog(x.guild,'Case #'+c.id+' • '+sub,'Target: '+targetId+'\nModerator: <@'+x.user.id+'>\nReason: '+reason+(detail?'\n'+detail:''));
 return h.reply(x,'Moderation action completed. Case #'+c.id+(detail?' — '+detail:'')+'.');
}
