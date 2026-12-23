import stage1 from "./stage1.js";
import stage2 from "./stage2.js";
import stage3 from "./stage3.js";
export const STAGES=[stage1,stage2,stage3];
export const STATIONS={
    stock:{name:"재고 상자",x:-4.3,z:-3.15,y:.94},
    fridge:{name:"음료 냉장고",x:3.5,z:-2.85,y:1.45},
    counter:{name:"계산대",x:4.15,z:1.65,y:1.52},
    lost:{name:"분실물 보관대",x:4.6,z:-1.12,y:1.17},
    window:{name:"창문 안내문",x:.1,z:-4.25,y:1.65},
    gift:{name:"선물 진열대",x:-4.6,z:3.6,y:1.15},
    snack:{name:"간식 진열대",x:-4.45,z:1.0,y:1.02}
};
export const obstaclesFor=stage=>[
    ...stage.shelves,
    {x:4.35,z:1.05,w:2.45,d:.83},
    {x:4.6,z:-1.45,w:1,d:.65},
    {x:3.7,z:-3.95,w:3.65,d:1.15},
    {x:-4.8,z:-3.8,w:1.3,d:.9},
    {x:-4.85,z:1,w:.7,d:1.1}
];
export function itemPoint(stage){
    return ({
        lost:{x:4.63,z:-1.38,y:1.18},
        stock:{x:-4.62,z:-3.72,y:.91},
        counter:{x:3.16,z:1.12,y:1.22}
    })[stage.itemLocation];
}

export function decoyPoint(stage){
    return stage.id===1?{x:3.16,z:1.12,y:1.22}:{x:4.63,z:-1.38,y:1.18};
}
export function decoyName(stage){return ["주황 봉투","보라색 쿠폰","빨간 봉투"][stage.id-1];}
