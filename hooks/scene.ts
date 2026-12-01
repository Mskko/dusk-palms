// Pixel-art dusk: a violet sky, the sun slipping under the sea,
// twinkling stars and palm silhouettes. Built once, as one SVG string.

const W = 320
const H = 180
const HORIZON = 124
// Where the sun sets: everything lit by it is lit on the side that faces this column.
const SUN_X = 236

// A small seeded random source, so the stars land in the same places every load.
function seeded(seed: number): () => number {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}

// A grid of square pixels, written out as one path per color.
class Pixels {
  private cells = new Map<string, string>()

  set(x: number, y: number, color: string): void {
    this.cells.set(`${Math.round(x)},${Math.round(y)}`, color)
  }

  span(x: number, y: number, width: number, color: string): void {
    for (let i = 0; i < width; i++) {
      this.set(x + i, y, color)
    }
  }

  svg(): string {
    const byColor = new Map<string, Map<number, number[]>>()
    for (const [key, color] of this.cells) {
      const [x, y] = key.split(',').map(Number) as [number, number]
      let rows = byColor.get(color)
      if (rows === undefined) {
        rows = new Map()
        byColor.set(color, rows)
      }
      let xs = rows.get(y)
      if (xs === undefined) {
        xs = []
        rows.set(y, xs)
      }
      xs.push(x)
    }

    let out = ''
    for (const [color, rows] of byColor) {
      let d = ''
      for (const [y, xs] of rows) {
        xs.sort((a, b) => a - b)
        let start = xs[0]!
        let prev = start
        for (let i = 1; i <= xs.length; i++) {
          const x = xs[i]
          if (x !== undefined && x === prev + 1) {
            prev = x
            continue
          }
          const w = prev - start + 1
          d += `M${start} ${y}h${w}v1h-${w}z`
          if (x !== undefined) {
            start = x
            prev = x
          }
        }
      }
      out += `<path fill="${color}" d="${d}"/>`
    }
    return out
  }
}

// Horizontal bands with a checkered seam between each pair, the old dithering trick.
function bands(top: number, bottom: number, colors: string[], idPrefix: string): { defs: string; body: string } {
  let defs = ''
  let body = ''
  const n = colors.length
  const edge = (i: number) => Math.round(top + ((bottom - top) * i) / n)
  for (let i = 0; i < n; i++) {
    body += `<rect x="0" y="${edge(i)}" width="${W}" height="${edge(i + 1) - edge(i)}" fill="${colors[i]}"/>`
  }
  for (let i = 1; i < n; i++) {
    const id = `${idPrefix}${i}`
    defs += `<pattern id="${id}" width="2" height="2" patternUnits="userSpaceOnUse"><rect width="1" height="1" fill="${colors[i]}"/><rect x="1" y="1" width="1" height="1" fill="${colors[i]}"/></pattern>`
    body += `<rect x="0" y="${edge(i) - 2}" width="${W}" height="2" fill="url(#${id})"/>`
  }
  return { defs, body }
}

// The upper half of a pixel disc sitting on the horizon.
// A soft glow in pixel steps: rings that widen and fade, stacked so the middle is brightest.
function glowRings(cx: number, cy: number, radii: number[], color: string, opacity: number, half = false): string {
  return radii
    .map(r => {
      const px = new Pixels()
      if (half) {
        halfDisc(px, cx, cy, r, () => color)
      } else {
        const reach = Math.ceil(r)
        for (let dy = -reach; dy <= reach; dy++) {
          for (let dx = -reach; dx <= reach; dx++) {
            if (dx * dx + dy * dy <= r * r) {
              px.set(cx + dx, cy + dy, color)
            }
          }
        }
      }
      return `<g opacity="${opacity}">${px.svg()}</g>`
    })
    .join('')
}

