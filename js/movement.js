// The character owns its real heading; the camera observes it.
// A held key chooses one direction, not another turn on every frame.
export const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
export const TURN_RATE=2.4; // radians/sec: a quarter turn takes about 0.65 sec.
export function turnToward(current,target,dt,rate=TURN_RATE){
    const delta=wrapAngle(target-current),limit=Math.max(0,dt)*rate;
    return Math.abs(delta)<=limit?wrapAngle(target):wrapAngle(current+Math.sign(delta)*limit);
}
export class AvatarMovement{
    constructor(){this.reset();}
    reset(){this.direction="";this.heading=null;}
    steer(player,delta){
        if(!delta)return;
        this.heading=wrapAngle((this.heading??player.face)+delta);
    }
    aim(player,heading){
        this.heading=wrapAngle(heading);
    }
    easeBody(player,dt){
        if(this.heading===null)return true;
        player.face=turnToward(player.face,this.heading,dt);
        return Math.abs(wrapAngle(this.heading-player.face))<1e-5;
    }
    step(player,keys,dt,obstacles){
        const dx=Number(keys.has("d")||keys.has("arrowright"))-Number(keys.has("a")||keys.has("arrowleft"));
        const dz=Number(keys.has("s")||keys.has("arrowdown"))-Number(keys.has("w")||keys.has("arrowup"));
        if(!dx&&!dz){
            this.direction="";
            if(this.heading!==null&&this.easeBody(player,dt))this.heading=null;
            return false;
        }
        const direction=dx+","+dz;
        if(direction!==this.direction){
            this.heading=wrapAngle((this.heading??player.face)-Math.atan2(dx,-dz));
            this.direction=direction;
        }
        player.route=[];
        // Turn the real body in place, then walk forward along its actual face.
        // In tight aisles this avoids a sideways slide or unwanted curved step.
        if(!this.easeBody(player,dt)){player.walk=0;return true;}
        player.move(Math.sin(player.face),Math.cos(player.face),dt,obstacles,keys.has("shift")?1.48:1);
        return true;
    }
}
