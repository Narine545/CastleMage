// The same pin, rest length and angle drive iron, panes, the wick and the
// position packed into the world light atlas. No per-lamp draw calls.
export function swingLamp(l,t) {
  const ph=l.x*.71+l.z*.39;
  const a=l.draft*(Math.sin(t*1.48+ph)+.23*Math.sin(t*2.17+ph*.63));
  const d=l.y+.056*l.scale-l.jointY;
  const travel=-Math.sin(a)*d;
  return [l.x+.6*travel,l.jointY+Math.cos(a)*d,l.z+.8*travel];
}
export const JOINT_GLSL=`
#ifdef LAMP_JOINT
attribute vec4 joint;
mat2 pinRotation(){float ph=dot(joint.xz,vec2(.71,.39));
  float a=joint.w*(sin(uTime*1.48+ph)+.23*sin(uTime*2.17+ph*.63));
  return mat2(cos(a),sin(a),-sin(a),cos(a));}
vec3 turnOnPin(vec3 q){const vec2 wind=vec2(.6,.8);
  float along=dot(q.xz,wind);vec2 v=pinRotation()*vec2(along,q.y);
  q.xz+=wind*(v.x-along);q.y=v.y;return q;}
vec3 swing(vec3 p){return joint.xyz+turnOnPin(p-joint.xyz);}
#endif`;
