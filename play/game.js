'use strict';
const $=id=>document.getElementById(id), cvs=$('world'), ctx=cvs.getContext('2d',{alpha:true});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y), rand=(a,b)=>a+Math.random()*(b-a), TAU=Math.PI*2;
const BASE_WIDTH=1800,BASE_HEIGHT=1320,MAP_SCALE=1.4,WIDTH=2520,HEIGHT=1848,CX=WIDTH/2,CY=HEIGHT/2,tilt=.70;
const PLACE_DISTANCE=100,JUMP_SPEED=280,JUMP_GRAVITY=650,JUMP_BUFFER=.12,LANDING_DURATION=.18,DUAL_ZOOM_SPEED=.00425;
const PLAYER_RADIUS=13,COOP_ENEMY_LIMIT=60;
const MAPS=[
 {id:'base',name:'La Plaine des Sables',sub:'Désert volcanique · La Réunion',icon:'▲',seed:47,soil:'#694438',sand:'#80503c',road:'#806b5c',sea:'#342b29'},
 {id:'volcano',name:'Roche Noire',sub:'Île volcanique',icon:'▲',seed:974,soil:'#3f4140',sand:'#77746c',road:'#77746a',sea:'#315963'},
 {id:'port',name:'Port Fantôme',sub:'Quais et conteneurs',icon:'▤',seed:82,soil:'#777b71',sand:'#a2a094',road:'#91948b',sea:'#28586a'},
 {id:'village',name:'Palm Cove',sub:'Village tropical',icon:'✦',seed:143,soil:'#687d4d',sand:'#ceb887',road:'#bca777',sea:'#276977'}
];
function islandNormBase(x,y){return Math.pow(Math.pow(Math.abs(x-900)/820,4)+Math.pow(Math.abs(y-660)/580,4),.25)}
function islandNorm(x,y){return islandNormBase(x/MAP_SCALE,y/MAP_SCALE)}
function dryPoint(x,y,limit=.89){const n=islandNorm(x,y);if(n>limit){x=CX+(x-CX)*limit/n;y=CY+(y-CY)*limit/n}return{x,y}}

const GUNS=[
 {id:'p9',name:'P9 Sentinel',kind:'Pistolet',cost:0,damage:23,rate:2.9,mag:12,reload:1.55,range:410,color:'#b5b6a7',desc:'Fiable et précis. Un bon choix pour les premières vagues.'},
 {id:'viper',name:'Viper 9',kind:'Mitraillette',cost:3,damage:14,rate:8,mag:25,reload:1.8,range:345,color:'#a2ac94',desc:'Cadence élevée, excellente contre les zombies rapides.'},
 {id:'marauder',name:'Marauder',kind:'Fusil à pompe',cost:5,damage:16,rate:1.45,mag:6,reload:2.1,range:255,pellets:5,color:'#bc9973',desc:'Cinq plombs à chaque tir. Dévastateur de près.'},
 {id:'falcon',name:'Falcon M4',kind:'Fusil d’assaut',cost:8,damage:28,rate:6,mag:30,reload:2.2,range:485,color:'#a6a99a',desc:'Polyvalent et précis, parfait pour les longues séries.'},
 {id:'famas',name:'FAMAS F1',kind:'Fusil d’assaut',cost:10,damage:22,rate:8.5,mag:30,reload:2.05,range:470,color:'#74867c',desc:'Fusil compact à cadence élevée et dégâts modérés.'},
 {id:'spectre',name:'Spectre LR',kind:'Fusil de précision',cost:12,damage:140,rate:1.55,mag:8,reload:2.5,range:650,basePierce:1,color:'#8b9b99',desc:'Longue portée et impacts puissants. Traverse une cible supplémentaire.'},
 {id:'atlas',name:'Atlas LMG',kind:'Mitrailleuse lourde',cost:20,damage:32,rate:10,mag:75,reload:3.5,range:445,color:'#8a9276',desc:'Chargeur massif et tir soutenu. Idéale face aux hordes.'}
];
const UP=[{key:'damage',name:'Dégâts',base:95},{key:'rate',name:'Cadence',base:110},{key:'mag',name:'Chargeur',base:80},{key:'reload',name:'Rechargement',base:80},{key:'crit',name:'Critique',base:130},{key:'pierce',name:'Perforation',base:150}];
const RARITIES=[
 {name:'Commun',color:'#b9bdbb',cost:0},{name:'Peu commun',color:'#78d77d',cost:6},{name:'Rare',color:'#55a9fc',cost:10},{name:'Épique',color:'#bc82f1',cost:18},{name:'Légendaire',color:'#f4bd51',cost:30},{name:'Mythique',color:'#f36667',cost:45}
];
const LEVELS_PER_RARITY=5;
const HEROES=[
 {id:'soldier',name:'Soldat',role:'FORCE TACTIQUE',accent:'#a6b690',passive:'Entraînement militaire',effect:'Temps de rechargement −25 % et cadence de tir +25 %.',short:'Recharge −25 % · Tir +25 %',reloadMultiplier:.75,fireRateMultiplier:1.25,active:{name:'Mini-tourelle',effect:'Pose gratuitement une mini-tourelle moins puissante. Une seule à la fois.',duration:0,cooldown:30,deployTurret:true,icon:'⌖'}},
 {id:'berserker',name:'Berserker',role:'COMBATTANT',accent:'#d87e58',passive:'Rage',effect:'Inflige 30 % de dégâts supplémentaires sous 40 % de vie.',short:'Rage · sous 40 % PV',damageMultiplier:1.30,hpThreshold:40,active:{name:'Furie',effect:'+50 % de dégâts pendant 6 s, cumulable avec Rage.',duration:6,cooldown:30,damageBoost:.5,icon:'◆'}},
 {id:'shadow',name:'Ombre',role:'ÉCLAIREUR',accent:'#6cc8ba',passive:'Agilité',effect:'Vitesse de déplacement augmentée de 20 %.',short:'Vitesse +20 %',speedMultiplier:1.20,active:{name:'Évasion',effect:'Vitesse totale +60 % pendant 5 s.',duration:5,cooldown:25,speedMultiplier:1.6,icon:'»'}},
 {id:'titan',name:'Titan',role:'PROTECTEUR',accent:'#78b5e3',passive:'Blindage',effect:'Subit 25 % de dégâts en moins.',short:'Dégâts reçus −25 %',incomingMultiplier:.75,active:{name:'Forteresse',effect:'Réduit les dégâts reçus de 65 % pendant 6 s (passif inclus).',duration:6,cooldown:30,incomingMultiplier:.35,icon:'⬢'}},
 {id:'engineer',name:'Ingénieur',role:'TECHNICIEN',accent:'#e1b45e',passive:'Maintenance',effect:'Répare gratuitement les défenses proches de 2 % de leur vie maximale par seconde.',short:'Maintenance · proximité',repairRate:.02,repairRadius:150,active:{name:'Réparation d’urgence',effect:'Restaure instantanément 30 % de la vie maximale des défenses proches.',duration:0,cooldown:30,repairBurst:.30,icon:'⚙'}}
];
const heroData=id=>HEROES.find(h=>h.id===id)||HEROES[0];
const defaultSave=()=>({gold:0,brains:0,economyVersion:0,best:0,equipped:'p9',owned:['p9'],upgrades:{},rarities:{},graphics:'medium',fps:false,networkStats:false,baseMarker:true,chainBuild:true,snapWalls:true,redeemedCodes:[],platform:null,bindings:{},sound:true,map:'base',mapRecords:{},cameraSensitivity:50,dualZoom:true,zoomGestureVersion:3,hero:'soldier',lang:'fr'});
let save=defaultSave();try{const s=JSON.parse(localStorage.getItem('zone47-save-v1'));if(s&&Array.isArray(s.owned)&&GUNS.some(g=>g.id===s.equipped))save={...save,...s};}catch(e){}
// One-time alpha economy migration: keep preferences, restart all economic progression and records.
if(save.economyVersion!==1){Object.assign(save,{gold:0,brains:0,best:0,mapRecords:{},owned:['p9'],equipped:'p9',upgrades:{},economyVersion:1});}
// Existing Alpha 0.16 progress is preserved. Levels are local to the current rarity.
save.redeemedCodes=Array.isArray(save.redeemedCodes)?save.redeemedCodes:[];save.platform=['pc','mobile'].includes(save.platform)?save.platform:null;save.bindings=save.bindings&&typeof save.bindings==='object'?save.bindings:{};save.chainBuild=save.chainBuild===true;save.snapWalls=save.snapWalls!==false;
save.rarities=save.rarities&&typeof save.rarities==='object'?save.rarities:{};
save.upgrades=save.upgrades&&typeof save.upgrades==='object'?save.upgrades:{};
save.graphics=['low','medium','high','ultra'].includes(save.graphics)?save.graphics:'medium';save.fps=save.fps===true;save.networkStats=save.networkStats===true;save.baseMarker=save.baseMarker!==false;
const GRAPHICS={
 low:{label:'Faible',ratio:.80,near:165,detail:4,segments:6,bands:4,shadows:8,strip:9,particles:25},
 medium:{label:'Moyenne',ratio:1.10,near:245,detail:9,segments:9,bands:5,shadows:12,strip:6,particles:60},
 high:{label:'Élevée',ratio:1.50,near:365,detail:17,segments:11,bands:7,shadows:16,strip:4,particles:100},
 ultra:{label:'Ultra',ratio:2,near:490,detail:28,segments:13,bands:8,shadows:20,strip:3,particles:160}
};
const graphicsPreset=()=>GRAPHICS[save.graphics]||GRAPHICS.medium;
const normalizeSensitivity=(v,fallback=50)=>clamp(v!==null&&v!==undefined&&Number.isFinite(Number(v))?Number(v):fallback,15,100);
const legacySensitivity=normalizeSensitivity(save.cameraSensitivity);save.cameraSensitivityX=normalizeSensitivity(save.cameraSensitivityX,legacySensitivity);save.cameraSensitivityY=normalizeSensitivity(save.cameraSensitivityY,legacySensitivity);if(save.zoomGestureVersion!==3){save.dualZoom=true;save.zoomGestureVersion=3}else save.dualZoom=save.dualZoom===true;save.hero=heroData(save.hero).id;save.lang=save.lang==='en'?'en':'fr';
// French is the source language; translate text and accessibility labels, not game state or IDs.
const EN_TEXT={
 'AMIS ET PROFIL':'FRIENDS AND PROFILE','Amis et profil':'Friends and profile','Mes amis':'Friends',
 'Ton pseudo':'Your nickname','Nouveau pseudo':'New nickname','CRÉER MON PROFIL':'CREATE PROFILE',
 'Code ami':'Friend code','Code de ton ami':'Friend’s code','RECONNECTER':'RECONNECT',
 'ENREGISTRER':'SAVE','AJOUTER':'ADD','OUVRIR LA COOP':'OPEN CO-OP','COPIER':'COPY',
 'Combat coopératif':'Co-op','Code du salon':'Room code','COPIER LE CODE':'COPY CODE','PARTAGER LE SALON':'SHARE ROOM',
 'Matériaux partagés (choix de l’hôte)':'Shared materials (host decides)',
 'Crée un salon ou rejoins un partenaire avec son code.':'Create a room or join a teammate with their code.',
 'Entre un code de 4 chiffres':'Enter the four-digit code','Connexion serveur…':'Connecting…',
 'Lien du salon copié':'Room link copied','Copie et partage le code du salon':'Copy and share the room code',
 'Photos':'Photos','Concepts 3D':'3D concepts','Crédits photos':'Photo credits','Photographies et finitions graphiques':'Photographs and decorative finishes','Visuels des armes':'Weapon visuals','Photographies recadrées et redimensionnées en WebP. Finitions graphiques de rareté superposées dans le jeu. Les adaptations des photographies restent sous leurs licences respectives.':'Photographs cropped and resized to WebP. Decorative rarity finishes overlaid in the game. Photograph adaptations retain their respective licenses.','Domaine public':'Public domain','Source':'Source',
 'Pose en série':'Chain building','Aimantation':'Snap walls','Raccord aimanté':'Snapped joint','Sélectionnée':'Selected','Toutes':'All','Barbelés':'Barbed wire','Ralentit de 35 %':'Slows by 35%','Bois':'Wood','Pierre':'Stone','Béton':'Concrete','Acier':'Steel','Acier blindé':'Armored steel','Titane':'Titanium','CODE DE RÉCOMPENSE':'REWARD CODE','Saisir un code':'Enter a code','Saisir le code':'Enter code','Code de récompense':'Reward code','Fermer la saisie':'Close code entry','VALIDER':'CONFIRM','AMÉLIORATION GLOBALE':'UPGRADE ALL','Tout améliorer':'Upgrade all','Conseillé':'Recommended','Solde restant':'Balance remaining','Aperçu des raretés':'Rarity preview','Rareté actuelle':'Current rarity','Aucune amélioration disponible':'No upgrades available','Voir les raretés':'View rarities','Niveaux prévus':'Planned levels','Code invalide':'Invalid code','Code déjà utilisé':'Code already used','PLATEFORME ET CLAVIER':'PLATFORM AND KEYBOARD','Plateforme':'Platform','Téléphone':'Phone','Clavier':'Keyboard','Coût total':'Total cost','Résistance':'Durability','Portée':'Range',

 'Commun':'Common','Peu commun':'Uncommon','Rare':'Rare','Épique':'Epic','Légendaire':'Legendary','Mythique':'Mythic','RARETÉ':'RARITY','ÉVOLUER':'EVOLVE','Rareté maximale':'Maximum rarity','Améliore toutes les caractéristiques pour évoluer.':'Max all stats to evolve.','Améliorations de ce rang':'Upgrades in this tier','Prochaine rareté':'Next rarity','GRAPHISMES':'GRAPHICS','Qualité graphique':'Graphics quality','Faible':'Low','Moyenne':'Medium','Élevée':'High','Ultra':'Ultra','Compteur FPS':'FPS counter','Repère central':'Base marker','Rareté de l’arme':'Weapon rarity','Nouveaux niveaux débloqués':'New levels unlocked','Rang maximum':'Maximum rank',

 'Arène de survie':'Survival arena','SQUAD ISLAND — Survie':'SQUAD ISLAND — Survival',
 'BERRY':'BERRY','CERVEAUX':'BRAINS','Cerveaux':'Brains','AUTO':'AUTO','OUI':'ON','NON':'OFF','VAGUE AUTO':'AUTO WAVE','DÉMOLIR':'DEMOLISH','▧ DÉMOLIR':'▧ DEMOLISH','Choisis une défense sur le terrain.':'Tap a defense on the ground.','Démolition':'Demolition','Sélectionne une défense':'Select a defense','Annuler la démolition':'Cancel demolition','Démonter cette défense':'Dismantle this defense','Aucune défense à cet endroit':'No defense at this spot','Le mode auto est en attente':'Auto mode is waiting','Fusil de précision':'Sniper rifle','Mitrailleuse lourde':'Heavy machine gun','Longue portée et impacts puissants. Traverse une cible supplémentaire.':'Long range and powerful shots. Pierces one extra target.','Chargeur massif et tir soutenu. Idéale face aux hordes.':'Large magazine and sustained fire. Ideal against hordes.','Les Berry et cerveaux gagnés restent dans ton armurerie.':'Earned Berry and brains stay in your armory.','Les récompenses des vagues terminées sont conservées. Les constructions et la progression de cette partie seront perdues.':'Rewards from completed waves are kept. Defenses and progress for this run will be lost.','Active ou désactive le passage automatique des vagues':'Toggle automatic waves','Mode automatique activé':'Automatic waves on','Mode automatique désactivé':'Automatic waves off','MATÉRIAUX':'MATERIALS','VAGUES':'WAVES','ÉLIMINATIONS':'KILLS',
 'ARCHIPEL DE QUARANTAINE':'QUARANTINE ARCHIPELAGO','CONSTRUIS. COMBATS. SURVIS.':'BUILD. FIGHT. SURVIVE.',
 'Survie infinie · Solo':'Endless survival · Solo','Survie · Solo':'Survival · Solo','DÉPLOYER':'DEPLOY','ARMURERIE':'ARMORY',
 'Commandes':'Controls','Son : actif':'Sound: on','Son : coupé':'Sound: off','Activer ou couper le son':'Toggle sound',
 'Langue':'Language','PERSONNAGES':'CHARACTERS','Personnages':'Characters','Choisir un personnage':'Choose a character','Aperçu 3D : glisser pour tourner':'3D preview: drag to rotate','Glisse pour faire tourner':'Drag to rotate','ÉQUIPÉ':'EQUIPPED','SÉLECTIONNER':'SELECT','CONTINUER':'CONTINUE','Soldat':'Soldier','SOLDAT':'SOLDIER','OMBRE':'SHADOW','INGÉNIEUR':'ENGINEER','Ombre':'Shadow','Ingénieur':'Engineer','FORCE TACTIQUE':'TACTICAL FORCE','COMBATTANT':'FIGHTER','ÉCLAIREUR':'SCOUT','PROTECTEUR':'PROTECTOR','TECHNICIEN':'TECHNICIAN','Équipement tactique, casque balistique et tenue de terrain. Le survivant polyvalent.':'Tactical gear, ballistic helmet and field uniform. The versatile survivor.','Une silhouette athlétique, des gantelets renforcés et une tenue de combat rouge sombre.':'An athletic silhouette, reinforced gauntlets and dark red combat clothes.','Capuche, cheveux argentés et armure légère. Un combattant discret inspiré des ninjas.':'Hood, silver hair and light armor. A stealthy ninja-inspired fighter.','Une armure imposante, des plaques blindées et des détails lumineux bleu acier.':'Heavy armor, reinforced plates and glowing steel-blue details.','Veste de travail, lunettes de protection et sac à outils. Un spécialiste de la défense.':'Work jacket, protective goggles and tool pack. A defense specialist.','Paramètres':'Settings','PARAMÈTRES':'SETTINGS','GÉNÉRAL':'GENERAL','COMMANDES':'CONTROLS','Son du jeu':'Game sound','Sensibilité horizontale':'Horizontal sensitivity','Sensibilité verticale':'Vertical sensitivity','Gauche / droite':'Left / right','Haut / bas':'Up / down','TERMINÉ':'DONE','Choisir une île':'Choose an island','← RETOUR':'← BACK','ÉQUIPEMENT':'EQUIPMENT','Armurerie':'Armory',
 'Entraînement militaire':'Military training','Temps de rechargement −25 % et cadence de tir +25 %.':'Reload time −25% and fire rate +25%.','Recharge −25 % · Tir +25 %':'Reload −25% · Fire rate +25%',
 'Mini-tourelle':'Mini-turret','Mini-tourelle construite':'Mini-turret deployed','Pose gratuitement une mini-tourelle moins puissante. Une seule à la fois.':'Deploy a free, less powerful mini-turret. One at a time.',
 'GRATUIT':'FREE','Compétence en récupération':'Ability on cooldown',
 'Furie':'Fury','+50 % de dégâts pendant 6 s, cumulable avec Rage.':'+50% damage for 6 s, stacks with Rage.',
 'Évasion':'Escape','Vitesse totale +60 % pendant 5 s.':'Total movement speed +60% for 5 s.',
 'Forteresse':'Fortress','Réduit les dégâts reçus de 65 % pendant 6 s (passif inclus).':'Reduces damage taken by 65% for 6 s (passive included).',
 'Réparation d’urgence':'Emergency repair','Restaure instantanément 30 % de la vie maximale des défenses proches.':'Instantly restores 30% of max health to nearby defenses.',
 'COMPÉTENCE':'ABILITY','PRÊTE':'READY','ACTIVE':'ACTIVE','Récupération':'Cooldown','Aucune défense endommagée à proximité':'No damaged defenses nearby','Compétence active':'Active ability',
 'COMPÉTENCE PASSIVE':'PASSIVE ABILITY','COMPÉTENCE ACTIVE':'ACTIVE ABILITY','À venir':'Coming later',
 'Rechargement express':'Rapid reload','Temps de rechargement réduit de 25 %.':'Reload time reduced by 25%.','Recharge −25 %':'Reload −25%',
 'Rage':'Rage','Inflige 30 % de dégâts supplémentaires sous 40 % de vie.':'Deals 30% more damage below 40% health.','Rage · sous 40 % PV':'Rage · below 40% HP','Rage · +30 % dégâts':'Rage · +30% damage',
 'Agilité':'Agility','Vitesse de déplacement augmentée de 20 %.':'Movement speed increased by 20%.','Vitesse +20 %':'Speed +20%',
 'Blindage':'Armor','Subit 25 % de dégâts en moins.':'Takes 25% less damage.','Dégâts reçus −25 %':'Damage taken −25%',
 'Maintenance':'Maintenance','Répare gratuitement les défenses proches de 2 % de leur vie maximale par seconde.':'Repairs nearby defenses for free by 2% of their maximum health per second.','Maintenance · proximité':'Maintenance · nearby','Réparation en cours':'Repairing defenses',
 'MODE TACTIQUE':'TACTICAL MODE','Mode tactique':'Tactical mode','QUITTER LE MODE':'EXIT MODE','VUE AÉRIENNE':'TOP VIEW',
 'Glisse pour déplacer la carte · Pince pour zoomer':'Drag to pan · Pinch to zoom','Choisis une défense ou touche une construction.':'Choose a defense or tap an existing structure.',
 'Touche la carte pour choisir un emplacement.':'Tap the map to choose a location.','Glisse la défense ou touche un autre emplacement.':'Drag the defense or tap another location.',
 'GRILLE':'GRID','PORTÉES':'RANGES','Centrer sur le personnage':'Center on character','Vue d’ensemble':'Map overview',
 'Construire une défense':'Build a defense','Défenses':'Defenses','Construction sélectionnée':'Selected defense','Placement':'Placement',
 'Orientation':'Orientation','Pivoter de 45° à gauche':'Rotate 45° left','Pivoter de 45° à droite':'Rotate 45° right',
 'CONFIRMER LA POSE':'CONFIRM PLACEMENT','CONFIRMER LE DÉPLACEMENT':'CONFIRM MOVE','DÉPLACER':'MOVE','RÉPARER':'REPAIR','DÉMONTER':'DISMANTLE',
 'Déplacer sans frais':'Move for free','Défense déplacée':'Defense moved','Défense démontée':'Defense dismantled','Construction validée':'Defense built',
 'Démonter cette défense ?':'Dismantle this defense?','Annuler le choix':'Cancel selection','CONFIRMER':'CONFIRM','Remboursement':'Refund',
 'PV':'HP','Choisis un emplacement':'Choose a location','Aperçu de la carte tactique':'Tactical map preview',
 'Vague suivante':'Next wave','Toutes les défenses':'All defenses','Grille d’alignement':'Alignment grid','Afficher les portées':'Show ranges',
 'Annuler le placement':'Cancel placement','Construction non validée':'Placement not confirmed','Aucune construction sélectionnée':'No defense selected',
 'OPÉRATEUR':'OPERATOR','PRÉPARATION':'PREPARATION','SURVIE':'SURVIVAL','À toi de lancer':'Ready when you are',
 'Pause et paramètres':'Pause and settings','Réglage du zoom':'Zoom controls','Dézoomer':'Zoom out','Réinitialiser le zoom':'Reset zoom','Zoomer':'Zoom in',
 'Prends le temps de te préparer.':'Take your time to prepare.','LANCER LA VAGUE':'START WAVE',
 'CONSTRUCTION':'BUILDING','Choisis une défense : elle reste devant toi.':'Choose a defense: it stays in front of you.',
 'Barricade':'Barricade','Déplace-toi pour choisir son emplacement':'Move to choose a location','Annuler la construction':'Cancel building',
 'Tourner à gauche':'Rotate left','Tourner à droite':'Rotate right','Oriente la vue · Pose au centre':'Aim the view · Tap center to place',
 'Zone de déplacement tactile':'Touch movement area','Joystick de la caméra':'Camera joystick',
 'Joystick de la caméra : glisser pour orienter la vue, centre pour poser':'Camera joystick: drag to aim, tap center to place',
 'VUE':'VIEW','POSER':'PLACE','Poser la construction':'Place defense','Sauter':'Jump','SAUTER':'JUMP',
 'TIR AUTOMATIQUE':'AUTO FIRE','RECHARGEMENT...':'RELOADING...','Soin':'Heal','Recharger':'Reload','RECHARGER':'RELOAD','Construire':'Build','CONSTRUIRE':'BUILD',
 'Tourne ton téléphone':'Rotate your phone','SQUAD ISLAND se joue en mode paysage.':'Play SQUAD ISLAND in landscape mode.',
 'PASSER EN PLEIN ÉCRAN':'ENTER FULLSCREEN','Ou fais pivoter ton écran horizontalement.':'Or rotate your screen horizontally.',
 'Poste militaire abandonné':'Abandoned military outpost','Roche Noire':'Black Rock','Île volcanique':'Volcanic island','Port Fantôme':'Ghost Port',
 'Quais et conteneurs':'Docks and containers','Village tropical':'Tropical village',
 'Pistolet':'Pistol','Mitraillette':'Submachine gun','Fusil à pompe':'Shotgun','Fusil d’assaut':'Assault rifle',
 'Fiable et précis. Un bon choix pour les premières vagues.':'Reliable and accurate. A good choice for early waves.',
 'Cadence élevée, excellente contre les zombies rapides.':'High fire rate, excellent against fast zombies.',
 'Cinq plombs à chaque tir. Dévastateur de près.':'Five pellets per shot. Devastating at close range.',
 'Polyvalent et précis, parfait pour les longues séries.':'Versatile and accurate, ideal for long runs.',
 'Dégâts':'Damage','Cadence':'Fire rate','Chargeur':'Magazine','Rechargement':'Reload','Critique':'Critical hit','Perforation':'Piercing',
 '1 SOIN':'1 HEAL','1 ennemis':'1 enemy','Record : 1 vagues':'Best: 1 wave','Équipée':'Equipped','Possédée':'Owned','ÉQUIPÉE':'EQUIPPED','ÉQUIPER':'EQUIP',
 'Prépare tes défenses':'Prepare your defenses','La horde approche !':'The horde is approaching!',
 'MISSION TERMINÉE':'MISSION OVER','Tu es tombé.':'You have fallen.','Les Berry et cerveaux gagnés restent dans ton armurerie.':'Earned Berry and brains stay in your armory.',
 'REJOUER':'PLAY AGAIN','MENU PRINCIPAL':'MAIN MENU','En pause':'Paused','Paramètres des commandes':'Control settings',
 'Sensibilité de la caméra':'Camera sensitivity','Précise':'Precise','Rapide':'Fast','Zoom avec les deux joysticks':'Dual-stick zoom',
 'Optionnel : maintiens les pouces rapprochés ou écartés 0,8 s.':'Optional: hold thumbs closer or apart for 0.8 s.',
 'REPRENDRE':'RESUME','QUITTER LA PARTIE':'QUIT RUN','Abandonner la partie ?':'Abandon this run?',
 'Les récompenses des vagues terminées sont conservées. Les constructions et la progression de cette partie seront perdues.':'Rewards from completed waves are kept. Defenses and progress for this run will be lost.',
 'QUITTER':'QUIT','ANNULER':'CANCEL','Bloque les zombies':'Blocks zombies','Tourelle':'Turret','Tire automatiquement':'Fires automatically',
 'Pointes':'Spikes','Blesse les zombies':'Damages zombies','Mur renforcé':'Reinforced wall','Défense très résistante':'Heavy-duty defense',
 'Matériaux insuffisants':'Not enough materials','Hors de la zone de construction':'Outside the building zone','Trop près de toi':'Too close to you','Trop près du coéquipier':'Too close to your teammate',
 'Une défense occupe cet endroit':'A defense occupies this spot','Un zombie bloque le placement':'A zombie blocks placement','Un obstacle occupe cet endroit':'An obstacle occupies this spot','Un arbre bloque le placement':'A tree blocks placement','Emplacement disponible':'Valid placement',
 'Défense intacte':'Defense undamaged','+50 points de vie':'+50 health','Boss éliminé !':'Boss defeated!','⚠ Un mutant approche !':'⚠ A mutant is approaching!',
 'LE BRUTE':'THE BRUTE','LE RAVAGEUR':'THE RAVAGER','LE COLOSSE':'THE COLOSSUS',
 'GUIDE DE SURVIE':'SURVIVAL GUIDE','Prends le contrôle.':'Take control.','COMPRIS':'GOT IT',
 'Pose ton pouce n’importe où dans la zone inférieure gauche et fais-le glisser pour bouger (ou ZQSD / WASD / flèches). Ton personnage vise et tire automatiquement sur le zombie le plus proche.':'Place your thumb anywhere in the lower-left zone and drag to move (or use WASD / ZQSD / arrow keys). Your character automatically aims and fires at the nearest zombie.',
 '▥ Ouvre la construction même en courant. La défense choisie reste devant toi, à distance fixe et orientée avec la caméra. Le joystick gauche te déplace ; le droit tourne toujours la vue, même en mode placement. Relâche le joystick droit puis touche son centre POSER pour confirmer. Tu peux aussi faire pivoter la défense sur elle-même en glissant directement dessus ou sur son anneau doré. Maintiens + ou − pour ajuster progressivement le zoom. Le zoom à deux joysticks est optionnel : active-le dans les paramètres puis rapproche ou écarte tes pouces et maintiens-les 0,8 s. Dans les paramètres, règle les sensibilité horizontale de la caméra et active ou désactive le zoom à deux joysticks. Tu peux aussi utiliser les boutons de rotation. Les barricades bloquent le passage. Saute pour te poser dessus. Touche une défense endommagée pendant la préparation pour la réparer.':'▥ Open building even while running. The selected defense stays ahead of you at a fixed distance, aligned with the camera. The left stick moves you; the right stick turns the view, even while placing. Release the right stick and tap its PLACE center to confirm. Rotate the defense by dragging it or its golden ring. Hold + or − to adjust zoom gradually. Dual-stick zoom is optional: enable it in settings, then move your thumbs closer or apart and hold for 0.8 s. In Settings, adjust horizontal camera sensitivity and toggle dual-stick zoom. The rotation buttons also work. Barricades block your path. Jump to land on them. Tap a damaged defense during preparation to repair it.',
 '↑ Touche brièvement le centre du joystick droit pour sauter pendant un déplacement. Tu peux ressauter dès l’atterrissage, mais les zombies peuvent toujours te toucher. ⟳ Recharge quand tu veux. + soigne 50 points de vie. Prépare-toi sans limite de temps ou active AUTO pour enchaîner les vagues toutes les 5 s. Termine les vagues pour gagner des Berry et des cerveaux aux paliers de record. Les Berry améliorent tes armes, les cerveaux débloquent de nouvelles armes.':'↑ Briefly tap the right stick center to jump while moving. Jump again as soon as you land, but zombies can still hit you. ⟳ Reload at any time. + heals 50 health. Prepare without a time limit or enable AUTO to start waves after 5 s. Finish waves to earn Berry and brains at record milestones. Berry upgrade weapons, brains unlock them.'
};
function english(raw){
 const t=raw.trim();if(!t)return raw;
 let out=EN_TEXT[t];
 if(out===undefined){
  out=t.replace(/^VAGUE (\d+)$/,'WAVE $1').replace(/^(\d+) ennemis$/,'$1 enemies').replace(/^(\d+) SOINS?$/,'$1 HEALS')
   .replace(/^Record : (\d+) vagues$/,'Best: $1 waves').replace(/^ACHETER · /,'BUY · ')
   .replace(/ cerveau(x)?/g,' brains').replace(/Prochaine vague dans (\d+) s/,'Next wave in $1 s').replace(/ matériaux/g,' materials').replace(/ tirs\/s/g,' shots/s').replace(/ balles/g,' rounds')
   .replace(/ cibles supplémentaires/g,' extra targets').replace(/Niv\. /g,'Lv. ').replace(/^Défense réparée · /,'Defense repaired · ').replace(/^Défense démontée · /,'Defense dismantled · ');
  if(t.endsWith(' construite')){const name=t.slice(0,-10).trim();out=(EN_TEXT[name]||name)+' built'}
  if(t.endsWith(' ·')){const name=t.slice(0,-2).trim();out=(EN_TEXT[name]||name)+' ·'}
 }
 return raw.replace(t,out);
}
const originalText=new WeakMap(),originalAttrs=new WeakMap();
function localize(root){
 if(!root)return;
 function visit(n){
  if(n.nodeType===3){
   const current=n.nodeValue,old=originalText.get(n),fr=old&&current===old.rendered?old.fr:current,rendered=save.lang==='en'?english(fr):fr;
   if(current!==rendered)n.nodeValue=rendered;
   originalText.set(n,{fr,rendered});return;
  }
  if(n.nodeType===1){
   for(const attr of ['aria-label','title']){
    const current=n.getAttribute(attr);if(current===null)continue;let attrs=originalAttrs.get(n)||{},old=attrs[attr],fr=old&&current===old.rendered?old.fr:current,rendered=save.lang==='en'?english(fr):fr;
    if(current!==rendered)n.setAttribute(attr,rendered);attrs[attr]={fr,rendered};originalAttrs.set(n,attrs);
   }
  }
  if(n.childNodes)for(const child of n.childNodes)visit(child);
 }
 visit(root);
}
function changeLanguage(lang){
 save.lang=lang==='en'?'en':'fr';persist();if(document.documentElement)document.documentElement.lang=save.lang;document.title=save.lang==='en'?'SQUAD ISLAND — Survival':'SQUAD ISLAND — Survie';localize($('app'));window.squadFriends?.render();
}
function languageSetting(){return '<label class="languageSetting"><span>Langue</span><select id="languageSelect" aria-label="Langue"><option value="fr" '+(save.lang==='fr'?'selected':'')+'>Français</option><option value="en" '+(save.lang==='en'?'selected':'')+'>English</option></select></label>'}
function bindLanguage(){$('languageSelect').onchange=e=>changeLanguage(e.target.value)}
if(document.documentElement)document.documentElement.lang=save.lang;document.title=save.lang==='en'?'SQUAD ISLAND — Survival':'SQUAD ISLAND — Survie';

