export const GLASS_FRAGMENT = `
precision highp float;
uniform vec2 uRes; uniform float uTime, uFlutes, uAngle, uRefr, uBlur, uLines, uGloss, uGrain, uLight;
uniform vec3 cBase,cMid,cAL,cAR,cCounter,cFoot; uniform float uFootMix,uGlow;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float sstep(float a,float b,float x){return smoothstep(a,b,x);}
vec3 backdrop(vec2 q){
  float ph = uTime*6.2831853;
  float wave = 0.80 - 0.34*q.x + 0.035*sin(q.x*5.0+ph) + 0.02*sin(q.x*9.0-ph*2.0+1.3);
  float d = q.y - wave;
  vec3 col = mix(cBase, cMid, sstep(0.05,0.55,q.y)*0.9);
  col += (uLight>0.5?-1.0:1.0) * 0.012 * sin(q.x*3.0+q.y*2.0+ph);
  vec3 amber = mix(cAL, cAR, sstep(0.05,0.95,q.x + 0.15*sin(q.y*4.0+ph)));
  float body = sstep(-0.42,-0.02,d) * (1.0-sstep(-0.03,0.035,d));
  body = pow(body,1.25)*uGlow;
  col = mix(col, amber, clamp(body,0.,1.));
  col += amber*0.10*uGlow*sstep(-0.55,-0.1,d)*(1.0-sstep(-0.1,0.0,d)) * (uLight>0.5?0.6:1.0);
  vec3 footC = mix(cBase,cFoot,uFootMix);
  vec3 lower = mix(cCounter, footC, sstep(0.05,0.24,d));
  col = mix(col, lower, sstep(-0.004,0.045,d));
  return col;
}
void main(){
  vec2 frag = vec2(gl_FragCoord.x, uRes.y-gl_FragCoord.y);
  vec2 uv = frag/uRes;
  float asp = uRes.x/uRes.y;
  float tn = tan(radians(uAngle));
  float xs = uv.x + (uv.y-0.5)*tn/asp;
  float fl = xs*uFlutes;
  float id = floor(fl);
  float u  = fract(fl);
  float fw = 1.0/uFlutes;
  float cx = (id+0.5)*fw - (uv.y-0.5)*tn/asp;
  float s  = (u-0.5);
  float mag = mix(1.0, -2.6, uRefr);
  float lens = s*mag;
  float stepShift = (hash(vec2(id,3.1))-0.5)*1.1*fw*uRefr;
  float yShift = (hash(vec2(id,7.7))-0.5)*0.09*uRefr + s*0.42*uRefr;
  vec3 acc = vec3(0.); float wsum=0.;
  for(int i=0;i<9;i++){
    float k = (float(i)-4.0)/4.0;
    float w = exp(-k*k*1.6);
    float bx = cx + (lens + k*0.9*uBlur)*fw + stepShift;
    float by = uv.y + yShift + k*0.03*uBlur;
    acc += backdrop(vec2(bx, by))*w; wsum+=w;
  }
  vec3 col = acc/wsum;
  float lightDir = smoothstep(0.0,1.0,u);
  float sheen = pow(1.0-u,2.2)*0.55 + pow(u,6.0)*0.25;
  float shade = pow(u,1.6)*0.35;
  vec3 hi = uLight>0.5 ? vec3(1.0) : vec3(1.0,0.97,0.93);
  col = mix(col, hi, sheen*uGloss*(uLight>0.5?0.38:0.12));
  col *= 1.0 - shade*uGloss*(uLight>0.5?0.13:0.30);
  float wpx = uRes.x*fw;
  float dEdge = min(u,1.0-u)*wpx*cos(radians(uAngle));
  float line = smoothstep(1.35,0.0,dEdge);
  float halo = smoothstep(7.0,0.0,dEdge)*0.18;
  float lineAmt = (line*0.85+halo) * uLines;
  vec3 lc = uLight>0.5 ? vec3(1.0) : vec3(1.0,0.985,0.97);
  col = mix(col, lc, clamp(lineAmt*(uLight>0.5?0.95:0.45),0.,1.));
  float inner = smoothstep(9.0,1.5,dEdge)*(u>0.5?1.0:0.0);
  col *= 1.0 - inner*0.06*uLines*(uLight>0.5?0.7:1.2);
  float g = (hash(frag+uTime*61.0)-0.5)*uGrain;
  col += g;
  gl_FragColor = vec4(clamp(col,0.,1.),1.0);
}
`;
