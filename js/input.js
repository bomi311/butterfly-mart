import {MOVEMENT_KEYS,handleKey} from "./controls.js?v=7.1";
export class InputController{
    constructor(game,ui,renderer){
        this.game=game;this.ui=ui;this.renderer=renderer;this.keys=new Set();this.serial=game.serial;
        const canvas=renderer.canvas;let drag=null;
        window.addEventListener("keydown",e=>{
            const k=e.key.toLowerCase(),modal=document.getElementById("modal");
            if(e.target.matches?.("input,select,textarea")&&k!=="escape")return;
            const accepted=handleKey(game,ui,k,{modalOpen:modal.open,modalType:ui.modalType,repeated:e.repeat});
            if(!accepted)return;
            e.preventDefault();
            if(!e.repeat&&MOVEMENT_KEYS.has(k)&&game.phase==="running"&&!modal.open)this.keys.add(k);
        });
        window.addEventListener("keyup",e=>this.keys.delete(e.key.toLowerCase()));
        const suspend=()=>{this.keys.clear();drag=null;game.pause();};
        window.addEventListener("blur",suspend);
        document.addEventListener("visibilitychange",()=>{if(document.hidden)suspend();});
        canvas.addEventListener("contextmenu",e=>e.preventDefault());
        canvas.addEventListener("pointerdown",e=>{
            if(game.phase!=="running")return;
            if(e.button===2){drag={x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);return;}
            if(e.button!==0)return;
            const b=canvas.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top,p=renderer.pick(x,y);
            if(p)game.navigate(p.id);
            else{const q=renderer.ground(x,y);if(q)game.moveTo(q.x,q.z);}
        });
        canvas.addEventListener("pointermove",e=>{if(drag){if(game.phase==="running")game.rotate(-(e.clientX-drag.x)*.008,-(e.clientY-drag.y)*.007);drag.x=e.clientX;drag.y=e.clientY;}});
        for(const event of ["pointerup","pointercancel","lostpointercapture"])canvas.addEventListener(event,()=>{drag=null;});
        document.getElementById("world-labels").addEventListener("click",e=>{
            const id=e.target.closest("[data-id]")?.dataset.id;if(id)game.navigate(id);
        });
    }
    update(){
        if(this.game.phase!=="running"||this.serial!==this.game.serial){this.keys.clear();this.serial=this.game.serial;}
        return this.keys;
    }
}
