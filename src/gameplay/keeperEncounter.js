// Deterministic encounter rules. Rendering and player input are adapters.
export const SPELLS = Object.freeze({ spark: { delay: 0, recovery: .29 }, seal: { delay: .58, recovery: 1.03 } });
const ROUTE = [[17.6,-42],[17.6,-34.3],[24,-34.3],[33.1,-34.3],[33.1,-42.1],[24,-41.9]];

export function createKeeperFight() {
  return { phase:'idle', enemy:[...ROUTE[0]], next:1, shade:3, wards:3,
    spell:'spark', cooldown:0, cast:null, timer:0, mark:null };
}
export function startKeeperFight(s) {
  Object.assign(s,createKeeperFight(),{phase:'prowl',timer:2.6});
}
export function beginCast(s) {
  if(!['prowl','warning','exposed'].includes(s.phase)||s.cooldown>0||s.cast) return false;
  const spell=s.spell;
  s.cast={spell, remaining:SPELLS[spell].delay};
  s.cooldown=SPELLS[spell].recovery;
  return true;
}
export function hitKeeper(s, spell) {
  if(spell==='spark' && s.phase==='warning') {
    s.phase='exposed';s.timer=2.05;s.mark=null;return 'interrupt';
  }
  if(spell==='seal' && s.phase==='exposed') {
    s.shade--;
    s.phase=s.shade?'prowl':'won';s.timer=1.55;s.mark=null;
    return s.shade?'seal':'won';
  }
  return 'blocked';
}
export function stepKeeper(s,dt,player) {
  const events=[];
  if(!['prowl','warning','exposed'].includes(s.phase)) return events;
  if (!player.inside) {
    s.phase='retreated';s.mark=null;s.cast=null;return ['retreated'];
  }
  s.cooldown=Math.max(0,s.cooldown-dt);
  if(s.cast) {
    s.cast.remaining-=dt;
    if(s.cast.remaining<=0) {events.push(s.cast.spell);s.cast=null;}
  }
  const inArena=player.z>-46.28 && player.z<-30.65;
  if(s.phase==='prowl') {
    const target=ROUTE[s.next];
    const d=Math.hypot(target[0]-s.enemy[0],target[1]-s.enemy[1]);
    const step=Math.min(d,dt*2.0);
    if(d>0) for(let i=0;i<2;i++) s.enemy[i]+=(target[i]-s.enemy[i])*step/d;
    if(d<=step) s.next=(s.next+1)%ROUTE.length;
    if(inArena) {
      s.timer-=dt;
      if(s.timer<=0) { s.phase='warning';s.timer=1.55;s.mark=[player.x,player.z];events.push('warning'); }
    }
  } else {
    s.timer-=dt;
    if(s.timer<=0) {
      if(s.phase==='warning'&&inArena&&Math.hypot(player.x-s.mark[0],player.z-s.mark[1])<1.26) {
        s.wards--;events.push('ward');
      }
      s.phase=s.wards?'prowl':'lost';s.timer=1.75;s.mark=null;
      if(!s.wards) {s.cast=null;events.push('lost');}
    }
  }
  return events;
}