if(save.best>0&&!Object.keys(save.mapRecords||{}).length)save.mapRecords={base:save.best};
let mapIndex=Math.max(0,MAPS.findIndex(m=>m.id===save.map));const activeMap=()=>MAPS[mapIndex];
function persist(){try{localStorage.setItem('zone47-save-v1',JSON.stringify(save))}catch(e){}}
function rarityIndex(id){return clamp(Math.floor(Number(save.rarities[id])||0),0,RARITIES.length-1)}
function rarityOf(id){return RARITIES[rarityIndex(id)]}
function localUpgrade(id,key){return clamp(Math.floor(Number(save.upgrades[id]?.[key])||0),0,LEVELS_PER_RARITY)}
function upgradeCost(id,key){const a=UP.find(u=>u.key===key);return a?Math.floor(a.base*Math.pow(1.45,localUpgrade(id,key))*Math.pow(1.22,rarityIndex(id))):Infinity}
function upgradeWeapon(id,key){
 if(!save.owned.includes(id)||!UP.some(a=>a.key===key)||localUpgrade(id,key)>=LEVELS_PER_RARITY)return false;
 const cost=upgradeCost(id,key);if(save.gold<cost)return false;
 save.gold-=cost;(save.upgrades[id]||(save.upgrades[id]={}))[key]=localUpgrade(id,key)+1;persist();return true
}
function evolutionReady(id){return save.owned.includes(id)&&rarityIndex(id)<RARITIES.length-1&&UP.every(a=>localUpgrade(id,a.key)===LEVELS_PER_RARITY)}
function evolveWeapon(id){
 if(!evolutionReady(id))return false;
 const tier=rarityIndex(id)+1,cost=RARITIES[tier].cost;if(save.brains<cost)return false;
 save.brains-=cost;save.rarities[id]=tier;save.upgrades[id]={};persist();return true
}
function stats(id=save.equipped,overrides={}){
 const g=GUNS.find(x=>x.id===id)||GUNS[0],tier=rarityIndex(g.id),r=RARITIES[tier],level=k=>overrides[k]??localUpgrade(g.id,k),old=k=>Math.min(5,tier*5+level(k)),advanced=k=>Math.max(0,tier*5+level(k)-5);
 const piercingPoints=old('pierce')/2+advanced('pierce')*.20;
 return {...g,rarity:r,rarityRank:tier,damage:Math.round(g.damage*(1+.18*old('damage')+.10*advanced('damage')+.12*tier)),rate:g.rate*(1+.12*old('rate')+.045*advanced('rate')+.025*tier),mag:g.mag+Math.round(g.mag*(.16*old('mag')+.075*advanced('mag'))),reload:g.reload/(1+.17*old('reload')+.08*advanced('reload')),crit:Math.min(.70,.05+.06*old('crit')+.012*advanced('crit')),pierce:(g.basePierce||0)+Math.floor(piercingPoints+1e-8),pierceChance:piercingPoints-Math.floor(piercingPoints+1e-8)}
}
function heroReloadTime(base,hero){return base*(heroData(hero).reloadMultiplier||1)}
function heroDamage(base,player){const h=heroData(player.hero),passive=h.damageMultiplier&&player.hp<h.hpThreshold?h.damageMultiplier:1,boost=player.skillRemaining>0?(h.active.damageBoost||0):0;return base*(passive+boost)}
function heroSpeed(player){const h=heroData(player.hero);return 157*((player.skillRemaining>0?h.active.speedMultiplier:0)||h.speedMultiplier||1)}
function heroIncomingDamage(base,player){const h=heroData(player.hero);return base*((player.skillRemaining>0?h.active.incomingMultiplier:0)||h.incomingMultiplier||1)}
function heroFireRate(base,player){const h=heroData(player.hero);return base*(h.fireRateMultiplier||1)*(1+(player.skillRemaining>0?(h.active.rateBoost||0):0))}
function repairNearby(player,defenses,dt){
 const h=heroData(player.hero);let count=0;if(!h.repairRate)return count;
 for(const b of defenses){
  if(b.hp<=0||b.hp>=b.max||Math.hypot(b.x-player.x,b.y-player.y)>h.repairRadius)continue;
  b.hp=Math.min(b.max,b.hp+b.max*h.repairRate*dt);count++;
 }
 return count;
}
function emergencyRepair(player,defenses){
 const h=heroData(player.hero);if(!h.active.repairBurst)return 0;let restored=0;
 for(const b of defenses){
  if(b.hp<=0||b.hp>=b.max||Math.hypot(b.x-player.x,b.y-player.y)>h.repairRadius)continue;
  const amount=Math.min(b.max-b.hp,b.max*h.active.repairBurst);b.hp+=amount;restored+=amount;
  floaters.push({x:b.x,y:b.y,z:47,text:'+'+Math.ceil(amount),life:1.05,color:'#b9f4ab'});
 }
 return restored;
}
function activateSkill(){
 if(state!=='game'||paused||placement||p.hp<=0||p.skillCooldown>0||p.skillRemaining>0)return false;
 const a=heroData(p.hero).active;
 if(a.deployTurret){beginPlacement('miniTurret');return !!placement}
 if(window.coopTest?.guest){window.coopTest.skill();return true;}
 if(a.repairBurst&&!emergencyRepair(p,buildings)){displayToast('Aucune défense endommagée à proximité');return false}
 p.skillRemaining=a.duration;p.skillCooldown=a.duration+a.cooldown;
 if(a.rateBoost)p.shoot=Math.min(p.shoot,1/heroFireRate(gun.rate,p));
 displayToast(a.name);playSound('coin');updateSkillHud();return true;
}
function tickHeroSkill(dt){
 p.skillRemaining=Math.max(0,(p.skillRemaining||0)-dt);
 p.skillCooldown=Math.max(0,(p.skillCooldown||0)-dt);
}
function updateSkillHud(){
 const h=heroData(p.hero||save.hero),a=h.active,btn=$('heroSkillButton'),remaining=p.skillRemaining||0,cooldown=p.skillCooldown||0,isActive=remaining>0,ready=cooldown<=0&&!isActive;
 btn.style.setProperty('--skill-accent',h.accent);
 const progress=isActive?remaining/a.duration:ready?1:1-Math.min(1,cooldown/a.cooldown);
 btn.style.setProperty('--skill-charge',Math.max(0,progress)*100+'%');
 btn.classList.toggle('charging',!ready&&!isActive);btn.classList.toggle('skillRunning',isActive);btn.disabled=!ready||p.hp<=0;
 $('skillIcon').textContent=a.icon;$('skillTimer').textContent=isActive?Math.ceil(remaining)+' s':ready?'PRÊTE':Math.ceil(cooldown)+' s';
 btn.setAttribute('aria-label',(save.lang==='en'?english(a.name):a.name)+' · '+(isActive?Math.ceil(remaining)+' s':ready?(save.lang==='en'?'Ready':'Prête'):Math.ceil(cooldown)+' s'));
 localize(btn);
}
let repairingCount=0;
let heroPreview=save.hero,heroAngle=-1.85,heroDrag=null;
let state='menu',phase='prep',paused=false,wave=1,spawnLeft=0,spawnTimer=0,bossSpawned=false,kills=0,runGold=0,runBrains=0,materials=120,meds=1,autoWave=false,autoRemaining=5,demolitionMode=false,demolitionTarget=null;
let p={x:CX,y:CY,hp:100,angle:-1,ammo:12,shoot:0,reload:0,step:0,flash:0,inv:0,z:0,vz:0,jumpBuffer:0}, gun=stats(), enemies=[],buildings=[],shots=[],particles=[],floaters=[];
let W=innerWidth,H=innerHeight,DPR=1,zoom=1,cam={x:CX,y:CY},selected=null,placement=null,inspected=save.equipped,toastTime=0,last=performance.now(),time=0,uiTime=0;
const GAME_ELEV=42*Math.PI/180;
let viewYaw=0,viewElev=GAME_ELEV,viewZoom=.88;const ZOOM_DEFAULT=.88,ZOOM_MIN=.36,ZOOM_MAX=1.65;const joystick={x:0,y:0,id:null,originX:0,originY:0},look={x:0,y:0,id:null,originX:0,originY:0,mode:null,tap:false,dragged:false},buildDrag={id:null,owner:null,mode:null,last:0,lastX:0,lastY:0,lastGX:0,lastGY:0,lastCX:0,lastCY:0},keys={};let audio=null;
function playSound(kind){if(!save.sound)return;try{audio=audio||new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume();const now=audio.currentTime, o=audio.createOscillator(),gain=audio.createGain();o.connect(gain);gain.connect(audio.destination);if(kind==='shot'){o.type='triangle';o.frequency.setValueAtTime(115,now);o.frequency.exponentialRampToValueAtTime(32,now+.07);gain.gain.setValueAtTime(.055,now);gain.gain.exponentialRampToValueAtTime(.001,now+.085);o.start(now);o.stop(now+.09)}else{o.type='sine';o.frequency.setValueAtTime(kind==='coin'?680:180,now);o.frequency.exponentialRampToValueAtTime(kind==='coin'?980:80,now+.14);gain.gain.setValueAtTime(.07,now);gain.gain.exponentialRampToValueAtTime(.001,now+.17);o.start(now);o.stop(now+.18)}}catch(e){}}
function resize(){W=innerWidth;H=innerHeight;DPR=Math.min(devicePixelRatio||1,2);cvs.width=W*DPR;cvs.height=H*DPR;zoom=clamp(H/380,.95,1.45);if(H>W)zoom=.93;}
window.addEventListener('resize',resize);resize();
function show(id,on=true){$(id).classList.toggle('hidden',!on)}
function updateMenu(){ $('bank').textContent=save.gold;$('bankBrains').textContent=save.brains;$('missionHero').textContent=heroData(save.hero).name;$('record').textContent=save.best;$('missionName').textContent=activeMap().name;renderMapPicker();localize($('menu'))}
function renderMapPicker(){const list=$('mapList');list.innerHTML=MAPS.map((m,i)=>'<button class="mapCard '+(i===mapIndex?'active':'')+'" data-map="'+i+'" aria-pressed="'+(i===mapIndex)+'"><div class="mapThumb '+m.id+'"><span>'+m.icon+'</span></div><div><b>'+m.name+'</b><small>'+m.sub+'</small><small class="mapRecord">Record : '+(save.mapRecords?.[m.id]||0)+' vagues</small></div></button>').join('');document.querySelectorAll('[data-map]').forEach(btn=>{const m=MAPS[Number(btn.dataset.map)],thumb=btn.querySelector('.mapThumb');if(m.thumb&&thumb){thumb.classList.add('mapImage');thumb.style.backgroundImage='url('+m.thumb+')'}btn.onclick=()=>selectMap(Number(btn.dataset.map))})}
function selectMap(i){if(state!=='menu'||i===mapIndex||!MAPS[i])return;mapIndex=i;save.map=activeMap().id;persist();terrainGen();window.zone3D?.reloadMap?.();updateMenu()}
function setZoom(z){viewZoom=clamp(z,ZOOM_MIN,ZOOM_MAX);$('zoomReset').textContent=Math.round(viewZoom/ZOOM_DEFAULT*100)+'%';$('zoomIn').disabled=viewZoom>=ZOOM_MAX-.005;$('zoomOut').disabled=viewZoom<=ZOOM_MIN+.005}