function halfDisc(px: Pixels, cx: number, cy: number, r: number, colorAt: (row: number) => string | undefined): void {
  for (let y = cy - r; y < cy; y++) {
    const dy = cy - y - 0.5
    const half = Math.floor(Math.sqrt(Math.max(0, r * r - dy * dy)))
    const color = colorAt(cy - y)
    if (color !== undefined && half > 0) {
      px.span(cx - half, y, half * 2, color)
    }
  }
}

function mix(a: string, b: string, t: number): string {
  const pa = [1, 3, 5].map(i => parseInt(a.slice(i, i + 2), 16))
  const pb = [1, 3, 5].map(i => parseInt(b.slice(i, i + 2), 16))
  return '#' + pa.map((v, i) => Math.round(v + (pb[i]! - v) * t).toString(16).padStart(2, '0')).join('')
}

// Draws a sprite: each character of each row is one pixel, '.' left empty.
function stamp(px: Pixels, rows: string[], x: number, y: number, ink: Record<string, string>, mirrored = false): void {
  rows.forEach((line, row) => {
    const cells = mirrored ? [...line].reverse() : [...line]
    cells.forEach((cell, col) => {
      const color = ink[cell]
      if (color !== undefined) {
        px.set(x + col, y + row, color)
      }
    })
  })
}

// Palm crowns drawn by hand, the way a game sprite is: chunky arched fronds.
// '#' leaf, '+' leaf lit by the sunset, 'o' coconut. Only the left half is drawn;
// the right half is its mirror image.
type Crown = { rows: string[]; col: number; row: number }
const mirrorHalves = (left: string[]) => left.map(half => half + [...half].reverse().join(''))

const SMALL_CROWN: Crown = {
  rows: mirrorHalves([
    '.......######..',
    '....####++++###',
    '..####....#####',
    '.###....#######',
    '###...####+++##',
    '##...###.....##',
    '#...###.....#o#',
    '#..###.......oo',
    '..###..........',
    '..##...........',
    '.##............',
    '.#.............',
  ]),
  col: 14,
  row: 6,
}

const BIG_CROWN: Crown = {
  rows: mirrorHalves([
    '..........#######..',
    '.......####+++++###',
    '.....####.....#####',
    '...####......######',
    '..###.....#########',
    '.###....####++++###',
    '###...####......###',
    '##...####.......#o#',
    '#...###.........#oo',
    '#..###............o',
    '#.###..............',
    '..##...............',
    '.##................',
    '.#.................',
  ]),
  col: 18,
  row: 7,
}

const PALM_INK: Record<string, string> = {
  '#': '#0a0512',
  '+': '#3b1a4c',
  'o': '#26102c',
}

// A palm: a two-pixel trunk bending toward its crown, and the crown sprite on top.
function palm(
  trunk: Pixels,
  crown: Pixels,
  baseX: number,
  baseY: number,
  height: number,
  lean: number,
  mirrored: boolean,
  sprite: Crown = SMALL_CROWN,
): void {
  const TRUNK = '#0d0718'
  const RING = '#2a1336'

  let topX = baseX
  for (let i = 0; i <= height; i++) {
    const t = i / height
    const x = Math.round(baseX + lean * height * t * t)
    const y = baseY - i
    const w = t < 0.7 ? 3 : 2
    trunk.span(x, y, w, TRUNK)
    // Notches every few rows, lit on the side facing the sun.
    if (i % 3 === 1) {
      trunk.set(baseX < SUN_X ? x + w - 1 : x, y, RING)
    }
    topX = x
  }

  const top = baseY - height
  stamp(crown, sprite.rows, topX - sprite.col, top - sprite.row, PALM_INK, mirrored)
}

// A sailboat for the horizon: '#' hull and rigging, '+' sails lit by the sunset.
const BOAT = [
  '.....#.....',
  '....##+....',
  '...#.#++...',
  '..##.#+++..',
  '.###.#++++.',
  '####.#+++++',
  '.....#.....',
  '###########',
  '.#########.',
]
const BOAT_INK: Record<string, string> = { '#': '#1c0b27', '+': '#5c2a5c' }

