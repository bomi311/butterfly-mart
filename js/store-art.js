import {CLEANING_RACK,TRASH_BIN} from "./systems/cleaning.js?v=27";
import {Mesh} from "./mesh.js?v=27";
const colors=["#d88367","#e6b955","#729e86","#78aaca","#b99cc4","#e8ddc4"];
const coffeeColors=["#a86b43","#caa17a","#e6d2b4","#657f70"];
export function product(m,type,x,y,z,c,axis="z"){
    const label="#fff4dc";
    if(type==="coffee"){
        // A tapered reusable-looking cup, dark lid and contrasting band.
        m.cylinder(x,y,z,.099,.075,.30,c,10);m.cylinder(x,y+.165,z,.108,.104,.04,"#5a4840",10);
        m.cylinder(x,y-.02,z,.09,.084,.115,label,10);
    }else if(type==="can"){
        m.cylinder(x,y,z,.079,.079,.265,c,12);
        m.cylinder(x,y+.137,z,.075,.075,.016,"#c9d3d8",12);
        m.box(x+.018,y+.147,z,.036,.011,.062,"#8796a0");
        m.box(x,y-.012,z+.081,.108,.11,.013,label);
    }else if(type==="drinks"){
        m.cylinder(x,y-.01,z,.082,.082,.28,c,8);m.cylinder(x,y+.155,z,.048,.082,.05,c,8);m.cylinder(x,y+.19,z,.050,.050,.035,"#d9e9e2",8);
        m.cylinder(x,y-.025,z,.085,.085,.12,label,8);
    }else if(type==="food"){
        m.box(x,y-.08,z,.32,.12,.29,c);m.box(x,y-.008,z,.28,.028,.25,"#f4dfb3");
        m.box(x,y+.018,z,.22,.028,.08,"#718d75");
    }else if(type==="noodles"){
        m.cylinder(x,y,z,.13,.095,.23,c,10);m.cylinder(x,y+.127,z,.14,.14,.03,label,10);
        m.box(x,y,z+.115,.16,.07,.013,"#e5ca91");
    }else if(type==="bread"){
        m.box(x,y,z,.25,.24,.29,c);m.box(x,y+.10,z,.16,.065,.22,label);
    }else if(type==="supplies"){
        m.box(x,y,z,.16,.32,.18,c);m.box(x,y+.17,z,.14,.055,.15,"#f1eee4");
        m.box(x,y,z+.098,.12,.11,.014,label);
    }else{
        m.box(x,y,z,.20,.29,.15,c);
        m.box(x,y+.018,z+.081,.16,.10,.013,label);
    }
    // Label on both major facing sides of an aisle.
    if(axis==="x")m.box(x+.106,y,z,.013,.085,.12,label);
}
function board(m,x,z,w,d,height,c){
    m.box(x,height,z,w,.34,d,c);
    m.box(x,height+.17,z,w+.035,.04,d+.035,"#fff0cc");
}
function aisle(m,o,t){
    const {x,z,w,d,type}=o,longZ=d>w;
    m.box(x,.125,z,w,.23,d,"#c7b8a0");
    m.box(x,1.02,z,longZ?.12:w,1.8,longZ?d:.12,t.shelf);
    for(let k=0;k<3;k++){
        const y=.33+k*.53;
        m.box(x,y,z,w,.105,d,t.shelf);
        // Price rail and individual tags on each side.
        if(longZ){
            for(const side of [-1,1]){
                m.box(x+side*(w/2+.015),y+.055,z,.045,.073,d,"#e9d9b4");
                for(let j=0;j<Math.floor(d/.37);j++){
                    const a=z-d/2+.22+j*.37;
                    product(m,type,x+side*.35,y+.205,a,colors[(j+k+(side===1?1:0))%colors.length],"x");
                    m.box(x+side*(w/2+.045),y+.055,a,.018,.040,.14,"#fff6d8");
                }
            }
        }else{
            for(const side of [-1,1]){
                m.box(x,y+.055,z+side*(d/2+.01),w,.073,.04,"#e9d9b4");
                for(let j=0;j<Math.floor(w/.35);j++)product(m,type,x-w/2+.22+j*.35,y+.205,z+side*.25,colors[(j+k)%6]);
            }
        }
    }
    board(m,x,z,longZ?1.25:w,longZ?d:.9,1.86,t.trim);
}
function cabinet(m,o,t){
    const {x,z,w,d,type}=o;
    m.box(x,1.34,z,w,2.63,d,"#718b85");
    m.box(x,1.35,z+d/2+.005,w-.13,2.46,.045,"#d7e4d7");
    m.box(x,1.35,z+d/2+.065,w-.25,2.31,.08,"#a0b5aa");
    // Products and shelf supports sit in front of the refrigerated back.
    for(let k=0;k<4;k++){
        let y=.34+k*.55;
        m.box(x,y,z+.66,w-.22,.075,.31,"#ddddce");
        for(let j=0;j<Math.floor((w-.4)/.28);j++){
            // Dedicated coffee top-middle bay uses actual stock; other grades remain on display.
            if(type==="coffee"&&k===2&&j<6)continue;
            const a=x-w/2+.28+j*.28;
            product(m,type==="drinks"&&k>0?"can":type,a,y+.20,z+.70,type==="coffee"?coffeeColors[(j+k)%4]:colors[(j+k)%6]);
        }
        m.box(x,y+.045,z+.86,w-.23,.055,.045,"#ece5c7");
    }
    for(let j=0;j<=3;j++){
        m.box(x-w/2+j*w/3,1.34,z+.90,.075,2.46,.095,t.trim);
        if(j<3)m.box(x-w/2+j*w/3+.17,1.28,z+.98,.045,.34,.055,"#e9e9dd");
    }
    board(m,x,z+.55,w-.12,.23,2.67,type==="coffee"?"#a46a49":t.trim);
}
function boxPack(m,x,y,z,w=.65,h=.46,d=.52){
    m.box(x,y,z,w,h,d,"#bb9769");m.box(x,y+h/2+.012,z,w,.025,.14,"#e9cd9c");
    m.box(x,y+.025,z+d/2+.015,w*.55,h*.38,.016,"#f3e3bd");
}
function sidewalk(m){
    m.box(0,-.29,0,22,.34,17.7,"#456168");
    m.box(0,-.08,7.8,20,.12,1.86,"#98a39e");
    m.box(0,-.15,9.45,22,.09,2.3,"#2f444d");
    for(const x of [-8,-4,0,4,8])m.box(x,-.093,9.5,1.85,.012,.09,"#a7b6ac");
    for(const x of [-7.8,7.8]){
        m.box(x,.21,6.88,.72,.43,.72,"#ac9278");
        m.sphere(x,.73,6.88,.46,.48,.43,"#739780",12,7);
    }
}
function plant(m,x,z){
    m.box(x,.25,z,.56,.5,.56,"#b98968");
    m.sphere(x,.78,z,.41,.46,.37,"#78a074",12,7);
    m.sphere(x-.18,.86,z+.05,.25,.31,.26,"#91b389",12,7);
}
export function makeStore(s,l){
    const t=s.theme,base=new Mesh(),back=new Mesh(),left=new Mesh(),east=new Mesh(),front=new Mesh(),outside=new Mesh(),windows=new Mesh(),fixtures=[],signs=[];
    outside.lightMode="outdoor";windows.lightMode="windows";sidewalk(outside);
    base.box(0,-.065,0,17.25,.15,13.1,t.floor);
    for(let i=0;i<19;i++)for(let j=0;j<14;j++){
        const x=-8.10+i*.90,z=-5.99+j*.91;
        base.box(x,.028,z,.879,.023,.889,(i+j)%2?t.floor:"#ece8d8");
    }
    // Staff area floor has a visibly different anti-slip surface.
    base.box(-6.57,.043,-4.48,3.35,.025,3.78,"#bbc2b0");
    // All exterior walls have real doors / glazed display bays.
    back.box(0,1.60,-6.46,17.25,3.20,.18,t.wall);
    left.box(-8.56,1.60,0,.18,3.2,13.05,t.wall);
    east.box(8.56,1.60,0,.18,3.2,13.05,t.wall);
    for(const y of [.20,3.05]){
        back.box(0,y,-6.32,17.1,.13,.10,t.trim);
        left.box(-8.43,y,0,.10,.13,12.9,t.trim);
        east.box(8.43,y,0,.10,.13,12.9,t.trim);
    }
    // Right-side advertising and night windows.
    for(const z of [-2.5,2.18]){
        windows.box(8.42,1.8,z,.055,1.58,2.75,"#78a7c5");
        for(const k of [-1,1])east.box(8.38,1.8,z+k*1.39,.10,1.68,.10,t.trim);
        east.box(8.38,2.63,z,.10,.10,2.82,t.trim);east.box(8.38,.98,z,.10,.10,2.82,t.trim);
        for(let j=0;j<5;j++){const d=z-1.13+j*.53,h=.3+(j%3)*.15;
            east.box(8.385,1.03+h/2,d,.035,h,.38,"#243d4d");east.box(8.36,1.17,d,.016,.08,.07,"#ddc396");}
    }
    left.box(-8.42,1.86,2.2,.07,1.05,2.05,"#a8c2ac");
    left.box(-8.36,1.86,2.2,.045,.78,1.70,"#fff0cc");
    for(let k=0;k<5;k++)left.box(-8.33,2.1-k*.115,2.2,.025,.035,1.25,t.trim);
    const doorX=1.25,doorW=1.95;
    front.box(0,2.99,6.44,17.25,.42,.20,t.wall);
    for(const [x,w] of [[(-8.56+doorX-doorW/2)/2,doorX-doorW/2+8.56],[(8.56+doorX+doorW/2)/2,8.56-doorX-doorW/2]]){
        front.box(x,.38,6.44,w,.76,.18,t.wall);
        windows.box(x,1.77,6.44,w,2.04,.06,"#75a3c3");
        for(let j=0;j<=Math.ceil(w/1.8);j++)front.box(x-w/2+j*w/Math.ceil(w/1.8),1.77,6.38,.075,2.1,.08,t.trim);
        front.box(x,.80,6.37,w,.075,.08,t.trim);
        front.box(x,2.81,6.38,w,.08,.12,t.trim);
    }
    for(const x of [doorX-doorW/2,doorX+doorW/2])base.box(x,1.35,6.35,.10,2.7,.14,t.trim);
    base.box(doorX,2.75,6.35,doorW+.1,.13,.23,t.trim);
    base.box(doorX,.061,5.83,1.95,.03,1.0,t.trim);
    for(let j=0;j<7;j++)base.box(doorX-.78+j*.25,.082,5.83,.055,.01,.82,"#b8c9b5");
    // Printed notice on the inside of the window.
    front.box(-2.05,1.85,6.30,1.12,1.05,.07,"#f9efce");
    front.box(-2.05,2.28,6.25,1.04,.15,.025,t.trim);
    for(let k=0;k<4;k++)front.box(-2.05,2.04-k*.13,6.25,.49,.035,.018,"#749184");
    signs.push({id:"sign-notice",text:(s.template??s.id)===3?"창문 · 셔틀 안내판":"창문 · 매장 안내문",x:-2.05,y:2.14,z:6.24,type:"notice",target:"window"});
    for(const o of l.partitions){
        const mesh=new Mesh();mesh.box(o.x,o.height/2,o.z,o.w,o.height,o.d,t.wall);
        mesh.box(o.x,.18,o.z,o.w+.03,.19,o.d+.03,t.trim);
        fixtures.push({...o,mesh});
    }
    base.box(-6.44,2.86,-2.56,2.54,.35,.28,t.trim);
    signs.push({id:"sign-stock",text:"창고 입구 · "+s.drink+" 재고",x:-6.44,y:2.86,z:-2.37,type:"stock",target:"stock",wayfinding:true});
    // Fixtures share exact coordinates with the collision and AI layout.
    for(const o of l.shelves){
        const mesh=new Mesh();
        if(o.id==="gift"&&(s.template??s.id)===1){
            // Open metal umbrella rack; the usable umbrella is drawn separately.
            mesh.box(o.x,.12,o.z,.88,.18,1.90,"#374b64");
            for(const dz of [-.88,.88])for(const dx of [-.40,.40])mesh.box(o.x+dx,.53,o.z+dz,.045,.78,.045,"#bac7d0");
            for(const h of [.35,.85]){for(const dx of [-.40,.40])mesh.box(o.x+dx,h,o.z,.045,.045,1.80,"#bac7d0");for(const dz of [-.88,.88])mesh.box(o.x,h,o.z+dz,.85,.045,.045,"#bac7d0");}
            // Upright empty slots visibly separate the umbrella from shelving.
            for(const dz of [-.54,-.10,.34])mesh.box(o.x,.85,o.z+dz,.85,.035,.035,"#bac7d0");
        }else aisle(mesh,o,t);
        for(const tri of mesh.tris){tri.a=[tri.a[0],tri.a[1]*.73,tri.a[2]];tri.b=[tri.b[0],tri.b[1]*.73,tri.b[2]];tri.c=[tri.c[0],tri.c[1]*.73,tri.c[2]];}fixtures.push({...o,mesh});
        signs.push({id:"sign-"+o.id,text:o.name,x:o.x,y:1.58,z:o.z,type:"aisle",fixture:o.id,target:o.id==="snacks"?"snack":o.id==="gift"&&(s.template??s.id)!==3?"gift":null});
    }
    for(const o of l.coolers){
        const mesh=new Mesh();cabinet(mesh,o,t);fixtures.push({...o,mesh});
        signs.push({id:"sign-"+o.id,text:o.name,x:o.x,y:2.67,z:o.z+.86,type:o.type,fixture:o.id,target:o.id==="coffee"?"fridge":null});
    }
    const add=(o,fn)=>{const mesh=new Mesh();fn(mesh,o);fixtures.push({...o,mesh});};
    add(l.counter,(m,o)=>{
        // Retail POS station: inset kick plate, laminate panels, payment
        // terminal, screen, barcode scanner, receipt printer and impulse rack.
        m.box(o.x,.10,o.z,o.w-.08,.18,o.d-.06,"#273444");
        m.box(o.x,.54,o.z,o.w,.82,o.d,"#d9d9d3");
        m.box(o.x,.56,o.z-.536,o.w-.08,.54,.045,t.trim);
        for(const dx of [-1.06,0,1.06])m.box(o.x+dx,.55,o.z+.535,.028,.69,.018,"#abb7be");
        m.box(o.x,1.01,o.z,o.w+.12,.13,o.d+.10,"#343e4a");
        m.box(o.x,1.083,o.z,o.w+.11,.025,o.d+.093,"#f5f2e9");
        // Cash register faces the employee; an outward customer display is separate.
        m.box(o.x-.30,1.17,o.z+.14,.68,.15,.40,"#344052");
        m.box(o.x-.30,1.285,o.z+.14,.11,.145,.12,"#596674");
        m.box(o.x-.30,1.48,o.z+.10,.71,.40,.08,"#222b39");
        m.box(o.x-.30,1.48,o.z+.147,.65,.34,.016,"#98d0e0");
        for(let k=0;k<4;k++)m.box(o.x-.44,1.59-k*.066,o.z+.159,.27,.025,.007,"#f5f9ef");
        m.box(o.x-.14,1.38,o.z+.159,.20,.11,.007,"#527d99");
        m.box(o.x-.30,1.27,o.z-.30,.34,.11,.10,"#28364a");
        m.box(o.x-.30,1.27,o.z-.355,.29,.065,.009,"#a9d7bd");
        // Integrated scanner glass and red scan line; card terminal on customer side.
        m.box(o.x-1.03,1.103,o.z,.53,.035,.39,"#344658");
        m.box(o.x-1.03,1.126,o.z,.43,.012,.29,"#889da9");
        m.box(o.x-1.03,1.135,o.z,.39,.008,.019,"#d6655b");
        m.box(o.x+.43,1.16,o.z-.30,.23,.13,.34,"#354052");
        m.box(o.x+.43,1.231,o.z-.36,.17,.016,.125,"#9fd8cb");
        for(let r=0;r<3;r++)for(let j=0;j<3;j++)m.box(o.x+.37+j*.06,1.232,o.z-.24+r*.045,.035,.018,.026,j===2?"#77a88b":"#c3c9cb");
        m.box(o.x+.58,1.18,o.z+.24,.32,.17,.30,"#d8e2e5");
        m.box(o.x+.58,1.274,o.z+.24,.20,.014,.075,"#263544");
        m.box(o.x+.58,1.30,o.z+.24,.17,.05,.08,"#fff5df");
        m.box(o.x+1.19,1.15,o.z-.20,.70,.10,.43,"#626f80");
        // Counter-side food warmer: different hot foods by store.
        const hotType=(s.template??s.id);
        m.box(o.x+1.15,1.15,o.z+.19,.77,.12,.43,"#525c69");
        for(const dx of [-.34,.34])for(const dz of [-.18,.18])m.box(o.x+1.15+dx,1.38,o.z+.19+dz,.035,.42,.035,"#8b969d");
        m.box(o.x+1.15,1.60,o.z+.19,.77,.07,.43,"#283c52");
        m.box(o.x+1.15,1.31,o.z+.19,.66,.027,.34,"#cdd1d3");
        for(let j=0;j<3;j++){
            const xx=o.x+.92+j*.22;
            if(hotType===1)m.sphere(xx,1.39,o.z+.19,.085,.067,.13,"#d59948",10,7);
            else if(hotType===2)m.box(xx,1.38,o.z+.19,.17,.11,.17,"#d9ad87");
            else m.sphere(xx,1.40,o.z+.19,.09,.08,.09,"#f1e6cc",10,7);
        }

        for(let k=0;k<4;k++){m.box(o.x+.94+k*.15,1.28,o.z-.20,.13,.20,.21,colors[k]);m.box(o.x+.94+k*.15,1.30,o.z-.087,.09,.075,.012,"#fff5e0");}
        m.box(o.x+1.19,1.33,o.z-.43,.70,.045,.035,"#b5c4ce");
    });
    signs.push({id:"sign-counter",text:"계산대  /  CHECK OUT",x:l.counter.x,y:2.33,z:l.counter.z,type:"counter",fixture:"counter",target:"counter"});
    signs.push({id:"sign-warm-food",text:["즉석 튀김","베이커리 · 디저트","호빵 · 찐빵"][(s.template??s.id)-1],x:l.counter.x+1.15,y:1.77,z:l.counter.z+.19,type:"aisle",fixture:"counter"});
    if((s.template??s.id)===3)signs.push({id:"sign-hours",text:"공식 배차표",x:l.item.x,y:1.64,z:l.item.z,type:"notice",fixture:"counter",target:"evidence"});
    // Hanging cashier sign and taped queue markings.
    base.box(l.counter.x,2.35,l.counter.z,1.88,.32,.18,t.trim);
    for(const {x,z} of l.queue){
        base.box(x,.064,z,1.05,.018,.045,"#e5b65f");
        base.box(x-.53,.064,z-.23,.045,.018,.49,"#e5b65f");
        base.box(x+.53,.064,z-.23,.045,.018,.49,"#e5b65f");
    }
    add(l.lost,(m,o)=>{
        m.box(o.x,.49,o.z,o.w,.89,o.d,"#ad987a");m.box(o.x,.99,o.z,o.w+.10,.13,o.d+.10,"#e5d1ac");
        m.box(o.x,1.09,o.z,.82,.07,.60,"#91ad9a");
    });
    signs.push({id:"sign-lost",text:(s.template??s.id)===1?"분실물 보관대":"일반 분실물 보관대",x:l.lost.x,y:1.55,z:l.lost.z,type:"aisle",target:"lost",fixture:"lost"});
    add(l.stock,(m,o)=>{
        m.box(o.x,.56,o.z,o.w,1.0,o.d,"#998a70");m.box(o.x,1.10,o.z,o.w,.13,o.d,"#d3b386");
        // The four grabbable cartons are drawn dynamically from the inventory.
    });
    signs.push({id:"sign-stock-box",text:s.drink+" 재고 상자 · 집기",x:l.stock.x,y:1.88,z:l.stock.z+.35,type:"stock-box",fixture:"stock",target:"stock"});
    add(l.stockSide,(m,o)=>{
        if((s.template??s.id)===2){
            // Dedicated reserved-order cabinet. Clearly separate from cocoa restock cartons.
            m.box(o.x,.63,o.z,.70,1.26,1.30,"#acb6c9");
            m.box(o.x+.36,.65,o.z,.035,1.0,1.18,"#d9dce7");
            m.box(o.x,1.31,o.z,.77,.13,1.40,"#f1e8d8");
            m.box(o.x+.38,1.30,o.z,.035,.10,1.40,"#b592c6");
            m.box(o.x+.39,.78,o.z,.05,.06,.24,"#7788a1");
        }else{boxPack(m,o.x,.28,o.z,.70,.54,1.25);boxPack(m,o.x,.81,o.z,.70,.5,1.14);}
    });
    if((s.template??s.id)===2)signs.push({id:"sign-reserved",text:s.item+" 보관대",x:l.stockSide.x,y:1.92,z:l.stockSide.z,type:"aisle",fixture:"stockSide",target:"evidence"});
    if((s.template??s.id)!==2)signs.push({id:"sign-supplies",text:"비품 · 업무 대상 아님",x:l.stockSide.x,y:1.92,z:l.stockSide.z,type:"aisle",fixture:"stockSide"});
    // Real stainless waste bin with open dark slot and foot pedal.
    if(true){
      const b=TRASH_BIN;const m=new Mesh();
      m.box(b.x,.40,b.z,b.w,.78,b.d,"#657586");
      m.box(b.x,.78,b.z,b.w+.025,.075,b.d+.025,"#a5b7c0");
      m.box(b.x,.824,b.z,.35,.017,.28,"#293b44");
      m.box(b.x,.075,b.z-.265,.16,.034,.11,"#9eaeb6");
      m.box(b.x,.48,b.z-.24,.19,.15,.016,"#638f78");
      fixtures.push({...b,mesh:m});
      const a=CLEANING_RACK,holder=new Mesh();
      holder.box(a.x,.14,a.z,.42,.24,.88,"#73808c");
      holder.box(a.x,.90,a.z,.06,.10,.90,"#61738b");
      fixtures.push({...a,mesh:holder});
      signs.push({id:"sign-trash-bin",target:"trash-bin",text:"쓰레기통",x:b.x,y:1.12,z:b.z-.25,type:"aisle",fixture:"trash-bin"});
    }
    add(l.water,(m,o)=>{
        m.box(o.x,.48,o.z,.51,.89,.39,"#dbe8ec");m.box(o.x,.93,o.z,.56,.10,.45,"#627c96");
        m.cylinder(o.x,1.16,o.z,.18,.18,.43,"#80b8d1",12);m.cylinder(o.x,1.40,o.z,.095,.095,.08,"#c4e4f0",12);
        m.box(o.x,.70,o.z-.227,.31,.30,.016,"#273e56");m.box(o.x,.79,o.z-.25,.10,.035,.055,"#a8bfc7");m.box(o.x,.55,o.z-.29,.30,.055,.16,"#c6d6df");
    });
    signs.push({id:"sign-water",text:"직원용 생수대",x:l.water.x,y:1.63,z:l.water.z-.23,type:"aisle",target:"water",fixture:"water"});
    add(l.restroom,(m,o)=>{
        m.box(o.x,1.16,o.z,o.w,2.32,o.d,"#b6c2ca");
        m.box(o.x,1.08,o.z-.37,1.03,2.12,.045,"#d0e1e4");
        m.box(o.x+.39,1.07,o.z-.41,.095,.047,.06,"#53687c");
        m.box(o.x,1.75,o.z-.40,.30,.24,.025,"#405974");
        m.box(o.x,1.75,o.z-.423,.10,.10,.01,"#edf7f8");
    });
    signs.push({id:"sign-restroom",text:"직원 화장실",x:l.restroom.x,y:2.24,z:l.restroom.z-.40,type:"aisle",target:"restroom",fixture:"restroom"});
    add(l.bench,(m,o)=>{m.box(o.x,.39,o.z,o.w,.21,o.d,"#9f896e");m.box(o.x,.73,o.z+.34,o.w,.48,.13,"#a4bda3");for(const x of [o.x-.75,o.x+.75])m.box(x,.14,o.z,.14,.28,.65,t.trim);});
    add(l.hot,(m,o)=>{m.box(o.x,.55,o.z,o.w,1.08,o.d,t.shelf);m.box(o.x,1.09,o.z,o.w+.07,.11,o.d+.06,"#e9d4ac");
        m.box(o.x,1.55,o.z+.28,.74,.84,.60,"#687b78");m.box(o.x+.02,1.55,o.z-.045,.53,.35,.035,"#d4e2c8");m.box(o.x,1.17,o.z-.23,.55,.07,.34,"#435b57");});
    signs.push({id:"sign-hot",text:(s.template??s.id)===3?"온수 · 따뜻한 차 집기":"온수 · 핫커피 · 차",x:l.hot.x,y:2.03,z:l.hot.z,type:"aisle",fixture:"hot",target:(s.template??s.id)===3?"gift":null});
    signs.push({id:"sign-door",text:"출입구",x:doorX,y:2.77,z:6.19,type:"door"});
    // Solid ceiling underside and seams; camera stays below the ceiling.
    base.quad([-8.55,3.23,-6.45],[8.55,3.23,-6.45],[8.55,3.23,6.45],[-8.55,3.23,6.45],[0,-1,0],"#eee8d5");
    for(let x=-7.2;x<8.5;x+=1.8)base.box(x,3.215,0,.018,.018,12.85,"#c8c9b7");
    for(let z=-5.4;z<6.4;z+=1.8)base.box(0,3.215,z,17.03,.018,.018,"#c8c9b7");
    // Ceiling rails / lights make this read as an indoor shop.
    for(const z of [-3.4,.8,4.7])for(const x of [-4.3,.1,4.4]){
        base.box(x,3.12,z,2.50,.10,.32,"#c4c4ae");base.box(x,3.045,z,2.32,.07,.23,"#fff0c8");
    }
    plant(base,-8.02,5.65);plant(base,8.05,5.73);
    return {base,back,left,east,front,outside,windows,fixtures,signs};
}
