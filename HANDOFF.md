# Handoff — Graphics Upgrade "그날 아침"

## Trạng thái: Đang thực hiện (Bước 0–4 xong, còn Bước 5–10)

Master plan nằm ở: `~/.claude/plans/hi-n-t-i-th-graphics-prancy-harp.md`

---

## Đã hoàn thành

### Bước 0 — Asset download
- Script `scripts/download-assets.sh` tải toàn bộ PBR texture (2K JPG) từ Poly Haven + HDRI + GLTF model cột điện.
- Assets đã có đầy đủ trong `public/textures/`, `public/hdri/`, `public/models/`.
- `n8ao@2.0.0` đã install.

### Bước 1 — PBR loader (`src/world/pbr.ts`)
- Hook `usePBR(slug, repeat, opts)` load diff/nor_gl/arm, clone texture cho repeat khác nhau.
- `useNormalOnly(slug, repeat)` cho normal-only (vải băng rôn).

### Bước 2 — HDRI + rebalance ánh sáng (`src/atmosphere/OvercastLighting.tsx`)
- Xoá PMREM gradient, thay bằng drei `<Environment>` với `overcast_soil_puresky_2k.hdr`.
- Hemisphere 0.55, ambient 0, directional 0.5, shadow map 4096, `<SoftShadows>`.

### Bước 3 — Đường ướt phản chiếu (`src/world/Ground.tsx`)
- `MeshReflectorMaterial` cho main street (resolution 1024, mirror 0.45, distortionMap = ripple canvas).
- 2 vũng mirror (resolution 256, mirror 0.9) + 2 vũng glossy.
- Đất làng `brown_mud_03`, slope núi `muddy_tracks`.
- Ripple map module: `src/world/ripples.ts` (canvas 256x256, 20 rings/s).

### Bước 4 — Overhaul vật liệu làng (`src/world/Village.tsx`, `src/world/textures.ts`)
- Houses: PBR brick (`brick_wall_09`/`brick_wall_13` theo variant), corrugated iron roof với metalness, cửa gỗ `raw_plank_wall` lõm + khung.
- Yard walls: `concrete_wall_007` PBR.
- Trường học/투표소: `plastered_wall_04`, kính cửa sổ glossy bắt envMap.
- Ruộng rau: `dry_mud_field_001`.
- Cột điện: GLTF model `modular_electricity_poles` thay cylinder, clone 9 vị trí.
- Dây điện: `TubeGeometry` + `QuadraticBezierCurve3` võng giữa các cột.
- Oil drums: drei `<Instances>`.
- Geometry enrichment: foundations (0.25m bê tông), awnings, ridge cap, recessed windows (crossbar), gutters.
- Clutter mới: LPG canisters (4), wooden crates (3), bicycle (torus wheels + frame), laundry lines (2).
- Băng rôn/poster: giữ nguyên procedural text, thêm `normalMap: fabric_pattern_07` cho vải.
- `textures.ts`: xoá procedural brick/concrete/asphalt/soil/corrugated, giữ banner/poster/pollingSign.

---

## Chưa làm

### Bước 5 — PostFX chain (`src/atmosphere/PostFX.tsx`)
- Thêm `N8AOPostPass` (aoRadius 1.8, intensity 2.5, halfRes false) dùng `<primitive>`.
- Thứ tự mới: N8AO → DoF → Bloom (threshold 0.72, intensity 0.35, mipmapBlur) → BrightnessContrast → HueSaturation → ChromaticAberration → Vignette → Noise → SMAA.
- Bloom PHẢI đặt trước HueSaturation (để B&W arc trên núi vẫn có sương phát sáng).
- `SMAAEffect` cuối, `multisampling={0}`.

### Bước 6 — Fix BoySilhouette (`src/figures/BoySilhouette.tsx`)
- Đổi `'#include <output_fragment>'` → `'#include <opaque_fragment>'` (three r154+ đổi tên chunk).
- Fresnel "sương" hiện không chạy (silently no-op). Sau khi fix, retune hệ số nếu quá sáng dưới HDRI.

### Bước 7 — Merge geometry + enrichment nâng cao (`Village.tsx`, `layout.ts`)
- `BufferGeometryUtils.mergeGeometries` theo material — mục tiêu ~120-180 draw calls.
- Chi tiết thêm per-house (data-driven): mái hiên chìa, nóc mái, ống máng xối, cửa sổ lõm thêm.
- Dùng `<Instances>` cho cột/phuy/anten.
- **Phải verify collision AABB vẫn hoạt động** sau merge (collision độc lập với visual mesh).

### Bước 8 — Thế giới ướt (`src/world/ripples.ts`, `src/world/wetness.ts` mới)
- Splash particles: InstancedMesh 150 ring trên đường, cycle 0.4s.
- `applyWetness(material)`: onBeforeCompile inject tại `map_fragment`/`roughnessmap_fragment` — tối màu + giảm roughness sát đất & dưới mái hiên.
- (Tuỳ chọn) Giọt nước lens: custom Effect, opacity 0.15.

### Bước 9 — Nâng cấp mưa (`src/atmosphere/Rain.tsx`)
- Chuyển CPU `setMatrixAt` 4000/frame → shader-driven (attribute seed, vertex shader tính y position).
- Tăng count 4000 → 9000, CPU per-frame = 0.
- Fragment: gradient alpha dọc 2 đầu vệt, độ dài tỉ lệ speed (motion blur illusion).

### Bước 10 — Quality knobs (`src/App.tsx`, `src/state/qualityStore.ts` mới)
- `dpr={[1, 2]}`.
- Quality store `high | medium`: medium = reflector 512, N8AO halfRes, shadow 2048, dpr [1,1.5], rain 5000.
- Auto-drop nếu avg frame time 5s đầu > 40ms.

---

## Ràng buộc narrative (KHÔNG ĐƯỢC PHÁ)

| Cơ chế | File | Lưu ý |
|---|---|---|
| Fog density animate | `FogRig` | HDRI `background={false}` giữ chân trời = fog color |
| Desaturate → B&W | PostFX HueSaturation | Bloom đặt trước nó |
| Vignette animate | PostFX cuối chain | Vị trí không đổi |
| Dissolve path | `MountainPath` ShaderMaterial | Verify AO không đè lên nó |
| Fresnel boys | `BoySilhouette` | Bước 6 fix + retune |
| Arc màu (muted→B&W→color return) | narrative store → useFrame | Retune exposure 1 lần sau toàn bộ |

---

## Verification checklist (chrome-devtools MCP, localhost:5175)

1. `list_console_messages`: 0 error ngoài audio 404 (chấp nhận).
2. Screenshot: spawn → phản chiếu đường + relief gạch + mưa.
3. Screenshot: giữa làng → băng rôn chữ Hàn nguyên vẹn + vân vải.
4. Nhánh núi: dissolve, fog ramp, desaturate → B&W, fresnel boys, fade, credits.
5. Nhánh làng: reload → về làng → màu trở lại + text card → credits.
6. Performance trace 20s: mục tiêu ≥ 50 FPS, draw calls ≤ 200.

---

## Tech stack

- Vite 5 + React 18 + R3F 8 + three 0.169 + @react-three/drei 9.122 + @react-three/postprocessing 2.x
- `n8ao@2.0.0` (SSAO)
- Dev server: `npm run dev` (port 5175, có thể fallback port khác nếu bị chiếm)
- TypeScript — duy nhất 1 pre-existing TS error (`ImportMeta.env` trong PlayerControls.tsx, không ảnh hưởng runtime)
