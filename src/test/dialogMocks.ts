/**
 * jsdom doesn't implement modal dialogs. These stand-ins cover what the app relies on:
 * `showModal()` opens the dialog and `close()` closes it and fires `close`. Focus
 * trapping and the inert backdrop are browser behavior and aren't simulated.
 */
export function mockDialogs(): void {
  Object.assign(HTMLDialogElement.prototype, {
    showModal(this: HTMLDialogElement) {
      this.open = true;
    },
    close(this: HTMLDialogElement) {
      if (this.open) {
        this.open = false;
        this.dispatchEvent(new Event('close'));
      }
    },
  });
}
