/** A photo lies under a frame. It can be moved and enlarged, and always fills the frame. */
export interface Size {
  w: number;
  h: number;
}

/** The photo as small as it may get: it just fills the frame. */
export function cover(photo: Size, frame: Size): Size {
  const k = Math.max(frame.w / photo.w, frame.h / photo.h);
  return { w: photo.w * k, h: photo.h * k };
}

/** How far the middle of the photo may be pushed at this zoom, each way. */
export const slack = (full: Size, frame: Size, zoom: number) => ({ x: Math.max(0, (full.w * zoom - frame.w) / 2), y: Math.max(0, (full.h * zoom - frame.h) / 2) });

/** What shows in the frame, in shares of the photo's width and height. `x` and `y`: how far its middle was pushed. */
export function cut(photo: Size, frame: Size, zoom: number, x: number, y: number) {
  const full = cover(photo, frame);
  const [w, h] = [Math.min(1, frame.w / (full.w * zoom)), Math.min(1, frame.h / (full.h * zoom))];
  const keep = (v: number, size: number) => Math.min(1 - size, Math.max(0, v));
  return { x: keep((1 - w) / 2 - x / (full.w * zoom), w), y: keep((1 - h) / 2 - y / (full.h * zoom), h), w, h };
}
