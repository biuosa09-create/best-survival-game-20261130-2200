// input.js — keyboard and mouse state for Ashen Vale.
// One job: turn browser events into a plain, polled input state the game loop reads.

export function createInput(canvas) {
  const input = {
    up: false,
    down: false,
    left: false,
    right: false,
    sprint: false,
    interactHeld: false,
    interactPressed: false,
    attackPressed: false,
    eatPressed: false,
    craftPressed: 0,
    mouseX: 0,
    mouseY: 0,
    mouseClicked: false,
    anyKeyPressed: false,
  };

  const keyMap = {
    KeyW: 'up',
    ArrowUp: 'up',
    KeyS: 'down',
    ArrowDown: 'down',
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyD: 'right',
    ArrowRight: 'right',
    ShiftLeft: 'sprint',
    ShiftRight: 'sprint',
    KeyE: 'interactHeld',
  };

  function onKeyDown(event) {
    if (event.repeat) return;
    input.anyKeyPressed = true;
    const field = keyMap[event.code];
    if (field) {
      input[field] = true;
      if (event.code === 'KeyE') input.interactPressed = true;
    }
    if (event.code === 'Space') {
      input.attackPressed = true;
      event.preventDefault();
    }
    if (event.code === 'KeyQ') input.eatPressed = true;
    if (event.code.startsWith('Digit')) {
      const n = Number(event.code.slice(5));
      if (n >= 1 && n <= 5) input.craftPressed = n;
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) {
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    const field = keyMap[event.code];
    if (field) input[field] = false;
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = event.clientX - rect.left;
    input.mouseY = event.clientY - rect.top;
  }

  function onMouseDown(event) {
    onMouseMove(event);
    input.mouseClicked = true;
    input.attackPressed = true;
    if (event.button === 0) event.preventDefault();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  // Edge-triggered flags are consumed by the game loop each frame.
  input.consumeFrame = function consumeFrame() {
    input.interactPressed = false;
    input.attackPressed = false;
    input.eatPressed = false;
    input.craftPressed = 0;
    input.mouseClicked = false;
    input.anyKeyPressed = false;
  };

  return input;
}
