// The four bytes baked into aux are: exposure to the sky, visibility of the
// last light, material number, and reflected firelight. One draw per ward.
export const WARD_VERTEX=`precision highp float;
attribute vec3 position,normal; attribute vec2 uv; attribute vec4 color,aux;
uniform mat4 world,viewProjection; uniform float uTime;
varying vec3 vP,vN,vTint; varying vec4 vBake; varying vec2 vUV;
void main(){
  vec3 p=position; vUV=uv; vN=normal; vTint=color.rgb*2.;vBake=aux;
  if(abs(aux.b*7.-3.)<.3){
    float w=uv.x*uv.x, phase=uTime*2.8-p.x*2.45+p.z*.23;
    p.z+=w*(.28*sin(phase)+.115*sin(phase*1.8+uv.y*1.7));
    p.y+=w*(.11*sin(phase*.77-uv.y)+.044*sin(phase*2.));
    vN=normalize(normal+vec3(.78*w*cos(phase),.14*w*cos(phase+uv.y),0.));
  }
  vP=(world*vec4(p,1.)).xyz; gl_Position=viewProjection*vec4(vP,1.);
}`;
export const wardFragment=mist=>`precision highp float;
uniform sampler2D uStone,uSlate,uCliff; uniform vec3 uCameraPos,uKey; uniform float uTime,uClipY;
varying vec3 vP,vN,vTint; varying vec4 vBake; varying vec2 vUV;
${mist}
void main(){
  if(uClipY>.5 && vP.y<-.02) discard;
  vec3 n=normalize(vN),V=normalize(uCameraPos-vP); float id=floor(vBake.b*7.+.5),sky=vBake.r,sun=vBake.g;
  vec3 albedo;
  if(id<.5) albedo=texture2D(uStone,vUV).rgb*vec3(.94,.88,.85);
  else if(id<1.5) albedo=texture2D(uSlate,vUV).rgb*vec3(.54,.61,.67);
  else if(id<2.5) albedo=texture2D(uCliff,vUV).rgb*vec3(.74,.70,.82);
  else if(id<3.5){
    vec2 p=(vUV-vec2(.32,.49))*vec2(1.,.53);float r=length(p),aa=max(.002,fwidth(r));
    float ring=1.-smoothstep(.005,.005+aa,abs(r-.135));
    float star=abs(p.x*p.y)+abs(p.x)*.012+abs(p.y)*.009;
    float arms=(1.-smoothstep(.0022,.0022+fwidth(star),star))*(1.-smoothstep(.15,.18,r));
    float trim=1.-smoothstep(.012,.027,min(abs(vUV.y-.10),abs(vUV.y-.9)));
    albedo=mix(vec3(.38,.026,.071),vec3(.65,.39,.23),max(ring,max(arms,trim*.68)));
    n=faceforward(n,-V,n);sun=.47+.53*sun;
  } else if(id<4.5) albedo=vec3(.077,.085,.101);
  else if(id<5.5) albedo=vec3(.73,.39,.16);
  else if(id<6.5) albedo=vec3(.044,.041,.062);
  else albedo=vec3(.52,.44,.34);
  if(abs(id-2.)<.4){
    vec3 facet=normalize(cross(dFdx(vP),dFdy(vP))); if(dot(facet,n)<0.)facet=-facet;
    n=normalize(n+facet*1.25); float chip=albedo.g;
    albedo*=.63+.30*smoothstep(-.4,.75,n.y);
    float frost=smoothstep(.28,.76,n.y+(chip-.25)*2.4+sin(vP.z*.74+vP.x*.29)*.12);
    albedo=mix(albedo,vec3(.67,.72,.80)*(.50+chip*1.42),frost*.86);
  }
  float cosine=max(0.,dot(n,uKey)),hemi=smoothstep(-.70,1.,n.y),dist=length(vP-uCameraPos);
  vec3 light=sky*mix(vec3(.105,.084,.16),vec3(.31,.37,.56),hemi);
  light+=vec3(.84,.63,.48)*cosine*sun;
  if(abs(id-3.)<.4)light+=vec3(.39,.19,.17)*(.65+.35*hemi);
  float glaze=id>.5 && id<1.5?.135:id>6.5?.91:.14;
  vec3 col=albedo*vTint*(light+vec3(1.28,.49,.17)*vBake.a);
  col+=glaze*sun*pow(max(dot(n,normalize(V+uKey)),0.),20.)*vec3(.53,.44,.42);
  if(id>4.5 && id<5.5)col+=vec3(.59,.28,.101)*(.89+.06*sin(uTime*2.1+vP.x));
  float air=1.-exp(-.0025*max(dist-25.,0.));
  col=mix(col,vec3(.162,.133,.228),air*.68);
  if(vP.y< -7.35){vec3 delta=vP-uCameraPos;vec4 mist=abyssMist(uCameraPos,normalize(delta),length(delta),uTime);col=mix(col,mist.rgb,mist.a);}
  gl_FragColor=vec4(col,1.);
}`;
