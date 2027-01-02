// A deterministic day/night cycle tied only to the game's simulated clock.
// Sky colors and surface illumination are shared by WebGL and Canvas.
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const PALETTES=[
 {hour:0,top:[9,17,41],horizon:[47,61,99],light:[.39,.46,.65]},
 {hour:4.5,top:[15,23,53],horizon:[58,72,112],light:[.43,.49,.67]},
 {hour:5.5,top:[54,72,125],horizon:[241,148,128],light:[.69,.60,.70]},
 {hour:7.5,top:[93,171,233],horizon:[255,231,190],light:[.99,.91,.85]},
 {hour:12,top:[68,157,232],horizon:[210,242,255],light:[1.10,1.10,1.09]},
 {hour:15.5,top:[83,162,226],horizon:[230,242,255],light:[1.08,1.06,1.02]},
 {hour:17.5,top:[99,92,155],horizon:[255,161,99],light:[.87,.70,.65]},
 {hour:19,top:[20,30,68],horizon:[76,72,111],light:[.48,.48,.66]},
 {hour:21,top:[9,17,41],horizon:[47,61,99],light:[.39,.46,.65]},
 {hour:24,top:[9,17,41],horizon:[47,61,99],light:[.39,.46,.65]}
];
const color=v=>"rgb("+v.map(n=>Math.round(n)).join(",")+")";
export function skyAt(minutes){
 const h=(((minutes%1440)+1440)%1440)/60;
 let end=PALETTES.findIndex(p=>p.hour>h);if(end<1)end=PALETTES.length-1;
 const a=PALETTES[end-1],b=PALETTES[end],t=smooth((h-a.hour)/(b.hour-a.hour));
 const top=mix(a.top,b.top,t),horizon=mix(a.horizon,b.horizon,t),outdoor=mix(a.light,b.light,t);
 const daylight=smooth((h-5)/2)*(1-smooth((h-17)/2));
 // East (+X) to west (-X). The bodies stay in world directions, not the HUD.
 const sunPhase=clamp((h-5.5)/12.6),moonPhase=((h+6)%24)/12;
 const sunAngle=Math.PI/2+sunPhase*Math.PI,moonAngle=-Math.PI/2+clamp(moonPhase)*Math.PI;
 const sunElevation=(8+35*Math.sin(Math.PI*sunPhase))*Math.PI/180;
 const moonElevation=(14+21*Math.sin(Math.PI*clamp(moonPhase)))*Math.PI/180;
 const sunOpacity=smooth((h-5.1)/.8)*(1-smooth((h-17.7)/.75));
 const stars=1-daylight;
 return {h,top:color(top),horizon:color(horizon),daylight,stars,
  sun:{angle:sunAngle,elevation:sunElevation,opacity:sunOpacity},
  moon:{angle:moonAngle,elevation:moonElevation,opacity:1-smooth((h-5)/1.5)+smooth((h-18)/1.2)},
  lighting:{default:[1,1,1],outdoor,indoor:mix([.91,.93,1.00],[1.05,1.05,1.04],daylight),
   windows:mix([.38,.49,.73],[1.35,1.50,1.60],daylight),
   glow:mix([1.21,1.14,1.05],[.85,.88,.97],daylight),
   lamp:mix([1.25,1.20,1.02],[.61,.69,.80],daylight)}
 };
}
const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
export function skyPoint(camera,angle,elevation,w,h){
 const d=[Math.sin(angle)*Math.cos(elevation),Math.sin(elevation),Math.cos(angle)*Math.cos(elevation)];
 const z=dot(d,camera.forward);if(z<=.01)return {visible:false,x:0,y:0};
 const x=w*(.5+dot(d,camera.right)*camera.sx/(2*z)),y=h*(.5-dot(d,camera.up)*camera.sy/(2*z));
 return {x,y,visible:x>-90&&x<w+90&&y>-90&&y<h+90};
}
const STAR_DIRECTIONS=Array.from({length:68},(_,i)=>({
 angle:i*2.3999632297,elevation:.11+((i*173%997)/997)*1.28,
 size:i%11===0?2.4:i%3===0?1.8:1.1
}));
export class SkyView{
 constructor(root,sun,moon,stars,clouds=[]){
  this.root=root;this.sun=sun;this.moon=moon;this.stars=stars;this.clouds=clouds;this.cached="";
 }
 draw(state,camera,w,h){
  if(!this.root)return;
  const key=state.top+"|"+state.horizon;
  if(key!==this.cached){this.root.style.background="linear-gradient(180deg,"+state.top+" 0%,"+state.horizon+" 69%,"+state.horizon+" 100%)";this.cached=key;}
  const position=(element,body)=>{
   if(!element)return;
   const target=skyPoint(camera,body.angle,body.elevation,w,h);
   element.hidden=!target.visible||body.opacity<.015;
   element.style.left=target.x.toFixed(1)+"px";element.style.top=target.y.toFixed(1)+"px";
   element.style.opacity=String(clamp(body.opacity));
  };
  position(this.sun,state.sun);position(this.moon,state.moon);
  this.clouds.forEach((cloud,i)=>{
   const p=skyPoint(camera,i*Math.PI/3+.23+state.h*.009,.19+(i%3)*.12,w,h);
   cloud.hidden=!p.visible||state.daylight<.08;
   cloud.style.left=p.x.toFixed(1)+"px";cloud.style.top=p.y.toFixed(1)+"px";
   cloud.style.opacity=String(state.daylight*.78);
   cloud.style.width=(105+(i%3)*47)+"px";
  });
  if(this.stars){
   this.stars.hidden=state.stars<.04;
   this.stars.style.opacity=String(state.stars*.86);
   if(!this.stars.hidden){
    const shadows=STAR_DIRECTIONS.flatMap(s=>{const p=skyPoint(camera,s.angle,s.elevation,w,h);if(!p.visible)return [];return [Math.round(p.x)+"px "+Math.round(p.y)+"px "+(s.size>2?"2px":"0px")+" "+(s.size>1.7?"0.6px":"0px")+" #e8efff"];});
    this.stars.style.boxShadow=shadows.join(",")||"none";
   }
  }
 }
}
