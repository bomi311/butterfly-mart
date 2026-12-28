// Keep a label through short-lived visibility errors instead of snapping it on
// and off every frame. Only a genuinely removed/behind-camera label resets it.
export const LABEL_SHOW=.20,LABEL_HIDE=.42;
export function labelVisible(state,wanted,dt,hardHide=false){
    if(hardHide){state.visible=false;state.pending=0;return false;}
    if(state.visible===undefined){state.visible=wanted;state.pending=0;return wanted;}
    if(wanted===state.visible){state.pending=0;return state.visible;}
    state.pending=(state.pending||0)+Math.max(0,Math.min(.15,dt));
    if(state.pending>=(wanted?LABEL_SHOW:LABEL_HIDE)){state.visible=wanted;state.pending=0;}
    return state.visible;
}
