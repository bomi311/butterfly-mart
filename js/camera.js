// Perspective camera follows the player, not the map. Angle is the user's orbit.
const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
const norm=a=>{const n=Math.hypot(...a)||1;return a.map(x=>x/n);};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const angleDiff=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export class Camera {
    constructor(){this.serial=-1;this.near=.14;this.far=35;this.fov=65*Math.PI/180;}
    update(g,aspect,dt=.04){
        const first=g.data.view!=="third";
        const snap=this.serial!==g.serial||g.data.reduced||this.x===undefined||first!==this.firstPerson;
        this.firstPerson=first;this.near=first?.06:.14;this.fov=(first?75:65)*Math.PI/180;
        const f=snap?1:1-Math.exp(-dt*17);this.serial=g.serial;
        this.x=snap?g.player.x:this.x+(g.player.x-this.x)*f;
        this.z=snap?g.player.z:this.z+(g.player.z-this.z)*f;
        this.angle=snap?g.cameraAngle:this.angle+angleDiff(this.angle,g.cameraAngle)*f;
        if(first){
            this.x=g.player.x;this.z=g.player.z;this.angle=g.cameraAngle;
            const a=this.angle,p=g.cameraPitch||0;
            this.eye=[this.x,1.66,this.z];
            this.forward=[-Math.sin(a)*Math.cos(p),Math.sin(p),-Math.cos(a)*Math.cos(p)];
            this.right=norm(cross(this.forward,[0,1,0]));this.up=cross(this.right,this.forward);
            this.target=this.eye.map((v,i)=>v+5*this.forward[i]);
            this.sy=1/Math.tan(this.fov/2);this.sx=this.sy/Math.max(.2,aspect);
            return;
        }
        const s=Math.sin(this.angle),c=Math.cos(this.angle);
        // Slight shoulder offset and 4.1 world units behind the avatar.
        this.eye=[this.x+s*4.1+c*.48,2.90,this.z+c*4.1-s*.48];
        // Keep the camera inside the shop when a normal shoulder shot fits.
        const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
        const ix=clamp(this.eye[0],-8.31,8.31),iz=clamp(this.eye[2],-6.29,6.29);
        if(Math.hypot(ix-this.x,iz-this.z)>1.65){this.eye[0]=ix;this.eye[2]=iz;}
        // If a shelf sits directly in the sightline, move the camera in before
        // resorting to a cutaway (stockroom partitions are the exception).
        const start=[...this.eye];
        for(let attempt=0;attempt<5;attempt++){
            const blockers=g.layout.obstacles.filter(o=>o.type!=="wall"&&this.blocksPlayer(o,g.player));
            if(!blockers.length)break;
            const factor=1-(attempt+1)*.11;
            if(Math.hypot((start[0]-this.x)*factor,(start[2]-this.z)*factor)<1.65)break;
            this.eye=[this.x+(start[0]-this.x)*factor,2.90,this.z+(start[2]-this.z)*factor];
        }
        this.target=[this.x-s*1.45+c*.16,1.22,this.z-c*1.45-s*.16];
        this.forward=norm(this.target.map((v,i)=>v-this.eye[i]));
        this.right=norm(cross(this.forward,[0,1,0]));this.up=cross(this.right,this.forward);
        this.sy=1/Math.tan(this.fov/2);this.sx=this.sy/Math.max(.2,aspect);
    }
    view(p){const a=p.map((v,i)=>v-this.eye[i]);return [dot(a,this.right),dot(a,this.up),dot(a,this.forward)];}
    project(p,w,h){
        const [x,y,z]=this.view(p);
        return {x:w*(.5+x*this.sx/(2*z)),y:h*(.5-y*this.sy/(2*z)),z,visible:z>this.near&&z<this.far};
    }
    ground(x,y,w,h){
        const a=(x/w*2-1)/this.sx,b=(1-y/h*2)/this.sy;
        const d=this.forward.map((v,i)=>v+a*this.right[i]+b*this.up[i]);
        if(d[1]>=-.001)return null;
        const t=-this.eye[1]/d[1];
        return {x:this.eye[0]+d[0]*t,z:this.eye[2]+d[2]*t};
    }
    blocksPlayer(o,p){
        // Remove only geometry intersecting the camera-to-avatar sight line.
        for(let t=.05;t<.98;t+=.045){
            const x=this.eye[0]+(p.x-this.eye[0])*t,z=this.eye[2]+(p.z-this.eye[2])*t,y=this.eye[1]+(1.1-this.eye[1])*t;
            if(Math.abs(x-o.x)<o.w/2+.13&&Math.abs(z-o.z)<o.d/2+.13&&y<o.height+.13)return true;
        }
        return false;
    }
}
