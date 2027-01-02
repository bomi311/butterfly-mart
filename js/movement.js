// WASD translates; left/right arrows rotate; up/down arrows also translate.
export const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const TURN_SPEEDS=Object.freeze([60,90,120,135,150,180]); // degrees per second
export const DEFAULT_TURN_SPEED=135;
export const AUTO_TURN_RATE=Math.PI/2;
export const WALK_FACTORS=Object.freeze([.6,.75,.9,1.1]);
export const DEFAULT_WALK_FACTOR=.9;
export const validWalkFactor=value=>WALK_FACTORS.includes(value)?value:DEFAULT_WALK_FACTOR;
const RUN_FACTOR=1.48;
export const TURN_RATE=DEFAULT_TURN_SPEED*Math.PI/180;
export const validTurnSpeed=value=>TURN_SPEEDS.includes(value)?value:DEFAULT_TURN_SPEED;
export const turnRate=value=>validTurnSpeed(value)*Math.PI/180;
export function turnToward(current,target,dt,rate=TURN_RATE){
    const delta=wrapAngle(target-current),limit=Math.max(0,dt)*rate;
    return Math.abs(delta)<=limit?wrapAngle(target):wrapAngle(current+Math.sign(delta)*limit);
}
export function movementAxis(key){
    if(["arrowleft","arrowright"].includes(key))return "yaw";
    if(["w","s","arrowup","arrowdown"].includes(key))return "travel";
    if(["a","d"].includes(key))return "strafe";
    if(["pageup","pagedown"].includes(key))return "pitch";
    return null;
}
export class AvatarMovement{
    constructor(){this.reset();}
    reset(){this.heading=null;this.keyboardSteering=false;this.directView=false;}
    steer(player,delta){
        if(!delta)return;
        this.keyboardSteering=false;this.directView=false;
        this.heading=wrapAngle((this.heading??player.face)+delta);
    }
    look(player,delta){
        this.heading=null;this.directView=true;this.keyboardSteering=false;
        player.face=wrapAngle(player.face+delta);
    }
    aim(player,heading){this.keyboardSteering=false;this.directView=false;this.heading=wrapAngle(heading);}
    easeBody(player,dt,rate){
        if(this.heading===null)return;
        player.face=turnToward(player.face,this.heading,dt,rate);
        if(Math.abs(wrapAngle(this.heading-player.face))<1e-5)this.heading=null;
    }
    step(player,keys,dt,obstacles,rate=TURN_RATE,walkFactor=DEFAULT_WALK_FACTOR){
        const left=keys.has("arrowleft"),right=keys.has("arrowright");
        const forward=keys.has("w")||keys.has("arrowup"),backward=keys.has("s")||keys.has("arrowdown");
        const stepLeft=keys.has("a"),stepRight=keys.has("d");
        const yaw=Number(left)-Number(right),travel=Number(forward)-Number(backward);
        const strafe=Number(stepRight)-Number(stepLeft);
        const duration=axis=>keys.tapOnly?.has(axis)?Math.min(dt,1/60):dt;
        const yawSeconds=duration("yaw"),travelSeconds=travel?duration("travel"):0,strafeSeconds=strafe?duration("strafe"):0;
        const moveSeconds=Math.max(travelSeconds,strafeSeconds);
        const manual=left||right||forward||backward||stepLeft||stepRight;
        const startFace=player.face;
        if(left||right){
            this.keyboardSteering=true;this.directView=true;this.heading=null;
        }else {
            this.keyboardSteering=false;this.easeBody(player,dt,AUTO_TURN_RATE);
        }
        if(!manual){player.pivot=0;return false;}
        this.directView=true;player.route=[];
        const omega=yaw*rate;
        const endFace=wrapAngle(player.face+omega*yawSeconds);
        if(!moveSeconds){
            player.face=endFace;player.walk=0;
            player.pivot=yaw?(player.pivot||0)+Math.abs(omega)*yawSeconds*5:0;
            return true;
        }
        player.pivot=0;
        const facing=left||right?startFace:player.face;
        const factor=keys.has("shift")?RUN_FACTOR:validWalkFactor(walkFactor);
        // Normalize diagonal travel; integrate rotating forward/right vectors
        // over each active interval without turning the body toward strafe.
        const cuts=[...new Set([0,moveSeconds,travelSeconds,strafeSeconds,Math.min(yawSeconds,moveSeconds)])].sort((a,b)=>a-b);
        for(let j=1;j<cuts.length;j++){
            const start=cuts[j-1],end=cuts[j],length=end-start;
            const f=start<travelSeconds?travel:0,r=start<strafeSeconds?strafe:0;
            const norm=Math.hypot(f,r);if(!norm||length<=0)continue;
            const n=Math.max(1,Math.ceil(length*120));
            for(let i=0;i<n;i++){
                const from=start+length*i/n,to=start+length*(i+1)/n;
                const a=facing+omega*Math.min(from,yawSeconds),b=facing+omega*Math.min(to,yawSeconds);
                const mid=(a+b)/2,half=(b-a)/2;
                const chord=Math.abs(half)<1e-10?1:Math.sin(half)/half;
                const d=player.speed*factor*(to-from)*chord/norm;
                player.move((Math.sin(mid)*f-Math.cos(mid)*r)*d,(Math.cos(mid)*f+Math.sin(mid)*r)*d,to-from,obstacles,factor);
            }
        }
        player.face=endFace;
        return true;
    }
}
