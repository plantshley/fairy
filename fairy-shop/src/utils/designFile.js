// Save files: a design that someone can download, then upload to keep editing.
import { getAssetPath } from './assetPath';
import { designToJson } from './designStorage';
import { convertDesign } from './drawings';

const APP = 'kirametki designer';
export const MAX_NAME_LENGTH = 60;

/** A design's name as a file name, without its ending. */
export const fileNameFor = (name) => (name ?? '')
  .replace(/[\\/:*?"<>|\p{Cc}]/gu, '') // Not allowed in file names.
  .replace(/^[\s.]+|[\s.]+$/g, '') || 'my-creature';

export const designToFile = (design) => new Blob(
  [`{"app":"${APP}","design":${designToJson({ ...design, history: [], redoHistory: [] })}}`],
  { type: 'application/json' },
);

const fail = () => { throw new Error('Not a save file'); };
const number = (value, fallback) => {
  if (value === undefined || value === null) return fallback ?? fail();
  return Number.isFinite(value) ? value : fail();
};
// Parts and bodies can only be recolored with six-digit colors.
const color = (value, fallback) => (typeof value === 'string' && value.match(/^#[0-9a-f]{6}/i)?.[0]) || fallback;
const text = (value) => (typeof value === 'string' ? value : fail());
const optionalText = (value) => (value === undefined || value === null ? undefined : text(value));
// Art always comes from this site. The start of the path is different on a test site.
const artPath = (path) => {
  const name = typeof path === 'string' && path.match(/\/build-svgs\/([\w.-]+\.svg)$/)?.[1];
  return name ? getAssetPath(`/build-svgs/${name}`) : fail();
};
const list = (value) => (Array.isArray(value) ? value : fail());

const checkPart = (part) => ({
  ...part,
  id: text(part.id),
  type: text(part.type),
  svgPath: artPath(part.svgPath),
  x: number(part.x),
  y: number(part.y),
  width: number(part.width),
  height: number(part.height),
  rotation: number(part.rotation, 0),
  scaleX: number(part.scaleX, 1),
  scaleY: number(part.scaleY, 1),
  zIndex: number(part.zIndex, 0),
  artScale: part.artScale && { x: number(part.artScale.x), y: number(part.artScale.y) },
  color: color(part.color, '#ffffff'),
  outlineColor: color(part.outlineColor, '#000000'),
});

const checkLine = (line) => ({
  ...line,
  points: list(line.points).map((value) => number(value)),
  size: number(line.size, 5),
  color: color(line.color, '#000000'),
  zIndex: number(line.zIndex, 0),
  groupId: optionalText(line.groupId),
  attachedTo: optionalText(line.attachedTo),
  strokeId: optionalText(line.strokeId),
});

const checkBody = (body) => ({
  ...body,
  id: text(body.id),
  svgPath: artPath(body.svgPath),
  color: color(body.color, '#ffffff'),
  outlineColor: color(body.outlineColor, undefined),
});

/**
 * Reads a save file's text. Throws if it isn't one, or if anything in it could
 * break the page.
 */
export const designFromFile = (text) => {
  const { app, design } = JSON.parse(text) ?? {};
  if (app !== APP || !design) fail();
  const { selectedBody, placedObjects, lines, bodySizeMultiplier, stageSize } = convertDesign({
    version: design.version,
    selectedBody: design.selectedBody,
    placedObjects: list(design.placedObjects),
    lines: list(design.lines),
    bodySizeMultiplier: design.bodySizeMultiplier,
    stageSize: design.stageSize,
  });
  return {
    selectedBody: selectedBody ? checkBody(selectedBody) : null,
    placedObjects: placedObjects.map(checkPart),
    lines: lines.map(checkLine),
    bodySizeMultiplier: bodySizeMultiplier ? number(bodySizeMultiplier) : null,
    name: typeof design.name === 'string' ? design.name.slice(0, MAX_NAME_LENGTH) : '',
    stageSize: stageSize?.width > 0 && stageSize?.height > 0 ? { width: stageSize.width, height: stageSize.height } : fail(),
  };
};