// Two frames of a bird in flight, wings up and wings down.
const BIRD_UP = ['#...#', '.###.']
const BIRD_DOWN = ['.###.', '#...#']
const BIRD_INK: Record<string, string> = { '#': '#1e0c2c' }


// A lighthouse on the far point: '#' dark iron, l the lamp, w and r its stripes, k rocks.
const LIGHTHOUSE = [
  '....#....',
  '..#####..',
  '..#lll#..',
  '.#######.',
  '...www...',
  '...www...',
  '...rrr...',
  '...rrr...',
  '..wwwww..',
  '..wwwww..',
  '..rrrrr..',
  '..rrrrr..',
  '..wwwww..',
  '..wwwww..',
  '.rrrrrrr.',
  '.rrrrrrr.',
  'kkkkkkkkk',
  'kkkkkkkkkkk',
]
const LIGHTHOUSE_INK: Record<string, string> = {
  '#': '#1c0b27',
  l: '#fff1c0',
  w: '#c9a9c2',
  r: '#8a2a4a',
  k: '#1a0c22',
}

// A dolphin in three frames of a jump: rising, level at the top, diving.
const DOLPHIN_UP = [
  '.........#',
  '........##',
  '.......###',
  '..#...###.',
  '..#.####..',
  '..#####...',
  '.#####....',
  '..#.......',
]
const DOLPHIN_TOP = [
  '......#......',
  '.....##......',
  '..##########.',
  '#############',
  '#..#######...',
  '......#......',
]
const DOLPHIN_DOWN = [...DOLPHIN_UP].reverse()
const DOLPHIN_INK: Record<string, string> = { '#': '#1a0a24' }

// Foam where the sea meets a dune: two dashed lines a few pixels out from the shore.
function foam(near: Pixels, far: Pixels, from: number, to: number, topAt: (x: number) => number): void {
  for (let x = from; x < to; x++) {
    const top = Math.round(topAt(x))
    if (Math.floor(x / 3) % 3 !== 0) {
      near.set(x, top - 1, x % 7 === 0 ? '#ffd6e0' : '#f0a8c4')
    }
    if (Math.floor((x + 5) / 4) % 3 === 0) {
      far.set(x, top - 3, '#c47aa8')
    }
  }
}

function mound(px: Pixels, from: number, to: number, topAt: (x: number) => number): void {
  for (let x = from; x < to; x++) {
    const top = Math.round(topAt(x))
    px.set(x, top, '#2a1233')
    for (let y = top + 1; y < H; y++) {
      px.set(x, y, '#0a0612')
    }
  }
}

