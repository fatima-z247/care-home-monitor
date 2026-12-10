(() => {
  const $ = (id) => document.getElementById(id);
  const people = [
    { id:'resident-01', name:'Alice Morgan', room:'A', wearable:'wearable-01', meds:['07:45','13:00','19:30'] },
    { id:'resident-02', name:'Daniel Reed', room:'B', wearable:'wearable-02', meds:['09:00','12:30','19:00'] },
    { id:'resident-03', name:'Priya Shah', room:'C', wearable:'wearable-03', meds:['08:00','20:00'] }
  ];
  let latest = null;
  let currentView = 'overview';
  let toastTimer;
  const time = (ms) => ms ? new Date(ms).toLocaleTimeString('en-GB',{timeZone:'Europe/London',hour:'2-digit',minute:'2-digit'}) : '—';
  const dateLabel = new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/London',weekday:'long',day:'numeric',month:'long'});
  const el = (tag, cls, txt) => { const n=document.createElement(tag); if(cls)n.className=cls; if(txt!==undefined)n.textContent=txt; return n; };
  const initials = (name) => name.split(' ').map(x=>x[0]).join('');
  function showToast(message){const t=$('toast');t.textContent=message;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),2600);}
  function setView(view){
    currentView=view;
    document.querySelectorAll('.nav-link').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
    document.querySelectorAll('.view-panel').forEach(p=>{const active=p.id===view+'View';p.classList.toggle('active',active);p.hidden=!active;});
    const titles={overview:'Overview',floorplan:'Floor plan',residents:'Residents',alerts:'Alert centre'};
    $('pageTitle').textContent=titles[view];$('headingTitle').textContent=({overview:'Good day, care team',floorplan:'Your care home floor plan',residents:'Resident overview',alerts:'Alert centre'})[view];
    $('headingSub').textContent=({overview:'A calm, clear overview of your residents and their environment.',floorplan:'See the building layout and the latest reported wearable positions.',residents:'Review each resident’s reported location, room sensors and medication schedule.',alerts:'Review reported events and record when staff have checked.'})[view];
  }
  document.querySelectorAll('[data-view]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));
  document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.go)));
  $('refreshButton').addEventListener('click',()=>{poll();showToast('Checking for the latest device data…');});
  $('demoButton').addEventListener('click',async()=>{const starting=$('demoButton').dataset.running!=='true';$('demoButton').disabled=true;try{const response=await fetch(starting?'/api/demo/start':'/api/demo/stop',{method:'POST'});if(!response.ok)throw new Error('Demo control failed');showToast(starting?'Virtual sensor simulation started.':'Virtual sensor simulation stopped.');await poll();}catch(error){showToast('Could not change demo mode. Please try again.');}finally{$('demoButton').disabled=false;}});
  document.querySelectorAll('[data-scenario]').forEach(button=>button.addEventListener('click',async()=>{button.disabled=true;try{const response=await fetch('/api/demo/scenario',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({scenario:button.dataset.scenario})});if(!response.ok)throw new Error('Scenario failed');showToast('Scenario triggered. Watch the dashboard update.');await poll();}catch(error){showToast('Could not trigger that scenario. Start the demo and try again.');}finally{button.disabled=false;}}));
  $('resetDemoButton').addEventListener('click',async()=>{const button=$('resetDemoButton');button.disabled=true;try{const response=await fetch('/api/demo/reset',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({})});if(!response.ok)throw new Error('Reset failed');showToast('Demo reset to its starting state.');await poll();}catch(error){showToast('Could not reset the demo. Please try again.');}finally{button.disabled=false;}});
  function statusWord(level){return level==='green'?'No current concern':level==='red'?'Act now':level==='amber'?'Check resident':'Awaiting data';}
  function statusClass(level){return ['green','amber','red'].includes(level)?level:'unknown';}
  function addSvg(parent,tag,attrs,text){const n=document.createElementNS('http://www.w3.org/2000/svg',tag);Object.entries(attrs||{}).forEach(([k,v])=>n.setAttribute(k,v));if(text!==undefined)n.textContent=text;parent.appendChild(n);return n;}
  function drawMap(svg,residents){
    while(svg.firstChild)svg.removeChild(svg.firstChild);
    const rooms=[['A',0,0,200,120],['B',200,0,200,120],['C',400,0,200,120]];
    rooms.forEach(([name,x,y,w,h])=>{const r=residents.find(p=>p.room===name);const color=r?({green:'#edf7f0',amber:'#fff4df',red:'#fff0ef'}[r.level]||'#f1f5f7'):'#f1f5f7';addSvg(svg,'rect',{x,y,width:w,height:h,rx:3,fill:color,class:'room-shape'});addSvg(svg,'text',{x:x+12,y:y+20,class:'room-label'},'ROOM '+name);});
    addSvg(svg,'rect',{x:0,y:120,width:600,height:75,fill:'#edf2f5',stroke:'#cbd8df','stroke-width':2});
    addSvg(svg,'text',{x:300,y:161,'text-anchor':'middle',class:'area-label'},'CORRIDOR');
    addSvg(svg,'rect',{x:0,y:195,width:600,height:135,fill:'#f5f1e9',stroke:'#cbd8df','stroke-width':2});
    addSvg(svg,'text',{x:300,y:218,'text-anchor':'middle',class:'area-label'},'LOUNGE');
    // Room furniture, doors and shared lounge furniture are illustrative and not sensor readings.
    [['rect',18,35,43,78],['rect',139,47,44,27],['rect',343,35,43,78],['rect',219,49,44,27],['rect',422,35,43,78],['rect',535,88,44,27],['rect',55,244,105,30],['rect',485,237,78,46]].forEach(([tag,x,y,w,h])=>addSvg(svg,tag,{x,y,width:w,height:h,rx:5,class:'furniture'}));
    [100,300,500].forEach(x=>addSvg(svg,'line',{x1:x,y1:120,x2:x,y2:130,stroke:'#fff','stroke-width':5}));
    // Room-door markers use the actual room door sensor readings from the live feed.
    residents.forEach(r=>{
      const x=({A:100,B:300,C:500})[r.room], state=r.door;
      const color=state==='open'?'#c34747':state==='closed'?'#27845d':'#8795a1';
      addSvg(svg,'circle',{cx:x,cy:120,r:8,fill:color,stroke:'#fff','stroke-width':2});
      addSvg(svg,'text',{x,y:109,'text-anchor':'middle',class:'door-map-label'},state==='open'?'OPEN':state==='closed'?'CLOSED':'NO DATA');
    });
    if(!residents.some(r=>r.position)){addSvg(svg,'text',{x:300,y:290,'text-anchor':'middle',class:'area-label'},'Resident positions appear when live data arrives');}
    residents.forEach(r=>{
      if(!r.position || r.position.x<0 || r.position.x>600 || r.position.y<0 || r.position.y>330)return;
      const cx=r.position.x,cy=r.position.y,fill=({green:'#27845d',amber:'#c18a2b',red:'#c34747'}[r.level]||'#718292');
      addSvg(svg,'circle',{cx,cy,r:13,fill, class:'map-marker'});
      addSvg(svg,'text',{x:cx,y:cy+0.5,class:'marker-label'},r.name.split(' ')[0][0]);
      const label=addSvg(svg,'text',{x:Math.min(555,Math.max(5,cx-24)),y:cy+27,class:'area-label'},r.name.split(' ')[0]);
      label.setAttribute('paint-order','stroke');label.setAttribute('stroke','#f8fafb');label.setAttribute('stroke-width','3');
    });
  }
  function residentCard(r){
    const card=el('article','resident-card');
    const head=el('div','resident-head');head.append(el('div','resident-avatar',initials(r.name)));
    const name=el('div');name.append(el('div','resident-name',r.name),el('div','resident-room','Room '+r.room+' · '+(r.where||'Location unknown')));
    head.append(name,el('span','status-chip '+statusClass(r.level),statusWord(r.level)));card.append(head);
    const reason=(r.reasons||[]).slice(0,2).join(' · ')|| (r.level==='green'?'No current concerns reported':'Waiting for sensor readings');
    const priority=r.level==='red'?'HIGH':r.level==='amber'?'REVIEW':'ROUTINE';
    card.append(el('p','resident-reason '+(r.level==='red'?'red':''),'Priority: '+priority+' — '+reason));
    if(r.position) card.append(el('p','resident-reason','Last reported position: '+Math.round(r.position.x)+', '+Math.round(r.position.y)+' · '+(r.where||'area unknown')));
    const details=el('div','resident-details');
    [['BED',r.bed],['DOOR',r.door],['KETTLE',r.kettle],['PILLBOX',r.pillbox]].forEach(([label,value])=>{const d=el('div','detail-cell');d.append(el('small','',label),el('strong','',value||'No reading'));details.append(d);});
    card.append(details);
    const meds=el('div','med-list');meds.append(el('h4','','SCHEDULED MEDICATION'));
    (r.meds||[]).forEach(m=>{const row=el('div','med-row');row.append(el('span','',m.time),el('span','med-state '+(m.status==='missed'?'danger':m.status==='overdue'?'warning':''),m.status));meds.append(row);});
    card.append(meds);return card;
  }
  function alertCard(a){
    const box=el('article','alert-item '+(String(a.text||'').toLowerCase().includes('fall')?'red':''));
    box.append(el('div','alert-title',a.text||'Monitoring alert'));
    box.append(el('div','alert-meta',(a.person?people.find(p=>p.id===a.person)?.name+' · ':'')+time(a.at)));
    if(a.position)box.append(el('div','alert-meta','Reported position: '+Math.round(a.position.x)+', '+Math.round(a.position.y)));
    const actions=el('div','alert-actions');actions.append(el('span','alert-meta','Staff confirmation required'));
    const button=el('button','ack-button','Mark as checked');button.type='button';button.addEventListener('click',()=>acknowledge(a.id,button));actions.append(button);box.append(actions);return box;
  }
  function renderAlerts(target,alerts){
    target.replaceChildren();
    if(!alerts.length){const empty=el('div','empty-state');empty.append(el('span','','✓'),el('strong','','No open alerts'),el('p','','New device events will appear here. Continue normal care checks.'));target.append(empty);return;}
    alerts.forEach(a=>target.append(alertCard(a)));
  }
  function draw(data){
    latest=data;
    const connected=!!data.live;
    $('demoLabel').textContent=data.demo?'SIMULATED DATA':'SIMULATION OFF';$('demoLabel').classList.toggle('active',!!data.demo);$('demoButton').textContent=data.demo?'Stop demo':'Start demo';$('demoButton').dataset.running=String(!!data.demo);
    $('connectionPill').className='live-pill '+(connected?'connected':'lost');
    $('connectionLabel').textContent=connected?'Live feed connected':'Live feed lost';
    $('feedStat').textContent=connected?'Live':'Offline';
    $('feedStatHint').textContent=connected?'Receiving recent device data':'No recent device data';
    $('updatedLabel').textContent=data.lastData?'Last device update '+time(data.lastData):'Waiting for first device update';
    $('todayLabel').textContent=dateLabel.format(new Date());
    const alerts=data.alerts||[], residents=data.residents||[];
    $('navAlertCount').textContent=String(alerts.length);$('navAlertCount').hidden=!alerts.length;
    $('openAlertCount').textContent=String(alerts.length);
    const needs=residents.filter(r=>r.level==='amber'||r.level==='red').length;
    $('attentionCount').textContent=connected?String(needs):'—';
    $('attentionHint').textContent=connected?(needs?'Residents needing a check':'No current concerns reported'):'Awaiting live readings';
    const banner=$('safetyBanner');banner.className='safety-banner'+(alerts.some(a=>String(a.text).toLowerCase().includes('fall'))?' is-red':connected&&needs===0?' is-safe':'');
    const bannerTitle=banner.querySelector('strong'),bannerText=banner.querySelector('p'),bannerTag=banner.querySelector('.banner-tag');
    if(data.demo){bannerTitle.textContent='SIMULATION MODE — readings are fictional';bannerText.textContent='Virtual residents and sensor events are being generated for this presentation. They do not represent real people or real monitoring.';bannerTag.textContent='DEMO ONLY';}
    else 
    if(!connected){bannerTitle.textContent='Live feed lost — check residents in person';bannerText.textContent='The latest device data is more than 20 seconds old or has not arrived. Follow normal in-person checking procedures.';bannerTag.textContent='ACTION REQUIRED';}
    else if(alerts.some(a=>String(a.text).toLowerCase().includes('fall'))){bannerTitle.textContent='Possible fall alert — check immediately';bannerText.textContent='A wearable has reported a possible fall. This is not confirmation; a staff member must check the resident in person.';bannerTag.textContent='URGENT CHECK';}
    else if(needs){bannerTitle.textContent='Some residents need attention';bannerText.textContent='Review the resident cards and open alerts, then follow your care-home procedures.';bannerTag.textContent='REVIEW';}
    else{bannerTitle.textContent='Live monitoring data is being received';bannerText.textContent='No current concerns are reported by the available sensors. Continue all scheduled and call-bell checks.';bannerTag.textContent='FEED CONNECTED';}
    drawMap($('overviewMap'),residents);drawMap($('fullMap'),residents);
    const priorityOrder={red:0,amber:1,green:2};
    const prioritised=[...residents].sort((a,b)=>(priorityOrder[a.level]??3)-(priorityOrder[b.level]??3));
    $('overviewResidents').replaceChildren(...prioritised.map(residentCard));$('allResidents').replaceChildren(...prioritised.map(residentCard));
    renderAlerts($('overviewAlerts'),alerts.slice(0,4));renderAlerts($('allAlerts'),alerts);
  }
  async function poll(){
    try{const response=await fetch('/api/state',{cache:'no-store'});if(!response.ok)throw new Error('Server returned '+response.status);const data=await response.json();draw(data);}
    catch(error){$('connectionPill').className='live-pill lost';$('connectionLabel').textContent='Server unavailable';$('feedStat').textContent='Offline';$('safetyBanner').className='safety-banner';$('safetyBanner').querySelector('strong').textContent='Cannot reach the monitoring server';$('safetyBanner').querySelector('p').textContent='Check residents in person and contact your system administrator. The information on this page may be out of date.';$('updatedLabel').textContent='Unable to refresh device data';}
  }
  async function acknowledge(id,button){
    if(!id)return;
    button.disabled=true;button.textContent='Saving…';
    try{const response=await fetch('/api/ack',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id})});if(!response.ok)throw new Error('Could not save acknowledgement');await poll();showToast('Alert marked as checked.');}
    catch(error){button.disabled=false;button.textContent='Mark as checked';showToast('Could not save. Please try again.');}
  }
  $('todayLabel').textContent=dateLabel.format(new Date());
  poll();setInterval(poll,3000);
})();