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
export const now=()=>Date.now();
export const uid=()=>randomUUID().replaceAll('-','').slice(0,12);
export const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
export function defaults(){
 return {schema:1,config:{tiers:structuredClone(tiers),rewards:structuredClone(rewards),channels:{},roles:{},
  minAgeDays:7,reviewRequired:true,allowMultiple:false,premiumCooldown:0.5,partnerCooldown:86400,ticketIdleHours:72,weeklyFeature:false,adLifetimeDays:14,partnerTerms:[{max:600,terms:'Negotiate with staff; no automatic ping'},{max:2000,terms:'Negotiate with staff; no automatic ping'},{max:null,terms:'Negotiate with staff; no automatic ping'}]},
  servers:{},invites:{},bonus:{},inviteSnapshot:{},votes:{},reviews:{},tickets:{},partnerships:{},launches:{},jobs:{},features:{},scheduled:{},giveaways:{},reports:{},blacklist:{},lastAds:{},premium:{},panels:{},profiles:{},monthly:{},version:1};
}
export class Store {
 constructor(dir,guild){
  fs.mkdirSync(dir,{recursive:true}); this.file=path.join(dir,guild+'.json');
  const d=defaults();
  if(fs.existsSync(this.file)){const saved=JSON.parse(fs.readFileSync(this.file,'utf8'));this.data={...d,...saved,config:{...d.config,...saved.config}};}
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
export function adWait(d,user,tier,premium=false,time=now()){
 return Math.max(0,(d.lastAds[user]||0)+tier.cooldown*1000*(premium?d.config.premiumCooldown:1)-time);
}
export function matches(r,filters){
 return Object.entries(filters).every(([k,v])=>!v||String(r[k]??'').toLowerCase().includes(String(v).toLowerCase()));
}
