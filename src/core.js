import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export const tiers = [
 ['Copper',0,100,0xb87333],['Bronze',101,500,0xcd7f32],['Gold',501,800,0xffd700],
 ['Platinum',801,900,0xa9c4d1],['Diamond',901,1500,0x62e4f0],['Emerald',1501,2500,0x27c77a],
 ['Ruby',2501,5000,0xe72b50],['Sapphire',5001,10000,0x397ced],['Amethyst',10001,15000,0xa46ce9],
 ['Obsidian',15001,25000,0x524765],['Mythic',25001,50000,0xfa7650],['Celestial',50001,100000,0x9b8cff],
 ['Stellar',100001,null,0xf6d9ff]
].map(([name,min,max,color])=>({name,min,max,color,cooldown:3600,roleId:null,channelId:null}));
export const rewards = [
 [5,'Bronze Inviter'],[10,'Silver Inviter'],[25,'Gold Inviter'],[50,'Platinum Inviter'],
 [100,'Diamond Inviter'],[250,'Legendary Inviter'],[500,'Stellar Inviter']
].map(([count,name])=>({count,name,roleId:null}));
export const HOUR=3600000, DAY=24*HOUR;
export const boostMilestones=[
 {key:'monthly',days:0,featureDays:7,label:'Monthly feature'},
 {key:'three-months',days:90,featureDays:3,label:'3-month reward'},
 {key:'six-months',days:180,featureDays:7,label:'6-month reward'},
 {key:'twelve-months',days:365,featureDays:14,label:'12-month reward'}
];
export const boosterRoleKeys=['booster','loyalbooster','legendarybooster'];
export const defaultPartnerPings=[{max:null,mode:'none'}];
export const now=()=>Date.now();
export const uid=()=>randomUUID().replaceAll('-','').slice(0,12);
export const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
export function defaults(){
 return {schema:3,config:{tiers:structuredClone(tiers),rewards:structuredClone(rewards),channels:{},roles:{},catalogRoles:{},channelTheme:"star",xpEnabled:true,xpAmount:15,xpCooldown:60,xpChannels:[],xpExcludedChannels:[],
  minAgeDays:7,reviewRequired:true,allowMultiple:false,premiumCooldown:0.5,boosterCooldown:0.5,partnerCooldown:86400,ticketIdleHours:72,weeklyFeature:false,adLifetimeDays:14,partnerPingRules:structuredClone(defaultPartnerPings),partnerTerms:[{max:600,terms:'Negotiate with staff'},{max:2000,terms:'Negotiate with staff'},{max:null,terms:'Negotiate with staff'}]},
  servers:{},invites:{},bonus:{},inviteSnapshot:{},votes:{},reviews:{},tickets:{},partnerships:{},launches:{},jobs:{},features:{},scheduled:{},giveaways:{},reports:{},blacklist:{},lastAds:{},premium:{},boosters:{},boosterClaims:{},panels:{},profiles:{},monthly:{},activity:{},staffStats:{},modCases:{},caseSequence:0,version:3};
}
export class Store {
 constructor(dir,guild){
  fs.mkdirSync(dir,{recursive:true}); this.file=path.join(dir,guild+'.json');
  const d=defaults();
  if(fs.existsSync(this.file)){const saved=JSON.parse(fs.readFileSync(this.file,'utf8'));if(saved.schema>3)throw Error('Database belongs to a newer Star Finder version.');this.data={...d,...saved,schema:3,version:3,config:{...d.config,...saved.config}};}
  else this.data=d;
 }
 save(){const temp=this.file+'.tmp';fs.writeFileSync(temp,JSON.stringify(this.data,null,2));fs.renameSync(temp,this.file);}
}
export function rankFor(count,list){return list.find(t=>count>=t.min&&(t.max===null||count<=t.max));}
export function validateRanges(list){
 if(!list.length||list[0].min!==0) return false;
 return list.every((t,i)=>Number.isInteger(t.min)&&t.min>=0&&(t.max===null?i===list.length-1:Number.isInteger(t.max)&&t.max>=t.min&&i<list.length-1&&list[i+1].min===t.max+1));
}
export function inviteCode(value){
 const s=value.trim();const match=s.match(/^(?:https?:\/\/)?(?:www\.)?(?:discord\.gg\/|discord(?:app)?\.com\/invite\/)([\w-]+)\/?(?:\?.*)?$/i);
 if(match)return match[1];if(/^[\w-]{2,100}$/.test(s))return s;throw Error('Enter a valid Discord invite link or code.');
}
export function inviteStats(d,user){
 const rows=Object.values(d.invites).filter(x=>x.inviter===user);
 const valid=rows.filter(x=>x.valid&&x.active).length;
 const bonus=d.bonus[user]||0;
 return {total:rows.length,valid,left:rows.filter(x=>!x.active).length,suspect:rows.filter(x=>!x.valid).length,bonus,score:Math.max(0,valid+bonus)};
}
export function inferInviter(before,after){
 const changes=Object.entries(after).filter(([k,v])=>before[k]&&v.uses>before[k].uses);
 return changes.length===1&&changes[0][1].uses-before[changes[0][0]].uses===1?changes[0][1].inviter:null;
}
export function owned(d,user,active=true){return Object.values(d.servers).filter(r=>r.owner===user&&(!active||r.status==='approved'));}
export function voteCount(d,id,month=null){return Object.values(d.votes).filter(v=>v.server===id&&(!month||new Date(v.time).toISOString().slice(0,7)===month)).length;}
export const approved=r=>r&&r.status==='approved';
export const cut=(s,n)=>String(s??'').slice(0,n);
export const timestamp=t=>'<t:'+Math.floor(t/1000)+':R>';
export function activeBooster(d,user){return Boolean(d.boosters?.[user]?.active&&Number.isFinite(d.boosters[user].since)&&d.boosters[user].since>0);}
export function boosterDays(d,user,time=now()){
 return activeBooster(d,user)?Math.max(0,Math.floor((time-d.boosters[user].since)/DAY)):0;
}
export function updateBooster(d,user,since,time=now()){
 const prior=d.boosters[user],active=Number.isFinite(since)&&since>0&&since<=time;
 if(!prior&&!active)return {active:false,started:false,stopped:false,changed:false};
 const started=active&&!prior?.active,stopped=!!prior?.active&&!active;
 const changed=started||stopped||(active&&prior?.since!==since);
 if(changed)d.boosters[user]={...prior,active,since:active?since:null,firstSeen:prior?.firstSeen??time,lastChange:time};
 return {active,started,stopped,changed};
}
export function desiredBoosterRoles(d,user,time=now()){
 if(!activeBooster(d,user))return [];
 const days=boosterDays(d,user,time);
 return [d.config.roles.booster,days>=30?d.config.roles.loyalbooster:null,days>=365?d.config.roles.legendarybooster:null].filter(Boolean);
}
export const monthlyFeatureKey=(user,time=now())=>'feature:'+user+':'+new Date(time).toISOString().slice(0,7);
export function boosterClaimKey(user,key,time=now()){return key==='monthly'?monthlyFeatureKey(user,time):'booster:'+user+':'+key;}
export function boosterRewardStatus(d,user,key,time=now()){
 const reward=boostMilestones.find(v=>v.key===key);
 if(!reward)return {eligible:false,reason:'Unknown reward.'};
 const claimKey=boosterClaimKey(user,key,time);
 const prior=Object.values(d.boosterClaims).find(c=>c.key===claimKey)|| (key==='monthly'?d.monthly[claimKey]:null);
 if(prior)return {eligible:false,reason:'Already requested ('+prior.status+').',status:prior.status,reward,claimKey};
 if(!activeBooster(d,user))return {eligible:false,reason:'An active server boost is required.',reward,claimKey};
 if(boosterDays(d,user,time)<reward.days)return {eligible:false,reason:'Requires '+reward.days+' days of continuous boosting.',reward,claimKey};
 return {eligible:true,reward,claimKey};
}
export function cooldownMultiplier(d,user,premium=false){return Math.min(premium?d.config.premiumCooldown:1,activeBooster(d,user)?d.config.boosterCooldown:1);}
export function partnerPingFor(count,rules){
 return rules.find(v=>v.max===null||count<=v.max)?.mode||'none';
}
export function setPartnerPingRule(rules,maximum,mode){
 const max=maximum===-1?null:maximum;
 if(max!==null&&(!Number.isSafeInteger(max)||max<0))throw Error('Maximum must be 0 or greater, or -1 for unlimited.');
 if(!['none','here','everyone','remove'].includes(mode))throw Error('Invalid ping mode.');
 if(mode==='remove'&&max===null)throw Error('The unlimited bracket cannot be removed; set its mode to none.');
 const next=rules.filter(r=>r.max!==max);
 if(mode!=='remove')next.push({max,mode});
 next.sort((a,b)=>(a.max??Infinity)-(b.max??Infinity));
 return next;
}
export function partnershipReviewProblem(p,ticket,channelId,approving=false){
 if(!p||p.status!=='pending')return 'Partnership already reviewed or not found.';
 if(p.ticketChannel&&(p.ticketChannel!==channelId||ticket?.status!=='open'||ticket.partner!==p.id))return 'Review this partnership inside its open ticket.';
 if(approving&&p.ticketChannel&&(!p.termsDecided||!['none','here','everyone','role'].includes(p.ourPing)))return 'Review ownership proof and decide the ping terms first.';
 return null;
}
export function agreePartnershipTerms(p,{ourPing,partnerPing,conditions,proof,staff},time=now()){
 const mode=ourPing.trim().toLowerCase().replace(/^@/,'');
 if(!['none','here','everyone','role'].includes(mode))throw Error('Star Finder ping must be none, here, everyone, or role.');
 if(proof.trim().toLowerCase()!=='yes')throw Error('Review the ownership evidence in this ticket before entering YES.');
 if(!partnerPing.trim())throw Error('Enter the agreed partner ping, or none.');
 const other=cut(partnerPing.trim(),100),extra=cut(conditions?.trim(),500);
 Object.assign(p,{ourPing:mode,partnerPing:other,conditions:extra,terms:'Star Finder: '+(mode==='none'?'No ping':mode==='role'?'Partnership Pings role':'@'+mode)+' | Partner: '+other+(extra?' | '+extra:''),termsDecided:true,termsBy:staff,termsAt:time});
 return p;
}
export function adWait(d,user,tier,premium=false,time=now()){
 return Math.max(0,(d.lastAds[user]||0)+tier.cooldown*1000*cooldownMultiplier(d,user,premium)-time);
}
export function matches(r,filters){
 return Object.entries(filters).every(([k,v])=>!v||String(r[k]??'').toLowerCase().includes(String(v).toLowerCase()));
}
