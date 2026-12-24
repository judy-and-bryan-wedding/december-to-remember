const song=document.getElementById('song');
const player=document.getElementById('music-player');
const music=document.getElementById('music');
const musicPanel=document.getElementById('music-panel');
const musicToggle=document.getElementById('music-toggle');
const musicEntry=document.getElementById('enter-with-music');
let fadeFrame=0;
let playerOpen=false;
let introTimer=0;
let scratchContext=null;

const mediaSession='mediaSession' in navigator&&'MediaMetadata' in window?navigator.mediaSession:null;

function setMediaAction(action,handler){
  if(!mediaSession)return;
  try{mediaSession.setActionHandler(action,handler);}catch{}
}

function syncLockScreen(){
  if(!mediaSession)return;
  mediaSession.playbackState=song.paused?'paused':'playing';
  if(!Number.isFinite(song.duration)||song.duration<=0)return;
  try{
    mediaSession.setPositionState({
      duration:song.duration,
      playbackRate:song.playbackRate,
      position:Math.min(song.currentTime,song.duration)
    });
  }catch{}
}

function seekBy(seconds){
  if(!Number.isFinite(song.duration))return;
  song.currentTime=Math.max(0,Math.min(song.duration,song.currentTime+seconds));
  syncLockScreen();
}

if(mediaSession){
  mediaSession.metadata=new MediaMetadata({
    title:'Judylyn & Bryan Wedding Theme Song',
    artist:'Libu-Libong Buwan (Uuwian) · Kyle Raphael',
    album:'Judylyn & Bryan · December 27, 2026',
    artwork:[{
      src:new URL('assets/soundtrack-wedding.jpg',document.baseURI).href,
      sizes:'484x463',
      type:'image/jpeg'
    }]
  });
  setMediaAction('play',()=>playMusic());
  setMediaAction('pause',pauseMusic);
  setMediaAction('seekbackward',details=>seekBy(-(details.seekOffset||10)));
  setMediaAction('seekforward',details=>seekBy(details.seekOffset||10));
  setMediaAction('seekto',details=>{
    if(details.seekTime==null||!Number.isFinite(song.duration))return;
    const time=Math.max(0,Math.min(song.duration,details.seekTime));
    if(details.fastSeek&&'fastSeek' in song)song.fastSeek(time);
    else song.currentTime=time;
    syncLockScreen();
  });
}

const petalShapes=[
  'M20 62C12 52 2 40 3 22C4 10 10 4 15 5C18 5.5 19.5 9 20 12C20.5 9 22 5.5 25 5C30 4 36 10 37 22C38 40 28 52 20 62Z',
  'M18 62C10 52 2 38 6 22C9 10 16 4 21 6C26 8 25 15 22 21C28 14 34 14 36 20C39 31 31 46 18 62Z',
  'M20 62C11 53 1 42 4 24C6 12 12 5 17 7C20 8 20 12 20 16C20 12 20 8 24 7C31 5 36 13 36 24C39 42 29 53 20 62Z',
  'M23 62C13 54 5 46 4 30C3 18 8 8 14 7C19 6 21 11 21 17C24 11 29 8 33 11C38 16 35 31 31 40C28 49 25 56 23 62Z'
];

const petalFolds=[
  'M20 61C25 49 33 38 36 24C38 13 32 6 26 5C22 5 20.5 9 20 13C23 27 25 44 20 61Z',
  'M18 61C25 52 32 42 36 26C38 18 33 13 28 14C25 15 23 18 22 21C25 34 24 49 18 61Z',
  'M20 61C26 52 34 41 36 27C38 15 31 6 25 7C21 8 20 12 20 16C23 29 25 46 20 61Z',
  'M23 61C28 51 33 40 35 28C37 18 33 11 29 10C25 10 22 14 21 17C25 29 28 44 23 61Z'
];

document.querySelectorAll('.petals b').forEach((petal,index)=>{
  const type=index%4;
  petal.querySelectorAll('svg').forEach(svg=>{
    const paths=svg.querySelectorAll(':scope > path');
    const face=paths[0];
    const gloss=paths[1];
    const ridge=paths[2];
    const fold=document.createElementNS('http://www.w3.org/2000/svg','path');

    face.classList.add('petal-face');
    face.setAttribute('d',petalShapes[type]);
    fold.classList.add('petal-fold');
    fold.setAttribute('d',petalFolds[type]);
    gloss.classList.add('petal-gloss');
    gloss.setAttribute('d','M8 25C9 15 14 8 19 7C16 13 12 20 8 25Z');
    ridge.classList.add('petal-ridge');
    ridge.setAttribute('d','M20 60C18 47 17 28 20 10');
    face.after(fold);
  });
});

