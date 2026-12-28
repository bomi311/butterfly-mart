import {Mesh} from "./mesh.js?v=7.0";
import {makeStore,product} from "./store-art.js?v=7.0";
import {person,prop,shadow} from "./characters.js?v=7.0";
import {actorIds} from "./customers.js?v=7.0";
import {Camera} from "./camera.js?v=7.0";
import {Graphics} from "./graphics.js?v=7.0";
import {labelVisible} from "./label-visibility.js?v=7.0";
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export class Renderer{
    constructor(canvas,labels,game){
        this.labels=labels;this.game=game;this.graphics=new Graphics(canvas);this.canvas=this.graphics.canvas;
        this.camera=new Camera();this.lastStage=0;this.labelMap=new Map();this.labelStates=new Map();this.labelSerial=-1;
        this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(this.canvas.parentElement);this.resize();
    }
    resize(){
        const r=this.canvas.parentElement.getBoundingClientRect();this.cssW=Math.max(1,r.width);this.cssH=Math.max(1,r.height);
        const max=this.graphics.gl?1450:700,w=Math.min(max,Math.round(this.cssW)),h=Math.max(1,Math.round(w*this.cssH/this.cssW));
        this.graphics.resize(w,h);
    }
    ground(x,y){return this.camera.ground(x,y,this.cssW,this.cssH);}
    draw(dt=.04){
        const g=this.game,s=g.stage,r=g.run,l=g.layout;
        if(this.lastStage!==s.id){this.graphics.clearCache();this.store=makeStore(s,l);this.lastStage=s.id;}
        this.camera.update(g,this.cssW/this.cssH,dt);
        const {base,back,left,east,front,fixtures}=this.store;
        const meshes=[base];this.visibleFixtures=[];
        if(this.camera.eye[2]>-6.42)meshes.push(back);
        if(this.camera.eye[0]>-8.50)meshes.push(left);
        if(this.camera.eye[0]<8.50)meshes.push(east);
        if(this.camera.eye[2]<6.40)meshes.push(front);
        for(const f of fixtures)if(this.camera.firstPerson||!this.camera.blocksPlayer(f,g.player)){meshes.push(f.mesh);this.visibleFixtures.push(f);}
        const m=new Mesh();
        if(r?.foundAvailable&&r.case.kind==="sign"){const p=l.item;prop(m,"lost",p.x,p.y,p.z,s);}
        if(r?.foundAvailable)r.case.papers.forEach((doc,j)=>{if(!r.taken[doc.id]){const p=l.documents[j];prop(m,doc.id,p.x,p.y,p.z,s);}});
        const gifts=r?.inventory.gifts??1;
        if(gifts>0){
            if(s.id===3)prop(m,"gift",l.hot.x,1.26,l.hot.z-.39,s);
            else prop(m,"gift",-7.02,s.id===1?1.44:1.26,2.55,s);
        }
        const coffee=l.coolers.find(o=>o.id==="coffee"),drinks=r?.inventory.drinks??[0,2,1][g.stageIndex];
        for(let j=0;j<Math.min(6,drinks);j++)product(m,"coffee",coffee.x-coffee.w/2+.28+j*.28,1.64,coffee.z+.70,["#b17b51","#a87555","#c59b77"][s.id-1]);
        // Actual stock boxes on the accessible surface, not a generic invisible action.
        for(let j=0;j<Math.min(r?.inventory.boxes??4,4);j++)prop(m,"box",-7.33+j*.44,1.36,-5.04,s);
        if(r)for(const d of r.inventory.dropped)prop(m,d.kind,d.x,d.kind==="box"?.24:.20,d.z,s);
        if(!this.camera.firstPerson){shadow(m,g.player.x,g.player.z);person(m,g.data.reduced?{...g.player,walk:0}:g.player,"#80aa8b",true);}
        const carry=(a,kind)=>{
            const x=a.x+Math.sin(a.face)*.37,z=a.z+Math.cos(a.face)*.37;
            prop(m,kind,x,.66,z,s);
        };
        if(r?.inventory.hand&&!this.camera.firstPerson)carry(g.player,r.inventory.hand);
        for(const id of actorIds){
            const a=r?.present[id]&&r.actors[id];if(!a)continue;
            shadow(m,a.x,a.z);person(m,g.data.reduced?{...a,walk:0}:a,g.info(id).color);
            if(a.basket)carry(a,a.basket);
            else if(id==="finder"&&!r.foundAvailable&&["enter","deliver"].includes(a.state))carry(a,"lost");
        }
        this.graphics.draw(this.camera,meshes,m);this.drawLabels(dt);
    }
    occluded(x,y,z,excluded=null){
        const eye=this.camera.eye;
        const length=Math.hypot(x-eye[0],z-eye[2]),n=Math.ceil(length/.28);
        for(let k=1;k<n-1;k++){
            const t=k/n,px=eye[0]+(x-eye[0])*t,pz=eye[2]+(z-eye[2])*t,py=eye[1]+(y-eye[1])*t;
            if(this.visibleFixtures.some(f=>f.id!==excluded&&py>0&&py<f.height-.04&&Math.abs(px-f.x)<f.w/2-.03&&Math.abs(pz-f.z)<f.d/2-.03))return true;
        }
        return false;
    }
    drawLabels(dt=.04){
        const g=this.game,r=g.run,points=g.points(),signs=this.store.signs;
        if(this.labelSerial!==g.serial){
            this.labelSerial=g.serial;this.labelStates.clear();
            for(const e of this.labelMap.values())e.remove();this.labelMap.clear();
        }
        const ids=new Set([...points,...signs].map(p=>p.id));
        for(const [id,e] of this.labelMap)if(!ids.has(id)){e.remove();this.labelMap.delete(id);this.labelStates.delete(id);}
        const stateFor=id=>{
            if(!this.labelStates.has(id))this.labelStates.set(id,{});
            return this.labelStates.get(id);
        };
        const inFrame=(q,shown)=>q.visible&&q.x>(shown?8:24)&&q.x<this.cssW-(shown?8:24)&&q.y>(shown?8:26)&&q.y<this.cssH-(shown?30:58);
        const offscreen=q=>!q.visible||q.x<0||q.x>this.cssW||q.y<0||q.y>this.cssH;
        const place=(e,q)=>{
            // Fixed-sized text at whole-pixel coordinates does not pulse as depth changes.
            const left=Math.round(q.x)+"px",top=Math.round(q.y)+"px";
            if(e.style.left!==left)e.style.left=left;
            if(e.style.top!==top)e.style.top=top;
        };
        const shownTargets=new Set();
        for(const p of signs){
            let e=this.labelMap.get(p.id);
            if(!e){
                e=document.createElement(p.target?"button":"span");
                e.className="world-sign "+p.type;if(p.target){e.type="button";e.dataset.id=p.target;}
                this.labels.append(e);this.labelMap.set(p.id,e);
            }
            const state=stateFor(p.id),q=this.camera.project([p.x,p.y,p.z],this.cssW,this.cssH),d=dist(p,g.player);
            const insideStock=g.player.x<-4.82&&g.player.z<-2.65;
            const available=(p.target!=="evidence"||!!g.point("evidence"))&&!(p.wayfinding&&insideStock);
            const wanted=available&&inFrame(q,state.visible)&&d<(state.visible?13.8:13)&&
                (d<(state.visible?3.8:3.2)||!this.occluded(p.x,p.y,p.z,p.fixture||""));
            const visible=labelVisible(state,wanted,dt,offscreen(q)||!available);
            e.hidden=!visible;if(!visible)continue;
            if(p.target&&!p.wayfinding)shownTargets.add(p.target);
            const stock=p.type==="coffee"?(r?.inventory.drinks??[0,2,1][g.stageIndex]):null;
            const boxes=p.type==="stock-box"?(r?.inventory.boxes??4):null;
            const label=boxes!==null?p.text+" · "+(boxes===0?"재고 없음":boxes+"상자"):stock===null?p.text:p.text+(stock===0?" · 품절":" · "+stock+"개");
            if(e.textContent!==label)e.textContent=label;
            place(e,q);
            e.classList.toggle("empty",stock===0||boxes===0);
        }
        for(const p of points){
            // A nearby fixture already has its own sign. Do not stack a second
            // flashing name label on top of it; keep NPCs/evidence discoverable.
            let e=this.labelMap.get(p.id);
            if(!e){e=document.createElement("button");e.type="button";e.className="world-label";e.dataset.id=p.id;this.labels.append(e);this.labelMap.set(p.id,e);}
            const actor=actorIds.includes(p.id),x=p.visualX??p.x,z=p.visualZ??p.z,y=p.y||1.6;
            const q=this.camera.project([x,y,z],this.cssW,this.cssH),d=dist(p,g.player),state=stateFor(p.id);
            const speech=actor&&r?.bubbles[p.id],bubble=speech&&speech.until>g.elapsed?speech.text:"";
            const isPaper=p.id==="evidence"||p.kind?.startsWith("paper-"),fixture=({fridge:"coffee",stock:"stock",counter:"counter",gift:"gift",snack:"snacks",lost:"lost",evidence:g.stage.itemLocation==="stock"?"stockSide":g.stage.itemLocation,decoy:g.stage.id===1?"counter":"lost"})[p.id]||"";
            const radius=isPaper?3.3:actor?7.7:3.1;
            const duplicate=shownTargets.has(p.id)&&!(p.id==="gift"&&g.stage.id===3);
            const wanted=!duplicate&&inFrame(q,state.visible)&&d<radius+(state.visible?.7:0)&&
                (d<(state.visible?2.8:2.2)||!this.occluded(x,y,z,fixture));
            const visible=labelVisible(state,wanted,dt,offscreen(q)||duplicate);
            e.hidden=!visible;if(!visible)continue;
            place(e,q);
            e.classList.toggle("actor-label",actor);e.classList.toggle("evidence-label",isPaper);
            const label=actor?p.name+(p.state==="queue"?" · 계산 대기":""):p.name;
            if(e.dataset.label!==label||e.dataset.bubble!==bubble){
                e.dataset.label=label;e.dataset.bubble=bubble;e.replaceChildren();
                const name=document.createElement("span");name.className="world-name";name.textContent=label;e.append(name);
                if(bubble){const b=document.createElement("span");b.className="speech-bubble";b.textContent=bubble;e.append(b);}
            }
        }
    }
    pick(x,y){
        let best=null,d=43;
        for(const p of this.game.points()){
            const e=this.labelMap.get(p.id);if(!e||e.hidden)continue;
            const q=this.camera.project([p.visualX??p.x,p.y||1.6,p.visualZ??p.z],this.cssW,this.cssH);
            const v=Math.hypot(q.x-x,q.y-y);if(q.visible&&v<d){best=p;d=v;}
        }
        return best;
    }
}
