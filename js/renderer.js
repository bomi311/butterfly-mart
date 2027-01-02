import {facilityMesh} from "./systems/facilities.js?v=28";
import {pedestrians} from "./systems/town.js?v=28";
import {eventPoints,encounterPositions,ENCOUNTERS} from "./systems/street-events.js?v=28";
import {makeStreet,EXIT,STREET_CENTERS,WORLD_SCALE} from "./street.js?v=28";
import {STAGES} from "./stages/index.js?v=28";
import {CLEANING_RACK,toolAvailable} from "./systems/cleaning.js?v=28";
import {LOAD} from "./systems/chores.js?v=28";
import {Mesh} from "./mesh.js?v=28";
import {makeStore,product} from "./store-art.js?v=28";
import {person,prop,shadow,viewmodel} from "./characters.js?v=28";
import {actorIds} from "./customers.js?v=28";
import {Camera,segmentBox} from "./camera.js?v=28";
import {Graphics} from "./graphics.js?v=28";
import {skyAt,SkyView} from "./sky.js?v=28";
import {labelVisible} from "./label-visibility.js?v=28";
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export class Renderer{
    constructor(canvas,labels,game){
        this.labels=labels;this.game=game;this.graphics=new Graphics(canvas);this.canvas=this.graphics.canvas;
        this.camera=new Camera();this.lastStage=0;this.labelMap=new Map();this.labelStates=new Map();this.labelSerial=-1;
        this.actionButton=document.getElementById("world-action");
        this.regions=[];this.pointer=null;
        if(this.actionButton)this.actionButton.onclick=()=>{const id=this.actionButton.dataset.id;if(id&&!this.actionButton.disabled)(this.onAction||((id)=>game.interact(id)))(id);};
        this.sky=new SkyView(document.getElementById("sky"),document.getElementById("sky-sun"),document.getElementById("sky-moon"),document.getElementById("sky-stars"),Array.from({length:6},(_,i)=>document.getElementById("sky-cloud-"+i)).filter(Boolean));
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
        const sky=skyAt(g.storyMode&&!g.tutorial?g.worldClock:20*60);
        if(this.lastScene!==g.scene){this.graphics.clearCache();this.lastScene=g.scene;}
        if(g.scene==="facility"){
            if(this.facilityId!==g.facility.id){this.facilityId=g.facility.id;this.facilityMesh=facilityMesh(this.facilityId);}
            this.visibleFixtures=[];this.camera.update(g,this.cssW/this.cssH,dt);this.sky.draw(sky,this.camera,this.cssW,this.cssH);
            const m=new Mesh(),foreground=new Mesh();m.lightMode=foreground.lightMode="indoor";
            const worker={x:-3,z:-3.15,face:0,walk:0,hair:"#58463a"};
            person(m,worker,g.facility.id==="town-hospital"?"#f0ebdf":g.facility.id==="town-apartment"?"#8b9dbc":"#bd9775");
            if(!this.camera.firstPerson){shadow(m,g.player.x,g.player.z);person(m,{...g.player,walk:0,hair:g.character?.hair},g.character?.color||"#80aa8b",true);}
            this.graphics.draw(this.camera,[this.facilityMesh],m,null,foreground,sky.lighting);this.drawLabels(dt);return;
        }
        if(g.scene==="street"){
            const open=g.storyMode?g.availableStores:null;
            const visibleSecret=!!g.storyMode&&(open.includes(5)||g.story.secrets.includes("store"));
            const scheduled=g.storyMode?g.scheduledStores:null;
            const streetKey=JSON.stringify([!!g.storyMode,open,visibleSecret,scheduled]);
            if(this.streetKey!==streetKey){this.graphics.clearCache();this.street=makeStreet(g.stores||STAGES,open,visibleSecret,scheduled);this.streetKey=streetKey;}this.visibleFixtures=[];
            this.camera.update(g,this.cssW/this.cssH,dt);this.sky.draw(sky,this.camera,this.cssW,this.cssH);
            const m=new Mesh(),foreground=new Mesh();m.lightMode=foreground.lightMode="outdoor";if(!this.camera.firstPerson)shadow(m,g.player.x,g.player.z);
            if(this.camera.firstPerson){}
            else person(m,{...g.player,hair:g.character?.hair,walk:g.data.reduced||g.data.comfort?0:g.player.walk,pivot:g.data.reduced||g.data.comfort?0:g.player.pivot},g.character?.color||"#80aa8b",true);
            if(g.storyMode)for(const p of pedestrians(g)){shadow(m,p.x,p.z);person(m,p,p.color);}
            // Optional encounters live in the world, not merely in a side panel.
            const a=g.activeStory,e=a?.street;
            if(e){
                const p=encounterPositions(a),d=ENCOUNTERS[e.kind];
                shadow(m,p.npc.x,p.npc.z);
                person(m,{...p.npc,face:0,walk:0,hair:"#524345"},d.color);
                if(e.status==="open"&&d.object){
                    if(e.kind===0){m.box(p.object.x,.085,p.object.z,.29,.14,.22,"#674236");m.box(p.object.x,.16,p.object.z,.24,.025,.035,"#d8b27a");}
                    else {m.box(p.object.x,.26,p.object.z,.40,.46,.31,"#c59354");m.box(p.object.x,.55,p.object.z,.32,.07,.06,"#795938");}
                }
                const v=p.vendor;
                m.box(v.x,1.02,v.z,.86,2.04,.55,"#253f64");m.box(v.x,1.36,v.z+.29*v.dir,.68,.85,.045,"#e1d1ad");
                for(let row=0;row<2;row++)for(let j=0;j<4;j++)m.box(v.x-.24+j*.16,1.12+row*.34,v.z+.33*v.dir,.11,.22,.055,["#b2865a","#77a6b2","#ddb06d","#cda9b5"][j]);
                m.box(v.x,.42,v.z+.30*v.dir,.56,.21,.04,"#151e33");
                if(e.status==="carrying"&&!this.camera.firstPerson){const q=g.player;m.box(q.x+Math.sin(q.face)*.4,.8,q.z+Math.cos(q.face)*.4,.25,.14,.2,"#9b7358");}
            }
            this.graphics.draw(this.camera,[this.street.mesh,this.street.glow,this.street.lamp],m,null,foreground,sky.lighting);this.drawLabels(dt);return;
        }
        if(this.lastStage!==s.id){this.graphics.clearCache();this.store=makeStore(s,l);this.patio=makePatio(s);this.lastStage=s.id;}
        this.camera.update(g,this.cssW/this.cssH,dt);this.sky.draw(sky,this.camera,this.cssW,this.cssH);
        const {base,back,left,east,front,outside,windows,fixtures}=this.store;
        const meshes=[outside,windows,base,back,left,east,front,...fixtures.map(f=>f.mesh)];
        for(const mesh of meshes)mesh.lightMode??="indoor";
        this.visibleFixtures=fixtures;
        const m=new Mesh();m.lightMode=g.player.z>6.6?"outdoor":"indoor";
        if(g.patioOpen||g.travelling)meshes.push(this.patio.mesh);
        if(g.patioOpen&&!g.travelling)meshes.push(this.patio.frame);
        if(g.patioOpen&&r?.deliveries>0&&!g.travelling)for(let j=0;j<r.deliveries;j++)prop(m,"delivery-box",LOAD.x+j*.62,.28,LOAD.z,s);
        if(g.storyMode&&r&&!g.tutorial)for(const [j,k] of ["broom","mop"].entries())if(toolAvailable(r,k))prop(m,k,CLEANING_RACK.x,.67,-1.60+j*.52,s);
        for(const debris of r?.mess||[]){
            if(debris.kind==="closing"){for(let j=0;j<5;j++)m.sphere(debris.x+(j-2)*.15,.045,debris.z+(j%2)*.12,.16,.009,.11,"#8d9fa1",8,4);}
            else if(debris.kind==="opening"){for(let j=0;j<9;j++)m.sphere(debris.x+((j%3)-1)*.16,.042,debris.z+(Math.floor(j/3)-1)*.16,.063,.012,.05,"#8d7967",6,3);}
            else if(debris.kind==="pile"){m.sphere(debris.x,.077,debris.z,.22,.045,.15,"#8c7c68",10,4);}
            else for(let j=0;j<4;j++){const x=debris.x+(j-1.5)*.17,z=debris.z+((j%2)-.5)*.20;
                if(j%2===0)product(m,"can",x,.16,z,debris.kind==="broken"?"#c7836a":"#8ca3b5");
                else m.box(x,.07,z,.14,.06,.17,"#e8ddab");}
        }
        if(r?.foundAvailable&&r.case.kind==="sign"){const p=l.item;prop(m,"lost",p.x,p.y,p.z,s);}
        if(r?.foundAvailable)r.case.papers.forEach((doc,j)=>{if(!r.taken[doc.id]){const p=l.documents[j];prop(m,doc.id,p.x,p.y,p.z,s);}});
        const gifts=r?.inventory.gifts??1;
        if(gifts>0){
            if((s.template??s.id)===3)prop(m,"gift",l.hot.x,1.26,l.hot.z-.39,s);
            else if((s.template??s.id)===1)prop(m,"gift",-7.37,.61,2.03,s);
            else prop(m,"gift",-7.02,1.02,2.08,s);
        }
        const coffee=l.coolers.find(o=>o.id==="coffee"),drinks=g.visiting?6:r?.inventory.drinks??[0,2,1][(g.stage.template??g.stage.id)-1];
        for(let j=0;j<Math.min(g.groupMode?12:6,drinks);j++)product(m,"coffee",coffee.x-coffee.w/2+.28+(j%6)*.28,1.64-Math.floor(j/6)*.38,coffee.z+.70,["#b17b51","#a87555","#c59b77"][(s.template??s.id)-1]);
        // Actual stock boxes on the accessible surface, not a generic invisible action.
        for(let j=0;j<Math.min(r?.inventory.boxes??4,8);j++)prop(m,"box",-7.56+(j%4)*.55,1.36+Math.floor(j/4)*.41,-5.04,s);
        if(r)for(const d of r.inventory.dropped)prop(m,d.kind,d.x,d.kind==="box"?.24:.20,d.z,s);
        const avatar={...g.player,hair:g.character?.hair,walk:g.data.reduced||g.data.comfort?0:g.player.walk,pivot:g.data.reduced||g.data.comfort?0:g.player.pivot};
        const foreground=new Mesh();foreground.lightMode=m.lightMode;
        if(g.receiptPoint?.())m.box(-6.02,.87,5.50,.23,.02,.15,"#f9e8b7");
        if(this.camera.firstPerson){if(g.visit?.basket||r?.inventory.hand)viewmodel(foreground,this.camera,g,s);}
        else {shadow(m,avatar.x,avatar.z);person(m,avatar,g.character?.color||"#80aa8b",true);}
        const carry=(a,kind)=>{
            const x=a.x+Math.sin(a.face)*.37/WORLD_SCALE,z=a.z+Math.cos(a.face)*.37/WORLD_SCALE;
            prop(m,kind,x,.79,z,s);
        };
        if((g.visit?.basket||r?.inventory.hand)&&!g.travelling&&!this.camera.firstPerson){
            const action=r?.cleanAction;
            if(action&&!g.data.comfort&&!g.data.reduced&&action.until>g.elapsed){
                const sweep=Math.sin((action.until-g.elapsed)*Math.PI*4)*.32;
                carry({...avatar,face:avatar.face+sweep},g.visit?.basket||r.inventory.hand);
            }else carry(avatar,g.visit?.basket||r.inventory.hand);
        }
        if(g.visiting){const clerk={x:l.cashier.x,z:l.cashier.z,face:Math.PI,walk:0,hair:"#504644"};shadow(m,clerk.x,clerk.z);person(m,clerk,"#87a5c2",true);}
        for(const p of g.remotePlayers||[g.remotePlayer].filter(Boolean)){if(p.scene!==g.scene||p.stage!==g.stageIndex)continue;shadow(m,p.x,p.z);person(m,p,p.color||"#b18cce",true);if(p.hand)carry(p,p.hand);}
        for(const id of actorIds){
            const a=r?.present[id]&&r.actors[id];if(!a)continue;
            shadow(m,a.x,a.z);const model=a.state==="eating"?{...a,z:5.40,walk:0}:g.data.reduced?{...a,walk:0}:a;person(m,model,g.info(id).color);
            if(a.basket)carry(model,a.basket);
            else if(id==="finder"&&!r.foundAvailable&&["enter","deliver"].includes(a.state))carry(a,"lost");
        }
        this.graphics.draw(this.camera,meshes,m,g.patioOpen&&!g.travelling?this.patio.glass:null,foreground,sky.lighting);this.drawLabels(dt);
    }
    occluded(x,y,z,excluded=null){
        const end=[x,y,z];
        return this.visibleFixtures.some(f=>{
            if(f.id===excluded)return false;
            const hit=segmentBox(this.camera.eye,end,f,-.035);
            return hit&&hit.enter<.97&&hit.exit>.02;
        });
    }
    drawLabels(dt=.04){
        const g=this.game,r=g.run,points=[...g.points(),...(g.scene==="store"&&!g.travelling?actorIds.flatMap(id=>{const a=r?.present[id]&&r.actors[id];return a?.state==="leaving"&&r.bubbles[id]?.until>g.elapsed?[{id,...g.info(id),x:a.x,z:a.z,y:2.13,state:"leaving"}]:[]}):[])],signs=g.scene==="facility"?[]:g.scene==="street"?this.street.signs:g.travelling?[{...EXIT,id:"exit-sign",target:"exit",text:"퇴근 · 출입구",type:"street-shop"}]:[...this.store.signs,...(g.patioOpen?[{id:"patio-delivery-sign",target:"delivery",text:"물류 하역장",x:LOAD.x,y:1.6,z:LOAD.z,type:"street-shop"},{id:"patio-border",text:"근무 구역 · 퇴근 후 해제",x:1.25,y:2.25,z:10.35,type:"boundary"}]:[])];
        if(this.labelSerial!==g.serial){
            this.labelSerial=g.serial;this.labelStates.clear();g.setHover(null);this.pointer=null;g.focusId=null;this.focusCandidate=null;this.focusTime=0;
            for(const e of this.labelMap.values())e.remove();this.labelMap.clear();
        }
        const ids=new Set([...points,...signs].map(p=>p.id));
        for(const [id,e] of this.labelMap)if(!ids.has(id)){e.remove();this.labelMap.delete(id);this.labelStates.delete(id);}
        const stateFor=id=>{
            if(!this.labelStates.has(id))this.labelStates.set(id,{});
            return this.labelStates.get(id);
        };
        const inFrame=(q,shown)=>q.visible&&q.x>(shown?-20:28)&&q.x<this.cssW-(shown?-20:28)&&q.y>(shown?-16:28)&&q.y<this.cssH-(shown?6:48);
        const behind=q=>!q.visible||!Number.isFinite(q.x)||!Number.isFinite(q.y);
        const setHidden=(e,hidden)=>{if(e.hidden!==hidden)e.hidden=hidden;};
        this.regions=[];
        const place=(e,q)=>{
            // Fixed-sized text at whole-pixel coordinates does not pulse as depth changes.
            const left=Math.round(Math.max(12,Math.min(this.cssW-12,q.x)))+"px",top=Math.round(Math.max(14,Math.min(this.cssH-20,q.y)))+"px";
            if(!e.style.left||Math.abs(parseFloat(e.style.left)-parseFloat(left))>=3)e.style.left=left;
            if(!e.style.top||Math.abs(parseFloat(e.style.top)-parseFloat(top))>=3)e.style.top=top;
        };
        // One permanent label per fixture. The fallback never alternates with
        // its sign when the latter gets close to the viewport edge.
        const signedTargets=new Set(signs.filter(p=>p.target&&!p.wayfinding).map(p=>p.target));
        if(g.run?.inventory.hand==="delivery-box")signedTargets.add("delivery-stock");
        if((g.stage.template??g.stage.id)===1&&signedTargets.has("lost"))signedTargets.add("evidence");
        for(const p of signs){
            let e=this.labelMap.get(p.id);
            if(!e){
                e=document.createElement("span");
                e.className="world-sign "+p.type;if(p.target)e.dataset.id=p.target;
                this.labels.append(e);this.labelMap.set(p.id,e);
            }
            const state=stateFor(p.id),q=this.camera.project([p.x,p.y,p.z],this.cssW,this.cssH),d=dist(p,g.player);
            const insideStock=g.player.x<-4.82&&g.player.z<-2.65;
            const available=!["evidence","delivery"].includes(p.target)||!!g.point(p.target);
            const wanted=available&&!(p.wayfinding&&insideStock)&&inFrame(q,state.visible)&&(p.target||d<(state.visible?8.5:7.5))&&!this.occluded(p.x,p.y,p.z,p.fixture||"")&&(g.scene!=="street"||g.lineClear(g.player,p));
            const visible=labelVisible(state,wanted,dt,behind(q)||!available);
            setHidden(e,!visible);if(!visible)continue;
            const stock=p.type==="coffee"?(r?.inventory.drinks??[0,2,1][(g.stage.template??g.stage.id)-1]):null;
            const boxes=p.type==="stock-box"?(r?.inventory.boxes??4):null;
            const reserved=p.id==="sign-reserved"?r?.case.papers.filter(doc=>!r.taken[doc.id]).length:null;
            const label=reserved!=null?p.text+" · "+reserved+"개":r?.inventory.hand==="delivery-box"&&p.target==="stock"?"창고 · 물류 상자 적재":boxes!==null?p.text+" · "+(boxes===0?"재고 없음":boxes+"상자"):stock===null?p.text:p.text+(stock===0?" · 품절":" · "+stock+"개");
            if(e.textContent!==label)e.textContent=label;
            place(e,q);
            e.classList.toggle("empty",stock===0||boxes===0);
            if(p.target&&!p.wayfinding){let id=p.target;if(id==="stock"&&r?.inventory.hand==="delivery-box")id="delivery-stock";if(id==="lost"&&(g.stage.template??g.stage.id)===1&&g.point("evidence"))id="evidence";
                if(g.point(id))this.regions.push({id,x:parseFloat(e.style.left),y:parseFloat(e.style.top),anchor:true});}
        }
        for(const p of points){
            // A nearby fixture already has its own sign. Do not stack a second
            // flashing name label on top of it; keep NPCs/evidence discoverable.
            let e=this.labelMap.get(p.id);
            if(!e){e=document.createElement("span");e.className="world-label";e.dataset.id=p.id;this.labels.append(e);this.labelMap.set(p.id,e);}
            const actor=actorIds.includes(p.id)||p.streetActor,x=p.visualX??p.x,z=p.visualZ??p.z,y=p.y||1.6;
            const q=this.camera.project([x,y,z],this.cssW,this.cssH),d=dist(p,g.player),state=stateFor(p.id);
            const bubble=""; // Dialogue stays in the fixed subtitle panel.
            const isPaper=p.id==="evidence"||p.kind?.startsWith("paper-"),fixture=({fridge:"coffee",stock:"stock",counter:"counter",gift:"gift",snack:"snacks",lost:"lost",evidence:g.stage.itemLocation==="stock"?"stockSide":g.stage.itemLocation,decoy:(g.stage.template??g.stage.id)===1?"counter":"lost"})[p.id]||"";
            const radius=p.id.startsWith("facility-")?6:p.id.startsWith("street-")||p.id.startsWith("town-")||p.id.startsWith("visit-")?8.0:isPaper?3.3:actor?7.7:p.id?.startsWith("mess-")?6.5:3.1;
            const duplicate=signedTargets.has(p.id);
            const wanted=!duplicate&&inFrame(q,state.visible)&&d<radius+(state.visible?1.25:0)&&
                !this.occluded(x,y,z,fixture)&&(g.scene!=="street"||g.lineClear(g.player,p));
            const visible=labelVisible(state,wanted,dt,behind(q)||duplicate);
            setHidden(e,!visible);if(!visible)continue;
            place(e,q);
            if(g.point(p.id))this.regions.push({id:p.id,x:parseFloat(e.style.left),y:parseFloat(e.style.top),anchor:true});
            e.classList.toggle("actor-label",actor);e.classList.toggle("evidence-label",isPaper);
            const label=actor?p.name+(p.state==="queue"?" · 계산 대기":p.state==="eating"?" · 취식 중":p.state==="argue"?" · 항의 중":p.state==="leaving"?" · 퇴장 중":""):p.name;
            if(e.dataset.label!==label||e.dataset.bubble!==bubble){
                e.dataset.label=label;e.dataset.bubble=bubble;e.replaceChildren();
                const name=document.createElement("span");name.className="world-name";name.textContent=label;e.append(name);
                if(bubble){const b=document.createElement("span");b.className="speech-bubble";b.textContent=bubble;e.append(b);}
            }
        }
        // Visible labels and the projected surfaces immediately below them are selectable.
        const poseKey=[g.player.x.toFixed(2),g.player.z.toFixed(2),g.player.face.toFixed(3)].join(",");
        if(poseKey!==this.lastPointerPose&&!this.pointerDirty&&!g.data.worldNames){g.setHover(null);this.pointer=null;}
        this.lastPointerPose=poseKey;
        if(this.pointer&&this.pointerDirty){
            const {x,y}=this.pointer;
            const ranked=this.regions.filter(p=>Math.abs(p.x-x)<85&&Math.abs(p.y-y+20)<64).map(p=>({...p,d:Math.hypot(p.x-x,p.y+20-y)})).sort((a,b)=>a.d-b.d);
            const old=ranked.find(p=>p.id===g.hoverId),hit=old&&ranked[0]&&old.d<ranked[0].d+12?old:ranked[0];
            g.setHover(hit?.id??null);
        }
        this.pointerDirty=false;
        // The text is never projected to the scene in fixed-label mode. Instead,
        // the bottom bar names the centered object after a short dwell.
        const focus=this.regions.map(q=>({...q,d:Math.hypot(q.x-this.cssW/2,q.y-this.cssH*.52)})).filter(q=>q.d<Math.min(this.cssW*.23,175)).sort((a,b)=>a.d-b.d)[0]?.id||null;
        if(focus!==this.focusCandidate){this.focusCandidate=focus;this.focusTime=0;}else this.focusTime=(this.focusTime||0)+dt;
        if(this.focusTime>=.18||!g.focusId)g.focusId=focus;
        const p=g.interactionTarget(),ready=g.canInteract(p),b=this.actionButton;
        const marker=document.getElementById("target-marker");
        if(marker){const target=p?.id||g.focusId,a=target&&this.regions.find(q=>q.id===target);marker.hidden=!!g.data.worldNames||!a||!g.canMove;
          if(!marker.hidden){marker.style.left=Math.round(a.x)+"px";marker.style.top=Math.round(a.y)+"px";}}

        if(b){
            const anchors=p?this.regions.filter(q=>q.id===p.id):[];
            const a=anchors.sort((a,b)=>Math.hypot(a.x-this.cssW/2,a.y-this.cssH/2)-Math.hypot(b.x-this.cssW/2,b.y-this.cssH/2))[0];
            const show=!!a&&g.canMove&&(ready||g.hoverId===p?.id);
            const state=stateFor("action-"+(p?.id||"none"));
            if(b.dataset.id!==p?.id){state.visible=show;state.pending=0;}
            const visible=labelVisible(state,show,dt,!p||!g.canMove||(!ready&&g.hoverId!==p.id));
            b.hidden=!visible;
            if(visible){
                b.dataset.id=p.id;b.disabled=!ready||p.id==="exit";
                const label=!ready?"가까이 이동":p.id==="exit"?"W · 출입구 통과":"E · "+g.hint(p.id);
                if(b.textContent!==label)b.textContent=label;
                if(a)place(b,{x:Math.max(110,Math.min(this.cssW-110,a.x)),y:Math.min(this.cssH-56,a.y+26)});
            }
        }
        this.onTargetChange?.();
    }
    setPointer(x,y){this.pointer={x,y};this.pointerDirty=true;}
    clearPointer(){this.pointer=null;this.pointerDirty=false;this.game.setHover(null);}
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

function makePatio(s){
 const mesh=new Mesh(),frame=new Mesh(),glass=new Mesh();mesh.lightMode=frame.lightMode=glass.lightMode="outdoor";
 mesh.box(0,-.075,8.55,17.1,.15,4.25,"#a6b4ae");
 for(let x=-8;x<8;x+=1.4)mesh.box(x,.007,8.55,.025,.015,4.15,"#cbd2c5");
 mesh.box(4.38,.065,8.8,2.3,.13,1.45,"#aa9477");
 mesh.box(0,.01,10.35,17.1,.025,.12,"#d2e5df");
 for(const [x,z,w,d] of [[0,10.45,16.4,.045],[-8.2,8.48,.045,3.97],[8.2,8.48,.045,3.97]]){
   glass.box(x,1.15,z,w,2.3,d,"#65c7cb");
   frame.box(x,.12,z,w,.09,d+.035,"#7fd2ce");frame.box(x,2.3,z,w,.065,d+.035,"#7fd2ce");
 }
 for(let x=-8.2;x<=8.21;x+=2.05)frame.box(x,1.15,10.45,.055,2.3,.055,"#a2dedb");
 return {mesh,frame,glass};
}
