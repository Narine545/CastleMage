const plus=(a,b,s=1)=>a.map((v,i)=>v+s*b[i]), dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
function triangles(mesh){
  const vert=i=>mesh.positions.slice(3*i,3*i+3),tris=[];
  for(let i=0;i<mesh.indices.length;i+=3){
    const [a,b,c]=mesh.indices.slice(i,i+3).map(vert),u=plus(b,a,-1),v=plus(c,a,-1);
    tris.push({a,u,v,n:cross(v,u)}); // Babylon's front face
  }
  return tris;
}
// Signed ray/triangle hit. Reject the back face: a lining seen in a wireframe
// or with culling disabled is not evidence of an intact external wall.
function hit(tris,eye,dir,max) {
  let nearest=Infinity;
  for(const {a,u,v,n} of tris){
    const det=dot(n,dir);if(det>=-1e-10)continue;
    const offset=plus(eye,a,-1),t=-dot(n,offset)/det;
    if(t<0||t>max||t>=nearest)continue;
    const p=plus(offset,dir,t),uu=dot(u,u),uv=dot(u,v),vv=dot(v,v),r=dot(p,u),s=dot(p,v),d=uu*vv-uv*uv;
    if(d<1e-15)continue;
    const f=(r*vv-s*uv)/d,g=(s*uu-r*uv)/d;
    if(f>=-1e-7 && g>=-1e-7 && f+g<1.0000001)nearest=t;
  }
  return nearest;
}
export { plus,dot,triangles,hit };
