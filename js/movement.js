// Movement determines character heading. The follow camera observes that heading.
// A held direction is latched in world space until the direction keys change;
// otherwise following the character would repeatedly rotate A/D/S each frame.
export const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
export class AvatarMovement{
    constructor(){this.reset();}
    reset(){this.direction="";this.heading=null;}
    turn(delta){if(this.heading!==null)this.heading=wrapAngle(this.heading+delta);}
    step(player,keys,dt,obstacles){
        const dx=Number(keys.has("d")||keys.has("arrowright"))-Number(keys.has("a")||keys.has("arrowleft"));
        const dz=Number(keys.has("s")||keys.has("arrowdown"))-Number(keys.has("w")||keys.has("arrowup"));
        if(!dx&&!dz){this.reset();return false;}
        const direction=dx+","+dz;
        if(direction!==this.direction){
            // A/D are a 90-degree turn-and-walk, S is a 180-degree U-turn,
            // and diagonal combinations turn by 45 degrees.
            this.heading=wrapAngle(player.face-Math.atan2(dx,-dz));
            this.direction=direction;
        }
        player.route=[];
        player.move(Math.sin(this.heading),Math.cos(this.heading),dt,obstacles,keys.has("shift")?1.48:1);
        return true;
    }
}
