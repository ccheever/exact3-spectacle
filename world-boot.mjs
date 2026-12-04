// Connects Exact3 Spectacle WASM (./world/host.mjs) to the compiled
// Exact Contract UI (exactSurface("world") + postMessage(cmd, "world")).
import { attachWorldBridge } from './world-bridge.mjs';

const SAY = 'spectacle.say';

export function createHostMount(openFn) {
  return (canvas, options = {}) => {
    const state = {};
    let game = null;
    let closed = false;
    let seq = 0;

    const onWheel = (ev) => {
      if (!game || closed) return;
      ev.preventDefault();
      const step = Math.max(-4, Math.min(4, Math.round(ev.deltaY / 45)));
      if (step !== 0) {
        game.send(SAY, `zoom ${step}`);
      }
    };
    canvas?.addEventListener?.('wheel', onWheel, { passive: false });

    const ready = Promise.resolve(
      openFn(canvas, {
        keyTarget: globalThis.document.body,
        onPublish(key, value) {
          if (closed) return;
          if (value === null) delete state[key];
          else state[key] = value;
          options.onRecord?.({ ...state }, ++seq);
        },
        onError: options.onError,
      }),
    ).then((opened) => {
      if (closed) {
        opened?.close?.();
        return false;
      }
      game = opened;
      return true;
    });

    return {
      ready,
      post(text) {
        if (closed || !game) return false;
        game.send(SAY, String(text));
        return true;
      },
      close() {
        closed = true;
        canvas?.removeEventListener?.('wheel', onWheel);
        game?.close?.();
      },
    };
  };
}

if (typeof globalThis.document === 'object') {
  attachWorldBridge({
    name: 'world',
    mount(canvas, options) {
      let inner = null;
      let closed = false;
      const ready = import('./world/host.mjs')
        .then(({ open }) => {
          if (closed) return false;
          inner = createHostMount(open)(canvas, options);
          return inner.ready;
        })
        .catch((err) => {
          if (!closed) options.onError?.(err);
          return false;
        });
      return {
        ready,
        post: (text) => inner?.post(text) ?? false,
        close() {
          closed = true;
          inner?.close();
        },
      };
    },
  });
}
