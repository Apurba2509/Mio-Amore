/**
 * Lets Node run the browser build of Firebase, which talks to the server the
 * same way phones do (WebChannel). Node's own build uses gRPC, which on this
 * setup sometimes misreads a message and then goes silent for a minute.
 * Loaded before every cloud test with `--import ./tests/browser.ts`.
 */
import { registerHooks } from 'node:module';

const browser = ['browser', 'import', 'module', 'default'];
/** Older versions of Node hand over a Set here and want one back (22.17 does), newer ones an array, as their types say (22.24). */
const alike = (theirs: unknown) => (Array.isArray(theirs) ? browser : new Set(browser)) as string[];
registerHooks({
  resolve: (name, context, next) => (/^@?firebase(\/|$)/.test(name) ? next(name, { ...context, conditions: alike(context.conditions) }) : next(name, context)),
});

type Handler = ((e?: unknown) => void) | null;

/** Just enough XMLHttpRequest for WebChannel, on top of fetch, with streaming. */
class Xhr {
  readyState = 0;
  status = 0;
  statusText = '';
  responseText = '';
  response: unknown = '';
  responseType = '';
  timeout = 0;
  withCredentials = false;
  onreadystatechange: Handler = null;
  onload: Handler = null;
  onerror: Handler = null;
  ontimeout: Handler = null;
  onabort: Handler = null;
  onprogress: Handler = null;
  onloadend: Handler = null;
  upload = {};
  private method = 'GET';
  private url = '';
  private headers: Record<string, string> = {};
  private stop = new AbortController();
  private got = new Headers();
  open(method: string, url: string) {
    this.method = method;
    this.url = url;
    this.move(1);
  }
  setRequestHeader(k: string, v: string) {
    this.headers[k] = v;
  }
  getResponseHeader(k: string) {
    return this.got.get(k);
  }
  getAllResponseHeaders() {
    return [...this.got].map(([k, v]) => `${k}: ${v}`).join('\r\n');
  }
  abort() {
    this.stop.abort();
  }
  addEventListener() {}
  removeEventListener() {}
  private move(s: number) {
    this.readyState = s;
    this.onreadystatechange?.({ target: this });
  }
  send(body?: string) {
    void (async () => {
      try {
        const r = await fetch(this.url, { method: this.method, headers: this.headers, body: body || undefined, signal: this.stop.signal });
        this.status = r.status;
        this.got = r.headers;
        this.move(2);
        const dec = new TextDecoder();
        for await (const part of r.body ?? []) {
          this.responseText += dec.decode(part as Uint8Array, { stream: true });
          this.response = this.responseText;
          this.move(3);
        }
        this.move(4);
        this.onload?.({ target: this });
      } catch {
        this.status = 0;
        this.move(4);
        if (!this.stop.signal.aborted) this.onerror?.({ target: this });
      }
      this.onloadend?.({ target: this });
    })();
  }
}
Object.assign(globalThis, { XMLHttpRequest: Xhr, self: globalThis });
