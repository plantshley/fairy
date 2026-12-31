import { useEffect } from 'react';
import { Layer, Transformer } from 'react-konva';
import { fitHandles } from '../../utils/fitHandles';

const MIN_SIDE = 12; // Smallest size someone can shrink something to, in screen pixels.

// Something already smaller than the limit can still turn and grow. From a corner,
// only the longer side is limited, so a thin line can still be made shorter.
const isTooSmall = (oldBox, newBox, anchor) => {
  const below = (limit, oldSize, newSize) => newSize < Math.min(limit, oldSize - 0.01);
  if (anchor.startsWith('middle')) return below(MIN_SIDE, oldBox.width, newBox.width);
  if (anchor.endsWith('center')) return below(MIN_SIDE, oldBox.height, newBox.height);
  return Math.min(newBox.width, newBox.height) <= 0
    || below(MIN_SIDE, Math.max(oldBox.width, oldBox.height), Math.max(newBox.width, newBox.height));
};

// The resize and turn handles, in a layer above all the art so nothing covers them.
// Something locked only gets a dashed outline.
export const SelectionHandles = ({ transformerRef, selectedId, locked, getNode, theme }) => {
  // After every render: zooming, new layers, and edits all change what the box fits.
  useEffect(() => {
    const transformer = transformerRef.current;
    if (!transformer) return;
    const node = getNode(selectedId);
    if (transformer.nodes()[0] !== node) transformer.nodes(node ? [node] : []);
    fitHandles(transformer);
  });

  return (
    <Layer>
      {selectedId && (
        <Transformer
          ref={transformerRef}
          borderStroke={theme?.colors?.accentPrimary || '#ff9dda'}
          anchorStroke={theme?.colors?.accentPrimary || '#ff9dda'}
          anchorFill={theme?.colors?.accentSecondary || '#c5a3ff'}
          borderStrokeWidth={2}
          borderDash={locked ? [6, 5] : []}
          resizeEnabled={!locked}
          rotateEnabled={!locked}
          anchorSize={14}
          anchorCornerRadius={2}
          boundBoxFunc={(oldBox, newBox) => (isTooSmall(oldBox, newBox, transformerRef.current?.getActiveAnchor() ?? '') ? oldBox : newBox)}
        />
      )}
    </Layer>
  );
};
