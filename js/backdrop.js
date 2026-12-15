(() => {
  "use strict";

  const shaderColors = (dark) =>
    dark
      ? { front: "#c8ccc6", mid: "#7f8a7a", back: "#00000000" }
      : { front: "#2a2d28", mid: "#8a8f86", back: "#00000000" };

  function shaderDef(P, name, dark) {
    const colors = shaderColors(dark);
    const common = {
      u_fit: P.ShaderFitOptions.cover,
      u_scale: 1,
      u_rotation: 0,
      u_offsetX: 0,
      u_offsetY: 0,
      u_originX: 0.5,
      u_originY: 0.5,
      u_worldWidth: 0,
      u_worldHeight: 0,
    };
    if (name === "off") return null;
    if (name === "dithering") {
      return {
        fragment: P.ditheringFragmentShader,
        uniforms: {
          ...common,
          u_colorBack: P.getShaderColorFromString("#00000000"),
          u_colorFront: P.getShaderColorFromString(colors.front + "66"),
          u_shape: P.DitheringShapes.simplex,
          u_type: P.DitheringTypes["4x4"],
          u_pxSize: 2,
        },
      };
    }
    if (name === "perlin") {
      return {
        fragment: P.perlinNoiseFragmentShader,
        uniforms: {
          ...common,
          u_colorFront: P.getShaderColorFromString(colors.front),
          u_colorBack: P.getShaderColorFromString("#00000000"),
          u_proportion: 0.45,
          u_softness: 0.8,
          u_octaveCount: 4,
          u_persistence: 0.5,
          u_lacunarity: 2.0,
        },
      };
    }
    if (name === "simplex") {
      return {
        fragment: P.simplexNoiseFragmentShader,
        uniforms: {
          ...common,
          u_colors: [
            P.getShaderColorFromString("#00000000"),
            P.getShaderColorFromString(colors.mid),
            P.getShaderColorFromString(colors.front),
          ],
          u_colorsCount: 3,
          u_stepsPerColor: 2,
          u_softness: 0.6,
        },
      };
    }
    if (name === "warp") {
      return {
        fragment: P.warpFragmentShader,
        uniforms: {
          ...common,
          u_colors: [
            P.getShaderColorFromString("#00000000"),
            P.getShaderColorFromString(colors.mid),
            P.getShaderColorFromString(colors.front),
          ],
          u_colorsCount: 3,
          u_proportion: 0.35,
          u_softness: 1,
          u_shape: 0,
          u_shapeScale: 0.5,
          u_distortion: 0.5,
          u_swirl: 0.5,
          u_swirlIterations: 10,
        },
      };
    }
    // neuro (default)
    return {
      fragment: P.neuroNoiseFragmentShader,
      uniforms: {
        ...common,
        u_colorFront: P.getShaderColorFromString(colors.front),
        u_colorMid: P.getShaderColorFromString(colors.mid),
        u_colorBack: P.getShaderColorFromString(colors.back),
        u_brightness: 0.05,
        u_contrast: 0.25,
      },
    };
  }

  window.STARTPAGE_BACKDROP = { shaderColors, shaderDef };
})();
