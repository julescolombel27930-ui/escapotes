// Studio virtuel : des plats modélisés, pris en photo comme avec un téléphone.
// Unité : le centimètre. Sert aux plats de démonstration et aux tests.
import * as THREE from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const L = 1600, H = 1200
const rendu = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
rendu.setSize(L, H)
rendu.shadowMap.enabled = true
rendu.shadowMap.type = THREE.PCFSoftShadowMap
rendu.toneMapping = THREE.ACESFilmicToneMapping
rendu.toneMappingExposure = 1.05
document.body.append(rendu.domElement)
const pmrem = new THREE.PMREMGenerator(rendu)
const ambiance = pmrem.fromScene(new RoomEnvironment(), 0.04).texture

// --- Hasard reproductible et bruit -----------------------------------------
let graine = 1
const alea = (a = 0, b = 1) => {
  graine = (graine * 1664525 + 1013904223) >>> 0
  return a + (graine / 4294967296) * (b - a)
}
const hache = (x, y, z) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453
  return s - Math.floor(s)
}
const doux = t => t * t * (3 - 2 * t)
function bruit(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z)
  const u = doux(x - i), v = doux(y - j), w = doux(z - k)
  const m = (a, b, t) => a + (b - a) * t
  const c = (a, b, d) => hache(i + a, j + b, k + d)
  return m(m(m(c(0, 0, 0), c(1, 0, 0), u), m(c(0, 1, 0), c(1, 1, 0), u), v),
    m(m(c(0, 0, 1), c(1, 0, 1), u), m(c(0, 1, 1), c(1, 1, 1), u), v), w)
}
const fbm = (x, y, z, o = 4) => {
  let s = 0, a = 0.5
  for (let i = 0; i < o; i++) { s += a * bruit(x, y, z); x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5 }
  return s
}

const teinte = (...c) => c.map(x => new THREE.Color(x))
function degrade(couleurs, t) {
  t = Math.min(0.9999, Math.max(0, t)) * (couleurs.length - 1)
  const i = Math.floor(t)
  return couleurs[i].clone().lerp(couleurs[i + 1], t - i)
}

/** Déplace chaque sommet le long de sa normale et le colore : relief et teinte vrais. */
function sculpter(geo, relief, couleur) {
  geo.computeVertexNormals()
  const p = geo.attributes.position, n = geo.attributes.normal
  const col = new Float32Array(p.count * 3)
  const v = new THREE.Vector3(), m = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); m.fromBufferAttribute(n, i)
    const d = relief ? relief(v, m) : 0
    const c = couleur(v, m, d)
    col.set([c.r, c.g, c.b], i * 3)
    if (relief) p.setXYZ(i, v.x + m.x * d, v.y + m.y * d, v.z + m.z * d)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
  geo.computeVertexNormals()
  return geo
}
function objet(geo, opts = {}) {
  const mat = new THREE.MeshPhysicalMaterial({ vertexColors: !!geo.attributes.color, roughness: 0.65, ...opts })
  const o = new THREE.Mesh(geo, mat)
  o.castShadow = o.receiveShadow = true
  return o
}
const tour = (points, n = 160) => new THREE.LatheGeometry(points.map(p => new THREE.Vector2(...p)), n)
/** Profil lissé et finement découpé, pour porter du relief. */
function profil(points, n = 80) {
  const c = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal')
  return c.getSpacedPoints(n).map(p => [Math.max(0, p.x), p.y])
}

// --- Vaisselle ---------------------------------------------------------------
function assiette(r, fond, bord, mouchetis = 0.5) {
  const pts = profil([[0, 0.55], [r * 0.6, 0.55], [r * 0.7, 0.75], [r * 0.95, 2.1], [r, 2.35],
    [r * 0.985, 2.15], [r * 0.72, 0.35], [r * 0.6, 0], [0, 0]], 150)
  const [a, b] = teinte(fond, bord)
  return objet(sculpter(tour(pts.reverse(), 260), null, v => {
    const d = Math.hypot(v.x, v.z)
    const c = a.clone()
    if (d > r * 0.945) c.lerp(b, 0.9)
    const t = bruit(v.x * 4, v.y * 4, v.z * 4)
    if (t > 1 - mouchetis * 0.25) c.multiplyScalar(0.62)
    return c.multiplyScalar(0.94 + 0.1 * fbm(v.x * 0.6, 3, v.z * 0.6))
  }), { roughness: 0.32, clearcoat: 0.35, clearcoatRoughness: 0.35 })
}

