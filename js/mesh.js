const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const norm=a=>{const n=Math.hypot(...a)||1;return a.map(v=>v/n);};
const light=norm([-.4,1,.65]);
const palette=["#dda569","#a6c19b","#83b5b2","#e9ae9b","#afb7d1","#e8d4a1"];
const rgb=c=>{const n=parseInt(c.slice(1),16);return [n>>16&255,n>>8&255,n&255];};

export class Mesh {
    constructor(){this.tris=[];}
    quad(a,b,c,d,normal,color){
        this.tri(a,b,c,normal,color);
        this.tri(a,c,d,normal,color);
    }
    tri(a,b,c,n,color){
        const shade=.66+.38*Math.max(0,dot(n,light));
        const col=rgb(color).map(v=>Math.min(255,Math.round(v*shade)));
        this.tris.push({a,b,c,col});
    }
    box(x,y,z,w,h,d,color){
        const a=x-w/2,b=x+w/2,c=y-h/2,e=y+h/2,f=z-d/2,g=z+d/2;
        this.quad([a,e,f],[b,e,f],[b,e,g],[a,e,g],[0,1,0],color);
        this.quad([a,c,g],[a,e,g],[b,e,g],[b,c,g],[0,0,1],color);
        this.quad([b,c,f],[b,e,f],[b,e,g],[b,c,g],[1,0,0],color);
        this.quad([a,c,f],[a,e,f],[a,e,g],[a,c,g],[-1,0,0],color);
        this.quad([a,c,f],[b,c,f],[b,e,f],[a,e,f],[0,0,-1],color);
    }
    cylinder(x,y,z,top,bottom,h,color,segments=10){
        const lo=y-h/2,hi=y+h/2;
        for(let i=0;i<segments;i++){
            const a=i*Math.PI*2/segments,b=(i+1)*Math.PI*2/segments;
            const p=(radius,a,y)=>[x+Math.cos(a)*radius,y,z+Math.sin(a)*radius];
            const n=norm([Math.cos((a+b)/2),0,Math.sin((a+b)/2)]);
            this.quad(p(bottom,a,lo),p(bottom,b,lo),p(top,b,hi),p(top,a,hi),n,color);
            this.tri([x,hi,z],p(top,a,hi),p(top,b,hi),[0,1,0],color);
        }
    }
    sphere(x,y,z,rx,ry,rz,c,segments=14,rings=9){
        for(let j=0;j<rings;j++){
            let a=-Math.PI/2+j*Math.PI/rings,b=-Math.PI/2+(j+1)*Math.PI/rings;
            for(let i=0;i<segments;i++){
                let u=i*2*Math.PI/segments,v=(i+1)*2*Math.PI/segments;
                const p=(m,n)=>[x+rx*Math.cos(m)*Math.cos(n),y+ry*Math.sin(m),z+rz*Math.cos(m)*Math.sin(n)];
                let m=(a+b)/2,n=(u+v)/2;
                const normal=norm([Math.cos(m)*Math.cos(n),Math.sin(m),Math.cos(m)*Math.sin(n)]);
                this.quad(p(a,u),p(a,v),p(b,v),p(b,u),normal,c);
            }
        }
    }
}
