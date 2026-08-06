import * as THREE from 'three'

/**
 * Procedural canvas textures for narrative elements — Korean lettering
 * on banners, candidate posters, and the 투표소 sign. These stay
 * procedural (cultural anchors of the story); all structural materials
 * are now loaded as PBR sets via src/world/pbr.ts.
 */

function makeCanvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return { c, ctx: c.getContext('2d')! }
}

/** White cloth election banner with red/black Korean lettering, 1991 style. */
export function bannerTexture(text: string, subtext?: string): THREE.Texture {
  const { c, ctx } = makeCanvas(1024, 128)
  ctx.fillStyle = '#e8e4da'
  ctx.fillRect(0, 0, 1024, 128)
  ctx.strokeStyle = '#b03028'
  ctx.lineWidth = 6
  ctx.strokeRect(6, 6, 1012, 116)
  ctx.fillStyle = '#b03028'
  ctx.font = 'bold 58px "Noto Serif KR", serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 512, subtext ? 48 : 64)
  if (subtext) {
    ctx.fillStyle = '#222'
    ctx.font = '30px "Noto Serif KR", serif'
    ctx.fillText(subtext, 512, 98)
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

/** A row of numbered candidate posters pasted on a wall. No faces — dim silhouettes. */
export function posterRowTexture(count = 6): THREE.Texture {
  const pw = 128
  const { c, ctx } = makeCanvas(pw * count, 192)
  for (let i = 0; i < count; i++) {
    const x = i * pw
    // aged paper
    const age = 224 - Math.random() * 26
    ctx.fillStyle = `rgb(${age},${age - 6},${age - 18})`
    ctx.fillRect(x + 3, 3, pw - 6, 186)
    ctx.strokeStyle = '#555'
    ctx.lineWidth = 2
    ctx.strokeRect(x + 3, 3, pw - 6, 186)
    // big candidate number
    ctx.fillStyle = '#1a3a7a'
    ctx.font = 'bold 44px "Noto Serif KR", serif'
    ctx.textAlign = 'center'
    ctx.fillText(String(i + 1), x + pw / 2, 48)
    // dim head-and-shoulders silhouette instead of a face
    ctx.fillStyle = 'rgba(70,70,75,0.55)'
    ctx.beginPath()
    ctx.arc(x + pw / 2, 92, 18, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.ellipse(x + pw / 2, 132, 30, 22, 0, Math.PI, 0)
    ctx.fill()
    // fake text blocks
    ctx.fillStyle = 'rgba(40,40,40,0.7)'
    for (let l = 0; l < 3; l++) {
      ctx.fillRect(x + 20, 152 + l * 10, pw - 40 - Math.random() * 30, 5)
    }
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

/** Polling station sign: 투표소 */
export function pollingSignTexture(): THREE.Texture {
  const { c, ctx } = makeCanvas(512, 160)
  ctx.fillStyle = '#ddd8cc'
  ctx.fillRect(0, 0, 512, 160)
  ctx.strokeStyle = '#333'
  ctx.lineWidth = 8
  ctx.strokeRect(8, 8, 496, 144)
  ctx.fillStyle = '#1a1a1a'
  ctx.font = 'bold 90px "Noto Serif KR", serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('투표소', 256, 86)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}