function syncMusicButton(){
  const isPaused=song.paused;
  document.getElementById('music-status').textContent=isPaused?'Wedding theme song':'Now playing';
  player.classList.toggle('is-playing',!isPaused);
  musicToggle.setAttribute('aria-label',isPaused?'Play Libu-Libong Buwan (Uuwian)':'Pause Libu-Libong Buwan (Uuwian)');
  music.title=isPaused?'Open music player':'Libu-Libong Buwan (Uuwian) is playing';
  syncLockScreen();
}

function setPlayerOpen(open){
  if(!open){
    clearTimeout(introTimer);
    introTimer=0;
  }
  playerOpen=open;
  player.classList.toggle('is-open',open);
  music.setAttribute('aria-expanded',String(open));
  music.setAttribute('aria-label',open?'Close music player':'Open music player');
  musicPanel.setAttribute('aria-hidden',String(!open));
}

function playRecordScratch(){
  const AudioContextClass=window.AudioContext||window.webkitAudioContext;
  if(!AudioContextClass)return;

  try{
    scratchContext=scratchContext||new AudioContextClass();
    scratchContext.resume().catch(()=>{});

    const duration=.46;
    const sampleRate=scratchContext.sampleRate;
    const buffer=scratchContext.createBuffer(1,Math.ceil(sampleRate*duration),sampleRate);
    const samples=buffer.getChannelData(0);
    let lastNoise=0;

    for(let index=0;index<samples.length;index++){
      const progress=index/samples.length;
      const envelope=Math.sin(Math.PI*progress)*Math.pow(1-progress,.35);
      const noise=Math.random()*2-1;
      lastNoise=lastNoise*.18+noise*.82;
      const groove=Math.sin(2*Math.PI*(34-22*progress)*index/sampleRate);
      samples[index]=(lastNoise*.76+groove*.24)*envelope;
    }

    const source=scratchContext.createBufferSource();
    const filter=scratchContext.createBiquadFilter();
    const scratchGain=scratchContext.createGain();
    const now=scratchContext.currentTime;

    source.buffer=buffer;
    source.playbackRate.setValueAtTime(1.35,now);
    source.playbackRate.exponentialRampToValueAtTime(.42,now+duration);
    filter.type='bandpass';
    filter.frequency.setValueAtTime(2600,now);
    filter.frequency.exponentialRampToValueAtTime(650,now+duration);
    filter.Q.value=.7;
    scratchGain.gain.setValueAtTime(.0001,now);
    scratchGain.gain.exponentialRampToValueAtTime(.32,now+.018);
    scratchGain.gain.exponentialRampToValueAtTime(.0001,now+duration);
    source.connect(filter).connect(scratchGain).connect(scratchContext.destination);
    source.start(now);
    source.stop(now+duration+.02);
  }catch{}
}

function pauseMusic(){
  if(song.paused)return;
  cancelAnimationFrame(fadeFrame);
  playRecordScratch();
  song.pause();
}

async function playMusic(){
  if(!song.paused)return true;
  cancelAnimationFrame(fadeFrame);
  try{
    song.volume=0;
    await song.play();
    const started=performance.now();
    function fade(now){
      if(song.paused)return;
      const progress=Math.min(1,(now-started)/4000);
      song.volume=.65*progress;
      if(progress<1)fadeFrame=requestAnimationFrame(fade);
    }
    fadeFrame=requestAnimationFrame(fade);
  }catch{
    music.title='Tap to retry music playback';
  }
  syncMusicButton();
  return !song.paused;
}

musicEntry?.addEventListener('click',async()=>{
  musicEntry.disabled=true;
  setPlayerOpen(true);
  const playing=await playMusic();
  musicEntry.disabled=false;
  if(!playing)return;
  if(playerOpen){
    clearTimeout(introTimer);
    introTimer=setTimeout(()=>setPlayerOpen(false),5500);
  }
  document.getElementById('story').scrollIntoView({block:'start'});
});

music.addEventListener('click',()=>{
  music.classList.remove('is-shining');
  void music.offsetWidth;
  music.classList.add('is-shining');
  setPlayerOpen(!playerOpen);
});
music.addEventListener('animationend',event=>{
  if(event.animationName==='music-label-glow')music.classList.remove('is-shining');
});
musicToggle.addEventListener('click',()=>{
  if(song.paused)playMusic();
  else pauseMusic();
});
window.addEventListener('scroll',()=>{
  if(playerOpen&&!song.paused&&!introTimer)setPlayerOpen(false);
},{passive:true});
song.addEventListener('play',syncMusicButton);
song.addEventListener('pause',syncMusicButton);
song.addEventListener('loadedmetadata',syncLockScreen);
song.addEventListener('durationchange',syncLockScreen);
song.addEventListener('timeupdate',syncLockScreen);
setPlayerOpen(false);
syncMusicButton();
