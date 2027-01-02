// One watertight scalp surface, partitioned into skin and hair at a shared
// continuous hairline. No separate side/nape ellipsoids that split on yaw.
const PI=Math.PI,TAU=PI*2,SKIN="#efc2a1",EYE="#293b42";
export const HEAD={cy:1.21,rx:.35*1.06,ry:.38,rz:.32*1.06};
const unit=(v)=>{const n=Math.hypot(...v)||1;return v.map(x=>x/n);};
export function hairline(a){
 const front=(Math.sin(a)+1)/2;
 return -.66+1.21*front*front; // nape low, temples connected, forehead exposed
}
const normalOf=(a,b)=>unit([Math.cos(b)*Math.cos(a)/HEAD.rx,Math.sin(b)/HEAD.ry,Math.cos(b)*Math.sin(a)/HEAD.rz]);
const coord=(a,b)=>[HEAD.rx*Math.cos(b)*Math.cos(a),HEAD.cy+HEAD.ry*Math.sin(b),HEAD.rz*Math.cos(b)*Math.sin(a)];
export function characterHead(mesh,transform,rotateNormal,hair){
 const segments=32;
 const layer=(upper,rings,color)=>{
  const at=(i,j)=>{
   const a=TAU*(i%segments)/segments,h=hairline(a),t=j/rings;
   const b=upper?h+(PI/2-h)*t:-PI/2+(h+PI/2)*t;
   return {a,b,p:transform(...coord(a,b))};
  };
  for(let j=0;j<rings;j++)for(let i=0;i<segments;i++){
   const [p,q,r,s]=[at(i,j),at(i+1,j),at(i+1,j+1),at(i,j+1)];
   const theta=TAU*(i+.5)/segments,h=hairline(theta),b=upper?h+(PI/2-h)*(j+.5)/rings:-PI/2+(h+PI/2)*(j+.5)/rings;
   mesh.quad(p.p,q.p,r.p,s.p,rotateNormal(...normalOf(theta,b)),color);
  }
 };
 layer(false,12,SKIN);layer(true,8,hair);
 // Identical oval eye decals follow the same face surface rather than
 // partially buried eye spheres. They rotate rigidly with the head.
 const surface=(x,y)=>{
  const z=HEAD.rz*Math.sqrt(Math.max(0,1-(x/HEAD.rx)**2-((y-HEAD.cy)/HEAD.ry)**2));
  return transform(x,y,z+.008);
 };
 const oval=(cx,cy,rx,ry,color)=>{
  const n=20,levels=3;
  for(let ring=0;ring<levels;ring++)for(let i=0;i<n;i++){
   const vertex=(r,j)=>surface(cx+rx*r*Math.cos(j*TAU/n),cy+ry*r*Math.sin(j*TAU/n));
   if(ring===0)mesh.tri(surface(cx,cy),vertex(1/levels,i),vertex(1/levels,i+1),rotateNormal(0,0,1),color);
   else mesh.quad(vertex(ring/levels,i),vertex((ring+1)/levels,i),vertex((ring+1)/levels,i+1),vertex(ring/levels,i+1),rotateNormal(0,0,1),color);
  }
 };
 for(const x of [-.135,.135])oval(x,1.235,.032,.046,EYE);
 oval(0,1.116,.042,.019,"#ae6c5b");
}
