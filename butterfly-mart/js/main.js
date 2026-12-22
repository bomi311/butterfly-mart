import {Game} from "./game.js";
import {Renderer} from "./renderer.js";
import {UI} from "./ui.js";

const game=new Game();
const canvas=document.getElementById("world");
const renderer=new Renderer(canvas,document.getElementById("world-labels"),game);
const ui=new UI(game);
const keys=new Set();
const movements=new Set(["w","a","s","d","arrowup","arrowleft","arrowdown","arrowright"]);

window.addEventListener("keydown",e=>{
    const k=e.key.toLowerCase();
    if(e.target.matches("input,select,textarea"))return;
    if(movements.has(k)||["e","n","escape"].includes(k)){
        // Dialog Escape uses native closing behavior.
        if(document.getElementById("modal").open&&k==="escape")return;
        e.preventDefault();
        if(e.repeat)return;
        if(k==="n"){ui.toggleNotes();return;}
        if(document.getElementById("modal").open)return;
        if(k==="escape"){game.phase==="paused"?game.resume():game.pause();return;}
        if(k==="e"){game.interact();return;}
        if(game.phase==="running")keys.add(k);
    }
});

window.addEventListener("keyup",e=>keys.delete(e.key.toLowerCase()));
window.addEventListener("blur",()=>{keys.clear();game.pause();});
document.addEventListener("visibilitychange",()=>{
    if(document.hidden){keys.clear();game.pause();}
});
canvas.addEventListener("pointerdown",e=>{
    if(game.phase!=="running")return;
    const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
    const p=renderer.pick(x,y);
    if(p)game.navigate(p.id);
    else {const q=renderer.ground(x,y);game.moveTo(q.x,q.z);}
});
document.getElementById("world-labels").addEventListener("click",e=>{
    const id=e.target.dataset.id;if(id&&id!=="player")game.navigate(id);
});

let previous=performance.now(),lastDraw=0,lastUI=0;
function frame(now){
    const dt=Math.min(.25,Math.max(0,(now-previous)/1000));previous=now;
    if(game.phase!=="running")keys.clear();
    game.tick(dt,keys);
    if(now-lastDraw>=40){renderer.draw();lastDraw=now;}
    if(now-lastUI>=100){ui.render();lastUI=now;}
    requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
