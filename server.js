const http = require('http'), fs = require('fs'), path = require('path');
const { fresh, apply, view } = require('./rules');
const dir = process.env.DATA_DIR || (process.env.WEBSITE_SITE_NAME ? '/home/care-data' : path.join(__dirname,'data'));
fs.mkdirSync(dir,{recursive:true});
const file = path.join(dir,'state.json');
let state = fresh();
try { state = { ...state, ...JSON.parse(fs.readFileSync(file)) }; } catch (e) { if (e.code!=='ENOENT') console.error('Could not load saved state',e.message); }
const save = () => { fs.writeFileSync(file+'.tmp',JSON.stringify(state)); fs.renameSync(file+'.tmp',file); };
setInterval(()=>{ view(state,Date.now()); save(); },5000);
let demoTimer = null, demoStep = 0, demoFallSent = false, demoHoldUntil = 0;
function demoTick(){
  const now=Date.now(); if(now<demoHoldUntil)return;
  const stamp=new Date(now).toISOString();
  const paths=[
    [{x:80,y:75},{x:300,y:155},{x:500,y:270}],
    [{x:115,y:150},{x:320,y:150},{x:470,y:250}],
    [{x:170,y:155},{x:360,y:250},{x:500,y:90}],
    [{x:100,y:75},{x:300,y:155},{x:500,y:270}]
  ];
  const positions=paths[Math.floor(demoStep/3)%paths.length], devices=[];
  for(let i=0;i<3;i++){
    const room='ABC'[i], door=(demoStep%8===3&&i===1)?'open':'closed';
    devices.push({deviceId:'wearable-0'+(i+1),position:positions[i]});
    devices.push({deviceId:room+'-door',state:door});
    devices.push({deviceId:room+'-bed',state:((demoStep+i)%6<3)?'occupied':'unoccupied'});
    devices.push({deviceId:room+'-kettle',state:(demoStep%10===5&&i===0)?'heating':'idle'});
    devices.push({deviceId:room+'-pillbox',state:(demoStep%12===7&&i===2)?'open':'closed'});
  }
  apply(state,{type:'state_snapshot',time:stamp,devices},now);
  if(demoStep===8&&!demoFallSent){apply(state,{type:'fall_detected',deviceId:'wearable-02',occurredAt:stamp,position:positions[1]},now);demoFallSent=true;}
  demoStep++;save();
}
function startDemo(){if(demoTimer)return;state=fresh();demoStep=0;demoFallSent=false;demoTick();demoTimer=setInterval(demoTick,5000);}
function stopDemo(){if(demoTimer){clearInterval(demoTimer);demoTimer=null;}}
function resetDemo(){stopDemo();state=fresh();demoStep=0;demoFallSent=false;demoHoldUntil=0;startDemo();}
function runScenario(kind){
  if(!demoTimer)startDemo();
  const now=Date.now(),stamp=new Date(now).toISOString();demoHoldUntil=now+15000;
  if(kind==='fall')return apply(state,{type:'fall_detected',deviceId:'wearable-02',occurredAt:stamp,position:{x:320,y:155}},now);
  if(kind==='door_open')return apply(state,{type:'state_change',deviceId:'B-door',state:'open',time:stamp},now);
  if(kind==='outside')return apply(state,{type:'state_change',deviceId:'wearable-03',position:{x:620,y:160},time:stamp},now);
  if(kind==='door_closed')return apply(state,{type:'state_change',deviceId:'B-door',state:'closed',time:stamp},now);
  return false;
}


http.createServer((req,res)=>{
  const send = (code,body,type='application/json') => { res.writeHead(code,{'content-type':type,'cache-control':'no-store','x-content-type-options':'nosniff'}); res.end(body); };
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (req.method==='GET' && url==='/') return send(200,fs.readFileSync(path.join(__dirname,'public/index.html')),'text/html; charset=utf-8');
  if (req.method==='GET' && url.startsWith('/assets/')) {
    const publicDir = path.resolve(__dirname,'public');
    const target = path.resolve(publicDir,'.'+url);
    if (!target.startsWith(publicDir + path.sep)) return send(403,'Not allowed','text/plain; charset=utf-8');
    const types = {'.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
    return fs.readFile(target,(err,data)=>err ? send(404,'Not found','text/plain; charset=utf-8') : send(200,data,types[path.extname(target)]||'application/octet-stream'));
  }
  if (req.method==='GET' && url==='/api/state') return send(200,JSON.stringify({...view(state,Date.now()),demo:!!demoTimer}));
  if (req.method==='GET' && url==='/api/demo/status') return send(200,JSON.stringify({running:!!demoTimer}));
  if (req.method==='POST' && url==='/api/demo/start') { startDemo(); return send(200,JSON.stringify({running:true})); }
  if (req.method==='POST' && url==='/api/demo/stop') { stopDemo(); return send(200,JSON.stringify({running:false})); }
  if (req.method!=='POST' || !['/api/feed','/api/ack','/api/demo/scenario','/api/demo/reset'].includes(url)) return send(404,'{}');
  let body='';
  req.on('data',c=>{ body+=c; if (body.length>100000) req.destroy(); });
  req.on('end',()=>{
    try {
      const msg = JSON.parse(body);
      if (url==='/api/demo/reset') { resetDemo(); return send(200,JSON.stringify({running:true})); }
      if (url==='/api/demo/scenario') { if(!['fall','door_open','door_closed','outside'].includes(msg.scenario)) return send(400,'{}'); if(!runScenario(msg.scenario)) return send(400,'{}'); save(); return send(200,JSON.stringify({running:true,scenario:msg.scenario})); }
      if (url==='/api/ack') {
        if (!Object.hasOwn(state.alerts,msg.id)) return send(404,'{}');
        state.alerts[msg.id].ack = Date.now(); save();
      } else {
        console.log('feed',msg.type);
        if (!apply(state,msg,Date.now())) return send(400,'{}');
        if (msg.type==='fall_detected') save();
      }
      send(200,'{}');
    } catch { send(400,'{}'); }
  });
}).listen(process.env.PORT||3000,()=>console.log('http://localhost:'+(process.env.PORT||3000)));