function menu(){closeDefensePanel();closeDemolition();window.tactical?.close?.(false);zoomHold=null;resetDualZoom();resetJoystick();resetLook();resetBuildDrag();state='menu';paused=false;window.squadFriends?.presence();show('menu');show('hud',false);show('armoryScreen',false);show('heroScreen',false);show('modal',false);show('buildTray',false);selected=null;placement=null;show('placementUI',false);$('hud').classList.remove('placing');$('lookZone').setAttribute('aria-label','Joystick de la caméra');updateMenu();localize($('app'))}
function begin(){closeDefensePanel();closeDemolition();window.tactical?.close?.(false);zoomHold=null;resetDualZoom();resetJoystick();resetLook();resetBuildDrag();viewYaw=0;viewElev=GAME_ELEV;setZoom(ZOOM_DEFAULT);gun=stats();gun.reload=heroReloadTime(gun.reload,save.hero);repairingCount=0;state='game';phase='prep';window.squadFriends?.presence();paused=false;wave=1;kills=0;runGold=0;runBrains=0;autoWave=false;autoRemaining=5;materials=120;meds=1;enemies=[];buildings=[];shots=[];particles=[];floaters=[];selected=null;placement=null;show('placementUI',false);$('hud').classList.remove('placing');$('lookZone').setAttribute('aria-label','Joystick de la caméra');spawnLeft=0;bossSpawned=false;p={hero:save.hero,skillRemaining:0,skillCooldown:0,x:CX,y:CY,hp:100,angle:-Math.PI/2,ammo:gun.mag,shoot:0,reload:0,step:0,flash:0,inv:0,z:0,vz:0,jumpBuffer:0};Object.assign(p,freePoint(p.x,p.y,13));cam={x:p.x,y:p.y};show('menu',false);show('armoryScreen',false);show('heroScreen',false);show('modal',false);show('hud');show('buildTray',false);show('prep');jumpStep(0);displayToast('Prépare tes défenses');updateHud();playSound('coin')}
function displayToast(t){$('toast').textContent=t;localize($('toast'));$('toast').classList.add('show');toastTime=2.4}
function launch(fromAuto=false){if(window.coopTest?.guest)return;
 if(state!=='game'||phase!=='prep'||paused||window.tactical?.active())return;
 // Upgrades are preparation-only. Normal building, placement and demolition also work during combat.
 window.coopTest?.resetReady?.();closeDefensePanel();
 if(!fromAuto){cancelPlacement();closeDemolition();show('buildTray',false)}
 autoRemaining=5;phase='fight';spawnLeft=7+wave*3+Math.floor(wave*wave/7);spawnTimer=.25;bossSpawned=false;show('prep',false);displayToast('La horde approche !')
}
function waveReward(n){return 25+5*(n-1)}
function brainReward(n,oldRecord){return n%5===0?(n>oldRecord?n:Math.round(n*.4)):0}
function grantCompletedWave(completed){const map=activeMap().id,oldRecord=save.mapRecords?.[map]||0,reward=waveReward(completed),brains=brainReward(completed,oldRecord);save.gold+=reward;runGold+=reward;save.brains+=brains;runBrains+=brains;save.best=Math.max(save.best,completed);save.mapRecords=save.mapRecords||{};save.mapRecords[map]=Math.max(oldRecord,completed);persist();}
function endWave(){
 const completed=wave,reward=waveReward(completed),map=activeMap().id,oldRecord=save.mapRecords?.[map]||0,brains=brainReward(completed,oldRecord);
 grantCompletedWave(completed);
 const scrap=60+completed*8;if(window.coopTest?.active)window.coopTest.waveReward(scrap);else materials+=scrap;if(window.coopTest?.active&&p.hp<=0){window.coopTest.respawn()}else p.hp=Math.min(100,p.hp+15);if(window.coopTest?.active&&window.coopTest.ally?.hp<=0)window.coopTest.respawn();if(completed%3===0){meds++;window.coopTest?.addMed?.();}
 playSound('coin');wave++;phase='prep';autoRemaining=5;p.ammo=gun.mag;p.reload=0;show('prep');if(!$('buildTray').classList.contains('hidden'))renderBuild();
 displayToast('+'+reward+' Berry'+(brains?' · +'+brains+' cerveau'+(brains>1?'x':''):'')+' · +'+scrap+' matériaux');updateHud();
}
function autoBlocked(){return paused||!!window.tactical?.active()}
function toggleAutoWave(){if(window.coopTest?.active){window.coopTest.toggleAuto();return}if(state!=='game'||paused)return;autoWave=!autoWave;autoRemaining=5;displayToast(autoWave?'Mode automatique activé':'Mode automatique désactivé');updateHud()}
function tickAutoWave(dt){if(window.coopTest?.guest)return;if(state!=='game'||!autoWave||phase!=='prep'||autoBlocked())return;autoRemaining=Math.max(0,autoRemaining-dt);if(autoRemaining<=0)launch(true)}
function updateAutoHud(){
 const button=$('autoWave');const vote=window.coopTest?.active?window.coopTest.autoVote:autoWave;button.classList.toggle('enabled',vote);button.setAttribute('aria-pressed',String(vote));
 $('autoWaveState').textContent=window.coopTest?.active?(window.coopTest.autoCount+'/2'):autoWave?'OUI':'NON';
 const countdown=autoWave&&phase==='prep'?(autoBlocked()?'Le mode auto est en attente':'Prochaine vague dans '+Math.ceil(autoRemaining)+' s'):'À toi de lancer';
 $('prepHint').textContent=autoWave?'Prochaine vague dans '+Math.ceil(autoRemaining)+' s':'Prends le temps de te préparer.';
 if(phase==='prep')$('waveInfo').textContent=countdown;if(window.coopTest?.active)$('startWave').textContent=(window.coopTest.readyLocal?'ANNULER':'PRÊT')+' · '+window.coopTest.readyCount+'/2';else $('startWave').textContent='LANCER LA VAGUE';
}
function gameOver(){closeDefensePanel();if(state!=='game')return;closeDemolition();resetDualZoom();resetJoystick();resetLook();resetBuildDrag();state='over';window.squadFriends?.presence();paused=true;show('buildTray',false);cancelPlacement();show('prep',false);modal('<div class="eyebrow">MISSION TERMINÉE</div><h2>Tu es tombé.</h2><p>Les Berry et cerveaux gagnés restent dans ton armurerie.</p><div class="stats"><div><b>'+Math.max(0,wave-1)+'</b><span>VAGUES</span></div><div><b>'+kills+'</b><span>ÉLIMINATIONS</span></div><div><b>+'+runGold+'</b><span>BERRY</span></div><div><b>+'+runBrains+'</b><span>CERVEAUX</span></div></div><button class="primary" id="retry">REJOUER <span>▶</span></button><button class="secondary" id="goArmory">ARMURERIE <span>⚙</span></button><button class="secondary" id="goMenu">MENU PRINCIPAL</button>');if(window.coopTest?.active){$('retry').textContent='REJOUER ENSEMBLE';$('retry').onclick=()=>window.coopTest.replay();$('goMenu').textContent='QUITTER LE SALON';}else $('retry').onclick=begin;$('goArmory').onclick=openArmory;$('goMenu').onclick=menu;}
function modal(html,settings=false){const m=$('modal');m.classList.remove('rewardEntry','rewardCompact','rarityGalleryOpen');m.removeAttribute('role');m.removeAttribute('aria-modal');m.removeAttribute('aria-labelledby');m.classList.toggle('settingsOpen',settings);$('modalBody').innerHTML=html;localize($('modalBody'));show('modal')}
function syncRewardViewport(){
 const m=$('modal');if(!m.classList.contains('rewardEntry'))return;
 const v=window.visualViewport,w=v?.width||innerWidth,h=v?.height||innerHeight;
 m.style.setProperty('--reward-x',(v?.offsetLeft||0)+'px');m.style.setProperty('--reward-y',(v?.offsetTop||0)+'px');
 m.style.setProperty('--reward-w',w+'px');m.style.setProperty('--reward-h',h+'px');m.classList.toggle('rewardCompact',h<195);
}
window.addEventListener('resize',syncRewardViewport);
window.visualViewport?.addEventListener('resize',syncRewardViewport);
window.visualViewport?.addEventListener('scroll',syncRewardViewport);
function openRewardEntry(){
 modal('<div class="rewardTitleRow"><h2 id="rewardTitle">Code de récompense</h2><button id="closeReward" type="button" aria-label="Fermer la saisie" title="Fermer la saisie">✕</button></div><form id="rewardForm" class="rewardForm"><input id="rewardCode" type="text" inputmode="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" maxlength="64" enterkeyhint="done" aria-label="Code de récompense" placeholder="'+(save.lang==='en'?'Enter code':'Saisir le code')+'"><button id="redeemCode" type="submit" class="primary">VALIDER</button><div id="codeResult" role="status" aria-live="polite"></div></form>');
 const m=$('modal'),input=$('rewardCode'),result=$('codeResult');
 m.classList.add('rewardEntry');m.setAttribute('role','dialog');m.setAttribute('aria-modal','true');m.setAttribute('aria-labelledby','rewardTitle');
 syncRewardViewport();
 const close=()=>{input.blur();settingsPanel(false);$('openRewardCode').focus({preventScroll:true});if(typeof syncStartup==='function')syncStartup()};
 $('closeReward').onclick=close;
 $('rewardForm').onsubmit=e=>{
  e.preventDefault();const message=redeemCode(input.value),ok=message.startsWith('+');
  result.textContent=message;result.classList.toggle('rewardSuccess',ok);localize(result);
  if(ok){input.blur();updateMenu()}else input.focus({preventScroll:true});
  syncRewardViewport();
 };
 input.oninput=()=>{result.textContent='';result.classList.remove('rewardSuccess')};
 $('modalBody').onkeydown=e=>{if(!m.classList.contains('rewardEntry'))return;if(e.key==='Escape'){e.preventDefault();close()}};
 input.focus({preventScroll:true});syncRewardViewport();
}
// A single settings screen is used from the lobby and while the game is paused.
function sensitivityControl(id,label,axis,value){
 return '<div class="sensitivityBlock"><div class="settingHead"><label for="'+id+'">'+label+'</label><output id="'+id+'Value">'+value+' %</output></div><small class="axisHint">'+axis+'</small><input id="'+id+'" type="range" min="15" max="100" step="5" value="'+value+'" aria-label="'+label+'"></div>'
}
function graphicsSettings(){
 return '<section class="settingsSection graphicsSection" aria-label="GRAPHISMES"><h3>GRAPHISMES</h3><label class="languageSetting"><span>Qualité graphique</span><select id="graphicsQuality" aria-label="Qualité graphique">'+Object.entries(GRAPHICS).map(([id,g])=>'<option value="'+id+'" '+(save.graphics===id?'selected':'')+'>'+g.label+'</option>').join('')+'</select></label><div class="graphicToggles"><label class="zoomSetting"><b>Compteur FPS</b><input type="checkbox" id="fpsEnabled" '+(save.fps?'checked':'')+'></label><label class="zoomSetting"><b>Statistiques réseau</b><input type="checkbox" id="networkStatsEnabled" '+(save.networkStats?'checked':'')+'></label><label class="zoomSetting"><b>Repère central</b><input type="checkbox" id="baseMarkerEnabled" '+(save.baseMarker?'checked':'')+'></label></div></section>'
}
function settingsPanel(inGame=false){
 modal('<div class="settingsHeading"><div class="eyebrow">SQUAD ISLAND</div><h2>'+(inGame?'En pause':'Paramètres')+'</h2></div><div class="settingsGrid"><section class="settingsSection" aria-label="GÉNÉRAL"><h3>GÉNÉRAL</h3>'+languageSetting()+'<label class="zoomSetting soundSetting"><b>Son du jeu</b><input type="checkbox" id="soundEnabled" '+(save.sound?'checked':'')+'></label></section><section class="settingsSection" aria-label="COMMANDES"><h3>COMMANDES</h3>'+sensitivityControl('cameraSensitivityX','Sensibilité horizontale','Gauche / droite',save.cameraSensitivityX)+'<label class="zoomSetting"><div><b>Zoom avec les deux joysticks</b><small>Optionnel : maintiens les pouces rapprochés ou écartés 0,8 s.</small></div><input type="checkbox" id="dualZoomEnabled" '+(save.dualZoom?'checked':'')+'></label></section>'+'<section class="settingsSection keyboardSection"><h3>PLATEFORME ET CLAVIER</h3>'+keyboardSettings()+'</section>'+graphicsSettings()+(!inGame?'<section class="settingsSection codeSection"><h3>CODE DE RÉCOMPENSE</h3><button id="openRewardCode" class="secondary" type="button">Saisir un code</button></section>':'')+'</div><div class="settingsFooter">'+(inGame?'<button class="secondary" id="exitRun">QUITTER LA PARTIE</button><button class="primary" id="resume">REPRENDRE</button>':'<button class="primary" id="closeSettings">TERMINÉ</button>')+'</div>',true);
 bindLanguage();bindKeyboardSettings(inGame);
 $('graphicsQuality').onchange=e=>{if(!GRAPHICS[e.target.value])return;save.graphics=e.target.value;persist();window.zone3D?.reloadMap?.()};
 $('networkStatsEnabled').onchange=e=>{save.networkStats=e.target.checked;persist()};
 $('fpsEnabled').onchange=e=>{save.fps=e.target.checked;persist();updateFPSVisibility()};
 $('baseMarkerEnabled').onchange=e=>{save.baseMarker=e.target.checked;persist()};
 for(const id of ['cameraSensitivityX'])$(id).oninput=e=>{save[id]=normalizeSensitivity(e.target.value);$(id+'Value').textContent=save[id]+' %';persist()};
 $('soundEnabled').onchange=e=>{save.sound=e.target.checked;persist();if(save.sound)playSound('coin')};
 $('dualZoomEnabled').onchange=e=>{save.dualZoom=e.target.checked;resetDualZoom();persist()};
 if(!inGame){$('openRewardCode').onclick=openRewardEntry;$('closeSettings').onclick=()=>show('modal',false);return}
 $('resume').onclick=()=>{paused=false;show('modal',false)};
 $('exitRun').onclick=()=>{modal('<h2>Abandonner la partie ?</h2><p>Les récompenses des vagues terminées sont conservées. Les constructions et la progression de cette partie seront perdues.</p><button class="primary" id="yesExit">QUITTER</button><button class="secondary" id="noExit">ANNULER</button>');$('yesExit').onclick=()=>{if(window.coopTest?.active)$('coopExit').click();else menu()};$('noExit').onclick=pause}
}
function pause(){closeDefensePanel();if(state!=='game'||window.tactical?.active())return;zoomHold=null;resetDualZoom();resetJoystick();resetLook();resetBuildDrag();Object.keys(keys).forEach(k=>keys[k]=false);paused=!window.coopTest?.active;settingsPanel(true)}
function bossHpText(b){return Math.max(0,Math.ceil(b.hp))+' / '+Math.ceil(b.max)}
function updateCoopLifeHud(){
 const c=window.coopTest;let el=$('coopLifeHud');if(!el){el=document.createElement('div');el.id='coopLifeHud';el.setAttribute('role','status');$('hud').appendChild(el)}
 const own=c?.down||0,other=c?.partnerDown||0;el.hidden=!c?.active||(!own&&!other);if(el.hidden)return;
 const partner=c.partner,remaining=Math.max(0,Math.ceil(30-(own||other))),progress=Math.min(100,(c.reviveProgress||0)*25);
 let title=own?(own>=30?'SPECTATEUR · prochaine vague':'À TERRE · '+remaining+' s'):(other>=30?'PARTENAIRE HORS COMBAT':'PARTENAIRE À TERRE · '+remaining+' s');
 let direction='';if(!own&&other<30&&partner){const angle=Math.atan2(partner.y-p.y,partner.x-p.x)-viewYaw;direction=' · '+['→','↘','↓','↙','←','↖','↑','↗'][((Math.round(angle/(Math.PI/4))%8)+8)%8]+' '+Math.round(dist(p,partner))+' u';}
 el.textContent=title+direction+(progress>0?' · Réanimation '+Math.round(progress)+' %':'');el.style.setProperty('--revive-progress',progress+'%');
}
function updateHud(){updateCoopLifeHud();updateReloadIndicator();updateSkillHud();const h=heroData(p.hero||save.hero),rage=h.damageMultiplier&&p.hp<h.hpThreshold,repairing=h.repairRate&&repairingCount>0,passive=$('passiveHUD');passive.textContent=rage?'Rage · +30 % dégâts':repairing?'Réparation en cours':h.short;passive.classList.toggle('triggered',!!(rage||repairing));passive.style.setProperty('--passive-accent',h.accent);$('hudHero').textContent=heroData(p.hero||save.hero).name.toUpperCase(); $('hptext').textContent=window.coopTest?.active&&p.hp<=0?(window.coopTest.down>=30?'SPECTATEUR':'À TERRE · '+Math.max(0,Math.ceil(30-window.coopTest.down))+' s'):Math.ceil(p.hp)+' / 100';$('hpfill').style.width=clamp(p.hp,0,100)+'%';$('hpfill').style.background=p.hp<30?'#dc6656':'#92bd88';$('waveLabel').textContent='VAGUE '+wave;$('phaseLabel').textContent=phase==='prep'?'PRÉPARATION':bossSpawned?'BOSS':'SURVIE';$('waveInfo').textContent=phase==='prep'?'À toi de lancer':(enemies.length+spawnLeft+(bossSpawned?0:1))+' ennemis';$('gold').textContent=save.gold;$('brains').textContent=save.brains;updateAutoHud();updateDemolitionHUD();$('materials').textContent=materials;$('currentGun').textContent=gun.name.toUpperCase();$('currentGun').style.color=gun.rarity.color;$('ammo').textContent=p.ammo;$('mag').textContent='/ '+gun.mag;$('reloadLabel').textContent=p.reload>0?'RECHARGEMENT...':'TIR AUTOMATIQUE';$('medCount').textContent=meds+' SOIN'+(meds>1?'S':'');$('heal').disabled=meds<=0||p.hp>=100||p.hp<=0;if(placement)refreshPlacement();const b=enemies.find(e=>e.type==='boss');show('bossbar',!!b);if(b){$('bossname').textContent=b.name;$('bossHealth').textContent=bossHpText(b);$('bossfill').style.width=100*b.hp/b.max+'%'}localize($('hud'))}
const BUILDS=[...WALL_TIERS.map(wallDef),{id:'turret',name:'Tourelle',cost:70,hp:turretValue({},'hp'),rad:27,w:49,d:49,icon:'⌖',desc:'Tire automatiquement'},{id:'wire',name:'Barbelés',cost:25,hp:80,rad:34,w:64,d:18,icon:'≋',desc:'Ralentit de 35 %'}];
const MINI_TURRET={id:'miniTurret',name:'Mini-tourelle',cost:0,hp:120,rad:19,w:34,d:34,icon:'⌖',skillTurret:true};
function buildDefinition(id){return id===MINI_TURRET.id?MINI_TURRET:BUILDS.find(b=>b.id===id)}
let buildCategory='walls';
function renderBuild(){
 $('buildCategories').innerHTML=[['walls','Barricades'],['turrets','Tourelles'],['traps','Pièges']].map(([id,label])=>'<button data-category="'+id+'" aria-pressed="'+(id===buildCategory)+'">'+label+'</button>').join('');
 $('buildCategories').querySelectorAll('button').forEach(btn=>btn.onclick=()=>{buildCategory=btn.dataset.category;renderBuild()});
 $('buildItems').innerHTML=BUILDS.filter(b=>buildCategory==='walls'?isWall(b):buildCategory==='turrets'?b.id==='turret':b.id==='wire').map(buildCandidate).map(b=>'<button class="builditem" data-build="'+b.id+'" '+(materials<b.cost?'disabled':'')+'><span class="buildIcon">'+b.icon+'</span><div><b>'+b.name+'</b><small>'+b.desc+'</small><strong>'+b.cost+' ▥</strong></div></button>').join('');
 document.querySelectorAll('[data-build]').forEach(x=>bindGameButton(x,()=>beginPlacement(x.dataset.build)));
 buildToggles($('buildToggles'));
 $('buildHint').textContent='Choisis une défense : elle reste devant toi.';localize($('buildTray'))}
