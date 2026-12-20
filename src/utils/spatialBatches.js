// Keep authored vertex data unmodified. Whole triangles belong to the tile
// containing their centroid; Babylon computes actual mesh bounds from every
// copied vertex, including triangles crossing tile seams.
export function splitSpatialBatches(geometry, size) {
  const tiles=new Map();
  const channels=[['positions',3],['normals',3],['uvs',2],['colors',4]];
  for(let i=0;i<geometry.indices.length;i+=3) {
    const a=geometry.indices[i], b=geometry.indices[i+1], c=geometry.indices[i+2];
    const p=geometry.positions;
    const ix=Math.floor((p[a*3]+p[b*3]+p[c*3])/(3*size));
    const iz=Math.floor((p[a*3+2]+p[b*3+2]+p[c*3+2])/(3*size));
    const key=`${ix}_${iz}`;
    if(!tiles.has(key)) tiles.set(key,{positions:[],normals:[],uvs:[],colors:[],indices:[],remap:new Map()});
    const tile=tiles.get(key);
    for(const v of [a,b,c]) {
      if(!tile.remap.has(v)) {
        tile.remap.set(v,tile.positions.length/3);
        for(const [channel,width] of channels) for(let j=0;j<width;j++) tile[channel].push(geometry[channel][v*width+j]);
      }
      tile.indices.push(tile.remap.get(v));
    }
  }
  return [...tiles].map(([id,{remap,...data}])=>({id,...data}));
}
