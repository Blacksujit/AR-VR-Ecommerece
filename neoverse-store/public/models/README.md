# 3D Models Directory

This directory should contain GLB/GLTF model files for AR/VR-enabled products.

## Included assets

Sourced from [KhronosGroup/glTF-Sample-Assets](https://github.com/KhronosGroup/glTF-Sample-Assets).

| File | Model | License | Attribution |
| --- | --- | --- | --- |
| `damaged-helmet.glb` | Damaged Helmet | [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/legalcode) | ctxwing (2018), rebuild and glTF conversion; earlier version by theblueturtle_ (2016) |
| `sheen-chair.glb` | Sheen Chair | [CC0-1.0](https://creativecommons.org/publicdomain/zero/1.0/legalcode) | Eric Chadwick / Wayfair, LLC (2020) |
| `boombox.glb` | Boom Box | [CC-BY-4.0](https://creativecommons.org/licenses/by/4.0/legalcode) | Bipartition (via Khronos glTF-Sample-Assets) |

## Adding Models

1. Place your `.glb` or `.gltf` files in this directory
2. Update the product data in the database to reference these models using the `modelUrl` field
3. For iOS devices, also provide USDZ models via the `modelUsdzUrl` field

## Model Requirements

- Format: `.glb` (preferred) or `.gltf`
- Size: Under 5MB for optimal loading
- Scale: Real-world scale (meters)
- Orientation: Y-up, facing positive Z
- Materials: PBR materials recommended
- Textures: Embedded in GLB or served from same origin

## Example Model URL Structure

```
/modelUrl: "/models/product-name.glb"
/modelUsdzUrl: "/models/product-name.usdz" (for iOS)
```

## Free Model Resources

- Sketchfab (https://sketchfab.com/) - Search for free downloadable models
- Poly Pizza (https://poly.pizza/) - Free 3D models
- Google Poly (archived but still available)
- TurboSquid (https://www.turbosquid.com/) - Free models section

## Model Optimization

- Use Draco compression for GLB files
- Remove unused materials and textures
- Optimize polygon count (target < 50k polygons)
- Use texture atlases when possible
- Compress textures to WebP format