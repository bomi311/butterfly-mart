import {STATIONS,itemPoint,decoyPoint} from "./stages/index.js";
import {actorIds} from "./dialogue.js";
import {Camera} from "./camera.js";
import {Graphics} from "./graphics.js";

const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const norm=a=>{const n=Math.hypot(...a)||1;return a.map(v=>v/n);};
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
    sphere(x,y,z,rx,ry,rz,c,segments=14,rings=9){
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
    const m=new Mesh(),back=new Mesh(),left=new Mesh(),east=new Mesh(),front=new Mesh(),t=s.theme;
    m.box(0,-.33,0,13.8,.36,11.6,"#385b5f");
    m.box(0,-.07,0,11.8,.17,9.9,t.floor);
    for(let x=0;x<12;x++)for(let z=0;z<10;z++)
        m.box(-5.24+x*.953,.035,-4.33+z*.961,.928,.025,.936,(x+z)%2?t.floor:"#e9e8d7");
    // Cutaway walls and warm window lighting
    back.box(0,1.43,-4.77,11.75,2.86,.22,t.wall);
    left.box(-5.77,1.43,0,.22,2.86,9.6,t.wall);
    back.box(0,2.74,-4.61,11.5,.14,.19,t.trim);
    left.box(-5.61,2.74,0,.19,.14,9.6,t.trim);
    back.box(0,.25,-4.61,11.5,.42,.09,t.trim);
    left.box(-5.61,.25,0,.09,.42,9.6,t.trim);
    back.box(-.15,1.69,-4.61,4.5,1.72,.06,"#496d79");
    for(let i=0;i<8;i++){
        let x=-2+i*.52,h=.36+(i%3)*.22;
        back.box(x,.93+h/2,-4.55,.40,h,.04,"#263f50");
        for(let j=0;j<2;j++)back.box(x-.08+j*.16,1.08,-4.52,.07,.10,.02,"#eac88c");
    }
    for(const x of [-2.36,-.12,2.1])back.box(x,1.7,-4.47,.09,1.8,.13,t.trim);
    for(const y of [.85,2.55])back.box(-.13,y,-4.47,4.47,.09,.13,t.trim);
    left.box(-5.61,1.05,-3.14,.15,2.05,1.15,"#b18b66");
    left.box(-5.51,1,-3.13,.04,1.72,.87,"#d4b08a");
    left.sphere(-5.45,.98,-2.77,.065,.065,.065,"#e6cb94",8,4);
    // Original butterfly emblem, decorative notice boards and warm top trim
    back.box(-3.8,2.12,-4.59,1.42,.72,.10,"#f4e9cb");
    for(const side of [-1,1]){
        back.sphere(-3.8+side*.21,2.2,-4.50,.23,.19,.075,t.trim,10,5);
        back.sphere(-3.8+side*.14,2.01,-4.50,.15,.13,.065,"#dcb77d",10,5);
    }
    back.box(-3.8,2.12,-4.43,.045,.39,.04,"#486052");
    back.box(0,2.51,-4.5,11.18,.065,.075,"#fff1b4");
    left.box(-5.50,2.50,.0,.065,.072,9.1,"#fff1b4");
    // The near-facing wall is cut away only when the camera is outside it.
    // Other walls enclose the room, so the close view reads as an interior.
    east.box(5.77,1.43,0,.22,2.86,9.6,t.wall);
    east.box(5.61,2.74,0,.14,.14,9.5,t.trim);
    east.box(5.61,.25,0,.09,.42,9.5,t.trim);
    east.box(5.61,1.72,1.25,.055,1.67,3.75,"#365664");
    east.box(5.55,.89,1.25,.09,.09,3.82,t.trim);
    east.box(5.55,2.55,1.25,.09,.09,3.82,t.trim);
    for(const z of [-.62,1.25,3.12])east.box(5.52,1.72,z,.095,1.77,.09,t.trim);
    for(let k=0;k<7;k++){
        const z=-.43+k*.5,h=.30+(k%3)*.17;
        east.box(5.57,.94+h/2,z,.035,h,.38,"#263f50");
        east.box(5.535,1.08,z,.018,.105,.08,"#e9c77a");
    }
    east.box(5.55,1.46,-2.35,.055,.72,.90,"#f7ead3");
    for(let k=0;k<4;k++)east.box(5.51,1.68-k*.12,-2.35,.025,.035,.65,t.trim);
    front.box(0,2.69,4.77,11.6,.32,.22,t.wall);
    for(const x of [-3.45,3.45]){
        front.box(x,.32,4.77,4.5,.64,.22,t.wall);
        front.box(x,1.70,4.77,4.5,2.05,.075,"#3e626e");
        for(const off of [-2.2,0,2.2])front.box(x+off,1.69,4.65,.09,2.15,.085,t.trim);
        front.box(x,.66,4.65,4.48,.09,.1,t.trim);
        front.box(x,2.73,4.65,4.48,.09,.1,t.trim);
    }
    // Stock crates, fixtures and filled shelves
    m.box(-4.8,.25,-3.8,1.3,.46,.9,"#b58b60");
    m.box(-4.78,.62,-3.83,.8,.34,.63,"#cfaa7c");
    m.box(-4.78,.80,-3.83,.8,.04,.12,"#f4d4a2");
    const fixtures=s.shelves.map(o=>{const mesh=new Mesh();shelf(mesh,o,t);return {mesh,...o,height:1.94};});
    const fridge=new Mesh();
    fridge.box(3.7,1.18,-3.95,3.65,2.28,1.15,"#83aca6");
    fridge.box(3.7,1.22,-3.32,3.48,1.95,.10,"#d0e4d9");
    for(let k=0;k<4;k++){
        let y=.35+k*.45;
        fridge.box(3.7,y,-3.12,3.35,.07,.38,"#d1dccb");
        for(let i=0;i<12;i++)pack(fridge,2.17+i*.28,y+.20,-3.08,palette[(i+k)%6]);
    }
    for(const x of [1.9,3.07,4.24,5.43])fridge.box(x,1.2,-2.99,.08,2.0,.08,"#638e86");
    fixtures.push({mesh:fridge,x:3.7,z:-3.95,w:3.65,d:1.15,height:2.3});
    const counter=new Mesh();
    // Front counter and point-of-sale screen
    counter.box(4.35,.52,1.05,2.45,1.0,.83,"#a97e5e");
    counter.box(4.35,.65,1.49,2.37,.64,.07,t.trim);
    counter.box(4.35,1.08,1.05,2.66,.17,1.01,"#eecda0");
    counter.box(4.45,1.3,1.0,.52,.25,.32,"#49645d");
    counter.box(4.45,1.56,.92,.66,.43,.14,"#354c48");
    counter.box(4.45,1.56,1.0,.53,.32,.035,"#b7e7ac");
    counter.box(3.45,1.22,1.1,.34,.15,.26,"#8aa69c");
    fixtures.push({mesh:counter,x:4.35,z:1.05,w:2.45,d:.83,height:1.75});
    // Lost property table
    m.box(4.6,.45,-1.45,1,.85,.65,"#bc9873");
    m.box(4.6,.91,-1.45,1.15,.09,.78,"#ebc79b");
    m.box(4.6,1.02,-1.45,.8,.16,.53,"#a9c1a7");
    // Open front and side for the following camera. Perimeter, fixtures and store lighting.
    m.box(-4.85,.47,1,.7,.91,1.1,t.shelf);
    m.box(-4.85,.96,1,.78,.10,1.18,"#efc997");
    for(let k=0;k<4;k++)pack(m,-4.85,.22+k*.24,.58+k*.27,palette[k]);
    for(const [x,z] of [[-3.1,-2.2],[0,-.9],[3.3,2.9]]){
        m.box(x,2.78,z,1.55,.075,.32,"#ede1b8");
        m.box(x,2.72,z,1.38,.06,.22,"#fff4c8");
    }
    back.box(.1,1.52,-4.39,.52,.66,.055,"#fff0c9");
    for(let k=0;k<4;k++)back.box(.1,1.72-k*.12,-4.35,.36,.035,.026,"#6b9180");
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
    return {base:m,back,left,east,front,fixtures};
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
        at(-.145,.77,-.18,.045,.14,.045,"#f0d9ae");
        at(.145,.77,-.18,.045,.14,.045,"#f0d9ae");
        at(0,.50,-.21,.18,.045,.035,"#f0d9ae");
        at(0,.55,.25,.08,.045,.035,"#729e85");
        at(0,1.55,0,.35,.10,.31,"#83ae91");
        at(0,1.51,.20,.26,.035,.17,"#729e85");
    }
}