function defenseRefund(b){return Math.max(0,Math.floor((b.cost||0)*.20))}
function updateDemolitionHUD(){
 if(!demolitionMode)return;
 if(demolitionTarget&&(!buildings.includes(demolitionTarget)||demolitionTarget.hp<=0))demolitionTarget=null;
 const b=demolitionTarget;
 $('demolitionName').textContent=b?b.name:'Sélectionne une défense';
 $('demolitionRefund').textContent=b?'+'+defenseRefund(b)+' ▥':'—';
 $('demolitionConfirm').disabled=!b;
 localize($('demolitionUI'));
}
function closeDemolition(){demolitionMode=false;demolitionTarget=null;show('demolitionUI',false);$('hud').classList.remove('demolishing')}
function beginDemolition(){if(state!=='game'||paused)return;cancelPlacement();show('buildTray',false);demolitionMode=true;demolitionTarget=null;show('demolitionUI');$('hud').classList.add('demolishing');updateDemolitionHUD()}
function chooseDemolition(e){
 if(!demolitionMode)return false;
 const g=groundAt(e),hits=[];
 for(const b of buildings){if(b.hp<=0)continue;
  const proj=window.zone3D?.project?.(b.x,b.y,b.id==='sand'?22:b.id==='wall'?20:18),foot=!!g&&footprint(b,g.x,g.y,13);
  const px=proj?Math.hypot(e.clientX-proj.x,e.clientY-proj.y):Infinity;
  if(foot||px<24)hits.push({b,score:foot?(g?dist(b,g):0):px+60});
 }
 hits.sort((a,b)=>a.score-b.score);demolitionTarget=hits[0]?.b||null;updateDemolitionHUD();if(!demolitionTarget)displayToast('Aucune défense à cet endroit');return true;
}
function confirmDemolition(){
 const b=demolitionTarget;if(state!=='game'||paused||!demolitionMode||!b||b.hp<=0||!buildings.includes(b))return false;
 if(window.coopTest?.active){window.coopTest.action('demolish',b);demolitionTarget=null;return true}const amount=defenseRefund(b);materials+=amount;buildings=buildings.filter(x=>x!==b);demolitionTarget=null;
 displayToast('Défense démontée · +'+amount+' ▥');updateHud();return true;
}
function footprint(b,x,y,r=0){const a=b.angle||0,c=Math.cos(a),s=Math.sin(a),dx=x-b.x,dy=y-b.y,lx=c*dx+s*dy,ly=-s*dx+c*dy,hx=b.w/2,hy=b.d/2,qx=clamp(lx,-hx,hx),qy=clamp(ly,-hy,hy);return Math.hypot(lx-qx,ly-qy)<=r}
function pushFrom(b,x,y,r){const a=b.angle||0,c=Math.cos(a),s=Math.sin(a),dx=x-b.x,dy=y-b.y,lx=c*dx+s*dy,ly=-s*dx+c*dy,hx=b.w/2+r,hy=b.d/2+r;if(Math.abs(lx)>=hx||Math.abs(ly)>=hy)return {x,y};let nx=lx,ny=ly;if(hx-Math.abs(lx)<hy-Math.abs(ly))nx=(lx>=0?1:-1)*hx;else ny=(ly>=0?1:-1)*hy;return {x:b.x+c*nx-s*ny,y:b.y+s*nx+c*ny}}
function intersects(a,b){const ua=[Math.cos(a.angle||0),Math.sin(a.angle||0)],va=[-ua[1],ua[0]],ub=[Math.cos(b.angle||0),Math.sin(b.angle||0)],vb=[-ub[1],ub[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1],d=[b.x-a.x,b.y-a.y];for(const u of [ua,va,ub,vb]){if(Math.abs(dot(d,u))>Math.abs(dot(ua,u))*a.w/2+Math.abs(dot(va,u))*a.d/2+Math.abs(dot(ub,u))*b.w/2+Math.abs(dot(vb,u))*b.d/2+4)return false}return true}
// The preview is attached to camera-forward, not the movement or auto-aim heading.
function placementHeading(){return window.zone3D?.ready?viewYaw:0}
function currentPreview(){if(!placement)return null;const b=buildDefinition(placement.id),yaw=placementHeading();return snapWall({...buildCandidate(b),x:p.x+Math.sin(yaw)*PLACE_DISTANCE,y:p.y-Math.cos(yaw)*PLACE_DISTANCE,angle:yaw+placement.angle,max:b.hp,preview:true})}
function placementReason(b,existing=null,actor=p){if(b.skillTurret&&!existing&&(!heroData(actor.hero).active.deployTurret||actor.skillCooldown>0))return 'Compétence en récupération';if(materials<b.cost)return 'Matériaux insuffisants';if(islandNorm(b.x,b.y)>.87)return 'Hors de la zone de construction';const partner=window.coopTest?.partner;
 if(footprint(b,actor.x,actor.y,17))return 'Trop près de toi';
 const other=actor===p?partner:p;
 if(other&&footprint(b,other.x,other.y,17))return 'Trop près du coéquipier';if(buildings.some(o=>o!==existing&&o.hp>0&&!(b.skillTurret&&!existing&&o.skillTurret)&&intersects(b,o)&&!joinedWalls(b,o)))return 'Une défense occupe cet endroit';if(enemies.some(e=>footprint(b,e.x,e.y,e.rad+4)))return 'Un zombie bloque le placement';if(buildHitsTerrain(b))return 'Un obstacle occupe cet endroit';return ''}
function beginPlacement(id){let b=buildDefinition(id);if(!b||materials<buildPrice(b)||state!=='game'||paused||(b.skillTurret&&(!heroData(p.hero).active.deployTurret||p.skillCooldown>0)))return;closeDefensePanel();closeDemolition();resetLook();selected=id;placement={id,angle:0};show('buildTray',false);show('placementUI');$('hud').classList.add('placing');$('lookZone').setAttribute('aria-label','Joystick de la caméra : glisser pour orienter la vue, centre pour poser');$('placeName').textContent=b.name;$('placeCost').textContent=b.skillTurret?'GRATUIT':b.cost+' ▥';refreshPlacement()}
function cancelPlacement(){resetLook();resetBuildDrag();placement=null;selected=null;show('placementUI',false);$('hud').classList.remove('placing');$('lookZone').setAttribute('aria-label','Joystick de la caméra')}
function refreshPlacement(){if(!placement)return;const b=currentPreview(),reason=placementReason(b);$('placeCost').textContent=b.skillTurret?'GRATUIT':b.cost+' ▥';$('placeInfo').textContent=reason||(b.snapped?'Raccord aimanté':'Emplacement disponible');$('placeInfo').className=reason?'invalid':'valid';$('confirmPlace').setAttribute('aria-disabled',reason?'true':'false');$('confirmPlace').classList.toggle('blocked',!!reason);localize($('placementUI'));localize($('lookZone'))}
function rotatePlacement(delta){if(placement&&!paused&&state==='game'){placement.angle=(placement.angle+delta+TAU)%TAU;refreshPlacement()}}
function confirmPlacement(){if(!placement||paused||state!=='game')return;const b=currentPreview(),reason=placementReason(b);if(reason){displayToast(reason);return}if(window.coopTest?.active){if(!window.coopTest.build(b))return;if(!canChain(b,window.coopTest.guest?b.cost:0))cancelPlacement();return}materials-=b.cost;const {preview,...built}=b;if(b.skillTurret){buildings=buildings.filter(o=>!o.skillTurret);p.skillCooldown=heroData(p.hero).active.cooldown;}buildings.push({...built,hp:b.max,fire:0});if(!canChain(b))cancelPlacement();displayToast(b.name+' construite');updateHud();playSound('coin')}
function repair(b){if(window.coopTest?.active){window.coopTest.action('repair',b);return}const price=Math.ceil((b.max-b.hp)/5);if(price<=0){displayToast('Défense intacte');return;}const paid=Math.min(price,Math.floor(materials));if(paid<=0){displayToast('Matériaux insuffisants');return}materials-=paid;b.hp=Math.min(b.max,b.hp+paid*5);displayToast('Défense réparée · -'+paid);updateHud()}
function standingWall(x,y,height){
 if(height<=0)return null;
 let support=null,top=0;
 for(const b of buildings){
  if(b.hp<=0)continue;
  const h=wallTop(b);
  if(h>top&&h<=height+.25&&footprint(b,x,y)){support=b;top=h}
 }
 return support
}
function playerFloor(x,y,z){return Math.max(stepFloor(x,y,z),wallTop(standingWall(x,y,z)))}
function takeOff(){
 p.vz=JUMP_SPEED;p.jumpBuffer=0;p.wallSupport=null;p.landing=0;
 $('jump').classList.add('recovering');$('jump').setAttribute('aria-disabled','true')
}
function jump(){
 if(state!=='game'||paused||p.hp<=0)return;
 const aboveFloor=p.z-playerFloor(p.x,p.y,p.z);
 if(p.vz!==0||aboveFloor>.1){
  if(p.vz<0&&aboveFloor<=-p.vz*JUMP_BUFFER+.5*JUMP_GRAVITY*JUMP_BUFFER*JUMP_BUFFER)p.jumpBuffer=JUMP_BUFFER;
  return
 }
 takeOff()
}
function jumpStep(dt,nx=p.x,ny=p.y){
 const requested=p.jumpBuffer>0;p.jumpBuffer=Math.max(0,p.jumpBuffer-dt);
 p.landing=Math.max(0,(p.landing||0)-dt);
 if(p.wallSupport?.hp>0&&buildings.includes(p.wallSupport)&&footprint(p.wallSupport,p.x,p.y)){
  p.z=wallTop(p.wallSupport)
 }
 const previous=p.z;
 if(p.vz!==0||previous>playerFloor(p.x,p.y,previous)+.1){
  p.z+=p.vz*dt-.5*JUMP_GRAVITY*dt*dt;p.vz-=JUMP_GRAVITY*dt
 }
 if(nx!==p.x||ny!==p.y){
  const next=moveSolid(p.x,p.y,nx,ny,PLAYER_RADIUS,.89,Math.max(previous,p.z),true);
  p.x=next.x;p.y=next.y
 }
 const support=p.vz<=0?standingWall(p.x,p.y,previous):null;
 const floor=Math.max(wallTop(support),stepFloor(p.x,p.y,Math.max(p.z,previous)));
 p.wallSupport=null;
 if(p.vz<=0&&p.z<=floor+.01){
  if(p.vz<0){
   p.landing=LANDING_DURATION;
   for(let i=0;i<5;i++)particles.push({x:p.x,y:p.y,z:floor+2,vx:rand(-27,27),vy:rand(-27,27),vz:rand(7,22),life:.24,color:'#c2b9a2',size:rand(1.5,3)})
  }
  p.z=floor;p.vz=0;p.wallSupport=support;
  if(requested)takeOff()
 }
 // Falling beside a wall may leave the player's feet outside the top but their body inside its side.
 if(p.vz<0){
  for(const b of buildings){
   const top=wallTop(b);
   if(b.hp<=0||p.z>=top-.25||previous<top-.25||!footprint(b,p.x,p.y,PLAYER_RADIUS))continue;
   const out=pushFrom(b,p.x,p.y,PLAYER_RADIUS+.25);
   if(!walkSolidAt(out.x,out.y,PLAYER_RADIUS,Math.max(0,p.z))&&islandNorm(out.x,out.y)<=.89){
    p.x=out.x;p.y=out.y
   }
  }
 }
 const busy=p.vz!==0||p.z>playerFloor(p.x,p.y,p.z)+.1;const button=$('jump');
 button.classList.toggle('recovering',busy);button.setAttribute('aria-disabled',busy?'true':'false')
}
let reloadShown=false,reloadTimeText='';
function updateReloadIndicator(){
 const active=state==='game'&&p.reload>0;
 if(active!==reloadShown){show('reloadIndicator',active);reloadShown=active}
 if(!active)return;
 const remaining=clamp(p.reload/gun.reload,0,1),node=$('reloadIndicator');
 node.style.setProperty('--reload-progress',((1-remaining)*100).toFixed(2)+'%');
 const label=(Math.ceil(p.reload*10)/10).toFixed(1)+' s';
 if(label!==reloadTimeText){$('reloadSeconds').textContent=label;reloadTimeText=label}
 node.setAttribute('aria-valuenow',String(Math.round((1-remaining)*100)));
}
function reload(){if(state==='game'&&!paused&&p.reload<=0&&p.ammo<gun.mag){p.reload=gun.reload;updateReloadIndicator()}}
function heal(){if(window.coopTest?.guest){window.coopTest.heal();return;}if(state==='game'&&!paused&&meds&&p.hp>0&&p.hp<100){p.hp=Math.min(100,p.hp+50);meds--;displayToast('+50 points de vie');updateHud()}}
function gunArt(g,rank=rarityIndex(g.id),large=false){
 const path='weapon-photo/'+g.id+'.webp';
 return '<span class="weaponPhoto rank-'+rank+(large?' photoLarge':'')+'" style="--photo:url('+path+')"><img class="weaponPortrait" src="'+path+'" alt="'+g.name+'" decoding="async" draggable="false"><span class="weaponFinish" aria-hidden="true"></span></span>';
}
function legacyGunArt(g,rank){
 return '<img class="weaponPortrait" src="weapon-art/'+g.id+'-'+rank+'.webp" alt="'+g.name+'" decoding="async" draggable="false">';
}
function showRarityGallery(g,mode='photo'){
 modal('<div class="rarityGalleryHead"><div><div class="eyebrow">'+g.name+'</div><h2>Aperçu des raretés</h2></div><button id="closeRarityGallery" class="secondary" aria-label="Fermer">✕</button></div><div class="rarityViewTabs"><button id="photoRarities" class="secondary" aria-pressed="'+(mode==='photo')+'">Photos</button><button id="conceptRarities" class="secondary" aria-pressed="'+(mode==='3d')+'">Concepts 3D</button>'+(mode==='photo'?'<small>Photographies et finitions graphiques</small>':'')+'</div><div class="rarityGallery">'+RARITIES.map((r,i)=>'<div class="rarityPreview" style="--rarity:'+r.color+'">'+(mode==='photo'?gunArt(g,i):legacyGunArt(g,i))+'<b style="color:'+r.color+'">'+r.name+'</b>'+(i===rarityIndex(g.id)?'<small>Rareté actuelle</small>':'')+'</div>').join('')+'</div>');
 $('modal').classList.add('rarityGalleryOpen');$('closeRarityGallery').onclick=()=>{$('modal').classList.remove('rarityGalleryOpen');show('modal',false)};
 $('photoRarities').onclick=()=>showRarityGallery(g,'photo');$('conceptRarities').onclick=()=>showRarityGallery(g,'3d');
}
const PHOTO_CREDITS=[
 ['P9 Sentinel','HKUSP_P10_noBG.png','Dybdal / Miroslav Pragl','3.0'],
 ['Viper 9','HK_MP5_noBG.png','Dybdal / Mattes','3.0'],
 ['Marauder','Mossberg_Maverick_88.png','Dybdal','4.0'],
 ['Falcon M4','M4A1-flattop.png','U.S. Government',''],
 ['FAMAS F1','FAMAS_Assaultrifle_FRA_noBG.png','David Monniaux / Auge=mit','4.0'],
 ['Spectre LR','Haenel_RS9_noBG.png','Reise Reise','4.0'],
 ['Atlas LMG','HK_MG4_01_noBG.png','Spike78','4.0']
];
function showPhotoCredits(){
 modal('<div class="rarityGalleryHead"><h2>Crédits photos</h2><button id="closePhotoCredits" class="secondary" aria-label="Fermer">✕</button></div><div class="photoCredits"><p>Photographies recadrées et redimensionnées en WebP. Finitions graphiques de rareté superposées dans le jeu. Les adaptations des photographies restent sous leurs licences respectives.</p>'+PHOTO_CREDITS.map(([name,file,author,license])=>'<div><b>'+name+'</b><small>'+author+' · <a target="_blank" rel="noopener noreferrer" href="https://commons.wikimedia.org/wiki/File:'+file+'">Source</a> · '+(license?'<a target="_blank" rel="noopener noreferrer" href="https://creativecommons.org/licenses/by-sa/'+license+'/">CC BY-SA '+license+'</a>':'<span>Domaine public</span>')+'</small></div>').join('')+'</div>');
 $('modal').classList.add('rarityGalleryOpen');$('closePhotoCredits').onclick=()=>{$('modal').classList.remove('rarityGalleryOpen');show('modal',false)};
}

function openHeroes(){state='heroes';paused=false;heroPreview=save.hero;heroAngle=-1.85;show('menu',false);show('armoryScreen',false);show('hud',false);show('modal',false);show('heroScreen');renderHeroes()}
function renderHeroes(){
 const h=heroData(heroPreview);$('heroBank').textContent=save.gold;$('heroBrains').textContent=save.brains;$('heroName').textContent=h.name;$('heroRole').textContent=h.role;$('heroPassiveName').textContent=h.passive;$('heroPassiveEffect').textContent=h.effect;$('heroActiveName').textContent=h.active.name;$('heroActiveEffect').textContent=h.active.effect;$('heroActiveCooldown').textContent=h.active.cooldown+' s';$('heroScreen').style.setProperty('--hero-accent',h.accent);
 $('heroStatus').textContent=save.hero===h.id?'ÉQUIPÉ':'';
 $('heroEquip').textContent=save.hero===h.id?'CONTINUER':'SÉLECTIONNER';
 $('heroList').innerHTML=HEROES.map((c,i)=>'<button class="heroCard '+(c.id===h.id?'selected':'')+'" data-hero="'+c.id+'" aria-pressed="'+(c.id===h.id)+'" style="--card-accent:'+c.accent+'"><span class="heroMark">'+['▰','◆','✦','⬢','⚙'][i]+'</span><div><b>'+c.name+'</b><small>'+c.role+'</small></div>'+(save.hero===c.id?'<span class="heroCheck">✓</span>':'')+'</button>').join('');
 document.querySelectorAll('[data-hero]').forEach(btn=>btn.onclick=()=>{heroPreview=heroData(btn.dataset.hero).id;heroAngle=-1.85;renderHeroes()});localize($('heroScreen'))
}
function equipHero(deploy=false){save.hero=heroPreview;persist();if(deploy)begin();else menu()}
$('heroes').onclick=openHeroes;$('heroBack').onclick=menu;$('heroEquip').onclick=()=>equipHero();$('heroDeploy').onclick=()=>equipHero(true);
const heroViewport=$('heroViewport');
heroViewport.addEventListener('pointerdown',e=>{if(e.target.closest?.('button')||heroDrag!==null)return;heroDrag={id:e.pointerId,x:e.clientX};try{heroViewport.setPointerCapture(e.pointerId)}catch(_){};e.preventDefault()});
heroViewport.addEventListener('pointermove',e=>{if(heroDrag?.id!==e.pointerId)return;heroAngle=(heroAngle+(e.clientX-heroDrag.x)*.018)%TAU;heroDrag.x=e.clientX;e.preventDefault()});
for(const evt of ['pointerup','pointercancel','lostpointercapture'])heroViewport.addEventListener(evt,e=>{if(heroDrag?.id===e.pointerId)heroDrag=null});
$('heroLeft').onclick=()=>{heroAngle-=Math.PI/4};$('heroRight').onclick=()=>{heroAngle+=Math.PI/4};
heroViewport.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){heroAngle+=(e.key==='ArrowLeft'?-1:1)*Math.PI/8;e.preventDefault();e.stopPropagation()}});
function openArmory(){state='armory';paused=false;show('heroScreen',false);show('menu',false);show('hud',false);show('modal',false);show('armoryScreen');inspected=save.equipped;renderArmory()}
function renderArmory(){
 if(typeof save.brains==='string'&&save.brains.trim()!==''&&Number.isFinite(Number(save.brains)))save.brains=Number(save.brains);
 $('armBank').textContent=save.gold;$('armBrains').textContent=save.brains;
 $('guns').innerHTML=GUNS.map(g=>{const r=rarityOf(g.id);return '<button class="gunCard '+(g.id===inspected?'active':'')+'" style="--rarity:'+r.color+'" data-gun="'+g.id+'">'+gunArt(g)+'<b>'+g.name+'</b><span class="rarityTag">'+r.name+'</span><small>'+g.kind+' · <span class="price">'+(save.owned.includes(g.id)?g.id===save.equipped?'Équipée':'Possédée':g.cost+' 🧠')+'</span></small></button>'}).join('');
 document.querySelectorAll('[data-gun]').forEach(x=>x.onclick=()=>{inspected=x.dataset.gun;renderArmory()});
 const g=stats(inspected),owned=save.owned.includes(g.id),tier=g.rarityRank,r=g.rarity,next=RARITIES[tier+1],progress=UP.reduce((total,a)=>total+localUpgrade(g.id,a.key),0),max=UP.length*LEVELS_PER_RARITY;
 const vals={damage:g.damage+(g.pellets?' × '+g.pellets:''),rate:g.rate.toFixed(1)+' tirs/s',mag:g.mag+' balles',reload:g.reload.toFixed(1)+' s',crit:Math.round(g.crit*100)+' %',pierce:g.pierce+' cibles supplémentaires'+(g.pierceChance>0.001?' + '+Math.round(g.pierceChance*100)+' %':'')};
 const ctl=owned?(save.equipped===g.id?'<button class="primary" disabled>ÉQUIPÉE</button>':'<button id="equip" class="primary">ÉQUIPER</button>'):'<button id="purchase" class="primary" '+(save.brains<g.cost?'disabled':'')+'>ACHETER · '+g.cost+' 🧠</button>';
 const evo=owned?'<div class="rarityProgress"><div><small>Améliorations de ce rang</small><b>'+progress+'/'+max+'</b></div><i><em style="width:'+100*progress/max+'%"></em></i></div>'+(next?'<div class="evolutionBox" style="--next-rarity:'+next.color+'"><small>Prochaine rareté</small><strong>'+next.name+'</strong><button id="evolveWeapon" '+(!evolutionReady(g.id)||save.brains<next.cost?'disabled':'')+'>ÉVOLUER · '+next.cost+' 🧠</button>'+(progress<max?'<small>Améliore toutes les caractéristiques pour évoluer.</small>':'')+'</div>':'<b class="rarityTag">Rareté maximale</b>'):'';
 $('gunDetail').style.setProperty('--rarity',r.color);
 $('gunDetail').innerHTML='<div class="weaponSummary"><div class="rarityTag">'+r.name+'</div><h3>'+g.name+'</h3><div class="weaponShowcase" style="--rarity:'+r.color+'">'+gunArt(g,tier,true)+'<div class="weaponShowcaseActions"><button id="seeRarities" type="button">Voir les raretés</button><button id="photoCredits" type="button">Crédits photos</button></div></div><p>'+g.desc+'</p>'+ctl+evo+'</div><div class="upgrades">'+UP.map(a=>{let level=localUpgrade(g.id,a.key),cost=upgradeCost(g.id,a.key);return '<div class="upgrade"><div><b>'+a.name+'</b><small>'+vals[a.key]+' · Niv. '+level+'/5</small><div class="rankSteps" aria-hidden="true">'+Array.from({length:5},(_,i)=>'<i class="'+(i<level?'filled':'')+'"></i>').join('')+'</div></div><button data-up="'+a.key+'" '+(!owned||level>=5?'disabled':'')+'>'+(level>=5?'MAX':cost+' ●')+'</button></div>'}).join('')+'<button id="openGlobalWeapon" class="secondary globalWeaponButton" '+(!owned||progress>=max?'disabled':'')+'>AMÉLIORATION GLOBALE</button><div id="bulkWeapon" class="bulkWeapon hidden"></div></div>';
 $('seeRarities').onclick=()=>showRarityGallery(g);$('photoCredits').onclick=showPhotoCredits;$('openGlobalWeapon').onclick=()=>renderGlobalWeapon(g.id,'all');
 if($('equip'))$('equip').onclick=()=>{if(!owned)return;save.equipped=g.id;persist();renderArmory()};
 if($('purchase')){
 const button=$('purchase');
 const purchase=()=>{if(save.owned.includes(g.id))return;const balance=Number(save.brains);if(!Number.isFinite(balance)||balance<g.cost){renderArmory();return}save.brains=balance-g.cost;save.owned.push(g.id);save.equipped=g.id;persist();renderArmory();playSound('coin')};
 button.addEventListener('pointerup',e=>{if(e.pointerType==='touch'||e.pointerType==='pen'){e.preventDefault();e.stopPropagation();purchase()}});
 button.addEventListener('click',purchase);
 }
 if($('evolveWeapon'))$('evolveWeapon').onclick=()=>{if(evolveWeapon(g.id)){playSound('coin');renderArmory()}};
 document.querySelectorAll('[data-up]').forEach(btn=>btn.onclick=()=>{bulkCount=1;renderBulkWeapon(g.id,btn.dataset.up)});localize($('armoryScreen'))
}
$('settingsToggle').onclick=()=>settingsPanel(false);
$('play').onclick=begin;$('armory').onclick=openArmory;$('back').onclick=menu;bindGameButton($('startWave'),()=>window.coopTest?.active?window.coopTest.readyWave():launch());bindGameButton($('autoWave'),toggleAutoWave);bindGameButton($('beginDemolition'),beginDemolition);bindGameButton($('demolitionCancel'),closeDemolition);bindGameButton($('demolitionConfirm'),confirmDemolition);bindGameButton($('pause'),pause);$('jump').addEventListener('click',e=>{if(e.detail===0&&!placement)jump()});bindGameButton($('reload'),reload);bindGameButton($('heroSkillButton'),activateSkill);bindGameButton($('heal'),heal);bindGameButton($('build'),()=>{closeDefensePanel();closeDemolition();if(!$('buildTray').classList.contains('hidden')){show('buildTray',false);selected=null}else{cancelPlacement();renderBuild();show('buildTray')}});bindGameButton($('closeBuild'),()=>show('buildTray',false));$('cancelPlace').addEventListener('pointerdown',e=>{e.stopPropagation();try{e.currentTarget.setPointerCapture(e.pointerId)}catch(_){} });$('cancelPlace').addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(placement)cancelPlacement()});bindPlacementButton('rotateLeft',()=>{if(placement)rotatePlacement(-buildRotationStep(buildDefinition(placement.id))*Math.PI/180)});bindPlacementButton('rotateRight',()=>{if(placement)rotatePlacement(buildRotationStep(buildDefinition(placement.id))*Math.PI/180)});$('confirmPlace').addEventListener('click',e=>{if(e.detail===0&&placement&&!paused)confirmPlacement()});$('help').onclick=()=>{modal('<div class="eyebrow">GUIDE DE SURVIE</div><h2>Prends le contrôle.</h2><p>Pose ton pouce n’importe où dans la zone inférieure gauche et fais-le glisser pour bouger (ou ZQSD / WASD / flèches). Ton personnage vise et tire automatiquement sur le zombie le plus proche.</p><p>▥ Ouvre la construction même en courant. La défense choisie reste devant toi, à distance fixe et orientée avec la caméra. Le joystick gauche te déplace ; le droit tourne toujours la vue, même en mode placement. Relâche le joystick droit puis touche son centre POSER pour confirmer. Tu peux aussi faire pivoter la défense sur elle-même en glissant directement dessus ou sur son anneau doré. Maintiens + ou − pour ajuster progressivement le zoom. Le zoom à deux joysticks est optionnel : active-le dans les paramètres puis rapproche ou écarte tes pouces et maintiens-les 0,8 s. Dans les paramètres, règle les sensibilité horizontale de la caméra et active ou désactive le zoom à deux joysticks. Tu peux aussi utiliser les boutons de rotation. Les barricades bloquent le passage. Saute pour te poser dessus. Touche une défense endommagée pendant la préparation pour la réparer.</p><p>↑ Touche brièvement le centre du joystick droit pour sauter pendant un déplacement. Tu peux ressauter dès l’atterrissage, mais les zombies peuvent toujours te toucher. ⟳ Recharge quand tu veux. + soigne 50 points de vie. Prépare-toi sans limite de temps ou active AUTO pour enchaîner les vagues toutes les 5 s. Termine les vagues pour gagner des Berry et des cerveaux aux paliers de record. Les Berry améliorent tes armes, les cerveaux débloquent de nouvelles armes.</p><button id="closeHelp" class="primary">COMPRIS</button>');$('closeHelp').onclick=()=>show('modal',false)};
// Independent pointer streams: movement on the left, camera and placement confirmation on the right.
const zone=$('joystickZone'),j=$('joystick'),stick=$('stick'),lookZone=$('lookZone'),lookPad=$('lookJoystick'),lookStick=$('lookStick');
function jmove(e){
 if(joystick.id!==e.pointerId)return;
 const dx=e.clientX-joystick.originX,dy=e.clientY-joystick.originY,d=Math.hypot(dx,dy),size=j.getBoundingClientRect().width,range=clamp(size*.23,25,34),dead=2;
 const strength=d<=dead?0:Math.pow(clamp((d-dead)/(range-dead),0,1),.82);
 joystick.x=d?dx/d*strength:0;joystick.y=d?dy/d*strength:0;
 const visual=d?Math.min(d,size*.30)/d:0;
 stick.style.transform='translate('+dx*visual+'px,'+dy*visual+'px)';
}
function resetJoystick(){
 endDualTouch('left');const id=joystick.id;joystick.id=null;joystick.x=joystick.y=0;
 if(id!==null&&zone.hasPointerCapture?.(id))zone.releasePointerCapture(id);
 zone.classList.remove('engaged');j.style.left='';j.style.top='';j.style.bottom='';stick.style.transform='';
}
zone.addEventListener('pointerdown',e=>{
 if(state!=='game'||paused||joystick.id!==null||(e.pointerType==='mouse'&&e.button!==0))return;
 if(!insidePad(e,j)&&demolitionMode&&chooseDemolition(e)&&demolitionTarget)return;
 if(!insidePad(e,j)&&beginBuildDrag(e,zone,true))return;
 e.preventDefault();e.stopPropagation();
 const z=zone.getBoundingClientRect(),r=j.getBoundingClientRect(),half=r.width/2;
 joystick.id=e.pointerId;joystick.originX=e.clientX;joystick.originY=e.clientY;joystick.x=joystick.y=0;
 // The actual touch is the origin; keep the visual base inside the screen at the edges.
 j.style.left=clamp(e.clientX-z.left-half,0,Math.max(0,z.width-r.width))+'px';
 j.style.top=clamp(e.clientY-z.top-half,0,Math.max(0,z.height-r.height))+'px';
 j.style.bottom='auto';zone.classList.add('engaged');stick.style.transform='';
 try{zone.setPointerCapture(e.pointerId)}catch(_){}
 startDualTouch('left',e);
});
zone.addEventListener('pointermove',e=>{if(moveBuildDrag(e))return;if(joystick.id===e.pointerId){e.preventDefault();if(!moveDualTouch('left',e))jmove(e)}});
function jend(e){if(endBuildDrag(e))return;if(joystick.id===e.pointerId){e.preventDefault();const tap=e.type==='pointerup'&&Math.hypot(e.clientX-joystick.originX,e.clientY-joystick.originY)<7&&!placement;resetJoystick();if(tap&&phase==='prep')tapDefenseAt(e)}}
zone.addEventListener('pointerup',jend);zone.addEventListener('pointercancel',jend);zone.addEventListener('lostpointercapture',jend);
// A second independent floating pad controls the orbit camera.
function insidePad(e,pad){const r=pad.getBoundingClientRect();return e.clientX>=r.left&&e.clientX<=r.left+r.width&&e.clientY>=r.top&&e.clientY<=r.top+r.height}
function resetLook(){endDualTouch('right');const id=look.id;look.id=null;look.x=look.y=0;look.mode=null;look.tap=false;look.dragged=false;if(id!==null&&lookZone.hasPointerCapture?.(id))lookZone.releasePointerCapture(id);lookPad.style.left='';lookPad.style.right='';lookPad.style.top='';lookPad.style.bottom='';lookStick.style.transform='';lookZone.classList.remove('engaged')}
lookZone.addEventListener('pointerdown',e=>{
 if(state!=='game'||paused||look.id!==null||(e.pointerType==='mouse'&&e.button!==0))return;
 if(!insidePad(e,lookPad)&&demolitionMode&&chooseDemolition(e)&&demolitionTarget)return;
 if(!insidePad(e,lookPad)&&beginBuildDrag(e,lookZone))return;
 e.preventDefault();e.stopPropagation();const z=lookZone.getBoundingClientRect(),r=lookPad.getBoundingClientRect(),half=r.width/2;
 look.id=e.pointerId;look.originX=e.clientX;look.originY=e.clientY;look.x=look.y=0;look.mode=placement?'place':'camera';look.dragged=false;
 const centre=placement?$('confirmPlace'):$('jump');look.tap=e.target===centre||centre.contains?.(e.target||null)||Math.hypot(e.clientX-r.left-half,e.clientY-r.top-half)<half*.55;
 // The pad stays anchored in placement mode so POSER remains under the thumb.
 if(!placement){lookPad.style.left=clamp(e.clientX-z.left-half,0,Math.max(0,z.width-r.width))+'px';lookPad.style.right='auto';lookPad.style.top=clamp(e.clientY-z.top-half,0,Math.max(0,z.height-r.height))+'px';lookPad.style.bottom='auto'}
 lookZone.classList.add('engaged');lookStick.style.transform='';
 try{lookZone.setPointerCapture(e.pointerId)}catch(_){}
 startDualTouch('right',e);
});
lookZone.addEventListener('pointermove',e=>{
 if(moveBuildDrag(e))return;if(look.id!==e.pointerId)return;e.preventDefault();
 if(moveDualTouch('right',e))return;
 const dx=e.clientX-look.originX,dy=e.clientY-look.originY,d=Math.hypot(dx,dy),size=lookPad.getBoundingClientRect().width;
 if(d>=6)look.dragged=true;
 if(look.tap&&!look.dragged)return;
 const range=clamp(size*.21,24,32),absX=Math.abs(dx),strength=absX<=1.5?0:Math.pow(clamp((absX-1.5)/(range-1.5),0,1),.85);look.x=Math.sign(dx)*strength;look.y=0;
 lookStick.style.transform='translateX('+clamp(dx,-size*.30,size*.30)+'px)';
});
for(const event of ['pointerup','pointercancel','lostpointercapture'])lookZone.addEventListener(event,e=>{
 if(endBuildDrag(e))return;if(look.id!==e.pointerId)return;e.preventDefault();
 const tap=event==='pointerup'&&look.tap&&!look.dragged&&Math.hypot(e.clientX-look.originX,e.clientY-look.originY)<9,mode=look.mode;
 resetLook();if(tap){if(mode==='place'&&placement)confirmPlacement();else if(mode==='camera'&&!placement)jump()}else if(event==='pointerup'&&mode==='camera'&&!placement&&phase==='prep'&&Math.hypot(e.clientX-look.originX,e.clientY-look.originY)<7)tapDefenseAt(e)
});
// Rotate by dragging the model itself, or grab the golden ring for angular rotation.
function tapDefenseAt(e){const g=groundAt(e);if(!g)return false;const b=buildings.find(b=>footprint(b,g.x,g.y,11)&&dist(b,p)<200);if(b){if(!openDefensePanel(b))repair(b);return true}return false}
function groundAt(e){return window.zone3D?.ready?window.zone3D.ground(e.clientX,e.clientY):{x:cam.x+(e.clientX-W/2)/(zoom*viewZoom),y:cam.y+(e.clientY-H/2)/(zoom*viewZoom*tilt)}}
function placementRingRadius(b){return Math.hypot(b.w/2,b.d/2)+17}
function resetBuildDrag(){const id=buildDrag.id,owner=buildDrag.owner;buildDrag.id=null;buildDrag.owner=null;buildDrag.mode=null;if(id!==null&&owner?.hasPointerCapture?.(id))owner.releasePointerCapture(id)}
function beginBuildDrag(e,owner){
 if(!placement||paused||state!=='game'||buildDrag.id!==null||e.pointerId===joystick.id||e.pointerId===look.id||(e.pointerType==='mouse'&&e.button!==0))return false;
 const g=groundAt(e),b=currentPreview();if(!g||!b)return false;
 const rr=dist(g,b),onRing=Math.abs(rr-placementRingRadius(b))<18;
 const center=window.zone3D?.project?.(b.x,b.y,24),edge=window.zone3D?.project?.(b.x+b.w/2,b.y,20),pixelR=center&&edge?Math.max(24,Math.hypot(edge.x-center.x,edge.y-center.y)+8):34;
 const onBody=footprint(b,g.x,g.y,20)||(center&&Math.hypot(e.clientX-center.x,e.clientY-center.y)<pixelR);
 if(!onRing&&!onBody)return false;
 e.preventDefault();e.stopPropagation();buildDrag.id=e.pointerId;buildDrag.owner=owner;buildDrag.mode=onRing?'rotate':'body';buildDrag.last=Math.atan2(g.y-b.y,g.x-b.x);buildDrag.lastX=e.clientX;buildDrag.lastY=e.clientY;
 buildDrag.lastGX=g.x;buildDrag.lastGY=g.y;buildDrag.lastCX=b.x;buildDrag.lastCY=b.y;
 try{owner.setPointerCapture(e.pointerId)}catch(_){}
 return true;
}
function moveBuildDrag(e){
 if(buildDrag.id!==e.pointerId||!placement)return false;const g=groundAt(e);if(!g)return true;e.preventDefault();
 const b=currentPreview();
 if(buildDrag.mode==='rotate'){
  // Compensate for the player moving while another thumb rotates the structure.
  const oldX=buildDrag.lastGX-buildDrag.lastCX,oldY=buildDrag.lastGY-buildDrag.lastCY,deltaX=g.x-buildDrag.lastGX,deltaY=g.y-buildDrag.lastGY;
  const angle0=Math.atan2(oldY,oldX),angle1=Math.atan2(oldY+deltaY,oldX+deltaX);
  rotatePlacement(Math.atan2(Math.sin(angle1-angle0),Math.cos(angle1-angle0)));
 }else{
  let dx=e.clientX-buildDrag.lastX,dy=e.clientY-buildDrag.lastY;
  rotatePlacement((dx+dy*.42)*.024);
 }
 buildDrag.lastX=e.clientX;buildDrag.lastY=e.clientY;buildDrag.lastGX=g.x;buildDrag.lastGY=g.y;buildDrag.lastCX=b.x;buildDrag.lastCY=b.y;
 return true;
}
function endBuildDrag(e){if(buildDrag.id!==e.pointerId)return false;e.preventDefault();resetBuildDrag();return true}
// Mobile browsers may suppress click for a second simultaneous touch.
// Handle every placement control directly on pointerdown, with keyboard click as fallback.
function bindGameButton(button,action){
 // Act on each pointer independently, including a non-primary mobile touch.
 // Prevent the subsequent pointer-generated click from executing the action twice.
 button.addEventListener('pointerdown',e=>{
  if(button.disabled||state!=='game'||paused||(e.pointerType==='mouse'&&e.button!==0))return;
  e.preventDefault();e.stopPropagation();action();
 });
 button.addEventListener('click',e=>{if(e.detail===0&&!button.disabled&&state==='game'&&!paused)action()});
}
function bindPlacementButton(id,action){bindGameButton($(id),()=>{if(placement)action()})}
window.addEventListener('keydown',e=>{if(window.tactical?.active()){window.tactical.key(e);return}keyboardAction(e)});window.addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);window.addEventListener('blur',()=>{if(window.tactical?.active()){window.tactical.clearPointers();return}Object.keys(keys).forEach(k=>keys[k]=false);resetJoystick();resetLook();resetBuildDrag();if(state==='game'&&!paused)pause()});
let mouseLook=null;
cvs.addEventListener('contextmenu',e=>{if(save.platform==='pc')e.preventDefault()});
cvs.addEventListener('pointerdown',e=>{if(state!=='game'||paused)return;if(save.platform==='pc'&&e.button===2){mouseLook={id:e.pointerId,x:e.clientX};try{cvs.setPointerCapture(e.pointerId)}catch(_){};e.preventDefault();return}if(e.button!==0&&e.pointerType==='mouse')return;if(demolitionMode){chooseDemolition(e);return}if(placement){if(save.platform==='pc')confirmPlacement();else beginBuildDrag(e,cvs);return}const g=groundAt(e);if(g&&phase==='prep'){const b=buildings.find(b=>footprint(b,g.x,g.y,15)&&dist(b,p)<200);if(b&&!openDefensePanel(b))repair(b);else if(!b)closeDefensePanel()}});
cvs.addEventListener('pointermove',e=>{if(mouseLook?.id===e.pointerId&&save.platform==='pc'&&state==='game'&&!paused){viewYaw=(viewYaw+(e.clientX-mouseLook.x)*.012*save.cameraSensitivityX/100+TAU)%TAU;mouseLook.x=e.clientX}else moveBuildDrag(e)});for(const evt of ['pointerup','pointercancel','lostpointercapture'])cvs.addEventListener(evt,e=>{if(mouseLook?.id===e.pointerId)mouseLook=null});for(const evt of ['pointerup','pointercancel','lostpointercapture'])cvs.addEventListener(evt,endBuildDrag);
// Free two-finger pinch, independent of the dual-stick mode.
const pinchPoints=new Map();let pinchGap=0,pinchActive=false;
function pinchAllowed(){return state==='game'&&!paused&&!save.dualZoom&&!window.tactical?.active()}
function pinchDistance(){const [a,b]=pinchPoints.values();return Math.max(8,Math.hypot(a.x-b.x,a.y-b.y))}
function pinchStop(e){e.preventDefault();e.stopImmediatePropagation()}
window.addEventListener('pointerdown',e=>{
 if(e.pointerType!=='touch'||!pinchAllowed())return;
 // Reserve control touches for independent movement and jump; pinch on the world only.
 if(e.target.closest?.('#joystickZone,#lookZone')||!e.target.closest?.('#world'))return;
 if(joystick.id!==null||look.id!==null)return;
 pinchPoints.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pinchPoints.size>=2){pinchActive=true;pinchGap=pinchDistance();resetJoystick();resetLook();resetBuildDrag();pinchStop(e)}
},{capture:true,passive:false});
window.addEventListener('pointermove',e=>{
 if(!pinchPoints.has(e.pointerId))return;
 if(!pinchAllowed()){pinchPoints.clear();pinchActive=false;return}
 pinchPoints.set(e.pointerId,{x:e.clientX,y:e.clientY});
 if(pinchActive){if(pinchPoints.size>=2){const gap=pinchDistance();setZoom(viewZoom*gap/pinchGap);pinchGap=gap}pinchStop(e)}
},{capture:true,passive:false});
function pinchEnd(e){if(!pinchPoints.has(e.pointerId))return;pinchPoints.delete(e.pointerId);if(pinchActive){pinchStop(e);if(pinchPoints.size>=2)pinchGap=pinchDistance();if(!pinchPoints.size)pinchActive=false}}
for(const type of ['pointerup','pointercancel'])window.addEventListener(type,pinchEnd,{capture:true,passive:false});
window.addEventListener('blur',()=>{pinchPoints.clear();pinchActive=false});
// Opposed horizontal motion on BOTH captured thumbsticks controls the zoom.
const DUAL_ZOOM_HOLD=120;
const dual={left:null,right:null,samples:[],active:false,candidate:null,gap:0,last:0};
function dualSnapshot(now){return {t:now,lx:dual.left.x,ly:dual.left.y,rx:dual.right.x,ry:dual.right.y}}
function resetDualZoom(){dual.left=dual.right=null;dual.samples=[];dual.active=false;dual.candidate=null;$('hud').classList.remove('dualZooming')}
function startDualTouch(side,e){
 if(e.pointerType!=='touch'||!save.dualZoom)return;
 dual[side]={id:e.pointerId,x:e.clientX,y:e.clientY,last:-Infinity};
 if(dual.left&&dual.right){dual.samples=[dualSnapshot(performance.now())];dual.active=false;dual.candidate=null}
}
function recenterDual(side){
 const pt=dual[side];if(!pt)return;
 const pad=side==='left'?joystick:look;pad.originX=pt.x;pad.originY=pt.y;pad.x=pad.y=0;
 if(side==='left'){
  const z=zone.getBoundingClientRect(),r=j.getBoundingClientRect(),half=r.width/2;
  j.style.left=clamp(pt.x-z.left-half,0,Math.max(0,z.width-r.width))+'px';j.style.top=clamp(pt.y-z.top-half,0,Math.max(0,z.height-r.height))+'px';j.style.bottom='auto';stick.style.transform='';
 }else{
  look.tap=false;look.dragged=true;
  if(!placement){const z=lookZone.getBoundingClientRect(),r=lookPad.getBoundingClientRect(),half=r.width/2;
   lookPad.style.left=clamp(pt.x-z.left-half,0,Math.max(0,z.width-r.width))+'px';lookPad.style.right='auto';lookPad.style.top=clamp(pt.y-z.top-half,0,Math.max(0,z.height-r.height))+'px';lookPad.style.bottom='auto'}
  lookStick.style.transform='';
 }
}
function finishDualZoom(){
 if(!dual.active)return;
 dual.active=false;dual.candidate=null;$('hud').classList.remove('dualZooming');
 recenterDual('left');recenterDual('right');
 dual.samples=dual.left&&dual.right?[dualSnapshot(performance.now())]:[];
 if(dual.left)dual.left.last=-Infinity;if(dual.right)dual.right.last=-Infinity;
}
function endDualTouch(side){if(dual.active)finishDualZoom();dual[side]=null;dual.samples=[];dual.candidate=null}
function moveDualTouch(side,e){
 const pt=dual[side];if(!pt||pt.id!==e.pointerId||!save.dualZoom)return false;
 const now=performance.now(),mx=e.clientX-pt.x,my=e.clientY-pt.y;
 pt.x=e.clientX;pt.y=e.clientY;if(Math.hypot(mx,my)>1.5)pt.last=now;
 if(!dual.left||!dual.right)return false;
 const cur=dualSnapshot(now),gap=cur.rx-cur.lx;
 if(dual.active){
  // Incremental zoom gives predictable reversal at the min/max limits.
  setZoom(viewZoom*Math.exp((gap-dual.gap)*DUAL_ZOOM_SPEED));dual.gap=gap;
  if(Math.abs(mx)>1.5)dual.last=now;
  return true;
 }
 if(dual.candidate){checkDualCandidate(now,cur);return dual.active}
 // Only recognise a coordinated gesture within a short window; do not steal an ordinary run/turn.
 while(dual.samples.length>1&&dual.samples[1].t<now-230)dual.samples.shift();
 const threshold=clamp(Math.min(W,H)*.047,15,23);
 if(now-dual.left.last<135&&now-dual.right.last<135){
  for(const old of dual.samples){
   const dl=cur.lx-old.lx,dr=cur.rx-old.rx,yl=cur.ly-old.ly,yr=cur.ry-old.ry;
   if(Math.abs(dl)<threshold||Math.abs(dr)<threshold||dl*dr>=0)continue;
   if(Math.min(Math.abs(dl),Math.abs(dr))/Math.max(Math.abs(dl),Math.abs(dr))<.42)continue;
   if(Math.abs(yl)>Math.abs(dl)*.70||Math.abs(yr)>Math.abs(dr)*.70)continue;
   // Recognise intention, but keep both normal controls active until the hold is confirmed.
   dual.candidate={since:now,old,threshold,dir:Math.sign(dl)};
   return false;
  }
 }
 dual.samples.push(cur);if(dual.samples.length>64)dual.samples.shift();
 return false;
}
function checkDualCandidate(now,cur){
 const c=dual.candidate;if(!c||!dual.left||!dual.right)return;
 const dl=(cur.lx-c.old.lx)*c.dir,dr=(c.old.rx-cur.rx)*c.dir;
 const yl=Math.abs(cur.ly-c.old.ly),yr=Math.abs(cur.ry-c.old.ry);
 if(dl<c.threshold*.72||dr<c.threshold*.72||yl>dl*.8||yr>dr*.8){
  dual.candidate=null;dual.samples=[cur];return;
 }
 if(now-c.since<DUAL_ZOOM_HOLD)return;
 dual.candidate=null;dual.active=true;dual.gap=cur.rx-cur.lx;dual.last=now;
 joystick.x=joystick.y=look.x=look.y=0;stick.style.transform='';lookStick.style.transform='';
 look.tap=false;look.dragged=true;$('hud').classList.add('dualZooming');
 // A small first increment, not a jump caused by all the waiting-period travel.
 setZoom(viewZoom*Math.exp(-c.dir*Math.min(12,(dl+dr)*.2)*DUAL_ZOOM_SPEED));
}
function tickDualZoom(){const now=performance.now();if(dual.candidate&&dual.left&&dual.right)checkDualCandidate(now,dualSnapshot(now));if(dual.active&&now-dual.last>300)finishDualZoom()}
let zoomHold=null;
function bindZoomButton(id,dir){
 const b=$(id);
 b.addEventListener('pointerdown',e=>{if(state!=='game'||paused||b.disabled||(e.pointerType==='mouse'&&e.button!==0))return;e.preventDefault();e.stopPropagation();setZoom(viewZoom*Math.pow(1.16,dir));zoomHold={id:e.pointerId,dir,at:performance.now()+280};try{b.setPointerCapture(e.pointerId)}catch(_){}});
 for(const type of ['pointerup','pointercancel','lostpointercapture','pointerleave'])b.addEventListener(type,e=>{if(zoomHold?.id===e.pointerId)zoomHold=null});
 b.addEventListener('click',e=>{if(e.detail===0&&state==='game'&&!paused)setZoom(viewZoom*Math.pow(1.16,dir))});
}
function tickZoomButtons(dt){if(!zoomHold)return;if(state!=='game'||paused){zoomHold=null;return}if(performance.now()>=zoomHold.at)setZoom(viewZoom*Math.exp(zoomHold.dir*dt*.94))}
bindZoomButton('zoomIn',1);bindZoomButton('zoomOut',-1);$('zoomReset').onclick=()=>setZoom(ZOOM_DEFAULT);
cvs.addEventListener('wheel',e=>{if(state==='game'&&!paused){e.preventDefault();setZoom(viewZoom*Math.exp(-e.deltaY*.0015))}},{passive:false});

