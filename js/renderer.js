import {STATIONS} from "./stages/index.js";

const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const norm=a=>{const n=Math.hypot(...a)||1;return a.map(v=>v/n);};
const center=[0,.4,0],forward=norm([-10,-11.6,-17.5]);
const right=norm(cross(forward,[0,1,0])),up=cross(right,forward);
const light=norm([-.4,1,.65]);
const palette=["#dda569","#a6c19b","#83b5b2","#e9ae9b","#afb7d1","#e8d4a1"];
const rgb=c=>{const n=parseInt(c.slice(1),16);return [n>>16&255,n>>8&255,n&255];};

class Mesh {
    constructor(){this.tris=[];}
    quad(a,b,c,d,normal,color){
        this.tri(a,b,c,normal,color);
        this.tri(a,c,d,normal,color);
    }
    tri(a,b,c,n,color){
        const shade=.66+.38*Math.max(0,dot(n,light));
        const col=rgb(color).map(v=>Math.min(255,Math.round(v*shade)));
        this.tris.push({a,b,c,col});
    }
    box(x,y,z,w,h,d,color){
        const a=x-w/2,b=x+w/2,c=y-h/2,e=y+h/2,f=z-d/2,g=z+d/2;
        this.quad([a,e,f],[b,e,f],[b,e,g],[a,e,g],[0,1,0],color);
        this.quad([a,c,g],[a,e,g],[b,e,g],[b,c,g],[0,0,1],color);
        this.quad([b,c,f],[b,e,f],[b,e,g],[b,c,g],[1,0,0],color);
        this.quad([a,c,f],[a,e,f],[a,e,g],[a,c,g],[-1,0,0],color);
        this.quad([a,c,f],[b,c,f],[b,e,f],[a,e,f],[0,0,-1],color);
    }
    sphere(x,y,z,rx,ry,rz,c,segments=12,rings=7){
        for(let j=0;j<rings;j++){
            let a=-Math.PI/2+j*Math.PI/rings,b=-Math.PI/2+(j+1)*Math.PI/rings;
            for(let i=0;i<segments;i++){
                let u=i*2*Math.PI/segments,v=(i+1)*2*Math.PI/segments;
                const p=(m,n)=>[x+rx*Math.cos(m)*Math.cos(n),y+ry*Math.sin(m),z+rz*Math.cos(m)*Math.sin(n)];
                let m=(a+b)/2,n=(u+v)/2;
                const normal=norm([Math.cos(m)*Math.cos(n),Math.sin(m),Math.cos(m)*Math.sin(n)]);
                this.quad(p(a,u),p(a,v),p(b,v),p(b,u),normal,c);
            }
        }
    }
}

function pack(m,x,y,z,c){
    m.box(x,y,z,.20,.30,.19,c);
    m.box(x,y+.045,z+.103,.15,.09,.014,"#fff0cf");
}

function shelf(m,o,theme){
    const {x,z,w,d}=o;
    m.box(x,.12,z,w,.22,d,theme.shelf);
    const across=w>d;
    m.box(x,.95,z,across?w:.10,1.8,across?.10:d,theme.shelf);
    for(let k=0;k<3;k++){
        let y=.30+k*.53;
        m.box(x,y,z,w,.10,d,theme.shelf);
        m.box(x,y+.06,z+d/2,w,.06,.06,"#f2d1a2");
        for(let i=0;i<6;i++){
            let pos=(i-2.5)*(across?w:d)/6.8;
            if(across){
                pack(m,x+pos,y+.21,z-.30,palette[(i+k)%6]);
                pack(m,x+pos,y+.21,z+.30,palette[(i+k+3)%6]);
            }else{
                pack(m,x-.33,y+.21,z+pos,palette[(i+k)%6]);
                pack(m,x+.33,y+.21,z+pos,palette[(i+k+3)%6]);
            }
        }
    }
    m.box(x,1.86,z,w,.15,d,theme.shelf);
}

