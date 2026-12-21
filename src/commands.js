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
 cmd('staradmin','Open administration panel and settings',[],true),
 cmd('config','Configure Star Finder without editing code',[
  sub('tier','Edit a rank role, channel, cooldown or range',[s('rank','Rank name',true),role('role','Advertising role'),c('channel','Advertising channel'),i('cooldown','Seconds between ads'),i('min','Minimum members'),i('max','Maximum members; -1 for no limit')]),
  sub('reward','Set an invite milestone',[i('count','Valid invites required',true),role('role','Reward role',true)]),
  sub('channel','Set a system channel',[s('key','Channel key from admin panel',true),c('channel','Text channel',true)]),
  sub('role','Set a system role',[s('key','Role key from admin panel',true),role('role','Role',true)]),
  sub('settings','Set policy defaults',[i('minage','Minimum invite account age in days'),opt(B,'approval','Require staff approval'),opt(B,'multiple','Allow multiple server registrations'),i('premiumpercent','Premium cooldown percentage (1-100)'),opt(B,'weeklyfeature','Enable weekly featured rotation'),i('boosterpercent','Booster cooldown percentage (1-100)')]),
  sub('partnership','Set suggested partnership terms for a member bracket',[i('maximum','Bracket maximum: 600, 2000, or -1 for unlimited',true),s('terms','Required or suggested ping terms',true)]),
  sub('partnershipping','Set suggested partnership ticket pings by member count',[i('maximum','Bracket maximum or -1 for unlimited',true),opt(S,'mode','Suggested ping for this bracket',true,{choices:[{name:'None',value:'none'},{name:'@here',value:'here'},{name:'@everyone',value:'everyone'},{name:'Remove bracket',value:'remove'}]})]),
 ],true),
 cmd('advertise','Register your Discord SMP for advertising'),
 cmd('myserver','Manage or view your registered SMPs'),
 cmd('editad','Edit an advertisement',[id]),
 cmd('bump','Post your approved ad in its ranked channel',[s('id','Server ID when you own multiple servers'),opt(B,'premium','Post to the premium advertising channel instead')]),
 cmd('cooldown','See when you can advertise next',[s('id','Server ID')]),
 cmd('find','Find a registered SMP',[s('type','SMP game mode'),s('version','Minecraft version'),s('platform','Java or Bedrock'),s('region','Region'),s('access','Premium or Cracked'),s('rank','Advertising rank'),s('query','Name or description'),i('minimum','Minimum Discord member count')]),
 cmd('invites','View valid invites and rewards',[u('user','Member to check')]),
 cmd('inviteleaderboard','Top Star Finder inviters'),
 cmd('inviteadmin','Adjust bonus invites',[u('user','Member',true),i('amount','Positive or negative bonus change',true)],true),
 cmd('partner','Request a partnership'),
 cmd('launch','Register an upcoming SMP launch',[id,s('date','ISO date/time with timezone, e.g. 2027-01-05T18:00:00-06:00',true)]),
 cmd('vote','Vote for an SMP (one vote per server every 24 hours)',[id]),
 cmd('review','Submit an SMP review for staff approval',[id,i('stars','Rating from one to five',true),s('review','Your written review',true)]),
 cmd('leaderboard','Monthly SMP votes'),
 cmd('recruit','Advertise a staff position',[id]),
 cmd('profile','Create a staff recruitment profile'),
 cmd('feature','Feature an approved SMP',[id,i('days','Days featured, 1-30',true)],true),
 cmd('premium','Manage a premium membership',[u('user','Member',true),i('days','Days (0 removes premium)',true)],true),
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
 cmd('giveaway','Start a giveaway',[s('prize','Prize',true),i('minutes','Duration in minutes',true),i('winners','Winner count',true),i('invites','Required valid invites'),role('role','Required role'),opt(B,'booster','Restrict to active server boosters')],true),
 cmd('reroll','Choose fresh winners for an ended giveaway',[id],true),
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
 ],true),
 cmd('help','List Star Finder commands and instructions')
];