function feuille(l, larg, cols, courbe = 0.5) {
  const g = new THREE.PlaneGeometry(1, 1, 18, 26)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, t = p.getY(i) + 0.5
    const w = larg * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.93 + 0.05)), 0.75) * 0.5
    const z = Math.abs(u) * w * 0.35 + courbe * l * 0.28 * Math.sin(t * Math.PI) + 0.05 * Math.sin(u * 9 + t * 15) * w
    p.setXYZ(i, u * w, z, (t - 0.5) * l)
  }
  const [c1, c2] = cols
  return objet(sculpter(g, null, v => {
    const nerv = Math.abs(v.x) < larg * 0.02 ? 0.45 : 0.12 * Math.sin(v.z * 9 / l * 6 - Math.abs(v.x) * 7)
    return c1.clone().lerp(c2, Math.max(0, nerv) + 0.3 * fbm(v.x * 2, 1, v.z * 2))
  }), { side: THREE.DoubleSide, roughness: 0.45 })
}

// --- Plats --------------------------------------------------------------------
const plats = {}

plats.burger = () => {
  const g = new THREE.Group()
  g.add(assiette(13.5, '#b9c4c9', '#4b5a66', 0.9))
  const b = new THREE.Group(); b.position.set(-3.2, 0.6, 0); g.add(b)
  const croute = teinte('#e9c07c', '#d3903f', '#a65a1f', '#8a4617')
  const mie = teinte('#f3dfb4', '#e8c98d')
  b.add(objet(sculpter(tour(profil([[0, 0], [4.6, 0], [5.3, 0.5], [5.4, 1.2], [5.1, 1.7], [0, 1.75]], 60), 180),
    v => 0.12 * (fbm(v.x, v.y, v.z) - 0.5), (v) => v.y > 1.6 ? degrade(mie, fbm(v.x * 3, 0, v.z * 3)) : degrade(croute, 0.2 + 0.6 * fbm(v.x * 0.5, v.y, v.z * 0.5) + v.y * 0.05))))
  // salade froissée
  const vert = teinte('#cfe08a', '#8fbf3f', '#4f8f27')
  for (let k = 0; k < 2; k++) {
    const an = new THREE.RingGeometry(1, 6.3 - k * 0.3, 240, 22)
    an.rotateX(-Math.PI / 2)
    const s = objet(sculpter(an, null, v => degrade(vert, Math.hypot(v.x, v.z) / 7.5 + 0.35 * fbm(v.x * 2, k, v.z * 2) - 0.1)),
      { side: THREE.DoubleSide, roughness: 0.4 })
    const p = an.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), d = Math.hypot(x, z), a = Math.atan2(z, x)
      const pli = Math.max(0, d - 4.4) * 0.28
      p.setY(i, 1.95 + k * 0.25 + pli * (Math.sin(a * 17 + k * 2) + 0.7 * Math.sin(a * 29 + k)) - Math.max(0, d - 5) * 0.35)
    }
    an.computeVertexNormals(); b.add(s)
  }
  const viande = teinte('#3a1d12', '#5d3019', '#7a4424')
  b.add(objet(sculpter(tour(profil([[0, 2.3], [4.9, 2.3], [5.5, 2.8], [5.5, 3.5], [5, 4], [0, 4.05]], 90), 260),
    v => 0.55 * (fbm(v.x * 1.5, v.y * 1.5, v.z * 1.5) - 0.5), (v, n, d) => degrade(viande, 0.5 + d * 2.2)), { roughness: 0.5 }))
  // cheddar fondu
  const fro = new THREE.PlaneGeometry(10.2, 10.2, 70, 70); fro.rotateX(-Math.PI / 2); fro.rotateY(0.5)
  const pf = fro.attributes.position
  for (let i = 0; i < pf.count; i++) {
    const d = Math.hypot(pf.getX(i), pf.getZ(i))
    pf.setY(i, 4.25 - Math.pow(Math.max(0, d - 4.9), 1.5) * 0.95)
  }
  b.add(objet(sculpter(fro, null, v => degrade(teinte('#f7b733', '#f29a1c'), fbm(v.x, v.y, v.z))), { side: THREE.DoubleSide, roughness: 0.35 }))
  const rouge = teinte('#e2452c', '#c22a1c', '#f0705a')
  for (const [x, z, y] of [[-2.2, 0.8, 4.65], [2.1, 1.2, 4.75], [0.2, -2.3, 4.7]]) {
    const t = objet(sculpter(new THREE.CylinderGeometry(2.9, 2.9, 0.6, 90, 6), null,
      v => degrade(rouge, 0.9 * fbm(v.x * 1.6, v.y, v.z * 1.6))), { roughness: 0.25 })
    t.position.set(x, y, z); t.rotation.x = alea(-0.06, 0.06); b.add(t)
  }
  const haut = objet(sculpter(tour(profil([[0, 5], [4.9, 5], [5.6, 5.5], [5.55, 6.6], [4.6, 8.1], [2.6, 9.1], [0, 9.4]], 110), 260),
    v => 0.14 * (fbm(v.x * 0.8, v.y * 0.8, v.z * 0.8) - 0.5),
    v => degrade(croute, (v.y - 5) / 5.4 + 0.5 * (fbm(v.x * 0.7, v.y * 0.7, v.z * 0.7) - 0.4))),
  { roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.45 })
  b.add(haut)
  const ray = new THREE.Raycaster()
  haut.updateMatrixWorld()
  const [s1, s2] = teinte('#f8ecd0', '#e3c793')
  for (let i = 0; i < 170; i++) {
    const a = alea(0, 6.283), d = Math.sqrt(alea()) * 4.7
    ray.set(new THREE.Vector3(b.position.x + Math.cos(a) * d, 30, Math.sin(a) * d), new THREE.Vector3(0, -1, 0))
    b.updateMatrixWorld(true)
    const t = ray.intersectObject(haut)[0]; if (!t) continue
    const sg = objet(new THREE.SphereGeometry(0.21, 10, 8), { color: s1.clone().lerp(s2, alea()), roughness: 0.5 })
    sg.scale.set(0.62, 0.45, 1)
    sg.position.copy(b.worldToLocal(t.point.clone()))
    sg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), t.face.normal).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), alea(0, 6)))
    b.add(sg)
  }
  // frites
  const frite = teinte('#f6d271', '#e8b03f', '#c9812a')
  for (let i = 0; i < 46; i++) {
    const l = alea(4.5, 7), k = alea(0, 9)
    const f = objet(sculpter(new RoundedBoxGeometry(0.95, 0.95, l, 3, 0.16), v => 0.1 * (fbm(v.x * 3 + k, v.y * 3, v.z * 2) - 0.5),
      v => degrade(frite, 0.65 * fbm(v.x * 2 + k, v.y * 2, v.z * 0.9) + (Math.abs(v.z) > l * 0.46 ? 0.35 : 0))), { roughness: 0.55 })
    const c = Math.floor(i / 13)
    f.position.set(alea(5.2, 8.6) - c * 0.25, 1.35 + c * 0.85, alea(-4.8 + c, 4.8 - c))
    f.rotation.set(alea(-0.16, 0.16), alea(-0.9, 0.9) + (i % 2) * 0.7, alea(0, 1.5))
    g.add(f)
  }
  return [g, 27]
}

