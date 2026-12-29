const CORNERS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'];
const ROOMY_SIDE = 56; // Smaller boxes get their handles moved out to about this size.
const SIDE_HANDLE_ROOM = 44; // Shorter sides have no handle in the middle.

/** Fits the handles to what's selected. Call it after the selected node changes size. */
export const fitHandles = (transformer) => {
  if (!transformer) return;
  transformer.forceUpdate();
  const width = Math.abs(transformer.width());
  const height = Math.abs(transformer.height());
  const padding = Math.max(0, Math.min(18, (ROOMY_SIDE - Math.min(width, height)) / 2));
  const anchors = [
    ...CORNERS,
    ...(width >= SIDE_HANDLE_ROOM ? ['top-center', 'bottom-center'] : []),
    ...(height >= SIDE_HANDLE_ROOM ? ['middle-left', 'middle-right'] : []),
  ];
  if (transformer.padding() !== padding) transformer.padding(padding);
  if (transformer.enabledAnchors().join() !== anchors.join()) transformer.enabledAnchors(anchors);
};
