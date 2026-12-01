// Emberwild — input. One clear job: turn keyboard and mouse events into the plain input
// object the world step reads, and remember the last click for the caller.
export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0, y: 0, clicked: false, clickX: 0, clickY: 0 };
  const pressed = new Set();

  function keyName(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    const k = keyName(e);
    if (!e.repeat) pressed.add(k);
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => keys.delete(keyName(e)));
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
    mouse.clicked = true;
    mouse.clickX = mouse.x;
    mouse.clickY = mouse.y;
  });

  return {
    keys,
    mouse,
    /** Edge-triggered: true once for the frame the key went down. */
    wasPressed(k) {
      return pressed.has(k);
    },
    /** The per-step movement + action input, given the camera offset for clicks. */
    snapshot(camX, camY) {
      return {
        up: keys.has('w') || keys.has('ArrowUp'),
        down: keys.has('s') || keys.has('ArrowDown'),
        left: keys.has('a') || keys.has('ArrowLeft'),
        right: keys.has('d') || keys.has('ArrowRight'),
        use: mouse.clicked,
        useX: mouse.clickX + camX,
        useY: mouse.clickY + camY,
        craft: null,
        eat: false,
        toggleCraft: false,
      };
    },
    endFrame() {
      mouse.clicked = false;
      pressed.clear();
    },
  };
}
