export class InputManager {
  constructor() {
    this.keys = {};
    this.touch = {
      gas: false,
      brake: false,
      left: false,
      right: false
    };
    this.pointerOrbit = {
      active: false,
      pointerId: null,
      lastX: 0,
      lastY: 0,
      deltaX: 0,
      deltaY: 0
    };
    this.onAction = null;
    this._bindEvents();
  }

  _bindEvents() {
    window.addEventListener('keydown', this._onKeyDown, { passive: false, capture: true });
    window.addEventListener('keyup', this._onKeyUp, { capture: true });
    window.addEventListener('blur', this._onBlur);
  }

  attachOrbitSurface(element) {
    element.addEventListener('pointerdown', (e) => {
      if (e.target.closest('button, a, input, select, .modal-card, .hud-interactive')) return;
      this.pointerOrbit.active = true;
      this.pointerOrbit.pointerId = e.pointerId;
      this.pointerOrbit.lastX = e.clientX;
      this.pointerOrbit.lastY = e.clientY;
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.pointerOrbit.active || e.pointerId !== this.pointerOrbit.pointerId) return;
      this.pointerOrbit.deltaX += e.clientX - this.pointerOrbit.lastX;
      this.pointerOrbit.deltaY += e.clientY - this.pointerOrbit.lastY;
      this.pointerOrbit.lastX = e.clientX;
      this.pointerOrbit.lastY = e.clientY;
    });

    const endOrbit = (e) => {
      if (e.pointerId === this.pointerOrbit.pointerId) {
        this.pointerOrbit.active = false;
        this.pointerOrbit.pointerId = null;
      }
    };
    window.addEventListener('pointerup', endOrbit);
    window.addEventListener('pointercancel', endOrbit);
  }

  bindTouchButton(button, control) {
    const press = (e) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        button.setPointerCapture(e.pointerId);
      } catch {}
      this.touch[control] = true;
      button.classList.add('is-active');
    };
    const release = (e) => {
      if (e) e.stopPropagation();
      this.touch[control] = false;
      button.classList.remove('is-active');
    };
    button.addEventListener('pointerdown', press, { passive: false });
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', release);
  }

  _onKeyDown = (e) => {
    const code = e.code;
    const key = e.key;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Escape'].includes(code) || key === 'Escape') {
      e.preventDefault();
    }
    const wasDown = !!this.keys[code];
    this.keys[code] = true;
    if (!wasDown && this.onAction) {
      if (code === 'KeyC') this.onAction('camera');
      else if (code === 'Escape' || key === 'Escape' || code === 'KeyP') this.onAction('pause');
      else if (code === 'KeyH') this.onAction('horn');
      else if (code === 'KeyR') this.onAction('resetBike');
      else if (code === 'KeyM') this.onAction('mute');
    }
  };

  _onKeyUp = (e) => {
    this.keys[e.code] = false;
  };

  _onBlur = () => {
    this.keys = {};
    this.touch.gas = false;
    this.touch.brake = false;
    this.touch.left = false;
    this.touch.right = false;
  };

  getState() {
    const gas = !!(this.keys.KeyW || this.keys.ArrowUp || this.touch.gas);
    const brake = !!(this.keys.KeyS || this.keys.ArrowDown || this.touch.brake);
    const left = !!(this.keys.KeyA || this.keys.ArrowLeft || this.touch.left);
    const right = !!(this.keys.KeyD || this.keys.ArrowRight || this.touch.right);
    const boost = !!(this.keys.ShiftLeft || this.keys.ShiftRight);
    return {
      gas,
      brake,
      left,
      right,
      steer: (left ? 1 : 0) - (right ? 1 : 0),
      boost
    };
  }

  consumeOrbitDelta() {
    const dx = this.pointerOrbit.deltaX;
    const dy = this.pointerOrbit.deltaY;
    this.pointerOrbit.deltaX = 0;
    this.pointerOrbit.deltaY = 0;
    return { dx, dy, active: this.pointerOrbit.active };
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
  }
}
