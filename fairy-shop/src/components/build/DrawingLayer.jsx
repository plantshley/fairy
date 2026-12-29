import { useCallback, useMemo } from 'react';
import { Group, Layer, Line, Rect } from 'react-konva';
import { inkBounds, lineStretch } from '../../utils/drawings';

// The box around a drawing comes from the Rect below. Without this, erased areas
// would make the selection box and the exported picture bigger.
const NO_BOUNDS = { x: 0, y: 0, width: 0, height: 0 };
const leaveOutOfBounds = (node) => {
  if (node) node.getClientRect = () => NO_BOUNDS;
};

// One drawing, in a layer of its own so its eraser strokes only cut its lines.
export const DrawingLayer = ({ drawing, onNode, onDragEnd, onTransformEnd }) => {
  const { groupId, lines } = drawing;
  const bounds = useMemo(() => inkBounds(lines), [lines]);
  const handleRef = useCallback((node) => onNode(groupId, node), [onNode, groupId]);

  // Resizing would widen lines more in one direction than the other. Until it's
  // done and the points change, draw them at the even size they'll end up with.
  const keepLinesEven = (e) => {
    const group = e.currentTarget;
    const thicken = lineStretch(group.getTransform().getMatrix()) * group.getStage().scaleX();
    group.find('Line').forEach((node, i) => node.setAttrs({ strokeScaleEnabled: false, strokeWidth: lines[i].size * thicken }));
  };

  const finishTransform = (e) => {
    const group = e.currentTarget;
    const matrix = [...group.getTransform().getMatrix()];
    group.find('Line').forEach((node, i) => node.setAttrs({ strokeScaleEnabled: true, strokeWidth: lines[i].size }));
    group.setAttrs({ x: 0, y: 0, scaleX: 1, scaleY: 1, rotation: 0, skewX: 0, skewY: 0 });
    onTransformEnd(matrix);
  };

  return (
    <Layer listening={false}>
      <Group ref={handleRef} onDragEnd={onDragEnd} onTransform={keepLinesEven} onTransformEnd={finishTransform}>
        {bounds && <Rect {...bounds} />}
        {lines.map((line, i) => (
          <Line
            key={i}
            ref={leaveOutOfBounds}
            points={line.points}
            stroke={line.color}
            strokeWidth={line.size}
            tension={0.5}
            lineCap="round"
            lineJoin="round"
            globalCompositeOperation={line.eraser ? 'destination-out' : 'source-over'}
          />
        ))}
      </Group>
    </Layer>
  );
};
