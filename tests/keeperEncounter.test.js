import test from 'node:test';
import assert from 'node:assert/strict';
import { beginCast, createKeeperFight, hitKeeper, startKeeperFight, stepKeeper } from '../src/gameplay/keeperEncounter.js';
const court={x:24,z:-38,inside:true};
const tick=(s,seconds,player=court)=>{
  const out=[];for(let t=0;t<seconds;t+=.025)out.push(...stepKeeper(s,.025,player));return out;
};

test('The keeper only wakes by choice and keeps the crypt as a staging area',()=>{
  const s=createKeeperFight();
  assert.equal(beginCast(s),false);
  startKeeperFight(s);
  assert.deepEqual(tick(s,4,{...court,z:-50}),[]);
  assert.ok(tick(s,2.7).includes('warning'));
});
test('A spark opens the ward; three charged seals quiet the keeper',()=>{
  const s=createKeeperFight();startKeeperFight(s);
  assert.equal(hitKeeper(s,'seal'),'blocked');
  for(let i=0;i<3;i++) {
    tick(s, i===0?2.7:1.65);
    s.spell='spark';assert.ok(beginCast(s));assert.ok(tick(s,.025).includes('spark'));
    assert.equal(hitKeeper(s,'spark'),'interrupt');
    tick(s,.30);s.spell='seal';assert.ok(beginCast(s));
    assert.ok(!tick(s,.30).includes('seal'));assert.ok(tick(s,.31).includes('seal'));
    assert.equal(hitKeeper(s,'seal'),i===2?'won':'seal');
  }
  assert.equal(s.phase,'won');assert.equal(beginCast(s),false);
});
test('Moving out of the warning avoids damage; retreat clears the encounter',()=>{
  const s=createKeeperFight();startKeeperFight(s);tick(s,2.7);
  assert.equal(s.phase,'warning');tick(s,1.6,{...court,x:27});assert.equal(s.wards,3);
  tick(s,1.8);assert.ok(tick(s,1.6).includes('ward'));assert.equal(s.wards,2);
  assert.deepEqual(stepKeeper(s,.02,{...court,inside:false}),['retreated']);
  startKeeperFight(s);assert.equal(s.wards,3);
});