function prop(m,kind,x,y,z,s){
    if(kind==="box"){
        m.box(x,y,z,.55,.39,.43,"#c39a67");m.box(x,y+.205,z,.55,.025,.09,"#f3d4a6");
    }else if(kind==="lost"||kind==="decoy"){
        m.box(x,y,z,.40,.045,.28,(kind==="lost"?["#7da9d5","#edc25e","#8dbf94"]:["#df9767","#ba91d7","#d87d79"])[s.id-1]);
        m.box(x,y+.028,z,.20,.013,.12,"#fff1cc");
    }else if(kind==="gift"&&s.id===1){
        m.box(x,y,z,.045,.57,.045,"#e5d2a7");m.sphere(x,y+.245,z,.21,.09,.21,"#d7e3c7");
    }else if(kind==="gift"){
        m.box(x,y,z,.25,.21,.22,"#e4b587");m.box(x,y+.12,z,.23,.035,.20,"#f6e0b6");
    }else if(kind==="snack"||kind==="paidSnack")pack(m,x,y,z,"#e6ae83");
    else{m.box(x,y,z,.17,.30,.17,"#d6aa79");m.box(x,y+.17,z,.19,.045,.19,"#f6ead6");m.box(x,y,z+.09,.13,.10,.014,"#85ae91");}
}
function shadow(m,x,z,rx=.34,rz=.23){
    m.sphere(x,.068,z,rx,.012,rz,"#b0b69e",12,3);
}
export class Renderer {
    constructor(canvas,labels,game){
        this.labels=labels;this.game=game;this.graphics=new Graphics(canvas);this.canvas=this.graphics.canvas;
        this.camera=new Camera();this.lastStage=0;this.labelMap=new Map();
        this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(this.canvas.parentElement);this.resize();
    }
    resize(){
        const r=this.canvas.parentElement.getBoundingClientRect();this.cssW=Math.max(1,r.width);this.cssH=Math.max(1,r.height);
        const max=this.graphics.gl?1400:640;
        const w=Math.min(max,Math.max(1,Math.round(this.cssW)));const h=Math.max(1,Math.round(w*this.cssH/this.cssW));
        this.graphics.resize(w,h);
    }
    ground(x,y){return this.camera.ground(x,y,this.cssW,this.cssH);}
    draw(dt=.04){
        const g=this.game,s=g.stage,r=g.run;
        if(this.lastStage!==s.id){this.graphics.clearCache();this.store=makeStore(s);this.lastStage=s.id;}
        this.camera.update(g,this.cssW/this.cssH,dt);
        const {base,back,left,east,front,fixtures}=this.store;
        const meshes=[base];
        if(this.camera.eye[2]>-4.7)meshes.push(back);
        if(this.camera.eye[0]>-5.7)meshes.push(left);
        if(this.camera.eye[0]<5.7)meshes.push(east);
        if(this.camera.eye[2]<4.7)meshes.push(front);
        for(const f of fixtures)if(!this.camera.blocksPlayer(f,g.player))meshes.push(f.mesh);
        const m=new Mesh();
        if(r&&r.foundAvailable&&!r.inventory.item&&!r.returned){
            const p=itemPoint(s);prop(m,"lost",p.x,p.y,p.z,s);
        }
        if(r&&!r.decoyTaken){const p=decoyPoint(s);prop(m,"decoy",p.x,p.y,p.z,s);}
        if(!r||r.inventory.gifts>0)prop(m,"gift",-4.6,s.id===1?1.02:.82,3.6,s);
        if(r){
            for(let j=0;j<Math.min(r.inventory.drinks,9);j++)prop(m,"drink",2.24+j*.28,1.2,-2.94,s);
            for(const d of r.inventory.dropped)prop(m,d.kind,d.x,d.kind==="box"?.24:.20,d.z,s);
        }
        shadow(m,g.player.x,g.player.z);
        person(m,g.data.reduced?{...g.player,walk:0}:g.player,"#80aa8b",true);
        if(r?.inventory.hand){
            const a=g.player.face,px=g.player.x+Math.sin(a)*.35,pz=g.player.z+Math.cos(a)*.35;
            prop(m,r.inventory.hand,px,.63,pz,s);
        }
        for(const id of actorIds){
            const p=g.point(id);if(!p)continue;
            shadow(m,p.x,p.z);person(m,g.data.reduced?{...p,walk:0}:p,s[id].color);
        }
        this.graphics.draw(this.camera,meshes,m);
        this.drawLabels();
    }
    drawLabels(){
        const g=this.game,r=g.run,near=g.nearest();
        const points=g.points();const ids=new Set(points.map(p=>p.id));
        for(const [id,e] of this.labelMap)if(!ids.has(id)){e.remove();this.labelMap.delete(id);}
        for(const p of points){
            let e=this.labelMap.get(p.id);
            if(!e){e=document.createElement("button");e.type="button";e.className="world-label";e.dataset.id=p.id;this.labels.append(e);this.labelMap.set(p.id,e);}
            const actor=actorIds.includes(p.id),q=this.camera.project([p.x,p.y||1.6,p.z],this.cssW,this.cssH);
            const dist=Math.hypot(g.player.x-p.x,g.player.z-p.z);
            const visible=q.visible&&q.x>24&&q.x<this.cssW-24&&q.y>74&&q.y<this.cssH-78&&dist<(actor?8.2:5.2);
            e.hidden=!visible;
            if(!visible)continue;
            e.style.left=q.x+"px";e.style.top=q.y+"px";
            e.classList.toggle("near",near?.id===p.id);
            e.classList.toggle("actor-label",actor);
            e.classList.toggle("evidence-label",p.id==="evidence"||p.id==="decoy");
            const speech=actor&&r?.bubbles[p.id];
            const bubble=speech&&speech.until>g.elapsed?speech.text:"";
            const label=p.name;
            if(e.dataset.label!==label||e.dataset.bubble!==bubble){
                e.dataset.label=label;e.dataset.bubble=bubble;e.replaceChildren();
                const name=document.createElement("span");name.className="world-name";name.textContent=label;e.append(name);
                if(bubble){const b=document.createElement("span");b.className="speech-bubble";b.textContent=bubble;e.append(b);}
            }
        }
    }
    pick(x,y){
        let best=null,d=47;
        for(const p of this.game.points()){
            const e=this.labelMap.get(p.id);if(!e||e.hidden)continue;
            const q=this.camera.project([p.x,p.y||1.6,p.z],this.cssW,this.cssH);
            const v=Math.hypot(q.x-x,q.y-y);
            if(q.visible&&v<d){best=p;d=v;}
        }
        return best;
    }
}
