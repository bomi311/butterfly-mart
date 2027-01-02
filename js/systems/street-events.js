import {streetDoor,STREET_ORIGINS} from "../street.js?v=28";
import {balance,PACK_PRICE,won} from "./economy.js?v=28";
export const ENCOUNTERS=[
 {name:"소매치기 소동",person:"지갑을 잃어버린 주민",object:"떨어진 지갑",color:"#996579",reward:500,ask:"지갑을 누가 가져간 것 같아요… 혹시 주변에 떨어져 있나요?",thanks:"제 지갑이 맞아요! 정말 고마워요."},
 {name:"떨어진 장바구니",person:"장바구니를 찾는 주민",object:"장바구니",color:"#c2a16c",reward:300,ask:"장바구니를 놓쳤어요. 주변을 좀 봐 주시겠어요?",thanks:"덕분에 장바구니를 찾았어요. 고마워요!"},
 {name:"낯선 골목",person:"길을 잃은 주민",object:null,color:"#8da4c7",reward:0,ask:"이 동네 편의점은 어디로 가야 하나요?",thanks:"이제 길을 알겠어요. 감사해요!"}
];
const phases=["open","carrying","helped"];
export function decodeEncounter(v){
 if(!v||!Number.isInteger(v.kind)||!ENCOUNTERS[v.kind]||!phases.includes(v.status))return null;
 return {kind:v.kind,status:v.status,vendorBought:v.vendorBought===true,asked:v.asked===true};
}
export function ensureEncounter(a){
 if(!a||a.phase!=="travel")return null;
 // Each route gives a different small incident; never spawn a second reward
 // for reloading or walking back through the same area.
 a.street??={kind:(a.path.length-1+a.store)%ENCOUNTERS.length,status:"open",vendorBought:false,asked:false};
 return a.street;
}
export function encounterPositions(a){
 const d=streetDoor(a.store),dir=STREET_ORIGINS[a.store].dir;
 return {npc:{x:d.x+3.5*dir,z:d.z+2.6*dir},object:{x:d.x+5.2*dir,z:d.z+3.6*dir},vendor:{x:d.x-3.6*dir,z:d.z+1.5*dir,dir}};
}
export function eventPoints(g){
 const a=g.activeStory,e=a?.street;if(!e||g.scene!=="street")return [];
 const d=ENCOUNTERS[e.kind],p=encounterPositions(a),points=[];
 if(e.status!=="helped")points.push({id:"street-npc",name:d.person,...p.npc,y:2.1,face:Math.PI,streetActor:true});
 if(e.status==="open"&&d.object)points.push({id:"street-object",name:d.object,...p.object,y:.40});
 if(!e.vendorBought)points.push({id:"street-vendor",name:"지원 물품 자판기 · "+won(PACK_PRICE),...p.vendor,y:1.7});
 return points;
}
export function streetHint(g,id){
 const e=g.activeStory?.street;
 if(id==="street-object")return "주워 들기";
 if(id==="street-vendor")return "음료 지원 물품 구매 · "+won(PACK_PRICE);
 if(id==="street-npc")return e?.status==="carrying"?"주인에게 돌려주기":ENCOUNTERS[e?.kind]?.object?"이야기 듣기":"길 알려주기";
 return null;
}
export function tickEncounter(g){
 const a=g.activeStory,e=a?.street;if(!e||e.status==="helped"||e.asked)return;
 const p=encounterPositions(a).npc;
 if(Math.hypot(g.player.x-p.x,g.player.z-p.z)<4){e.asked=true;g.announce(ENCOUNTERS[e.kind].ask);g.emitSound("street");g.save();}
}
export function interactStreet(g,id){
 const a=g.activeStory,e=a?.street;if(!e||!id.startsWith("street-"))return false;
 const d=ENCOUNTERS[e.kind];g.inputCount++;
 if(id==="street-object"&&e.status==="open"&&d.object){e.status="carrying";g.announce(d.object+"을 주웠어요. 주인에게 돌려주세요.");g.emitSound("pickup");}
 else if(id==="street-npc"&&e.status!=="helped"){
  if(d.object&&e.status!=="carrying"){e.asked=true;g.announce(d.ask);}
  else{e.status="helped";a.wallet=balance(a.wallet)+d.reward;g.announce(d.thanks+(d.reward?" · 답례 "+won(d.reward):"")+" · 다음 손님 대기 +3초");g.emitSound("success");}
 }else if(id==="street-vendor"&&!e.vendorBought){
  if(balance(a.wallet)<PACK_PRICE){g.announce("내 지갑에 "+won(PACK_PRICE)+"이 필요해요.");return true;}
  a.wallet-=PACK_PRICE;e.vendorBought=true;g.announce("지원 물품 구매 · 다음 매장 음료 +1");g.emitSound("pickup");
 }
 g.save();return true;
}
export function finalizeStreet(a){
 if(!a?.street)return;
 const e=a.street,o=a.path.at(-1);if(o){o.streetKind=e.kind;o.streetHelp=e.status==="helped";o.streetPack=e.vendorBought;}
 a.street=null;a.streetPosition=null;
}
