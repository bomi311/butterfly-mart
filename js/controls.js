// One keyboard action map. No hidden competing Q/R camera keys.
export const CONTROLS=Object.freeze({interact:"e",inspect:"q",drop:"f",notes:"tab",pause:"escape",sprint:"shift",view:"v",phone:"p"});
export const MOVEMENT_KEYS=new Set(["w","a","s","d","arrowup","arrowleft","arrowdown","arrowright","pageup","pagedown",CONTROLS.sprint]);
export const CONTROL_KEYS=new Set([...MOVEMENT_KEYS,...Object.values(CONTROLS)]);
export function handleKey(game,ui,key,{modalOpen=false,modalType="",repeated=false}={}){
    if(["enter"," ","spacebar"].includes(key)){
        if(modalOpen)return false;
        if(repeated&&!["home","inspecting"].includes(game.phase))return true;
        if(!["ready","paused","success","failure","tutorialComplete"].includes(game.phase))return false;
        return ui.primaryAction?.()===true;
    }
    if(!CONTROL_KEYS.has(key))return false;
    if(game.storyMode&&key===CONTROLS.notes)return false;
    if(key===CONTROLS.phone&&!game.storyMode)return false;
    // Let native modal focus navigation work in settings and help.
    if(modalOpen&&modalType!=="notes"&&key==="tab")return false;
    if(repeated)return true;
    if(modalOpen){
        if(key===CONTROLS.notes&&modalType==="notes")ui.toggleNotes();
        if(key===CONTROLS.phone&&modalType==="phone")ui.togglePhone?.();
        return key!=="escape"; // native dialog Escape closes it
    }
    if(key===CONTROLS.notes){ui.toggleNotes();return true;}
    if(key===CONTROLS.phone){if(game.activeStory&&!game.tutorial&&!["home","inspecting"].includes(game.phase))ui.togglePhone?.();return true;}
    if(game.phase==="inspecting"){
        if(key===CONTROLS.pause||key===CONTROLS.inspect)game.closeInspection();
        else if(key===CONTROLS.interact)game.flipInspection();
        ui.render();return true;
    }
    if(key===CONTROLS.pause){game.phase==="paused"?game.resume():game.pause();return true;}
    if(!game.canMove)return true;
    if(key===CONTROLS.interact)game.interact();
    else if(key===CONTROLS.inspect)game.inspectHeld();
    else if(key===CONTROLS.drop)game.drop();
    else if(key===CONTROLS.view)game.toggleView();
    return true;
}
