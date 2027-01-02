// GPU renderer; an offline Canvas 2D perspective fallback supports older PCs.
const vertices=mesh=>{
    const out=new Float32Array(mesh.tris.length*18);let o=0;
    for(const t of mesh.tris)for(const p of [t.a,t.b,t.c]){
        out.set(p,o);out.set(t.col.map(v=>v/255),o+3);o+=6;
    }
    return out;
};
export class Graphics{
    constructor(canvas){
        this.canvas=canvas;this.cache=new WeakMap();
        try{this.gl=canvas.getContext("webgl",{alpha:true,antialias:true,depth:true,preserveDrawingBuffer:false});}catch{this.gl=null;}
        if(this.gl){
            try{this.initGL();}catch(e){console.warn("3D 초기화 문제, Canvas 모드로 전환",e);
                // A canvas cannot switch contexts after WebGL; use a fresh replacement.
                const fresh=canvas.cloneNode(false);canvas.replaceWith(fresh);this.canvas=fresh;this.gl=null;}
        }
        if(!this.gl)this.ctx=this.canvas.getContext("2d");
        if(!this.gl&&!this.ctx)throw new Error("그래픽 초기화 실패");
    }
    initGL(){
        const gl=this.gl;
        const compile=(type,source)=>{
            const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);
            if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));return sh;
        };
        const vs=compile(gl.VERTEX_SHADER,`
            attribute vec3 position;attribute vec3 color;
            uniform vec3 eye,right,up,forward;uniform vec2 scale;uniform vec2 clip;
            varying vec3 vColor;
            void main(){vec3 v=position-eye;float z=dot(v,forward);
              gl_Position=vec4(dot(v,right)*scale.x,dot(v,up)*scale.y,
                  (clip.y+clip.x)/(clip.y-clip.x)*z-2.0*clip.y*clip.x/(clip.y-clip.x),z);
              vColor=color;
            }`);
        const fs=compile(gl.FRAGMENT_SHADER,`precision mediump float;
            uniform float opacity;uniform vec3 lightColor;varying vec3 vColor;void main(){gl_FragColor=vec4(clamp(vColor*lightColor,0.0,1.0),opacity);}`);
        const p=gl.createProgram();gl.attachShader(p,vs);gl.attachShader(p,fs);gl.linkProgram(p);
        if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p));
        gl.deleteShader(vs);gl.deleteShader(fs);gl.useProgram(p);this.program=p;
        this.pos=gl.getAttribLocation(p,"position");this.col=gl.getAttribLocation(p,"color");this.u={};
        for(const n of ["eye","right","up","forward","scale","clip","opacity","lightColor"])this.u[n]=gl.getUniformLocation(p,n);
        gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.enableVertexAttribArray(this.pos);gl.enableVertexAttribArray(this.col);
        this.dynamic=gl.createBuffer();this.buffers=[];
    }
    clearCache(){if(this.gl){for(const b of this.buffers)this.gl.deleteBuffer(b);this.buffers=[];}this.cache=new WeakMap();}
    resize(w,h){
        this.w=w;this.h=h;this.canvas.width=w;this.canvas.height=h;
        if(this.gl)this.gl.viewport(0,0,w,h);
        else{this.image=this.ctx.createImageData(w,h);this.depth=new Float32Array(w*h);}
    }
    draw(camera,meshes,dynamic,glass=null,foreground=null,lighting={}){
        const gain=m=>lighting[m.lightMode]||lighting.default||[1,1,1];
        const gl=this.gl;
        if(gl){
            if(gl.isContextLost())return;
            gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
            gl.useProgram(this.program);
            for(const n of ["eye","right","up","forward"])gl.uniform3fv(this.u[n],camera["render"+n]||camera[n]);
            gl.uniform2f(this.u.scale,camera.sx,camera.sy);gl.uniform2f(this.u.clip,camera.near,camera.far);
            const draw=(m,changing)=>{
                gl.uniform3fv(this.u.lightColor,gain(m));
                let entry=this.cache.get(m);
                if(!entry||changing){
                    const data=vertices(m),b=changing?this.dynamic:gl.createBuffer();
                    gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,changing?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);
                    entry={b,n:data.length/6};
                    if(!changing){this.cache.set(m,entry);this.buffers.push(b);}
                }else gl.bindBuffer(gl.ARRAY_BUFFER,entry.b);
                gl.vertexAttribPointer(this.pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(this.col,3,gl.FLOAT,false,24,12);
                gl.drawArrays(gl.TRIANGLES,0,entry.n);
            };
            gl.uniform1f(this.u.opacity,1);meshes.forEach(m=>draw(m,false));draw(dynamic,true);
            if(glass){gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false);gl.uniform1f(this.u.opacity,.14);draw(glass,false);gl.depthMask(true);gl.disable(gl.BLEND);}
            if(foreground?.tris.length){gl.clear(gl.DEPTH_BUFFER_BIT);gl.uniform1f(this.u.opacity,1);draw(foreground,true);}
        }else{
            this.image.data.fill(0);this.depth.fill(0);
            [...meshes,dynamic].forEach(m=>this.raster(m,camera,1,gain(m)));if(glass)this.raster(glass,camera,.14,gain(glass));
            if(foreground?.tris.length){this.depth.fill(0);this.raster(foreground,camera,1,gain(foreground));}
            this.ctx.putImageData(this.image,0,0);
        }
    }
    raster(mesh,camera,alpha=1,gain=[1,1,1]){
        const w=this.w,h=this.h,pixels=this.image.data,depth=this.depth;
        const project=p=>({x:(.5+p[0]*camera.sx/(2*p[2]))*w,y:(.5-p[1]*camera.sy/(2*p[2]))*h,inv:1/p[2]});
        for(const t of mesh.tris){
            const col=t.col.map((v,i)=>Math.min(255,Math.round(v*gain[i])));
            const a=[t.a,t.b,t.c].map(p=>camera.view(p));let clipped=[];
            // Clip near plane before division, otherwise huge or inverted triangles.
            for(let i=0;i<3;i++){
                const p=a[i],q=a[(i+1)%3],pin=p[2]>=camera.near,qin=q[2]>=camera.near;
                if(pin)clipped.push(p);
                if(pin!==qin){const k=(camera.near-p[2])/(q[2]-p[2]);clipped.push(p.map((v,j)=>v+(q[j]-v)*k));}
            }
            if(clipped.length<3)continue;
            clipped=clipped.map(project);
            for(let i=1;i<clipped.length-1;i++){
                const [a,b,c]=[clipped[0],clipped[i],clipped[i+1]];
                const d=(b.y-c.y)*(a.x-c.x)+(c.x-b.x)*(a.y-c.y);
                if(Math.abs(d)<1e-6)continue;
                const x0=Math.max(0,Math.floor(Math.min(a.x,b.x,c.x))),x1=Math.min(w-1,Math.ceil(Math.max(a.x,b.x,c.x)));
                const y0=Math.max(0,Math.floor(Math.min(a.y,b.y,c.y))),y1=Math.min(h-1,Math.ceil(Math.max(a.y,b.y,c.y)));
                for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
                    const u=((b.y-c.y)*(x+.5-c.x)+(c.x-b.x)*(y+.5-c.y))/d;
                    const v=((c.y-a.y)*(x+.5-c.x)+(a.x-c.x)*(y+.5-c.y))/d,q=1-u-v;
                    if(u<0||v<0||q<0)continue;
                    const inv=u*a.inv+v*b.inv+q*c.inv,k=y*w+x;
                    if(inv<=depth[k])continue;depth[k]=inv;
                    const o=k*4;if(alpha===1){pixels[o]=col[0];pixels[o+1]=col[1];pixels[o+2]=col[2];pixels[o+3]=255;}else{const old=pixels[o+3]/255,newA=alpha+old*(1-alpha);for(let c=0;c<3;c++)pixels[o+c]=Math.round((col[c]*alpha+pixels[o+c]*old*(1-alpha))/newA);pixels[o+3]=Math.round(newA*255);}
                }
            }
        }
    }
}
