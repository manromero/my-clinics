import { beforeEach } from "vitest";

// jsdom lacks the modal methods. Keep focus simulation local to Dialog tests.
export function mockDialog(onShow?: () => void) {
  beforeEach(() => {
    const prototype = HTMLDialogElement.prototype;
    const methods = {
      showModal(this: HTMLDialogElement) {
        this.open = true;
        onShow?.();
      },
      close(this: HTMLDialogElement) {
        this.open = false;
      },
    };
    const originals = Object.keys(methods).map((name) => ({
      name,
      descriptor: Object.getOwnPropertyDescriptor(prototype, name),
    }));
    Object.assign(prototype, methods);
    return () => {
      for (const { name, descriptor } of originals) {
        if (descriptor) Object.defineProperty(prototype, name, descriptor);
        else Reflect.deleteProperty(prototype, name);
      }
    };
  });
}