plats.pizza = () => {
  const g = new THREE.Group(), R = 14.5
  g.add(assiette(16, '#e9e6df', '#27407e', 0.5))
  const pate = teinte('#f0d6a0', '#dca75c', '#a5622a', '#4a2714')
  const sauce = teinte('#d8421f', '#b92c14', '#8f1d10')
  const moz = teinte('#fdf3dc', '#f6dfae', '#dfa65a')
  const bosses = Array.from({ length: 26 }, () => [alea(0, 6.283), alea(0.4, 1), alea(0.09, 0.2)])
  const taches = Array.from({ length: 15 }, (_, i) => { const a = i * 2.4 + alea(-0.3, 0.3), d = Math.sqrt((i + 0.6) / 15) * 10.6; return [Math.cos(a) * d, Math.sin(a) * d, alea(1.7, 2.7)] })
  const disque = tour(profil([[0, 1], [R * 0.84, 1], [R * 0.88, 1.7], [R * 0.94, 2.6], [R * 0.995, 2.1], [R, 1.2], [R * 0.93, 0.65], [0, 0.6]], 220).reverse(), 520)
  g.add(objet(sculpter(disque, v => {
    const d = Math.hypot(v.x, v.z), a = Math.atan2(v.z, v.x)
    let r = 0.12 * (fbm(v.x, v.y, v.z) - 0.5)
    if (d > R * 0.85) for (const [b, h, l] of bosses) { const e = Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))); r += h * Math.exp(-((e / l) ** 2)) * 0.95 }
    else if (v.y > 0.9) for (const [x, z, t] of taches) { const q = Math.hypot(v.x - x, v.z - z) + 1.3 * (fbm(v.x * 0.9, 5, v.z * 0.9) - 0.5); r += 0.42 * Math.max(0, 1 - Math.pow(q / t, 4)) }
    return r
  }, (v, n, r) => {
    const d = Math.hypot(v.x, v.z), f = fbm(v.x * 1.3, v.y * 1.3, v.z * 1.3)
    if (d > R * 0.86 + 0.5 * (f - 0.5) || v.y < 0.9) return degrade(pate, 0.1 + r * 0.42 + Math.pow(Math.max(0, fbm(v.x * 0.9, 9, v.z * 0.9) - 0.42), 1) * 1.9)
    if (r > 0.17) return degrade(moz, Math.pow(fbm(v.x * 1.1, 2, v.z * 1.1), 2) * 2.1)
    return degrade(sauce, fbm(v.x * 2.2, 4, v.z * 2.2))
  }), { roughness: 0.5 }))
  const champ = teinte('#f1e2c6', '#cdb08a', '#8d6a47')
  for (let i = 0; i < 13; i++) {
    const a = i * 2.39, d = Math.sqrt((i + 0.5) / 13) * 10.5
    const forme = new THREE.Shape()
    forme.moveTo(-0.35, -1.2); forme.lineTo(-0.35, 0); forme.bezierCurveTo(-1.9, -0.3, -1.5, 1.5, 0, 1.5); forme.bezierCurveTo(1.5, 1.5, 1.9, -0.3, 0.35, 0); forme.lineTo(0.35, -1.2)
    const c = objet(sculpter(new THREE.ExtrudeGeometry(forme, { depth: 0.25, bevelSize: 0.06, bevelThickness: 0.06, curveSegments: 20 }), null,
      v => degrade(champ, fbm(v.x * 2, v.y * 2, v.z) * 0.9 + (Math.hypot(v.x, v.y - 0.4) > 1.15 ? 0.3 : 0))))
    c.rotation.set(-Math.PI / 2 + alea(-0.2, 0.2), alea(-0.15, 0.15), alea(0, 6)); c.position.set(Math.cos(a) * d, 1.42, Math.sin(a) * d); g.add(c)
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.39 + 1.2, d = Math.sqrt((i + 0.7) / 9) * 9.5
    const o = objet(sculpter(new THREE.TorusGeometry(0.62, 0.32, 16, 40), null, v => degrade(teinte('#2b2230', '#57424f'), fbm(v.x * 3, v.y * 3, v.z * 3))), { roughness: 0.25 })
    o.rotation.x = Math.PI / 2 + alea(-0.25, 0.25); o.position.set(Math.cos(a) * d, 1.6, Math.sin(a) * d); g.add(o)
  }
  const jambon = teinte('#f3b3ab', '#e58d88', '#fbd9cf')
  for (let i = 0; i < 9; i++) {
    const a = i * 2.39 + 0.5, d = Math.sqrt((i + 0.4) / 9) * 10
    const p = new THREE.PlaneGeometry(3.4, 2.5, 34, 26); p.rotateX(-Math.PI / 2)
    const k = alea(0, 20), at = p.attributes.position
    for (let j = 0; j < at.count; j++) at.setY(j, 1.1 * fbm(at.getX(j) * 0.8 + k, 0, at.getZ(j) * 0.8))
    const j = objet(sculpter(p, null, v => degrade(jambon, fbm(v.x + k, 1, v.z))), { side: THREE.DoubleSide, roughness: 0.4 })
    j.rotation.y = alea(0, 6); j.position.set(Math.cos(a) * d, 1.05, Math.sin(a) * d); g.add(j)
  }
  const bas = teinte('#2f6b22', '#7cab4a')
  for (const [x, z, r] of [[0.5, 0.8, 0.4], [-1.7, -0.6, 2.4], [1.2, -1.7, 4.3], [6.5, 5, 1], [-6.4, 4.8, 5]]) { const f = feuille(4.2, 2.5, bas); f.position.set(x, 1.75, z); f.rotation.y = r; g.add(f) }
  return [g, 32]
}

