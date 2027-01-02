import assert from "node:assert/strict";
import fs from "node:fs";
import {Game} from "../js/game.js";
import {defaults,decode} from "../js/storage.js";
import {GameAudio,SOUND_NAMES} from "../js/audio.js";
import {milestone} from "../js/systems/timeline.js";
class MockAudio{
 constructor(src){this.src=src;this.paused=true;this.plays=0;this.currentTime=0;this.volume=1;}
 play(){this.plays++;this.paused=false;return Promise.resolve();}
 pause(){this.paused=true;}
}
const g=new Game(defaults());let hidden=false;
const sound=new GameAudio(g,MockAudio,()=>hidden);
sound.update();assert.equal(sound.music.plays,0);sound.effect("click");assert.equal(sound.clips.click.plays,0);
sound.unlock();assert.equal(sound.music.plays,1);assert.equal(sound.music.loop,true);assert.equal(sound.music.volume,.35);
sound.update();assert.equal(sound.music.plays,1);g.data.musicVolume=80;sound.update();assert.equal(sound.music.volume,.8);
g.data.musicEnabled=false;sound.update();assert(sound.music.paused);
sound.effect("click");assert.equal(sound.clips.click.plays,1);assert.equal(sound.clips.click.volume,.65);
g.data.effectsEnabled=false;sound.update();assert(sound.clips.click.paused);
g.emitSound("clue");sound.update();assert.equal(sound.clips.clue.plays,0);assert.equal(g.soundQueue.length,0);
g.data.effectsEnabled=true;g.data.effectsVolume=20;g.data.musicEnabled=true;sound.update();assert(!sound.music.paused);
g.start();milestone(g,"clue-witness","test");milestone(g,"clue-witness","test");sound.update();
assert.equal(sound.clips.clue.plays,1);assert.equal(sound.clips.clue.volume,.2);
milestone(g,"sale-guest","test");sound.update();assert.equal(sound.clips.register.plays,1);
g.finish();sound.update();assert.equal(sound.clips.failure.plays,1);g.finish();sound.update();assert.equal(sound.clips.failure.plays,1);
hidden=true;sound.update();assert(sound.music.paused&&sound.clips.failure.paused);hidden=false;sound.update();assert(!sound.music.paused);
const d=decode(JSON.stringify(g.data));assert.equal(d.effectsVolume,20);assert.equal(d.musicVolume,80);
assert.equal(decode('{"version":1,"musicVolume":-8,"effectsVolume":999}').musicVolume,0);
assert.equal(decode('{"version":1,"musicVolume":-8,"effectsVolume":999}').effectsVolume,100);
assert.equal(decode("{broken").musicVolume,35);
for(const file of ["night-loop",...SOUND_NAMES])assert(fs.statSync(new URL("../assets/audio/"+file+".mp3",import.meta.url)).size>1000);
assert(fs.statSync(new URL("../assets/title-art.png",import.meta.url)).size>100000);
console.log("PASS original audio assets, gesture gating, music repetition, independent volume/mute, milestone deduplication, visibility and storage recovery");
