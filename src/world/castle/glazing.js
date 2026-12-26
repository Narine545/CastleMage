// Subtract the actual octagonal curb from a planar glazing cell. Each pass
// peels off a disjoint outside piece; only the inside goes to the next edge.
// The old centre-of-cell test left open triangles around four of the corners.
export function outsideCurb(cell,ring) {
  const pieces=[];let poly=cell;
  for(let i=0;i<ring.length && poly.length>2;i++){
    const [x,z]=ring[i],[X,Z]=ring[(i+1)%ring.length],inside=[],out=[];
    const side=p=>(X-x)*(p[1]-z)-(Z-z)*(p[0]-x);
    for(let j=0;j<poly.length;j++){
      const a=poly[j],b=poly[(j+1)%poly.length],da=side(a),db=side(b);
      (da>=0?inside:out).push(a);
      if((da>=0)!==(db>=0)){
        const t=da/(da-db),p=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];inside.push(p);out.push(p);
      }
    }
    if(out.length>2)pieces.push(out);poly=inside;
  }
  return pieces;
}
