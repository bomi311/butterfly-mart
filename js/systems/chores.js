// Optional real store duties: physically carry deliveries, clean after diners,
// and respond to a disruptive customer before the incident escalates.
import {clean,cleaningPoints} from "./cleaning.js?v=28";
import {milestone} from "./timeline.js?v=28";
export const LOAD={id:"delivery",name:"외부 물류 · 하역 상자",x:4.2,z:8.65,y:.95};
export const DELIVERY_STOCK={id:"delivery-stock",name:"창고 물류 적재대",x:-6.65,z:-4.6,y:1.4};
export const SHIFT_BOUNDS={minX:-8.2,maxX:8.2,minZ:-6.15,maxZ:10.45};
export const PATIO_WALLS=[{x:-4.15,z:6.44,w:8.85,d:.18,height:3.08,type:"wall"},{x:5.39,z:6.44,w:6.32,d:.18,height:3.08,type:"wall"}];
export function addMess(g,kind,x,z){
 const r=g.run;if(!r||r.mess.some(m=>m.kind===kind))return;
 r.mess.push({id:"mess-"+kind,name:kind==="broken"?"떨어진 상품 · 정리":"취식 쓰레기 · 청소",kind,x,z,y:.18});
 g.announce(kind==="broken"?"상품이 바닥에 떨어졌어요!":"손님이 쓰레기를 남겼어요.");
}
export function chorePoints(g){
 const r=g.run;if(!r||g.tutorial)return [];
 return [...r.mess,...cleaningPoints(g),...(g.stage.id>=2&&r.deliveries>0?[LOAD]:[]),...(r.inventory.hand==="delivery-box"?[DELIVERY_STOCK]:[])];
}
export function choreInteraction(g,id){
 const r=g.run,i=r.inventory;
 if(clean(g,id))return true;
 if(id==="delivery"){
   if(i.hand)g.announce("손에 든 물건을 먼저 내려놓으세요.");
   else if(r.deliveries>0){r.deliveries--;i.take("delivery-box");g.announce("물류 상자를 집었어요. 창고에 직접 운반하세요.");}
   return true;
 }
 if(id==="delivery-stock"){
   if(i.hand==="delivery-box"){i.consume();i.boxes+=2;r.delivered++;i.money+=500;milestone(g,"delivery-"+r.delivered,"외부 물류를 창고에 적재함");g.announce("물류 적재 완료 · 재고 +2 · 업무 보너스 500");}
   else g.announce("외부 하역장에서 물류 상자를 가져오세요.");
   return true;
 }
 if(id.startsWith("mess-")){
   const n=r.mess.findIndex(m=>m.id===id);if(n<0)return true;
   if(i.hand){g.announce("청소하려면 먼저 손을 비우세요.");return true;}
   const [m]=r.mess.splice(n,1);r.cleaned++;i.money+=300;milestone(g,m.id,m.name+" 완료");g.announce("정리 완료 · 업무 보너스 300");return true;
 }
 if(id==="rude"){
   const a=r.actors.rude;
   if(!a||a.state==="leaving")return true;
   if(!a.calmed){a.calmed=true;g.speak(id,"알겠어요. 그래도 다음에는 빨리 부탁해요.");r.calm++;i.money+=300;milestone(g,"calmed","항의하는 손님을 진정시킴");}
   a.state="leaving";a.goal=null;a.route=[];return true;
 }
 if(id==="diner"){g.speak(id,"여기서 잠깐 먹고 갈게요.");return true;}
 return false;
}