plats.tarte = () => {
  const g = new THREE.Group(), R = 9.5
  g.add(assiette(12.5, '#dfe5e6', '#8a9aa3', 0.6))
  const t = new THREE.Group(); t.position.y = 0.6; g.add(t)
  const sable = teinte('#efc98a', '#d99b4e', '#a9672c')
  t.add(objet(sculpter(tour(profil([[0, 0], [R - 0.9, 0], [R - 0.5, 0.5], [R, 2.5], [R - 0.15, 2.8], [R - 0.75, 2.75], [R - 1, 1.9], [0, 1.8]], 150), 420),
    v => { const d = Math.hypot(v.x, v.z), a = Math.atan2(v.z, v.x); return (d > R - 1 ? 0.2 * Math.sin(a * 36) : 0) + 0.12 * (fbm(v.x * 2, v.y * 2, v.z * 2) - 0.5) },
    v => degrade(sable, 0.15 + 0.2 * v.y + 0.4 * fbm(v.x * 1.5, v.y * 1.5, v.z * 1.5))), { roughness: 0.75 }))
  const creme = new THREE.CircleGeometry(R - 0.8, 120, 0); creme.rotateX(-Math.PI / 2)
  const cr = objet(creme, { color: '#f7e3a4', roughness: 0.4 }); cr.position.y = 2.25; t.add(cr)
  const framb = teinte('#d42a4b', '#a9153a', '#e8637a')
  const baie = (x, z, y, e) => {
    const b = new THREE.Group()
    for (let r = 0; r < 6; r++) {
      const h = r / 5, rr = 0.86 * Math.sqrt(Math.max(0.02, 1 - Math.pow(h * 0.98, 2.4))), n = Math.max(1, Math.round(rr * 13))
      for (let i = 0; i < n; i++) {
        const a = (i + (r % 2) / 2) / n * 6.283
        const d = objet(new THREE.SphereGeometry(0.27, 10, 8), { color: degrade(framb, alea()), roughness: 0.38 })
        d.position.set(Math.cos(a) * rr * 0.86, h * 1.65, Math.sin(a) * rr * 0.86); b.add(d)
      }
    }
    b.position.set(x, y, z); b.scale.setScalar(e); b.rotation.set(alea(-0.25, 0.25), alea(0, 6), alea(-0.25, 0.25)); t.add(b)
  }
  const bleu = teinte('#2c3560', '#46518a', '#1b2040')
  const myrt = (x, z, y, r) => {
    const m = objet(sculpter(new THREE.SphereGeometry(r, 32, 24), v => (v.y > r * 0.86 ? -0.18 * r : 0), v => degrade(bleu, fbm(v.x * 2 + x, v.y * 2, v.z * 2 + z) + (v.y > r * 0.8 ? 0.3 : 0))), { roughness: 0.6 })
    m.position.set(x, y + r * 0.8, z); m.rotation.set(alea(-0.6, 0.6), 0, alea(-0.6, 0.6)); t.add(m)
  }
  baie(0, 0, 2.3, 1.1)
  ;[[2.25, 7], [4.45, 14], [6.7, 21]].forEach(([d, n], k) => {
    for (let i = 0; i < n; i++) {
      const a = i / n * 6.283 + k * 0.4, x = Math.cos(a) * d, z = Math.sin(a) * d
      if (k === 1 || (k === 2 && i % 3 === 0)) myrt(x, z, 2.25, alea(0.78, 0.95)); else baie(x, z, 2.25, alea(0.98, 1.12))
    }
  })
  const menthe = teinte('#2f7a35', '#8ac06a')
  for (const [x, z, r, i] of [[0.9, 1.2, 0.5, 0.35], [-0.8, 1.1, 5.6, 0.3], [0.1, -0.9, 3.1, 0.4]]) { const f = feuille(3.2, 1.8, menthe); f.position.set(x, 4.5, z); f.rotation.set(-i, r, 0, 'YXZ'); t.add(f) }
  return [g, 25]
}

