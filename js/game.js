import {chorePoints,SHIFT_BOUNDS,PATIO_WALLS} from "./systems/chores.js?v=8.1";
import {EXIT,DEPARTURE_BOUNDS,STREET_BOUNDS,STREET_CENTERS,STREET_OBSTACLES,FRONT_WALLS,streetDoor} from "./street.js?v=8.1";
import {STAGES,layoutFor} from "./stages/index.js?v=8.1";
import {Player} from "./player.js?v=8.1";
import {itemName} from "./inventory.js?v=8.1";
import {actionHint} from "./dialogue.js?v=8.1";
import {actorIds,actorInfo,tickCustomers,payable,tickAftermath,tickDepartures} from "./customers.js?v=8.1";
import {isPaper,evidenceName,evidenceAvailable} from "./cases.js?v=8.1";
import {Investigation} from "./systems/investigation.js?v=8.1";
import {createShift,workInteraction} from "./systems/work.js?v=8.1";
import {DURATION,finishTimeline,milestone,allGoalsComplete} from "./systems/timeline.js?v=8.1";
import {Tutorial} from "./tutorial.js?v=8.1";
import {load,save,defaults} from "./storage.js?v=8.1";
export {DURATION};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export class Game{
    constructor(data=load()){
        this.data=data;this.stageIndex=Math.min(Math.max(data.stage,0),STAGES.length-1);
        this.scene="store";this.layout=layoutFor(this.stage);this.phase="ready";this.player=new Player();this.player.clearance=.26;this.run=null;
        this.pending=null;this.events=[];this.toast="";this.toastUntil=0;this.inputCount=0;
        this.tutorial=null;this.inspection=null;this.investigation=new Investigation(this);this.practiceStage=0;this.cameraAngle=0;this.cameraPitch=-.23;this.nearestId=null;this.lastInteraction=null;this.serial=0;
    }
    get stage(){return STAGES[this.stageIndex];}
    get notes(){return this.tutorial?(this.run?.tutorialNotes||[]):(this.data.notes[this.stage.id]||[]);}
    get limit(){return this.run?.limit??this.data.limit??DURATION;}
    get elapsed(){return this.run?.elapsed||0;}
    get travelling(){return this.scene==="street"||this.phase==="offDuty"||this.phase==="paused"&&this.pausedFrom==="offDuty";}
    get canMove(){return ["running","offDuty","street"].includes(this.phase);}
    get patioOpen(){return !this.tutorial&&this.stage.id>=2&&!!this.run;}
    get obstacles(){return this.scene==="street"?STREET_OBSTACLES:this.travelling||this.patioOpen?[...this.layout.obstacles,...PATIO_WALLS]:this.layout.obstacles;}
    get nextStore(){const n=STAGES.findIndex((s,i)=>i>this.stageIndex&&!this.data.clears?.[s.id]);return n>=0?n:STAGES.findIndex(s=>!this.data.clears?.[s.id]);}
    depart(){
        if(this.phase!=="success"||this.run?.aftermath?.remaining>0)return false;
        this.phase="offDuty";this.player.bounds=this.patioOpen?SHIFT_BOUNDS:DEPARTURE_BOUNDS;this.player.route=[];this.pending=null;this.nearestId=null;this.serial++;if(this.player.z>6.66){this.enterStreet();return true;}this.announce("근무 종료 · 출입구로 걸어 나가세요.");return true;
    }
    enterStreet(){
        this.scene="street";this.phase="street";this.player.x+=STREET_CENTERS[this.stageIndex];this.player.z=Math.max(7.0,this.player.z);this.player.bounds=STREET_BOUNDS;this.player.route=[];this.pending=null;this.nearestId=null;this.serial++;
        const next=this.nextStore;this.cameraAngle=next<0?Math.PI:next>this.stageIndex?-Math.PI/2:Math.PI/2;this.syncFacing();
        this.announce(this.nextStore<0?"모든 사건 해결! 마을을 자유롭게 둘러보세요.":"다음 근무지 · "+STAGES[this.nextStore].store);
    }
    enterStore(index){
        if(this.phase!=="street"||!STAGES[index]||dist(this.player,streetDoor(index))>1.45)return false;
        this.switchStage(index);this.start();this.player.x=EXIT.x;this.player.z=5.82;this.player.face=Math.PI;return true;
    }
    get line(){return this.run?.speech||null;}
    get hand(){return itemName(this.run?.inventory.hand,this.stage);}
    get checkoutCustomer(){return payable(this);}
    info(id){return actorInfo(this.stage,id);}
    save(){return save(this.data);}
    log(text){this.events.unshift({time:Math.floor(this.elapsed),text});this.events=this.events.slice(0,20);}
    announce(text){this.toast=text;this.toastUntil=Date.now()+2300;}
    recordClue(kind,text){this.run.clues[kind]=text;this.remember(text);milestone(this,"clue-"+kind,({claim:"손님의 사연을 들음",witness:"배달원의 증언을 들음",notice:"창문 안내문을 조사함",route:"공식 배차표를 조사함"})[kind]||"단서 발견");}
    canHearLoss(){return this.tutorial?this.tutorial.canHearLoss():this.elapsed>=this.stage.guest.arrival+(this.stage.id===1?11:2.5);}
    remember(text){
        if(this.notes.includes(text))return;
        if(this.tutorial)this.run.tutorialNotes.push(text);else{this.data.notes[this.stage.id]=[...this.notes,text];this.save();}
        this.log("기억 노트에 단서를 기록했다.");
    }
    switchStage(index){
        if(!Number.isInteger(index)||!STAGES[index])return;
        this.tutorial=null;this.inspection=null;this.stageIndex=index;this.layout=layoutFor(this.stage);this.data.stage=index;this.save();
        this.scene="store";this.phase="ready";this.run=null;this.player=new Player();this.player.clearance=.26;this.cameraAngle=0;this.cameraPitch=-.23;this.nearestId=null;
        this.pending=null;this.events=[];this.toast="";this.serial++;
    }
    start(){
        if(this.tutorial)this.switchStage(this.practiceStage);
        this.data.loops++;this.data.attempts??={};const id=this.stage.id;const variant=this.data.attempts[id]||0;this.data.attempts[id]=variant+1;this.save();this.beginRun(false,variant);
    }
    startTutorial(){
        if(this.tutorial)this.switchStage(this.practiceStage);
        this.practiceStage=this.stageIndex;this.stageIndex=0;this.layout=layoutFor(this.stage);
        this.beginRun(true);this.tutorial=new Tutorial(this);
    }
    exitTutorial(){if(this.tutorial)this.switchStage(this.practiceStage);}
    completeTutorial(){
        if(!this.tutorial||this.phase!=="running")return;
        this.data.tutorialDone=true;this.save();this.phase="tutorialComplete";
        this.player.route=[];this.player.walk=0;this.pending=null;this.run.speech=null;
    }
    beginRun(tutorial=false,variant=0){
        this.scene="store";this.inspection=null;this.player=new Player();this.player.clearance=.26;this.cameraAngle=0;this.cameraPitch=-.23;this.nearestId=null;
        this.pending=null;this.events=[];this.toast="";this.serial++;
        this.run=createShift(this.stage,this.data.wait,tutorial,this.data.limit,this.data.complexity??5,variant);
        this.phase="running";if(this.patioOpen&&!tutorial)this.player.bounds=SHIFT_BOUNDS;this.log("새 근무 시작");
    }
    paper(id){return this.investigation.paper(id);}
    paperRead(id){return this.investigation.paperRead(id);}
    inspectTray(){return this.investigation.inspectTray();}
    readNotice(){return this.investigation.readNotice();}
    choosePaper(id){return this.investigation.choosePaper(id);}
    inspectHeld(){return this.investigation.inspectHeld();}
    flipInspection(){return this.investigation.flip();}
    takeInspected(){return this.investigation.take();}
    backToTray(){return this.investigation.back();}
    closeInspection(){return this.investigation.close();}
    changeSign(field,delta){return this.investigation.changeSign(field,delta);}
    saveSign(){return this.investigation.saveSign();}
    pause(){if(this.canMove){this.pausedFrom=this.phase;this.phase="paused";this.player.walk=0;}}
    resume(){if(this.phase==="paused")this.phase=this.pausedFrom||"running";}
    resetData(){this.data=defaults();this.switchStage(0);}
    syncFacing(){this.player.face=Math.atan2(-Math.sin(this.cameraAngle),-Math.cos(this.cameraAngle));}
    rotate(delta,pitch=0){if(this.canMove){
        this.cameraAngle=Math.atan2(Math.sin(this.cameraAngle+delta),Math.cos(this.cameraAngle+delta));
        this.cameraPitch=Math.max(-.85,Math.min(.45,this.cameraPitch+pitch));
        this.syncFacing();
    }}
    toggleView(){this.data.view=this.data.view==="third"?"close":"third";this.cameraPitch=-.23;this.save();}
    faceTarget(p,dt=1){if(this.data.view==="third"||!p)return;
        const dx=p.x-this.player.x,dz=p.z-this.player.z;if(Math.hypot(dx,dz)<.08)return;
        const a=Math.atan2(-dx,-dz),d=Math.atan2(Math.sin(a-this.cameraAngle),Math.cos(a-this.cameraAngle));
        this.cameraAngle+=d*Math.min(1,dt*8);
        this.syncFacing();
    }
    lineClear(a,b){
        const n=Math.max(1,Math.ceil(dist(a,b)/.22));
        for(let i=1;i<n;i++){
            const t=i/n,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;
            if(this.obstacles.some(o=>o.type!=="counter"&&o.height>1.35&&Math.abs(x-o.x)<o.w/2&&Math.abs(z-o.z)<o.d/2))return false;
        }
        return true;
    }
    canTalk(id,radius=2.6){
        const a=this.run?.actors[id];
        return !!(a&&this.run.present[id]&&dist(this.player,a)<=radius&&this.lineClear(this.player,a));
    }
    atRegister(){return this.player.z>3.61&&dist(this.player,this.layout.cashier)<1.5;}
    point(id){
        const r=this.run,l=this.layout;
        if(this.scene==="street"){const i=Number(id?.split("-")[1]);return id?.startsWith("store-")&&STAGES[i]?{id,name:STAGES[i].store,...streetDoor(i),y:2.5}:null;}
        if(this.travelling)return id==="exit"?EXIT:null;
        if(id==="evidence"&&evidenceAvailable(r))
            return {id,name:evidenceName(r),...l.item.approach,visualX:l.item.x,visualZ:l.item.z,y:l.item.y+.18};
        const chore=chorePoints(this).find(p=>p.id===id);if(chore)return chore;
        if(id==="stock"&&r?.inventory.hand==="delivery-box")return null;
        if(l.points[id]){
            const p={id,...l.points[id]};
            if(id==="counter")Object.assign(p,{visualX:l.counter.x,visualZ:l.counter.z});
            if(id==="stock")Object.assign(p,{visualX:-6.65,visualZ:-5.12});
            if(id==="window"&&r?.case.kind==="sign")p.name="셔틀 안내판 · "+r.sign.time+" "+r.sign.stop;
            return p;
        }
        if(r?.present[id]){
            const a=r.actors[id];
            if(a.state==="leaving")return null;
            return {id,...this.info(id),x:a.x,z:a.z,y:2.13,face:a.face,walk:a.walk,state:a.state};
        }
        const d=r?.inventory.dropped.find(d=>d.id===id);
        return d?{...d,name:itemName(d.kind,this.stage),y:.27}:null;
    }
    points(){if(this.scene==="street")return STAGES.map((s,i)=>this.point("store-"+i));if(this.travelling)return [EXIT];return [...chorePoints(this).map(p=>p.id),...Object.keys(this.layout.points),"evidence",...actorIds,...(this.run?.inventory.dropped||[]).map(d=>d.id)].map(id=>this.point(id)).filter(Boolean);}
    hint(id){return id==="delivery"?"물류 상자 집기":id==="delivery-stock"?"창고에 적재":id?.startsWith("mess-")?"청소하기":id==="rude"?"손님 진정시키기":id==="diner"?"취식 손님 응대":id==="exit"?"밖으로 나가기":id?.startsWith("store-")?"매장 입장 · 근무 시작":actionHint(this,id);}
    inRange(p,radius=1.28){
        if(this.travelling)return dist(this.player,p)<=radius;
        if(p.id==="counter")return this.atRegister();
        if(actorIds.includes(p.id))return this.canTalk(p.id,1.65);
        return dist(this.player,p)<=radius&&this.lineClear(this.player,p);
    }
    nearest(){
        const guided=this.tutorial?.view(this)?.target;
        if(guided&&this.phase==="running"){const q=this.point(guided);if(q&&this.inRange(q,1.42)){this.nearestId=q.id;return q;}}
        if(this.phase==="running"&&this.atRegister()&&this.checkoutCustomer){this.nearestId="counter";return this.point("counter");}
        const h=this.run?.inventory.hand;
        const weight=q=>dist(this.player,q)-(h==="box"&&q.id==="fridge"?.8:h==="gift"&&q.id==="finder"?.7:isPaper(h)&&q.id==="guest"?.8:q.id==="counter"&&this.checkoutCustomer?.65:q.id==="evidence"?(this.stage.id===2?.08:.84):0);
        const candidates=this.points().filter(p=>this.inRange(p,1.42)).sort((a,b)=>weight(a)-weight(b));
        const best=candidates[0],previous=candidates.find(p=>p.id===this.nearestId);
        const chosen=previous&&best&&weight(previous)<=weight(best)+.18?previous:best;
        this.nearestId=chosen?.id??null;return chosen||null;
    }
    navigate(id){
        if(!this.canMove)return;
        if(id==="stock"&&this.run?.inventory.hand==="delivery-box")id="delivery-stock";
        const p=this.point(id);if(!p)return;
        if(this.travelling){this.pending=id;this.player.goTo(p,this.obstacles,id==="exit"?.18:.50);return;}
        if(this.inRange(p)){this.faceTarget(p);this.interact(id);return;}
        this.pending=id;this.pendingGoal={x:p.x,z:p.z};this.pendingAt=this.elapsed;
        this.player.goTo(p,this.obstacles,id==="counter"?.38:actorIds.includes(id)?.35:.85);
    }
    moveTo(x,z){
        if(!this.canMove)return;
        this.pending=null;this.player.goTo({x,z},this.obstacles,.22);
    }
    speak(id,text){
        const r=this.run;if(!r)return;
        const speech={id,name:this.info(id).name,text,until:r.elapsed+Math.max(3.3,Math.min(6.2,text.length*.105))};
        r.speech=speech;r.bubbles[id]=speech;
    }
    speechBusy(id){return !!(this.line&&this.line.id!==id&&this.line.until>this.elapsed);}
    sayIfNear(id,text,radius=2.75){if(this.canTalk(id,radius)&&!this.speechBusy(id)){this.speak(id,text);return true;}return false;}
    drop(){
        if(this.phase!=="running"||!this.run.inventory.hand)return;
        this.inputCount++;const i=this.run.inventory,name=this.hand;
        i.drop(this.player.x,this.player.z);this.announce(name+" 내려놓음");
    }
    interact(id=this.nearest()?.id){
        if(!this.canMove||!id)return;
        if(this.travelling){const p=this.point(id);if(!p||!this.inRange(p,1.45))return;if(id==="exit")this.navigate(id);else this.enterStore(Number(id.split("-")[1]));return;}
        const p=this.point(id);if(!p||!this.inRange(p,1.5)){this.announce("조금 더 가까이 가세요.");return;}
        this.inputCount++;this.lastInteraction=id;this.pending=null;this.player.route=[];
        if(!workInteraction(this,id))this.investigation.interact(id);
        this.finishIfComplete();
    }
    tick(dt,keys=new Set()){
        if(this.run?.aftermath?.remaining>0&&["success","failure"].includes(this.phase)){tickAftermath(this,dt);return;}
        if(this.canMove&&this.travelling){if(this.phase==="offDuty")tickDepartures(this,dt);this.walkTravel(dt,keys);return;}
        if(this.phase!=="running")return;
        const r=this.run;r.elapsed=this.tutorial?r.elapsed+dt:Math.min(r.limit,r.elapsed+dt);
        if(!this.tutorial&&r.elapsed>=r.limit){this.finish();return;}
        const dx=Number(keys.has("d")||keys.has("arrowright"))-Number(keys.has("a")||keys.has("arrowleft"));
        const dz=Number(keys.has("s")||keys.has("arrowdown"))-Number(keys.has("w")||keys.has("arrowup"));
        if(dx||dz){
            this.player.route=[];this.pending=null;
            const c=Math.cos(this.cameraAngle),v=Math.sin(this.cameraAngle);
            this.player.move(dx*c+dz*v,dz*c-dx*v,dt,this.obstacles,keys.has("shift")?1.48:1);
        }else{
            const p=this.pending&&this.point(this.pending);
            if(p&&this.inRange(p,1.18)){this.faceTarget(p);this.interact(this.pending);}
            else{
                if(p&&actorIds.includes(p.id)&&dist(p,this.pendingGoal)>.7&&this.elapsed-this.pendingAt>.45){
                    this.pendingGoal={x:p.x,z:p.z};this.pendingAt=this.elapsed;
                    this.player.goTo(p,this.obstacles,.35);
                }
                this.faceTarget(this.player.route[Math.min(3,this.player.route.length-1)],dt);
                if(this.player.follow(dt,this.obstacles)&&this.pending){
                    if(p&&this.inRange(p,1.5)){this.faceTarget(p);this.interact(this.pending);}
                    else if(p&&actorIds.includes(p.id)&&this.elapsed-this.pendingAt>.45){
                        this.pendingGoal={x:p.x,z:p.z};this.pendingAt=this.elapsed;this.player.goTo(p,this.obstacles,.22);
                    }else if(!p||!actorIds.includes(p.id)){this.pending=null;this.announce("직접 가까이 이동해 보세요.");}
                }
            }
        }
        this.syncFacing();
        if(this.phase!=="running")return;
        tickCustomers(this,dt);
        this.tutorial?.update(this);
    }
    walkTravel(dt,keys){
        const dx=Number(keys.has("d")||keys.has("arrowright"))-Number(keys.has("a")||keys.has("arrowleft"));
        const dz=Number(keys.has("s")||keys.has("arrowdown"))-Number(keys.has("w")||keys.has("arrowup"));
        if(dx||dz){this.pending=null;this.player.route=[];const c=Math.cos(this.cameraAngle),v=Math.sin(this.cameraAngle);this.player.move(dx*c+dz*v,dz*c-dx*v,dt,this.obstacles,keys.has("shift")?1.48:1);}
        else{
            const p=this.pending&&this.point(this.pending);
            this.faceTarget(this.player.route[Math.min(3,this.player.route.length-1)],dt);
            const done=this.player.follow(dt,this.obstacles);
            if(p&&this.scene==="street"&&dist(this.player,p)<.9){this.enterStore(Number(p.id.split("-")[1]));return;}
            if(done&&this.pending&&p?.id==="exit"&&dist(this.player,p)<.65){this.player.move(p.x-this.player.x,p.z-this.player.z,dt,this.obstacles);}
            else if(done)this.pending=null;
        }
        this.syncFacing();
        if(this.phase==="offDuty"&&this.player.z>6.66&&Math.abs(this.player.x-EXIT.x)<.8)this.enterStreet();
    }
    finishIfComplete(){
        if(!this.tutorial&&this.phase==="running"&&allGoalsComplete(this.run))this.finish();
    }
    finish(){return finishTimeline(this);}
}
