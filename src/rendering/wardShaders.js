// The four bytes baked into aux are: exposure to the sky, visibility of the
// moon, material number, and reflected firelight. One draw per ward.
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
  vec3 n=normalize(vN),V=normalize(uCameraPos-vP); float id=floor(vBake.b*7.+.5),sky=vBake.r,moon=vBake.g;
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
    n=faceforward(n,-V,n);moon=.47+.53*moon;
  } else if(id<4.5) albedo=vec3(.077,.085,.101);
  else if(id<5.5) albedo=vec3(.73,.39,.16);
  else if(id<6.5) albedo=vec3(.044,.041,.062);
  else albedo=vec3(.52,.44,.34);
  if(abs(id-2.)<.4){
    vec3 facet=normalize(cross(dFdx(vP),dFdy(vP))); if(dot(facet,n)<0.)facet=-facet;
    n=normalize(n+facet*1.25); float chip=albedo.g;
    albedo*=.63+.30*smoothstep(-.4,.75,n.y);
    float frost=smoothstep(.28,.76,n.y+(chip-.25)*2.4+sin(vP.z*.74+vP.x*.29)*.12);
    albedo=mix(albedo,vec3(.38,.42,.50)*(.48+chip),frost*.52);
  }
  float cosine=max(0.,dot(n,uKey)),hemi=smoothstep(-.70,1.,n.y),dist=length(vP-uCameraPos);
  vec3 light=sky*mix(vec3(.050,.054,.079),vec3(.138,.172,.229),hemi);
  light+=vec3(.19,.26,.39)*cosine*moon;
  float glaze=id>.5 && id<1.5?.055:id>6.5?.28:.03;
  vec3 col=albedo*vTint*(light+vec3(1.32,.43,.095)*vBake.a);
  col+=glaze*moon*pow(max(dot(n,normalize(V+uKey)),0.),24.)*vec3(.40,.55,.82);
  // Grazing skylight separates one roof from the next without front-lighting the entire cliff.
  col+=vec3(.019,.029,.053)*pow(max(0.,1.-abs(dot(n,V))),2.)*sky;
  float lamp=step(4.5,id)*(1.-step(5.5,id));
  // Warm transmission is independent of lunar exposure. Lead and shutters
  // are ordinary unlit geometry, not painted squares on a bright facade.
  col+=lamp*mix(vec3(1.12,.56,.19),vec3(.66,.29,.11),smoothstep(.18,1.,vUV.y))*vTint*(.97+.03*sin(uTime*1.7+vP.x));
  float air=1.-exp(-.003*max(dist-22.,0.));
  col=mix(col,vec3(.034,.046,.077),air*.75);
  if(vP.y< -7.35){vec3 delta=vP-uCameraPos;vec4 mist=abyssMist(uCameraPos,normalize(delta),length(delta),uTime);col=mix(col,mist.rgb,mist.a);}
  gl_FragColor=vec4(col,1.);
}`;
