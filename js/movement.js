// Independent translation and yaw: W/S travel, A/D steer only.
export const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const TURN_SPEEDS=Object.freeze([60,90,120]); // degrees per second
export const DEFAULT_TURN_SPEED=90;
export const TURN_RATE=DEFAULT_TURN_SPEED*Math.PI/180;
export const validTurnSpeed=value=>TURN_SPEEDS.includes(value)?value:DEFAULT_TURN_SPEED;
export const turnRate=value=>validTurnSpeed(value)*Math.PI/180;
export function turnToward(current,target,dt,rate=TURN_RATE){
    const delta=wrapAngle(target-current),limit=Math.max(0,dt)*rate;
    return Math.abs(delta)<=limit?wrapAngle(target):wrapAngle(current+Math.sign(delta)*limit);
}
// Integrate a fine-control ramp exactly: initial speed 18%, then reach full
// speed after 400ms. No momentum after release, no fixed-angle rotation.
const START_SCALE=.18, PRECISION_TIME=.15, RAMP_END=.40;
export function precisionSeconds(t){
    t=Math.max(0,t);
    if(t<=PRECISION_TIME)return t*START_SCALE;
    const ramp=Math.min(t,RAMP_END)-PRECISION_TIME;
    return PRECISION_TIME*START_SCALE+START_SCALE*ramp+
        (1-START_SCALE)*ramp*ramp/(2*(RAMP_END-PRECISION_TIME))+Math.max(0,t-RAMP_END);
}
const newAxis=()=>({direction:0,held:0});
function rampStep(axis,direction,dt,isTap){
    if(direction===0){axis.direction=0;axis.held=0;return 0;}
    if(axis.direction!==direction){axis.direction=direction;axis.held=0;}
    // A newly detected input must not inherit a long frame that preceded it.
    const duration=isTap?Math.min(dt,.035):axis.held===0?Math.min(dt,.10):dt;
    const from=axis.held,to=Math.min(RAMP_END,from+duration);
    const seconds=precisionSeconds(to)-precisionSeconds(from)+Math.max(0,from+duration-RAMP_END);
    axis.held=to;
    if(isTap){axis.direction=0;axis.held=0;}
    return seconds;
}
export function movementAxis(key){
    if(["a","d","arrowleft","arrowright"].includes(key))return "yaw";
    if(["w","s","arrowup","arrowdown"].includes(key))return "travel";
    return null;
}
export class AvatarMovement{
    constructor(){this.reset();}
    reset(){this.heading=null;this.keyboardSteering=false;this.yawRamp=newAxis();this.travelRamp=newAxis();}
    resetKeyRamp(key){const axis=movementAxis(key);if(axis)this[axis+"Ramp"]=newAxis();}
    steer(player,delta){
        if(!delta)return;
        this.heading=wrapAngle((this.heading??player.face)+delta);
    }
    aim(player,heading){this.heading=wrapAngle(heading);}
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
        const turningTap=keys.tapOnly?.has("yaw");
        const travelTap=keys.tapOnly?.has("travel");
        const yawSeconds=rampStep(this.yawRamp,yaw,dt,turningTap);
        const travelSeconds=rampStep(this.travelRamp,travel,dt,travelTap);
        this.keyboardSteering=left||right;
        if(this.keyboardSteering){
            // No angle target is queued. The next frame after key release stops.
            this.heading=null;
            player.face=wrapAngle(player.face+yaw*rate*yawSeconds);
        }else this.easeBody(player,dt,rate);
        if(!left&&!right&&!forward&&!backward)return false;
        player.route=[];
        if(!travel){player.walk=0;return true;}
        const face=player.face;
        const sprint=keys.has("shift")?1.48:1;
        player.move(Math.sin(face)*travel,Math.cos(face)*travel,travelSeconds,obstacles,sprint);
        // Player.move normally faces the direction of motion (NPCs / click-to-walk).
        // Manual backing up must retain heading, including the camera's heading.
        player.face=face;
        return true;
    }
}
