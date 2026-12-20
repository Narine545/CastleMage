import { samplePointedArch } from '../utils/archMath.js';
import { CW as C } from './counterweightState.js';

// The hall portal, sloping barrel and machine-room bulkhead all share
// the same intrados profile. Only the cross ribs project into the tunnel.
export function buildCounterweightTunnel(b,colliders,addLamp) {
  const {X, DOOR_HW:w, THROAT_Z:entry, TUNNEL_TOP:top,TUNNEL_BOTTOM:bottom,
    TUNNEL_STEPS:count,Y_SHIFT:drop}=C;
  const exit=entry+C.Z_SHIFT, roof=9.2+drop, base=-13.5+drop;
  const tunnel=b.cwTunnel, ribs=b.cwRibs, stair=b.cwTreads;
  const arch=samplePointedArch(w,3.55,1.45,14,.88);
  const ramp=z=>drop*Math.min(1,Math.max(0,(top-z)/(top-bottom)));
  const p=(x,y,z)=>[X+x,y+ramp(z),z];
  const tread=(a,d,y)=>stair.addBox(X,y-.195,(a+d)*.5,2*w,.39,a-d,0,1.55,.006);
  tread(C.DOOR_Z,top,0);
  for(let i=0;i<count;i++) {
    const a=top+(bottom-top)*i/count,d=top+(bottom-top)*(i+1)/count;
    tread(a,d,drop*i/count);
  }
  tread(bottom,exit,drop);
  for(const [a,d] of [[entry,top],[top,bottom],[bottom,exit]]) {
    for(const s of [-1,1]) tunnel.addQuad(p(s*w,-.29,a),p(s*w,-.29,d),p(s*w,3.55,d),p(s*w,3.55,a),[-s,0,0],
      [[-a/1.8,0],[-d/1.8,0],[-d/1.8,2],[-a/1.8,2]]);
    let arc=0;
    for(let i=0;i<arch.length-1;i++) {
      const [x,y]=arch[i],[u,v]=arch[i+1];
      const next=arc+Math.hypot(u-x,v-y)/1.65;
      tunnel.addQuad(p(x,y,a),p(u,v,a),p(u,v,d),p(x,y,d),[-(x+u)*.28,-1,0],
        [[arc,-a/1.82],[next,-a/1.82],[next,-d/1.82],[arc,-d/1.82]]);
      arc=next;
    }
  }
  // Bulkhead at the machine bastion: solid flanks and a fitted cutout.
  for(const s of [-1,1]) {
    const width=C.HW-w;
    tunnel.addBox(X+s*(w+width*.5),(roof+base)*.5,exit+.24,width,roof-base,.48,0,2.3,0,s<0?59:55);
  }
  // Tunnel lining owns the jamb faces; the landing tread owns the top.
  // Retain the vault below the entry floor: previously this central panel
  // was missing, exposing sky from the bottom of the moving lift.
  tunnel.addBox(X,(base+drop)*.5,exit+.24,2*w,drop-base,.48,0,2.15,0,35);
  const face=(x,y,z)=>[X+x,y+drop,z];
  for(const [z,s] of [[exit, -1],[exit+.48,1]]) {
    for(let i=0;i<arch.length-1;i++) {
      const [x,y]=arch[i],[u,v]=arch[i+1];
      tunnel.addQuad(face(x,y,z),face(u,v,z),[X+u,roof,z],[X+x,roof,z],[0,0,s],
        [[x*.54,y*.54],[u*.54,v*.54],[u*.54,(roof-drop)*.54],[x*.54,(roof-drop)*.54]]);
    }
  }
  // Dark external saddle above the vault and side shoulders; internal roof
  // has its own contour and no competing face on its inside.
  for(const s of [-1,1]) tunnel.addBox(X+s*(w+.35),(base+5)*.5,(entry+exit)*.5,.64,5-base,entry-exit,0,2.3,0,61);
  tunnel.addBox(X,5.18,(entry+exit)*.5,2*(w+.64),.36,entry-exit,0,2.4,0,61);

  for(const z of [-24.6,-28.3,-32.45]) {
    const a=z+.16,d=z-.16;
    for(const s of [-1,1]) ribs.addBox(X+s*(w-.062),ramp(z)+1.73,z,.13,3.64,.32,0,1.1,.012);
    for(let i=0;i<arch.length-1;i++) {
      const [x,y]=arch[i],[u,v]=arch[i+1];
      const inner=(x,y,z)=>p(x*.925,3.47+(y-3.55)*.93,z);
      const out=(x,y,z)=>p(x*1.004,y+.008,z);
      ribs.addQuad(inner(x,y,a),inner(u,v,a),inner(u,v,d),inner(x,y,d),[-(x+u)*.32,-1,0]);
      for(const [q,s] of [[a,1],[d,-1]]) ribs.addQuad(inner(x,y,q),inner(u,v,q),out(u,v,q),out(x,y,q),[0,0,s]);
    }
  }
  // Leaves remain parked against the jamb rather than being moved down the tunnel.
  for(const s of [-1,1]) {
    const x=X+s*(w-.086), z=entry-.80;
    b.cwOak.addBox(x,1.78,z,.17,3.55,1.55,0,1.3,.012);
    for(const y of [.52,1.78,2.99]) {
      b.cwIron.addBox(x-s*.09,y,z,.055,.12,1.49,0,.9,.008);
      b.cwBronze.addBox(x,y,entry-.055,.23,.16,.22,0,.7,.012);
    }
    colliders.push({type:'box',minX:x-.09,maxX:x+.09,minZ:entry-1.59,maxZ:entry-.03});
  }
  for(const [s,z] of [[1,-24.95],[-1,-28.63],[1,-32.77]]) addLamp(s,w,ramp(z)+1.86,z);
}
