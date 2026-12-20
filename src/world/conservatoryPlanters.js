// Shared by masonry and the local analytic contact-shadow shader.
export const PLANTER_BEDS = Object.freeze({ x: 6.42, zNorth: -17.65, zSouth: -26.75, w: 1.56, d: 2.45, plinthOverhang: .04 });

export function planterTrim(w,d,h) {
  const hw=w*.5, hd=d*.5, rim=.16, over=.02;
  const trim=[];
  for (const s of [-1,1]) {
    trim.push([0,h+.055,s*(hd+over-rim/2),w+.08,.11,rim,1.4,.020]);
    trim.push([s*(hw+over-rim/2),h+.055,0,rim,.11,d+2*(over-rim),1.4,.020]);
  }
  const plinthH=.14, bandY=.32, bandH=.065;
  const plinthWidth=2*PLANTER_BEDS.plinthOverhang;
  trim.push([0,plinthH/2,0,w+plinthWidth,plinthH,d+plinthWidth,1.6,.018]);
  trim.push([0,bandY,0,w+.04,bandH,d+.04,1.6,.012]);
  // Quoins stop at the courses instead of crossing their coplanar side faces.
  for (const sx of [-1,1]) for (const sz of [-1,1]) {
    for(const [lo,hi] of [[plinthH,bandY-bandH/2],[bandY+bandH/2,h]]) {
      trim.push([sx*(hw-.06),(lo+hi)/2,sz*(hd-.06),.16,hi-lo,.16,1.2,.012]);
    }
  }
  return trim;
}