let coopEnemyId=0;
function spawn(type){const d=ENEMY_TYPES[type]||ENEMY_TYPES.normal,q=type==='boss'?bossAxisSpawn(d.rad):shoreSpawn(d.rad);if(!q)return false;const boss=type==='boss',hp=Math.round(d.hp*Math.pow(1.15,wave-1));enemies.push({...q,netId:++coopEnemyId,hp,max:hp,type,name:boss?['LE BRUTE','LE RAVAGEUR','LE COLOSSE'][(wave-1)%3]:'',rad:d.rad,speed:d.speed+Math.min(35,wave*2),damage:Math.round((boss?(wave%3===0?24:wave%3===2?15:18):d.damage)*(1+.075*(wave-1))),attack:0,angle:0,step:rand(0,6),hit:0,charge:4.5,march:true});return true}
function hitEnemy(e,dmg){if(e.hp<=0)return;if(e.type==='armored')dmg*=.72;e.hp-=dmg;e.hit=.12;for(let i=0;i<3;i++)particles.push({x:e.x,y:e.y,z:rand(10,30),vx:rand(-38,38),vy:rand(-38,38),vz:rand(5,35),life:.35,color:'#8c5349',size:rand(2,4)});floaters.push({x:e.x,y:e.y,z:e.type==='boss'?70:41,text:Math.round(dmg),life:.7,color:dmg>gun.damage*1.6?'#ffd180':'#e3ddd1'});if(e.hp<=0){kills++;const reward=e.type==='boss'?25:e.type==='tank'?5:2;if(window.coopTest?.active)window.coopTest.reward(reward,e.type);else {materials+=reward;const berry=e.type==='boss'?25:e.type==='tank'?6:e.type==='armored'?5:e.type==='spitter'?4:(e.type==='explosive'||e.type==='bomber')?3:e.type==='fast'||e.type==='dog'?2:1;save.gold+=berry;runGold+=berry;persist()}for(let i=0;i<5;i++)particles.push({x:e.x,y:e.y,z:6,vx:rand(-65,65),vy:rand(-65,65),vz:rand(20,50),life:.5,color:'#a2ae70',size:3});if(e.type==='boss')displayToast('Boss éliminé !')}}
function fireAt(from,target,g,damage){if(window.coopTest?.active)window.coopTest.credit(from);let a=Math.atan2(target.y-from.y,target.x-from.x),pel=g.pellets||1;for(let k=0;k<pel;k++){let aa=a+(k-(pel-1)/2)*.09;let hits=enemies.filter(e=>e.hp>0).map(e=>{let dx=e.x-from.x,dy=e.y-from.y;return {e,d:dx*Math.cos(aa)+dy*Math.sin(aa),off:Math.abs(-dx*Math.sin(aa)+dy*Math.cos(aa))}}).filter(o=>o.d>0&&o.d<g.range&&o.off<o.e.rad+3).sort((a,b)=>a.d-b.d);let end={x:from.x+Math.cos(aa)*g.range,y:from.y+Math.sin(aa)*g.range};if(hits.length){const bonusPierce=(g.pierceChance||0)>0&&Math.random()<g.pierceChance;for(let i=0;i<=Math.min((g.pierce||0)+(bonusPierce?1:0),hits.length-1);i++){const h=hits[i].e;hitEnemy(h,damage*(Math.random()<(g.crit||0)?1.8:1));end=h}}shots.push({a:{x:from.x+Math.cos(aa)*15,y:from.y+Math.sin(aa)*15,z:31+(from===p?p.z:0)},b:{x:end.x,y:end.y,z:25},life:.085,max:.085})}return a}
function nearest(from,range){let best=null,d=range;for(const e of enemies){let dd=dist(from,e);if(e.hp>0&&dd<d){best=e;d=dd}}return best}
function step(dt){if(window.tactical?.active()){if(window.coopTest?.active&&!window.coopTest.guest&&autoWave){autoRemaining=Math.max(0,autoRemaining-dt);if(autoRemaining<=0){window.tactical.close();launch(true)}}return;}time+=dt;if(toastTime>0){toastTime-=dt;if(toastTime<=0)$('toast').classList.remove('show')}if(state!=='game'||paused)return;
 tickAutoWave(dt);tickDualZoom();tickZoomButtons(dt);tickHeroSkill(dt);
 if(!window.coopTest?.guest&&phase==='fight'){if(spawnLeft>0){spawnTimer-=dt;if(spawnTimer<=0&&(!window.coopTest?.active||enemies.length<COOP_ENEMY_LIMIT)){if(spawn(chooseEnemyType(wave)))spawnLeft--;spawnTimer=Math.max(.24,.76-wave*.025)}}else if(!bossSpawned&&enemies.length<=3){if(spawn('boss')){bossSpawned=true;displayToast('⚠ Un mutant approche !')}}}
 // The input curve of the left joystick is unchanged; transform only its direction into world space.
 const lookX=clamp(look.x+(keys.l?1:0)-(keys.j?1:0),-1,1);
 viewYaw=(viewYaw+lookX*2.85*(save.cameraSensitivityX/100)*dt+TAU)%TAU;viewElev=GAME_ELEV;
 let mx=joystick.x+(downAction('right')||keys.arrowright?1:0)-(downAction('left')||keys.arrowleft?1:0),my=joystick.y+(downAction('down')||keys.arrowdown?1:0)-(downAction('up')||keys.arrowup?1:0);
 const yaw=window.zone3D?.ready?viewYaw:0,cs=Math.cos(yaw),ss=Math.sin(yaw);
 const worldX=mx*cs-my*ss,worldY=mx*ss+my*cs;
 const movement=Math.hypot(worldX,worldY);
 let nx=p.x,ny=p.y;
 if(movement>.025&&p.hp>0){
  const speed=heroSpeed(p),distance=speed*dt/Math.max(1,movement);
  nx=clamp(p.x+worldX*distance,120,WIDTH-120);ny=clamp(p.y+worldY*distance,100,HEIGHT-100);
  p.step+=dt*Math.min(movement,1)*12*(speed/157);p.angle=Math.atan2(worldY,worldX)
 }
 jumpStep(dt,nx,ny);
 if(placement)p.angle=placementHeading()-Math.PI/2;
 p.inv=Math.max(0,p.inv-dt);p.flash=Math.max(0,p.flash-dt);p.shoot-=dt;if(p.reload>0){p.reload=Math.max(0,p.reload-dt);if(p.reload<=0)p.ammo=gun.mag}
 let target=p.hp>0?nearest(p,gun.range):null;if(target){p.angle=Math.atan2(target.y-p.y,target.x-p.x);if(p.shoot<=0&&p.reload<=0){if(p.ammo>0){if(window.coopTest?.guest)window.coopTest.fire(target);else fireAt(p,target,gun,heroDamage(gun.damage,p));p.ammo--;p.flash=.09;p.shoot=1/heroFireRate(gun.rate,p);playSound('shot');if(p.ammo===0)reload()}else reload()}}
 if(!window.coopTest?.guest)for(const b of buildings){if(b.hp<=0)continue;b.fire-=dt;if((b.id==='turret'||b.skillTurret)&&b.fire<=0){const range=b.skillTurret?280:turretValue(b,'range');let e=nearest(b,range);if(e){b.fireAngle=fireAt(b,e,{range,crit:0},b.skillTurret?11.25:turretValue(b,'damage'));b.fire=b.skillTurret?.43:1/turretValue(b,'rate')}}if(b.id==='wire'&&b.fire<=0){for(const e of enemies)if(e.hp>0&&footprint(b,e.x,e.y,e.rad)){if(window.coopTest?.active)window.coopTest.credit(b);hitEnemy(e,4);b.hp-=2;b.fire=.45}}}
 const ally=window.coopTest?.ally;
 const localWall=p.wallSupport||standingWall(p.x,p.y,p.z);
 const allyWall=ally?standingWall(ally.x,ally.y,ally.z):null;
 const localElevated=Boolean(localWall)||stepFloor(p.x,p.y,p.z)>0;
 const allyElevated=ally&&(Boolean(allyWall)||stepFloor(ally.x,ally.y,ally.z)>0);
 const enemyCells=new Map(),cellSize=160;const cellKey=(x,y)=>Math.floor(x/cellSize)+','+Math.floor(y/cellSize);if(!window.coopTest?.guest)for(const e of enemies){if(e.hp<=0)continue;const k=cellKey(e.x,e.y);if(!enemyCells.has(k))enemyCells.set(k,[]);enemyCells.get(k).push(e)}
 if(!window.coopTest?.guest)for(const e of enemies){if(e.hp<=0)continue;e.attack-=dt;e.hit=Math.max(0,e.hit-dt);if(e.march&&dist(e,BASE_TARGET)<265)e.march=false;let target=e.march&&dist(e,p)>220&&(!ally||dist(e,ally)>220)?BASE_TARGET:ally&&ally.hp>0&&(p.hp<=0||dist(e,ally)<dist(e,p))?ally:p;const perched=target===p?localWall:target===ally?allyWall:null;
 if(!perched||dist(e,target)>e.rad+PLAYER_RADIUS+16){
  for(const b of buildings){if(b.hp>0&&b.id!=='wire'&&footprint(b,e.x,e.y,e.rad+9)){target=b;break}}
 }
 let dx=target.x-e.x,dy=target.y-e.y,d=Math.hypot(dx,dy)||1;const onLowObstacle=target===p?localElevated:target===ally&&allyElevated;let rr=(target===p||target===ally)?e.rad+13+(onLowObstacle?16:0):target===BASE_TARGET?0:Math.max(target.w,target.d)/2+e.rad;if(e.type==='bomber'&&target!==BASE_TARGET&&d<rr+13){enemyBlast(e);continue}if(e.type==='spitter'&&target!==BASE_TARGET&&d<185&&clearSegment(e.x,e.y,target.x,target.y,0)){if(e.attack<=0)spitAttack(e,target);continue}e.angle=Math.atan2(dy,dx);if(d>rr+3||target===p&&!onLowObstacle&&!clearSegment(e.x,e.y,p.x,p.y,0)){let sp=e.speed*(buildings.some(b=>b.id==='wire'&&b.hp>0&&footprint(b,e.x,e.y,e.rad))?.65:1);if(e.type==='boss'){e.charge-=dt;if(e.charge<0){sp*=wave%3===2?2.45:wave%3===0?1.35:1.8;if(e.charge<-1.2)e.charge=5}}const waypoint=enemyWaypoint(e,target,dt),vx=waypoint.x-e.x,vy=waypoint.y-e.y,vd=Math.hypot(vx,vy)||1;e.angle=Math.atan2(vy,vx);let nx=e.x+vx/vd*Math.min(sp*dt,vd),ny=e.y+vy/vd*Math.min(sp*dt,vd);const ix=Math.floor(nx/cellSize),iy=Math.floor(ny/cellSize);for(let cx=ix-1;cx<=ix+1;cx++)for(let cy=iy-1;cy<=iy+1;cy++)for(const other of enemyCells.get(cx+','+cy)||[]){if(other===e||other.hp<=0)continue;const vx=nx-other.x,vy=ny-other.y,dd=Math.hypot(vx,vy),min=(other.rad+e.rad)*.75;if(dd<min&&dd>.01){nx+=vx/dd*(min-dd)*.45;ny+=vy/dd*(min-dd)*.45}}for(const b of buildings){if(b.id==='wire'||b.hp<=0)continue;const q=pushFrom(b,nx,ny,e.rad);nx=q.x;ny=q.y}const dry=moveSolid(e.x,e.y,nx,ny,e.rad,.985);e.x=dry.x;e.y=dry.y;e.step+=dt*7}else if(target!==BASE_TARGET&&e.attack<=0){e.attack=e.type==='boss'?.85:.78;if(target===p){if(p.inv<=0){const damage=heroIncomingDamage(e.damage,p);p.hp-=damage;p.inv=.28;playSound('hurt');floaters.push({x:p.x,y:p.y,z:38,text:'-'+Number(damage.toFixed(2)),life:.65,color:'#f88a78'})}}else{target.hp-=target===ally?heroIncomingDamage(e.damage,ally):e.damage*1.3}}}
 repairingCount=!window.coopTest?.guest&&p.hp>0?repairNearby(p,buildings,dt):0;const partner=window.coopTest?.ally;if(partner&&partner.hp>0)repairNearby(partner,buildings,dt);enemies=enemies.filter(e=>e.hp>0);buildings=buildings.filter(b=>b.hp>0);if(demolitionTarget&&!buildings.includes(demolitionTarget)){demolitionTarget=null;updateDemolitionHUD()}shots=shots.filter(s=>(s.life-=dt)>0);particles=particles.filter(o=>(o.life-=dt)>0);for(const o of particles){o.x+=o.vx*dt;o.y+=o.vy*dt;o.z=Math.max(0,o.z+o.vz*dt);o.vz-=110*dt}floaters=floaters.filter(f=>(f.life-=dt)>0);floaters.forEach(f=>f.z+=26*dt);
 if(window.coopTest?.active){window.coopTest.lifeTick(dt);if(state!=='game')return;}else if(p.hp<=0){p.hp=0;updateHud();gameOver();return}if(!window.coopTest?.guest&&phase==='fight'&&bossSpawned&&spawnLeft===0&&enemies.length===0)endWave();
 const focus=p.hp<=0&&window.coopTest?.active?(window.coopTest.ally||window.coopTest.remote||p):p;cam.x+=(focus.x-cam.x)*Math.min(1,dt*8);cam.y+=(focus.y-cam.y)*Math.min(1,dt*8);uiTime+=dt;if(uiTime>.1){updateHud();uiTime=0}
}
const terrain=document.createElement('canvas');terrain.width=2048;terrain.height=Math.round(2048*BASE_HEIGHT/BASE_WIDTH);const t=terrain.getContext('2d');let seed=47;function rng(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}function tr(a,b){return a+rng()*(b-a)}
const props=[],trees=[],roadSegments=[],curbs=[];
function weatherTerrain(){
 // Fine grain and multi-scale tonal mottling baked once into the map texture.
 if(!t.getImageData||!t.putImageData)return;
 const img=t.getImageData(0,0,terrain.width,terrain.height);if(!img?.data)return;
 const data=img.data,w=terrain.width,h=terrain.height,seed0=activeMap().seed;
 let n=seed0+137,grid=new Float32Array(129*97);
 for(let i=0;i<grid.length;i++){n=(Math.imul(n,1664525)+1013904223)>>>0;grid[i]=(n/4294967296-.5)*16}
 for(let y=0;y<h;y++){const fy=y/(h-1)*95,gy=Math.floor(fy),ay=fy-gy;
  for(let x=0;x<w;x++){
   const k=(y*w+x)*4;if(data[k+2]>data[k]+28&&data[k+2]>data[k+1]+7)continue;
   const fx=x/(w-1)*127,gx=Math.floor(fx),ax=fx-gx,idx=gy*129+gx;
   const a=grid[idx]*(1-ax)+grid[idx+1]*ax,b=grid[idx+129]*(1-ax)+grid[idx+130]*ax;
   n=(Math.imul(n,1664525)+1013904223)>>>0;const shade=(a*(1-ay)+b*ay)+(n/4294967296-.5)*13;
   data[k]+=shade;data[k+1]+=shade;data[k+2]+=shade*.8;
  }
 }
 t.putImageData(img,0,0)
}
function pointRoadDistance(x,y,s){const dx=s.x2-s.x1,dy=s.y2-s.y1,t=clamp(((x-s.x1)*dx+(y-s.y1)*dy)/(dx*dx+dy*dy||1),0,1);return Math.hypot(x-s.x1-t*dx,y-s.y1-t*dy)}
function terrainGen(){
 const m=activeMap();seed=m.seed;props.length=0;trees.length=0;roadSegments.length=0;curbs.length=0;t.setTransform(terrain.width/BASE_WIDTH,0,0,terrain.height/BASE_HEIGHT,0,0);
 function shore(scale){t.beginPath();for(let i=0;i<=120;i++){const a=i*TAU/120,c=Math.cos(a),s=Math.sin(a),x=900+Math.sign(c)*Math.sqrt(Math.abs(c))*820*scale,y=660+Math.sign(s)*Math.sqrt(Math.abs(s))*580*scale;i?t.lineTo(x,y):t.moveTo(x,y)}t.closePath()}
 t.fillStyle=m.sea;t.fillRect(0,0,BASE_WIDTH,BASE_HEIGHT);
 // Coastal basin and shallow water, with a foam line separating each landmass.
 for(let i=0;i<3200;i++){const x=tr(0,BASE_WIDTH),y=tr(0,BASE_HEIGHT);if(m.id==='base'||islandNormBase(x,y)<.98)continue;t.fillStyle=['#a3d8d326','#113d5b29','#e6f4e016'][i%3];t.fillRect(x,y,tr(8,42),tr(1,2.4))}
 shore(1.055);t.fillStyle=m.id==='base'?'#49352f':'#629d9b';t.fill();shore(1.018);t.fillStyle=m.id==='base'?'#654438':'#a1c3ba';t.fill();shore(1);t.fillStyle=m.sand;t.fill();
 shore(.944);t.fillStyle=m.soil;t.fill();shore(.944);t.save();t.clip();
 for(let i=0;i<1000;i++){let x=tr(100,1700),y=tr(85,1235),r=tr(18,85),g=t.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,['#f0d7a220','#142d263d','#b4c08322','#171d202c'][i%4]);g.addColorStop(1,'#40513c00');t.fillStyle=g;t.fillRect(x-r,y-r,r*2,r*2)}
 function road(points,width,col=m.road,kerb='#343934'){
  for(let i=1;i<points.length;i++){const [x1,y1]=points[i-1],[x2,y2]=points[i];roadSegments.push({x1:x1*MAP_SCALE,y1:y1*MAP_SCALE,x2:x2*MAP_SCALE,y2:y2*MAP_SCALE,w:width})}width/=MAP_SCALE;t.lineCap='round';t.lineJoin='round';t.strokeStyle=kerb;t.lineWidth=width+12;t.beginPath();points.forEach(([x,y],i)=>i?t.lineTo(x,y):t.moveTo(x,y));t.stroke();t.strokeStyle=col;t.lineWidth=width;t.stroke();t.strokeStyle='#e3d4b02a';t.lineWidth=width-18;t.stroke();
  // Cracked asphalt, irregular shoulder wear and wheel marks, deterministic per segment.
  t.save();t.lineCap='round';
  for(let j=1;j<points.length;j++){
   const [ax,ay]=points[j-1],[bx,by]=points[j],dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy),ux=dx/len,uy=dy/len,px=-uy,py=ux;
   for(const side of [-1,1]){t.strokeStyle='#2d382e24';t.lineWidth=3.0;t.beginPath();t.moveTo(ax+px*width*.24*side,ay+py*width*.24*side);t.lineTo(bx+px*width*.24*side,by+py*width*.24*side);t.stroke()}
   for(let z=20;z<len-15;z+=42){
    const f=Math.sin(ax*.43+ay*.68+z*.92),cx=ax+ux*z+px*f*width*.35,cy=ay+uy*z+py*f*width*.35;
    t.strokeStyle='#303c3466';t.lineWidth=.85+Math.abs(f)*.65;t.beginPath();t.moveTo(cx,cy);t.lineTo(cx+px*8+ux*4,cy+py*8+uy*4);t.lineTo(cx+px*15-ux*2,cy+py*15-uy*2);t.lineTo(cx+px*23+ux*6,cy+py*23+uy*6);t.stroke();
    if(f>.3){t.beginPath();t.moveTo(cx+px*8,cy+py*8);t.lineTo(cx+ux*14+px*12,cy+uy*14+py*12);t.stroke()}
    t.fillStyle='#1f2c231b';t.beginPath();t.ellipse(cx,cy,6+Math.abs(f)*9,3+Math.abs(f)*4,Math.atan2(dy,dx),0,TAU);t.fill()
   }
  }t.restore()
 }
 function stripe(points,col='#ded7af77',width=3){t.strokeStyle=col;t.lineWidth=width/MAP_SCALE;t.setLineDash([22/MAP_SCALE,32/MAP_SCALE]);t.beginPath();points.forEach(([x,y],i)=>i?t.lineTo(x,y):t.moveTo(x,y));t.stroke();t.setLineDash([])}
 const place=(kind,x,y,extra={})=>props.push({x,y,kind,...extra});
 const pathA=[[100,610],[320,590],[570,660],[865,650],[1160,630],[1480,520],[1700,475]],pathB=[[920,100],[895,260],[912,480],[865,650],[850,920],[810,1220]];
 if(m.id==='base'){
  // Baked volcanic scree: no paved roads, curbs or invisible obstacles.
  for(let i=0;i<420;i++){const x=tr(90,1710),y=tr(70,1250),r=tr(30,180),g=t.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,['#a9563570','#32282788','#bf795448','#49322e88','#a56a4648'][i%5]);g.addColorStop(1,'#59352b00');t.fillStyle=g;t.fillRect(x-r,y-r,r*2,r*2)}
  for(let i=0;i<36;i++){const x=tr(90,1710),y=tr(70,1250),r=tr(65,180);t.save();t.translate(x,y);t.rotate(tr(-.6,.6));t.scale(1,.27);const g=t.createRadialGradient(0,0,0,0,0,r);g.addColorStop(0,'#241c1b65');g.addColorStop(.55,'#3a292644');g.addColorStop(1,'#3a292600');t.fillStyle=g;t.fillRect(-r,-r,r*2,r*2);t.restore()}
  for(let i=0;i<24000;i++){const x=tr(90,1710),y=tr(70,1250),r=tr(.5,3.8),a=tr(0,TAU);t.fillStyle=['#251e1d88','#be825d88','#52322d99','#e3a37755','#382c2b99'][i%5];t.beginPath();t.ellipse(x,y,r,r*.55,a,0,TAU);t.fill();if(i%3===0){t.fillStyle='#e7ae7840';t.fillRect(x-r*.5,y-r*.45,r*.7,.7)}}
  for(let i=0;i<125;i++){const x=tr(160,1640),y=tr(140,1180);if(islandNormBase(x,y)>.87||Math.abs(x-900)<150||Math.abs(y-660)<150)continue;const r=tr(12,48);if(props.some(o=>Math.hypot(o.x-x,o.y-y)<(o.r+r)*1.25))continue;place('basalt',x,y,{r,w:r*1.6,h:r*.65});}
 }else if(m.id==='volcano'){
  const paths=[[[150,850],[430,820],[690,710],[900,660],[1180,590],[1530,440]],[[615,140],[730,405],[900,660],[1000,910],[1200,1180]]];paths.forEach(a=>road(a,116,'#727069','#333535'));
  // Old lava flows and cracks; purely decorative, no invisible damage zones.
  for(let k=0;k<8;k++){let x=k<4?tr(180,530):tr(1240,1580),y=tr(250,1070);t.lineWidth=tr(12,28);t.strokeStyle='#232b2b';t.beginPath();t.moveTo(x,y);for(let n=0;n<6;n++){x+=tr(-55,55);y+=tr(-65,65);t.lineTo(x,y)}t.stroke();t.strokeStyle='#d56838';t.lineWidth=3;t.stroke();t.strokeStyle='#e8a65a';t.lineWidth=1;t.stroke()}
  for(const [x,y,r] of [[350,340,65],[1450,770,80],[1280,260,55],[450,1060,46],[1060,310,25],[670,890,30]])place('basalt',x,y,{r,w:r*1.6,h:r*.65});
  for(let i=0;i<39;i++){let x=tr(190,1610),y=tr(180,1140);if(Math.abs(x-900)<220||Math.abs(y-660)<175)continue;place('basalt',x,y,{r:tr(11,28),w:38})}
  road([[1200,1180],[1450,950],[1530,740],[1530,440]],76,'#6f6b64','#343635');place('basalt',1550,970,{r:44,w:72});place('shed',350,670,{w:120,d:80,h:55});place('wreck',1140,770,{a:1.2});place('crate',780,440);place('barrels',1040,940);
 }else if(m.id==='port'){
  t.fillStyle='#96988d';t.fillRect(520,175,1010,965);t.fillStyle='#747a71';t.fillRect(555,215,940,885);
  road([[140,680],[500,680],[900,680],[1450,680]],145,'#b3b0a1','#515952');road([[880,180],[880,1150]],115,'#a4a59a','#485852');
  for(let i=0;i<5;i++){stripe([[620+i*150,240],[620+i*150,470]],'#e4c477',3);stripe([[600+i*150,880],[600+i*150,1080]],'#e4c477',3)}
  for(const [x,y,col] of [[690,350,'#8e4d3d'],[1040,350,'#3b6d84'],[1230,350,'#987746'],[1400,365,'#8e4d3d'],[660,1010,'#426b72'],[1050,1000,'#a07546'],[1250,970,'#587659'],[1420,930,'#986047']])place('container',x,y,{w:140,d:58,h:45,color:col});
  place('container',1230,470,{w:135,d:58,h:45,color:'#a27242'});place('container',1400,470,{w:140,d:58,h:45,color:'#4b7882'});place('container',1360,1080,{w:140,d:58,h:45,color:'#8b5545'});place('shed',470,250,{w:122,d:94,h:61});place('crane',1450,555,{w:75,h:135});place('crane',1450,790,{w:75,h:135});place('shed',350,420,{w:150,d:120,h:65});place('shed',380,950,{w:130,d:90,h:55});place('wreck',760,755,{a:0});place('crate',1010,565);place('barrels',1180,805);
 }else{
  road([[130,680],[410,730],[660,610],[900,660],[1200,770],[1670,680]],115,'#c7ae78','#9b895d');
  road([[950,110],[975,390],[900,660],[805,890],[760,1200]],95,'#b8a16b','#8b835b');
  for(const [x,y,w,c] of [[510,410,105,'#cb9e64'],[740,350,112,'#c3c0a3'],[1210,350,118,'#879c93'],[1390,510,90,'#c39369'],[470,980,110,'#baa780'],[1040,980,120,'#d0b38c'],[1270,940,104,'#a9b49b'],[1340,1100,91,'#b1aa94']])place('hut',x,y,{w,d:75,h:51,color:c});
  road([[410,730],[375,950],[540,1080],[805,890]],68,'#bca777','#91815b');road([[1200,770],[1400,690],[1500,850],[1340,1100]],66,'#bca777','#91815b');place('hut',380,340,{w:94,d:70,h:48,color:'#b9a887'});place('hut',620,1035,{w:100,d:72,h:50,color:'#acb69a'});place('hut',1500,940,{w:99,d:72,h:50,color:'#c69b76'});place('hut',1070,365,{w:104,d:72,h:50,color:'#bba77d'});place('wreck',1080,585,{a:.4});place('crate',720,800);place('barrels',630,500);
 }
 for(let i=0;i<11500;i++){let x=tr(90,1710),y=tr(80,1240);t.fillStyle=['#1428252b','#e6dab928','#9a9d7433','#29372d30','#acb99619'][i%5];t.fillRect(x,y,tr(1,4),tr(1,4))}
 // Add grass blades, disturbed soil and tiny stones directly to the ground texture.
 for(let i=0;i<(m.id==='base'?0:2350);i++){
  const xx=90+((i*97.137+m.seed*71)%1620),yy=75+((i*173.723+m.seed*37)%1170),f=Math.sin(i*12.9898);
  if(islandNormBase(xx,yy)>.93||Math.abs(xx-900)<105||Math.abs(yy-660)<80)continue;
  t.strokeStyle=m.id==='port'?'#d1d0bc24':m.id==='volcano'?'#a09c8b29':f>0?'#99b46c58':'#293d2d65';t.lineWidth=.75;
  t.beginPath();t.moveTo(xx,yy);t.lineTo(xx+f*2.7,yy-2-Math.abs(f)*3);t.moveTo(xx+1.5,yy);t.lineTo(xx+3.5,yy-2.2);t.stroke()
 }
 t.restore();
 weatherTerrain();
 // Palm-lined beaches and open fighting lanes; the island collision uses the same contour.
 const count=m.id==='base'?0:m.id==='volcano'?24:m.id==='port'?38:m.id==='village'?145:96;
 for(let i=0;i<count*3 && trees.length<count;i++){let x=tr(130,1670),y=tr(130,1190),n=islandNormBase(x,y);if(n>.95||n<.49||Math.abs(x-900)<145||Math.abs(y-660)<135||props.some(o=>dist(o,{x,y})<(o.w||40)*.68+20))continue;trees.push({x,y,h:tr(62,115),w:tr(24,44),variant:m.id==='village'||m.id==='port'||i%3===0?3:Math.floor(tr(0,3)),kind:'tree'})}
 for(let i=0;i<90;i++){let x=tr(150,1650),y=tr(150,1170);if(islandNormBase(x,y)>.93||Math.abs(x-900)<125||Math.abs(y-660)<110)continue;place(m.id==='volcano'||m.id==='base'?'stone':rng()<.5?'stone':'grass',x,y,{r:tr(4,14)})}
 // Boats lie just beyond the playable shore.
 if(m.id==='port'){place('boat',1760,515,{a:Math.PI/2});place('boat',1760,760,{a:Math.PI/2})}
 if(m.id==='village')place('boat',900,1275,{a:.05});
 
 for(const o of [...trees,...props]){o.x*=MAP_SCALE;o.y*=MAP_SCALE}
 for(const seg of roadSegments){const dx=seg.x2-seg.x1,dy=seg.y2-seg.y1,len=Math.hypot(dx,dy),ux=dx/len,uy=dy/len,n=Math.max(1,Math.ceil(len/48)),step=len/n;for(let i=0;i<n;i++)for(const side of [-1,1]){const k=(i+.5)*step,x=seg.x1+ux*k-uy*(seg.w/2+7)*side,y=seg.y1+uy*k+ux*(seg.w/2+7)*side;
 if(islandNorm(x,y)>.936||roadSegments.some(o=>o!==seg&&pointRoadDistance(x,y,o)<o.w/2+8))continue;
 curbs.push({x,y,w:step-.6,d:13,a:Math.atan2(dy,dx)})
 }}
 rebuildObstacles();
}
function generateMapThumbs(){
 const thumb=document.createElement('canvas');if(!thumb.toDataURL)return;thumb.width=300;thumb.height=210;const q=thumb.getContext('2d');const previous=mapIndex;
 for(let i=0;i<MAPS.length;i++){mapIndex=i;terrainGen();q.drawImage(terrain,0,0,300,210);
 for(const o of trees){q.fillStyle='#314e33';q.beginPath();q.arc(o.x*300/WIDTH,o.y*210/HEIGHT,1.9,0,TAU);q.fill()}
 for(const o of props){if(['shed','hut','container','crane','tower','basalt','wreck'].includes(o.kind)){q.fillStyle='#15231e77';q.fillRect(o.x*300/WIDTH-(o.w||40)*150/WIDTH+1,o.y*210/HEIGHT-(o.d||35)*105/HEIGHT+1,(o.w||40)*300/WIDTH,(o.d||35)*210/HEIGHT);q.fillStyle=o.color||({shed:'#889587',hut:'#aa855b',container:'#9a7456',crane:'#d3aa5b',tower:'#788875',basalt:'#4a4b49',wreck:'#9c9b8c'}[o.kind]);q.fillRect(o.x*300/WIDTH-(o.w||40)*150/WIDTH,o.y*210/HEIGHT-(o.d||35)*105/HEIGHT,(o.w||40)*300/WIDTH,(o.d||35)*210/HEIGHT)}}
 MAPS[i].thumb=thumb.toDataURL('image/webp',.83)}
 mapIndex=previous;
}
generateMapThumbs();terrainGen();
function point(x,y,z=0){return [x,y*tilt-z]}
function poly(ps,fill,stroke=null,width=1){ctx.beginPath();ps.forEach((v,i)=>{const a=point(...v);i?ctx.lineTo(...a):ctx.moveTo(...a)});ctx.closePath();ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}}
function ellipse(x,y,z,rx,ry,col){ctx.beginPath();ctx.ellipse(x,y*tilt-z,Math.max(.1,rx),Math.max(.1,ry),0,0,TAU);ctx.fillStyle=col;ctx.fill()}
function line3(a,b,col,w){let x=point(...a),y=point(...b);ctx.beginPath();ctx.moveTo(...x);ctx.lineTo(...y);ctx.strokeStyle=col;ctx.lineWidth=w;ctx.lineCap='round';ctx.stroke()}
function box(x,y,z,w,d,h,top,front,side,stroke='#171f1938'){let l=x-w/2,r=x+w/2,f=y+d/2,b=y-d/2;poly([[l,f,z],[r,f,z],[r,f,z+h],[l,f,z+h]],front,stroke);poly([[r,b,z],[r,f,z],[r,f,z+h],[r,b,z+h]],side,stroke);poly([[l,b,z+h],[r,b,z+h],[r,f,z+h],[l,f,z+h]],top,stroke)}
function shadow(x,y,rx,ry){ellipse(x+rx*.21,y+ry*.35,0,rx,ry*.65,'#12201667')}
function tree(o){const {x,y,h,w}=o;shadow(x,y,w*.8,w*.5);box(x,y,0,9,10,h*.52,'#685e49','#5b4e3b','#403b2e');const cs=[['#354b36','#293e30','#20372d'],['#40573d','#344b34','#2a4032'],['#4e6142','#3b5036','#2c4331']][Math.min(2,o.variant)];for(let i=0;i<3;i++){let z=h*(.18+i*.22),rad=w*(1-i*.20);poly([[x-rad,y+rad*.28,z],[x,y+rad*.65,z-3],[x,y,z+h*.5]],cs[0]);poly([[x,y+rad*.65,z-3],[x+rad,y+rad*.28,z],[x,y,z+h*.5]],cs[1]);poly([[x+rad,y+rad*.28,z],[x,y-rad*.72,z+5],[x,y,z+h*.5]],cs[2]);}}
function obj(o){let {x,y}=o;if(o.kind==='tree'){tree(o);return}if(o.kind==='stone'){shadow(x,y,o.r,7);poly([[x-o.r,y,0],[x-o.r*.5,y-o.r*.5,4],[x+o.r*.55,y-o.r*.3,o.r*.65],[x+o.r,y,2],[x+o.r*.4,y+o.r*.5,0]],'#778075','#333d33');poly([[x-o.r*.5,y-o.r*.5,4],[x+o.r*.55,y-o.r*.3,o.r*.65],[x+o.r*.4,y+o.r*.5,0]],'#616c60');return}if(o.kind==='grass'){for(let i=0;i<5;i++){line3([x+i*2-4,y,0],[x+i*3-5,y-3,o.r*.65-i*.2],i%2?'#8a9665':'#68784e',1.7)}return}
 if(o.kind==='shed'){shadow(x,y,o.w*.8,o.d*.65);box(x,y,0,o.w,o.d,o.h,'#777b72','#5b625b','#434d46');box(x,y,o.h,o.w+9,o.d+9,4,'#626b62','#3b4841','#2c3730');for(let i=-o.w/2+6;i<o.w/2;i+=14)line3([x+i,y-o.d/2,o.h+5],[x+i,y+o.d/2,o.h+5],'#434e4659',2);box(x+o.w*.20,y+o.d/2+1,0,o.w*.31,2,o.h*.65,'#77796c','#252e29','#363f36');box(x-o.w*.27,y+o.d/2+2,o.h*.44,o.w*.24,3,o.h*.22,'#202e29','#1f302c','#18241f');line3([x-o.w*.27,y+o.d/2+4,o.h*.44],[x-o.w*.27,y+o.d/2+4,o.h*.66],'#9a997d',2);return}
 if(o.kind==='container'){shadow(x,y,72,37);box(x,y,0,o.w,o.d,o.h,'#798276','#596f61','#3d574a');for(let i=-o.w/2+6;i<o.w/2;i+=9)line3([x+i,y+o.d/2+1,3],[x+i,y+o.d/2+1,o.h-3],'#344d41',2);return}
 if(o.kind==='wreck'){shadow(x,y,50,24);box(x,y,5,82,35,15,'#858374','#64675a','#484f45');box(x+3,y,20,45,29,17,'#7c8076','#425653','#394e48');box(x+2,y,37,44,28,2,'#777b70','#46544a','#414d43');ellipse(x-27,y+18,5,10,9,'#222b26');ellipse(x+27,y+18,5,10,9,'#1b241f');ellipse(x-27,y+18,5,4,4,'#68716a');ellipse(x+27,y+18,5,4,4,'#68716a');box(x+38,y+3,11,8,7,5,'#c8b787','#82765d','#776b54');return}
 if(o.kind==='barrels'){for(let i=0;i<3;i++){let xx=x+(i%2)*19,yy=y+Math.floor(i/2)*15;shadow(xx,yy,12,10);box(xx,yy,0,17,17,21,'#8e8063','#695d47','#4e4b38');ellipse(xx,yy,21,9,6,'#a39470');ellipse(xx,yy,21,6,3,'#6b6952');line3([xx-9,yy+9,7],[xx+9,yy+9,7],'#343a30',2)}return}
 if(o.kind==='crate'){shadow(x,y,20,14);box(x,y,0,32,28,24,'#9b8e63','#7c7051','#63583e');line3([x-15,y+15,2],[x+15,y+15,22],'#ad9e74',3);return}
 if(o.kind==='fence'){box(x,y,0,4,4,36,'#91998a','#6a7668','#465347');line3([x,y,9],[x+45,y,9],'#78857488',2);line3([x,y,30],[x+45,y,30],'#78857488',2);for(let i=0;i<5;i++)line3([x+i*9,y,9],[x+(i+1)*9,y,30],'#7e8d7f55',1);return}}
