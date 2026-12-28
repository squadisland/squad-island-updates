'use strict';

(()=>{
 const PROFILE_KEY='squad-island-friends-web';
 const SOCIAL_WRITE_SPACING_MS=500;
 const FRIEND_CODE=/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{8}$/;
 const panel=$('socialPanel'),status=$('socialStatus');
 const local=(fr,en)=>save.lang==='en'?en:fr;
 const cleanName=value=>{
  if(typeof value!=='string')return '';
  const name=value.trim().replace(/\s+/gu,' ');
  const length=[...name].length;
  return length>=2&&length<=20&&/[\p{L}\p{N}]/u.test(name)&&/^[\p{L}\p{N} _.'-]+$/u.test(name)?name:''
 };
 let profile=null,socket=null,ready=false,contacts=[],remaining=0,pending=null;
 let connectTimer=0,retryTimer=0,writeTimer=0,sendTimer=0,nextWriteAt=0,replaced=false,notice=null;
 try{
  const stored=JSON.parse(localStorage.getItem(PROFILE_KEY));
  if(/^[0-9a-f]{64}$/.test(stored?.token||'')&&cleanName(stored.name))profile=stored
 }catch{}
 const errors={
  profile_name:['Choisis un pseudo de 2 à 20 caractères.', 'Choose a nickname with 2 to 20 characters.'],
  profiles_full:['Le serveur de profils a atteint sa limite.', 'The profile server is full.'],
  profile_active:['Ce profil est déjà utilisé dans une partie.', 'This profile is already active in a match.'],
  friend_code:['Vérifie les huit caractères du code ami.', 'Check the eight-character friend code.'],
  friend_unknown:['Aucun joueur avec ce code ami.', 'No player has this friend code.'],
  friend_self:['C’est ton propre code ami.', 'This is your own friend code.'],
  friends_full:['Une liste d’amis ou de demandes est pleine.', 'A friend or request list is full.'],
  name_limit:['Tu as utilisé tes trois changements de pseudo.', 'You have used all three nickname changes.'],
  friends_wait:['Réessaie dans un instant.', 'Try again in a moment.']
 };
 const notices={
  name_saved:['Pseudo enregistré.', 'Nickname saved.'],
  request_sent:['Demande d’ami envoyée.', 'Friend request sent.']
 };
 function tell(fr,en){notice=[fr,en];status.textContent=local(fr,en)}
 function saveProfile(){
  try{localStorage.setItem(PROFILE_KEY,JSON.stringify(profile));return true}
  catch{return false}
 }
 function presence(){
  if(ready&&socket?.readyState===WebSocket.OPEN){
   socket.send(JSON.stringify({t:'friends_presence',active:state==='game',away:document.hidden}))
  }
 }
 function renderContacts(){
  const onlineRank={online:0,playing:1,offline:2};
  const list=$('socialContacts');
  list.replaceChildren();
  const ordered=[...contacts].sort((a,b)=>{
   const rank=c=>c.relation==='incoming'?-1:c.relation==='outgoing'?3:onlineRank[c.state]??2;
   return rank(a)-rank(b)||a.name.localeCompare(b.name,save.lang)
  });
  for(const c of ordered){
   const row=document.createElement('li'),name=document.createElement('strong'),label=document.createElement('span');
   const connection=ready?c.state:'offline';
   row.className='socialContact';
   name.textContent=c.name;
   const labels={
    online:local('En ligne','Online'),
    playing:local('En partie','Playing'),
    offline:local('Hors ligne','Offline')
   };
   label.dataset.presence=c.relation==='friend'?connection:'offline';
   label.textContent=c.relation==='incoming'?local('Demande reçue','Incoming request'):
     c.relation==='outgoing'?local('Demande envoyée','Request sent'):labels[connection]||labels.offline;
   row.append(name,label);
   if(c.relation==='incoming'){
    for(const accepted of [true,false]){
     const button=document.createElement('button');
     button.type='button';button.className='smallbtn';button.disabled=!ready||!!pending;
     button.textContent=accepted?local('Accepter','Accept'):local('Refuser','Decline');
     button.onclick=()=>write({t:'friends_reply',friend:c.code,accepted});
     row.append(button)
    }
   }
   list.append(row)
  }
 }
 function render(){
  const hasCode=Boolean(profile?.code);
  $('socialCreate').hidden=Boolean(profile);
  $('socialProfile').hidden=!hasCode;
  $('socialRetry').hidden=!profile||ready||Boolean(socket);
  $('socialName').textContent=profile?.name||'';
  $('socialCode').textContent=hasCode?profile.code.slice(0,4)+'-'+profile.code.slice(4):'';
  $('socialRenames').hidden=!ready;
  $('socialRenames').textContent=local(
   remaining===1?'1 changement restant':remaining+' changements restants',
   remaining===1?'1 change left':remaining+' changes left'
  );
  for(const id of ['socialNewNickname','socialRenameSubmit'])$(id).disabled=!ready||remaining<=0||!!pending;
  for(const field of $('socialAdd').elements)field.disabled=!ready||!!pending;
  if(notice)status.textContent=local(...notice);
  renderContacts()
 }
 function clearWrite(){
  pending=null;
  clearTimeout(sendTimer);
  clearTimeout(writeTimer)
 }
 function sendProfileCommand(channel,message){
  nextWriteAt=performance.now()+SOCIAL_WRITE_SPACING_MS;
  channel.send(JSON.stringify(message))
 }
 function write(message){
  if(!ready||pending||socket?.readyState!==WebSocket.OPEN)return false;
  const channel=socket,operation={message,sent:false};
  pending=operation;
  sendTimer=setTimeout(()=>{
   if(channel!==socket||pending!==operation||channel.readyState!==WebSocket.OPEN)return;
   operation.sent=true;
   sendProfileCommand(channel,message);
   writeTimer=setTimeout(()=>{
    clearWrite();
    tell('Le serveur n’a pas répondu.','The server did not respond.');
    render()
   },12000)
  },Math.max(0,nextWriteAt-performance.now()));
  render();return true
 }
 function confirmWrite(){
  if(!pending?.sent)return;
  const {t,name,friend,accepted}=pending.message;
  if(t==='friends_rename'){
   if(profile.name!==name)return;
   $('socialRename').reset()
  }else if(t==='friends_request'){
   if(!contacts.some(c=>c.code===friend))return;
   $('socialAdd').reset()
  }else if(t==='friends_reply'){
   const contact=contacts.find(c=>c.code===friend);
   if(accepted?contact?.relation!=='friend':contact?.relation==='incoming')return
  }
  clearWrite()
 }
 function reconnectLater(){
  clearTimeout(retryTimer);
  if(!document.hidden&&!replaced&&profile)retryTimer=setTimeout(connect,25000)
 }
 function closeConnection(){
  const old=socket;
  socket=null;ready=false;
  clearTimeout(connectTimer);clearWrite();
  old?.close();
 }
 function receive(message){
  if(message.t==='friends_state'){
   const name=cleanName(message.name);
   if(!name||!FRIEND_CODE.test(message.friend||''))return;
   clearTimeout(connectTimer);
   profile={...profile,name,code:message.friend};
   saveProfile();
   ready=true;
   remaining=Number.isInteger(message.nameChanges)?clamp(message.nameChanges,0,3):0;
   contacts=(Array.isArray(message.contacts)?message.contacts:[]).filter(c=>
    c&&FRIEND_CODE.test(c.code)&&cleanName(c.name)&&['friend','incoming','outgoing'].includes(c.relation));
   confirmWrite();
   if(!pending)tell('Profil connecté.','Profile connected.');
   presence();render()
  }else if(message.t==='friends_status'){
   const friend=contacts.find(c=>c.code===message.friend);
   if(friend&&['online','playing','offline'].includes(message.state)){friend.state=message.state;renderContacts()}
  }else if(message.t==='friends_notice'&&notices[message.reason]){
   tell(...notices[message.reason])
  }else if(message.t==='friends_error'){
   clearWrite();
   if(!ready){
    closeConnection();
    if(message.reason!=='profiles_full')reconnectLater()
   }
   tell(...(errors[message.reason]||['Le service Amis est indisponible.','Friends is unavailable.']));render()
  }
 }
 function connect(){
  if(socket||!profile||document.hidden||replaced)return;
  clearTimeout(retryTimer);
  let channel;
  try{channel=new WebSocket('wss://squad-island-coop-v82.onrender.com/')}
  catch{
   tell('Le service Amis est indisponible.','Friends is unavailable.');render();return
  }
  socket=channel;
  tell('Connexion au service Amis…','Connecting to Friends…');render();
  connectTimer=setTimeout(()=>{
   if(socket!==channel)return;
   closeConnection();tell('Le service Amis ne répond pas.','Friends is not responding.');render();reconnectLater()
  },90000);
  channel.onopen=()=>{
   if(socket===channel)sendProfileCommand(channel,{t:'friends_open',v:1,token:profile.token,name:profile.name,active:state==='game'})
  };
  channel.onmessage=event=>{
   if(socket!==channel)return;
   let message;
   try{message=JSON.parse(event.data)}catch{return}
   if(message&&typeof message==='object')receive(message)
  };
  channel.onclose=event=>{
   if(socket!==channel)return;
   closeConnection();
   replaced=event.code===4000;
   if(replaced)tell('Ce profil est ouvert dans un autre onglet.','This profile is open in another tab.');
   else{tell('Déconnecté du service Amis.','Disconnected from Friends.');reconnectLater()}
   render()
  }
 }
 function closePanel(restoreFocus=true){
  panel.hidden=true;syncStartup();
  if(restoreFocus)$('socialOpen').focus({preventScroll:true})
 }
 $('socialOpen').onclick=()=>{
  panel.hidden=false;syncStartup();connect();render();
  $('socialClose').focus({preventScroll:true})
 };
 $('socialClose').onclick=()=>closePanel();
 $('socialPlay').onclick=()=>{closePanel(false);$('coopOpen').click()};
 panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();closePanel()}});
 $('socialRetry').onclick=()=>{replaced=false;connect()};
 $('socialCreate').onsubmit=e=>{
  e.preventDefault();
  if(profile)return;
  const name=cleanName($('socialNewName').value);
  if(!name){tell(...errors.profile_name);return}
  const bytes=crypto.getRandomValues(new Uint8Array(32));
  const token=Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');
  profile={name,token};
  if(!saveProfile()){
   profile=null;
   tell('Autorise le stockage du navigateur pour conserver ton profil.','Allow browser storage to keep your profile.');return
  }
  $('socialNewName').blur();connect();render()
 };
 $('socialRename').onsubmit=e=>{
  e.preventDefault();
  const input=$('socialNewNickname'),name=cleanName(input.value);
  if(!name){tell(...errors.profile_name);return}
  if(name===profile?.name){tell('Ce pseudo est déjà le tien.','This is already your nickname.');return}
  if(remaining>0&&write({t:'friends_rename',name}))input.blur()
 };
 $('socialAdd').onsubmit=e=>{
  e.preventDefault();
  const input=$('socialFriend'),friend=input.value.trim().replace(/-/g,'').toUpperCase();
  if(!FRIEND_CODE.test(friend)){tell(...errors.friend_code);return}
  if(write({t:'friends_request',friend}))input.blur()
 };
 $('socialCopy').onclick=async()=>{
  if(!profile?.code)return;
  try{
   await navigator.clipboard.writeText($('socialCode').textContent);
   tell('Code ami copié.','Friend code copied.')
  }catch{
   const range=document.createRange(),selection=window.getSelection();
   range.selectNodeContents($('socialCode'));selection?.removeAllRanges();selection?.addRange(range)
  }
 };
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){clearTimeout(retryTimer);presence()}
  else if(ready)presence();
  else connect()
 });
 window.addEventListener('pagehide',()=>{clearTimeout(retryTimer);closeConnection()});
 window.addEventListener('pageshow',()=>{if(!document.hidden)connect()});
 window.squadFriends={cleanName,presence,render,get name(){return profile?.name||''}};
 connect();render()
})();
