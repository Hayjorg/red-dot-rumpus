// Rooms (all 1600 x 900 world units, top-down). Furniture types:
//   block: cats can't walk or land on it (walls, shelves, fridge, plants)
//   top:   cats reach it only by pouncing; they walk on it and swat what's on it
//   bed:   round cat bed (Bedtime), cap = how many cats fit
// Items sit on tops: value = points when they hit the floor (Mischief).
export const W = 1600, H = 900, WALL = 40;

const item = (kind, x, y) => ({ kind, x, y });
export const ITEM_VALUE = { mug: 1, glass: 1, jar: 2, bowl: 2, plant: 2, vase: 3, cake: 4, lamp: 3, trophy: 5 };

export const ROOMS = [
  {
    id: 'living', name: 'The Living Room', mode: 'bedtime', time: 90, cats: 3, floor: 'wood',
    intro: 'Bedtime! Lure every cat into a bed, then switch your laser off so they settle down.',
    rug: { x: 560, y: 300, w: 480, h: 330, color: '#b8574a' },
    furniture: [
      { kind: 'sofa', type: 'top', x: 110, y: 70, w: 430, h: 150 },
      { kind: 'table', type: 'top', x: 670, y: 390, w: 260, h: 140 },
      { kind: 'shelf', type: 'block', x: 1230, y: 40, w: 330, h: 70 },
      { kind: 'plant', type: 'block', x: 55, y: 770, w: 90, h: 90 },
      { kind: 'armchair', type: 'top', x: 1250, y: 620, w: 170, h: 170 },
      { kind: 'tv', type: 'block', x: 640, y: 820, w: 320, h: 40 }
    ],
    beds: [{ x: 330, y: 660, r: 80, cap: 2 }, { x: 1360, y: 330, r: 80, cap: 2 }]
  },
  {
    id: 'kitchen', name: 'The Kitchen', mode: 'mischief', time: 90, cats: 3, floor: 'tile', goal: [8, 16, 24],
    intro: 'Mischief! Lead the cats onto the counters. Cats knock things off. Every crash scores.',
    furniture: [
      { kind: 'counter', type: 'top', x: 40, y: 40, w: 900, h: 120, items: [item('jar', 120, 90), item('mug', 260, 120), item('bowl', 420, 85), item('glass', 600, 125), item('plant', 760, 80), item('mug', 880, 120)] },
      { kind: 'fridge', type: 'block', x: 960, y: 40, w: 150, h: 140 },
      { kind: 'counter', type: 'top', x: 1440, y: 200, w: 120, h: 520, items: [item('vase', 1500, 260), item('mug', 1470, 420), item('jar', 1510, 560), item('glass', 1480, 680)] },
      { kind: 'island', type: 'top', x: 560, y: 380, w: 420, h: 170, items: [item('cake', 770, 465), item('glass', 610, 410), item('bowl', 930, 510), item('mug', 640, 520)] },
      { kind: 'table', type: 'top', x: 140, y: 560, w: 260, h: 200, items: [item('vase', 270, 660), item('mug', 180, 600), item('glass', 360, 720)] },
      { kind: 'plant', type: 'block', x: 1460, y: 770, w: 90, h: 90 }
    ],
    beds: []
  },
  {
    id: 'den', name: 'The Den', mode: 'bedtime', time: 90, cats: 5, floor: 'rug', vacuum: true,
    intro: 'Five cats, and the robot vacuum is out. Cats run from it, so keep the beds clear of it.',
    rug: { x: 520, y: 250, w: 560, h: 400, color: '#3f6f73' },
    furniture: [
      { kind: 'sofa', type: 'top', x: 560, y: 60, w: 480, h: 150 },
      { kind: 'shelf', type: 'block', x: 40, y: 330, w: 70, h: 300 },
      { kind: 'table', type: 'top', x: 700, y: 390, w: 200, h: 120 },
      { kind: 'armchair', type: 'top', x: 1330, y: 90, w: 170, h: 170 },
      { kind: 'plant', type: 'block', x: 1480, y: 780, w: 80, h: 80 },
      { kind: 'tv', type: 'block', x: 640, y: 820, w: 320, h: 40 }
    ],
    beds: [{ x: 240, y: 200, r: 80, cap: 2 }, { x: 260, y: 720, r: 80, cap: 2 }, { x: 1320, y: 600, r: 80, cap: 2 }]
  },
  {
    id: 'study', name: 'The Fancy Study', mode: 'mischief', time: 90, cats: 4, floor: 'wood', vacuum: true, goal: [12, 22, 32],
    intro: 'Fancy things on every shelf. The trophy is worth 5. Grandpa will never know.',
    rug: { x: 520, y: 300, w: 560, h: 320, color: '#6a4c8c' },
    furniture: [
      { kind: 'desk', type: 'top', x: 600, y: 60, w: 400, h: 150, items: [item('lamp', 650, 110), item('mug', 760, 160), item('trophy', 900, 100), item('glass', 970, 170)] },
      { kind: 'shelf2', type: 'top', x: 40, y: 200, w: 110, h: 500, items: [item('vase', 95, 260), item('jar', 80, 400), item('trophy', 110, 520), item('vase', 90, 650)] },
      { kind: 'shelf2', type: 'top', x: 1450, y: 200, w: 110, h: 500, items: [item('plant', 1505, 260), item('vase', 1520, 400), item('bowl', 1490, 540), item('lamp', 1510, 650)] },
      { kind: 'table', type: 'top', x: 690, y: 400, w: 220, h: 130, items: [item('cake', 800, 465), item('glass', 720, 425)] },
      { kind: 'armchair', type: 'top', x: 300, y: 650, w: 170, h: 170 },
      { kind: 'armchair', type: 'top', x: 1130, y: 650, w: 170, h: 170 },
      { kind: 'plant', type: 'block', x: 220, y: 60, w: 90, h: 90 }
    ],
    beds: []
  },
  {
    id: 'hall', name: 'The Great Hall', mode: 'bedtime', time: 100, cats: 6, floor: 'tile', vacuum: true, vacSpeed: 85,
    intro: 'Six cats, three beds, one very busy vacuum. Treat bags help: shake your phone.',
    rug: { x: 400, y: 260, w: 800, h: 380, color: '#9c4f3d' },
    furniture: [
      { kind: 'sofa', type: 'top', x: 160, y: 60, w: 380, h: 140 },
      { kind: 'sofa', type: 'top', x: 1060, y: 60, w: 380, h: 140 },
      { kind: 'table', type: 'top', x: 690, y: 380, w: 220, h: 140 },
      { kind: 'shelf', type: 'block', x: 640, y: 40, w: 320, h: 70 },
      { kind: 'plant', type: 'block', x: 55, y: 780, w: 80, h: 80 },
      { kind: 'plant', type: 'block', x: 1465, y: 780, w: 80, h: 80 }
    ],
    beds: [{ x: 200, y: 520, r: 80, cap: 2 }, { x: 800, y: 760, r: 80, cap: 2 }, { x: 1400, y: 520, r: 80, cap: 2 }]
  }
];

// Versus: cats that loaf on your cushion earn you a point a second.
export const VERSUS = {
  id: 'versus', name: 'Cushion Claim', mode: 'versus', time: 90, cats: 5, floor: 'wood', vacuum: false,
  intro: 'Versus! Cats that loaf on your cushion earn you points. Steal them with your dot.',
  rug: { x: 520, y: 280, w: 560, h: 340, color: '#4b6b8f' },
  furniture: [
    { kind: 'table', type: 'top', x: 700, y: 390, w: 200, h: 120 },
    { kind: 'shelf', type: 'block', x: 640, y: 40, w: 320, h: 70 },
    { kind: 'plant', type: 'block', x: 760, y: 790, w: 80, h: 70 }
  ],
  beds: [],
  cushions: [{ x: 230, y: 200 }, { x: 1370, y: 700 }, { x: 1370, y: 200 }, { x: 230, y: 700 }]
};

export const roomById = id => ROOMS.find(r => r.id === id) || (id === 'versus' ? VERSUS : null);
