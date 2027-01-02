import {FACILITY_DATA,FACILITY_BOUNDS,FACILITY_OBSTACLES,facilityPoints,facilityHint,facilityAction} from "./systems/facilities.js?v=28";
import {townPoints,townHint,townInteract,energyOf,recharge,VISIT_PRICES} from "./systems/town.js?v=28";
import {ensureEncounter,eventPoints,streetHint,interactStreet,tickEncounter} from "./systems/street-events.js?v=28";
import {WORK_RATE,STREET_RATE,isOpen,nextOpening,clockLabel,scheduleLabel,penaltyFor} from "./systems/clock.js?v=28";
import {captureShift,restoreShift} from "./systems/story-checkpoint.js?v=28";
import {STORY_STORES} from "./stages/story-stores.js?v=28";
import {availablePeople,beginStory,personBy,finishShift,shiftOutcome,arrive,newStory} from "./systems/story.js?v=28";
import {AvatarMovement,wrapAngle,turnRate} from "./movement.js?v=28";
import {cleaningHint} from "./systems/cleaning.js?v=28";
import {chorePoints,SHIFT_BOUNDS,PATIO_WALLS} from "./systems/chores.js?v=28";
import {EXIT,DEPARTURE_BOUNDS,STREET_BOUNDS,STORY_STREET_BOUNDS,STREET_ORIGINS,streetPoint,streetObstacles,FRONT_WALLS,streetDoor} from "./street.js?v=28";
import {STAGES,layoutFor} from "./stages/index.js?v=28";
import {Player} from "./player.js?v=28";
import {itemName} from "./inventory.js?v=28";
import {actionHint} from "./dialogue.js?v=28";
import {actorIds,actorInfo,tickCustomers,payable,tickAftermath,tickDepartures} from "./customers.js?v=28";
import {isPaper,evidenceName,evidenceAvailable} from "./cases.js?v=28";
import {Investigation} from "./systems/investigation.js?v=28";
import {createShift,workInteraction} from "./systems/work.js?v=28";
import {DURATION,finishTimeline,milestone,allGoalsComplete} from "./systems/timeline.js?v=28";
import {Tutorial} from "./tutorial.js?v=28";
import {load,save,defaults} from "./storage.js?v=28";
export {DURATION};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export class Game{
    constructor(data=load()){
        this.data=data;this.stageIndex=Math.min(Math.max(data.stage,0),STAGES.length-1);
        this.scene="store";this.layout=layoutFor(this.stage);this.phase="ready";this.player=new Player();this.player.clearance=.26;this.movement=new AvatarMovement();this.run=null;
        this.pending=null;this.soundQueue=[];this.events=[];this.toast="";this.toastUntil=0;this.inputCount=0;
        this.tutorial=null;this.inspection=null;this.investigation=new Investigation(this);this.practiceStage=0;this.cameraAngle=0;this.cameraPitch=-.23;this.nearestId=null;this.lastInteraction=null;this.serial=0;
    }
    emitSound(name){if(this.soundQueue.length<24)this.soundQueue.push(name);}
    get turnRate(){return turnRate(this.data.turnSpeed);}
    get cameraAngle(){return this.player?wrapAngle(this.player.face-Math.PI):0;}
    set cameraAngle(yaw){if(this.player)this.player.face=wrapAngle(yaw+Math.PI);}
    get stores(){return this.storyMode?STORY_STORES:STAGES;}
    get stage(){return this.stores[this.stageIndex];}
    get story(){return this.data.story;}
    get activeStory(){return this.story?.active;}
    get character(){return this.storyMode&&!this.tutorial?personBy(this.activeStory?.character):null;}
    get availableStores(){return this.storyMode?this.activeStory?.next||[]:STAGES.map((_,i)=>i);}
    get worldClock(){const a=this.activeStory;return (a?.clock??0)+(a?.phase==="work"&&!this.tutorial?this.elapsed*WORK_RATE:0);}
    get scheduledStores(){return this.availableStores.filter(i=>this.storeOpen(i));}
    storeOpen(i){return !this.storyMode||isOpen(i,this.worldClock);}
    get streetBounds(){return this.storyMode?STORY_STREET_BOUNDS:STREET_BOUNDS;}
    enableStory(){this.storyMode=true;this.data.story??=newStory();this.stageIndex=this.activeStory?.store??0;this.layout=layoutFor(this.stage);this.phase="home";this.run=null;this.serial++;}
    goHome(){
        this.save();
        if(this.tutorial){this.tutorial=null;this.inspection=null;}
        this.scene="store";this.stageIndex=this.activeStory?.store??0;this.layout=layoutFor(this.stage);this.phase="home";this.visit=null;this.facility=null;this.pending=null;this.run=null;this.player=new Player();this.player.clearance=.26;this.movement.reset();this.serial++;this.save();
    }
    chooseCharacter(id){
        if(!this.storyMode||!availablePeople(this.story).some(p=>p.id===id))return false;
        this.data.tutorialPromptSeen=true;this.story.active=beginStory(id);this.switchStage(this.activeStory.store);this.start();return true;
    }
    continueStory(){
        const a=this.activeStory;if(!a||!["work","travel"].includes(a.phase))return false;const facilityVisit=a.facilityVisit;
        this.switchStage(a.store);
        if(a.phase==="work"){const checkpoint=a.snapshot;this.start();if(checkpoint&&!restoreShift(this,checkpoint)){a.snapshot=null;this.announce("저장된 근무 상태를 복구할 수 없어 이 매장만 다시 시작해요.");}this.save();return true;}
        this.scene="street";this.phase="street";const d=streetDoor(a.store),dir=STREET_ORIGINS[a.store].dir;this.player.x=d.x;this.player.z=d.z+.23*dir;this.player.bounds=this.streetBounds;this.player.face=dir===1?0:Math.PI;
        const pos=a.streetPosition;if(pos&&pos.x>=this.streetBounds.minX&&pos.x<=this.streetBounds.maxX&&pos.z>=this.streetBounds.minZ&&pos.z<=this.streetBounds.maxZ&&!this.player.blocked(pos.x,pos.z,this.obstacles,this.player.clearance)){this.player.x=pos.x;this.player.z=pos.z;this.player.face=wrapAngle(pos.face);}
        ensureEncounter(a);
        this.announce("근무 연락과 매장 공고를 확인하세요.");this.serial++;
        if(facilityVisit&&this.enterFacility(facilityVisit.id)){
            const p=facilityVisit.position;if(p&&!this.player.blocked(p.x,p.z,this.obstacles,this.player.clearance)){this.player.x=p.x;this.player.z=p.z;this.player.face=wrapAngle(p.face);}
            this.facility.message=facilityVisit.message||"";this.save();
        }
        return true;
    }
    finishStoryShift(){
        if(!this.storyMode||this.tutorial||!this.activeStory)return;
        this.storyResult=finishShift(this.story,shiftOutcome(this));this.save();
    }
    retryLastShift(){
        if(!this.storyMode||this.tutorial||this.phase!=="failure"||!this.retryState)return false;
        // Undo the failed route's income/penalty/clock, preserve historical records.
        this.story.active=JSON.parse(JSON.stringify(this.retryState));this.data.loops++;
        this.switchStage(this.activeStory.store);this.start();this.save();return true;
    }
    enterFacility(id){
        const p=townPoints(this).find(p=>p.id==="enter-"+id);
        if(this.phase!=="street"||!FACILITY_DATA[id]||!p||dist(this.player,p)>1.45)return false;
        this.save();
        this.facility={id,position:{x:this.player.x,z:this.player.z,face:this.player.face},message:""};
        this.scene="facility";this.phase="facility";this.run=null;this.player=new Player(0,3.25);
        this.player.bounds={...FACILITY_BOUNDS};this.player.clearance=.26;this.player.face=Math.PI;
        this.pending=null;this.nearestId=null;this.movement.reset();this.serial++;this.emitSound("door");return true;
    }
    exitFacility(){
        if(!this.facility)return false;
        const p=this.facility.position;this.facility=null;if(this.activeStory)this.activeStory.facilityVisit=null;this.scene="street";this.phase="street";
        this.player=new Player(p.x,p.z);this.player.face=p.face;this.player.bounds=this.streetBounds;this.player.clearance=.26;
        this.pending=null;this.nearestId=null;this.movement.reset();this.serial++;this.emitSound("door");this.save();return true;
    }
    visitPoints(){
        if(this.scene==="street")return this.stores.flatMap((s,i)=>i===5&&!this.story.secrets.includes("store")||!this.storeOpen(i)?[]:[{id:"visit-"+i,name:s.store+" · 손님 입장",...this.visitDoor(i),y:1.6}]);
        const l=this.layout;
        return [{id:"visit-drink",name:"음료 진열대",...l.points.fridge},{id:"visit-snack",name:"간식 진열대",...l.points.snack},{id:"visit-pay",name:"손님 계산대",x:6.1,z:2.02,y:1.55,visualX:l.counter.x,visualZ:l.counter.z},EXIT];
    }
    visitDoor(i){const d=streetDoor(i);return {x:d.x+1.55*STREET_ORIGINS[i].dir,z:d.z};}
    enterVisit(i){
        if(this.phase!=="street"||!this.storyMode||!this.stores[i]||!this.storeOpen(i)||dist(this.player,this.visitDoor(i))>1.45||i===5&&!this.story.secrets.includes("store"))return false;
        this.save();this.visit={store:this.stageIndex,position:{x:this.player.x,z:this.player.z,face:this.player.face},basket:null};
        this.stageIndex=i;this.layout=layoutFor(this.stage);this.scene="store";this.phase="visiting";this.run=null;this.player=new Player(EXIT.x,5.82);this.player.clearance=.26;this.player.bounds=DEPARTURE_BOUNDS;this.player.face=Math.PI;this.pending=null;this.movement.reset();this.serial++;this.announce("손님 방문 · 음료나 간식을 고르고 계산하세요.");this.emitSound("door");return true;
    }
    exitVisit(){
        if(!this.visit)return false;
        const v=this.visit;this.stageIndex=v.store;this.layout=layoutFor(this.stage);this.scene="street";this.phase="street";this.visit=null;this.player=new Player(v.position.x,v.position.z);this.player.face=v.position.face;this.player.clearance=.26;this.player.bounds=this.streetBounds;this.pending=null;this.movement.reset();this.serial++;this.save();return true;
    }
    visitAction(id){
        if(id==="exit"){this.announce("WASD로 출입문을 직접 통과하세요.");return true;}
        if(id==="visit-drink"||id==="visit-snack"){
            const kind=id==="visit-drink"?"drink":"snack";this.visit.basket=this.visit.basket===kind?null:kind;
            this.announce(this.visit.basket?(kind==="drink"?"음료":"간식")+" 선택 · 계산대에서 결제하세요.":"상품을 진열대에 돌려놓았어요.");return true;
        }
        if(id==="visit-pay"){
            const k=this.visit.basket,price=VISIT_PRICES[k];
            if(!price){this.announce("상품을 먼저 골라 주세요.");return true;}
            if(this.activeStory.wallet<price){this.announce("지갑에 "+price+"원이 필요해요.");return true;}
            this.activeStory.wallet-=price;this.visit.basket=null;recharge(this,k==="drink"?35:20);
            this.announce((k==="drink"?"음료를 마셨어요":"간식을 먹었어요")+" · 체력 "+Math.round(this.energy)+"%");this.emitSound("register");this.save();return true;
        }
        return false;
    }
    receiptPoint(){
        return this.storyMode&&!this.tutorial&&this.phase==="running"&&[0,4].includes(this.stageIndex)&&this.activeStory&&!this.activeStory.receipt?
        {id:"old-receipt",name:"낡은 영수증",x:-6.02,z:4.66,y:1.02,visualX:-6.02,visualZ:5.50}:null;
    }
    get notes(){return this.storyMode&&!this.tutorial?(this.run?.tutorialNotes||[]):this.tutorial?(this.run?.tutorialNotes||[]):(this.data.notes[this.stage.id]||[]);}
    get limit(){return this.run?.limit??this.data.limit??DURATION;}
    get elapsed(){return this.run?.elapsed||0;}
    get visiting(){return this.phase==="visiting"||this.phase==="paused"&&this.pausedFrom==="visiting";}
    get energy(){return energyOf(this);}
    get inFacility(){return this.scene==="facility";}
    get travelling(){return this.inFacility||this.scene==="street"||this.phase==="offDuty"||this.phase==="paused"&&this.pausedFrom==="offDuty";}
    get canMove(){return ["running","offDuty","street","visiting","facility"].includes(this.phase);}
    get patioOpen(){return !this.tutorial&&this.stage.id>=2&&!!this.run;}
    get obstacles(){return this.inFacility?FACILITY_OBSTACLES:this.scene==="street"?streetObstacles(this.stores.length):this.travelling||this.visiting||this.patioOpen?[...this.layout.obstacles,...PATIO_WALLS]:this.layout.obstacles;}
    get nextStore(){if(this.storyMode)return this.availableStores[0]??-1;const n=STAGES.findIndex((s,i)=>i>this.stageIndex&&!this.data.clears?.[s.id]);return n>=0?n:STAGES.findIndex(s=>!this.data.clears?.[s.id]);}
    depart(){
        if((this.storyMode?(!["success","failure"].includes(this.phase)||this.activeStory?.phase!=="travel"):this.phase!=="success"))return false;
        if(this.run?.aftermath)this.run.aftermath.remaining=0;
        this.phase="offDuty";this.movement.reset();this.player.bounds=this.patioOpen?SHIFT_BOUNDS:DEPARTURE_BOUNDS;this.player.route=[];this.pending=null;this.nearestId=null;this.serial++;if(this.player.z>6.66){this.enterStreet();return true;}this.announce("근무 종료 · 출입구로 걸어 나가세요.");return true;
    }
    enterStreet(){
        this.scene="street";this.phase="street";this.movement.reset();const origin=STREET_ORIGINS[this.stageIndex],position=streetPoint(this.stageIndex,this.player.x,Math.max(7.12,this.player.z));Object.assign(this.player,position);this.player.bounds=this.streetBounds;this.player.route=[];this.pending=null;this.nearestId=null;this.serial++;
        this.player.face=origin.dir===1?0:Math.PI;ensureEncounter(this.activeStory);this.emitSound("door");this.save();
        this.announce(this.storyMode?"근무 연락을 확인하고 매장 문으로 이동하세요.":this.nextStore<0?"모든 사건 해결! 마을을 자유롭게 둘러보세요.":"다음 근무지 · "+this.stores[this.nextStore].store);
    }
    enterStore(index,wait=false){
        if(this.phase!=="street"||!this.stores[index]||!this.availableStores.includes(index)||dist(this.player,streetDoor(index))>1.45)return false;
        if(this.storyMode&&!this.storeOpen(index)){
            const next=nextOpening(index,this.worldClock);
            this.pending=null;this.player.route=[];
            if(wait){this.activeStory.clock=next;this.save();this.announce(clockLabel(next)+" · 근무 시작 시간이 됐어요. E를 눌러 입장하세요.");}
            else this.announce("근무 시간 "+scheduleLabel(index)+" · E로 시작 시간까지 기다리기");
            return false;
        }
        const newlyFound=this.storyMode&&index===5&&!this.story.secrets.includes("store");
        if(this.storyMode&&!arrive(this.story,index))return false;
        this.switchStage(index);this.start();this.player.x=EXIT.x;this.player.z=5.82;this.player.face=Math.PI;this.emitSound("door");if(newlyFound)this.announce("새로운 장소를 발견했어요. 나의 비밀 컬렉션에 기록되었습니다.");return true;
    }
    get line(){return this.run?.speech||null;}
    get hand(){return itemName(this.run?.inventory.hand,this.stage);}
    get checkoutCustomer(){return payable(this);}
    info(id){return actorInfo(this.stage,id);}
    save(){if(this.scene==="street"&&this.activeStory?.phase==="travel"){this.activeStory.streetPosition={x:this.player.x,z:this.player.z,face:this.player.face};this.activeStory.facilityVisit=null;}if(this.inFacility&&this.activeStory?.phase==="travel"&&this.facility){this.activeStory.facilityVisit={id:this.facility.id,position:{x:this.player.x,z:this.player.z,face:this.player.face},message:this.facility.message};}const snapshot=captureShift(this);if(snapshot)this.activeStory.snapshot=snapshot;return save(this.data);}
    log(text){this.events.unshift({time:Math.floor(this.elapsed),text});this.events=this.events.slice(0,20);}
    announce(text){this.toast=text;this.toastUntil=Date.now()+2300;}
    recordClue(kind,text){this.run.clues[kind]=text;this.remember(text);milestone(this,"clue-"+kind,({claim:"손님의 사연을 들음",witness:"배달원의 증언을 들음",notice:"창문 안내문을 조사함",route:"공식 배차표를 조사함"})[kind]||"단서 발견");}
    canHearLoss(){return this.tutorial?this.tutorial.canHearLoss():this.elapsed>=this.stage.guest.arrival+((this.stage.template??this.stage.id)===1?11:2.5);}
    remember(text){
        if(this.notes.includes(text))return;
        if(this.tutorial||this.storyMode)this.run.tutorialNotes.push(text);else{this.data.notes[this.stage.id]=[...this.notes,text];this.save();}
        if(!this.storyMode)this.log("기억 노트에 단서를 기록했다.");
    }
    switchStage(index){
        if(!Number.isInteger(index)||!this.stores[index])return;
        this.tutorial=null;this.inspection=null;this.stageIndex=index;this.layout=layoutFor(this.stage);this.data.stage=index;this.save();
        this.scene="store";this.phase="ready";this.run=null;this.player=new Player();this.player.clearance=.26;this.movement=new AvatarMovement();this.cameraAngle=0;this.cameraPitch=-.23;this.nearestId=null;
        this.pending=null;this.soundQueue=[];this.footDistance=0;this.events=[];this.toast="";this.serial++;
    }
    start(){
        if(this.tutorial)this.switchStage(this.practiceStage);
        this.data.attempts??={};const id=this.stage.id;
        if(this.storyMode&&!this.activeStory){this.goHome();return;}
        let variant=this.storyMode?this.activeStory.variant:null;
        if(variant===null||variant===undefined){this.data.loops++;variant=(this.data.attempts[id]||0)%3000;this.data.attempts[id]=variant+1;if(this.storyMode)this.activeStory.variant=variant;}
        this.save();this.beginRun(false,variant);
    }
    startTutorial(){
        if(this.tutorial)this.switchStage(this.practiceStage);
        this.practiceStage=this.stageIndex;this.stageIndex=0;this.layout=layoutFor(this.stage);
        this.beginRun(true);this.tutorial=new Tutorial(this);
        if(this.storyMode){this.data.tutorialPromptSeen=true;this.save();}
    }
    exitTutorial(){if(this.tutorial){if(this.storyMode)this.goHome();else this.switchStage(this.practiceStage);}}
    completeTutorial(){
        if(!this.tutorial||this.phase!=="running")return;
        this.data.tutorialDone=true;this.save();this.phase="tutorialComplete";
        this.player.route=[];this.player.walk=0;this.pending=null;this.run.speech=null;
    }
    beginRun(tutorial=false,variant=0){
        this.scene="store";this.inspection=null;this.player=new Player();this.player.clearance=.26;this.movement=new AvatarMovement();this.cameraAngle=0;this.cameraPitch=-.23;this.nearestId=null;
        this.pending=null;this.soundQueue=[];this.footDistance=0;this.events=[];this.toast="";this.serial++;
        this.run=createShift(this.stage,this.data.wait,tutorial,this.data.limit,this.data.complexity??5,variant,this.storyMode&&!tutorial&&this.activeStory?.caseClock?this.activeStory.clock:null);
        this.storyResult=null;
        if(this.storyMode&&!tutorial){this.retryState=JSON.parse(JSON.stringify(this.activeStory));this.retryState.snapshot=null;}
        if(this.storyMode&&!tutorial)this.run.mess.push({id:"mess-opening",name:"오픈 청소 · 입구 바닥",kind:"opening",x:2.6,z:4.92,y:.18});

        if(this.storyMode&&!tutorial){
            const prev=this.activeStory?.path.at(-1);
            if(prev?.delivered||prev?.restocked)this.run.inventory.drinks=Math.min(6,this.run.inventory.drinks+1);
            const penalty=prev?.penalty??(prev?penaltyFor(prev):null);
            if(penalty?.boxes)this.run.inventory.boxes=Math.max(1,this.run.inventory.boxes-penalty.boxes);
            if(penalty?.drinks)this.run.inventory.drinks=Math.max(0,this.run.inventory.drinks-penalty.drinks);
            if(prev?.helped)this.run.wait+=3;
            if(prev?.salesTargetMet){this.run.inventory.boxes=Math.min(8,this.run.inventory.boxes+1);this.log("지난 매장의 매출 목표 달성 · 물류 상자 +1");}
            if(prev?.streetPack){this.run.inventory.drinks=Math.min(6,this.run.inventory.drinks+1);this.log("거리에서 구입한 지원 물품 · 음료 +1");}
            if(prev?.streetHelp){this.run.wait+=3;this.log("거리에서 주민을 도움 · 손님 대기 +3초");}
            // A previous delivery or kindness changes tangible starting conditions.
            if(prev?.delivered||prev?.restocked)this.log("이전 매장의 물류가 도착해 음료 재고가 한 개 늘었다.");
            if(penalty?.boxes)this.log("이전 근무의 미처리 업무로 예정 재고가 한 상자 줄었다.");
            if(penalty?.drinks)this.log("이전 사건 미해결로 진열 음료가 한 개 줄었다 (최소 0개).");
        }
        this.phase="running";if(this.patioOpen&&!tutorial)this.player.bounds=SHIFT_BOUNDS;this.log("새 근무 시작");
    }
    paper(id){return this.investigation.paper(id);}
    paperRead(id){return this.investigation.paperRead(id);}
    inspectTray(){return this.investigation.inspectTray();}
    readNotice(){return this.investigation.readNotice();}
    choosePaper(id){return this.investigation.choosePaper(id);}
    inspectHeld(){return this.investigation.inspectHeld();}
    flipInspection(){return this.investigation.flip();}
    takeInspected(){const before=this.run?.inventory.hand,result=this.investigation.take();if(this.run?.inventory.hand&&this.run.inventory.hand!==before)this.emitSound("pickup");return result;}
    backToTray(){return this.investigation.back();}
    closeInspection(){return this.investigation.close();}
    changeSign(field,delta){return this.investigation.changeSign(field,delta);}
    saveSign(){return this.investigation.saveSign();}
    pause(){if(this.canMove){this.movement.reset();this.pausedFrom=this.phase;this.phase="paused";this.player.walk=0;}}
    resume(){if(this.phase==="paused")this.phase=this.pausedFrom||"running";}
    resetData(){this.data=defaults();this.switchStage(0);if(this.storyMode)this.goHome();}
    rotate(delta,pitch=0){if(this.canMove){
        // Mouse steering rotates the character (and any held movement heading),
        // then the camera follows the new character direction.
        this.movement.steer(this.player,delta);
        this.cameraPitch=Math.max(-.85,Math.min(.45,this.cameraPitch+pitch));
    }}
    look(delta,pitch=0){if(this.canMove){
        this.movement.look(this.player,delta);
        this.player.route=[];this.pending=null;
        this.cameraPitch=Math.max(-1.15,Math.min(.65,this.cameraPitch+pitch));
    }}
    toggleView(){this.data.view=({close:"eye",eye:"third",third:"close"})[this.data.view]||"close";this.cameraPitch=this.data.view==="eye"?-.10:-.23;this.save();}
    faceTarget(p){if(!p)return;
        const dx=p.x-this.player.x,dz=p.z-this.player.z;
        if(Math.hypot(dx,dz)>.08)this.movement.aim(this.player,Math.atan2(dx,dz));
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
        if(this.inFacility)return facilityPoints(this.facility.id).find(p=>p.id===id)||null;
        if(this.visiting)return this.visitPoints().find(p=>p.id===id)||null;
        if(this.scene==="street"){const event=[...eventPoints(this),...townPoints(this),...(this.storyMode?this.visitPoints():[])].find(p=>p.id===id);if(event)return event;const i=Number(id?.split("-")[1]);return id?.startsWith("store-")&&this.availableStores.includes(i)&&this.stores[i]?{id,name:this.stores[i].store,...streetDoor(i),y:2.5}:null;}
        if(this.travelling)return id==="exit"?EXIT:null;
        if(id==="old-receipt")return this.receiptPoint();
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
    points(){if(this.inFacility)return facilityPoints(this.facility.id);if(this.visiting)return this.visitPoints();if(this.scene==="street")return [...this.availableStores.map(i=>this.point("store-"+i)).filter(Boolean),...eventPoints(this),...townPoints(this),...(this.storyMode?this.visitPoints():[])];if(this.travelling)return [EXIT];return [...(this.receiptPoint()?["old-receipt"]:[]),...chorePoints(this).map(p=>p.id),...Object.keys(this.layout.points),"evidence",...actorIds,...(this.run?.inventory.dropped||[]).map(d=>d.id)].map(id=>this.point(id)).filter(Boolean);}
    hint(id){if(this.inFacility)return facilityHint(this,id);if(this.visiting)return id==="visit-pay"?"결제 · 먹고 마시기":id==="exit"?"직접 출입구 통과":id==="visit-drink"?"음료 고르기 · 500원":"간식 고르기 · 350원";return townHint(this,id)||cleaningHint(this,id)||streetHint(this,id)|| (id==="old-receipt"?"영수증 읽기":id==="delivery"?"물류 상자 집기":id==="delivery-stock"?"창고에 적재":id?.startsWith("mess-")?"청소하기":id==="rude"?"손님 진정시키기":id==="diner"?"취식 손님 응대":id==="exit"?"직접 출입구 통과":id?.startsWith("store-")?(this.storeOpen(Number(id.split("-")[1]))?"매장 입장 · 근무 시작":"근무 시작 시간까지 기다리기"):actionHint(this,id));}
    inRange(p,radius=1.28){
        if(this.travelling||this.visiting)return dist(this.player,p)<=radius;
        if(p.id==="counter")return this.atRegister();
        if(actorIds.includes(p.id))return this.canTalk(p.id,1.65);
        return dist(this.player,p)<=radius&&this.lineClear(this.player,p);
    }
    setHover(id){this.hoverId=id;this.hoverSerial=this.serial;}
    canInteract(p){return !!p&&this.canMove&&this.inRange(p,1.42);}
    interactionTarget(){
        const p=this.hoverSerial===this.serial&&this.hoverId?this.point(this.hoverId):null;
        return this.canInteract(p)?p:this.nearest()||p;
    }
    nearest(){
        const guided=this.tutorial?.view(this)?.target;
        if(guided&&this.phase==="running"){const q=this.point(guided);if(q&&this.inRange(q,1.42)){this.nearestId=q.id;return q;}}
        if(this.phase==="running"&&this.atRegister()&&this.checkoutCustomer){this.nearestId="counter";return this.point("counter");}
        const h=this.run?.inventory.hand;
        const weight=q=>dist(this.player,q)-(h==="box"&&q.id==="fridge"?.8:h==="gift"&&q.id==="finder"?.7:isPaper(h)&&q.id==="guest"?.8:q.id==="counter"&&this.checkoutCustomer?.65:q.id==="evidence"?((this.stage.template??this.stage.id)===2?.08:.84):0);
        const candidates=this.points().filter(p=>this.inRange(p,1.42)).sort((a,b)=>weight(a)-weight(b));
        const best=candidates[0],previous=candidates.find(p=>p.id===this.nearestId);
        const chosen=previous&&best&&weight(previous)<=weight(best)+.18?previous:best;
        this.nearestId=chosen?.id??null;return chosen||null;
    }
    navigate(id){
        if(!this.canMove)return;
        this.movement.reset();
        if(id==="stock"&&this.run?.inventory.hand==="delivery-box")id="delivery-stock";
        const p=this.point(id);if(!p)return;
        if(this.travelling){this.pending=id;this.player.goTo(p,this.obstacles,id==="exit"?.18:.50);return;}
        if(this.inRange(p)){this.faceTarget(p);this.interact(id);return;}
        this.pending=id;this.pendingGoal={x:p.x,z:p.z};this.pendingAt=this.elapsed;
        this.player.goTo(p,this.obstacles,id==="counter"?.38:actorIds.includes(id)?.35:.85);
    }
    moveTo(x,z){
        if(!this.canMove)return;
        this.movement.reset();this.pending=null;this.player.goTo({x,z},this.obstacles,.22);
    }
    speak(id,text){
        const r=this.run;if(!r)return;
        if(this.storyMode&&!this.tutorial&&!r.recalled?.[id]){
            const match=this.activeStory?.path.find(o=>(o.helped&&this.stores[o.store].finder.name===this.info(id).name)||(o.resolved&&this.stores[o.store].guest.name===this.info(id).name));
            if(match){r.recalled??={};r.recalled[id]=true;text="지난번에 도와주셨죠? "+text;}
        }
        const speech={id,name:this.info(id).name,text,until:r.elapsed+Math.max(3.3,Math.min(6.2,text.length*.105))};
        r.speech=speech;r.bubbles[id]=speech;
    }
    speechBusy(id){return !!(this.line&&this.line.id!==id&&this.line.until>this.elapsed);}
    sayIfNear(id,text,radius=2.75){if(this.canTalk(id,radius)&&!this.speechBusy(id)){this.speak(id,text);return true;}return false;}
    drop(){
        if(this.phase!=="running"||!this.run.inventory.hand)return;
        this.inputCount++;const i=this.run.inventory,name=this.hand;
        i.drop(this.player.x,this.player.z);this.announce(name+" 내려놓음");this.emitSound("pickup");
    }
    interact(id=this.interactionTarget()?.id){
        if(!this.canMove||!id)return;
        if(this.inFacility){const p=this.point(id);if(p&&this.inRange(p,1.45)){this.inputCount++;facilityAction(this,id);}return;}
        if(this.visiting){const p=this.point(id);if(p&&this.inRange(p,1.45)){this.inputCount++;this.visitAction(id);}return;}
        if(this.travelling){const p=this.point(id);if(!p||!this.inRange(p,1.45))return;if(id==="exit")this.announce("WASD 또는 ↑/↓로 출입구를 직접 통과하세요.");else if(this.scene==="street"&&id.startsWith("visit-")){this.inputCount++;this.enterVisit(Number(id.split("-")[1]));}else if(this.scene==="street"&&townInteract(this,id)){this.inputCount++;}else if(this.scene==="street"&&interactStreet(this,id)){this.pending=null;this.player.route=[];}else this.enterStore(Number(id.split("-")[1]),true);return;}
        const p=this.point(id);if(!p||!this.inRange(p,1.5)){this.announce("조금 더 가까이 가세요.");return;}
        this.inputCount++;this.lastInteraction=id;this.pending=null;this.player.route=[];
        if(id==="old-receipt"){if(this.receiptPoint()){this.activeStory.receipt=true;this.announce("낡은 영수증 · 나비길 끝, 자정 이후. 뒷면에 배달원의 이름이 적혀 있다.");this.log("골목 주소가 적힌 오래된 영수증을 발견했다.");milestone(this,"receipt","오래된 영수증을 조사했다.");this.save();}return;}
        const before=this.run.inventory.hand;
        if(!workInteraction(this,id))this.investigation.interact(id);
        if(this.run.inventory.hand&&this.run.inventory.hand!==before)this.emitSound("pickup");
        this.finishIfComplete();
    }
    tick(dt,keys=new Set()){
        if(this.storyMode&&!this.tutorial&&this.phase==="running"&&this.run&&!this.run.milestones.some(m=>m.type==="mess-closing")&&!this.run.mess.some(m=>m.id==="mess-closing")&&(this.elapsed>=60||this.run.returned||(this.run.gifted&&this.run.served.guest))){
            this.run.mess.push({id:"mess-closing",name:"마감 청소 · 취식대 주변",kind:"closing",x:-5.96,z:4.64,y:.18});
        }
        const x=this.player.x,z=this.player.z,scene=this.scene,moving=this.canMove;
        const sprint=this.storyMode&&!this.tutorial&&keys.has("shift");
        if(sprint&&this.energy<8){const snapshot=new Set(keys);snapshot.delete("shift");snapshot.tapOnly=keys.tapOnly;keys=snapshot;}
        this.stepFrame(dt,keys);
        if(moving&&this.canMove&&scene===this.scene){
            const walked=Math.hypot(this.player.x-x,this.player.z-z);
            if(sprint&&walked>.001&&this.energy>=8)recharge(this,-walked*.75);
            this.footDistance=(this.footDistance||0)+Math.min(walked,1);
            if(walked>.001&&this.footDistance>=1.45){this.footDistance%=1.45;this.emitSound("footstep");}
        }
    }
    stepFrame(dt,keys=new Set()){
        if(this.canMove){
            const pitch=Number(keys.has("pageup"))-Number(keys.has("pagedown"));
            if(pitch){
                const seconds=keys.tapOnly?.has("pitch")?Math.min(dt,1/60):dt;
                this.look(0,pitch*seconds*.85);
            }
        }
        if(["success","failure"].includes(this.phase)){if(this.run?.aftermath?.remaining>0)tickAftermath(this,dt);else tickDepartures(this,dt);return;}
        if(this.phase==="facility"){this.movement.step(this.player,keys,dt,this.obstacles,this.turnRate,this.data.walkFactor);if(this.player.z>4.45&&Math.abs(this.player.x)<1.0)this.exitFacility();return;}
        if(this.phase==="visiting"){this.movement.step(this.player,keys,dt,this.obstacles,this.turnRate,this.data.walkFactor);if(this.player.z>6.66&&Math.abs(this.player.x-EXIT.x)<.80)this.exitVisit();return;}
        if(this.canMove&&this.travelling){if(this.storyMode&&this.activeStory?.phase==="travel")this.activeStory.clock+=dt*STREET_RATE;if(this.phase==="offDuty")tickDepartures(this,dt);this.walkTravel(dt,keys);if(this.scene==="street")tickEncounter(this);return;}
        if(this.phase!=="running"){this.movement.reset();return;}
        const r=this.run;r.elapsed=this.tutorial?r.elapsed+dt:Math.min(r.limit,r.elapsed+dt);
        if(!this.tutorial&&r.elapsed>=r.limit){this.finish();return;}
        if(this.movement.step(this.player,keys,dt,this.obstacles,this.turnRate,this.data.walkFactor)){this.pending=null;}
        else{
            const p=this.pending&&this.point(this.pending);
            if(p&&this.inRange(p,1.18)){this.faceTarget(p);this.interact(this.pending);}
            else{
                if(p&&actorIds.includes(p.id)&&dist(p,this.pendingGoal)>.7&&this.elapsed-this.pendingAt>.45){
                    this.pendingGoal={x:p.x,z:p.z};this.pendingAt=this.elapsed;
                    this.player.goTo(p,this.obstacles,.35);
                }
                if(this.player.follow(dt,this.obstacles)&&this.pending){
                    if(p&&this.inRange(p,1.5)){this.faceTarget(p);this.interact(this.pending);}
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
    walkTravel(dt,keys){
        if(this.movement.step(this.player,keys,dt,this.obstacles,this.turnRate,this.data.walkFactor)){this.pending=null;}
        else{
            const p=this.pending&&this.point(this.pending);
            const done=this.player.follow(dt,this.obstacles);
            if(p&&this.scene==="street"&&dist(this.player,p)<.9){if(p.id.startsWith("store-"))this.enterStore(Number(p.id.split("-")[1]));else this.interact(p.id);return;}
            if(done&&this.pending&&p?.id==="exit"&&dist(this.player,p)<.65){this.player.move(p.x-this.player.x,p.z-this.player.z,dt,this.obstacles);}
            else if(done)this.pending=null;
        }

        if(this.phase==="offDuty"&&this.player.z>6.66&&Math.abs(this.player.x-EXIT.x)<.8)this.enterStreet();
    }
    finishIfComplete(){
        if(!this.tutorial&&this.phase==="running"&&allGoalsComplete(this.run))this.finish();
    }
    finish(){return finishTimeline(this);}
}
