import {EXIT,DEPARTURE_BOUNDS} from "./street.js?v=28";
import {addMess,PATIO_WALLS} from "./systems/chores.js?v=28";
// Customer behaviour is independent from player interaction. All routes use the
// store's collision geometry. Conversation occurs only after an actual need.
import {milestone} from "./systems/timeline.js?v=28";
import {Player} from "./player.js?v=28";
export const actorIds=["regular","guest","finder","visitor","diner","rude"];
export function actorInfo(s,id){
    if(id==="regular")return {name:s.id===4?"나래":["현우","은서","지호"][(s.template??s.id)-1],role:"일반 손님",color:"#a6b5d9",arrival:1.5};
    if(id==="diner")return s.id>=2?{name:s.id===2?"서윤":"하준",role:"취식 손님",color:"#c0aa81",arrival:9}:null;
    if(id==="rude")return (s.template??s.id)===3?{name:"성민",role:"항의 손님",color:"#bc7776",arrival:15}:null;
    return s[id];
}
export const isShopper=id=>id!=="finder";
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const sameTarget=(a,b)=>a&&distance(a,b)<.32;
function setState(a,state,t){if(a.state!==state){a.state=state;a.since=t;a.goal=null;a.route=[];}}
function travel(g,a,target,dt,{radius=.27,staff=false,repath=false}={}){
    const base=staff?g.layout.obstacles:g.layout.customerObstacles;
    const obs=a.state==="leaving"?[...base,...PATIO_WALLS]:base;
    if(distance(a,target)<=radius+.15){a.route=[];a.walk=0;return true;}
    const t=g.elapsed;
    if(!sameTarget(a.goal,target)||(!a.route.length&&t>=a.repathAt)||(repath&&t>=a.repathAt)){
        a.goTo(target,obs,radius);a.goal={x:target.x,z:target.z};a.repathAt=t+.50;
    }
    if(!a.route.length&&distance(a,target)<.68&&!a.blocked(target.x,target.z,obs,.14)){
        a.move(target.x-a.x,target.z-a.z,dt,obs);
    }else a.follow(dt,obs);
    return distance(a,target)<=radius+.15;
}
function face(a,p){a.face=Math.atan2(p.x-a.x,p.z-a.z);a.walk=0;}
function seek(g,a,dt,staff=false){
    // A normal customer waits outside the employee-only stockroom/counter.
    const p=g.player,l=g.layout;
    let target=p;
    if(!staff&&p.x<-4.82&&p.z<-2.5)target=l.stockDoor;
    if(!staff&&p.x>4.85&&p.z>3.6)target=l.queue[0];
    if(g.canTalk(a.id,2.65)){a.route=[];a.walk=0;if(g.data.view!=="eye")face(a,p);return true;}
    // In eye mode, a shopper approaches a fixed service area, never chases the camera.
    if(g.data.view==="eye"){target=a.id==="finder"?l.finderWait:a.state==="seekCashier"||a.state==="argue"?l.queue[0]:l.guestWait;travel(g,a,target,dt,{radius:.30,staff});return g.canTalk(a.id,2.65);}
    travel(g,a,target,dt,{radius:target===p?(distance(a,p)<2.65?.30:1.20):.25,staff,repath:true});
    return g.canTalk(a.id,2.65);
}
function goQueue(g,a){if(!g.run.queue.includes(a.id)){g.run.queue.push(a.id);a.queueAt??=g.elapsed;}setState(a,"queue",g.elapsed);}
function removeQueue(g,id){g.run.queue=g.run.queue.filter(k=>k!==id);}
export function leave(g,id,reason=""){
    const a=g.run.actors[id];if(!a||a.state==="leaving")return;
    if(reason){
        const text=id==="guest"?(g.run.returned?"계산을 이렇게 오래 기다려야 하나요? 그냥 갈게요!":"이렇게 오래 기다렸는데 해결도 못 해 주시나요? 그냥 갈게요!"):id==="finder"?"부탁드린 건 못 받겠네요. 시간이 없어서 갑니다.":"언제까지 기다려야 해요? 그냥 갈게요!";
        g.speak(id,text);g.run.complaints.push({id,name:g.info(id).name,text});
        milestone(g,"complaint-"+id,g.info(id).name+" · 요청 미해결로 항의 후 퇴장");
    }
    if(id==="guest"&&!g.run.returned){g.run.guestLeftAt=g.elapsed;milestone(g,"missed",g.stage.guest.name+"이 기다리다 떠남");}
    if(a.basket==="drink"&&!a.paid)g.run.inventory.drinks++;
    if(a.basket==="snack"&&!a.paid)g.run.inventory.snacks++;
    a.basket=null;removeQueue(g,id);setState(a,"leaving",g.elapsed);
}
export function spawn(g,id){
    const info=actorInfo(g.stage,id),r=g.run;
    const a=new Player(g.layout.entrance.x,g.layout.entrance.z,id==="finder"?3.65:3.25);
    Object.assign(a,{id,state:"enter",since:g.elapsed,goal:null,repathAt:0,basket:null,paid:false,
        talkedAt:-100,stockAsked:false,lossAsked:false,reported:false,giftAsked:false,searchAfter:0,deadline:null});
    r.present[id]=r.arrived[id]=true;r.actors[id]=a;
    g.log(info.name+" 입장");
}
export function payable(g){
    const r=g.run,id=r?.queue[0],a=id&&r.actors[id];
    if(!a||a.state!=="queue"||!a.basket||distance(a,g.layout.queue[0])>.62)return null;
    return a;
}
export function checkout(g){
    const a=payable(g);if(!a)return false;
    const r=g.run,id=a.id;
    a.paid=true;r.served[id]=true;milestone(g,"sale-"+id,g.info(id).name+"의 상품을 계산함");
    const price=a.basket==="drink"?2000:1200;r.inventory.money+=price;r.inventory.revenue+=price;
    removeQueue(g,id);
    g.announce("결제 완료 · "+(a.basket==="drink"?"₩2,000":"₩1,200"));
    if(id==="guest"){
        r.held=true;
        const grace=Math.max(0,g.run.limit-45);a.deadline=Math.min(57+grace,Math.max(a.deadline||g.elapsed+g.run.wait+grace,g.elapsed+13));
        setState(a,"afterPay",g.elapsed);
    }else setState(a,"leaving",g.elapsed);
    g.sayIfNear(id,"감사합니다!",3.2);
    return true;
}
function customerLoss(g,a){
    const r=g.run;
    if(a.id!=="guest"||r.returned||a.lossAsked||!g.canHearLoss())return;
    if(g.canTalk(a.id,2.6)&&g.elapsed-a.talkedAt>=3.4&&g.elapsed>=(r.bubbles[a.id]?.until||0)&&!g.speechBusy(a.id)){
        a.lossAsked=true;a.talkedAt=g.elapsed;g.speak(a.id,g.run.case.guestLine+" "+(g.run.case.kind==="sign"?"정확한 안내를 확인해 알려 주세요.":g.run.case.kind==="parcel"?"제 주문을 찾아 전달해 주세요.":"제 분실물을 찾아 돌려주세요."));g.recordClue("claim",g.run.case.guestLine);
    }
}
function tickShopper(g,a,dt){
    const r=g.run,i=r.inventory,t=g.elapsed,l=g.layout,id=a.id,guest=id==="guest";
    const shelf=guest?l.points.fridge:l.customerSnack;
    if(a.state==="enter"){setState(a,"browse",t);return;}
    if(!g.tutorial&&guest&&a.deadline!==null&&t>a.deadline&&!r.returned){leave(g,id,"impatient");return;}
    if(!g.tutorial&&!guest&&a.queueAt!==undefined&&!a.paid&&t-a.queueAt>22){leave(g,id,"impatient");return;}
    if(guest&&r.returned&&a.paid&&a.state!=="leaving"){leave(g,id);return;}
    switch(a.state){
        case "browse":
            if(travel(g,a,shelf,dt,{radius:.25})){setState(a,"looking",t);face(a,{x:shelf.x,z:shelf.z-(guest?1:0)});}
            break;
        case "looking":
            if(t-a.since<1.05)break;
            if(guest&&a.deadline===null)a.deadline=Math.min(56+Math.max(0,r.limit-45),t+r.wait+Math.max(0,r.limit-45));
            if(guest&&!i.drinks){
                setState(a,"seekStock",t);break;
            }
            if(!guest&&!i.snacks){leave(g,id);break;}
            a.basket=guest?"drink":"snack";
            if(guest)i.drinks--;else i.snacks--;
            goQueue(g,a);break;
        case "seekStock":
            if(i.drinks>0){setState(a,"browse",t);break;}
            if(seek(g,a,dt)&&(!a.stockAsked||t-a.talkedAt>9)&&!g.speechBusy(id)){
                a.stockAsked=true;a.talkedAt=t;
                g.speak(id,"저기요, "+g.stage.drink+" 진열대가 비었어요. 창고에서 재고를 가져와 진열해 주세요.");
            }
            customerLoss(g,a);
            break;
        case "queue":{
            let n=r.queue.indexOf(id);if(n<0){goQueue(g,a);n=r.queue.indexOf(id);}
            const slot=l.queue[Math.min(n,l.queue.length-1)];
            if(travel(g,a,slot,dt,{radius:.24})){
                face(a,{x:slot.x,z:slot.z+1});
                if(n===0&&!g.atRegister()&&t-a.since>3.0&&t-a.talkedAt>5){
                    setState(a,"seekCashier",t);
                }
            }
            if(guest)customerLoss(g,a);
            break;
        }
        case "seekCashier":
            if(g.atRegister()){setState(a,"queue",t);break;}
            if(seek(g,a,dt)){
                if(!g.speechBusy(id)&&t-a.talkedAt>4){a.talkedAt=t;g.speak(id,"계산 좀 부탁드릴게요. 계산대로 와 주실 수 있나요?");setState(a,"queue",t);}
            }else if(t-a.since>7)setState(a,"queue",t);
            break;
        case "afterPay":
            if(r.returned){leave(g,id);break;}
            if(travel(g,a,l.guestWait,dt,{radius:.3}))setState(a,"checkBag",t);
            break;
        case "checkBag":
            if(t-a.since>1.2)setState(a,"seekLost",t);
            break;
        case "seekLost":
            if(r.returned){leave(g,id);break;}
            if(seek(g,a,dt)){
                customerLoss(g,a);
                if(a.lossAsked)setState(a,"waitStory",t);
            }
            break;
        case "waitStory":
            travel(g,a,l.guestWait,dt,{radius:.3});
            if(g.data.view!=="eye"&&g.canTalk(id,2.4))face(a,g.player);
            break;
    }
}
function tickFinder(g,a,dt){
    const t=g.elapsed,r=g.run,s=g.stage,l=g.layout;
    if(!g.tutorial&&t>=s.finder.leave+Math.max(0,r.limit-45)||r.gifted&&t-a.talkedAt>2.5){leave(g,a.id,!r.gifted?"impatient":"");return;}
    if(a.state==="enter"){setState(a,r.foundAvailable?"report":"deliver",t);return;}
    if(a.state==="deliver"){
        // Practice only: demonstrate the delivery. In the main game the evidence is already in place.
        const target=s.itemLocation==="counter"?l.queue[0]:l.item.approach;
        if(travel(g,a,target,dt,{radius:.28,staff:true})){
            r.foundAvailable=true;g.log("배달원이 물건을 내려놓았다.");setState(a,"report",t);
        }
    }else if(a.state==="report"){
        if(seek(g,a,dt,true)){
            if(!a.reported&&!g.speechBusy(a.id)){a.reported=true;r.finderTalked=true;a.talkedAt=t;g.speak(a.id,r.case.finderLine);g.recordClue("witness",r.case.finderLine);}
            else if(a.reported&&t-a.talkedAt>4.2&&!g.speechBusy(a.id)){a.giftAsked=true;a.talkedAt=t;g.speak(a.id,s.finder.giftLine);g.remember(s.finder.giftLine);setState(a,"waitGift",t);}
        }
    }else if(a.state==="waitGift"){
        travel(g,a,l.finderWait,dt,{radius:.25,staff:true});
        if(g.data.view!=="eye"&&g.canTalk(a.id,2.4))face(a,g.player);
    }
}
function tickExtra(g,a,dt){
    const r=g.run,t=g.elapsed;
    if(a.id==="diner"){
        const seat={x:-6.02,z:4.86};
        if(a.state==="enter")setState(a,"toSeat",t);
        if(a.state==="toSeat"&&travel(g,a,seat,dt,{radius:.2})){
            setState(a,"eating",t);a.face=Math.PI;a.basket="snack";g.log(g.info(a.id).name+" · 테이블 취식");
        }
        if(a.state==="eating"&&t-a.since>5){a.basket=null;addMess(g,"trash",-5.25,4.86);leave(g,a.id);}
    }else{
        if(a.state==="enter"){setState(a,"argue",t);a.deadline=t+11;}
        if(a.state==="argue"){
            seek(g,a,dt);
            if(!a.reported&&g.canTalk(a.id,3.2)){a.reported=true;a.deadline=Math.max(a.deadline,t+5);g.speak(a.id,"저기요! 왜 이렇게 기다리게 해요? 지금 와서 제 요청을 확인해 주세요!");}
            if(t>=a.deadline){
                r.disruptions++;addMess(g,"broken",a.x,a.z);
                g.speak(a.id,"됐어요! 다시는 여기 안 와요!");milestone(g,"disruption","항의 손님이 상품을 떨어뜨리고 퇴장함");
                leave(g,a.id);
            }
        }
    }
}
function tickDepart(g,a,dt){
    a.bounds=DEPARTURE_BOUNDS;
    if(travel(g,a,EXIT,dt,{radius:.28,staff:a.id==="finder"})){
        g.run.present[a.id]=false;if(g.run.speech?.id===a.id&&!g.run.aftermath?.remaining)g.run.speech=null;
        g.log(g.info(a.id).name+" 퇴장");
    }
}
// At the fixed round end, show consequences without advancing the shift clock.
export function prepareAftermath(g){
    const r=g.run,from=r.complaints.length;
    for(const id of actorIds){
        if(!r.present[id])continue;
        const a=r.actors[id];if(a.state==="leaving")continue;
        const unmet=id==="guest"?(!r.returned||!r.served.guest):id==="finder"?!r.gifted:["regular","visitor"].includes(id)?a.basket&&!a.paid&&r.elapsed>=r.limit:false;
        if(unmet)leave(g,id,"shift");
        else if(a.state==="eating"){a.basket=null;addMess(g,"trash",-5.25,4.86);leave(g,id);}
        else if(a.state==="argue"){r.disruptions++;addMess(g,"broken",a.x,a.z);leave(g,id,"shift");}
        else {if(id==="guest"&&r.returned)g.speak(id,"정말 감사합니다. 덕분에 잘 해결됐어요!");leave(g,id);}
    }
    const lines=r.complaints.slice(from);
    if(lines.length)r.aftermath={remaining:Math.max(6,lines.length*2.25),total:Math.max(6,lines.length*2.25),lines};
}
export function tickDepartures(g,dt){for(const id of actorIds){const a=g.run?.present[id]&&g.run.actors[id];if(a?.state==="leaving")tickDepart(g,a,dt);}}
export function tickAftermath(g,dt){
    const r=g.run,a=r.aftermath;
    a.remaining=Math.max(0,a.remaining-dt);
    tickDepartures(g,dt);
}
export function tickCustomers(g,dt){
    const r=g.run;
    for(const id of actorIds){
        const info=actorInfo(g.stage,id);
        if(!info||g.tutorial&&["diner","rude"].includes(id))continue;
        if(!r.arrived[id]&&(g.tutorial?g.tutorial.canSpawn(id):g.elapsed>=info.arrival))spawn(g,id);
        if(!r.present[id])continue;
        const a=r.actors[id];
        if(a.state==="leaving")tickDepart(g,a,dt);
        else if(id==="diner"||id==="rude")tickExtra(g,a,dt);
        else if(isShopper(id))tickShopper(g,a,dt);
        else tickFinder(g,a,dt);
    }
}
