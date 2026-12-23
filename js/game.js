import {STAGES,layoutFor} from "./stages/index.js";
import {Player} from "./player.js";
import {Inventory,itemName} from "./inventory.js";
import {actionHint} from "./dialogue.js";
import {actorIds,actorInfo,tickCustomers,payable,checkout} from "./customers.js";
import {caseFor,isPaper,paperLabel,paperMatches,noticeText} from "./cases.js";
import {Tutorial} from "./tutorial.js";
import {load,save,defaults} from "./storage.js";
export const DURATION=60;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export class Game{
    constructor(data=load()){
        this.data=data;this.stageIndex=Math.min(Math.max(data.stage,0),STAGES.length-1);
        this.layout=layoutFor(this.stage);this.phase="ready";this.player=new Player();this.run=null;
        this.pending=null;this.events=[];this.toast="";this.toastUntil=0;this.inputCount=0;
        this.tutorial=null;this.inspection=null;this.practiceStage=0;this.cameraAngle=0;this.lastInteraction=null;this.serial=0;
    }
    get stage(){return STAGES[this.stageIndex];}
    get notes(){return this.tutorial?(this.run?.tutorialNotes||[]):(this.data.notes[this.stage.id]||[]);}
    get elapsed(){return this.run?.elapsed||0;}
    get obstacles(){return this.layout.obstacles;}
    get line(){return this.run?.speech||null;}
    get hand(){return itemName(this.run?.inventory.hand,this.stage);}
    get checkoutCustomer(){return payable(this);}
    info(id){return actorInfo(this.stage,id);}
    save(){return save(this.data);}
    log(text){this.events.unshift({time:Math.floor(this.elapsed),text});this.events=this.events.slice(0,20);}
    announce(text){this.toast=text;this.toastUntil=Date.now()+2300;}
    recordClue(kind,text){this.run.clues[kind]=text;this.remember(text);}
    canHearLoss(){return this.tutorial?this.tutorial.canHearLoss():this.elapsed>=this.stage.guest.arrival+11;}
    remember(text){
        if(this.notes.includes(text))return;
        if(this.tutorial)this.run.tutorialNotes.push(text);else{this.data.notes[this.stage.id]=[...this.notes,text];this.save();}
        this.log("기억 노트에 단서를 기록했다.");
    }
    switchStage(index){
        if(!Number.isInteger(index)||!STAGES[index])return;
        this.tutorial=null;this.inspection=null;this.stageIndex=index;this.layout=layoutFor(this.stage);this.data.stage=index;this.save();
        this.phase="ready";this.run=null;this.player=new Player();this.cameraAngle=0;
        this.pending=null;this.events=[];this.toast="";this.serial++;
    }
    start(){
        if(this.tutorial)this.switchStage(this.practiceStage);
        this.data.loops++;this.save();this.beginRun();
    }
    startTutorial(){
        if(this.tutorial)this.switchStage(this.practiceStage);
        this.practiceStage=this.stageIndex;this.stageIndex=0;this.layout=layoutFor(this.stage);
        this.beginRun();this.tutorial=new Tutorial(this);
    }
    exitTutorial(){if(this.tutorial)this.switchStage(this.practiceStage);}
    completeTutorial(){
        if(!this.tutorial||this.phase!=="running")return;
        this.data.tutorialDone=true;this.save();this.phase="tutorialComplete";
        this.player.route=[];this.player.walk=0;this.pending=null;this.run.speech=null;
    }
    beginRun(){
        this.inspection=null;this.player=new Player();this.cameraAngle=0;
        this.pending=null;this.events=[];this.toast="";this.serial++;
        this.run={elapsed:0,inventory:new Inventory(),wait:this.data.wait,present:{},arrived:{},
            served:{},actors:{},queue:[],held:false,returned:false,gifted:false,foundAvailable:false,
            finderTalked:false,windowChecked:false,recorded:false,speech:null,bubbles:{},clues:{},restocked:0,tutorialNotes:[],case:caseFor(this.stage),taken:{},observed:{},wrongReturns:0};
        this.run.inventory.drinks=[0,2,1][this.stageIndex];
        this.phase="running";this.log("새 근무 시작");
    }
    paper(id){return this.run?.case.papers.find(p=>p.id===id);}
    paperRead(id){const o=this.run?.observed[id];return !!(o?.code&&o?.mark);}
    openInspection(view){
        this.inspection=view;this.phase="inspecting";this.player.walk=0;this.player.route=[];this.pending=null;
    }
    inspectTray(){
        if(this.phase!=="running"||!this.run.foundAvailable)return;
        this.openInspection({kind:"tray"});
    }
    readNotice(){
        const r=this.run;r.windowChecked=true;this.recordClue("notice",noticeText(r.case));
        this.openInspection({kind:"notice"});
    }
    choosePaper(id){
        if(this.phase!=="inspecting"||this.inspection?.kind!=="tray"||!this.paper(id)||this.run.taken[id])return;
        this.inspection={kind:"paper",id,side:"front",fromTray:true};
        this.observePaper();
    }
    inspectHeld(){
        if(this.phase!=="running"||!isPaper(this.run?.inventory.hand))return;
        this.openInspection({kind:"paper",id:this.run.inventory.hand,side:"front",fromTray:false});
        this.observePaper();
    }
    observePaper(){
        const v=this.inspection,p=this.paper(v?.id);
        if(!p)return;
        const r=this.run,o=r.observed[p.id]||(r.observed[p.id]={});
        const key=v.side==="front"?"code":"mark";
        o[key]=p[key];
        this.remember(p.label+" · "+(key==="code"?"접수 번호 "+p.code:"뒷면 도장 "+p.mark));
    }
    flipInspection(){
        if(this.phase!=="inspecting"||this.inspection?.kind!=="paper")return;
        this.inspection.side=this.inspection.side==="front"?"back":"front";this.observePaper();
    }
    takeInspected(){
        if(this.phase!=="inspecting"||this.inspection?.kind!=="paper"||!this.inspection.fromTray)return false;
        const id=this.inspection.id,r=this.run;
        if(r.taken[id]||!this.paperRead(id)||!r.inventory.take(id))return false;
        r.taken[id]=true;this.closeInspection();this.announce(paperLabel(id)+" 집음 · 손님에게 직접 건네세요.");return true;
    }
    backToTray(){if(this.phase==="inspecting"&&this.inspection?.fromTray)this.inspection={kind:"tray"};}
    closeInspection(){if(this.phase==="inspecting"){this.inspection=null;this.phase="running";}}
    pause(){if(this.phase==="running"){this.phase="paused";this.player.walk=0;}}
    resume(){if(this.phase==="paused")this.phase="running";}
    resetData(){this.data=defaults();this.switchStage(0);}
    rotate(delta){if(this.phase==="running")this.cameraAngle=(this.cameraAngle+delta+Math.PI*2)%(Math.PI*2);}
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
        if(id==="evidence"&&r?.foundAvailable&&r.case.papers.some(doc=>!r.taken[doc.id]))
            return {id,name:"분실물 서류 "+r.case.papers.filter(doc=>!r.taken[doc.id]).length+"장",...l.item.approach,visualX:l.item.x,visualZ:l.item.z,y:l.item.y+.18};
        if(l.points[id]){
            const p={id,...l.points[id]};
            if(id==="counter")Object.assign(p,{visualX:l.counter.x,visualZ:l.counter.z});
            if(id==="stock")Object.assign(p,{visualX:-6.65,visualZ:-5.12});
            return p;
        }
        if(r?.present[id]){
            const a=r.actors[id];
            if(a.state==="leaving")return null;
            return {id,...this.info(id),x:a.x,z:a.z,y:1.87,face:a.face,walk:a.walk,state:a.state};
        }
        const d=r?.inventory.dropped.find(d=>d.id===id);
        return d?{...d,name:itemName(d.kind,this.stage),y:.27}:null;
    }
    points(){return [...Object.keys(this.layout.points),"evidence",...actorIds,...(this.run?.inventory.dropped||[]).map(d=>d.id)].map(id=>this.point(id)).filter(Boolean);}
    hint(id){return actionHint(this,id);}
    inRange(p,radius=1.28){
        if(p.id==="counter")return this.atRegister();
        if(actorIds.includes(p.id))return this.canTalk(p.id,1.65);
        return dist(this.player,p)<=radius&&this.lineClear(this.player,p);
    }
    nearest(){
        const guided=this.tutorial?.view(this)?.target;
        if(guided&&this.phase==="running"){const q=this.point(guided);if(q&&this.inRange(q,1.42))return q;}
        if(this.phase==="running"&&this.atRegister()&&this.checkoutCustomer)return this.point("counter");
        const h=this.run?.inventory.hand;
        const weight=q=>dist(this.player,q)-(h==="box"&&q.id==="fridge"?.8:h==="gift"&&q.id==="finder"?.7:isPaper(h)&&q.id==="guest"?.8:q.id==="counter"&&this.checkoutCustomer?.65:q.id==="evidence"?.84:0);
        return this.points().filter(p=>this.inRange(p,1.42)).sort((a,b)=>weight(a)-weight(b))[0]||null;
    }
    navigate(id){
        if(this.phase!=="running")return;
        const p=this.point(id);if(!p)return;
        if(this.inRange(p)){this.interact(id);return;}
        this.pending=id;this.pendingGoal={x:p.x,z:p.z};this.pendingAt=this.elapsed;
        this.player.goTo(p,this.obstacles,id==="counter"?.38:actorIds.includes(id)?.35:.85);
    }
    moveTo(x,z){
        if(this.phase!=="running")return;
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
        if(this.phase!=="running"||!id)return;
        const p=this.point(id);if(!p||!this.inRange(p,1.5)){this.announce("조금 더 가까이 가세요.");return;}
        this.inputCount++;this.lastInteraction=id;this.pending=null;this.player.route=[];
        const r=this.run,i=r.inventory,s=this.stage,h=i.hand,a=r.actors[id];
        const tell=t=>{this.announce(t);this.log(t);};
        const take=kind=>i.take(kind)?tell(itemName(kind,s)+" 집음"):this.announce("손이 차 있어요. F로 내려놓을 수 있어요.");
        if(id.startsWith("drop-")){if(i.pickup(id))tell(this.hand+" 다시 집음");else this.announce("손이 차 있어요.");return;}
        switch(id){
            case "stock":
                if(!h&&i.boxes>0){i.boxes--;take("box");}else this.announce(h?"손이 차 있어요.":"창고 재고 상자가 없어요.");
                break;
            case "fridge":
                if(h==="box"){
                    if(i.drinks>=6){this.announce("진열대가 가득 찼어요.");break;}
                    i.consume();i.drinks=Math.min(6,i.drinks+3);r.restocked++;tell(s.drink+" 진열 완료 · "+i.drinks+"개");
                }else this.announce(s.drink+" 재고 "+i.drinks+"개 / 6개"+(i.drinks===0?" · 창고에서 상자를 가져오세요.":""));
                break;
            case "counter":
                if(!checkout(this))this.announce("손님이 상품을 가지고 오면 E로 결제하세요.");
                break;
            case "gift":
                if(i.gifts&&!h){i.gifts--;take("gift");}else this.announce(h?"손이 차 있어요.":"상품이 없어요.");
                break;
            case "snack":this.announce("과자 재고 "+i.snacks+"개");break;
            case "lost":if(s.itemLocation==="lost"&&r.foundAvailable)this.inspectTray();else this.announce("보관대를 살펴보세요.");break;
            case "window":this.readNotice();break;
            case "evidence":this.inspectTray();break;
            case "guest":
                if(isPaper(h)&&!r.returned){
                    const doc=this.paper(h);
                    if(!r.clues.claim&&this.canHearLoss()){
                        a.lossAsked=true;a.talkedAt=this.elapsed;this.speak(id,s.guest.line);this.recordClue("claim",s.guest.line);
                        break;
                    }
                    if(!(r.clues.claim||this.notes.includes(s.guest.line))||!(r.clues.notice||this.notes.includes(noticeText(r.case)))){this.announce("손님 진술과 창문 안내문을 확인해 번호와 도장을 대조하세요.");break;}
                    if(r.case.needsWitness&&!(r.clues.witness||this.notes.includes(s.finder.line))){this.announce("정보가 하나 부족해요. 배달원에게 증언을 들어 보세요.");break;}
                    if(!this.paperRead(h)){this.announce("I로 서류 앞뒤를 조사하세요.");break;}
                    if(!paperMatches(r.case,doc)){
                        r.wrongReturns++;this.speak(id,"이 서류는 제 것이 아니에요. 번호와 도장을 다시 비교해 주세요.");tell("잘못된 서류 · F로 내려놓고 다른 서류를 찾아보세요.");break;
                    }
                    i.consume();r.returned=true;this.remember("주인에게 분실물을 돌려줬다.");
                    this.speak(id,"제 물건이 맞아요! 정말 고맙습니다.");tell("시간선이 바뀌었다!");
                }
                else if(this.canHearLoss()&&!r.returned){a.lossAsked=true;a.talkedAt=this.elapsed;this.speak(id,s.guest.line);this.recordClue("claim",s.guest.line);}
                else if(a.state==="seekStock")this.speak(id,s.drink+" 더 있나요?");
                else if(a.basket&&!a.paid)this.speak(id,"계산대에서 결제할게요.");
                else this.speak(id,"상품 먼저 둘러볼게요.");
                break;
            case "finder":
                if(h==="gift"&&!r.gifted&&r.foundAvailable&&(!this.tutorial||r.finderTalked)){
                    i.consume();r.gifted=true;a.talkedAt=this.elapsed;this.speak(id,"정말 고마워요! 덕분에 힘이 나네요.");
                    tell(s.gift+" 전달");
                }else if(r.foundAvailable){
                    if(!a.reported){a.reported=true;r.finderTalked=true;a.talkedAt=this.elapsed;this.speak(id,s.finder.line);this.recordClue("witness",s.finder.line);}
                    else{a.giftAsked=true;a.talkedAt=this.elapsed;this.speak(id,s.finder.giftLine);this.remember(s.finder.giftLine);}
                }else this.speak(id,"먼저 물건을 내려놓을게요.");
                break;
            case "regular":case "visitor":
                this.speak(id,a.basket&&!a.paid?"계산대에서 결제할게요.":"상품을 둘러보고 있어요.");break;
        }
    }
    tick(dt,keys=new Set()){
        if(this.phase!=="running")return;
        const r=this.run;r.elapsed=this.tutorial?r.elapsed+dt:Math.min(DURATION,r.elapsed+dt);
        if(!this.tutorial&&r.elapsed>=DURATION){this.finish();return;}
        const dx=Number(keys.has("d")||keys.has("arrowright"))-Number(keys.has("a")||keys.has("arrowleft"));
        const dz=Number(keys.has("s")||keys.has("arrowdown"))-Number(keys.has("w")||keys.has("arrowup"));
        if(dx||dz){
            this.player.route=[];this.pending=null;
            const c=Math.cos(this.cameraAngle),v=Math.sin(this.cameraAngle);
            this.player.move(dx*c+dz*v,dz*c-dx*v,dt,this.obstacles);
        }else{
            const p=this.pending&&this.point(this.pending);
            if(p&&this.inRange(p,1.18))this.interact(this.pending);
            else{
                if(p&&actorIds.includes(p.id)&&dist(p,this.pendingGoal)>.7&&this.elapsed-this.pendingAt>.45){
                    this.pendingGoal={x:p.x,z:p.z};this.pendingAt=this.elapsed;
                    this.player.goTo(p,this.obstacles,.35);
                }
                if(this.player.follow(dt,this.obstacles)&&this.pending){
                    if(p&&this.inRange(p,1.5))this.interact(this.pending);
                    else if(p&&actorIds.includes(p.id)&&this.elapsed-this.pendingAt>.45){
                        this.pendingGoal={x:p.x,z:p.z};this.pendingAt=this.elapsed;this.player.goTo(p,this.obstacles,.22);
                    }else if(!p||!actorIds.includes(p.id)){this.pending=null;this.announce("직접 가까이 이동해 보세요.");}
                }
            }
        }
        if(this.phase!=="running")return;
        tickCustomers(this,dt);
        this.tutorial?.update(this);
    }
    finish(){
        const r=this.run,s=this.stage;if(!r||r.recorded)return;r.recorded=true;
        const success=r.returned,perfect=success&&r.gifted&&r.served.guest;
        const result=perfect?"완벽":success?"성공":"실패";
        const reason=perfect?s.perfect:success?s.ending:r.inventory.item?"서류를 조사했지만 주인에게 돌려주지 못했다.":"물건을 주인에게 돌려주지 못했다.";
        const score=r.inventory.money+(success?5000:0)+(perfect?3000:0);
        r.result={result,reason,score};this.phase=success?"success":"failure";
        this.player.route=[];this.player.walk=0;this.pending=null;r.speech=null;
        this.data.best=Math.max(this.data.best,score);this.data.records.push({stage:s.id,wait:r.wait,score,duration:r.elapsed,result,reason});
        this.data.records=this.data.records.slice(-300);
        if(!success)this.remember("시간은 돌아가도 내가 발견한 기억은 남는다.");
        this.save();this.log(reason);
    }
}
