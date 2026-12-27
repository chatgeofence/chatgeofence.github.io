// A real orthographic miniature. Scene units are local to the illustration.
// The route follows Cipher trail. The editor keeps the geographic coordinates.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const cream = 0xfff6d9,
  white = 0xfffef7,
  jade = 0x008778,
  ink = 0x184654,
  coral = 0xe96335,
  gold = 0xffb732,
  lilac = 0x8053ce
const stops = [
  [-4.04, 0.12],
  [0.04, -2.52],
  [4.08, 0.38],
]
const colors = [jade, lilac, 0xde601d]
export function createTown(host, select, failed) {
  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  })
  const canvas = renderer.domElement
  canvas.setAttribute('aria-hidden', 'true')
  const stage = new THREE.Scene()
  const model = new THREE.Group(),
    fixed = new THREE.Group()
  stage.add(model)
  model.add(fixed)
  const camera = new THREE.OrthographicCamera(-7.35, 7.35, 5, -5, 0.1, 90)
  camera.position.set(0, 15, 18)
  camera.lookAt(0, 0.53, 0)
  const hemi = new THREE.HemisphereLight(0xfffcf3, 0xc0e7ee, 1.85)
  const sun = new THREE.DirectionalLight(0xfff5df, 2.05)
  sun.position.set(-7, 12, 6)
  stage.add(hemi, sun)
  const materials = new Map(),
    geo = new Set()
  function paint(color, unlit = false, opacity = 1) {
    const key = [color, unlit, opacity].join()
    if (!materials.has(key)) {
      const base = {
        color,
        transparent: opacity < 1,
        opacity,
        depthWrite: opacity === 1,
      }
      materials.set(
        key,
        unlit
          ? new THREE.MeshBasicMaterial(base)
          : new THREE.MeshStandardMaterial({ ...base, flatShading: true }),
      )
    }
    return materials.get(key)
  }
  function make(parent, geometry, material, x, y, z) {
    geo.add(geometry)
    const mesh = new THREE.Mesh(
      geometry,
      typeof material === 'object' ? material : paint(material),
    )
    mesh.position.set(x, y, z)
    parent.add(mesh)
    return mesh
  }
  function group(parent, x, y, z, angle = 0) {
    const g = new THREE.Group()
    g.position.set(x, y, z)
    g.rotation.y = angle
    parent.add(g)
    return g
  }
  const cube = new THREE.BoxGeometry(),
    round = new THREE.SphereGeometry(1, 12, 9),
    rock = new THREE.IcosahedronGeometry(1, 0)
  function block(p, x, y, z, w, h, d, color) {
    const m = make(p, cube, color, x, y, z)
    m.scale.set(w, h, d)
    return m
  }
  function ball(p, x, y, z, w, h, d, color, shape = round) {
    const m = make(p, shape, color, x, y, z)
    m.scale.set(w, h, d)
    return m
  }
  function cyl(p, x, y, z, r, h, color, top = r, n = 16) {
    return make(p, new THREE.CylinderGeometry(top, r, h, n), color, x, y, z)
  }
  function tile(p, pts, y, h, color, bevel = 0.03) {
    const outline = new THREE.Shape(
      pts.map(([x, z]) => new THREE.Vector2(x, -z)),
    )
    const geo = new THREE.ExtrudeGeometry(outline, {
      depth: h,
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 2,
    })
    geo.rotateX(-Math.PI / 2)
    return make(p, geo, color, 0, y, 0)
  }
  function rail(p, path, radius, color, smooth = false) {
    const v = path.map((pt) => new THREE.Vector3(...pt))
    if (smooth)
      return make(
        p,
        new THREE.TubeGeometry(
          new THREE.CatmullRomCurve3(v),
          55,
          radius,
          8,
          false,
        ),
        color,
        0,
        0,
        0,
      )
    for (let i = 1; i < v.length; i++) {
      const diff = v[i].clone().sub(v[i - 1]),
        mid = v[i].clone().lerp(v[i - 1], 0.5)
      const m = cyl(
        p,
        mid.x,
        mid.y,
        mid.z,
        radius,
        diff.length(),
        color,
        radius,
        9,
      )
      m.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        diff.normalize(),
      )
      ball(p, v[i].x, v[i].y, v[i].z, radius, radius, radius, color)
    }
  }
  function shade(p, x, y, z, w, h, a = 0.13) {
    const mesh = make(
      p,
      new THREE.CircleGeometry(1, 32),
      paint(0x164435, true, a),
      x,
      y,
      z,
    )
    mesh.scale.set(w, h, 1)
    mesh.rotation.x = -Math.PI / 2
  }
  // A layered cutaway park with water and a winding path across the front.
  const shore = [
    [-6.55, -0.9],
    [-5.1, -3.46],
    [-1.3, -5.47],
    [1, -5.53],
    [5.5, -3.36],
    [6.68, -1.12],
    [6.42, 1.18],
    [4.1, 3.41],
    [1.32, 5.13],
    [-0.46, 5.34],
    [-3.95, 3.55],
    [-6.48, 1.26],
  ]
  for (let i = 0; i < 6; i++)
    shade(
      fixed,
      0.04,
      -1.13 - i * 0.01,
      0.22,
      6.52 + i * 0.13,
      4.24 + i * 0.16,
      0.036,
    )
  tile(fixed, shore, -0.93, 0.33, 0x699b87, 0.125)
  tile(fixed, shore, -0.54, 0.32, 0x97c698, 0.105)
  tile(fixed, shore, -0.17, 0.11, 0xc2e4a4, 0.08)
  const water = [
    [-4.3, 3.12],
    [-3.04, 3.58],
    [-1.86, 3.32],
    [-0.93, 2.43],
    [0.53, 2.16],
    [1.73, 2.48],
    [2.94, 2.92],
    [4.67, 2.82],
    [4.1, 3.41],
    [3.23, 3.96],
    [1.64, 3.34],
    [0.4, 3.07],
    [-0.54, 3.39],
    [-1.53, 4.13],
    [-2.26, 4.38],
    [-3.92, 3.55],
  ]
  tile(fixed, water, 0.018, 0.015, 0x5ec8d0, 0)
  for (const [x, z] of [
    [-2.65, 3.87],
    [-1.82, 3.67],
    [0.55, 2.55],
    [1.27, 2.91],
    [3.17, 3.44],
    [3.79, 3.11],
  ]) {
    block(fixed, x, 0.049, z, 0.32, 0.02, 0.035, 0xbcf4ec)
    block(fixed, x + 0.16, 0.049, z - 0.12, 0.21, 0.022, 0.04, 0xe8fff7)
  }
  const loop = [
    [-6.03, -1.69],
    [-2.56, 1.45],
    [-1.54, 1.32],
    [1.54, 0.42],
    [2.56, 1.54],
    [5.87, -1.68],
  ]
  for (let i = 1; i < loop.length; i++) {
    const [a, b] = loop[i - 1],
      [x, z] = loop[i],
      length = Math.hypot(x - a, z - b)
    const g = group(
      fixed,
      (x + a) / 2,
      0.03,
      (b + z) / 2,
      -Math.atan2(z - b, x - a),
    )
    block(g, 0, 0, 0, length + 0.28, 0.018, 0.81, 0xffedcc)
    block(g, 0, 0.019, 0, length + 0.18, 0.02, 0.6, 0x9caaa3)
    for (let j = 0; j < length - 0.17; j += 0.48)
      block(g, -length / 2 + j, 0.038, 0, 0.25, 0.015, 0.04, white)
  }
  const bridge = group(fixed, -0.38, 0.12, 2.89, 0.26)
  for (let i = -5; i <= 5; i++)
    block(
      bridge,
      0,
      0.01,
      i * 0.19,
      1,
      0.11,
      0.174,
      i % 2 ? 0xc98954 : 0xde9c5a,
    )
  for (const s of [-1, 1]) {
    for (const z of [-0.95, 0, 0.95])
      block(bridge, 0.46 * s, 0.18, z, 0.09, 0.48, 0.09, 0x905335)
    block(bridge, 0.46 * s, 0.39, 0, 0.082, 0.08, 2.11, 0xb96138)
  }
  function tree(x, z, s, k = 0) {
    const p = group(fixed, x, 0.04, z)
    p.scale.setScalar(s)
    shade(p, 0.16, 0.025, 0.06, 0.55, 0.33)
    cyl(p, 0, 0.45, 0, 0.072, 0.85, 0x744630, 0.055)
    const colors = [
      [0x36876b, 0x55ae74],
      [0x679f46, 0x98c652],
      [0xd37931, 0xfbb548],
      [0x167268, 0x319979],
    ][k % 4]
    ball(p, 0, 0.91, 0, 0.43, 0.65, 0.43, colors[0], rock)
    ball(p, -0.07, 1.11, 0.035, 0.39, 0.52, 0.39, colors[1], rock)
  }
  for (const args of [
    [-5.5, -2.17, 0.87, 1],
    [-4.7, -2.56, 1.25, 3],
    [-3.85, -3, 0.82, 2],
    [-2.89, -3.58, 0.98, 0],
    [-1.83, -4.21, 0.88, 1],
    [1.35, -4.46, 1.16, 0],
    [2.19, -3.94, 0.83, 2],
    [2.77, -3.5, 1.23, 1],
    [3.53, -3.14, 0.84, 0],
    [5.1, -2.43, 0.92, 3],
    [5.62, -1.75, 1.05, 1],
    [6.15, -0.94, 0.63, 2],
    [-6.01, -0.99, 1.03, 0],
    [-5.96, 0.54, 0.77, 1],
    [-4.56, 2.11, 0.71, 1],
    [-3.82, 2.44, 0.56, 0],
    [-2.65, 2.42, 0.84, 2],
    [1.5, 1.37, 0.68, 1],
    [2.11, 2.05, 0.74, 3],
    [4.24, 2.41, 0.61, 1],
    [5.47, 1.57, 0.75, 0],
    [0.73, 4.13, 0.9, 1],
    [-0.03, 4.67, 0.61, 0],
    [-1.51, 1.93, 0.6, 3],
    [-0.64, -0.48, 0.58, 0],
  ])
    tree(...args)
  for (let j = 0; j < 67; j++) {
    const a = j * 2.39996,
      r = 1.76 + (j % 13) * 0.31,
      x = r * Math.cos(a),
      z = 0.81 * r * Math.sin(a)
    if (z > 2 || Math.abs(z) < 1.24) continue
    for (let i = 0; i < 3; i++)
      ball(
        fixed,
        x + 0.085 * i,
        0.122,
        z + 0.09 * Math.sin(i),
        0.092,
        0.12,
        0.09,
        [0x63a65d, 0x4f9758, 0x94c969][(j + i) % 3],
        rock,
      )
  }
  function windowPane(p, x, y, z, w, h) {
    block(p, x, y, z, w + 0.068, h + 0.068, 0.05, white)
    block(p, x, y, z + 0.029, w, h, 0.03, ink)
    block(p, x, y, z + 0.049, w * 0.8, h * 0.88, 0.016, 0x559595)
    block(p, x, y, z + 0.061, 0.036, h, 0.022, cream)
    block(p, x, y - 0.055, z + 0.06, w, 0.034, 0.022, cream)
  }
  function flag(p, x, y, z, color) {
    cyl(p, x, y + 0.39, z, 0.026, 0.83, ink)
    ball(p, x, y + 0.84, z, 0.05, 0.05, 0.05, gold)
    block(p, x + 0.23, y + 0.64, z, 0.45, 0.26, 0.055, color)
    block(p, x + 0.19, y + 0.64, z + 0.034, 0.09, 0.09, 0.01, cream)
  }
  function archive(p) {
    block(p, 0, 0.16, 0, 2.03, 0.24, 1.59, 0xd28547)
    block(p, 0, 0.31, 0, 2.14, 0.1, 1.68, cream)
    block(p, 0, 0.85, -0.09, 1.9, 1.08, 1.22, 0xf6ae68)
    block(p, 0, 0.67, 0.55, 0.48, 0.77, 0.05, ink)
    for (const s of [-1, 1]) {
      windowPane(p, s * 0.63, 0.86, 0.53, 0.33, 0.51)
      for (let j = 0; j < 2; j++) {
        const w = group(p, s * 0.96, 0, -0.4 + j * 0.58, (s * Math.PI) / 2)
        windowPane(w, 0, 0.89, 0, 0.33, 0.58)
      }
    }
    for (const x of [-0.84, -0.34, 0.34, 0.84]) {
      cyl(p, x, 0.85, 0.74, 0.074, 1.05, white)
      for (const y of [0.4, 1.31]) cyl(p, x, y, 0.74, 0.115, 0.11, cream)
    }
    for (let i = 0; i < 3; i++)
      block(p, 0, 0.11 + i * 0.085, 0.97 - i * 0.11, 0.93, 0.105, 0.38, cream)
    block(p, 0, 1.41, 0, 2.15, 0.15, 1.86, cream)
    const roof = cyl(p, 0, 1.76, -0.02, 1.46, 0.58, 0x147669, 0, 4)
    roof.rotation.y = Math.PI / 4
    roof.scale.z = 0.89
    block(p, 0, 1.53, 0, 2.17, 0.13, 1.89, jade)
    const seal = cyl(p, 0, 1.56, 0.97, 0.22, 0.08, gold)
    seal.rotation.x = Math.PI / 2
    block(p, 0, 1.56, 1.03, 0.18, 0.16, 0.045, white)
    flag(p, 0, 1.97, 0, coral)
  }
  function decoder(p) {
    block(p, 0, 0.26, 0, 1.65, 0.37, 1.23, 0xa084cc)
    block(p, 0, 0.54, 0, 1.74, 0.18, 1.32, cream)
    block(p, 0, 0.92, 0, 1.47, 0.63, 1.12, 0x8c6dc0)
    for (let i = -1; i < 2; i++) windowPane(p, i * 0.44, 0.92, 0.58, 0.29, 0.38)
    block(p, 0, 1.26, 0, 1.8, 0.11, 1.38, cream)
    block(p, 0, 1.37, 0, 1.58, 0.14, 1.21, lilac)
    for (const x of [-0.56, 0.56])
      for (const z of [-0.34, 0.34]) {
        rail(
          p,
          [
            [x, 1.42, z],
            [x * 0.5, 2.27, z * 0.52],
          ],
          0.052,
          ink,
        )
        rail(
          p,
          [
            [x, 1.42, z],
            [-x * 0.5, 2.27, z * 0.52],
          ],
          0.029,
          0x556779,
        )
      }
    cyl(p, 0, 2.25, 0, 0.38, 0.16, gold)
    const dish = group(p, 0, 2.54, 0, -0.55)
    dish.rotation.z = 0.63
    cyl(dish, 0, 0, 0, 0.17, 0.44, cream, 0.69, 24)
    cyl(dish, 0, 0.224, 0, 0.68, 0.015, 0x936fd7, 0.68, 24)
    cyl(dish, 0, 0.46, 0, 0.03, 0.49, ink)
    ball(dish, 0, 0.74, 0, 0.105, 0.105, 0.105, coral)
    for (let i = 0; i < 3; i++) {
      const arc = make(
        dish,
        new THREE.TorusGeometry(0.26 + i * 0.16, 0.024, 6, 24, 1.85),
        paint(lilac, true),
        0,
        0.74,
        0,
      )
      arc.rotation.z = 0.66
    }
  }
  function vault(p) {
    cyl(p, 0, 0.16, 0, 1.07, 0.25, 0xd07d56, 1.07, 16)
    cyl(p, 0, 0.78, 0, 0.95, 1.04, cream, 0.95, 16)
    for (let i = 0; i < 10; i++) {
      const w = group(p, 0, 0, 0, (i * Math.PI) / 5)
      if (i === 0) block(w, 0, 0.68, 0.952, 0.38, 0.82, 0.04, ink)
      else windowPane(w, 0, 0.81, 0.944, 0.25, 0.44)
    }
    for (let i = 0; i < 3; i++)
      block(p, 0, 0.1 + i * 0.063, 1.13 - i * 0.11, 0.79, 0.095, 0.29, 0xdfac73)
    cyl(p, 0, 1.33, 0, 1.05, 0.16, coral)
    ball(p, 0, 1.37, 0, 0.96, 0.93, 0.96, 0xf28c43)
    const scope = group(p, 0.12, 1.86, 0.22, 0.9)
    scope.rotation.x = -0.46
    for (const [z, r, l, col] of [
      [0.48, 0.236, 1.55, ink],
      [1.2, 0.279, 0.25, gold],
      [1.356, 0.214, 0.082, 0x316488],
      [1.404, 0.155, 0.03, 0x8ae1ed],
    ])
      cyl(scope, 0, 0, z, r, l, col).rotation.x = Math.PI / 2
  }

  const rings = [],
    targets = []
  for (let i = 0; i < stops.length; i++) {
    const [x, z] = stops[i],
      color = colors[i]
    const pts = Array.from({ length: i === 1 ? 8 : 6 }, (_, j) => {
      const a = (j * 2 * Math.PI) / (i === 1 ? 8 : 6) + 0.2
      return [Math.cos(a) * 1.84, Math.sin(a) * 1.84]
    })
    const lot = group(fixed, x, 0.069, z)
    tile(lot, pts, 0, 0.046, [0x86d7b0, 0xd3c5f3, 0xffcd8a][i])
    rail(
      lot,
      [...pts, pts[0]].map(([a, b]) => [a, 0.155, b]),
      0.048,
      paint(color, true),
    )
    for (const [a, b] of pts) ball(lot, a, 0.176, b, 0.084, 0.084, 0.084, white)
    shade(lot, 0.22, 0.15, -0.11, 1.29, 1.02, 0.16)
    const bld = group(lot, 0, 0.11, 0, i === 0 ? 0.47 : i === 1 ? -0.35 : -0.31)
    ;[archive, decoder, vault][i](bld)
    const halo = make(
      model,
      new THREE.TorusGeometry(1.61, 0.039, 6, 52),
      paint(color, true, 0.6),
      x,
      0.255,
      z,
    )
    halo.rotation.x = Math.PI / 2
    rings.push(halo)
    const proxy = cyl(model, x, 1, z, 1.48, 2.2, paint(white, true, 0))
    proxy.userData.index = i
    targets.push(proxy)
  }
  const tour = [
    [-3.65, 0.44, 1.42],
    [-2.35, 0.49, 1.32],
    [-1.74, 0.61, 0.37],
    [-1.19, 0.52, -0.56],
    [-0.64, 0.44, -1.17],
    [0.91, 0.48, -1.11],
    [1.7, 0.66, -0.02],
    [2.39, 0.63, 1.21],
    [3.44, 0.47, 1.87],
  ]
  const route = new THREE.CatmullRomCurve3(
    tour.map((p) => new THREE.Vector3(...p)),
  )
  for (let i = 0; i <= 43; i++) {
    const p = route.getPointAt(i / 43)
    ball(fixed, p.x, p.y, p.z, 0.071, 0.071, 0.071, paint(0x184456, true))
  }
  const pawn = group(model, 0, 0, 0)
  cyl(pawn, 0, 0.06, 0, 0.254, 0.115, white)
  cyl(pawn, 0, 0.2, 0, 0.15, 0.29, 0x633fbe, 0.119)
  ball(pawn, 0, 0.445, 0, 0.18, 0.187, 0.182, 0xc36732)
  ball(pawn, 0, 0.544, 0, 0.194, 0.124, 0.198, 0xffbe27)
  block(pawn, 0, 0.52, 0.152, 0.26, 0.045, 0.22, gold)
  for (const x of [-0.075, 0.075])
    ball(pawn, x, 0.429, 0.17, 0.026, 0.031, 0.027, ink)
  // Merge by material once. Trees and window trim stay inexpensive on phones.
  fixed.updateMatrixWorld(true)
  const batches = new Map()
  fixed.traverse((o) => {
    if (!o.isMesh) return
    if (!batches.has(o.material)) batches.set(o.material, [])
    const part = o.geometry.index
      ? o.geometry.toNonIndexed()
      : o.geometry.clone()
    part.applyMatrix4(o.matrixWorld)
    part.deleteAttribute('uv')
    batches.get(o.material).push(part)
  })
  fixed.clear()
  for (const [material, list] of batches) {
    make(fixed, mergeGeometries(list), material, 0, 0, 0)
    list.forEach((g) => g.dispose())
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const ray = new THREE.Raycaster(),
    pointer = new THREE.Vector2()
  let frame = 0,
    visible = true,
    index = 0,
    phase = 0,
    spin = 0,
    aim = 0,
    prev = 0,
    dirty = true
  const pins = [...host.querySelectorAll('button')]
  const anchors = stops.map(
    ([x, z], i) => new THREE.Vector3(x, [3.35, 3.99, 2.91][i], z),
  )
  function draw(ms) {
    frame = 0
    if (!visible || document.hidden) return
    const dt = Math.min((ms - prev) / 1000, 0.08)
    if (dt < 0.032 && !dirty) {
      wake()
      return
    }
    prev = ms
    const f = reduced.matches ? 1 : 1 - Math.exp(-dt * 5)
    spin += (aim - spin) * f
    const target = [0, 0.51, 1][index]
    phase += (target - phase) * f
    model.rotation.y = spin
    pawn.position.copy(route.getPointAt(phase))
    pawn.position.y += reduced.matches ? 0 : Math.sin(ms * 0.004) * 0.056
    pawn.rotation.y =
      phase < target - 0.02 ? 1.1 : phase > target + 0.02 ? -1.1 : 0.14
    rings.forEach((m, k) => {
      m.visible = k === index
      m.scale.setScalar(
        1 + (reduced.matches ? 0 : Math.sin(ms * 0.003) * 0.029),
      )
    })
    renderer.render(stage, camera)
    if (dirty || Math.abs(aim - spin) > 0.00005) {
      for (const [i, anchor] of anchors.entries()) {
        const at = anchor
          .clone()
          .applyMatrix4(model.matrixWorld)
          .project(camera)
        pins[i].style.left = 50 + at.x * 50 + '%'
        pins[i].style.top = 50 - at.y * 50 + '%'
      }
    }
    dirty = false
    if (!reduced.matches) wake()
  }
  function wake() {
    if (!frame && visible && !document.hidden)
      frame = requestAnimationFrame(draw)
  }
  function resize() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
    renderer.setSize(host.clientWidth, host.clientHeight, false)
    dirty = true
    wake()
  }
  function hit(event) {
    const b = host.getBoundingClientRect()
    pointer.set(
      (2 * (event.clientX - b.left)) / b.width - 1,
      1 - (2 * (event.clientY - b.top)) / b.height,
    )
    ray.setFromCamera(pointer, camera)
    return ray.intersectObjects(targets)[0]?.object.userData.index
  }
  function hover(event) {
    if (event.pointerType === 'touch' || reduced.matches) return
    canvas.style.cursor = hit(event) != null ? 'pointer' : ''
    aim = pointer.x * 0.105
    wake()
  }
  function click(e) {
    const hitIndex = hit(e)
    if (hitIndex != null) select(hitIndex)
  }
  function reset() {
    aim = 0
    dirty = true
    wake()
  }
  const sizeWatcher = new ResizeObserver(resize)
  const watcher = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    wake()
  })
  sizeWatcher.observe(host)
  watcher.observe(host)
  host.appendChild(canvas)
  canvas.addEventListener('pointermove', hover)
  canvas.addEventListener('pointerleave', reset)
  canvas.addEventListener('click', click)
  canvas.addEventListener('webglcontextlost', failed)
  document.addEventListener('visibilitychange', wake)
  reduced.addEventListener('change', reset)
  resize()
  return {
    setStep(i) {
      index = i
      dirty = true
      wake()
    },
    dispose() {
      cancelAnimationFrame(frame)
      visible = false
      document.removeEventListener('visibilitychange', wake)
      reduced.removeEventListener('change', reset)
      sizeWatcher.disconnect()
      watcher.disconnect()
      geo.forEach((g) => g.dispose())
      materials.forEach((m) => m.dispose())
      canvas.removeEventListener('webglcontextlost', failed)
      renderer.dispose()
      canvas.remove()
    },
  }
}