plats.burrata = () => {
  const g = new THREE.Group()
  g.add(assiette(14, '#54707c', '#2c3f49', 0.8))
  const familles = [teinte('#e2402a', '#b8261a', '#f4836a'), teinte('#f2b431', '#e08d1b', '#f9d778'), teinte('#8c2f33', '#5a1f27', '#b8575a'), teinte('#7fa03c', '#5d7f2d', '#b9cc74')]
  for (let i = 0; i < 17; i++) {
    const f = familles[i % 4], r = alea(2.3, 3.3), a = i * 2.39996, d = 3 + Math.sqrt(i / 17) * 6.3
    const lobes = 5 + (i % 3)
    const t = objet(sculpter(new THREE.CylinderGeometry(r, r * 0.97, 0.75, 120, 5), v => (Math.hypot(v.x, v.z) > r * 0.9 ? 0.16 * Math.sin(Math.atan2(v.z, v.x) * lobes) : 0),
      v => { const q = Math.hypot(v.x, v.z) / r, an = Math.atan2(v.z, v.x); if (q > 0.93) return f[1].clone(); const loge = Math.sin(an * lobes) * (q > 0.3 && q < 0.8 ? 1 : 0); return degrade(f, (loge > 0.2 ? 0.75 : 0.15) + 0.35 * (fbm(v.x * 4, i, v.z * 4) - 0.3)) }), { roughness: 0.3 })
    t.position.set(Math.cos(a) * d, 1.35 + (i % 3) * 0.45, Math.sin(a) * d)
    t.rotation.set(alea(-0.22, 0.22), alea(0, 6), alea(-0.22, 0.22)); g.add(t)
  }
  const blanc = teinte('#fffaf0', '#f3ead6', '#e6d9bd')
  const bur = objet(sculpter(tour(profil([[0, 0], [2.8, 0], [4.3, 1.4], [4.4, 2.9], [3.2, 4.4], [1.2, 5.2], [0.75, 5.7], [1.25, 6.5], [0.7, 6.7], [0, 6.4]], 150), 260),
    v => { const a = Math.atan2(v.z, v.x), h = Math.max(0, v.y - 3) / 3.5; return 0.26 * h * Math.sin(a * 11 + v.y) + 0.22 * (fbm(v.x, v.y, v.z) - 0.5) },
    (v, n, d) => degrade(blanc, 0.45 - d * 2 + 0.3 * fbm(v.x * 2, v.y * 2, v.z * 2))), { roughness: 0.35 })
  bur.position.y = 1.7; g.add(bur)
  const pesto = teinte('#4d7c24', '#6fa036', '#2f5516')
  for (let i = 0; i < 26; i++) {
    const a = alea(0, 6.283), d = alea(3.6, 10.5), r = alea(0.35, 0.95)
    const p = objet(sculpter(new THREE.SphereGeometry(r, 30, 20), v => 0.25 * r * (fbm(v.x * 5, v.y * 5, v.z * 5 + i) - 0.5), v => degrade(pesto, fbm(v.x * 6, v.y * 6, v.z * 6 + i))), { roughness: 0.4 })
    p.scale.y = 0.4; p.position.set(Math.cos(a) * d, 2.45, Math.sin(a) * d); g.add(p)
  }
  const bas = teinte('#2f6b22', '#86b352')
  for (const [x, z, r, y] of [[4.8, 2.6, 0.6, 2.7], [-5.2, 1.4, 2.2, 2.8], [1, -6.2, 4, 2.7], [-3.4, -4.8, 5.2, 2.8], [2, 6.6, 1.5, 2.6], [0.9, 0.7, 0.9, 7.7], [-0.9, 0.3, 4.3, 7.6]]) { const f = feuille(alea(3.4, 4.4), 2.3, bas); f.position.set(x, y, z); f.rotation.y = r; g.add(f) }
  return [g, 28]
}

