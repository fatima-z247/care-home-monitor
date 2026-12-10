const PEOPLE = [
  { id:'resident-01', name:'Alice Morgan', room:'A', wearable:'wearable-01', up:'07:30', bed:'21:30', meds:['07:45','13:00','19:30'] },
  { id:'resident-02', name:'Daniel Reed', room:'B', wearable:'wearable-02', up:'08:00', bed:'22:00', meds:['09:00','12:30','19:00'] },
  { id:'resident-03', name:'Priya Shah', room:'C', wearable:'wearable-03', up:'06:45', bed:'21:00', meds:['08:00','20:00'] }
];
const STATES = { door:['open','closed'], pillbox:['open','closed'], kettle:['heating','idle'], bed:['occupied','unoccupied'] };
const STALE_MS = 20000;
const mins = s => +s.slice(0,2)*60 + +s.slice(3);
const fmt = new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function local(ms){
  const p = Object.fromEntries(fmt.formatToParts(ms).map(x=>[x.type,x.value]));
  return { date:`${p.year}-${p.month}-${p.day}`, min:+p.hour*60 + +p.minute };
}
const fresh = () => ({ devices:{}, doses:{}, alerts:{}, since:null, lastData:0 });
const validState = (id,state) => /^[ABC]-/.test(id) && !!STATES[id.slice(2)]?.includes(state);
const validPos = p => Number.isFinite(p?.x) && Number.isFinite(p?.y);

function setDevice(s,id,value,at){
  const old = s.devices[id];
  if (old && at < old.at) return;           // ignore late, older messages
  s.devices[id] = { value, at };
  if (!id.endsWith('-pillbox') || value!=='open' || !old || old.value==='open') return;
  const person = PEOPLE.find(p=>p.room===id[0]), t = local(at);
  const due = person.meds
    .filter(m => !s.doses[`${t.date}|${person.id}|${m}`] && t.min >= mins(m)-60)
    .sort((a,b)=>Math.abs(t.min-mins(a))-Math.abs(t.min-mins(b)))[0];
  if (due) s.doses[`${t.date}|${person.id}|${due}`] = at;
}
function apply(s,msg,now){
  if (msg?.type==='heartbeat') return true;
  const at = Date.parse(msg?.time);
  if (!at) return false;
  const reading = d => {
    if (PEOPLE.some(p=>p.wearable===d?.deviceId) && validPos(d.position)) setDevice(s,d.deviceId,d.position,at);
    else if (typeof d?.deviceId==='string' && validState(d.deviceId,d.state)) setDevice(s,d.deviceId,d.state,at);
  };
  if (msg.type==='state_snapshot' && Array.isArray(msg.devices)) msg.devices.forEach(reading);
  else if (msg.type==='state_change') reading(msg);
  else if (msg.type==='fall_detected') {
    const p = PEOPLE.find(x=>x.wearable===msg.deviceId), when = Date.parse(msg.occurredAt);
    if (!p || !when || !validPos(msg.position)) return false;
    s.alerts[`fall|${p.wearable}|${msg.occurredAt}`] ??= { person:p.id, text:`${p.name}: possible fall`, at:when, position:msg.position };
  } else return false;
  s.since ??= now; s.lastData = now;
  return true;
}
const inRoom = ({x,y}) => y<=120 ? (x<200?'A':x<400?'B':'C') : y<=195 ? 'corridor' : 'lounge';

function view(s,now){
  const t = local(now), live = now - s.lastData < STALE_MS;
  const residents = PEOPLE.map(p => {
    const red=[], amber=[];
    const pos = s.devices[p.wearable]?.value;
    const outside = pos && (pos.x<0 || pos.x>600 || pos.y<0 || pos.y>330);
    const where = !pos ? null : outside ? 'outside' : inRoom(pos);
    const night = t.min >= mins(p.bed) || t.min < mins(p.up);
    const room = Object.fromEntries(Object.keys(STATES).map(k=>[k, s.devices[`${p.room}-${k}`]?.value ?? null]));
    if (!live) amber.push('No live data. Check on this resident');
    if (!pos || Object.values(room).includes(null)) amber.push('Some sensor readings are missing');
    if (outside) red.push('Outside the building');
    else if (night && where && where!==p.room) amber.push('Out of their room at night');
    if (night && room.kettle==='heating') amber.push('Kettle on at night');
    const meds = p.meds.map(m => {
      const key = `${t.date}|${p.id}|${m}`, taken = s.doses[key], late = t.min - mins(m);
      let status = 'upcoming';
      if (taken) status = local(taken).min - mins(m) > 15 ? 'taken late' : 'taken';
      else if (s.since && late >= -15) {
        const seen = local(s.since);
        if (seen.date===t.date && seen.min > mins(m)-15) status = 'no record';
        else if (late > 60) { status = 'missed'; s.alerts[`dose|${key}`] ??= { person:p.id, text:`${p.name}: ${m} medication not taken`, at:now }; }
        else status = late > 15 ? 'overdue' : 'due now';
      }
      if (status==='overdue') amber.push(`${m} medication overdue`);
      return { time:m, status };
    });
    for (const [id,a] of Object.entries(s.alerts)) if (a.person===p.id && !a.ack && !(id.startsWith('dose|') && s.doses[id.slice(5)])) red.push(a.text.split(': ')[1]);
    return { ...p, position:pos??null, where, ...room, meds, level: red.length?'red':amber.length?'amber':'green', reasons:[...red,...amber] };
  });
  const alerts = Object.entries(s.alerts).filter(([,a])=>!a.ack).map(([id,a])=>({id,...a})).sort((a,b)=>b.at-a.at);
  return { now, live, residents, alerts };
}
module.exports = { PEOPLE, fresh, apply, view };
