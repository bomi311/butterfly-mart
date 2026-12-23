import {STAGES,STATIONS,obstaclesFor,itemPoint,decoyPoint,decoyName} from "./stages/index.js";
import {Player} from "./player.js";
import {Inventory,itemName} from "./inventory.js";
import {actionHint,actorIds,actorLine} from "./dialogue.js";
import {load,save,defaults} from "./storage.js";
export const DURATION=60;
export class Game {
    constructor(data=load()){
        this.data=data;this.stageIndex=Math.min(Math.max(data.stage,0),STAGES.length-1);
        this.phase="ready";this.player=new Player();this.run=null;
        this.pending=null;this.events=[];this.toast="";this.toastUntil=0;
        this.inputCount=0;this.cameraAngle=0;this.lastInteraction=null;this.serial=0;
    }
    get stage(){return STAGES[this.stageIndex];}
    get notes(){return this.data.notes[this.stage.id]||[];}
    get elapsed(){return this.run?.elapsed||0;}
    get obstacles(){return obstaclesFor(this.stage);}
    get line(){return this.run?.speech||null;}
    get hand(){return itemName(this.run?.inventory.hand,this.stage);}
    save(){return save(this.data);}
    log(text){this.events.unshift({time:Math.floor(this.elapsed),text});this.events=this.events.slice(0,20);}
    announce(text){this.toast=text;this.toastUntil=Date.now()+2300;}
    remember(text){
        if(this.notes.includes(text))return;
        this.data.notes[this.stage.id]=[...this.notes,text];this.save();
        this.log("기억 노트에 단서를 기록했다.");
    }
    switchStage(index){
        if(!Number.isInteger(index)||!STAGES[index])return;
        this.stageIndex=index;this.data.stage=index;this.save();
        this.phase="ready";this.run=null;this.player=new Player();this.cameraAngle=0;
        this.pending=null;this.events=[];this.toast="";this.serial++;
    }
    start(){
        this.data.loops++;this.save();this.player=new Player();this.cameraAngle=0;
        this.pending=null;this.events=[];this.toast="";this.serial++;
        this.run={elapsed:0,inventory:new Inventory(),wait:this.data.wait,present:{},arrived:{},
            served:{},heard:{},actors:{},held:false,returned:false,gifted:false,foundAvailable:false,
            finderTalked:false,windowChecked:false,decoyTaken:false,recorded:false,speech:null,bubbles:{}};
        this.phase="running";this.log("새로운 근무가 시작됐다.");this.announce("근무 시작 · 60초");
    }
    pause(){if(this.phase==="running"){this.phase="paused";this.player.walk=0;}}
    resume(){if(this.phase==="paused")this.phase="running";}
    resetData(){this.data=defaults();this.switchStage(0);}
    rotate(delta){if(this.phase==="running")this.cameraAngle=(this.cameraAngle+delta+Math.PI*2)%(Math.PI*2);}
    point(id){
        const r=this.run;
        if(id==="evidence"&&r?.foundAvailable&&!r.inventory.item&&!r.returned)
            return {id,name:"종이 물건",...itemPoint(this.stage)};
        if(id==="decoy"&&r&&!r.decoyTaken)return {id,name:"종이 물건",...decoyPoint(this.stage)};
        if(STATIONS[id])return {id,...STATIONS[id]};
        if(r?.present[id])return {id,...this.stage[id],...r.actors[id],y:1.78};
        const d=r?.inventory.dropped.find(d=>d.id===id);
        return d?{...d,name:itemName(d.kind,this.stage),y:.27}:null;
    }
    points(){return [...Object.keys(STATIONS),"evidence","decoy",...actorIds,...(this.run?.inventory.dropped||[]).map(d=>d.id)].map(id=>this.point(id)).filter(Boolean);}
    hint(id){return actionHint(this,id);}
    nearest(){
        const p=this.player;
        return this.points().filter(q=>p.near(q,1.48)).sort((a,b)=>{
            const h=this.run?.inventory.hand;
            const expected=({box:"fridge",drink:"counter",snack:"counter",paidDrink:"guest",paidSnack:"visitor",lost:"guest",gift:"finder"})[h];
            const weight=q=>Math.hypot(q.x-p.x,q.z-p.z)-(q.id===expected?.75:!h&&["evidence","decoy"].includes(q.id)?.70:!h&&q.id.startsWith("drop-")?.55:actorIds.includes(q.id)?.16:0);
            return weight(a)-weight(b);
        })[0]||null;
    }
    navigate(id){
        if(this.phase!=="running")return;
        const p=this.point(id);if(!p)return;
        if(this.player.near(p,1.40)){this.pending=null;this.player.route=[];this.interact(id);return;}
        this.pending=id;this.player.goTo(p,this.obstacles,1.12);
    }
    moveTo(x,z){
        if(this.phase!=="running")return;
        this.pending=null;this.player.goTo({x,z},this.obstacles,.25);
    }
    speak(id,text=actorLine(this,id)){
        const r=this.run;if(!r)return;
        const speech={id,name:this.stage[id]?.name||this.stage.store,text,until:r.elapsed+Math.max(4,Math.min(8,text.length*.115))};
        r.speech=speech;r.bubbles[id]=speech;
    }
    hear(id,force=false){
        const r=this.run,s=this.stage;
        if(!r.present[id])return;
        if(force||!r.heard[id])this.speak(id);
        if(!r.heard[id]){r.heard[id]=true;
            if(id==="guest"||id==="finder")this.remember(s[id].line);
            if(id==="finder"){r.finderTalked=true;this.remember(s.finder.giftLine);}
        }
    }
    drop(){
        if(this.phase!=="running"||!this.run.inventory.hand)return;
        this.inputCount++;const i=this.run.inventory;
        const name=this.hand;i.drop(this.player.x,this.player.z);
        this.log(name+" 내려놓음");this.announce(name+" 내려놓음");
    }
    interact(id=this.nearest()?.id){
        if(this.phase!=="running"||!id)return;
        const p=this.point(id);if(!p||!this.player.near(p,1.58)){this.announce("조금 더 가까이 가세요.");return;}
        this.inputCount++;this.lastInteraction=id;this.pending=null;this.player.route=[];
        const r=this.run,i=r.inventory,s=this.stage,h=i.hand;
        const tell=t=>{this.announce(t);this.log(t);};
        const take=kind=>i.take(kind)?tell(itemName(kind,s)+" 집음"):this.announce("손이 차 있어요. F로 내려놓을 수 있어요.");
        if(id.startsWith("drop-")){if(i.pickup(id))tell(this.hand+" 다시 집음");else this.announce("손이 차 있어요.");return;}
        switch(id){
            case "stock":take("box");break;
            case "fridge":
                if(h==="box"){i.consume();i.drinks+=3;tell(s.drink+" 3개 진열");}
                else if(h)this.announce("손이 차 있어요.");
                else if(i.drinks){i.drinks--;take("drink");}
                else this.announce("냉장고가 비었어요. 창고에 재고가 있을 거예요.");
                break;
            case "counter":
                if(h==="drink"||h==="snack"){i.hand=h==="drink"?"paidDrink":"paidSnack";tell("삑! 바코드 스캔 완료");}
                else this.announce(h?"계산할 상품이 아니에요.":"계산할 상품을 들고 오세요.");
                break;
            case "gift":if(i.gifts&&!h){i.gifts--;take("gift");}else this.announce(h?"손이 차 있어요.":"상품이 없어요.");break;
            case "snack":take("snack");break;
            case "lost":this.announce("보관대 주변을 살펴보세요.");break;
            case "window":r.windowChecked=true;this.remember(s.windowClue);tell(s.windowClue);break;
            case "evidence":
                if(!h){take("lost");
                    this.remember(s.evidence==="window"?"계산대에 초록 봉투가 있었다. 주인은 안내문과 대조해야 한다.":s.itemClue);
                }else this.announce("손이 차 있어요.");
                break;
            case "decoy":
                if(!h){r.decoyTaken=true;take("decoy");this.remember(decoyName(s)+"을 발견했다.");}else this.announce("손이 차 있어요.");
                break;
            case "guest":
                this.hear(id,true);
                if(h==="paidDrink"&&!r.served.guest){
                    i.consume();i.money+=2000;r.served.guest=true;r.held=true;
                    tell(s.guest.name+" 음료 전달 · ₩2,000");this.speak(id);
                }else if(h==="lost"&&!r.returned){
                    const verified=s.evidence==="window"?r.windowChecked:s.evidence==="finder"?r.finderTalked:true;
                    if(!verified){this.speak(id,"이게 제 물건인지 확실하지 않아요. 조금 더 확인해 주실래요?");break;}
                    i.consume();r.returned=true;this.remember(s.itemClue);this.speak(id);tell("시간선이 바뀌었다!");
                }else if(h==="decoy")this.speak(id,"제 물건은 "+s.item+"이에요. 이건 아닌 것 같아요.");
                else if(h==="drink")this.speak(id,"계산 먼저 부탁드려요!");
                break;
            case "finder":
                this.hear(id,true);
                if(h==="gift"&&!r.gifted){i.consume();r.gifted=true;this.speak(id);tell(s.gift+" 전달");}
                break;
            case "visitor":
                this.hear(id,true);
                if(h==="paidSnack"&&!r.served.visitor){i.consume();i.money+=1200;r.served.visitor=true;this.speak(id);tell("간식 전달 · ₩1,200");}
                else if(h==="snack")this.speak(id,"계산 부탁드려요!");
                break;
        }
    }
    tick(dt,keys=new Set()){
        if(this.phase!=="running")return;
        const r=this.run,s=this.stage;
        r.elapsed=Math.min(DURATION,r.elapsed+dt);
        for(const id of actorIds){
            const person=s[id];
            if(!r.arrived[id]&&r.elapsed>=person.arrival){
                r.arrived[id]=r.present[id]=true;
                // Short entrance animation, converging on the customer's waiting spot.
                r.actors[id]={x:0,z:4.25,face:Math.PI,walk:0};
                this.log(person.name+"이 매장에 들어왔다.");this.speak(id);
                if(id==="finder")r.foundAvailable=true;
            }
            if(r.present[id]){
                const a=r.actors[id],d=Math.hypot(person.x-a.x,person.z-a.z);
                if(d>.035){
                    const step=Math.min(d,dt*3.35);a.face=Math.atan2(person.x-a.x,person.z-a.z);
                    a.x+=(person.x-a.x)/d*step;a.z+=(person.z-a.z)/d*step;a.walk+=dt*11;
                }else{a.walk=0;a.face=Math.atan2(this.player.x-a.x,this.player.z-a.z);}
                if(this.player.near(a,2.45))this.hear(id);
            }
        }
        const guestLeave=Math.min(55,s.guest.arrival+r.wait+(r.held?13:0));
        if(r.present.guest&&r.elapsed>=guestLeave&&!r.returned){r.present.guest=false;this.log(s.guest.name+"이 떠났다.");if(r.speech?.id==="guest")r.speech=null;}
        if(r.present.finder&&r.elapsed>=s.finder.leave){r.present.finder=false;this.log(s.finder.name+"이 떠났다.");if(r.speech?.id==="finder")r.speech=null;}
        if(r.elapsed>=DURATION){this.finish();return;}
        const dx=Number(keys.has("d")||keys.has("arrowright"))-Number(keys.has("a")||keys.has("arrowleft"));
        const dz=Number(keys.has("s")||keys.has("arrowdown"))-Number(keys.has("w")||keys.has("arrowup"));
        if(dx||dz){
            this.player.route=[];this.pending=null;
            const c=Math.cos(this.cameraAngle),v=Math.sin(this.cameraAngle);
            this.player.move(dx*c+dz*v,dz*c-dx*v,dt,this.obstacles);
        }else{
            const point=this.pending&&this.point(this.pending);
            if(point&&this.player.near(point,1.25)){this.interact(this.pending);}
            else if(this.player.follow(dt,this.obstacles)&&this.pending){
                const id=this.pending;this.pending=null;
                if(this.point(id))this.interact(id);
            }
        }
    }
    finish(){
        const r=this.run,s=this.stage;if(!r||r.recorded)return;r.recorded=true;
        const success=r.returned,perfect=success&&r.gifted&&r.served.guest;
        const result=perfect?"완벽":success?"성공":"실패";
        const reason=perfect?s.perfect:success?s.ending:r.inventory.item?"물건을 찾았지만 주인에게 전달하지 못했다.":"물건을 주인에게 돌려주지 못했다.";
        const score=r.inventory.money+(success?5000:0)+(perfect?3000:0);
        r.result={result,reason,score};this.phase=success?"success":"failure";
        this.player.route=[];this.player.walk=0;this.pending=null;r.speech=null;
        this.data.best=Math.max(this.data.best,score);
        this.data.records.push({stage:s.id,wait:r.wait,score,duration:r.elapsed,result,reason});
        this.data.records=this.data.records.slice(-300);
        if(!success)this.remember("시간은 돌아가도 내가 발견한 기억은 남는다.");
        this.save();this.log(reason);
    }
}