// --- Table et set à motifs -----------------------------------------------------
function decor() {
  const g = new THREE.Group()
  const toile = (l, h, dessin, rx = 1) => {
    const c = document.createElement('canvas'); c.width = l; c.height = h
    dessin(c.getContext('2d'), l, h)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, rx); return t
  }
  const bois = toile(2048, 2048, (x, l, h) => {
    const im = x.createImageData(l, h)
    for (let j = 0; j < h; j++) for (let i = 0; i < l; i++) {
      const pl = Math.floor(j / 256), v = fbm(i * 0.004 + pl * 9, j * 0.05, pl) + 0.35 * fbm(i * 0.05, j * 0.35, 2), k = (j * l + i) * 4, o = j % 256 < 4 ? 0.4 : 1
      im.data[k] = (95 + v * 85) * o; im.data[k + 1] = (62 + v * 62) * o; im.data[k + 2] = (40 + v * 42) * o; im.data[k + 3] = 255
    }
    x.putImageData(im, 0, 0)
  })
  const table = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshStandardMaterial({ map: bois, roughness: 0.6 }))
  table.rotation.x = -Math.PI / 2; table.position.y = -0.12; table.receiveShadow = true; g.add(table)
  // set de table : un papier journal inventé, exactement ce qu'on conseille au restaurateur
  const set = toile(2048, 1448, (x, l, h) => {
    x.fillStyle = '#eee8da'; x.fillRect(0, 0, l, h); x.fillStyle = '#2a2a2c'
    for (let c = 0; c < 6; c++) for (let y = 40; y < h - 30;) {
      const X = 40 + c * 332, r = alea()
      if (r < 0.12) { x.fillRect(X, y, 300, alea(60, 150)); y += 170 } else if (r < 0.3) { x.font = `bold ${alea(28, 54) | 0}px serif`; x.fillText(Array.from({ length: 14 }, () => String.fromCharCode(97 + alea(0, 26))).join(''), X, y + 36, 300); y += 58 } else { for (let i = 0; i < 9; i++, y += 15) { let u = X; while (u < X + 290) { const w = alea(8, 44); x.fillRect(u, y, Math.min(w, X + 300 - u), 6); u += w + 7 } } y += 12 }
    }
  })
  const s = new THREE.Mesh(new THREE.PlaneGeometry(46, 32.5), new THREE.MeshStandardMaterial({ map: set, roughness: 0.85 }))
  s.rotation.x = -Math.PI / 2; s.position.y = -0.02; s.receiveShadow = true; g.add(s)
  return g
}

