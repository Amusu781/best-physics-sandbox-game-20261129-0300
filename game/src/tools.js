// The build/spawn toolbar: ten tools, each with a key, a cost in parts and
// what it drops into the yard. Tools never place while the pointer is over
// the toolbar itself; placement previews are drawn by render.js.
export const TOOLS = [
  { id: 'beam', key: '1', name: 'Beam', cost: 1, desc: 'Drag to lay a wooden beam; it welds where it lands.' },
  { id: 'block', key: '2', name: 'Block', cost: 1, desc: 'A heavy wooden block. Stack it, drop it, hide behind it.' },
  { id: 'ball', key: '3', name: 'Ball', cost: 1, desc: 'A bouncy steel ball. Rolls, bounces, knocks things over.' },
  { id: 'wheel', key: '4', name: 'Wheel', cost: 2, desc: 'A big low-friction wheel — the heart of any vehicle.' },
  { id: 'rope', key: '5', name: 'Rope', cost: 1, desc: 'Drag between two parts to tie them with rope.' },
  { id: 'spring', key: '6', name: 'Spring', cost: 2, desc: 'Drag between two parts for a bouncy spring link.' },
  { id: 'bomb', key: '7', name: 'Bomb', cost: 0, desc: 'Click to plant a bomb, then click it again to light it.' },
  { id: 'fan', key: '8', name: 'Fan', cost: 1, desc: 'A yard fan that blows anything light to the right.' },
  { id: 'magnet', key: '9', name: 'Magnet', cost: 2, desc: 'Pulls steel parts toward it. Balls love it.' },
  { id: 'eraser', key: '0', name: 'Eraser', cost: 0, desc: 'Click a part to remove it and get its cost back.' },
];

export function toolById(id) {
  return TOOLS.find((tool) => tool.id === id) || TOOLS[0];
}

export const TOOL_COUNT = TOOLS.length;

export function toolByKey(key) {
  return TOOLS.find((tool) => tool.key === key) || null;
}
