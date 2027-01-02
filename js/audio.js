/* All assets are original, local MP3s. Browser playback starts on a real gesture. */
export const SOUND_NAMES=["click","register","pickup","clue","success","failure","door","footstep","paper","street"];
const GAINS={footstep:.27,door:.70,paper:.65,pickup:.72,street:.62};
export class GameAudio{
 constructor(game,AudioClass=globalThis.Audio,hidden=()=>globalThis.document?.hidden===true){
  this.game=game;this.hidden=hidden;this.unlocked=false;this.wanted=false;
  this.music=new AudioClass("./assets/audio/night-loop.mp3");this.music.loop=true;this.music.preload="auto";
  this.clips=Object.fromEntries(SOUND_NAMES.map(name=>{const clip=new AudioClass("./assets/audio/"+name+".mp3");clip.preload="auto";return [name,clip];}));
 }
 unlock(){this.unlocked=true;this.update();}
 play(clip){try{clip.play()?.catch(()=>{});}catch{}}
 effect(name){
  if(!this.unlocked||this.hidden()||!this.game.data.effectsEnabled||!this.game.data.effectsVolume)return;
  const clip=this.clips[name];if(!clip)return;
  clip.volume=this.game.data.effectsVolume/100*(GAINS[name]??1);
  try{clip.currentTime=0;}catch{}
  this.play(clip);
 }
 update(){
  const d=this.game.data,hidden=this.hidden();
  const wanted=this.unlocked&&!hidden&&d.musicEnabled&&d.musicVolume>0;
  this.music.volume=d.musicVolume/100;
  if(wanted&&!this.wanted)this.play(this.music);
  else if(!wanted&&this.wanted)this.music.pause();
  this.wanted=wanted;
  for(const [name,clip] of Object.entries(this.clips)){
   clip.volume=d.effectsVolume/100*(GAINS[name]??1);
   if((hidden||!d.effectsEnabled||!d.effectsVolume)&&!clip.paused){clip.pause();try{clip.currentTime=0;}catch{}}
  }
  // Never play saved/stale sounds after muting or a hidden tab.
  for(const name of this.game.soundQueue.splice(0))this.effect(name);
 }
}
