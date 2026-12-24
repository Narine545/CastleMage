export const SKY_CLOUD_GLSL = `
    float skyHash(vec2 p) {
      p=fract(p*vec2(234.34,435.345));p+=dot(p,p+34.23);return fract(p.x*p.y);
    }
    float skyNoise(vec2 p) {
      vec2 i=floor(p), f=fract(p);f=f*f*(3.0-2.0*f);
      return mix(mix(skyHash(i),skyHash(i+vec2(1.,0.)),f.x),
                 mix(skyHash(i+vec2(0.,1.)),skyHash(i+1.),f.x),f.y);
    }
    float skyFbm(vec2 p) {
      float v=0., a=.54;
      for(int i=0;i<4;i++) {v+=a*skyNoise(p);p=mat2(1.61,1.22,-1.22,1.61)*p+vec2(15.1,23.7);a*=.49;}
      return v;
    }
    float cloudField(vec2 p,float time) {
      vec2 wind=vec2(time*.006,-time*.0026);
      float low=skyFbm(p*3.9+wind);
      float high=skyNoise(p*8.6+vec2(6.2,19.5)-wind*.63);
      return smoothstep(.44,.74,low*.87+high*.13);
    }
    // Continuous across due south and both poles. A horizontal cloud deck,
    // not an azimuth chart with a 1 -> 0 discontinuity for the mip filter.
    float nightCloud(vec3 d,vec3 eye,float time) {
      vec2 p=eye.xz*.0016+d.xz/max(.22,d.y+.34);
      p=mat2(.84,.27,-.30,1.13)*p;
      return .78*cloudField(p,time)*smoothstep(-.055,.21,d.y);
    }
    vec3 cloudVeil(vec3 sky,float vapor,float moonDist){
      vec3 silver=mix(vec3(.032,.045,.080),vec3(.32,.39,.49),exp(-moonDist*7.5));
      return mix(sky,silver,vapor*.83);
    }
`;

// The air at the foot of the sky and in front of both mountain belts is the
// same colour. Only the moon breaks that continuity, never a sunlit far slope.
export const NIGHT_AIR = `
  vec3 nightAir(vec3 d,vec3 moon){
    vec3 low=mix(vec3(.053,.069,.107),vec3(.083,.104,.165),smoothstep(-.035,.19,d.y));
    vec3 air=mix(low,vec3(.014,.023,.059),smoothstep(.16,.84,d.y));
    float a=length(d-moon);
    return air+vec3(.28,.38,.58)*(.30*exp(-12.*a)+.055*exp(-3.4*a));
  }
`;
