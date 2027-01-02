// Independent translation and yaw: W/S travel, A/D steer only.
export const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const TURN_SPEEDS=Object.freeze([60,90,120,150,180]); // degrees per second
export const DEFAULT_TURN_SPEED=120;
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
    if(["a","d","arrowleft","arrowright"].includes(key))return "yaw";
    if(["w","s","arrowup","arrowdown"].includes(key))return "travel";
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
        const left=keys.has("a")||keys.has("arrowleft");
        const right=keys.has("d")||keys.has("arrowright");
        const forward=keys.has("w")||keys.has("arrowup");
        const backward=keys.has("s")||keys.has("arrowdown");
        const yaw=Number(left)-Number(right);
        const travel=Number(forward)-Number(backward);
        // A complete down/up between frames gets one small sample. Held
        // controls use the full elapsed time at the same rate from frame one.
        const yawSeconds=keys.tapOnly?.has("yaw")?Math.min(dt,1/60):dt;
        const travelSeconds=keys.tapOnly?.has("travel")?Math.min(dt,1/60):dt;
        const manual=left||right||forward||backward;
        const startFace=player.face;
        if(left||right){
            this.keyboardSteering=true;this.directView=true;
            this.heading=null;
        }else {
            this.keyboardSteering=false;
            this.easeBody(player,dt,AUTO_TURN_RATE);
        }
        if(!manual){player.pivot=0;return false;}
        this.directView=true;
        player.route=[];
        const omega=yaw*rate;
        const endFace=wrapAngle(player.face+omega*yawSeconds);
        if(!travel){
            player.face=endFace;player.walk=0;
            player.pivot=yaw?(player.pivot||0)+Math.abs(omega)*yawSeconds*5:0;
            return true;
        }
        player.pivot=0;
        const facing=left||right?startFace:player.face;
        const factor=keys.has("shift")?RUN_FACTOR:validWalkFactor(walkFactor);
        // Walk a true circular arc during a simultaneous turn. Substeps keep
        // collision checks accurate and remove frame-rate-dependent corner cuts.
        const n=Math.max(1,Math.ceil(travelSeconds*120));
        for(let i=0;i<n;i++){
            const from=travelSeconds*i/n,to=travelSeconds*(i+1)/n;
            const a=facing+omega*Math.min(from,yawSeconds),b=facing+omega*Math.min(to,yawSeconds);
            const mid=(a+b)/2,half=(b-a)/2;
            const chord=Math.abs(half)<1e-10?1:Math.sin(half)/half;
            const distance=travel*player.speed*factor*(to-from)*chord;
            player.move(Math.sin(mid)*distance,Math.cos(mid)*distance,to-from,obstacles,factor);
        }
        player.face=endFace;
        return true;
    }
}
