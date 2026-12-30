// Independent translation and yaw: W/S travel, A/D steer only.
export const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const TURN_SPEEDS=Object.freeze([36,54,72]); // degrees per second
export const DEFAULT_TURN_SPEED=54;
export const AUTO_TURN_RATE=Math.PI/2;
const WALK_FACTOR=.6, RUN_FACTOR=1.48;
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
    reset(){this.heading=null;this.keyboardSteering=false;}
    steer(player,delta){
        if(!delta)return;
        this.keyboardSteering=false;
        this.heading=wrapAngle((this.heading??player.face)+delta);
    }
    aim(player,heading){this.keyboardSteering=false;this.heading=wrapAngle(heading);}
    easeBody(player,dt,rate){
        if(this.heading===null)return;
        player.face=turnToward(player.face,this.heading,dt,rate);
        if(Math.abs(wrapAngle(this.heading-player.face))<1e-5)this.heading=null;
    }
    step(player,keys,dt,obstacles,rate=TURN_RATE){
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
        if(left||right){
            this.keyboardSteering=true;
            this.heading=null;
            player.face=wrapAngle(player.face+yaw*rate*yawSeconds);
        }else this.easeBody(player,dt,AUTO_TURN_RATE);
        if(!left&&!right&&!forward&&!backward)return false;
        player.route=[];
        if(!travel){player.walk=0;return true;}
        const face=player.face;
        const factor=keys.has("shift")?RUN_FACTOR:WALK_FACTOR;
        // Use the actual travel distance so long frames do not hit the
        // destination-distance cap in Player.move.
        const distance=travel*player.speed*factor*travelSeconds;
        player.move(Math.sin(face)*distance,Math.cos(face)*distance,travelSeconds,obstacles,factor);
        // Player.move normally faces the direction of motion (NPCs / click-to-walk).
        // Manual backing up must retain heading, including the camera's heading.
        player.face=face;
        return true;
    }
}
