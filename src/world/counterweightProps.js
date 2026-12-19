// Tool geometry expressed in coordinates along the work surface. This lets
// the same hand tools sit flat on the chest or hang from real pegs.
function hammer(wood,iron,p) {
  wood.addStrut(p(0,0,0),p(0,.59,0),.030,.023,9,.58);
  iron.addStrut(p(-.145,.55,0),p(.07,.55,0),.054,.058,8,.48);
  iron.addStrut(p(.07,.55,0),p(.143,.55,0),.058,.025,6,.48);
  iron.addStrut(p(-.16,.55,0),p(-.141,.55,0),.060,.060,8,.42);
}
function wrench(iron,p) {
  iron.addStrut(p(0,0,0),p(0,.43,0),.028,.037,8,.61);
  const arc=Array.from({length:14},(_,i)=>{
    const a=-.14+i*(Math.PI*1.62)/13;
    return p(Math.cos(a)*.076,.485-Math.sin(a)*.076,0);
  });
  iron.addSweptTube(arc,.024,{sides:7,smooth:true});
  for(const pt of [arc[0],arc.at(-1)]) iron.addStrut(pt,[pt[0],pt[1]+.022,pt[2]],.028,.026,7,.52);
}
function tongs(iron,bronze,p) {
  for(const s of [-1,1]) iron.addSweptTube([p(s*.117,0,0),p(s*.063,.25,0),p(0,.39,0),
    p(-s*.048,.50,0),p(-s*.036,.58,0),p(-s*.009,.605,0)],.018,{sides:8,smooth:true});
  bronze.addStrut(p(0,.39,-.035),p(0,.39,.035),.030,.030,9,.43);
}

export function buildCounterweightProps({b,box,hit,colliders,X,HW,drop}) {
  const wood=b.cwOak, iron=b.cwGuide, bronze=b.cwBronze;
  for(const s of [-1,1]) {
    // Back of the chest clears the wall pilaster even at its widest point.
    const x=s*(HW-.58), z=-23.44;
    const w=.67, d=1.40, top=.97;
    for(const dx of [-.235,.235]) box(wood,x+dx,.055,z,.12,.11,d+.055,.8);
    box(b.cwService,x,.479,z,w,.738,d,1.02);
    for(let i=0;i<5;i++) box(wood,x,.889,z-.552+i*.276,w+.036,.081,.267,.88);
    box(wood,x,.949,z,w+.085,.041,d+.073,1.02);
    for(const dz of [-.56,.56]) {
      box(iron,x,.979,z+dz,w+.074,.021,.094,.66);
      box(iron,x-s*(w*.5+.013),.50,z+dz,.032,.768,.094,.65);
      for(const y of [.18,.55,.88]) bronze.addStrut([X+x-s*.355,y,z+dz],[X+x-s*.369,y,z+dz],.018,.015,7,.5);
    }
    box(iron,x-s*.365,.75,z,.045,.175,.185,.56);
    iron.addSweptTube(Array.from({length:13},(_,i)=>{
      const a=Math.PI*i/12;return [X+x-s*.397,.751-.093*Math.sin(a),z-.064*Math.cos(a)];
    }),.013,{sides:7,smooth:true});
    hammer(wood,iron,(u,v,h)=>[X+x-s*.23+s*v*.78,top+.049+h,z-.30+u+v*.31]);
    wrench(iron,(u,v,h)=>[X+x-s*.18+s*v*.75,top+.030+h,z+.37+u-v*.16]);
    colliders.push(hit(x-.40,x+.40,z-.74,z+.74));

    const rackX=s*(HW-.145), rackZ=-41.26, bottom=-drop+.69;
    for(let i=0;i<4;i++) box(b.cwService,rackX,bottom+.48,rackZ-.51+i*.34,.16,.96,.329,1.06);
    for(const y of [.11,.82]) box(iron,rackX-s*.086,bottom+y,rackZ,.038,.057,1.33,.68);
    const hung=(dz,u,v,h)=>[X+s*(HW-.29)-s*h,bottom+.12+v,rackZ+dz+s*u];
    hammer(wood,iron,(u,v,h)=>hung(-.45,u,v,h));
    wrench(iron,(u,v,h)=>hung(.015,u,v,h));
    tongs(iron,bronze,(u,v,h)=>hung(.47,u,v,h));
    for(const [z1,y1] of [[-.45,.61],[.015,.545],[.47,.67]]) for(const dz of [-.053,.053]) {
      const px=X+s*(HW-.218), yy=bottom+y1, zz=rackZ+z1+dz;
      iron.addSweptTube([[px,yy,zz],[px-s*.105,yy,zz],[px-s*.135,yy+.064,zz]],.016,{sides:7,smooth:true});
    }
  }
}
