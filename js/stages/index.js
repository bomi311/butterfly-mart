import stage1 from "./stage1.js";
import stage2 from "./stage2.js";
import stage3 from "./stage3.js";

export const STAGES = [stage1, stage2, stage3];

export const STATIONS = {
    stock:   {name:"창고",x:-4.3,z:-3.15},
    counter: {name:"계산대",x:4.15,z:2.45},
    lost:    {name:"분실물 보관대",x:4.2,z:-1.25},
    window:  {name:"창문",x:.1,z:-3.9},
    gift:    {name:"상품 진열대",x:-4.3,z:3.6}
};

export const obstaclesFor = stage => [
    ...stage.shelves,
    {x:4.35,z:1.05,w:2.45,d:.83},
    {x:4.6,z:-1.45,w:1,d:.65},
    {x:3.7,z:-3.95,w:3.65,d:1.15},
    {x:-4.8,z:-3.8,w:1.3,d:.9}
];
