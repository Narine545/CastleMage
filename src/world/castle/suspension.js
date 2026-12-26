// All dimensions in metres. The staple belongs to the building; the first
// free link bears on its lower arc. Successive links turn through 90 degrees.
const TAU=2*Math.PI;
export function eye(iron,x,y,z,rx,ry,wire,angle=0) {
  const c=Math.cos(angle),s=Math.sin(angle);
  const path=Array.from({length:10},(_,i)=>{
    const a=TAU*i/10,h=rx*Math.cos(a);
    return [x+c*h,y+ry*Math.sin(a),z+s*h];
  });
  iron.addSweptTube(path,wire,{sides:5,closed:true,smooth:true,refUp:[-s,0,c],uvScaleV:.32});
}
export function chain(iron,x,top,z,length,gauge=1) {
  const n=Math.max(1,Math.round(length/(.137*gauge))),pitch=length/n;
  for(let j=0;j<n;j++) eye(iron,x,top-(j+.5)*pitch,z,.038*gauge,pitch*.5+.011*gauge,.012*gauge,Math.PI*(.12+(j%2)*.5));
}

// A braced, riveted crane for a wall lamp. The shoe, heel and both rivets
// enter the masonry; the pin goes through the nose, not through a glass pane.
export function wallCrane(iron,x,y,z,nx,nz,reach) {
  const point=(d,h,w=0)=>[x+nx*d-nz*w,y+h,z+nz*d+nx*w];
  iron.addBox(...point(.021,-.11),nx?.075:.19,.41,nx?.19:.075,0,.57,.009);
  for(const h of [-.26,.036])iron.addStrut(point(.05,h),point(.077,h),.027,.025,8);
  iron.addSweptTube([point(.045,-.22),point(reach*.46,-.19),point(reach*.77,-.085),point(reach-.025,0)],.022,{sides:6});
  iron.addSweptTube([point(.04,0),point(reach*.55,.055),point(reach,0)],.032,{sides:8});
  return point(reach,0);
}

export function hangLamp(iron,lamps,x,seat,z,length,{scale=1,style='vault',lit=true,group=style,
  glazed=false,range=5,base=1.85,draft=.039,shoe=.105}={}) {
  const r=shoe*scale, jointY=seat-.117*scale;
  iron.addLathe(x,seat-.052*scale,z,[[r*.50,0],[r*.81,.013*scale],[r,.032*scale],[r,.071*scale]],8,{rotY:Math.PI/8});
  eye(iron,x,seat-.073*scale,z,.035*scale,.045*scale,.012*scale,Math.PI*.62);
  const wickY=jointY-length-.39*scale;
  lamps.push({kind:'pendant',x,y:wickY,z,jointY,length,scale,style,group,lit,glazed,base,range,draft});
}
