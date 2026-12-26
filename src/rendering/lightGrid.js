// World-space light lists for forward shading. A light belongs to every cell
// intersected by its range, not just the cells in front of the camera.
export const LIGHT_CELL=5;
export const LIGHT_SLOTS=40;
const atlasWidth=512;
export function buildLightGrid(lights) {
  if(lights.length>255) throw new Error('World light atlas supports 255 stationary lights');
  const axes=['x','y','z'];
  const min=axes.map(k=>Math.floor(Math.min(0,...lights.map(l=>l[k]-l.range-(l.gridPad||0)))/LIGHT_CELL)*LIGHT_CELL);
  const dims=axes.map((k,i)=>Math.max(1,Math.ceil((Math.max(0,...lights.map(l=>l[k]+l.range+(l.gridPad||0)))-min[i])/LIGHT_CELL)));
  const cells=Array.from({length:dims[0]*dims[1]*dims[2]},()=>[]);
  const index=(x,y,z)=>x+dims[0]*(z+dims[2]*y);
  lights.forEach((l,i)=>{
    const p=[l.x,l.y,l.z], r=l.range+(l.gridPad||0);
    const low=p.map((n,j)=>Math.max(0,Math.floor((n-r-min[j])/LIGHT_CELL)));
    const high=p.map((n,j)=>Math.min(dims[j]-1,Math.floor((n+r-min[j])/LIGHT_CELL)));
    for(let y=low[1];y<=high[1];y++) for(let z=low[2];z<=high[2];z++) for(let x=low[0];x<=high[0];x++) {
      const dist2=[x,y,z].reduce((s,v,j)=>{
        const a=min[j]+v*LIGHT_CELL,d=Math.max(a-p[j],p[j]-a-LIGHT_CELL,0);return s+d*d;
      },0);
      if(dist2<r*r)cells[index(x,y,z)].push(i+1);
    }
  });
  const maxOverlap=cells.reduce((m,l)=>Math.max(m,l.length),0);
  if(maxOverlap>LIGHT_SLOTS) throw new Error(`Light grid capacity exceeded: ${maxOverlap}/${LIGHT_SLOTS}`);
  const stride=Math.max(1,Math.ceil(maxOverlap/4));
  const used=cells.length*stride, width=Math.min(used,atlasWidth),height=Math.ceil(used/width);
  const data=new Uint8Array(width*height*4);
  cells.forEach((ids,i)=>data.set(ids,i*stride*4));
  return {min,dims,width,height,stride,data,maxOverlap};
}

const byte=(n,max)=>Math.round(Math.max(0,Math.min(1,n/max))*255);
const word=(n,max)=>Math.round(Math.max(0,Math.min(1,n/max))*65535);
export function encodeWorldLights(lights,grid,data=new Uint8Array((lights.length+1)*16)) {
  const row=(lights.length+1)*4;
  for(let i=0;i<lights.length;i++) {
    const l=lights[i],base=(i+1)*4;
    const p=[l.x,l.y,l.z].map((n,j)=>word(n-grid.min[j],grid.dims[j]*LIGHT_CELL));
    p.push(word(l.range,64));
    for(let j=0;j<4;j++){data[base+j]=p[j]>>8;data[base+row+j]=p[j]&255;}
    const intensity=word(l.intensity??l.base??0,128);
    data.set([byte(l.r,2),byte(l.g,2),byte(l.b,2),intensity>>8],base+2*row);
    data[base+3*row]=intensity&255;
    data[base+3*row+1]=l.room||0;
  }
  return data;
}
