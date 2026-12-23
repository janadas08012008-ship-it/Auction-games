// FIELD AUCTION MVP
// Configure Firebase below to enable cross-device multiplayer.
// Without Firebase, the app runs in single-device demo mode.
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getDatabase, ref, set, get, update, onValue, runTransaction, onDisconnect, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const FIREBASE_CONFIG = {
  apiKey: "PASTE_FIREBASE_WEB_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  databaseURL: "https://YOUR_PROJECT-default-rtdb.firebaseio.com",
  projectId: "YOUR_PROJECT",
  appId: "YOUR_APP_ID"
};
const cloudEnabled = !Object.values(FIREBASE_CONFIG).some(v => String(v).includes("YOUR_") || String(v).includes("PASTE_"));
let db=null, auth=null, uid="local-"+Math.random().toString(36).slice(2,10);
if(cloudEnabled){try{const app=initializeApp(FIREBASE_CONFIG);db=getDatabase(app);auth=getAuth(app);await signInAnonymously(auth);uid=auth.currentUser.uid;}catch(e){console.warn("Firebase setup unavailable; local demo enabled",e);db=null;}}
const $=id=>document.getElementById(id);
const screens=["home","create","join","lobby","game","results"];
let room=null, roomCode="", isHost=false, unsub=null, state=null, demo=false;
const catalogue={
 cricket:[{name:"Star Batter",emoji:"🏏",points:85,description:"Top-order batting specialist."},{name:"Fast Bowler",emoji:"🎯",points:78,description:"New-ball pace specialist."},{name:"All-rounder",emoji:"⭐",points:90,description:"Balanced batting and bowling."}],
 football:[{name:"Striker",emoji:"⚽",points:88,description:"Attacking forward."},{name:"Goalkeeper",emoji:"🧤",points:82,description:"Last line of defence."},{name:"Midfielder",emoji:"🥅",points:86,description:"Creative playmaker."}],
 movies:[{name:"Action Star",emoji:"🎬",points:84,description:"Popular action performer."},{name:"Comedy Star",emoji:"😂",points:80,description:"Comedy performer."}],
 cars:[{name:"Performance Car",emoji:"🏎️",points:92,description:"High-performance vehicle."},{name:"Electric Car",emoji:"🔋",points:86,description:"Electric vehicle."}],
 other:[{name:"Mystery Item",emoji:"🎁",points:75,description:"Special auction item."}]
};
const averageRating=item=>{const vals=(item.sources||[]).filter(s=>s.reviewed&&Number(s.maxRating)>0&&Number(s.rating)>=0).map(s=>Number(s.rating)/Number(s.maxRating)*10);return vals.length?Math.round(vals.reduce((a,b)=>a+b,0)/vals.length*10)/10:null;};
function show(id){screens.forEach(s=>$(s).classList.toggle("active",s===id));}
function toast(msg){$("toast").textContent=msg;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2200);}
function code(){return Math.random().toString(36).slice(2,8).toUpperCase();}
function cleanName(s){return String(s||"Player").trim().slice(0,18)||"Player";}
function playerList(players,hostUid){return Object.entries(players||{}).map(([id,p])=>'<div class="player"><span class="avatar">'+escapeHtml((p.name||"?")[0].toUpperCase())+'</span><div>'+escapeHtml(p.name||"Player")+'<small>'+(p.spectator?"Spectator":"Player")+'</small></div>'+(id===hostUid?'<span class="host-badge">HOST</span>':'')+'</div>').join("");}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function readRoom(){if(demo)return state;const snap=await get(ref(db,"rooms/"+roomCode));return snap.exists()?snap.val():null;}
function listen(){if(unsub)unsub();if(demo){render();return;}unsub=onValue(ref(db,"rooms/"+roomCode),snap=>{state=snap.val();if(state)render();else toast("Room no longer exists");});}
async function createRoom(){
 const name=cleanName($("hostName").value), coins=Math.max(10,Math.min(100000,Number($("startingCoins").value)||1000)), increment=Math.max(1,Number($("increment").value)||10);
 roomCode=code();isHost=true;demo=!db;
 const initial={code:roomCode,hostUid:uid,status:"lobby",category:$("category").value,coins,increment,createdAt:Date.now(),players:{[uid]:{name,coins,spectator:false,online:true,joinedAt:Date.now()}},items:catalogue[$("category").value],itemIndex:0,currentBid:0,highestBidder:null,bids:[],results:[]};
 if(demo)state=initial;else await set(ref(db,"rooms/"+roomCode),initial);
 room=initial;listen();if(!demo)await registerPresence();show("lobby");render();$("lobbyNote").textContent=demo?"Demo mode: only this device is connected. Add Firebase settings to enable friends to join online.":"Room created. Share the code with friends.";
}
async function joinRoom(){
 const c=$("roomCode").value.trim().toUpperCase(),name=cleanName($("joinName").value);
 if(!/^[A-Z0-9]{6}$/.test(c)){toast("Enter a valid 6-character room code");return;}
 roomCode=c;demo=!db;
 let r=demo?null:await readRoom();
 if(demo){toast("Online rooms require Firebase setup.");return;}
 if(!r){toast("Room not found");return;}
 isHost=r.hostUid===uid;
 const spectator=r.status!=="lobby";
 await update(ref(db,"rooms/"+c+"/players/"+uid),{name,coins:r.coins,spectator,online:true,joinedAt:Date.now()});
 room=r;listen();await registerPresence();show(r.status==="lobby"?"lobby":"game");render();
 if(spectator)toast("Joined as spectator — this auction is already running.");
}
async function mutate(path,data){if(demo){state={...state};const keys=path.split("/");let obj=state;for(let i=0;i<keys.length-1;i++)obj=obj[keys[i]]||(obj[keys[i]]={});obj[keys.at(-1)]=data;render();return;}await set(ref(db,"rooms/"+roomCode+"/"+path),data);}
async function startAuction(){const r=await readRoom();if(!r||r.hostUid!==uid)return;await mutate("status","live");show("game");render();}
async function bid(){
 const r=await readRoom();if(!r||r.status!=="live")return;
 const me=r.players[uid];if(!me||me.spectator){toast("Spectators cannot bid");return;}
 const item=r.items[r.itemIndex];if(!item){toast("Auction finished");return;}
 const start=Number(item.points)||1, next=(Number(r.currentBid)||0)===0?start:Number(r.currentBid)+Number(r.increment);
 if(me.coins<next){toast("Not enough coins");return;}
 if(demo){state.currentBid=next;state.highestBidder=uid;state.bids=[...(state.bids||[]),{uid,name:me.name,amount:next,at:Date.now()}];render();return;}
 const result=await runTransaction(ref(db,"rooms/"+roomCode),current=>{
  if(!current||current.status!=="live")return;
  const p=current.players[uid];if(!p||p.spectator||p.coins<((current.currentBid||0)===0?(current.items[current.itemIndex]?.points||1):(current.currentBid||0)+current.increment))return;
  const amount=(current.currentBid||0)===0?(current.items[current.itemIndex]?.points||1):(current.currentBid||0)+current.increment;
  current.currentBid=amount;current.highestBidder=uid;current.bids=[...(current.bids||[]),{uid,name:p.name,amount,at:Date.now()}];return current;
 });
 if(!result.committed)toast("Bid not accepted — try again");
}
async function nextItem(){
 const r=await readRoom();if(!r||r.hostUid!==uid)return;
 const item=r.items[r.itemIndex];if(!item)return;
 const results=[...(r.results||[])];
 if(r.highestBidder){const winner=r.players[r.highestBidder];results.push({item:item.name,emoji:item.emoji,uid:r.highestBidder,name:winner?.name||"Player",amount:r.currentBid});}
 else results.push({item:item.name,emoji:item.emoji,uid:null,name:"Unsold",amount:0});
 const next=r.itemIndex+1;
 if(demo){if(r.highestBidder&&state.players[r.highestBidder])state.players[r.highestBidder].coins=Math.max(0,state.players[r.highestBidder].coins-r.currentBid);state.results=results;state.itemIndex=next;state.currentBid=0;state.highestBidder=null;if(next>=r.items.length)state.status="finished";render();if(next>=r.items.length)showResults();return;}
 await runTransaction(ref(db,"rooms/"+roomCode),cur=>{if(!cur||cur.hostUid!==uid)return;if(cur.highestBidder&&cur.players?.[cur.highestBidder])cur.players[cur.highestBidder].coins=Math.max(0,(cur.players[cur.highestBidder].coins||0)-cur.currentBid);cur.results=results;cur.itemIndex=next;cur.currentBid=0;cur.highestBidder=null;if(next>=cur.items.length)cur.status="finished";return cur;});
}
function render(){
 if(!state)return;const players=state.players||{};
 $("roomTitle").textContent="Auction "+roomCode;$("gameRoom").textContent="Auction "+roomCode;$("roomCodeView").textContent=roomCode;
 $("playerCount").textContent=Object.keys(players).length;$("playerList").innerHTML=playerList(players,state.hostUid);$("gamePlayers").innerHTML=playerList(players,state.hostUid);
 $("startAuction").classList.toggle("hidden",state.hostUid!==uid);$("startAuction").disabled=Object.keys(players).length<1;
 const me=players[uid];$("myCoins").textContent=me?.coins??state.coins;
 const item=state.items?.[state.itemIndex];
 if(!item){$("itemName").textContent="Auction complete";$("itemArt").textContent="🏆";$("itemDescription").textContent="All items have been auctioned.";$("bidButton").disabled=true;$("nextItem").disabled=true;showResults();return;}
 $("itemCategory").textContent=(state.category||"other").toUpperCase();$("itemNumber").textContent="ITEM "+(state.itemIndex+1)+" / "+state.items.length;
 $("itemName").textContent=item.name;$("itemArt").textContent=item.emoji||"🎁";$("itemDescription").textContent=item.description||"";
 const rating=averageRating(item);$("itemRating").textContent=rating===null?"Pending / 10":rating+" / 10";
 $("startingBid").textContent=(item.points||1)+" coins";$("currentBid").textContent=(state.currentBid||0)+" coins";
 $("bidderName").textContent=state.highestBidder?(players[state.highestBidder]?.name||"Player")+" leads":"No bids yet";
 const next=(state.currentBid||0)===0?(item.points||1):(state.currentBid||0)+state.increment;
 $("bidAmount").textContent=next;$("bidButton").disabled=state.status!=="live"||!me||me.spectator||me.coins<next;
 $("nextItem").classList.toggle("hidden",state.hostUid!==uid);$("nextItem").disabled=state.status!=="live";
 $("gameMessage").textContent=state.status==="lobby"?"Waiting for host to start…":state.status==="finished"?"Auction complete":me?.spectator?"You joined late as a spectator.":"Highest bidder wins when host moves to next item.";
 $("activity").innerHTML=(state.bids||[]).slice(-6).reverse().map(b=>'<div class="activity-row">'+escapeHtml(b.name)+' bid <b>'+b.amount+'</b> coins</div>').join("")||"No bids yet.";
 $("myWins").innerHTML=(state.results||[]).filter(x=>x.uid===uid).map(x=>escapeHtml(x.emoji+" "+x.item+" · "+x.amount)).join("<br>")||"No items won yet.";
 if(state.status==="live")show("game");if(state.status==="finished")showResults();
}
function showResults(){if(!state||state.status!=="finished")return;const wins={};for(const x of state.results||[])if(x.uid){wins[x.uid]??={name:x.name,total:0,items:0};wins[x.uid].total+=x.amount;wins[x.uid].items++;}
 const ordered=Object.entries(state.players||{}).map(([id,p])=>({id,name:p.name,coins:p.coins,spent:wins[id]?.total||0,items:wins[id]?.items||0,remaining:(p.coins||0)})).sort((a,b)=>b.items-a.items||b.remaining-a.remaining);
 $("leaderboard").innerHTML=ordered.map((p,i)=>'<div class="leader"><span>'+(i+1)+'. '+escapeHtml(p.name)+' <small class="muted">· '+p.items+' wins</small></span><strong>'+p.remaining+' coins left</strong></div>').join("");
 show("results");
}
$("showCreate").onclick=()=>show("create");$("showJoin").onclick=()=>show("join");document.querySelectorAll("[data-back]").forEach(b=>b.onclick=()=>show("home"));
$("createRoom").onclick=()=>createRoom().catch(e=>toast(e.message));$("joinRoom").onclick=()=>joinRoom().catch(e=>toast(e.message));
$("startAuction").onclick=()=>startAuction().catch(e=>toast(e.message));$("bidButton").onclick=()=>bid().catch(e=>toast(e.message));$("nextItem").onclick=()=>nextItem().catch(e=>toast(e.message));
$("copyCode").onclick=async()=>{try{await navigator.clipboard.writeText(roomCode);toast("Room code copied");}catch{toast("Room code: "+roomCode);}};
$("backHome").onclick=()=>{if(unsub)unsub();room=null;state=null;show("home");};
$("connection").textContent=db?"ONLINE READY":"LOCAL DEMO";
