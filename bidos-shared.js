/* ====== SHARED SETTINGS & HELPERS FOR THE BIDO'S ====== */
const HOTEL_NAME = "The Bido's";
const UPI_ID = "6281611101@okbizaxis";
const UPI_NAME = "The Bido's";
const STAFF_PASSWORD = "Divya";
const FSSAI_NO = "23626449001356";

const FIREBASE_CONFIG = {
  apiKey: "AIzaSyBMi0V1rUYcGET_i58hbWHXYf93wvOlUhY",
  authDomain: "the-bido-s-b42cc.firebaseapp.com",
  projectId: "the-bido-s-b42cc",
  storageBucket: "the-bido-s-b42cc.firebasestorage.app",
  messagingSenderId: "836389246315",
  appId: "1:836389246315:web:c2a5a2a71c4ff6bd07682e"
};

const MENU = [
  // Dosa
  {id:"d-plain",  cat:"Dosa", name:"Plain Dosa",      price:39},
  {id:"d-onion",  cat:"Dosa", name:"Onion Dosa",      price:49},
  {id:"d-masala", cat:"Dosa", name:"Masala Dosa",     price:49},
  {id:"d-egg",    cat:"Dosa", name:"Egg Dosa",        price:49},
  {id:"d-butter", cat:"Dosa", name:"Butter Dosa",     price:69},
  {id:"d-gkaram", cat:"Dosa", name:"Ghee Karam Dosa", price:69},
  {id:"d-gpodi",  cat:"Dosa", name:"Ghee Podi Dosa",  price:69},
  // Omlets
  {id:"o-plain",  cat:"Omlets", name:"Plain Omlet",   price:39},
  {id:"o-veg",    cat:"Omlets", name:"Veggies Omlet", price:49},
  // Idly
  {id:"i-plain",  cat:"Idly", name:"Plain Idly",      tamil:"4 pcs", price:39},
  {id:"i-gpodi",  cat:"Idly", name:"Ghee Podi Idly",  tamil:"2 pcs", price:39},
  // Gunta Ponganalu
  {id:"gp-8",     cat:"Gunta Ponganalu", name:"Gunta Ponganalu", tamil:"8 pieces", price:59},
  // Hot Beverages
  {id:"b-milk",   cat:"Hot Beverages", name:"Milk",             price:19},
  {id:"b-boost",  cat:"Hot Beverages", name:"Boost / Horlicks", price:25},
  {id:"b-btea",   cat:"Hot Beverages", name:"Black Tea",        price:19},
  {id:"b-tea",    cat:"Hot Beverages", name:"Tea",              price:25},
  {id:"b-murukulu",cat:"Hot Beverages",name:"Tea With Murukulu",price:39},
  {id:"b-allam",  cat:"Hot Beverages", name:"Allam Tea",        price:29},
  {id:"b-bcoffee",cat:"Hot Beverages", name:"Black Coffee",     price:29},
  {id:"b-filter", cat:"Hot Beverages", name:"Filter Coffee",    price:49},
  {id:"b-strong", cat:"Hot Beverages", name:"Strong Coffee",    price:69},
  {id:"b-foam",   cat:"Hot Beverages", name:"Foam Coffee",      price:79}
];

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const rupee = n => "₹" + Number(n || 0).toLocaleString("en-IN");
const dayKey = (d = new Date()) =>
  d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const tStr = ts => new Date(ts).toLocaleTimeString("en-IN", {hour: "numeric", minute: "2-digit"});
const normalizePw = s => String(s || "").replace(/\s+/g, "").toLowerCase();

/* ====== SHARED FIREBASE LOGIC (used by index.html and staff.html) ====== */
function initFirebase(){
  if(!FIREBASE_CONFIG || !window.firebase) return null;
  try{
    if(!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
    const d = firebase.firestore();
    try{ d.settings({experimentalForceLongPolling:true, useFetchStreams:false, merge:true}); }catch(e){}
    try{ d.enablePersistence({synchronizeTabs:true}).catch(()=>{}); }catch(e){}
    return d;
  }catch(e){ return null; }
}
/* Counter order (cash): saves the order AND takes the next token in one transaction. Throws if it cannot. */
async function fsAddOrderWithToken(db, o){
  const oref = db.collection("orders").doc(o.id), cref = db.collection("counters").doc(o.date);
  const attempt = () => Promise.race([
    db.runTransaction(async tx => {
      const [os, cs] = await Promise.all([tx.get(oref), tx.get(cref)]);
      if(os.exists) return os.data().token;                  // already saved by an earlier try: never use a second number
      const n = (cs.exists ? cs.data().n : 0) + 1;
      tx.set(cref, {n, last:o.id});
      tx.set(oref, {...o, token:n});
      return n;
    }),
    new Promise((_, rej) => setTimeout(() => rej(new Error("slow")), 7000))
  ]);
  let last;
  for(let i = 0; i < 2; i++){ try{ return await attempt(); }catch(e){ last = e; } }
  throw last;
}
/* Staff confirms an online payment: only an "awaiting" order can become "pending", and only here does it get a token. */
async function fsConfirmPaid(db, id, device){
  const oref = db.collection("orders").doc(id);
  await db.runTransaction(async tx => {
    const os = await tx.get(oref);
    if(!os.exists || os.data().status !== "awaiting") return;
    const cref = db.collection("counters").doc(os.data().date);
    const cs = await tx.get(cref);
    const n = (cs.exists ? cs.data().n : 0) + 1;
    tx.set(cref, {n, last:id});
    tx.update(oref, {status:"pending", token:n, paidAt:Date.now(), paidBy:device});
  });
}
