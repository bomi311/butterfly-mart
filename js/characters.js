import {characterHead} from "./character-head.js?v=28";
import {WORLD_SCALE} from "./street.js?v=28";
import {product} from "./store-art.js?v=28";
export function person(m,p,c,isPlayer=false){
    const x=p.x,z=p.z,face=p.face||0,hair=p.hair||"#59453f",bob=Math.abs(Math.sin(p.walk||p.pivot||0))*.04;
    const sy=Math.sin(face),cy=Math.cos(face),height=1.20,seated=p.state==="eating";
    const at=(a,y,b,rx,ry,rz,col)=>{
        m.sphere(x+(a*cy+b*sy)/WORLD_SCALE,(seated?y*height-.34:y*height)+bob,z+(-a*sy+b*cy)/WORLD_SCALE,rx*1.06/WORLD_SCALE,ry*height,rz*1.06/WORLD_SCALE,col);
    };
    const stride=Math.sin(p.walk||p.pivot||0)*(p.pivot&&!p.walk? .045:.075);
    if(seated){
        for(const a of [-.14,.14]){
            at(a,.40,.32,.115,.10,.16,"#344e4a");
            at(a,.53,.24,.105,.17,.105,"#68786c");
            at(a,.66,.13,.115,.105,.22,"#68786c");
        }
    }else{
        at(-.14,.15,.06+stride,.115,.12,.16,"#344e4a");
        at(.14,.15,.06-stride,.115,.12,.16,"#344e4a");
        at(-.13,.34,stride,.105,.18,.10,"#68786c");
        at(.13,.34,-stride,.105,.18,.10,"#68786c");
    }
    at(0,.64,0,.30,.33,.23,c);
    at(-.30,.63,0,.105,.22,.10,c);
    at(.30,.63,0,.105,.22,.10,c);
    at(-.31,.44,.02,.10,.10,.10,"#efc2a1");
    at(.31,.44,.02,.10,.10,.10,"#efc2a1");
    const headPoint=(a,y,b)=>[x+(a*cy+b*sy)/WORLD_SCALE,(seated?y*height-.34:y*height)+bob,z+(-a*sy+b*cy)/WORLD_SCALE];
    const headNormal=(a,y,b)=>[a*cy+b*sy,y,-a*sy+b*cy];
    characterHead(m,headPoint,headNormal,hair);
    if(isPlayer){
        at(0,.58,.18,.23,.22,.07,"#f0d9ae");
        at(-.145,.77,-.18,.045,.14,.045,"#f0d9ae");
        at(.145,.77,-.18,.045,.14,.045,"#f0d9ae");
        at(0,.50,-.21,.18,.045,.035,"#f0d9ae");
        at(0,.55,.25,.08,.045,.035,"#729e85");

    }
}

export function prop(m,kind,x,y,z,s){
    if(kind==="broom"||kind==="mop"){
        const mop=kind==="mop";
        m.cylinder(x,y+.22,z,.025,.025,1.10,mop?"#7b9aab":"#ae8759",8);
        m.box(x,y-.34,z,.30,.06,.16,mop?"#a8c5d2":"#9f7851");
        if(mop){for(let i=0;i<5;i++)m.box(x-.12+i*.06,y-.39,z,.052,.08,.22,"#d7e2e0");}
        else for(let i=0;i<7;i++)m.box(x-.13+i*.045,y-.42,z,.039,.19,.13,"#ccb16e");
    }else if(kind==="trash-bag"){
        m.sphere(x,y,z,.21,.24,.19,"#35404d",12,7);m.sphere(x,y+.27,z,.08,.09,.07,"#24323d",8,5);
    }else if(kind==="box"||kind==="delivery-box"){
        m.box(x,y,z,.55,.39,.43,(s.template??s.id)===2?"#8f5a3c":"#c39a67");m.box(x,y+.205,z,.55,.025,.09,"#f3d4a6");
        m.box(x,y,z+.219,.36,.18,.012,"#f0d9ac");m.box(x,y,z+.229,.16,.055,.009,kind==="delivery-box"?"#547b9c":["#9c6748","#86563d","#6c8b67"][(s.template??s.id)-1]);
    }else if((s.template??s.id)===2&&kind.startsWith("paper-")){
        m.box(x,y+.11,z,.26,.23,.24,"#f0d8ac");m.box(x,y+.233,z,.27,.045,.25,"#ffffe8");m.box(x,y+.259,z,.06,.015,.24,"#b68ea9");
    }else if(kind==="lost"||kind==="decoy"||kind.startsWith("paper-")){
        m.box(x,y,z,.25,.045,.23,["#7da9d5","#edc25e","#8dbf94"][(s.template??s.id)-1]);
        m.box(x,y+.028,z,.16,.013,.11,"#fff1cc");
    }else if(kind==="gift"&&(s.template??s.id)===1){
        // Folded transparent umbrella: long tip, folded pale canopy, hooked handle.
        m.cylinder(x,y,z,.014,.014,.79,"#495d70",8);
        m.cylinder(x,y-.13,z,.077,.019,.49,"#d2e5eb",10);
        m.cylinder(x,y+.105,z,.080,.078,.042,"#668aa8",10);
        m.box(x,y+.42,z,.033,.10,.033,"#32465b");
        m.box(x+.055,y+.475,z,.12,.032,.033,"#32465b");
        m.box(x+.105,y+.433,z,.033,.085,.033,"#32465b");
    }else if(kind==="gift"){
        m.box(x,y,z,.25,.21,.22,"#e4b587");m.box(x,y+.12,z,.23,.035,.20,"#f6e0b6");
    }else if(kind==="snack"||kind==="paidSnack")product(m,"snacks",x,y,z,"#e6ae83");
    else product(m,"coffee",x,y,z,"#b98d63");
}
export function shadow(m,x,z,rx=.34,rz=.23){
    m.sphere(x,.068,z,rx/WORLD_SCALE,.012,rz/WORLD_SCALE,"#b0b69e",12,3);
}

// A first-person view still shows the worker's sleeves, hands and carried item.
export function viewmodel(m,camera,g,stage){
    const swing=g.data.reduced||g.data.comfort?0:Math.sin(g.player.walk||0)*.035;
    const at=(x,y,z)=>camera.eye.map((v,i)=>v+(camera.right[i]*x+camera.up[i]*y+camera.forward[i]*z)/(i===1?1:WORLD_SCALE));
    for(const side of [-1,1]){
        const x=side*.52;
        const sleeve=at(x,-.56+side*swing,.80),cuff=at(x*.94,-.45+side*swing,.93),hand=at(x*.91,-.38+side*swing,1.01);
        m.sphere(...sleeve,.115/WORLD_SCALE,.18,.17/WORLD_SCALE,g.character?.color||"#80aa8b",10,6);
        m.sphere(...cuff,.10/WORLD_SCALE,.115,.12/WORLD_SCALE,g.character?.color||"#80aa8b",10,6);
        m.sphere(...hand,.09/WORLD_SCALE,.105,.10/WORLD_SCALE,"#efc2a1",10,6);
    }
    if((g.visit?.basket||g.run?.inventory.hand)&&!g.travelling){
        const item=at(.36,-.39,1.16);
        prop(m,g.visit?.basket||g.run.inventory.hand,...item,stage);
    }
}
