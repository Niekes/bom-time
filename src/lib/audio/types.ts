/** Anything that can push frames to subscribers. */
export interface FrameSource<T> {
  subscribe: (listener: (frame: T) => void) => () => void;
}
