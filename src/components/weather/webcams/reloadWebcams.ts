// reloadWebcams.ts
// Pull to refresh reloads the pictures of the cameras on screen. On its own,
// apart from Webcams.tsx, so pages can call it without loading the cameras'
// code before a Cams tab opens.

export const RELOAD_EVENT = 'webcams-reload';

/** Reload the pictures of the cameras on screen (pull to refresh) */
export const reloadWebcams = () =>
  window.dispatchEvent(new Event(RELOAD_EVENT));

export default reloadWebcams;
