// ---PARS---
uniform vec3 uSunDirView;
uniform vec3 uSunColor;
uniform float uTrans;
// ---APPLY---
{
  // cheap subsurface term: light that passes through thin leaves / petals when the sun is behind them
  vec3 Vv = normalize(vViewPosition);
  float through = clamp(-dot(normal, uSunDirView), 0.0, 1.0);
  float fwd = 0.30 + 0.70 * pow(clamp(dot(-Vv, uSunDirView), 0.0, 1.0), 3.0);
  totalEmissiveRadiance += diffuseColor.rgb * uSunColor * through * fwd * uTrans;
}
