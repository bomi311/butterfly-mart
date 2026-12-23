const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
const distance = (a,b) => Math.hypot(a.x-b.x,a.z-b.z);

export class Player {
    constructor() {
        this.x = 4.15;
        this.z = 2.45;
        this.face = Math.PI;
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

    move(dx,dz,dt,obstacles) {
        const length = Math.hypot(dx,dz);
        if (!length) { this.walk = 0; return; }
        const step = Math.min(length,dt*6.2);
        const nx = clamp(this.x+dx/length*step,-5.2,5.2);
        const nz = clamp(this.z+dz/length*step,-4.25,4.4);
        if (!this.blocked(nx,this.z,obstacles,0.05)) this.x=nx;
        if (!this.blocked(this.x,nz,obstacles,0.05)) this.z=nz;
        this.face = Math.atan2(dx,dz);
        this.walk += dt*12;
    }

    goTo(point,obstacles,radius=1.25) {
        this.route=[];
        if (this.near(point,radius)) return true;
        const step=.3, minX=-5.1, minZ=-4.2, cols=35, rows=29;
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
                if (this.blocked(q.x,q.z,obstacles)) continue;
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
