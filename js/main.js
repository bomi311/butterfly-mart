import {Game} from "./game.js";
import {Renderer} from "./renderer.js";
import {UI} from "./ui.js";
const game=new Game();
const renderer=new Renderer(document.getElementById("world"),document.getElementById("world-labels"),game);
const canvas=renderer.canvas,ui=new UI(game),keys=new Set();
const movements=new Set(["w","a","s","d","arrowup","arrowleft","arrowdown","arrowright"]);
window.addEventListener("keydown",e=>{
    const k=e.key.toLowerCase();
    if(e.target.matches("input,select,textarea"))return;
    if(movements.has(k)||["e","f","i","q","r","n","m","escape"].includes(k)){
        if(document.getElementById("modal").open&&k==="escape")return;
        e.preventDefault();if(e.repeat)return;
        if(k==="n"){ui.toggleNotes();return;}
        if(k==="m"){ui.toggleMap();return;}
        if(document.getElementById("modal").open)return;
        if(game.phase==="inspecting"){
            if(k==="escape"||k==="i")game.closeInspection();
            if(k==="e")game.flipInspection();
            ui.render();return;
        }
        if(k==="i"){game.inspectHeld();return;}
        if(k==="escape"){game.phase==="paused"?game.resume():game.pause();return;}
        if(k==="e"){game.interact();return;}
        if(k==="f"){game.drop();return;}
        if(k==="q"){game.rotate(-Math.PI/4);return;}
        if(k==="r"){game.rotate(Math.PI/4);return;}
        if(game.phase==="running")keys.add(k);
    }
});
window.addEventListener("keyup",e=>keys.delete(e.key.toLowerCase()));
window.addEventListener("blur",()=>{keys.clear();game.pause();});
document.addEventListener("visibilitychange",()=>{if(document.hidden){keys.clear();game.pause();}});
let drag=null;
canvas.addEventListener("contextmenu",e=>e.preventDefault());
canvas.addEventListener("pointerdown",e=>{
    if(game.phase!=="running")return;
    if(e.button===2){drag={x:e.clientX};canvas.setPointerCapture(e.pointerId);return;}
    if(e.button!==0)return;
    const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    const p=renderer.pick(x,y);
    if(p)game.navigate(p.id);
    else{const q=renderer.ground(x,y);if(q)game.moveTo(q.x,q.z);}
});
canvas.addEventListener("pointermove",e=>{if(drag){game.rotate((e.clientX-drag.x)*.008);drag.x=e.clientX;}});
for(const event of ["pointerup","pointercancel","lostpointercapture"])canvas.addEventListener(event,()=>{drag=null;});
document.getElementById("world-labels").addEventListener("click",e=>{
    const id=e.target.closest("[data-id]")?.dataset.id;if(id)game.navigate(id);
});
let previous=performance.now(),lastDraw=0,lastUI=0,serial=game.serial;
function frame(now){
    const dt=Math.min(.25,Math.max(0,(now-previous)/1000));previous=now;
    if(game.phase!=="running"||serial!==game.serial){keys.clear();serial=game.serial;}
    game.tick(dt,keys);
    if(now-lastDraw>=(renderer.graphics.gl?33:65)){
        renderer.draw(Math.min(.15,(now-lastDraw)/1000));lastDraw=now;
    }
    if(now-lastUI>=100){ui.render();lastUI=now;}
    requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
