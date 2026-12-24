export interface ModalInstance {
  readonly id: string;
  readonly element: HTMLElement;
  /** Optional lifecycle hook invoked when pushed or restored to top of stack. */
  onOpen?: () => void;
  /** MUST unsubscribe all EventBus/DOM listeners owned by this modal. */
  onClose?: () => void;
  /** Optional backdrop tap behavior; defaults to true. */
  dismissOnBackdrop?: boolean;
}

export interface ModalManagerHooks {
  onCameraPauseChange?: (paused: boolean) => void;
  onAudioDuckChange?: (ducked: boolean) => void;
}

/**
 * Single stack controller for all HTML/CSS overlay modals inside #modal-root.
 * Synchronizes #modal-root pointer-events, Camera pause, and AudioManager ducking.
 */
export class ModalManager {
  private readonly modalRoot: HTMLElement;
  private readonly stack: ModalInstance[] = [];
  private hooks: ModalManagerHooks;

  constructor(modalRoot: HTMLElement, hooks: ModalManagerHooks = {}) {
    this.modalRoot = modalRoot;
    this.hooks = hooks;
    this.syncEnvironment();
  }

  public setHooks(hooks: ModalManagerHooks): void {
    this.hooks = { ...this.hooks, ...hooks };
    this.syncEnvironment();
  }

  public isOpen(): boolean {
    return this.stack.length > 0;
  }

  public getActive(): ModalInstance | null {
    return this.stack.length > 0 ? this.stack[this.stack.length - 1] : null;
  }

  public push(modal: ModalInstance): void {
    // Prevent accidental double-push on rapid double-taps
    if (this.stack.some((m) => m.id === modal.id)) {
      return;
    }
    const wrapper = this.wrapModal(modal);
    // Keep only top modal interactive/visible while preserving stack underneath
    for (const child of Array.from(this.modalRoot.children)) {
      if (child instanceof HTMLElement) {
        child.hidden = true;
      }
    }
    this.modalRoot.appendChild(wrapper);
    this.stack.push(modal);
    this.syncEnvironment();
    modal.onOpen?.();
  }

  public pop(): ModalInstance | null {
    const top = this.stack.pop() ?? null;
    if (!top) {
      this.syncEnvironment();
      return null;
    }
    this.teardownModal(top);
    const next = this.getActive();
    if (next) {
      const nextWrapper = this.modalRoot.querySelector<HTMLElement>(
        `[data-modal-id="${CSS.escape(next.id)}"]`,
      );
      if (nextWrapper) {
        nextWrapper.hidden = false;
      }
    }
    this.syncEnvironment();
    return top;
  }

  public replace(modal: ModalInstance): void {
    const prev = this.stack.pop();
    if (prev) {
      this.teardownModal(prev);
    }
    this.push(modal);
  }

  public closeAll(): void {
    while (this.stack.length > 0) {
      const modal = this.stack.pop();
      if (modal) {
        this.teardownModal(modal);
      }
    }
    this.syncEnvironment();
  }

  private wrapModal(modal: ModalInstance): HTMLElement {
    const backdrop = document.createElement("div");
    backdrop.className = "modal-backdrop";
    backdrop.dataset.modalId = modal.id;
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");
    const openedAtMs = performance.now();
    let hasReceivedPointerDown = false;

    const onCapturePointerDown = () => {
      hasReceivedPointerDown = true;
    };
    const onCaptureClick = (event: MouseEvent) => {
      // Allow keyboard activation (detail === 0), otherwise block ghost clicks
      // from a tap that started on the canvas before this modal existed (e.g. MENU -> corner X).
      if (event.detail > 0 && !hasReceivedPointerDown) {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        return;
      }
      if (event.detail > 0 && performance.now() - openedAtMs < 60 && !hasReceivedPointerDown) {
        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
      }
    };
    const onBackdropClick = (event: PointerEvent) => {
      event.stopPropagation();
      // Ignore same-gesture backdrop taps while opening
      if (performance.now() - openedAtMs < 140) return;
      if (event.target === backdrop && modal.dismissOnBackdrop !== false) {
        this.pop();
      }
    };
    const onStopClick = (event: MouseEvent) => {
      event.stopPropagation();
    };
    backdrop.addEventListener("pointerdown", onCapturePointerDown, true);
    backdrop.addEventListener("click", onCaptureClick, true);
    backdrop.addEventListener("pointerdown", onBackdropClick);
    backdrop.addEventListener("click", onStopClick);
    (backdrop as HTMLElement & { __cleanup?: () => void }).__cleanup = () => {
      backdrop.removeEventListener("pointerdown", onCapturePointerDown, true);
      backdrop.removeEventListener("click", onCaptureClick, true);
      backdrop.removeEventListener("pointerdown", onBackdropClick);
      backdrop.removeEventListener("click", onStopClick);
    };

    backdrop.appendChild(modal.element);
    return backdrop;
  }

  private teardownModal(modal: ModalInstance): void {
    const wrapper = this.modalRoot.querySelector<HTMLElement>(
      `[data-modal-id="${CSS.escape(modal.id)}"]`,
    );
    if (wrapper) {
      const cleanup = (wrapper as HTMLElement & { __cleanup?: () => void }).__cleanup;
      cleanup?.();
      wrapper.remove();
    }
    modal.onClose?.();
  }

  private syncEnvironment(): void {
    const open = this.stack.length > 0;
    this.modalRoot.classList.toggle("is-open", open);
    this.modalRoot.style.pointerEvents = open ? "auto" : "none";
    this.hooks.onCameraPauseChange?.(open);
    this.hooks.onAudioDuckChange?.(open);
  }
}
