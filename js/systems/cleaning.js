// Physical housekeeping. The single carried-item slot prevents a tool and parcel
// being held simultaneously. Dirty spots progress through distinct operations.
import {milestone} from "./timeline.js?v=27";
export const CLEANING_RACK={id:"cleaning-rack",x:-7.86,z:-1.30,w:.38,d:.89,height:1.25};
export const TRASH_BIN={id:"trash-bin",name:"쓰레기통",x:-4.45,z:5.66,y:.95,approach:{x:-4.45,z:5.00},w:.51,d:.47,height:.80};
export const toolKind=k=>["broom","mop"].includes(k);
export const needsTool=m=>m.kind==="opening"||m.kind==="broken"?"broom":m.kind==="closing"?"mop":null;
export function toolAvailable(r,k){return r.inventory.hand!==k&&!r.inventory.dropped.some(d=>d.kind===k);}
export function trashCarry(r){return r.trashSource??null;}
const toolName=k=>k==="broom"?"빗자루":"물걸레";
export function cleaningPoints(g){
 if(!g.run||!g.storyMode||g.tutorial)return [];
 const r=g.run,tools=["broom","mop"].map((k,j)=>({id:k,name:toolName(k)+" · "+(toolAvailable(r,k)?"보관 중":r.inventory.hand===k?"반납 가능":"바닥에 내려놓음"),x:-7.16,z:-1.60+j*.52,visualX:CLEANING_RACK.x,visualZ:-1.60+j*.52,y:1.35}));
 return [...tools,{...TRASH_BIN,...TRASH_BIN.approach,visualX:TRASH_BIN.x,visualZ:TRASH_BIN.z}];
}
export function cleaningHint(g,id){
 if(!g.storyMode||g.tutorial||!g.run)return null;
 const r=g.run,h=r.inventory.hand;
 if(toolKind(id))return h===id?toolName(id)+" 반납":toolAvailable(r,id)?toolName(id)+" 집기":"도구 위치 확인";
 if(id==="trash-bin")return h==="trash-bag"?"쓰레기 버리기":"쓰레기통 확인";
 const m=r.mess.find(m=>m.id===id);if(!m)return null;
 if(m.kind==="pile"||m.kind==="trash")return h?"먼저 손을 비우세요":"쓰레기 줍기";
 const need=needsTool(m);return h===need?(need==="mop"?"물걸레질":"빗자루로 쓸기")+" · "+(m.progress??0)+"/"+(need==="mop"?3:2):toolName(need)+" 가져오기";
}
function reward(g,id,name){
 const r=g.run;if(r.milestones.some(m=>m.type===id))return;
 r.cleaned++;r.inventory.money+=300;milestone(g,id,name+" 완료");g.announce("청소 완료 · 업무 보너스 300점");g.emitSound("pickup");
}
export function clean(g,id){
 if(!g.storyMode||g.tutorial||!g.run)return false;
 const r=g.run,i=r.inventory,h=i.hand;
 if(toolKind(id)){
  if(h===id){i.consume();g.announce(toolName(id)+" 반납 완료");}
  else if(h)g.announce("먼저 손에 든 물건을 F로 내려놓으세요.");
  else if(toolAvailable(r,id)){i.take(id);g.announce(toolName(id)+" 집음 · 오염된 바닥에서 E를 누르세요.");}
  else g.announce("이미 꺼낸 도구입니다. 바닥을 확인하세요.");
  return true;
 }
 if(id==="trash-bin"){
  if(h==="trash-bag"&&r.trashSource){i.consume();const {id,name}=r.trashSource;r.trashSource=null;reward(g,id,name);}
  else g.announce("쓰레기를 담아 가져오면 버릴 수 있어요.");
  return true;
 }
 const m=r.mess.find(m=>m.id===id);
 if(!m)return false;
 if(m.kind==="pile"||m.kind==="trash"){
  if(h||r.trashSource){g.announce("손을 비우거나 먼저 주운 쓰레기를 쓰레기통에 버리세요.");return true;}
  r.trashSource={id:m.id,name:m.name.split(" · ")[0]};r.mess=r.mess.filter(v=>v!==m);i.take("trash-bag");g.announce("쓰레기를 주웠어요 · 쓰레기통까지 가져가 E");return true;
 }
 const tool=needsTool(m);
 if(h!==tool){g.announce(toolName(tool)+"가 필요해요 · 청소도구 보관대로 가세요.");return true;}
 m.progress=(m.progress??0)+1;r.cleanAction={kind:tool,until:g.elapsed+.45};
 if(m.progress<(tool==="mop"?3:2)){g.announce((tool==="mop"?"물걸레질":"빗자루로 쓸기")+" · "+m.progress+"/"+(tool==="mop"?3:2));return true;}
 if(tool==="mop"){r.mess=r.mess.filter(v=>v!==m);reward(g,m.id,m.name);}
 else {m.kind="pile";m.name=m.name.split(" · ")[0]+" · 모은 쓰레기";m.progress=0;g.announce("먼지를 모았어요. 빗자루를 반납하거나 내려놓고 쓰레기를 주우세요.");}
 return true;
}