function makeStore(s){
    const m=new Mesh(),t=s.theme;
    m.box(0,-.33,0,13.8,.36,11.6,"#385b5f");
    m.box(0,-.07,0,11.8,.17,9.9,t.floor);
    for(let x=0;x<12;x++)for(let z=0;z<10;z++)
        m.box(-5.24+x*.953,.035,-4.33+z*.961,.928,.025,.936,(x+z)%2?t.floor:"#e9e8d7");
    // Cutaway walls and warm window lighting
    m.box(0,1.43,-4.77,11.75,2.86,.22,t.wall);
    m.box(-5.77,1.43,0,.22,2.86,9.6,t.wall);
    m.box(0,2.74,-4.61,11.5,.14,.19,t.trim);
    m.box(-5.61,2.74,0,.19,.14,9.6,t.trim);
    m.box(0,.25,-4.61,11.5,.42,.09,t.trim);
    m.box(-5.61,.25,0,.09,.42,9.6,t.trim);
    m.box(-.15,1.69,-4.61,4.5,1.72,.06,"#496d79");
    for(let i=0;i<8;i++){
        let x=-2+i*.52,h=.36+(i%3)*.22;
        m.box(x,.93+h/2,-4.55,.40,h,.04,"#263f50");
        for(let j=0;j<2;j++)m.box(x-.08+j*.16,1.08,-4.52,.07,.10,.02,"#eac88c");
    }
    for(const x of [-2.36,-.12,2.1])m.box(x,1.7,-4.47,.09,1.8,.13,t.trim);
    for(const y of [.85,2.55])m.box(-.13,y,-4.47,4.47,.09,.13,t.trim);
    m.box(-5.61,1.05,-3.14,.15,2.05,1.15,"#b18b66");
    m.box(-5.51,1,-3.13,.04,1.72,.87,"#d4b08a");
    m.sphere(-5.45,.98,-2.77,.065,.065,.065,"#e6cb94",8,4);
    // Original butterfly emblem, decorative notice boards and warm top trim
    m.box(-3.8,2.12,-4.59,1.42,.72,.10,"#f4e9cb");
    for(const side of [-1,1]){
        m.sphere(-3.8+side*.21,2.2,-4.50,.23,.19,.075,t.trim,10,5);
        m.sphere(-3.8+side*.14,2.01,-4.50,.15,.13,.065,"#dcb77d",10,5);
    }
    m.box(-3.8,2.12,-4.43,.045,.39,.04,"#486052");
    m.box(0,2.51,-4.5,11.18,.065,.075,"#fff1b4");
    m.box(-5.50,2.50,.0,.065,.072,9.1,"#fff1b4");
    // Stock crates, fixtures and filled shelves
    m.box(-4.8,.25,-3.8,1.3,.46,.9,"#b58b60");
    m.box(-4.78,.62,-3.83,.8,.34,.63,"#cfaa7c");
    m.box(-4.78,.80,-3.83,.8,.04,.12,"#f4d4a2");
    s.shelves.forEach(o=>shelf(m,o,t));
    m.box(3.7,1.18,-3.95,3.65,2.28,1.15,"#83aca6");
    m.box(3.7,1.22,-3.32,3.48,1.95,.10,"#d0e4d9");
    for(let k=0;k<4;k++){
        let y=.35+k*.45;
        m.box(3.7,y,-3.12,3.35,.07,.38,"#d1dccb");
        for(let i=0;i<12;i++)pack(m,2.17+i*.28,y+.20,-3.08,palette[(i+k)%6]);
    }
    for(const x of [1.9,3.07,4.24,5.43])m.box(x,1.2,-2.99,.08,2.0,.08,"#638e86");
    // Front counter and point-of-sale screen
    m.box(4.35,.52,1.05,2.45,1.0,.83,"#a97e5e");
    m.box(4.35,.65,1.49,2.37,.64,.07,t.trim);
    m.box(4.35,1.08,1.05,2.66,.17,1.01,"#eecda0");
    m.box(4.45,1.3,1.0,.52,.25,.32,"#49645d");
    m.box(4.45,1.56,.92,.66,.43,.14,"#354c48");
    m.box(4.45,1.56,1.0,.53,.32,.035,"#b7e7ac");
    m.box(3.45,1.22,1.1,.34,.15,.26,"#8aa69c");
    // Lost property table
    m.box(4.6,.45,-1.45,1,.85,.65,"#bc9873");
    m.box(4.6,.91,-1.45,1.15,.09,.78,"#ebc79b");
    m.box(4.6,1.02,-1.45,.8,.16,.53,"#a9c1a7");
    // Door mat, bench, umbrella rack and plants
    m.box(0,.08,4.53,2.2,.06,.62,t.trim);
    m.box(-4.4,.35,5.2,1.8,.12,.43,"#bd9d73");
    m.box(-4.9,.15,5.2,.13,.30,.35,"#688d7c");
    m.box(-3.9,.15,5.2,.13,.30,.35,"#688d7c");
    m.box(-4.6,.35,3.6,.52,.64,.52,t.trim);
    m.box(-4.6,.70,3.6,.58,.07,.58,"#c6d6b5");
    m.box(0,.105,4.53,1.7,.027,.48,"#a9c9ae");
    for(let j=0;j<5;j++)m.box(-.65+j*.33,.125,4.53,.05,.017,.42,t.trim);
    for(const [x,z] of [[-5.05,2.0],[5.1,4.1]]){
        m.box(x,.24,z,.48,.48,.48,"#db9b78");
        m.sphere(x,.74,z,.35,.38,.32,"#83a879");
        m.sphere(x-.2,.76,z,.23,.27,.25,"#a9c48b");
    }
    for(const x of [-1,1])m.box(x,.85,4.8,.09,1.7,.09,t.trim);
    m.box(0,1.72,4.8,2.05,.10,.12,t.trim);
    return m;
}