let scene, camera
window.preparer = nom => {
  graine = 7
  scene = new THREE.Scene()
  scene.background = new THREE.Color('#9a958c'); scene.environment = ambiance; scene.environmentIntensity = 0.62
  scene.add(decor())
  const [plat, largeur] = plats[nom]()
  scene.add(plat)
  const soleil = new THREE.DirectionalLight('#fff2df', 2.1)
  soleil.position.set(-26, 46, 18); soleil.castShadow = true
  Object.assign(soleil.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 5, far: 110 })
  soleil.shadow.mapSize.set(2048, 2048); soleil.shadow.radius = 6; soleil.shadow.bias = -0.0006; soleil.shadow.normalBias = 0.05
  scene.add(soleil)
  camera = new THREE.PerspectiveCamera(42, L / H, 1, 400)
  return largeur
}
/** Une photo : angle autour du plat, hauteur, distance (cm), avec le tremblé d'une main. */
window.photo = (azimut, elevation, distance, tremble = 1) => {
  const a = azimut * Math.PI / 180 + alea(-0.03, 0.03) * tremble, e = elevation * Math.PI / 180 + alea(-0.03, 0.03) * tremble
  const d = distance * (1 + alea(-0.05, 0.05) * tremble)
  camera.position.set(Math.cos(a) * Math.cos(e) * d, Math.sin(e) * d + 3, Math.sin(a) * Math.cos(e) * d)
  camera.up.set(alea(-0.04, 0.04) * tremble, 1, alea(-0.04, 0.04) * tremble)
  camera.lookAt(alea(-0.8, 0.8) * tremble, 2.5, alea(-0.8, 0.8) * tremble)
  rendu.render(scene, camera)
  return rendu.domElement.toDataURL('image/jpeg', 0.93)
}
window.pret = true
