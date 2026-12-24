import { grainNoise } from '../../rendering/castleTiles.js';
import { CW } from '../counterweightState.js';

// Sections of the continuous bedrock shoulder under the machine bastion.
// X, south toe, north toe, minimum crown Y (world metres). It is a hollow
// *exterior* skin: the service loop, staircase and lake retain their own
// inward-facing linings. The roof is not a lid cut to a floor plan.
const back=CW.END+CW.Z_SHIFT-.96+.025, left=CW.X-CW.HW-.96, right=CW.X+CW.HW+.96;
const sections=[
  [-57.9,-63.8,-62.6,-9.1], [left,-70.1,back,-6.6], [-49.2,-75.6,back,-6.35],
  [-43.5,-76.1,back,-6.55], [right,-76.8,back,-6.45], [-33.3,-76.0,-55.86,-6.30],
  [-26.4,-76.43,-54.91,-6.55], [-22.3,-75.18,-54.7,-6.52], [-18.5,-70.48,-55.02,-6.78],
  [-14.6,-68.6,-54.95,-6.84], [-9.6,-66.7,-55.43,-7.55], [-5,-67.52,-54.58,-8.63],
  [.9,-71.37,-50.61,-8.76], [3.5,-73.86,-48.25,-10.08], [6.5,-75.52,-44.56,-11.52],
  [12,-76.49,-41.60,-11.77], [19.6,-78.44,-40.8,-11.89], [26.1,-78.2,-42.1,-11.57],
  [33.5,-75.8,-47.5,-12.05], [40.4,-70.42,-49.33,-12.14], [44.8,-65.3,-54.8,-12.27],
  [46.5,-61.2,-58.4,-13.34],
];
const mix=(a,b,t)=>a+(b-a)*t;

export function buildBuriedShell(rock) {
  const noise=grainNoise(963), rows=[],n=16;
  const crown=([x,south,north,bed])=>{
    const dock=x>=left-1e-6 && x<=right+1e-6;
    return Array.from({length:n+1},(_,i)=>{
      const v=i/n,z=mix(south-.69*noise(.47*x,3),north+(dock?0:.63*noise(.52*x,11)),v);
      const joint=1-Math.abs(2*noise(x*.31+z*.14,z*.54)-1);
      const ledge=.26+1.01*noise(x*.23,z*.24)+.83*joint+.47*Math.sin(v*Math.PI);
      return [x,bed+ledge,z];
    });
  };
  for(let i=1;i<sections.length;i++){
    const a=sections[i-1],b=sections[i],steps=Math.ceil((b[0]-a[0])/1.6);
    for(let j=0;j<steps;j++)rows.push(crown(a.map((v,k)=>mix(v,b[k],j/steps))));
  }
  rows.push(crown(sections.at(-1)));
  const tri=(a,b,c,n)=>rock.addTri(a,b,c,n);
  for(let i=1;i<rows.length;i++)for(let j=1;j<=n;j++){
    const a=rows[i-1][j-1],b=rows[i][j-1],c=rows[i][j],d=rows[i-1][j];
    if((i+j)%2){tri(a,b,c,[0,1,0]);tri(a,c,d,[0,1,0]);}
    else {tri(a,b,d,[0,1,0]);tri(b,c,d,[0,1,0]);}
  }
  const bed=p=>[p[0],-35.7,p[2]];
  for(let i=1;i<rows.length;i++){
    rock.addQuad(bed(rows[i-1][0]),bed(rows[i][0]),bed(rows[i][n]),bed(rows[i-1][n]),[0,-1,0]);
  }
  // Jointed skirts plunge into the abyss. End at the actual rear of the
  // machine room: only fill BELOW its foundation, not across its lower door.
  const rim=[...rows.map(r=>r[0]),...rows.at(-1).slice(1),...rows.slice(0,-1).reverse().map(r=>r[n]),...rows[0].slice(1,-1).reverse()];
  const dock=p=>Math.abs(p[2]-back)<1e-5 && p[0]>=left-1e-6 && p[0]<=right+1e-6;
  const station=(p,t)=>{
    const [x,y,z]=p, dx=x+6,dz=z+59,len=Math.hypot(dx,dz)||1;
    const fold=dock(p)?0:Math.sin(Math.PI*t)*(1.55+2.6*noise(x*.6+t,z*.6));
    return [x+fold*dx/len,mix(y,-35.7,t),z+fold*dz/len];
  };
  for(let i=0;i<rim.length;i++){
    const a=rim[i],b=rim[(i+1)%rim.length],out=[b[2]-a[2],0,a[0]-b[0]];
    if(dock(a)&&dock(b)){
      const bedY=CW.Y_SHIFT-13.5-1.10;
      rock.addQuad([a[0],bedY,back],[b[0],bedY,back],station(b,1),station(a,1),out);
    }else for(const [u,v] of [[0,.095],[.095,.22],[.22,.41],[.41,.67],[.67,1]]){
      tri(station(a,u),station(b,u),station(a,v),out);tri(station(b,u),station(b,v),station(a,v),out);
    }
  }
}
