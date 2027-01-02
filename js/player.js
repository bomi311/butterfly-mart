import {BOUNDS,CASHIER} from "./stages/layout.js?v=8.10";
const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);

export class Player {
    constructor(x=CASHIER.x,z=CASHIER.z,speed=6.2) {
        this.x=x;
        this.z=z;
        this.speed=speed;this.bounds=BOUNDS;
        this.face = Math.PI;
        this.clearance=.16; // overridden for the player avatar
        this.walk = 0;
        this.route = [];
    }

    near(point,radius=1.65) {
        return distance(this,point) <= radius;
    }

    blocked(x,z,obstacles,margin=.16) {
        return obstacles.some(o =>
            Math.abs(x-o.x) < o.w/2+margin &&
            Math.abs(z-o.z) < o.d/2+margin);
    }

    move(dx,dz,dt,obstacles,multiplier=1) {
        const length = Math.hypot(dx,dz);
        if (!length) { this.walk = 0; return; }
        const step = Math.min(length,dt*this.speed*multiplier);
        // Substeps keep characters from tunnelling through thin walls on slow PCs.
        const parts=Math.max(1,Math.ceil(step/.11));
        for(let i=0;i<parts;i++){
            const nx=clamp(this.x+dx/length*step/parts,this.bounds.minX,this.bounds.maxX);
            const nz=clamp(this.z+dz/length*step/parts,this.bounds.minZ,this.bounds.maxZ);
            if(!this.blocked(nx,this.z,obstacles,this.clearance))this.x=nx;
            if(!this.blocked(this.x,nz,obstacles,this.clearance))this.z=nz;
        }
        this.face = Math.atan2(dx,dz);
        this.walk += dt*12*multiplier;
    }

    goTo(point,obstacles,radius=1.25) {
        this.route=[];
        if (this.near(point,radius)) return true;
        const step=.30,minX=this.bounds.minX,minZ=this.bounds.minZ,cols=Math.floor((this.bounds.maxX-minX)/step)+1,rows=Math.floor((this.bounds.maxZ-minZ)/step)+1;
        const world=(a,b)=>({x:minX+a*step,z:minZ+b*step});
        const grid=p=>[
            clamp(Math.round((p.x-minX)/step),0,cols-1),
            clamp(Math.round((p.z-minZ)/step),0,rows-1)
        ];
        const [sx,sz]=grid(this);
        const start=sz*cols+sx;
        const queue=[start], previous=new Map([[start,-1]]);
        let goal=start, best=distance(this,point);
        for (let i=0;i<queue.length;i++) {
            const id=queue[i], a=id%cols, b=Math.floor(id/cols);
            const p=world(a,b), d=distance(p,point);
            if (d<best) {best=d;goal=id;}
            if (d<=radius) {goal=id;break;}
            for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
                const x=a+dx,z=b+dz,k=z*cols+x;
                if (x<0||x>=cols||z<0||z>=rows||previous.has(k)) continue;
                const q=world(x,z);
                if (this.blocked(q.x,q.z,obstacles,this.clearance+.015)) continue;
                previous.set(k,id);queue.push(k);
            }
        }
        const route=[];
        for(let id=goal;id!==start&&id!==-1;id=previous.get(id)) {
            route.push(world(id%cols,Math.floor(id/cols)));
        }
        this.route=route.reverse();
        return this.route.length>0;
    }

    follow(dt,obstacles) {
        while(this.route.length && this.near(this.route[0],.1)) this.route.shift();
        if(!this.route.length){this.walk=0;return true;}
        const p=this.route[0];
        this.move(p.x-this.x,p.z-this.z,dt,obstacles);
        return false;
    }
}
