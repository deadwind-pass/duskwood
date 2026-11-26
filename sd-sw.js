/* Stock Desk 推播背景程式 v2(v2:要動作的通知在 App 圖示加紅點數字;打開 App 歸零)
   放在 GitHub 上、跟 index.html 同一層(檔名要是 sd-sw.js)。它只做兩件事:
   1. 收到推播(內容是空的,只是叫醒)→ 用存在這台裝置的「通知碼」向你的 Apps Script 拿提醒文字 → 顯示通知。
   2. 點通知 → 打開 Stock Desk 並跳到對應的頁面。
   這個檔案裡沒有任何網址、密碼或個人資料;通知碼由 App 在「開啟通知」時存進這台裝置(IndexedDB:sdpush)。 */
function sdDb(){return new Promise(function(ok,no){var r=indexedDB.open('sdpush',1);r.onupgradeneeded=function(){r.result.createObjectStore('kv')};r.onsuccess=function(){ok(r.result)};r.onerror=function(){no(r.error)}})}
function sdGet(k){return sdDb().then(function(d){return new Promise(function(ok){var t=d.transaction('kv','readonly'),q=t.objectStore('kv').get(k);t.oncomplete=function(){d.close();ok(q.result)};t.onerror=t.onabort=function(){d.close();ok(null)}})}).catch(function(){return null})}
function sdPut(k,v){return sdDb().then(function(d){return new Promise(function(ok){var t=d.transaction('kv','readwrite');t.objectStore('kv').put(v,k);t.oncomplete=function(){d.close();ok(true)};t.onerror=t.onabort=function(){d.close();ok(false)}})}).catch(function(){return false})}
self.addEventListener('install',function(){self.skipWaiting()});
self.addEventListener('activate',function(e){e.waitUntil(self.clients.claim())});
async function sdOnPush(){
  var list=[];
  try{var c=await sdGet('cfg');
    if(c&&c.url&&c.pt){var ac=new AbortController(),to=setTimeout(function(){ac.abort()},12000);
      var r=await fetch(c.url+'?fn=pushmsg&pt='+encodeURIComponent(c.pt)+'&_='+Date.now(),{redirect:'follow',cache:'no-store',referrerPolicy:'no-referrer',signal:ac.signal});clearTimeout(to);
      var j=await r.json();if(j&&j.ok&&Array.isArray(j.list))list=j.list}}catch(e){}
  var seen=+(await sdGet('seen'))||0,show=list.filter(function(m){return (+m.at||0)>seen});
  if(!show.length&&list.length)show=[list[list.length-1]];                 /* 同一則重送:用同一個標籤再顯示一次(會蓋掉舊的) */
  if(!show.length)show=[{t:'Stock Desk',b:'有新的提醒，點開查看。',tag:'sd',go:''}];   /* 拿不到文字時也要顯示,不然 iPhone 會停掉推播 */
  if(list.length)await sdPut('seen',Math.max.apply(null,list.map(function(m){return +m.at||0})));
  show=show.slice(-3);
  try{var nA=show.filter(function(m){return +m.a===1}).length;if(nA){var bd=(+(await sdGet('bdg'))||0)+nA;await sdPut('bdg',bd);if(self.navigator&&self.navigator.setAppBadge)await self.navigator.setAppBadge(bd)}}catch(e){}
  for(var i=0;i<show.length;i++){var m=show[i];await self.registration.showNotification(String(m.t||'Stock Desk'),{body:String(m.b||''),tag:String(m.tag||'sd'),data:{go:String(m.go||'')},icon:'icon.png',badge:'icon.png'})}
}
self.addEventListener('push',function(e){e.waitUntil(sdOnPush())});
self.addEventListener('notificationclick',function(e){e.notification.close();var go=(e.notification.data&&e.notification.data.go)||'';
  e.waitUntil((async function(){var cs=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    for(var i=0;i<cs.length;i++){try{await cs[i].focus();cs[i].postMessage({sdGo:go});return}catch(err){}}
    await self.clients.openWindow(self.registration.scope+(go?'#go='+go:''))})())});
