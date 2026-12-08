export class InputManager {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;

    // Touch / Mouse Swipe tracking
    this.touchStartX = 0;
    this.touchStartY = 0;
    this.touchStartTime = 0;
    this.isPointerDown = false;
    this.minSwipeDistance = 30; // pixels

    this.bindEvents();
  }

  bindEvents() {
    // Keyboard Input
    window.addEventListener('keydown', (e) => {
      // Prevent scrolling on arrow keys and space
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Space'].includes(e.key)) {
        e.preventDefault();
      }

      switch (e.code) {
        case 'KeyA':
        case 'ArrowLeft':
          if (this.callbacks.onMoveLeft) this.callbacks.onMoveLeft();
          break;

        case 'KeyD':
        case 'ArrowRight':
          if (this.callbacks.onMoveRight) this.callbacks.onMoveRight();
          break;

        case 'KeyW':
        case 'ArrowUp':
        case 'Space':
          if (this.callbacks.onJump) this.callbacks.onJump();
          break;

        case 'KeyS':
        case 'ArrowDown':
          if (this.callbacks.onSlide) this.callbacks.onSlide();
          break;

        case 'Escape':
        case 'KeyP':
          if (this.callbacks.onPauseToggle) this.callbacks.onPauseToggle();
          break;
      }
    });

    // Touch Events for Mobile / Tablet
    window.addEventListener('touchstart', (e) => {
      if (e.touches.length > 0) {
        this.touchStartX = e.touches[0].clientX;
        this.touchStartY = e.touches[0].clientY;
        this.touchStartTime = performance.now();
      }
    }, { passive: true });

    window.addEventListener('touchend', (e) => {
      if (e.changedTouches.length > 0) {
        const deltaX = e.changedTouches[0].clientX - this.touchStartX;
        const deltaY = e.changedTouches[0].clientY - this.touchStartY;
        this.handleSwipe(deltaX, deltaY);
      }
    }, { passive: true });

    // Mouse Drag Swipes
    window.addEventListener('mousedown', (e) => {
      // Ignore clicks on UI buttons
      if (e.target.closest('button, .menu-card, input')) return;
      this.isPointerDown = true;
      this.touchStartX = e.clientX;
      this.touchStartY = e.clientY;
    });

    window.addEventListener('mouseup', (e) => {
      if (!this.isPointerDown) return;
      this.isPointerDown = false;
      const deltaX = e.clientX - this.touchStartX;
      const deltaY = e.clientY - this.touchStartY;
      this.handleSwipe(deltaX, deltaY);
    });
  }

  handleSwipe(deltaX, deltaY) {
    const absX = Math.abs(deltaX);
    const absY = Math.abs(deltaY);

    if (Math.max(absX, absY) < this.minSwipeDistance) return;

    if (absX > absY) {
      // Horizontal swipe
      if (deltaX < 0) {
        if (this.callbacks.onMoveLeft) this.callbacks.onMoveLeft();
      } else {
        if (this.callbacks.onMoveRight) this.callbacks.onMoveRight();
      }
    } else {
      // Vertical swipe
      if (deltaY < 0) {
        if (this.callbacks.onJump) this.callbacks.onJump();
      } else {
        if (this.callbacks.onSlide) this.callbacks.onSlide();
      }
    }
  }
}
