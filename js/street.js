// Shared world geometry for the connected night neighbourhood.
import {LANDMARKS} from "./systems/town.js?v=28";
import {Mesh} from "./mesh.js?v=28";
import {BOUNDS} from "./stages/layout.js?v=28";
export const WORLD_SCALE=1.30;
export const EXIT={id:"exit",name:"퇴근 출입구",x:1.25,z:6.95,y:2.45};
export const DEPARTURE_BOUNDS={...BOUNDS,maxZ:7.1};
// The stores occupy separate blocks, facing their own sidewalks. Coordinates
// are shared by navigation, collision, doors, minimap and the actual meshes.
export const STREET_ORIGINS=[{x:-22,z:-18,dir:1},{x:2,z:-22,dir:1},{x:22,z:10,dir:-1},{x:-3,z:10,dir:-1},{x:-30,z:10,dir:-1},{x:27,z:-22,dir:1}];
export const STREET_CENTERS=STREET_ORIGINS.map(p=>p.x);
export const STORY_STREET_BOUNDS={minX:-43,maxX:40,minZ:-30,maxZ:25};
export const STREET_BOUNDS=STORY_STREET_BOUNDS;
export const streetPoint=(i,x,z)=>{const o=STREET_ORIGINS[i];return {x:o.x+x*o.dir,z:o.z+z*o.dir};};
export const streetDoor=i=>streetPoint(i,EXIT.x,7.12);
export const FRONT_WALLS=[{x:-3.98,z:6.44,w:9.15,d:.18,height:3.08,type:"wall"},{x:5.42,z:6.44,w:6.26,d:.18,height:3.08,type:"wall"}];
const blockObstacles=({x,z,dir})=>[{x,z:z+dir,w:17.15,d:10.7,height:4.2},{x:x-6.5*dir,z:z+10.1*dir,w:1.35,d:.8,height:.8},{x:x+7.1*dir,z:z+11.1*dir,w:.75,d:.75,height:3.6}];
export const STREET_ROADS=[{x:-1.5,z:-3,w:83,d:5.8},{x:-1.5,z:21.5,w:83,d:5.1},{x:14,z:-3,w:5.6,d:55},{x:-16.5,z:10,w:5,d:26},{x:-10,z:-16.5,w:4.6,d:23}];
export const STREET_PARK={x:-11,z:-7.7,w:5.2,d:3.2};
export const STREET_FURNITURE=[{x:-11,z:-7.7,w:2.1,d:1.25,height:.65},{x:7.5,z:1.5,w:.9,d:.9,height:3.5},{x:34,z:2,w:.9,d:.9,height:3.5},{x:-36,z:-7.4,w:1.5,d:.9,height:2.1},{x:-39,z:-23,w:.55,d:.55,height:3.5}];
const worldColliders=[null,null,null,...[3,4,5,6].map(count=>[...STREET_ORIGINS.slice(0,count).flatMap(blockObstacles),...STREET_FURNITURE,...LANDMARKS.flatMap(p=>[{x:p.x,z:24.4,w:1.9,d:.65,height:.8},{x:p.bx,z:p.bz,w:p.w,d:5.7,height:p.h}])])];
export const streetObstacles=count=>worldColliders[count]||worldColliders[6];
export const STREET_OBSTACLES=streetObstacles(6);
export function makeStreet(stages,open=null,showSecret=false,scheduled=open){
 const m=new Mesh(),glow=new Mesh(),lamp=new Mesh(),signs=[];
 const ground=STORY_STREET_BOUNDS,span=ground.maxX-ground.minX,depth=ground.maxZ-ground.minZ;
 m.lightMode="outdoor";glow.lightMode="glow";lamp.lightMode="lamp";
 m.box(-1.5,-.12,-2.5,span+3,.22,depth+3,"#a8ada3");
 for(const road of STREET_ROADS){
  m.box(road.x,-.04,road.z,road.w,.10,road.d,"#4d5866");
  if(road.w>road.d){for(let x=road.x-road.w/2+2;x<road.x+road.w/2;x+=3.9)m.box(x,.025,road.z,1.75,.022,.10,"#dacf9e");}
  else{for(let z=road.z-road.d/2+2;z<road.z+road.d/2;z+=3.9)m.box(road.x,.025,z,.10,.022,1.75,"#dacf9e");}
 }
 for(const x of [-16.5,14])for(let j=0;j<7;j++)m.box(x,.045,-5.4+j*.70,2.8,.025,.28,"#e2ded0");
 // Small park, planters, benches, street lights, and surrounding apartment blocks.
 const park=STREET_PARK;m.box(park.x,.06,park.z,park.w,.16,park.d,"#7e9975");
 m.box(park.x,.35,park.z,2.1,.6,1.25,"#b7b4a0");m.box(park.x,.69,park.z,1.65,.08,.88,"#75a0b3");
 m.cylinder(park.x,.9,park.z,.13,.23,.45,"#d8ded3");
 const tree=(x,z)=>{m.cylinder(x,1.10,z,.17,.24,2.2,"#766452");m.sphere(x,2.9,z,1.22,1.36,1.22,"#638c75",10,6);m.sphere(x+.52,3.25,z-.15,.87,.91,.87,"#8baf86",10,6);};
 tree(7.5,1.5);tree(34,2);tree(-39,-23);
 m.box(-36,1,-7.4,1.5,2,.9,"#344b6b");glow.box(-36,1.42,-6.91,1.15,.76,.09,"#d5c8a8");m.box(-36,.46,-6.88,.7,.20,.12,"#d1a46a");
 for(let x=-43;x<=40;x+=7.5){
  const h=4+((Math.round((x+43)/7.5))%4)*1.35;
  for(const z of [-35]){
   m.box(x,h/2,z,6.8,h,5.2,"#596778");
   for(let j=0;j<2;j++)for(let k=1;k<h-1;k+=1.6)glow.box(x-1.25+j*2.5,k,z+(z<0?2.62:-2.62),.85,.66,.09,"#e8ca95");
  }
 }
 for(const p of LANDMARKS){
  const x=p.bx,z=p.bz,w=p.w,h=p.h;
  m.box(x,h/2,z,w,h,5.7,p.color);
  m.box(x,h+.09,z,w+.3,.22,6.0,"#596b82");
  if(p.kind==="clinic"){
   m.box(x,3.0,z-2.90,w-.6,.50,.10,"#649a97");
   m.box(x,3.72,z-2.94,.34,1.02,.10,"#c65c63");m.box(x,3.72,z-2.95,1.02,.34,.10,"#c65c63");
   for(const k of [-4,4])glow.box(x+k,1.7,z-2.91,2.1,1.45,.08,"#b0d5d6");
  }else if(p.kind==="apartment"){
   for(let floor=0;floor<4;floor++)for(let j=0;j<4;j++){const xx=x-5.1+j*3.4,yy=1.65+floor*2.05;glow.box(xx,yy,z-2.9,1.75,1.18,.08,"#c8bfa5");m.box(xx,yy-.65,z-3.05,2.05,.17,.40,"#7789a1");m.box(xx,yy-.42,z-3.22,2.05,.35,.075,"#adbacb");}
  }else{
   for(let j=-2;j<=2;j++){m.box(x,h+.12+(.55*(2-Math.abs(j))),z+j*1.2,w+.45,.23,1.30,"#99725f");}
   for(const j of [-3.2,3.2]){glow.box(x+j,2.0,z-2.90,1.5,1.15,.08,"#e5c798");m.box(x+j,1.36,z-3.0,1.7,.17,.36,"#b88c6a");}
  }
  m.box(x+2.3,1.10,z-2.91,1.65,2.2,.08,"#425267");
  m.box(x,.10,24.4,2.10,.18,.73,"#89969b");m.box(x,.52,24.4,1.85,.14,.58,"#bc956d");for(const d of [-.70,.70])m.box(x+d,.29,24.4,.11,.44,.47,"#596977");
  signs.push({id:"sign-"+p.id,target:p.id,text:p.short+" · 휴식",x:p.x,y:1.65,z:p.z,type:"street-shop"});
 }
 const colors=["#719e89","#8999b8","#b89a72","#65a8b0","#a87a55","#857da2"];
 stages.forEach((s,i)=>{
   const {x,z:dz,dir}=STREET_ORIGINS[i],c=colors[i],eligible=!open||open.includes(i),lit=!scheduled||scheduled.includes(i);
   const at=mesh=>new Proxy(mesh,{get(target,key){
      if(key==="box"||key==="sphere"||key==="cylinder")return (px,y,z,...args)=>target[key](x+(px-x)*dir,y,dz+z*dir,...args);
      return target[key];
   }});
   const b=at(m),g=at(glow),l=at(lamp);
   if(i===5&&!showSecret){b.box(x,2,1,17.15,4,10.7,"#56666a");return;}
   b.box(x,1.96,1,17.15,3.92,10.7,["#d8d6c1","#c7cfdb","#e5d6c3","#b9ced1","#d4c3ae","#d4c9e3"][i]);
   b.box(x,4.0,1.1,17.7,.35,11.1,c);
   if(i%2===0)b.box(x,4.35,1.2,13,.45,7.8,c);else for(const j of [-5,0,5])b.box(x+j,4.24,1,3.2,.26,7.1,"#acb2b5");
   b.box(x,3.4,6.47,17.2,.72,.26,c);
   b.box(x,2.98,6.65,17.5,.12,.34,"#f5eacb");
   for(const a of [-6.1,-2.7,4.75,7.1]){
    (lit?g:b).box(x+a,1.6,6.40,a===7.1?1.65:2.9,2.36,.15,lit?"#f8e5b7":"#657675");
    b.box(x+a,1.6,6.50,.075,2.36,.06,c);
    b.box(x+a,.43,6.53,a===7.1?1.6:2.8,.12,.08,"#71817b");
    for(let j=-1;j<=1;j++)b.box(x+a+j*.46,.95,6.52,.25,.38,.07,["#92b8a1","#d8a67d","#aba3bb"][j+1]);
   }
   b.box(x+1.25,1.28,6.46,1.92,2.55,.14,lit?"#435d5c":"#374540");
   b.box(x+.32,1.3,6.56,.12,2.62,.17,c);
   b.box(x+2.18,1.3,6.56,.12,2.62,.17,c);
   b.box(x+1.25,.035,6.97,2.15,.07,.9,"#607c73");
   b.box(x-6.5,.48,10.1,1.35,.17,.68,"#b7875e");
   for(const d of [-.48,.48])b.box(x-6.5+d,.22,10.1,.12,.44,.5,"#51666a");
   b.box(x+7.1,1.7,11.1,.16,3.4,.16,"#60584e");
   b.sphere(x+7.1,3.2,11.1,.85,.82,.85,"#638e77");
   b.box(x-8.9,1.9,11.2,.10,3.8,.10,"#53666b");
   l.box(x-8.9,3.85,11.2,.65,.18,.45,"#fff0ba");
   // Layered pavement and canopy provide readable outside-space detail.
   b.box(x,0.02,8.04,17.15,.045,3.1,"#b5b4ad");
   for(let j=-7.2;j<8;j+=1.2)b.box(x+j,.048,8.04,.025,.012,3.1,"#939b9d");for(const k of [7.35,8.35,9.35])b.box(x,.047,k,17.15,.012,.025,"#939b9d");
   b.box(x,2.90,6.99,17.5,.12,.94,c);
   signs.push({id:"street-sign-"+i,target:eligible?"store-"+i:null,text:s.store+(open?(lit?" · 근무 가능":eligible?" · 근무 전":" · 모집 없음"):""),x:x+1.25*dir,z:6.89*dir+dz,y:3.4,type:"street-shop"});
 });
 return {mesh:m,glow,lamp,signs};
}
