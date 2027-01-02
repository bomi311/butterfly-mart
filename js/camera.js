import {wrapAngle,turnToward,AUTO_TURN_RATE} from "./movement.js?v=8.10";
import {WORLD_SCALE} from "./street.js?v=8.10";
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
        const mode=g.data.view==="eye"?"eye":g.data.view==="third"?"third":"close";
        const close=mode!=="third",firstPerson=mode==="eye";
        const snap=this.serial!==g.serial||this.angle===undefined||mode!==this.mode;
        this.mode=mode;this.close=close;this.firstPerson=firstPerson;
        this.fov=(firstPerson?74:close?72:66)*Math.PI/180;
        this.serial=g.serial;
        this.x=g.player.x;this.z=g.player.z;
        const desiredYaw=wrapAngle(g.player.face-Math.PI);
        // The player's view is rigidly attached during manual movement.
        // A/D, a mouse drag and release never leave a queued camera turn.
        if(snap||firstPerson||g.movement?.directView)this.angle=desiredYaw;
        else {
            const diff=wrapAngle(desiredYaw-this.angle);
            const eased=g.data.reduced?desiredYaw:wrapAngle(this.angle+diff*(1-Math.exp(-dt*12)));
            this.angle=turnToward(this.angle,eased,dt,AUTO_TURN_RATE);
            if(Math.abs(wrapAngle(desiredYaw-this.angle))<.0008)this.angle=desiredYaw;
        }
        const s=Math.sin(this.angle),c=Math.cos(this.angle);
        const targetPitch=clamp(g.cameraPitch??-.23,-1.15,.65);
        let pitch=targetPitch;
        if(firstPerson){
            // Rotate around the character's eye position, not an orbit around
            // the shop. A tiny body-relative offset is unnecessary.
            this.eye=[this.x,1.53,this.z];this.boom=0;this.near=.055;
        }else{
            this.near=.10;
            const desired=close?2.25:4.10;
            const eyeY=close?2.78:2.96,anchorY=1.79;
            const bx=s*desired/WORLD_SCALE,bz=c*desired/WORLD_SCALE;
            const start=[this.x,anchorY,this.z],end=[this.x+bx,eyeY,this.z+bz];
            let allowed=1;
            for(const [pos,d,min,max] of [[this.x,bx,g.player.bounds.minX-.14,g.player.bounds.maxX+.14],[this.z,bz,g.player.bounds.minZ-.14,g.player.bounds.maxZ+.14]]){
                if(d>0)allowed=Math.min(allowed,(max-pos)/d);
                else if(d<0)allowed=Math.min(allowed,(min-pos)/d);
            }
            for(const o of g.obstacles){
                const hit=segmentBox(start,end,o,.045);
                if(hit&&hit.exit>.001&&hit.enter<allowed)allowed=Math.max(0,hit.enter-.025);
            }
            // The boom follows geometry immediately, so the camera cannot
            // continue zooming or orbiting after the character stops.
            this.boom=clamp(allowed,0,1);
            this.eye=[this.x+bx*this.boom,eyeY,this.z+bz*this.boom];
            const distance=Math.max(.12,WORLD_SCALE*Math.hypot(this.eye[0]-this.x,this.eye[2]-this.z));
            const safePitch=Math.atan2(anchorY-eyeY,distance)+.25;
            const correction=clamp((1.55-distance)/.95,0,1);
            pitch=targetPitch+correction*(Math.min(targetPitch,safePitch)-targetPitch);
        }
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