function person(m,p,c,isPlayer=false){
    const x=p.x,z=p.z,face=p.face||0,bob=Math.abs(Math.sin(p.walk||0))*.04;
    const sy=Math.sin(face),cy=Math.cos(face);
    const at=(a,y,b,rx,ry,rz,col)=>{
        m.sphere(x+a*cy+b*sy,y+bob,z-a*sy+b*cy,rx,ry,rz,col);
    };
    const stride=Math.sin(p.walk||0)*.075;
    at(-.14,.15,.06+stride,.115,.12,.16,"#344e4a");
    at(.14,.15,.06-stride,.115,.12,.16,"#344e4a");
    at(-.13,.34,stride,.105,.18,.10,"#68786c");
    at(.13,.34,-stride,.105,.18,.10,"#68786c");
    at(0,.64,0,.30,.33,.23,c);
    at(-.30,.63,0,.105,.22,.10,c);
    at(.30,.63,0,.105,.22,.10,c);
    at(-.31,.44,.02,.10,.10,.10,"#efc2a1");
    at(.31,.44,.02,.10,.10,.10,"#efc2a1");
    at(0,1.21,0,.35,.38,.32,"#efc2a1");
    at(0,1.43,-.055,.36,.21,.33,"#59453f");
    at(-.27,1.31,-.06,.10,.21,.22,"#59453f");
    at(.27,1.31,-.06,.10,.21,.22,"#59453f");
    at(-.13,1.23,.285,.039,.05,.028,"#2d4541");
    at(.13,1.23,.285,.039,.05,.028,"#2d4541");
    at(0,1.13,.31,.04,.023,.018,"#b87567");
    if(isPlayer){
        at(0,.58,.18,.23,.22,.07,"#f0d9ae");
        at(0,1.55,0,.35,.10,.31,"#83ae91");
        at(0,1.51,.20,.26,.035,.17,"#729e85");
    }
}

export class Renderer {
    constructor(canvas,labels,game) {
        this.canvas=canvas;this.labels=labels;this.game=game;
        this.ctx=canvas.getContext("2d");
        if(!this.ctx)throw Error("Canvas 2D unavailable");
        this.lastStage=0;this.dirty=true;this.labelMap=new Map();
        this.resizeObserver=new ResizeObserver(()=>this.resize());
        this.resizeObserver.observe(canvas.parentElement);
        this.resize();
    }

    resize(){
        const rect=this.canvas.parentElement.getBoundingClientRect();
        this.cssW=Math.max(1,rect.width);this.cssH=Math.max(1,rect.height);
        this.w=Math.min(1100,Math.round(this.cssW));
        this.h=Math.max(1,Math.round(this.w*this.cssH/this.cssW));
        this.canvas.width=this.w;this.canvas.height=this.h;
        this.viewW=19.7;this.viewH=this.viewW*this.h/this.w;
        if(this.viewH<11.65){this.viewH=11.65;this.viewW=this.viewH*this.w/this.h;}
        this.base=new Uint8ClampedArray(this.w*this.h*4);
        this.depth=new Float32Array(this.w*this.h);
        this.frameDepth=new Float32Array(this.w*this.h);
        this.image=this.ctx.createImageData(this.w,this.h);
        this.dirty=true;
    }

    project(p){
        const a=p.map((v,i)=>v-center[i]);
        return {x:(.5+dot(a,right)/this.viewW)*this.w,
            y:(.5-dot(a,up)/this.viewH)*this.h,z:dot(a,forward)};
    }

    ground(x,y){
        const a=(x/this.cssW-.5)*this.viewW,b=(.5-y/this.cssH)*this.viewH;
        const p=center.map((v,i)=>v+a*right[i]+b*up[i]);
        const t=-p[1]/forward[1];
        return {x:p[0]+t*forward[0],z:p[2]+t*forward[2]};
    }

