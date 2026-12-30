import {wrapAngle,turnToward,TURN_RATE,AUTO_TURN_RATE} from "./movement.js?v=8.7";
import {WORLD_SCALE} from "./street.js?v=8.7";
// High, close follow-camera. Never remove store meshes to get a clear view.
const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
const norm=a=>{const n=Math.hypot(...a)||1;return a.map(x=>x/n);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));

// Exact segment intersection, shared by camera collision and label occlusion.
// A stable slab test avoids the changing sample counts of the old ray marcher.
export function segmentBox(start,end,o,pad=0){
    const low=[o.x-o.w/2-pad,0-pad,o.z-o.d/2-pad];
    const high=[o.x+o.w/2+pad,o.height+pad,o.z+o.d/2+pad];
    let lo=0,hi=1;
    for(let i=0;i<3;i++){
        const d=end[i]-start[i];
        if(Math.abs(d)<1e-8){if(start[i]<low[i]||start[i]>high[i])return null;continue;}
        let a=(low[i]-start[i])/d,b=(high[i]-start[i])/d;
        if(a>b)[a,b]=[b,a];
        lo=Math.max(lo,a);hi=Math.min(hi,b);
        if(lo>hi)return null;
    }
    return {enter:lo,exit:hi};
}

export class Camera {
    constructor(){this.serial=-1;this.near=.10;this.far=35;this.fov=72*Math.PI/180;}
    update(g,aspect,dt=.04){
        this.far=g.scene==="street"?100:45;
        const close=g.data.view!=="third";
        const snap=this.serial!==g.serial||this.angle===undefined||close!==this.close;
        this.close=close;this.firstPerson=false;
        this.fov=(close?72:66)*Math.PI/180;
        this.serial=g.serial;
        this.x=g.player.x;this.z=g.player.z;
        // The camera never dictates the avatar model's facing. It follows the
        // real character heading; both effect settings have a safe yaw speed limit.
        const desiredYaw=wrapAngle(g.player.face-Math.PI);
        if(snap)this.angle=desiredYaw;
        else{
            const diff=wrapAngle(desiredYaw-this.angle);
            const rate=g.movement?.keyboardSteering?(g.turnRate??TURN_RATE):AUTO_TURN_RATE;
            // Keyboard yaw uses a constant angular speed, including the last frame before release.
            // mouse aims / click-path changes still use the eased and capped follow.
            const eased=(g.data.reduced||g.movement?.keyboardSteering)?desiredYaw:wrapAngle(this.angle+diff*(1-Math.exp(-dt*12)));
            this.angle=turnToward(this.angle,eased,dt,rate);
            if(Math.abs(wrapAngle(desiredYaw-this.angle))<.0008&&Math.abs(diff)<=rate*dt)this.angle=desiredYaw;
        }
        const s=Math.sin(this.angle),c=Math.cos(this.angle);
        const desired=close?2.65:4.10,shoulder=close?.46:.15;
        const eyeY=2.96,anchorY=1.79;
        const bx=(s*desired+c*shoulder)/WORLD_SCALE,bz=(c*desired-s*shoulder)/WORLD_SCALE;
        const start=[this.x,anchorY,this.z],end=[this.x+bx,eyeY,this.z+bz];
        // Shorten the camera boom continuously at the shop boundary or a tall
        // fixture instead of making geometry flash in and out.
        let allowed=1;
        for(const [p,d,min,max] of [[this.x,bx,g.player.bounds.minX-.14,g.player.bounds.maxX+.14],[this.z,bz,g.player.bounds.minZ-.14,g.player.bounds.maxZ+.14]]){
            if(d>0)allowed=Math.min(allowed,(max-p)/d);
            else if(d<0)allowed=Math.min(allowed,(min-p)/d);
        }
        for(const o of g.obstacles){
            const hit=segmentBox(start,end,o,.045);
            if(hit&&hit.exit>.001&&hit.enter<allowed)allowed=Math.max(0,hit.enter-.025);
        }
        allowed=clamp(allowed,0,1);
        this.boom=snap||this.boom===undefined?allowed:Math.min(allowed,this.boom+(allowed-this.boom)*(1-Math.exp(-dt*5)));
        this.eye=[this.x+bx*this.boom,eyeY,this.z+bz*this.boom];
        const distance=Math.max(.12,WORLD_SCALE*Math.hypot(this.eye[0]-this.x,this.eye[2]-this.z));
        const targetPitch=clamp(g.cameraPitch??-.23,-.85,.45);
        // At the wall, look slightly farther down so the player remains visible
        // rather than letting the avatar disappear under the camera.
        const safePitch=Math.atan2(anchorY-eyeY,distance)+.25;
        const correction=clamp((2.2-distance)/.8,0,1);
        const pitch=targetPitch+correction*(Math.min(targetPitch,safePitch)-targetPitch);
        this.forward=[-s*Math.cos(pitch),Math.sin(pitch),-c*Math.cos(pitch)];
        this.right=norm(cross(this.forward,[0,1,0]));this.up=cross(this.right,this.forward);
        this.target=this.eye.map((v,i)=>v+5*this.forward[i]/(i===1?1:WORLD_SCALE));
        for(const k of ["right","up","forward"])this["render"+k]=this[k].map((v,i)=>v*(i===1?1:WORLD_SCALE));
        this.sy=1/Math.tan(this.fov/2);this.sx=this.sy/Math.max(.2,aspect);
    }
    view(p){const a=p.map((v,i)=>v-this.eye[i]);return [dot(a,this.renderright),dot(a,this.renderup),dot(a,this.renderforward)];}
    project(p,w,h){
        const [x,y,z]=this.view(p);
        const safeZ=Math.abs(z)<1e-8?1e-8:z;
        return {x:w*(.5+x*this.sx/(2*safeZ)),y:h*(.5-y*this.sy/(2*safeZ)),z,visible:z>this.near&&z<this.far};
    }
    ground(x,y,w,h){
        const a=(x/w*2-1)/this.sx,b=(1-y/h*2)/this.sy;
        const d=this.forward.map((v,i)=>v+a*this.right[i]+b*this.up[i]);
        if(d[1]>=-.001)return null;
        const t=-this.eye[1]/d[1];
        return {x:this.eye[0]+d[0]*t/WORLD_SCALE,z:this.eye[2]+d[2]*t/WORLD_SCALE};
    }
}
