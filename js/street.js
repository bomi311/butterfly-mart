// Shared world geometry for the connected night neighbourhood.
import {Mesh} from "./mesh.js?v=24";
import {BOUNDS} from "./stages/layout.js?v=24";
export const WORLD_SCALE=1.30;
export const EXIT={id:"exit",name:"퇴근 출입구",x:1.25,z:6.95,y:2.45};
export const DEPARTURE_BOUNDS={...BOUNDS,maxZ:7.1};
export const STREET_BOUNDS={minX:-35,maxX:35,minZ:6.7,maxZ:17.5};
export const STORY_STREET_BOUNDS={minX:-57,maxX:79,minZ:6.7,maxZ:17.5};
export const STREET_CENTERS=[-22,0,22,44,-44,66];
export const streetDoor=(i)=>({x:STREET_CENTERS[i]+1.25,z:7.12});
export const FRONT_WALLS=[{x:-3.98,z:6.44,w:9.15,d:.18,height:3.08,type:"wall"},{x:5.42,z:6.44,w:6.26,d:.18,height:3.08,type:"wall"}];
export const STREET_OBSTACLES=STREET_CENTERS.flatMap(x=>[{x:x-6.5,z:10.1,w:1.1,d:.8,height:.8},{x:x+7.1,z:11.1,w:.75,d:.75,height:3.6}]);
export function makeStreet(stages,open=null,showSecret=false,scheduled=open){
 const m=new Mesh(),glow=new Mesh(),lamp=new Mesh(),signs=[],wide=stages.length>3,span=wide?140:74,center=wide?11:0;
 m.lightMode="outdoor";glow.lightMode="glow";lamp.lightMode="lamp";
 m.box(center,-.1,12,span,.2,12,"#b3b9ad");
 m.box(center,-.09,15.6,span,.16,4.7,"#53656a");
 m.box(center,.04,13.1,span,.12,.25,"#e2ddc9");
 // Quiet residential skyline and street furniture beyond the playable road.
 for(let x=wide?-57:-39;x<=(wide?79:39);x+=6.5){
   const h=3.2+((Math.round((x+39)/6.5))%4)*.8;
   m.box(x,h/2,21.9,5.7,h,5.1,"#52656c");
   for(let z=0;z<2;z++)glow.box(x-.8+z*1.6,h*.66,19.29,.75,.60,.10,"#e6ca90");
 }
 for(const center of [-11,11])for(let j=0;j<7;j++)m.box(center,.009,13.5+j*.60,1.9,.025,.26,"#e3ded0");
 for(let x=wide?-57:-35;x<(wide?79:36);x+=3.3)m.box(x,.006,15.6,1.6,.015,.10,"#d5cf8e");
 const colors=["#719e89","#8999b8","#b89a72","#65a8b0","#a87a55","#857da2"];
 stages.forEach((s,i)=>{
   const x=STREET_CENTERS[i],c=colors[i],eligible=!open||open.includes(i),lit=!scheduled||scheduled.includes(i);
   if(i===5&&!showSecret){m.box(x,2,1,17.15,4,10.7,"#56666a");return;}
   m.box(x,1.96,1,17.15,3.92,10.7,"#d8d6c1");
   m.box(x,4.0,1.1,17.7,.35,11.1,c);
   m.box(x,3.4,6.47,17.2,.72,.26,c);
   m.box(x,2.98,6.65,17.5,.12,.34,"#f5eacb");
   for(const a of [-6.1,-2.7,4.75,7.1]){
    (lit?glow:m).box(x+a,1.6,6.40,a===7.1?1.65:2.9,2.36,.15,lit?"#f8e5b7":"#657675");
    m.box(x+a,1.6,6.50,.075,2.36,.06,c);
    m.box(x+a,.43,6.53,a===7.1?1.6:2.8,.12,.08,"#71817b");
    for(let j=-1;j<=1;j++)m.box(x+a+j*.46,.95,6.52,.25,.38,.07,["#92b8a1","#d8a67d","#aba3bb"][j+1]);
   }
   m.box(x+1.25,1.28,6.46,1.92,2.55,.14,lit?"#435d5c":"#374540");
   m.box(x+.32,1.3,6.56,.12,2.62,.17,c);
   m.box(x+2.18,1.3,6.56,.12,2.62,.17,c);
   m.box(x+1.25,.035,6.97,2.15,.07,.9,"#607c73");
   m.box(x-6.5,.48,10.1,1.35,.17,.68,"#b7875e");
   for(const d of [-.48,.48])m.box(x-6.5+d,.22,10.1,.12,.44,.5,"#51666a");
   m.box(x+7.1,1.7,11.1,.16,3.4,.16,"#60584e");
   m.sphere(x+7.1,3.2,11.1,.85,.82,.85,"#638e77");
   m.box(x-8.9,1.9,11.2,.10,3.8,.10,"#53666b");
   lamp.box(x-8.9,3.85,11.2,.65,.18,.45,"#fff0ba");
   // Layered pavement and canopy provide readable outside-space detail.
   m.box(x,0.004,7.43,17.15,.023,1.25,"#9fa7a7");
   for(let j=-7.2;j<8;j+=1.2)m.box(x+j,.023,7.43,.025,.012,1.25,"#768a8b");
   m.box(x,2.90,6.99,17.5,.12,.94,c);
   signs.push({id:"street-sign-"+i,target:eligible?"store-"+i:null,text:s.store+(open?(lit?" · 근무 가능":eligible?" · 근무 전":" · 모집 없음"):""),x:x+1.25,z:6.89,y:3.4,type:"street-shop"});
 });
 return {mesh:m,glow,lamp,signs};
}
