import { MOON_SKY_DIR as L } from '../config.js';

// Orthographic depth from the north moon. Each ray is labelled by its X/Y
// intercept at Z=0; increasing Z goes towards the moon. Bake only the
// static architecture, once. Glass transmits, but its stone tracery casts.
const rx=L[0]/L[2], ry=L[1]/L[2];
export const MOON_SHEET={w:768,h:512,left:-10,bottom:-13,width:66,height:44,far:-72,span:96};
const {w,h,left,bottom,width,height,far,span}=MOON_SHEET;
export function moonTexel(x,y,z){return [(x-z*rx-left)*w/width,(y-z*ry-bottom)*h/height];}
export function bakeCastleMoon(casters) {
  const depths=new Uint16Array(w*h);
  for(const {positions:p,indices} of casters){
    const uv=new Float32Array(p.length/3*2);
    for(let j=0,i=0;j<p.length;j+=3,i+=2){
      uv[i]=(p[j]-p[j+2]*rx-left)*w/width;uv[i+1]=(p[j+1]-p[j+2]*ry-bottom)*h/height;
    }
    for(let j=0;j<indices.length;j+=3){
      const a=indices[j],b=indices[j+1],c=indices[j+2],x=uv[2*a],y=uv[2*a+1];
      const bx=uv[2*b],by=uv[2*b+1],cx=uv[2*c],cy=uv[2*c+1];
      const x0=Math.max(0,Math.ceil(Math.min(x,bx,cx)-.5)),x1=Math.min(w-1,Math.floor(Math.max(x,bx,cx)-.5));
      const y0=Math.max(0,Math.ceil(Math.min(y,by,cy)-.5)),y1=Math.min(h-1,Math.floor(Math.max(y,by,cy)-.5));
      if(x0>x1||y0>y1)continue;
      const u=bx-x,v=by-y,s=cx-x,t=cy-y,det=u*t-v*s;if(Math.abs(det)<1e-6)continue;
      const z=p[3*a+2],dz=p[3*b+2]-z,ez=p[3*c+2]-z;
      for(let iy=y0;iy<=y1;iy++)for(let ix=x0;ix<=x1;ix++){
        const dx=ix+.5-x,dy=iy+.5-y, f=(t*dx-s*dy)/det,g=(u*dy-v*dx)/det;
        if(f<0||g<0||f+g>1)continue;
        const d=Math.round((z+dz*f+ez*g-far)*65535/span),i=ix+w*iy;
        if(d>depths[i])depths[i]=Math.min(d,65535);
      }
    }
  }
  const rgba=new Uint8Array(depths.length*4);
  for(let i=0;i<depths.length;i++){rgba[4*i]=depths[i]>>>8;rgba[4*i+1]=depths[i]&255;rgba[4*i+3]=255;}
  return rgba;
}

// Compare before interpolating: filtered depths cause light leaks at the
// edge of a pier. The same coordinates and encoding serve the dust march.
export const CASTLE_MOON_GLSL=`
  const vec2 sheetSize=vec2(${w}.0,${h}.0);
  vec2 moonUV(vec3 p){return (p.xy-p.z*vec2(${rx.toFixed(7)},${ry.toFixed(7)})-vec2(${left}.0,${bottom}.0))/vec2(${width}.0,${height}.0);}
  float moonTap(sampler2D sheet,vec2 uv,float z){
    vec2 rg=texture2D(sheet,uv).rg;
    float caster=${far}.0+dot(rg,vec2(256.,1.))*(${span}.0/257.0);
    return smoothstep(caster-.10,caster+.04,z);
  }
  float moonClear(sampler2D sheet,vec3 p){
    vec2 uv=moonUV(p);if(any(lessThan(uv,vec2(.001)))||any(greaterThan(uv,vec2(.999))))return 1.;
    vec2 q=uv*sheetSize-.5,b=(floor(q)+.5)/sheetSize,f=fract(q),t=1./sheetSize;
    return mix(mix(moonTap(sheet,b,p.z),moonTap(sheet,b+vec2(t.x,0.),p.z),f.x),
               mix(moonTap(sheet,b+vec2(0.,t.y),p.z),moonTap(sheet,b+t,p.z),f.x),f.y);
  }
`;
