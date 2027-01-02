// Source of truth shared by rendering, wayfinding, stock and customer AI.
// Units approximate metres; positive z is toward the entrance.
import {CLEANING_RACK,TRASH_BIN} from "../systems/cleaning.js?v=27";
export const BOUNDS={minX:-8.2,maxX:8.2,minZ:-6.15,maxZ:6.1};
export const ENTRANCE={x:1.25,z:5.95};
export const CASHIER={x:6.1,z:4.05};
export const QUEUE_POINTS=[{x:6.1,z:1.98},{x:6.1,z:.78},{x:6.1,z:-.42}];
export const STOCK_DOOR={x:-6.45,z:-2.12};

const shelf=(id,name,x,z,w,d,type)=>({id,name,x,z,w,d,type,height:1.42});
const cooler=(id,name,x,w,type)=>({id,name,x,z:-5.67,w,d:1.18,type,height:2.73});
const wall=(x,z,w,d)=>({x,z,w,d,height:3.08,type:"wall"});

export function layoutFor(s){
    // Keep three through-aisles clear, especially between the stockroom wall
    // and the leftmost gondola. Positions change by branch, not their clearances.
    const shift=(s.template??s.id)===2?.18:(s.template??s.id)===3?-.16:0;
    const lanes=[-2.14,.81,3.76];
    const shelves=[
        shelf("noodles","컵라면 · 즉석식품",lanes[0],-.75+shift,1.28,3.05,"noodles"),
        shelf("snacks","과자 · 초콜릿",lanes[1],-.75-shift,1.28,3.05,"snacks"),
        shelf("supplies","생활용품 · 위생",lanes[2],-.75+shift,1.28,2.95,"supplies"),
        shelf("gift",(s.template??s.id)===1?"우산꽂이 · 투명 우산":(s.template??s.id)===2?"손난로 · 계절상품":"생활 · 계절상품",-7.36,1.25,1.12,2.25,"gift"),
        shelf("bread","빵 · 디저트",-2.14,3.65,2.30,1.03,"bread")
    ];
    // Each branch has a different product placement, not just recoloured walls.
    if((s.template??s.id)===2){shelves[0].x=lanes[1];shelves[1].x=lanes[0];}
    if((s.template??s.id)===3){shelves[1].x=lanes[2];shelves[2].x=lanes[1];}
    if(s.id===4){shelves[0].z=-1.25;shelves[1].z=.15;shelves[2].z=-.1;}
    if(s.id===5){shelves[0].z=.0;shelves[1].z=-1.2;shelves[2].z=-.4;}
    if(s.id===6){shelves[0].z=-1.1;shelves[1].z=-.1;shelves[2].z=-.2;}
    const slots=[{x:-2.63,w:4.0},{x:1.55,w:3.55},{x:5.56,w:3.55}];
    const types=(s.template??s.id)===1?["food","drinks","coffee"]:(s.template??s.id)===2?["food","coffee","drinks"]:["coffee","drinks","food"];
    const coolers=types.map((type,n)=>cooler(type,({food:"도시락 · 샌드위치",drinks:"생수 · 탄산",coffee:s.drink+" · 카페"})[type],slots[n].x,slots[n].w,type));
    const coolerCollision=coolers.map(o=>({...o,z:o.z+.22,d:1.64}));
    const coffee=coolers.find(o=>o.id==="coffee"),snacks=shelves.find(o=>o.id==="snacks");
    const partitions=[wall(-7.81,-2.56,1.55,.16),wall(-5.03,-2.56,.40,.16),wall(-4.82,-4.55,.18,4.12)];
    const counter={id:"counter",x:6.1,z:3.02,w:3.35,d:1.04,height:1.58,type:"counter"};
    const lost={id:"lost",x:7.63,z:-.62,w:.97,d:.94,height:1.05,type:"lost"};
    const stock={id:"stock",x:-6.74,z:-5.45,w:2.30,d:1.13,height:1.46,type:"stock"};
    const stockSide={id:"stockSide",x:-7.83,z:(s.template??s.id)===2?-3.54:-3.98,w:.75,d:1.35,height:1.36,type:"stockSide"};
    const bench={id:"bench",x:-6.02,z:5.51,w:2.00,d:.82,height:.85,type:"bench"};
    const hot={id:"hot",x:-7.52,z:4.49,w:.96,d:1.46,height:1.23,type:"hot"};
    const water={id:"water",x:3.48,z:5.76,w:.57,d:.43,height:1.18,type:"water"};
    const restroom={id:"restroom",x:7.40,z:5.65,w:1.28,d:.72,height:2.32,type:"restroom"};
    const points={
        water:{name:"직원용 생수대",x:3.48,z:5.05,y:1.28,visualX:water.x,visualZ:water.z},
        restroom:{name:"직원 화장실",x:7.40,z:4.95,y:1.55,visualX:restroom.x,visualZ:restroom.z},
        stock:{name:s.drink+" 재고 상자",x:-6.65,z:-4.60,y:1.43},
        fridge:{name:s.drink+" 진열대",x:coffee.x,z:-4.33,y:1.68},
        counter:{name:"계산대",...CASHIER,y:1.56},
        lost:{name:"분실물 보관대",x:7.31,z:-.05,y:1.17},
        window:{name:"창문 안내문",x:-2.05,z:5.87,y:1.86},
        gift:(s.template??s.id)===3?{name:s.gift,x:-6.75,z:4.49,y:1.40}:{name:s.gift,x:-6.47,z:2.08,y:1.40},
        snack:{name:"과자 진열대",x:snacks.x+snacks.w/2+.24,z:snacks.z+.2,y:1.43}
    };
    const item={lost:{x:7.63,z:-.63,y:1.10,approach:{x:6.72,z:-.42}},stock:{x:stockSide.x,z:stockSide.z,y:1.38,approach:{x:-6.92,z:stockSide.z}},counter:{x:7.38,z:3.05,y:1.11,approach:{x:7.38,z:3.94}}}[s.itemLocation];
    const spread=s.itemLocation==="stock"?.36:.31;
    const documents=[-spread,0,spread,-spread/2,spread/2].map((offset,i)=>({...item,x:s.itemLocation==="counter"?item.x+offset:item.x+(i>2?.18:0),z:s.itemLocation==="counter"?item.z:item.z+offset}));
    return {bounds:BOUNDS,entrance:ENTRANCE,cashier:CASHIER,queue:QUEUE_POINTS,stockDoor:STOCK_DOOR,
        shelves,coolers,partitions,counter,lost,stock,stockSide,bench,hot,water,restroom,points,item,documents,
        guestWait:{x:-3.3,z:4.94},finderWait:{x:5.1,z:.57},customerSnack:{x:snacks.x+snacks.w/2+.26,z:snacks.z+.55},
        fixtures:[...shelves,...coolers,counter,lost,stock,stockSide,bench,hot,water,restroom,CLEANING_RACK,TRASH_BIN],
        obstacles:[...shelves,...coolerCollision,...partitions,counter,lost,stock,stockSide,bench,hot,water,restroom,CLEANING_RACK,TRASH_BIN],
        customerObstacles:[...shelves,...coolerCollision,...partitions,counter,lost,stock,stockSide,bench,hot,water,restroom,CLEANING_RACK,TRASH_BIN,
            {x:-6.44,z:-2.56,w:2.3,d:.20},{x:6.62,z:4.18,w:3.04,d:2.2}]};
}
