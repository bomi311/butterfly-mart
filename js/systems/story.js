import {usableSnapshot} from "./story-checkpoint.js?v=9.0";
// A single continuing story, separate from per-shift measurements and practice.
import {STORY_STORES} from "../stages/story-stores.js?v=9.0";
export const PEOPLE=[
 {id:"yuna",name:"유나",role:"첫 출근",description:"낯선 밤, 새로운 인연을 만난다.",start:0,color:"#80aa8b",hair:"#59453f"},
 {id:"dohyun",name:"도현",role:"경력직",description:"익숙한 손님들 사이에서 뜻밖의 일을 마주한다.",start:1,color:"#8b9ec2",hair:"#353d4e"},
 {id:"seorin",name:"서린",role:"심야 근무",description:"새벽 배달이 끝나는 곳에서 이야기가 시작된다.",start:2,color:"#b09abf",hair:"#55444e"},
 {id:"jun",name:"준",role:"비가 그친 뒤",description:"잊혀진 골목을 다시 찾아간다.",start:4,color:"#c69b72",hair:"#4d403a",secret:true}
];
export const ENDINGS={
 dawn:{title:"비가 그친 새벽",text:"작은 친절들이 이어져 손님들에게 새로운 아침이 찾아왔다."},
 crossroads:{title:"엇갈린 약속",text:"모든 약속을 지키지는 못했지만, 누군가는 당신 덕분에 다시 시작할 수 있었다."},
 neighbour:{title:"낯선 이의 우산",text:"서로 무관해 보였던 손님들이 한 골목에서 만나고, 또 다른 인연을 만들었다."},
 quiet:{title:"평범한 퇴근길",text:"그날 밤은 조용히 지나갔다. 알아차리지 못한 사건들은 다른 미래로 흘러갔다."},
 return:{title:"다시 만난 사람들",text:"이전 근무에서 도왔던 사람들의 발걸음이 이어져 다른 편의점의 미래도 달라졌다."},
 midnight:{title:"시간 너머의 약속",text:"오래된 영수증이 가리킨 골목에서 잊혔던 약속을 되찾았다.",secret:true}
};
export const SECRETS={
 store:{title:"불이 켜진 마지막 골목",text:"오래된 영수증을 따라 평소에는 보이지 않던 편의점을 찾았다."},
 midnight:{title:"시간 너머의 약속",text:"숨겨진 편의점의 사건을 해결하고 새로운 미래를 만났다."},
 jun:{title:"준의 이야기",text:"밤길을 걸었던 배달원의 관점으로 새로운 이야기를 시작할 수 있게 되었다."}
};
export const personBy=id=>PEOPLE.find(p=>p.id===id);
export const newStory=()=>({active:null,endings:[],secrets:[]});
export const availablePeople=story=>PEOPLE.filter(p=>!p.secret||story.secrets.includes("jun"));
export const beginStory=id=>({character:id,store:personBy(id).start,path:[],next:[],receipt:false,phase:"work",variant:null});
export const findSecret=(story,id)=>{if(SECRETS[id]&&!story.secrets.includes(id))story.secrets.push(id);};
export function shiftOutcome(g){
 const r=g.run;
 return {store:g.stageIndex,resolved:!!r.returned,helped:!!r.gifted,guestPaid:!!r.served.guest,
  sales:Object.values(r.served).filter(Boolean).length,restocked:r.restocked,delivered:r.delivered,cleaned:r.cleaned,calm:r.calm,disruptions:r.disruptions,
  reason:r.result.reason,chain:r.result.chain.map(e=>({time:e.time,text:e.text})),score:r.result.score};
}
const untouched=o=>!o.resolved&&!o.helped&&!o.sales&&!o.restocked&&!o.delivered&&!o.cleaned&&!o.calm;
const uniq=a=>[...new Set(a)];
const ROUTES=[[1,2,3,4],[4,3,2,0],[4,1,3,0],[2,4,0,1],[0,2,1,3]];
export function whyOpen(active,i){
 const o=active?.path.at(-1);if(!o)return "";
 if(i===5)return "영수증 뒷면에 적힌 골목에 불이 켜졌다.";
 const b=ROUTES[o.store]||[];
 if(i===b[0]&&o.resolved)return "사건을 해결한 손님이 다음 근무지를 소개했다.";
 if(i===b[1]&&o.helped)return "도움을 받은 배달원이 다음 지점의 연락을 전했다.";
 if(i===b[2]&&(o.restocked||o.delivered||o.cleaned||o.calm))return "근무 중 처리한 업무로 다른 지점에서 지원을 요청했다.";
 return "퇴근길에 다른 지점의 근무 안내를 발견했다.";
}
export function nextChoices(active){
 const o=active.path.at(-1);if(!o)return [];
 const visited=new Set(active.path.map(p=>p.store)),options=[];
 const add=i=>{if(!visited.has(i)&&!options.includes(i))options.push(i);};
 // A receipt is only meaningful after a second act of help, not a menu unlock.
 if(active.receipt&&active.path.length>=2&&active.path.some(p=>p.resolved)&&o.helped)add(5);
 const branches=ROUTES[o.store]||[];
 if(o.resolved)add(branches[0]);if(o.helped)add(branches[1]);
 if(o.restocked||o.delivered||o.cleaned||o.calm)add(branches[2]);
 if(!options.length)add(branches[3]);
 if(!options.length&&o.store!==5)for(const i of branches)add(i);
 return options.filter(i=>Number.isInteger(i)&&i>=0&&i<STORY_STORES.length).slice(0,3);
}
export function finishShift(story,o){
 const a=story.active;
 if(!a||a.phase!=="work"||a.store!==o.store)return null;
 a.path.push(o);a.snapshot=null;
 const p=a.path,dead=p.length>=2&&p.slice(-2).every(untouched);
 const options=nextChoices(a);
 if(dead){a.phase="dead";a.next=[];return {dead:true};}
 // A regular route lasts three shifts, except a discovered special destination
 // can be visited for a fourth. The hidden store itself closes the story.
 if(o.store===5||p.length>=4||p.length>=3&&!options.includes(5)||!options.length){
  const solved=p.filter(x=>x.resolved).length,helps=p.filter(x=>x.helped).length;
  const key=o.store===5&&o.resolved?"midnight":activeCross(a)&&solved>=2?"return":solved===p.length&&helps>=2?"dawn":helps>=2?"neighbour":solved?"crossroads":"quiet";
  const e={key,character:a.character,path:p.map(x=>({...x})),receipt:a.receipt};
  const fingerprint=JSON.stringify([key,a.character,p.map(x=>[x.store,x.resolved,x.helped,x.guestPaid])]);
  const old=story.endings.findIndex(e=>e.fingerprint===fingerprint);
  if(old>=0)story.endings.splice(old,1);
  story.endings.unshift({...e,fingerprint});story.endings=story.endings.slice(0,100);
  if(key==="midnight"){findSecret(story,"midnight");findSecret(story,"jun");}
  a.phase="ending";a.next=[];a.ending=fingerprint;
  return {ending:e};
 }
 a.phase="travel";a.next=options;return {next:options};
}
function activeCross(a){return a.path.some(p=>p.helped&&p.store!==personBy(a.character).start&&PEOPLE.some(x=>x.id!==a.character&&x.start===p.store))&&a.path.length>=3;}
export function arrive(story,i){
 const a=story.active;if(!a||a.phase!=="travel"||!a.next.includes(i))return false;
 a.store=i;a.phase="work";a.next=[];a.variant=null;a.snapshot=null;
 if(i===5)findSecret(story,"store");return true;
}
// Explicit validation keeps malformed saved story data away from routing code.
const integer=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
const cleanText=(x,max=300)=>typeof x==="string"?x.slice(0,max):"";
const cleanOutcome=o=>{
 if(!o||!integer(o.store,0,5))return null;
 const n=k=>integer(o[k],0,1000000)?o[k]:0;
 return {store:o.store,resolved:o.resolved===true,helped:o.helped===true,guestPaid:o.guestPaid===true,sales:n("sales"),restocked:n("restocked"),delivered:n("delivered"),cleaned:n("cleaned"),calm:n("calm"),disruptions:n("disruptions"),score:n("score"),reason:cleanText(o.reason),chain:Array.isArray(o.chain)?o.chain.slice(0,30).filter(e=>e&&integer(e.time,0,60)&&typeof e.text==="string").map(e=>({time:e.time,text:cleanText(e.text)})):[]};
};
export function decodeStory(v){
 const out=newStory();if(!v||typeof v!=="object")return out;
 out.secrets=Array.isArray(v.secrets)?uniq(v.secrets.filter(k=>Object.hasOwn(SECRETS,k))):[];
 const canUse=id=>availablePeople(out).some(p=>p.id===id);
 if(Array.isArray(v.endings))for(const e of v.endings.slice(0,100)){
  if(!e||!Object.hasOwn(ENDINGS,e.key)||!personBy(e.character)||!Array.isArray(e.path))continue;
  const path=e.path.map(cleanOutcome);if(path.length<1||path.length>4||path.some(x=>!x))continue;
  const fingerprint=JSON.stringify([e.key,e.character,path.map(x=>[x.store,x.resolved,x.helped,x.guestPaid])]);
  out.endings.push({key:e.key,character:e.character,path,receipt:e.receipt===true,fingerprint});
 }
 const a=v.active;if(!a||!canUse(a.character)||!integer(a.store,0,5)||!["work","travel","ending","dead"].includes(a.phase)||!Array.isArray(a.path)||a.path.length>4)return out;
 const path=a.path.map(cleanOutcome);if(path.some(p=>!p)||new Set(path.map(p=>p.store)).size!==path.length)return out;
 if(a.phase==="work"&&path.some(p=>p.store===a.store)||a.phase!=="work"&&path.at(-1)?.store!==a.store)return out;
 const active={character:a.character,store:a.store,path,phase:a.phase,receipt:a.receipt===true,variant:integer(a.variant,0,2999)?a.variant:null,next:[]};
 if(a.phase==="travel"){active.next=nextChoices(active);if(!active.next.length)return out;}
 if(a.phase==="ending"){if(!out.endings.some(e=>e.fingerprint===a.ending))return out;active.ending=a.ending;}
 if(a.phase==="work"&&usableSnapshot(a.snapshot)&&a.snapshot.store===a.store&&a.snapshot.variant===active.variant)active.snapshot=a.snapshot;
 out.active=active;return out;
}