function build(): string {
  const random = seeded(20261201)

  const sky = bands(0, HORIZON, [
    '#0d0820', '#110a28', '#160c31', '#1c0f3b', '#241245', '#2d1550', '#3a185a',
    '#4a1b63', '#5e1f6a', '#76246e', '#902c70', '#ab366e', '#c5446a', '#dc5a65', '#ee7a60',
  ], 's')
  const sea = bands(HORIZON, H, [
    '#7d2c66', '#5e2260', '#471a56', '#35154b', '#27103f', '#1c0c33', '#140927',
  ], 'w')

  // Stars: thicker high up, fading toward the glow. Three depths, four twinkle rhythms.
  const starColors = ['#fff4e6', '#ffd6f0', '#d4dcff']
  const starLayers: Pixels[][] = [0, 1, 2].map(() => [0, 1, 2, 3, 4].map(() => new Pixels()))
  for (let i = 0; i < 120; i++) {
    const x = Math.floor(random() * W)
    const y = Math.floor(Math.pow(random(), 1.5) * 104) + 1
    const depth = y < 40 ? 0 : y < 75 ? 1 : 2
    const rhythm = Math.floor(random() * 5)
    const color = starColors[Math.floor(random() * starColors.length)]!
    const px = starLayers[depth]![rhythm]!
    px.set(x, y, color)
    if (random() < 0.14 && y < 80) {
      const dim = mix(color, '#2a1650', 0.55)
      px.set(x - 1, y, dim)
      px.set(x + 1, y, dim)
      px.set(x, y - 1, dim)
      px.set(x, y + 1, dim)
    }
  }
  const depthOpacity = [1, 0.75, 0.45]
  let stars = ''
  starLayers.forEach((rhythms, depth) => {
    stars += `<g opacity="${depthOpacity[depth]}">`
    rhythms.forEach((px, rhythm) => {
      stars += rhythm === 4 ? `<g>${px.svg()}</g>` : `<g class="tw t${rhythm}">${px.svg()}</g>`
    })
    stars += '</g>'
  })

  // A young crescent low in the west, just above the sun, its lit edge turned toward it.
  const moon = new Pixels()
  const MOON_X = 208
  const MOON_Y = 64
  for (let dy = -12; dy <= 12; dy++) {
    for (let dx = -12; dx <= 12; dx++) {
      const d = dx * dx + dy * dy
      const inDisc = d <= 6.5 * 6.5
      const cut = (dx + 3) * (dx + 3) + (dy + 2) * (dy + 2)
      if (inDisc && cut > 6 * 6) {
        moon.set(MOON_X + dx, MOON_Y + dy, cut <= 7.5 * 7.5 ? "#e9c7a6" : "#fff1d8")
      }
    }
  }

  // A shooting star, now and then.
  const meteor = new Pixels()
  for (let i = 0; i < 8; i++) {
    meteor.set(46 - i, 16 - Math.floor(i / 2), mix('#fff6e8', '#3a1d5a', i / 8))
  }

  // The sun, half under the sea, striped the way old screens drew it.
  const sunGlow = glowRings(SUN_X, HORIZON, [58, 50, 43, 36, 30], '#ff9470', 0.055, true)
  const sun = new Pixels()
  const gaps = new Set([2, 5, 9, 14])
  halfDisc(sun, SUN_X, HORIZON, 24, row => (gaps.has(row) ? undefined : mix('#ff5f7e', '#ffd987', row / 24)))

  // Reflection on the water, two sets of rows that breathe in turn.
  const shimmer = [new Pixels(), new Pixels()]
  let row = 0
  for (let y = HORIZON + 2; y < H - 2; y += 2 + Math.floor(random() * 2)) {
    const depth = (y - HORIZON) / (H - HORIZON)
    const w = Math.max(2, Math.round((30 - depth * 22) * (0.55 + random() * 0.6)))
    const x = SUN_X - Math.round(w / 2) + Math.round((random() - 0.5) * 6)
    const color = depth < 0.3 ? '#ffc07a' : depth < 0.6 ? '#ff8a6e' : '#d4566e'
    shimmer[row % 2]!.span(x, y, w, color)
    row++
  }
  // Waves in three bands by distance: short and slow far off, longer and livelier close in.
  // Each band is two sets of crests that sway against each other.
  const waveBands = [
    { from: HORIZON + 2, to: HORIZON + 14, count: 28, len: [2, 4], colors: ['#5b2368', '#6e2a6c'] },
    { from: HORIZON + 14, to: HORIZON + 32, count: 24, len: [3, 7], colors: ['#7a2e6c', '#8a3470'] },
    { from: HORIZON + 32, to: H - 2, count: 20, len: [5, 11], colors: ['#8a3470', '#a8447c'] },
  ].map(band => {
    const sets = [new Pixels(), new Pixels()]
    for (let i = 0; i < band.count; i++) {
      const y = band.from + Math.floor(random() * (band.to - band.from))
      const x = Math.floor(random() * W)
      const w = band.len[0]! + Math.floor(random() * (band.len[1]! - band.len[0]! + 1))
      sets[i % 2]!.span(x, y, w, band.colors[i % 4 < 2 ? 0 : 1]!)
    }
    return sets
  })
  const seaWaves = waveBands
    .map((sets, k) => sets.map((px, j) => `<g class="wv k${k}${j ? ' rev' : ''}">${px.svg()}</g>`).join(''))
    .join('')

  // Glints: crests near the sun that catch its light and glow softly in turn.
  const glints = [new Pixels(), new Pixels(), new Pixels()]
  for (let i = 0; i < 21; i++) {
    const y = HORIZON + 3 + Math.floor(random() * 26)
    const spread = 18 + (y - HORIZON) * 1.6
    const x = Math.round(SUN_X + (random() - 0.5) * 2 * spread)
    glints[i % 3]!.span(x, y, 2 + Math.floor(random() * 3), random() < 0.5 ? '#ffb08a' : '#ff8f7a')
  }
  const glintSvg = glints.map((px, k) => `<g class="gl g${k}">${px.svg()}</g>`).join('')

  // Long thin clouds, lit from below.
  const clouds = new Pixels()
  const cloud = (x: number, y: number, rows: Array<[number, number, string]>) => {
    rows.forEach(([dx, w, color], k) => clouds.span(x + dx, y + k, w, color))
  }
  cloud(26, 74, [[8, 20, '#3d1a57'], [0, 38, '#552064'], [5, 30, '#b04a78']])
  cloud(150, 60, [[4, 16, '#3a1956'], [0, 30, '#4f1f63'], [6, 22, '#9c4277']])
  cloud(252, 90, [[10, 22, '#6b2a6e'], [0, 46, '#8f3672'], [6, 36, '#e2706e']])
  cloud(96, 100, [[0, 26, '#7a2d6f'], [5, 20, '#d0606f']])

  // Far hills on the left of the horizon.
  const hills = new Pixels()
  for (let x = 0; x < 118; x++) {
    const fade = x > 92 ? Math.max(0, (118 - x) / 26) : 1
    const h = Math.round((6 + 3.5 * Math.sin(x / 9) + 2.5 * Math.sin(x / 23 + 1)) * fade)
    for (let y = HORIZON - h; y < HORIZON; y++) {
      hills.set(x, y, '#2b1142')
    }
  }

  // A sailboat crossing the horizon, sitting on the water line.
  const boat = new Pixels()
  stamp(boat, BOAT, 150, HORIZON - 7, BOAT_INK)

  // A small flock in a loose V, each bird with two wing frames.
  const birdsUp = new Pixels()
  const birdsDown = new Pixels()
  for (const [bx, by] of [[0, 0], [-7, 4], [-13, 7], [-6, -4], [-14, -1]] as const) {
    stamp(birdsUp, BIRD_UP, bx, 48 + by, BIRD_INK)
    stamp(birdsDown, BIRD_DOWN, bx, 48 + by, BIRD_INK)
  }

  // Foreground: a dune with two palms on the left, two on the right.
  const leftTop = (x: number) => 152 + 24 * Math.pow(x / 112, 2)
  const rightTop = (x: number) => 158 + 18 * Math.pow((W - x) / 62, 2)

  const leftGround = new Pixels()
  const leftTrunks = new Pixels()
  const leftCrowns = new Pixels()
  mound(leftGround, 0, 112, leftTop)
  palm(leftTrunks, leftCrowns, 34, 156, 46, 0.2, false, BIG_CROWN)
  palm(leftTrunks, leftCrowns, 76, 164, 28, -0.15, true)

  const rightGround = new Pixels()
  const rightTrunks = new Pixels()
  const rightCrowns = new Pixels()
  mound(rightGround, 258, W, rightTop)
  palm(rightTrunks, rightCrowns, 298, 161, 40, -0.25, true, BIG_CROWN)
  palm(rightTrunks, rightCrowns, 274, 169, 20, 0.12, false)

  // The lighthouse, its lamp, and a beam that swings round and back.
  const LH_X = 96
  const LH_TOP = HORIZON - LIGHTHOUSE.length + 1
  const tower = new Pixels()
  stamp(tower, LIGHTHOUSE, LH_X, LH_TOP, LIGHTHOUSE_INK)
  const lampX = LH_X + 4.5
  const lampY = LH_TOP + 2.5
  const lampGlow = new Pixels()
  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -4; dx <= 4; dx++) {
      if (dx * dx + dy * dy <= 3.5 * 3.5) {
        lampGlow.set(LH_X + 4 + dx, LH_TOP + 2 + dy, '#fff1c0')
      }
    }
  }
  const lighthouse =
    `<defs><linearGradient id="beamfade" gradientUnits="userSpaceOnUse" x1="${lampX}" y1="0" x2="${lampX + 90}" y2="0">` +
    `<stop offset="0" stop-color="#fff1c0" stop-opacity="0.5"/><stop offset="1" stop-color="#fff1c0" stop-opacity="0"/></linearGradient></defs>` +
    `<polygon class="beam" fill="url(#beamfade)" points="${lampX},${lampY - 1} ${lampX + 90},${lampY - 8} ${lampX + 90},${lampY + 6} ${lampX},${lampY + 1}"/>` +
    `<g class="lamp">${lampGlow.svg()}</g>` +
    tower.svg()

  // Two dolphins leaping in the middle distance, closer than the boat, so they can be this big;
  // the water hides what is below their line.
  const DOLPHIN_X = 92
  const WATER = 146
  const dolphinFrames = (dx: number) =>
    [
      ['du', DOLPHIN_UP, WATER - 6],
      ['dt', DOLPHIN_TOP, WATER - 4],
      ['dd', DOLPHIN_DOWN, WATER - 6],
    ].map(([cls, sprite, y]) => {
      const px = new Pixels()
      // Dark body, with its upper edge lit by the sunset so it reads against the water.
      const rows = sprite as string[]
      rows.forEach((line, r) =>
        [...line].forEach((cell, c) => {
          if (cell === '#') {
            const lit = r === 0 || rows[r - 1]![c] !== '#'
            px.set(DOLPHIN_X + dx + c, (y as number) + r, lit ? '#e0789a' : DOLPHIN_INK['#']!)
          }
        }),
      )
      return `<g class="${cls}">${px.svg()}</g>`
    }).join('')
  const splash = (x: number) => {
    const px = new Pixels()
    for (const [dx, dy] of [[0, 0], [2, -1], [4, 0], [1, -2], [3, -2], [-1, -1], [5, -1]] as const) {
      px.set(x + dx, WATER + 1 + dy, dy === -2 ? '#ffe6ee' : '#f0a8c4')
    }
    return px.svg()
  }
  const dolphins =
    `<defs><clipPath id="abovewater"><rect x="0" y="0" width="${W}" height="${WATER + 1}"/></clipPath></defs>` +
    `<g clip-path="url(#abovewater)">` +
    `<g class="dolphin">${dolphinFrames(0)}</g>` +
    `<g class="dolphin d2">${dolphinFrames(-11)}</g>` +
    `</g>` +
    `<g class="splash s1">${splash(DOLPHIN_X + 2)}${splash(DOLPHIN_X - 9)}</g>` +
    `<g class="splash s2">${splash(DOLPHIN_X + 28)}${splash(DOLPHIN_X + 17)}</g>`

  const leftFoam = [new Pixels(), new Pixels()] as const
  const rightFoam = [new Pixels(), new Pixels()] as const
  foam(leftFoam[0], leftFoam[1], 0, 112, leftTop)
  foam(rightFoam[0], rightFoam[1], 258, W, rightTop)
  const waves = (pair: readonly [Pixels, Pixels]) => `<g class="wa">${pair[0].svg()}</g><g class="wb">${pair[1].svg()}</g>`

  const style = [
    '.tw{animation:tw 5s ease-in-out infinite}',
    '.t0{animation-duration:3.9s}',
    '.t1{animation-duration:5.3s;animation-delay:-2s}',
    '.t2{animation-duration:7.1s;animation-delay:-4s}',
    '.t3{animation-duration:4.6s;animation-delay:-1s}',
    '@keyframes tw{0%,100%{opacity:1}50%{opacity:.25}}',
    '.glow{animation:glow 9s ease-in-out infinite}',
    '@keyframes glow{0%,100%{opacity:.75}50%{opacity:1}}',
    '.sh{animation:sh 6s ease-in-out infinite}',
    '.sh2{animation-delay:-3s}',
    '@keyframes sh{0%,100%{opacity:1}50%{opacity:.35}}',
    '.drift{animation:drift 80s ease-in-out infinite alternate}',
    '@keyframes drift{from{transform:translateX(0)}to{transform:translateX(14px)}}',
    '.sway{animation:sway 5s steps(1) infinite}',
    '.sway2{animation-delay:-2.5s}',
    '@keyframes sway{0%{transform:translateX(0)}50%{transform:translateX(1px)}}',
    '.meteor{opacity:0;animation:meteor 17s linear infinite;animation-delay:6s}',
    '@keyframes meteor{0%,90%{opacity:0;transform:translate(0,0)}91%{opacity:1}96%{opacity:0;transform:translate(-34px,17px)}100%{opacity:0;transform:translate(-34px,17px)}}',
    // The boat takes about five minutes to cross; it rests mid-sea when motion is reduced.
    '.boat{animation:sail 300s linear infinite;animation-delay:-150s}',
    '@keyframes sail{from{transform:translateX(-175px)}to{transform:translateX(185px)}}',
    // The flock crosses toward the sun, then the sky is empty for a while.
    '.flock{transform:translate(-40px,0);animation:fly 70s linear infinite;animation-delay:4s}',
    '@keyframes fly{0%{transform:translate(-40px,0)}62%{transform:translate(380px,-14px)}100%{transform:translate(380px,-14px)}}',
    '.fb{opacity:0}',
    '.fa{animation:flap 1.2s steps(1) infinite}',
    '.fb{animation:flap 1.2s steps(1) infinite;animation-delay:-.6s}',
    '@keyframes flap{0%{opacity:1}50%{opacity:0}}',
    // Waves wash up the shore and draw back.
    '.wa{animation:wash 5s ease-in-out infinite}',
    '.wb{animation:wash 5s ease-in-out infinite;animation-delay:-2.5s}',
    '@keyframes wash{0%,100%{opacity:.9;transform:translateY(0)}50%{opacity:.25;transform:translateY(-1px)}}',
    '.halo{animation:halo 11s ease-in-out infinite}',
    '@keyframes halo{0%,100%{opacity:.25}50%{opacity:.4}}',
    // Lighthouse: the beam sweeps across and back; the lamp brightens as it faces us.
    `.beam{transform-origin:${lampX}px ${lampY}px;animation:beam 9s ease-in-out infinite}`,
    '@keyframes beam{0%,100%{transform:scaleX(1)}50%{transform:scaleX(-1)}}',
    '.lamp{opacity:.3;animation:lamp 9s ease-in-out infinite}',
    '@keyframes lamp{0%,50%,100%{opacity:.25}25%,75%{opacity:.75}}',
    // Dolphins: a two-second leap every 28 seconds, the second one close behind.
    '.dolphin{opacity:0;animation:leap 28s linear infinite;animation-delay:3s}',
    '.d2{animation-delay:3.5s}',
    '@keyframes leap{0%{opacity:0;transform:translate(0,0)}.5%{opacity:1}2%{transform:translate(7px,-9px)}3.5%{transform:translate(14px,-12px)}5%{transform:translate(21px,-9px)}6.5%{opacity:1;transform:translate(28px,0)}7%,100%{opacity:0;transform:translate(28px,0)}}',
    '.du,.dt,.dd{animation:28s linear infinite;animation-delay:inherit}',
    '.du{animation-name:fu}.dt{animation-name:ft}.dd{animation-name:fd}',
    '@keyframes fu{0%,2.7%{opacity:1}2.8%,100%{opacity:0}}',
    '@keyframes ft{0%,2.7%{opacity:0}2.8%,4.3%{opacity:1}4.4%,100%{opacity:0}}',
    '@keyframes fd{0%,4.3%{opacity:0}4.4%,100%{opacity:1}}',
    '.splash{opacity:0;animation:28s ease-out infinite;animation-delay:3s}',
    '.s1{animation-name:sp1}.s2{animation-name:sp2}',
    '@keyframes sp1{0%{opacity:0}.5%{opacity:.9}3%,100%{opacity:0}}',
    '@keyframes sp2{0%,6%{opacity:0}6.6%{opacity:.9}9.5%,100%{opacity:0}}',
    // Waves sway side to side, farther bands less and slower; glints breathe in turn.
    '.wv{animation:6s ease-in-out infinite alternate}',
    '.k0{animation-name:wv0;animation-duration:10s}.k1{animation-name:wv1;animation-duration:8s}.k2{animation-name:wv2;animation-duration:6.5s}',
    '.rev{animation-direction:alternate-reverse}',
    '@keyframes wv0{from{transform:translateX(-2px);opacity:.7}to{transform:translateX(2px);opacity:1}}',
    '@keyframes wv1{from{transform:translateX(-4px);opacity:.7}to{transform:translateX(4px);opacity:1}}',
    '@keyframes wv2{from{transform:translateX(-6px);opacity:.7}to{transform:translateX(6px);opacity:1}}',
    '.gl{opacity:.5;animation:gl 5s ease-in-out infinite}',
    '.g1{animation-delay:-1.7s}.g2{animation-delay:-3.4s}',
    '@keyframes gl{0%,100%{opacity:.25}50%{opacity:.9}}',
    // Narrow boxes: bring the palms and the sun in from the edges.
    '@media (max-aspect-ratio: 4/3){#L,#LH{transform:translateX(40px)}#R{transform:translateX(-40px)}}',
    '@media (max-aspect-ratio: 1/1){#L,#LH{transform:translateX(70px)}#R{transform:translateX(-70px)}#S,#S2,#M{transform:translateX(-20px)}}',
    '@media (max-aspect-ratio: 3/4){#L,#LH{transform:translateX(95px)}#R{display:none}#S,#S2,#M{transform:translateX(-45px)}}',
  ].join('')

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" shape-rendering="crispEdges">` +
    `<style>${style}</style>` +
    `<defs>${sky.defs}${sea.defs}</defs>` +
    `<!-- sky -->${sky.body}` +
    `<!-- stars -->${stars}` +
    `<g id="M"><g class="halo">${glowRings(MOON_X, MOON_Y, [13, 10.5, 8.5], '#ffd9c0', 0.35)}</g>${moon.svg()}</g>` +
    `<g class="meteor">${meteor.svg()}</g>` +
    `<g id="S"><g class="glow">${sunGlow}</g>${sun.svg()}</g>` +
    `<g class="drift">${clouds.svg()}</g>` +
    `<g class="flock"><g class="fa">${birdsUp.svg()}</g><g class="fb">${birdsDown.svg()}</g></g>` +
    `<!-- sea -->${sea.body}${hills.svg()}${seaWaves}<g id="LH">${lighthouse}</g>` +
    `<g id="S2"><g class="sh">${shimmer[0]!.svg()}</g><g class="sh sh2">${shimmer[1]!.svg()}</g>${glintSvg}</g>` +
    `<g id="D">${dolphins}</g>` +
    `<g class="boat">${boat.svg()}</g>` +
    `<!-- palms -->` +
    `<g id="L">${leftGround.svg()}${waves(leftFoam)}${leftTrunks.svg()}<g class="sway">${leftCrowns.svg()}</g></g>` +
    `<g id="R">${rightGround.svg()}${waves(rightFoam)}${rightTrunks.svg()}<g class="sway sway2">${rightCrowns.svg()}</g></g>` +
    `</svg>`
  )
}

export const SCENE = build()