function buildDraw(b){
 const {x,y,id}=b,angle=b.angle||0,c=Math.cos(angle),s=Math.sin(angle);
 const rotate=(lx,ly,z)=>[x+c*lx-s*ly,y+s*lx+c*ly,z];
 function local(lx,ly,z,w,d,h,top,face,side){
  const l=lx-w/2,r=lx+w/2,f=ly+d/2,back=ly-d/2;
  const corners=[[l,back],[r,back],[r,f],[l,f]];
  for(let i=0;i<corners.length;i++){
   const a=corners[i],n=corners[(i+1)%corners.length];
   if(rotate(...a,0)[0]>rotate(...n,0)[0])poly([rotate(...a,z),rotate(...n,z),rotate(...n,z+h),rotate(...a,z+h)],i%2?side:face,'#171f1938');
  }
  poly(corners.map(q=>rotate(...q,z+h)),top,'#171f1938')
 }
 shadow(x,y,b.rad,19);
 if(isWall(b)){
  const h=wallTop(b),col=WALL_TIERS[wallTier(b)].color;
  if(id==='wall'){
   for(let i=-3;i<=3;i++)local(i*13,0,0,12.5,20,h-4,'#b3a17a','#806b47','#5e5139');
   local(0,0,h-4,b.w,22,4,'#c29e70','#9a764b','#85633d');
   line3(rotate(-42,11,10),rotate(42,11,h-10),'#c4a275',4)
  }else if(id==='stonewall'){
   local(0,0,0,b.w,b.d,h-4,'#89988d','#78817a','#65706a');
   for(let i=1;i<=3;i++)line3(rotate(-46,12,i*(h-4)/4),rotate(46,12,i*(h-4)/4),'#4c5852',1.8);
   local(0,0,h-4,b.w,b.d,4,'#a4afa4','#8d998f','#606e65')
  }else if(id==='steelwall'){
   local(0,0,0,b.w,b.d,h,col,'#556b78','#3c5564');
   for(let i=-2;i<=2;i++)line3(rotate(i*18,12,5),rotate(i*18,12,h-5),'#a2b7c1',2.4);
   local(0,0,h-3,b.w,b.d,3,'#a0b7c4','#677c89','#4a616c')
  }else local(0,0,0,b.w,b.d,h,col,col,'#66746c')
 }else if(id==='wire'){
  for(let i=-3;i<=3;i++)ellipse(...rotate(i*8,0,8),7,7,'#8d9b92')
 }else{
  const mini=b.skillTurret,z=mini?18:26,a=b.fireAngle??angle;
  const tip=[x+Math.cos(a)*(mini?20:27),y+Math.sin(a)*(mini?20:27),z];
  local(0,0,0,mini?22:34,mini?22:34,6,'#81926e','#4a5744','#3a473b');
  local(0,0,6,mini?9:13,mini?9:13,z-8,'#879278','#4d5b48','#3c483a');
  ellipse(x,y,z,mini?9:13,mini?6:9,'#a5b88a');
  line3([x,y,z],tip,'#242d25',mini?5:7);
  const rank=Math.floor(TURRET_UP.reduce((total,t)=>total+turretLevel(b,t.key),0)/8);
  line3([x,y,z+1],[tip[0],tip[1],z+1],rank?'#e8c67a':'#a2ad9d',mini?2:3)
 }
 if(b.hp<b.max){
  const at=y*tilt-(wallTop(b)||38)-7;
  ctx.fillStyle='#1f2c23';ctx.fillRect(x-19,at,38,4);
  ctx.fillStyle='#c9a76b';ctx.fillRect(x-19,at,38*clamp(b.hp/b.max,0,1),4)
 }
}
function drawPlayerName(actor,x,y,partner){
 const nickname=partner?actor.nickname:window.squadFriends?.name;
 const text=nickname||(partner?(save.lang==='en'?'ALLY':'ALLIÉ'):'');
 if(!text)return;
 ctx.save();ctx.font='bold 13px Arial';ctx.textAlign='center';ctx.textBaseline='bottom';
 ctx.lineWidth=3;ctx.strokeStyle='#10231d';ctx.fillStyle=partner?'#9ae6fa':'#f2dfaf';
 ctx.strokeText(text,x,y);ctx.fillText(text,x,y);ctx.restore()
}
function character(e,player=false){if(e.type==='dog'&&!player){shadow(e.x,e.y,18,8);box(e.x,e.y,9,27,13,13,'#65785a','#44533f','#34463b');box(e.x+13,e.y,15,12,10,10,'#788963','#52624d','#3a4d3e');for(let i of [-1,1])for(let j of [-1,1])box(e.x+i*9,e.y+j*5,0,4,4,10,'#576751','#374b3b','#34453b');return}let boss=e.type==='boss',tank=e.type==='tank',fast=e.type==='runner',s=boss?1.95:tank?1.35:fast?.89:1;let x=e.x,y=e.y,a=e.angle||0,step=e.step||0,lift=player?(e.z||0):0,walk=player&&e.vz?3*s:Math.sin(step)*5*s;let fw={x:Math.cos(a),y:Math.sin(a)},rt={x:-fw.y,y:fw.x};let vp=(f,r,z)=>[x+fw.x*f*s+rt.x*r*s,y+fw.y*f*s+rt.y*r*s,z*s+lift-bend*clamp((z-3)/13,0,1)];const palette=player?(HERO_STYLES[e.hero]||HERO_STYLES.soldier):null,bend=player?4*clamp((e.landing||0)/LANDING_DURATION,0,1):0;let body=player?palette.body:boss?'#7b5043':tank?'#6a605c':fast?'#716450':'#776657',pants=player?palette.pants:'#505249',skin=player?palette.skin:boss?'#a29a75':'#b0b68a';
 shadow(x,y,17*s,13*s);if(player){ellipse(x,y,0,17,10,'#bcd6b32b');ctx.strokeStyle='#b6dab18c';ctx.lineWidth=1.5;ctx.beginPath();ctx.ellipse(x,y*tilt,19,13,0,0,TAU);ctx.stroke()}
 for(const side of [-1,1]){let off=side*walk;line3(vp(0,side*4,16),vp(off*.7+bend*.6,side*5,7),pants,6*s);line3(vp(off*.7+bend*.6,side*5,7),vp(off,side*5,2),'#282f29',6*s);line3(vp(off,side*5,2),vp(off+4,side*5,2),'#222b25',6*s)}
 let shoulder=player?8:boss?11:8;poly([vp(-5,-shoulder,15),vp(-5,shoulder,15),vp(-5,shoulder,31),vp(-5,-shoulder,31)],'#404c41','#2d382e',.6);poly([vp(5,-shoulder,16),vp(5,shoulder,16),vp(5,shoulder,32),vp(5,-shoulder,32)],body,'#404a3b',.6);poly([vp(-5,-shoulder,31),vp(5,-shoulder,32),vp(5,shoulder,32),vp(-5,shoulder,31)],player?palette.trim:'#8c9078','#41473b',.5);poly([vp(-5,shoulder,15),vp(5,shoulder,16),vp(5,shoulder,32),vp(-5,shoulder,31)],player?'#666f57':'#505747');
 if(player){line3(vp(-4,-5,30),vp(-4,-5,19),'#27382c',3);line3(vp(-4,5,30),vp(-4,5,19),'#27382c',3);line3(vp(5,-5,28),vp(5,5,28),'#3c4639',4);line3(vp(5,-5,22),vp(5,5,22),'#3c4639',3);box(x-fw.x*6,y-fw.y*6,19+lift,10,8,11,'#777d65','#4e5e49','#38483b')}
 let arms=player?12:boss?13:10;for(let side of [-1,1]){line3(vp(0,side*shoulder,29),vp(7,side*arms,23),body,7*s);line3(vp(7,side*arms,23),vp(player?14:12,player?side*4:side*arms,player?25:22),skin,5*s)}
 ellipse(x,y,36*s+lift,7.1*s,8.2*s,skin);ellipse(x-fw.x*1.1*s,y-fw.y*1.1*s,37.5*s+lift,5.6*s,5.7*s,player?'#e1c4a4':'#c0c298');ellipse(x-fw.x*1.6*s,y-fw.y*1.6*s,40*s+lift,7.3*s,5.3*s,player?palette.dark:boss?'#74695a':'#555b45');if(player){line3(vp(0,-7,39),vp(7,-7,38),'#404a3c',2*s);line3(vp(5,-6,38),vp(7,6,38),'#b2b0a1',2*s);let gunlen=(e.weapon||gun.id)==='p9'?22:33;line3(vp(10,0,26),vp(gunlen,0,26),'#19211d',5);line3(vp(10,0,28),vp(gunlen,0,28),'#919a8a',2.4);if(p.flash>0&&state==='game'){let q=vp(gunlen+5,0,26);ellipse(q[0],q[1],q[2],8,5,'#ffe0a2');ellipse(q[0],q[1],q[2],4,3,'#fff6da')}}else{line3(vp(5,-3,36),vp(5,-1,36),'#d0cb99',1.6*s);line3(vp(5,2,36),vp(5,4,36),'#d0cb99',1.6*s);line3(vp(5,-3,32),vp(5,2,32),'#716a52',2.2*s);line3(vp(5,-5,24),vp(5,4,19),'#513f38',2.5*s);if(e.hit>0){ellipse(x,y,25*s,9*s,12*s,'#edc3a84f')}if(boss){line3(vp(1,-12,28),vp(5,-15,21),'#806b58',5);line3(vp(1,12,28),vp(5,15,21),'#806b58',5)}if(e.hp<e.max||boss){ctx.fillStyle='#151d18bb';ctx.fillRect(x-15*s,y*tilt-51*s,30*s,4);ctx.fillStyle=boss?'#cf6250':'#b0a16d';ctx.fillRect(x-15*s,y*tilt-51*s,30*s*clamp(e.hp/e.max,0,1),4);if(boss){ctx.save();ctx.font='bold 14px Arial';ctx.textAlign='center';ctx.textBaseline='bottom';ctx.lineWidth=3;ctx.strokeStyle='#101812';ctx.fillStyle='#fff7e6';ctx.strokeText(bossHpText(e),x,y*tilt-51*s-4);ctx.fillText(bossHpText(e),x,y*tilt-51*s-4);ctx.restore()}}}}
