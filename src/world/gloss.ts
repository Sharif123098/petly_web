import { Color, MeshPhongMaterial, type Texture } from 'three'

/**
 * Eyes and noses. Two lights always shine in them, wherever the pet looks: without these an eye seems lifeless.
 * They are drawn here, because a real reflection takes the graphics chip a second to get ready.
 */
export function glossMaterial(map: Texture) {
  const material = new MeshPhongMaterial({ map, vertexColors: true, specular: new Color('#ffffff'), shininess: 160 })
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float big = smoothstep(0.974, 0.984, dot(normal, normalize(vec3(-0.42, 0.52, 0.86))));
      float small = smoothstep(0.991, 0.996, dot(normal, normalize(vec3(0.36, -0.3, 0.9))));
      float sheen = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
      outgoingLight += vec3(1.0) * (big * 0.8 + small * 0.25) + vec3(0.55, 0.6, 0.75) * sheen * 0.18;
      #include <opaque_fragment>`)
  }
  material.customProgramCacheKey = () => 'gloss'
  return material
}
