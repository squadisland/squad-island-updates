'use strict';
// Web browsers can restrict orientation lock to a fullscreen user gesture.
// The visual gate guarantees landscape-only play even when the OS refuses the lock.
let introStarted=false,introDone=false,portraitNow=false;
const intro=$('intro'),orientationGate=$('orientationGate');
function syncStartup(){
 portraitNow=save.platform==='mobile'&&innerHeight>innerWidth&&!$('modal').classList.contains('rewardEntry');
 show('orientationGate',portraitNow);
 if(portraitNow&&state==='game'&&!paused)pause();
 if(!portraitNow&&!introStarted){
  introStarted=true;intro.classList.add('intro-active');
  setTimeout(()=>{introDone=true;show('intro',false);syncStartup()},2750);
 }
 show('platformGate',introDone&&!save.platform);
 const blocked=portraitNow||!introDone||!save.platform;
 const onlineOverlayOpen=!$('coopPanel').hidden||!$('socialPanel').hidden;
 for(const id of ['menu','hud','armoryScreen','heroScreen','modal','coopPanel','socialPanel']){
  $(id).inert=blocked||(id==='menu'&&onlineOverlayOpen)
 }
}
async function requestLandscape(fullscreen=false){
 if(fullscreen){
  try{if(!document.fullscreenElement&&document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen()}catch(_){}
 }
 try{if(screen.orientation?.lock)await screen.orientation.lock('landscape')}catch(_){}
 syncStartup();
}
$('landscapeFull').onclick=()=>requestLandscape(true);
if(!document.documentElement.requestFullscreen&&!screen.orientation?.lock)show('landscapeFull',false);
window.addEventListener('resize',syncStartup);
screen.orientation?.addEventListener?.('change',syncStartup);
$('chooseMobile').onclick=()=>{setPlatform('mobile');requestLandscape()};$('choosePC').onclick=()=>setPlatform('pc');
 document.documentElement.classList.toggle('pcMode',save.platform==='pc');syncStartup();if(save.platform==='mobile')requestLandscape();
