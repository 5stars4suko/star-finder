// Discord REST application-command payloads; no separate registration script required.
const S=3,I=4,B=5,U=6,C=7,R=8;
const opt=(type,name,description,required=false,extra={})=>({type,name,description,required,...extra});
const s=(n,d,r=false)=>opt(S,n,d,r);
const i=(n,d,r=false)=>opt(I,n,d,r);
const u=(n,d,r=false)=>opt(U,n,d,r);
const c=(n,d,r=false)=>opt(C,n,d,r);
const role=(n,d,r=false)=>opt(R,n,d,r);
const cmd=(name,description,options=[],admin=false)=>({name,description,options,...(admin?{default_member_permissions:'8'}:{})});
const sub=(name,description,options=[])=>({type:1,name,description,options});
const id=s('id','Star Finder server or record ID',true);
export const commands=[
 cmd('setup','Create and configure the complete Star Finder Discord server',[],true),
 cmd('channelstyle','Restyle your managed channels without changing their permissions',[opt(S,'theme','Choose a channel style (default: Star)',false,{choices:[{name:'Star - small caps and emojis',value:'star'},{name:'Clean - readable text and emojis',value:'clean'},{name:'Classic - plain names',value:'classic'}]})],true),
 cmd('staradmin','Open administration panel and settings',[],true),
 cmd('config','Configure Star Finder without editing code',[
  sub('tier','Edit a rank role, channel, cooldown or range',[s('rank','Rank name',true),role('role','Advertising role'),c('channel','Advertising channel'),i('cooldown','Seconds between ads'),i('min','Minimum members'),i('max','Maximum members; -1 for no limit')]),
  sub('reward','Set an invite milestone',[i('count','Valid invites required',true),role('role','Reward role',true)]),
  sub('channel','Set a system channel',[s('key','Channel key from admin panel',true),c('channel','Text channel',true)]),
  sub('role','Set a system role',[s('key','Role key from admin panel',true),role('role','Role',true)]),
  sub('settings','Set policy defaults',[i('minage','Minimum invite account age in days'),opt(B,'approval','Require staff approval'),opt(B,'multiple','Allow multiple server registrations'),i('premiumpercent','Premium cooldown percentage (1-100)'),opt(B,'weeklyfeature','Enable weekly featured rotation'),i('boosterpercent','Booster cooldown percentage (1-100)')]),
  sub('partnership','Set suggested partnership terms for a member bracket',[i('maximum','Bracket maximum: 600, 2000, or -1 for unlimited',true),s('terms','Required or suggested ping terms',true)]),
  sub('partnershipping','Set suggested partnership ticket pings by member count',[i('maximum','Bracket maximum or -1 for unlimited',true),opt(S,'mode','Suggested ping for this bracket',true,{choices:[{name:'None',value:'none'},{name:'@here',value:'here'},{name:'@everyone',value:'everyone'},{name:'Remove bracket',value:'remove'}]})]),
  sub('xp','Configure activity XP or add/remove a chat channel',[opt(B,'enabled','Enable activity XP'),i('amount','XP per eligible message'),i('cooldown','Seconds between eligible messages'),c('channel','Chat channel to include or exclude'),opt(B,'channelenabled','Include the selected channel')]),
 ],true),
 cmd('advertise','Register your Discord SMP for advertising'),
 cmd('myserver','Manage or view your registered SMPs'),
 cmd('editad','Edit an advertisement',[id]),
 cmd('bump','Post your approved ad in its ranked channel',[s('id','Server ID when you own multiple servers'),opt(B,'premium','Post to the premium advertising channel instead')]),
 cmd('cooldown','See when you can advertise next',[s('id','Server ID')]),
 cmd('find','Find a registered SMP',[s('type','SMP game mode'),s('version','Minecraft version'),s('platform','Java or Bedrock'),s('region','Region'),s('access','Premium or Cracked'),s('rank','Advertising rank'),s('query','Name or description'),i('minimum','Minimum Discord member count')]),
 cmd('invites','View valid invites and rewards',[u('user','Member to check')]),
 cmd('inviteleaderboard','Top Star Finder inviters'),
 cmd('inviteadmin','Adjust bonus invites',[u('user','Member',true),i('amount','Positive or negative bonus change',true)]),
 cmd('partner','Request a partnership'),
 cmd('launch','Register an upcoming SMP launch',[id,s('date','ISO date/time with timezone, e.g. 2027-01-05T18:00:00-06:00',true)]),
 cmd('vote','Vote for an SMP (one vote per server every 24 hours)',[id]),
 cmd('review','Submit an SMP review for staff approval',[id,i('stars','Rating from one to five',true),s('review','Your written review',true)]),
 cmd('leaderboard','Monthly SMP votes'),
 cmd('recruit','Advertise a staff position',[id]),
 cmd('profile','Create a staff recruitment profile'),
 cmd('feature','Feature an approved SMP',[id,i('days','Days featured, 1-30',true)]),
 cmd('premium','Manage a premium membership',[u('user','Member',true),i('days','Days (0 removes premium)',true)]),
 cmd('adstyle','Customize your Premium or Booster advertisement',[id,s('color','Six-digit hexadecimal accent color, e.g. A080FF',true),s('headline','Optional advertisement headline')]),
 cmd('booster','Server booster benefits and exclusive promotions',[
  sub('status','View your booster benefits and loyalty rewards'),
  sub('bump','Advertise in the booster channel',[s('id','Server ID when you own multiple servers'),opt(S,'channel','Choose a booster promotion channel',false,{choices:[{name:'Booster advertising',value:'ads'},{name:'Booster partnerships',value:'partners'}]})]),
  sub('claim','Request a featured SMP reward',[opt(S,'reward','Reward to claim',true,{choices:[{name:'Monthly feature (7 days)',value:'monthly'},{name:'3 months (3 days)',value:'three-months'},{name:'6 months (7 days)',value:'six-months'},{name:'12 months (14 days)',value:'twelve-months'}]}),s('id','Your registered server ID')]),
  sub('leaderboard','Longest-serving active boosters')
 ]),
 cmd('requestfeature','Request your monthly Premium featured placement',[id]),
 cmd('schedulead','Schedule a premium advertisement',[id,s('date','ISO date/time including timezone',true)]),
 cmd('analytics','View your registered servers advertising analytics',[id]),
 cmd('verify','Request server ownership verification',[id,s('proof','Evidence or instructions proving ownership to staff',true)]),
 cmd('ticket','Open a private support ticket',[s('category','Ticket category',true)]),
 cmd('giveaway','Start a giveaway',[s('prize','Prize',true),i('minutes','Duration in minutes',true),i('winners','Winner count',true),i('invites','Required valid invites'),role('role','Required role'),opt(B,'booster','Restrict to active server boosters')]),
 cmd('reroll','Choose fresh winners for an ended giveaway',[id]),
 cmd('reportserver','Report a registered SMP',[id]),
 cmd('moderate','Moderate registrations, partners and reports',[
  sub('rank','Override rank until cleared',[id,s('rank','Rank name, or auto',true)]),
  sub('suspend','Suspend a registration',[id,s('reason','Reason',true)]),
  sub('restore','Restore a suspended registration',[id]),
  sub('blacklist','Blacklist a registered Discord server',[id,s('reason','Reason',true)]),
  sub('unblacklist','Remove Discord guild from blacklist',[s('guildid','Discord guild ID',true)]),
  sub('partnerend','End a partnership',[id]),
  sub('reviewremove','Remove a published review',[id]),
  sub('reportclose','Resolve a server report',[id,s('resolution','Staff resolution',true)])
 ]),
 cmd('roles','Choose your notification and Minecraft interest roles'),
 cmd('rank','View your activity XP and level',[u('user','Member to view')]),
 cmd('levelleaderboard','View the most active Star Finder members'),
 cmd('staff','Manage department roles and view recorded staff activity',[
  sub('promote','Assign or promote to a manageable staff rank',[u('user','Staff member',true),role('role','New staff role',true),s('reason','Reason for this change',true)]),
  sub('demote','Remove a staff rank or replace it with a lower rank',[u('user','Staff member',true),role('role','Current staff role to remove',true),s('reason','Reason for this change',true),role('replacement','Optional lower rank in the same department')]),
  sub('stats','View recorded staff activity',[u('user','Staff member')]),
  sub('leaderboard','Rank staff by completed actions',[opt(S,'department','Filter actions',false,{choices:[{name:'All',value:'all'},{name:'Partnerships',value:'partnership'},{name:'Advertising',value:'advertising'},{name:'Moderation',value:'moderation'},{name:'Support',value:'support'},{name:'Community',value:'community'}]})]),
  sub('recognition','Grant or remove a manual recognition role',[u('user','Member',true),role('role','Recognition role',true),opt(B,'grant','Grant if true, remove if false',true)])
 ]),
 cmd('mod','Staff moderation actions and private case history',[
  sub('warn','Warn a member',[u('user','Member',true),s('reason','Reason',true)]),
  sub('timeout','Apply a Discord communication timeout',[u('user','Member',true),i('minutes','Duration in minutes',true),s('reason','Reason',true)]),
  sub('mute','Mute chat using a Discord communication timeout',[u('user','Member',true),i('minutes','Duration in minutes',true),s('reason','Reason',true)]),
  sub('unmute','Remove a Discord communication timeout',[u('user','Member',true),s('reason','Reason',true)]),
  sub('untimeout','Remove a Discord communication timeout',[u('user','Member',true),s('reason','Reason',true)]),
  sub('kick','Kick a member',[u('user','Member',true),s('reason','Reason',true)]),
  sub('ban','Ban a member',[u('user','Member',true),s('reason','Reason',true),i('deletedays','Optional message deletion days, 0–7')]),
  sub('unban','Unban a user by Discord ID',[s('userid','Discord user ID',true),s('reason','Reason',true)]),
  sub('voicemute','Server mute a connected voice member',[u('user','Member',true),s('reason','Reason',true)]),
  sub('voiceunmute','Remove server voice mute',[u('user','Member',true),s('reason','Reason',true)]),
  sub('purge','Delete up to 100 recent messages in this channel',[i('amount','Number of recent messages',true),s('reason','Reason',true)]),
  sub('slowmode','Set slowmode in this text channel',[i('seconds','Seconds, 0 disables',true),s('reason','Reason',true)]),
  sub('history','View private moderation history',[u('user','Member',true)]),
  sub('clearwarning','Deactivate a warning while retaining its audit record',[s('caseid','Warning case ID',true),s('reason','Reason',true)])
 ]),
 cmd('announce','Send a staff announcement with an opt-in notification role',[opt(S,'topic','Notification category',true,{choices:[{name:'Announcement',value:'pingAnnouncements'},{name:'Event',value:'pingEvents'},{name:'Server update',value:'pingUpdates'},{name:'Premium update',value:'pingPremium'},{name:'Staff recruitment',value:'pingRecruitment'}]}),s('message','Announcement content',true)]),
 cmd('help','List Star Finder commands and instructions')
];