const menuP={x:CX+150,y:CY+50,angle:-.35,step:0};
function render(){if(window.tactical?.active()){window.tactical.render();return}if(window.zone3D?.ready){window.zone3D.draw();return}ctx.setTransform(DPR,0,0,DPR,0,0);ctx.fillStyle='#354237';ctx.fillRect(0,0,W,H);const isLobby=state==='menu'||state==='armory'||state==='heroes', cz=isLobby?zoom*1.1:zoom*viewZoom;const cx=isLobby?(W>H?CX-100:CX+130):cam.x,cy=isLobby?CY-5:cam.y;ctx.translate(W/2-cx*cz,H/2-cy*tilt*cz);ctx.scale(cz,cz);ctx.save();ctx.scale(1,tilt);ctx.drawImage(terrain,0,0,WIDTH,HEIGHT);if(!isLobby&&save.baseMarker){ctx.strokeStyle='#eef4e58c';ctx.lineWidth=2;ctx.setLineDash([17,11]);ctx.strokeRect(CX-BASE_MARKER_SIZE/2,CY-BASE_MARKER_SIZE/2,BASE_MARKER_SIZE,BASE_MARKER_SIZE);ctx.setLineDash([])}ctx.restore();
 const list=[...trees,...props];if(isLobby){list.push({...menuP,hero:save.hero,kind:'player'},{x:CX+230,y:CY+(-25),angle:1.9,step:time*2,type:'normal',rad:15,hp:45,max:45,kind:'enemy'},{x:CX+340,y:CY+(-80),angle:2.2,step:time*1.3,type:'tank',rad:20,hp:100,max:100,kind:'enemy'},{x:CX+295,y:CY+(110),angle:2.8,step:time*2,type:'runner',rad:12,hp:27,max:27,kind:'enemy'},{...BUILDS[0],x:CX+220,y:CY+(30),kind:'build',max:BUILDS[0].hp})}else{list.push(...buildings.map(b=>({...b,kind:'build'})),...enemies.map(e=>({...e,kind:'enemy'})),{...p,kind:'player'});const ally=window.coopTest?.remote;if(ally)list.push({...ally,kind:'player',partner:true})}
 list.sort((a,b)=>a.y-b.y);for(const o of list){if(Math.abs(o.x-cx)>W/(2*cz)+150||Math.abs(o.y-cy)>H/(2*cz*tilt)+170)continue;if(o.kind==='player'){character(o,true);if(window.coopTest?.active)drawPlayerName(o,o.x,o.y*tilt-(o.z||0)-52,o.partner===true)}else if(o.kind==='enemy')character(o);else if(o.kind==='build')buildDraw(o);else obj(o)}
 if(!isLobby){for(const s of shots){ctx.globalAlpha=s.life/s.max;line3([s.a.x,s.a.y,s.a.z||26],[s.b.x,s.b.y,s.b.z||21],'#f2ca8b',1.6);ctx.globalAlpha=1}for(const o of particles){ctx.globalAlpha=Math.min(1,o.life*3);ellipse(o.x,o.y,o.z,o.size,o.size*.65,o.color);ctx.globalAlpha=1}for(const f of floaters){ctx.globalAlpha=Math.min(1,f.life*4);ctx.font='bold 14px Arial';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#121c16';ctx.strokeText(f.text,f.x,f.y*tilt-f.z);ctx.fillStyle=f.color;ctx.fillText(f.text,f.x,f.y*tilt-f.z);ctx.globalAlpha=1}if(demolitionTarget){const b=demolitionTarget;ctx.save();ctx.strokeStyle='#ff826b';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(b.x,b.y*tilt,Math.max(b.w,b.d)*.65,Math.max(b.w,b.d)*.65*tilt,0,0,TAU);ctx.stroke();ctx.restore()}if(placement){const b=currentPreview();ctx.globalAlpha=.55;buildDraw(b);ctx.globalAlpha=1}}
 ctx.setTransform(DPR,0,0,DPR,0,0);if(state==='game'&&p.inv>0){let grd=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*.24,W/2,H/2,Math.max(W,H)*.65);grd.addColorStop(0,'#a7332800');grd.addColorStop(1,'#b13c3369');ctx.fillStyle=grd;ctx.fillRect(0,0,W,H)}
}
let fpsFrames=0,fpsSince=performance.now(),fpsValue=0;
function updateFPSVisibility(){show('fpsOverlay',save.fps&&state==='game')}
function tickFPS(now){
 fpsFrames++;if(now-fpsSince>=1000){fpsValue=Math.round(fpsFrames*1000/(now-fpsSince));fpsSince=now;fpsFrames=0;$('fpsOverlay').textContent=fpsValue+' FPS';}
 updateFPSVisibility()
}
function loop(now){tickFPS(now);let dt=Math.min(.15,Math.max(0,(now-last)/1000));last=now;const n=Math.max(1,Math.ceil(dt/.035));for(let i=0;i<n;i++)step(dt/n);window.coopTest?.tick(now);updateReloadIndicator();render();requestAnimationFrame(loop)}
persist();menu();requestAnimationFrame(loop);
