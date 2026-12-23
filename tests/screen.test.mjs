import assert from "node:assert/strict";
import fs from "node:fs";
import {Game} from "../js/game.js";
import {defaults} from "../js/storage.js";
import {Renderer} from "../js/renderer.js";
import {UI} from "../js/ui.js";
class Element{
    constructor(){this.style={};this.dataset={};this.classList={toggle(){},remove(){},add(){}};this.children=[];}
    append(...e){this.children.push(...e);}
    replaceChildren(...e){this.children=e;}
    remove(){}
    addEventListener(){}
    showModal(){this.open=true;}
    close(){this.open=false;}
}
const html=fs.readFileSync(new URL("../index.html",import.meta.url),"utf8");
const ids=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new Element()]));
globalThis.document={getElementById:id=>ids.get(id),createElement:()=>new Element(),body:new Element()};
globalThis.ResizeObserver=class{observe(){}};
let pixels;
const ctx={createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),putImageData:img=>{pixels=img;}};
const canvas=ids.get("world");canvas.getContext=kind=>kind==="2d"?ctx:null;
let size={width:1310,height:502};
canvas.parentElement={getBoundingClientRect:()=>size};
const game=new Game(defaults()),ui=new UI(game),renderer=new Renderer(canvas,ids.get("world-labels"),game);
game.start();for(let i=0;i<9*30;i++)game.tick(1/30);
renderer.draw();ui.render();assert.equal(ids.get("subtitle").hidden,false);
assert(pixels.data.some((v,i)=>i%4===3&&v===255));
size={width:1650,height:800};renderer.resize();renderer.draw();ui.render();
game.rotate(Math.PI/2);renderer.draw();game.pause();ui.render();assert.equal(ids.get("overlay").hidden,false);
game.switchStage(2);renderer.draw();ui.render();assert.equal(ids.get("store-name").textContent,"새벽상점");
console.log("PASS mock DOM, automatic dialogue, canvas fallback, two viewport sizes, pause, stage switch (not real browser)");
