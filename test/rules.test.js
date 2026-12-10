const test = require('node:test'), assert = require('node:assert');
const { fresh, apply, view } = require('../rules');
const at = s => Date.parse(`2026-12-10T${s}:00Z`);
const msg = (t,o) => ({ time:new Date(at(t)).toISOString(), ...o });

test('two copies of a fall make one red alert', () => {
  const s = fresh(), f = { type:'fall_detected', deviceId:'wearable-01', occurredAt:'2026-12-10T10:00:00Z', position:{x:1,y:1} };
  apply(s,msg('10:00',f),at('10:00')); apply(s,msg('10:01',f),at('10:01'));
  const v = view(s,at('10:01'));
  assert.equal(v.alerts.length,1); assert.equal(v.residents[0].level,'red');
});
test('no data is never green', () => {
  assert.ok(view(fresh(),at('10:00')).residents.every(r=>r.level!=='green'));
});
test('dose is overdue, then missed; opening the pillbox records it', () => {
  const s = fresh(), box = (t,state) => apply(s,msg(t,{type:'state_change',deviceId:'A-pillbox',state}),at(t));
  box('07:00','closed');
  const dose = t => view(s,at(t)).residents[0].meds[0].status;
  assert.equal(dose('08:15'),'overdue'); assert.equal(dose('08:46'),'missed');
  box('08:50','open'); assert.equal(dose('08:51'),'taken late');
});
