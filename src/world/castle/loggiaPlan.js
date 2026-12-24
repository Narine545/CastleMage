// North-side oriel of the viaduct. Same broken octagon for the floor, the
// capsule perimeter and the map. The south side is open, not another railing.
export const LOGGIA = { left:20.88, right:23.92, cx:22.4, join:-10.45, tread:.34, rise:.16, count:3 };
export const LOGGIA_ROOF=6.13; // ridge bed; add .08 for the slate cap
export const LOGGIA_LAMP={x:20.13,y:2.42,z:-7.97}; // flame centre
const {left,right,join,tread,count}=LOGGIA;
const landing=join+tread*count;
export const LOGGIA_EDGE=[
  [right,join], [right,landing], [25.08,-8.32], [25.08,-6.52], [24.04,-5.28],
  [20.76,-5.28], [19.72,-6.52], [19.72,-8.32], [left,landing], [left,join],
];
export function loggiaFloor(x,z) {
  if(x<19.72 || x>25.08 || z<join || z> -5.28)return null;
  // The two splayed edges do not license floor outside the balcony.
  const width=z<landing?right-LOGGIA.cx:z< -8.32?right-LOGGIA.cx+(25.08-right)*(z-landing)/(-8.32-landing):z< -6.52?25.08-LOGGIA.cx:25.08-LOGGIA.cx-1.04*(z+6.52)/1.24;
  if(Math.abs(x-LOGGIA.cx)>width+.00001)return null;
  return Math.min(count,Math.floor((z-join)/tread)+1)*LOGGIA.rise;
}
// Tuple order shared with the map; the optional pitch frames the keep on arrival.
export const LOGGIA_VIEW=[22.64,-8.66,-.200,null,-.190];