    raster(mesh,pixels,depth){
        const w=this.w,h=this.h;
        for(const tr of mesh.tris){
            const a=this.project(tr.a),b=this.project(tr.b),c=this.project(tr.c);
            const d=(b.y-c.y)*(a.x-c.x)+(c.x-b.x)*(a.y-c.y);
            if(Math.abs(d)<1e-6)continue;
            const x0=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x)));
            const x1=Math.min(w-1,Math.ceil(Math.max(a.x,b.x,c.x)));
            const y0=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y)));
            const y1=Math.min(h-1,Math.ceil(Math.max(a.y,b.y,c.y)));
            for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
                const u=((b.y-c.y)*(x+.5-c.x)+(c.x-b.x)*(y+.5-c.y))/d;
                const v=((c.y-a.y)*(x+.5-c.x)+(a.x-c.x)*(y+.5-c.y))/d,q=1-u-v;
                if(u<0||v<0||q<0)continue;
                const z=u*a.z+v*b.z+q*c.z,k=y*w+x;
                if(z>=depth[k])continue;
                depth[k]=z;
                const o=k*4;
                pixels[o]=tr.col[0];pixels[o+1]=tr.col[1];pixels[o+2]=tr.col[2];pixels[o+3]=255;
            }
        }
    }

    draw(){
        const g=this.game,s=g.stage,r=g.run;
        if(this.lastStage!==s.id){this.staticMesh=makeStore(s);this.lastStage=s.id;this.dirty=true;}
        if(this.dirty){
            this.base.fill(0);this.depth.fill(Infinity);
            this.raster(this.staticMesh,this.base,this.depth);this.dirty=false;
        }
        const mesh=new Mesh();
        if(r&&r.foundAvailable&&!r.inventory.item&&!r.returned){
            const p=STATIONS[s.itemLocation];
            const z=p.z+(s.itemLocation==="counter"?-1.4:s.itemLocation==="stock"?-.65:-.2);
            const y=s.itemLocation==="stock"?.83:s.itemLocation==="counter"?1.2:1.14;
            mesh.box(p.x,y,z,.47,.055,.31,["#82accd","#e6bf6e","#8ebc91"][s.id-1]);
        }
        if(!r||r.inventory.gifts>0){
            if(s.id===1){
                mesh.box(-4.6,1.02,3.6,.045,.75,.045,"#d1d5b7");
                mesh.sphere(-4.6,1.38,3.6,.19,.075,.18,"#ead4a0",10,5);
            }else{
                mesh.box(-4.6,.80,3.6,.26,.18,.24,"#e4b587");
                mesh.box(-4.6,.90,3.6,.22,.035,.20,"#f6e0b6");
            }
        }
        if(r)for(let j=0;j<r.inventory.drinks;j++)pack(mesh,3.12+j*.28,1.33,1.28,palette[(j+s.id)%6]);
        person(mesh,g.player,"#80aa8b",true);
        if(r)for(const id of ["guest","finder","visitor"]){
            if(r.present[id])person(mesh,s[id],s[id].color);
        }
        this.frameDepth.set(this.depth);this.image.data.set(this.base);
        this.raster(mesh,this.image.data,this.frameDepth);
        this.ctx.putImageData(this.image,0,0);
        const points=[
            ...Object.entries(STATIONS).map(([id,p])=>({id,...p,y: id==="window"?2.95:id==="stock"?1.35:1.75})),
            {id:"player",name:"나",x:g.player.x,z:g.player.z,y:1.88},
            ...["guest","finder","visitor"].filter(id=>r?.present[id]).map(id=>({id,...s[id],y:1.8}))
        ];
        const ids=new Set(points.map(p=>p.id));
        for(const [id,e] of this.labelMap)if(!ids.has(id)){e.remove();this.labelMap.delete(id);}
        for(const p of points){
            let e=this.labelMap.get(p.id);
            if(!e){
                e=document.createElement("span");e.className="world-label";
                e.dataset.id=p.id;this.labels.append(e);this.labelMap.set(p.id,e);
            }
            const q=this.project([p.x,p.y,p.z]);
            e.style.left=q.x*this.cssW/this.w+"px";
            e.style.top=q.y*this.cssH/this.h+"px";e.textContent=p.name;
            e.classList.toggle("player-label",p.id==="player");
        }
    }

    pick(x,y){
        let best=null,d=35;
        for(const p of this.game.points()){
            const q=this.project([p.x,1.45,p.z]);
            const v=Math.hypot(q.x*this.cssW/this.w-x,q.y*this.cssH/this.h-y);
            if(v<d){best=p;d=v;}
        }
        return best;
    }
}
