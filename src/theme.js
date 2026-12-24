import {slug} from './core.js';

export const themes=['star','clean','classic'];
const categoryIcons={
 'START HERE':'🌟','COMMUNITY':'🌌','PARTNERS & RECRUITMENT':'🤝','REWARDS & PREMIUM':'🎁','STAR BOOSTERS':'💜',
 'STAR FINDER STAFF':'🛡️','STAFF DEPARTMENTS':'🗂️','RANKED ADVERTISING':'🏆','SUPPORT TICKETS':'🎫'
};
const channelIcons={
 welcome:'👋',rules:'📜',announcements:'📢',rolepanel:'🎨',register:'📝',support:'🎫',
 general:'💬',search:'🔎',featured:'⭐',launches:'🚀',votes:'🏆',reviews:'💭',activityboard:'📈',
 partnerrequests:'📩',partners:'🤝',recruitment:'📋',profiles:'👤',
 giveaways:'🎉',inviteboard:'📊',premium:'👑',premiumad:'🔒',premiumads:'💎',
 boosterperks:'💜',boosterlounge:'🌙',boosterads:'💫',boosterpartners:'✨',boostergiveaways:'🎊',
 approvals:'✅',partnerreview:'🤝',reviewqueue:'🔍',reports:'🚨',logs:'📑',transcripts:'🗃️',modlogs:'⚖️',
 staffchat:'💬',managementchat:'👑',partnershipchat:'🤝',advertisingchat:'📣',moderationchat:'🛡️',
 communitychat:'🌌',supportchat:'🎧',partnertranscripts:'📁',adtranscripts:'📁',modtranscripts:'📁',supporttranscripts:'📁'
};
const rankIcons={copper:'🟤',bronze:'🥉',gold:'🥇',platinum:'💿',diamond:'💎',emerald:'🟢',ruby:'🔴',sapphire:'🔵',amethyst:'🟣',obsidian:'🌑',mythic:'🔥',celestial:'🌙',stellar:'🌟'};
const ticketIcons={partnership:'🤝',registration:'📝',general:'🎫',premium:'👑',purchase:'💳',appeal:'⚖️',report:'🚨'};
const alphabet='abcdefghijklmnopqrstuvwxyz';
const caps=[...'ᴀʙᴄᴅᴇꜰɢʜɪᴊᴋʟᴍɴᴏᴘǫʀꜱᴛᴜᴠᴡxʏᴢ'];
export function smallCaps(text){return text.toLowerCase().replace(/[a-z]/g,c=>caps[alphabet.indexOf(c)]);}
export function boldCaps(text){return text.toUpperCase().replace(/[A-Z]/g,c=>String.fromCodePoint(0x1d5d4+c.charCodeAt(0)-65));}
export function categoryName(name,theme='star'){
 return theme==='classic'?name:(categoryIcons[name]||'✦')+'・'+boldCaps(name);
}
export function channelName(key,name,theme='star',rank=false){
 if(theme==='classic')return name;
 const icon=(rank?rankIcons[key]:channelIcons[key])||'✦';
 return icon+'・'+(theme==='clean'?name:smallCaps(name));
}
export const categoryAliases=name=>[...new Set(themes.map(t=>categoryName(name,t)))];
export const channelAliases=(key,name,rank=false)=>[...new Set(themes.map(t=>channelName(key,name,t,rank)))];
export function ticketName(category,id,theme='star'){
 const original='ticket-'+slug(category)+'-'+id.slice(0,5);
 if(theme==='classic')return original;
 // Keep ticket identifiers in ASCII so staff can easily copy/search them.
 const label='ticket-'+slug(category);
 return (ticketIcons[category]||'🎫')+'・'+(theme==='clean'?label:smallCaps(label))+'-'+id.slice(0,5);
}
