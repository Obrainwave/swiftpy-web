import { JSDOM } from "jsdom";

let initialized = false;

export function ensureDomEnvironment(): void {
  if (initialized) return;
  initialized = true;

  const dom = new JSDOM("<!doctype html><html><body></body></html>", {
    url: "https://swiftpy.net/admin/docs/contents",
  });

  const win = dom.window;

  const assignGlobal = (key: string, value: unknown) => {
    Object.defineProperty(globalThis, key, {
      configurable: true,
      writable: true,
      value,
    });
  };

  assignGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  assignGlobal("window", win);
  assignGlobal("document", win.document);
  assignGlobal("DOMParser", win.DOMParser);
  assignGlobal("Node", win.Node);
  assignGlobal("Element", win.Element);
  assignGlobal("HTMLElement", win.HTMLElement);
  assignGlobal("HTMLInputElement", win.HTMLInputElement);
  assignGlobal("HTMLSelectElement", win.HTMLSelectElement);
  assignGlobal("HTMLButtonElement", win.HTMLButtonElement);
  assignGlobal("HTMLDivElement", win.HTMLDivElement);
  assignGlobal("HTMLPreElement", win.HTMLPreElement);
  assignGlobal("Event", win.Event);
  assignGlobal("MouseEvent", win.MouseEvent);
  assignGlobal("KeyboardEvent", win.KeyboardEvent);
  assignGlobal("MutationObserver", win.MutationObserver);
  assignGlobal("getComputedStyle", win.getComputedStyle.bind(win));
  const raf = (cb: FrameRequestCallback) => setTimeout(() => cb(Date.now()), 0);
  const caf = (id: ReturnType<typeof setTimeout>) => clearTimeout(id);
  assignGlobal("requestAnimationFrame", raf);
  assignGlobal("cancelAnimationFrame", caf);
  if (!win.requestAnimationFrame) {
    win.requestAnimationFrame = raf as unknown as typeof win.requestAnimationFrame;
  }
  if (!win.cancelAnimationFrame) {
    win.cancelAnimationFrame = caf as unknown as typeof win.cancelAnimationFrame;
  }
  if (typeof globalThis.navigator === "undefined") {
    assignGlobal("navigator", win.navigator);
  }

  // ProseMirror checks client rects / scrollIntoView during layout and focus calls
  if (!win.HTMLElement.prototype.scrollIntoView) {
    win.HTMLElement.prototype.scrollIntoView = () => {};
  }
  if (!win.Range.prototype.getClientRects) {
    win.Range.prototype.getClientRects = () =>
      ({ length: 0, item: () => null, [Symbol.iterator]: [][Symbol.iterator] }) as unknown as DOMRectList;
  }
  if (!win.Range.prototype.getBoundingClientRect) {
    win.Range.prototype.getBoundingClientRect = () =>
      ({
        top: 0,
        left: 0,
        bottom: 0,
        right: 0,
        width: 0,
        height: 0,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect;
  }
  if (!win.document.elementFromPoint) {
    win.document.elementFromPoint = () => null;
  }
}
