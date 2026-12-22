import {createHash} from 'node:crypto';

const all=['staffView','management','manageStaff','recognition','support','partnerView','partnerDecide','adView','adDecide','adModerate','review','report','events','feature','premium','inviteAdmin','modView','warn','timeout','kick','ban','unban','purge','slowmode','voiceMute','warningClear'];
const A='advertising',P='partnership',M='moderation',C='community',E='executive';
const ads=['adView','adDecide','adModerate','feature','review'];
const partners=['partnerView','partnerDecide'];
const mods=['modView','warn','timeout','kick','purge','voiceMute','report','review'];
const community=['support','events','inviteAdmin','recognition','feature'];
const staff=(key,name,department,level,caps,scope=null,timeout=0,color=0x8392f6)=>({key,name,department,level,caps:[...new Set(['staffView',...caps])],scope,timeout,color});
export const STAFF_ROLES=[
 staff('founder','Founder',E,1000,all,'all',40320,0xffca70),
 staff('coowner','Co-Owner',E,950,all,'all',40320,0xfab66c),
 staff('director','Director',E,900,all,'all',40320,0xf6ad63),
 staff('staffmanager','Staff Manager',E,860,['management','manageStaff','support','recognition'],'operations',0,0xedaa79),
 staff('communitymanager','Community Manager',C,850,[...community,'management','manageStaff'],C,0,0xe9b7f9),
 staff('partnershipmanager','Partnership Manager',P,840,[...partners,'manageStaff'],P,0,0xb59cff),
 staff('advertisingmanager','Advertising Manager',A,830,[...ads,'manageStaff'],A,0,0x94b8fc),
 staff('headadministrator','Head Administrator',M,800,[...mods,'ban','unban','slowmode','warningClear','manageStaff','support'],M,40320,0xe46a6a),
 staff('senioradministrator','Senior Administrator',M,780,[...mods,'ban','unban','slowmode','warningClear','support'],null,40320,0xe98282),
 staff('administrator','Administrator',M,760,[...mods,'ban','unban','slowmode','warningClear','support'],null,40320,0xec9797),
 staff('headmoderator','Head Moderator',M,740,[...mods,'ban','unban','slowmode','warningClear','support','manageStaff'],M,10080,0x65c9b6),
 staff('seniormoderator','Senior Moderator',M,720,[...mods,'ban','unban','slowmode','support'],null,10080,0x68d5bd),
 staff('moderator','Moderator',M,700,[...mods,'support'],null,1440,0x71d9c3),
 staff('trialmoderator','Trial Moderator',M,660,['modView','warn','timeout','support'],null,30,0x96e4d3),
 staff('helper','Helper',M,620,['support'],null,0,0x98d7a9),
 staff('trialhelper','Trial Helper',M,600,['support'],null,0,0xb9e6c4),
 staff('headpartnership','Head Partnership Manager',P,795,[...partners,'manageStaff'],P,0,0x997bf7),
 staff('seniorpartnership','Senior Partnership Manager',P,750,partners,null,0,0xa78dfa),
 staff('partnershipstaff','Partnership Staff',P,710,partners,null,0,0xb59cfa),
 staff('trialpartnership','Trial Partnership Staff',P,650,['partnerView'],null,0,0xcab9fb),
 staff('headadvertising','Head Advertising Staff',A,790,[...ads,'manageStaff'],A,0,0x659df6),
 staff('senioradvertising','Senior Advertising Staff',A,745,ads,null,0,0x80aff6),
 staff('advertisingstaff','Advertising Staff',A,705,['adView','adDecide','review'],null,0,0x92bdf8),
 staff('trialadvertising','Trial Advertising Staff',A,645,['adView'],null,0,0xb5d0fa),
 staff('eventmanager','Event Manager',C,775,['events','manageStaff','support'],C,0,0xf1a6df),
 staff('eventstaff','Event Staff',C,690,['events'],null,0,0xf2b6e5),
 staff('giveawaystaff','Giveaway Staff',C,680,['events'],null,0,0xf3c4ea),
 staff('giveawaymanager','Giveaway Manager',C,770,['events'],null,0,0xf3c4ea),
 staff('communitystaff','Community Staff',C,685,['support','events'],null,0,0xd3adef),
 staff('designer','Designer',C,630,[],null,0,0xe1a0ef),
 staff('developer','Developer',C,635,[],null,0,0xbba5f5)
];
const entry=(key,name,color)=>({key,name,color});
export const SELF_ROLES={
 notifications:[
  entry('pingAnnouncements','Announcements',0x96aaf0),entry('pingPartnerships','Partnership Pings',0x96aaf0),entry('pingLaunches','SMP Launches',0x96aaf0),
  entry('pingFeatured','Featured SMPs',0x96aaf0),entry('pingGiveaways','Giveaways',0x96aaf0),entry('pingEvents','Events',0x96aaf0),
  entry('pingRecruitment','Staff Recruitment',0x96aaf0),entry('pingUpdates','Server Updates',0x96aaf0),entry('pingPremium','Premium Updates',0x96aaf0)
 ],
 interests:[
  entry('java','Java Edition',0x7db9a1),entry('bedrock','Bedrock Edition',0x7db9a1),entry('vanilla','Vanilla SMP',0x7db9a1),entry('lifesteal','Lifesteal SMP',0x7db9a1),
  entry('modded','Modded SMP',0x7db9a1),entry('hardcore','Hardcore SMP',0x7db9a1),entry('anarchy','Anarchy SMP',0x7db9a1),entry('roleplay','Roleplay SMP',0x7db9a1),
  entry('survival','Survival SMP',0x7db9a1),entry('lookingSmp','Looking for an SMP',0x7db9a1),entry('lookingStaff','Looking for Staff',0x7db9a1),entry('lookingPosition','Looking for Staff Positions',0x7db9a1)
 ]
};
export const ACTIVITY_ROLES=[
 [5,'Stardust',0xa6a8c9],[10,'Rising Star',0xc1b4ef],[20,'Shooting Star',0xc9b3ff],[30,'Nebula',0xae8dfa],[40,'Supernova',0xdb84fb],
 [50,'Cosmic',0x92a0ff],[75,'Celestial',0x95caff],[100,'Galaxy',0x9274ff],[150,'Astral',0xc17cf4],[200,'Eternal Star',0xffc9fa]
].map(([level,name,color])=>({key:'level'+level,level,name,color}));
export const SPECIAL_ROLES=[
 {...entry('verifiedPartner','Verified Partner',0x79dbc2),automatic:true},
 {...entry('featuredOwner','Featured Server Owner',0xf7d383),automatic:true},
 entry('contentCreator','Content Creator',0xec9be1),entry('serverDeveloper','Server Developer',0x8ebbf3),entry('foundingMember','Founding Member',0xe8c694),entry('vip','VIP',0xe5aef8)
];
export const ROLE_CATALOG=[...STAFF_ROLES,...Object.values(SELF_ROLES).flat(),...ACTIVITY_ROLES,...SPECIAL_ROLES];
export const roleId=(d,key)=>d.config.catalogRoles?.[key];
export const staffDefinitions=(d,ids)=>STAFF_ROLES.filter(r=>roleId(d,r.key)&&ids.has(roleId(d,r.key)));
export const maxRank=defs=>Math.max(0,...defs.map(r=>r.level));
export const staffCaps=(d,ids,isAdmin=false)=>{
 if(isAdmin)return new Set(all);
 const caps=new Set(staffDefinitions(d,ids).flatMap(r=>r.caps));
 // Legacy Staff becomes support-only once the new permissions are installed.
 if(d.config.roles.staff&&ids.has(d.config.roles.staff))for(const cap of d.config.staffInstalledAt?['staffView','support']:all)caps.add(cap);
 return caps;
};
export function roleScopeIds(d,scope){
 if(!Object.keys(d.config.catalogRoles||{}).length)return [d.config.roles.staff].filter(Boolean);
 const cap={all:'staffView',management:'management',partnership:'partnerView',advertising:'adView',moderation:'modView',community:'events',support:'support',premium:'premium'}[scope]||scope;
 const result=STAFF_ROLES.filter(r=>r.caps.includes(cap)||scope==='community'&&r.department===C).map(r=>roleId(d,r.key)).filter(Boolean);
 if(['all','support'].includes(scope)&&d.config.roles.staff)result.push(d.config.roles.staff);
 return [...new Set(result)];
}
export const ticketScope=category=>({partnership:'partnership',registration:'advertising',premium:'premium',purchase:'premium',appeal:'moderation',report:'moderation',general:'support'}[category]||'support');
export const transcriptKey=category=>({partnership:'partnertranscripts',registration:'adtranscripts',appeal:'modtranscripts',report:'modtranscripts',general:'supporttranscripts',premium:'transcripts',purchase:'transcripts'}[category]||'transcripts');
export function canManageStaffRole(actorDefs,role,isAdmin=false,isOwner=false){
 if(!role)return false;
 if(isOwner)return true;
 if(['founder','coowner'].includes(role.key))return false;
 if(isAdmin)return true;
 return actorDefs.some(a=>a.level>role.level&&a.caps.includes('manageStaff')&&(a.scope==='all'||a.scope==='operations'&&role.department!==E||a.scope===role.department));
}
export function timeoutLimit(defs,isAdmin=false){return isAdmin?40320:Math.max(0,...defs.filter(r=>r.caps.includes('timeout')).map(r=>r.timeout));}
export function xpForLevel(level){return 100*level+5*level*level;}
export function levelForXp(xp){return Math.max(0,Math.floor((-100+Math.sqrt(10000+20*Math.max(0,xp)))/10));}
export function activityAward(d,user,time,content){
 if(!d.config.xpEnabled)return null;
 const normalized=String(content||'').trim().toLowerCase().replace(/\s+/g,' ');
 if(normalized.replace(/[^\p{L}\p{N}]/gu,'').length<8||/^(?:[!/?]|https?:)/i.test(normalized))return null;
 const prev=d.activity[user]||{xp:0,last:0,recent:[],messages:0,active:true};
 if(time-prev.last<d.config.xpCooldown*1000)return null;
 const hash=createHash('sha256').update(normalized).digest('hex').slice(0,24);
 const recent=(prev.recent||[]).filter(x=>time-x.time<3600000);
 if(recent.some(x=>x.hash===hash))return null;
 const levelBefore=levelForXp(prev.xp),record={...prev,xp:prev.xp+d.config.xpAmount,last:time,messages:prev.messages+1,active:true,recent:[...recent,{hash,time}].slice(-20)};
 d.activity[user]=record;return {record,levelBefore,levelAfter:levelForXp(record.xp)};
}
export function activityRole(d,user){
 const level=levelForXp(d.activity[user]?.xp||0);
 return [...ACTIVITY_ROLES].reverse().find(r=>r.level<=level);
}
export function derivedRecognition(d,user,time=Date.now()){
 const wanted=[];
 if(Object.values(d.partnerships).some(p=>p.owner===user&&p.status==='approved'&&!d.blacklist[p.guildId]))wanted.push(roleId(d,'verifiedPartner'));
 if(Object.values(d.features).some(f=>!f.done&&f.expires>time&&d.servers[f.server]?.owner===user&&d.servers[f.server]?.status==='approved'&&!d.blacklist[d.servers[f.server].guildId]))wanted.push(roleId(d,'featuredOwner'));
 const a=activityRole(d,user);if(a)wanted.push(roleId(d,a.key));
 return wanted.filter(Boolean);
}
export function staffAction(d,user,kind,time=Date.now()){
 const s=d.staffStats[user]||{counts:{},last:0};
 s.counts[kind]=(s.counts[kind]||0)+1;s.last=time;d.staffStats[user]=s;return s;
}
export function newCase(d,data,time=Date.now()){
 const id=String(++d.caseSequence),record={id,time,...data};d.modCases[id]=record;return record;
}
