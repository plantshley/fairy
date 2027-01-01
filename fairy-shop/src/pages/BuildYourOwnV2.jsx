import { AnimatePresence, motion } from 'framer-motion';
import { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { Stage, Layer, Image as KonvaImage, Rect, Text, Group, Circle, Shape } from 'react-konva';
import { flushSync } from 'react-dom';
import useImage from 'use-image';
import { Sparkle } from '../components/Sparkle';
import { TextReveal } from '../components/TextReveal';
import { EASE_SOFT } from '../utils/pageTransition';
import { ColorPicker } from '../components/ColorPicker';
import { getAssetPath } from '../utils/assetPath';
import { trackEvent } from '../utils/analytics';
import { smoothDrawingStroke } from '../utils/drawingSmoothing';
import {
  DESIGN_VERSION, convertDesign, dropMissedErasers, duplicateDrawing, eraserCopies, flipDrawing,
  groupDrawings, inkBounds, isDrawingLocked, lockDrawing, plainColor, recolorDrawing, removeDrawing, transformDrawing,
} from '../utils/drawings';
import { BODY, moveInStack, restack, stackOrder, topZIndex } from '../utils/stacking';
import { itemsAt, itemsOverlap, strokeLines, targetCovers, visibleColors } from '../utils/canvasItems';
import { fitHandles } from '../utils/fitHandles';
import { loadOutline, outlineScale, paintPart } from '../utils/steadyOutline';
import { DrawingLayer } from '../components/build/DrawingLayer';
import { SelectionHandles } from '../components/build/SelectionHandles';
import { NavBar } from '../components/pixel/PixelKit';

// Mobile bottom sheet components
import { MobileBottomSheet } from '../components/mobile/MobileBottomSheet';
import { MobileTabNavigation } from '../components/mobile/MobileTabNavigation';
import { MobileQuickActions } from '../components/mobile/MobileQuickActions';
import { BodyTypeTabContent } from '../components/mobile/BodyTypeTabContent';
import { FaceTabContent } from '../components/mobile/FaceTabContent';
import { FACE_COLLAPSED, FACE_SECTIONS } from '../utils/faceSections';
import { BodyPartsTabContent } from '../components/mobile/BodyPartsTabContent';
import { ColorsTabContent } from '../components/mobile/ColorsTabContent';
import { EditTabContent } from '../components/mobile/EditTabContent';
import { ExportOptions } from '../components/ExportOptions';
import { GlowText } from '../components/GlowText';
import { useThemedDialog } from '../hooks/useThemedDialog';
import { PanelHeading } from '../components/PanelHeading';
import { ContestEntryModal } from '../components/ContestEntryModal';
import { CONTEST_ENABLED } from '../contestConfig';
import { IMAGE_MAX_EDGE, bodyShapeForBuilderId } from '../customsConfig';
import { fetchOpenContest, lastKnownContest } from '../utils/customsApi';
import { designSignature } from '../utils/designSignature';
import { resizeDesign } from '../utils/resizeDesign';
import { themeEmoji } from '../utils/themeEmoji';
import { forgetDesign, loadDesign, setAsideDesign, storeDesign } from '../utils/designStorage';
import { designFromFile, designToFile, fileNameFor } from '../utils/designFile';
import { cameFromForm, savedBuilderState, setPendingDesign } from '../utils/customsHandoff';
import { canvasToBlob } from '../utils/shrinkImage';

// Body types with SVG files (using versions with "2" in filename for canvas).
// wide: the button fills the last row of the panel.
const bodyTypes = [
  { id: 'kirarin', name: 'Kirarin', emoji: '🦄', svgPath: getAssetPath('/build-svgs/body-kirarin.svg') },
  { id: 'frootie', name: 'Toodie Frootie', emoji: '🍋', svgPath: getAssetPath('/build-svgs/body-frootie.svg') },
  { id: 'sylph', name: 'Sylph', emoji: '🦢', svgPath: getAssetPath('/build-svgs/body-sylph.svg') },
  { id: 'griffon', name: 'Griffon', emoji: '🦉', svgPath: getAssetPath('/build-svgs/body-griffon.svg') },
  { id: 'harpy', name: 'Harpy', emoji: '🦇', svgPath: getAssetPath('/build-svgs/body-harpy.svg') },
  { id: 'lovely', name: 'Lovely', emoji: '💖', svgPath: getAssetPath('/build-svgs/body-lovely.svg') },
  { id: 'imp', name: 'Imp', emoji: '🐾', svgPath: getAssetPath('/build-svgs/body-imp.svg') },
  { id: 'tenshi-point', name: 'Tenshi (pointy)', emoji: '🪽', svgPath: getAssetPath('/build-svgs/body-tenshi-point.svg') },
  { id: 'tenshi-round', name: 'Tenshi (round)', emoji: '😇', svgPath: getAssetPath('/build-svgs/body-tenshi-round.svg') },
  { id: 'kirapillar', name: 'Kirapillar', emoji: '🐛', svgPath: getAssetPath('/build-svgs/body-kirapillar.svg'), wide: true },
];

// Parts to add (preview uses v1, canvas uses white2)
const parts = {
  eyes: [
    { id: 'eyes_2', name: 'Eyes 1', previewPath: getAssetPath('/build-svgs/eyes_2.svg'), canvasPath: getAssetPath('/build-svgs/eyes_2.svg') },
    { id: 'eyes_3', name: 'Eyes 2', previewPath: getAssetPath('/build-svgs/eyes_3.svg'), canvasPath: getAssetPath('/build-svgs/eyes_3.svg') },
    { id: 'eyes_4', name: 'Eyes 3', previewPath: getAssetPath('/build-svgs/eyes_4.svg'), canvasPath: getAssetPath('/build-svgs/eyes_4.svg') },
    { id: 'eyes_5', name: 'Eyes 4', previewPath: getAssetPath('/build-svgs/eyes_5.svg'), canvasPath: getAssetPath('/build-svgs/eyes_5.svg') },
    { id: 'eyes_6', name: 'Eyes 5', previewPath: getAssetPath('/build-svgs/eyes_6.svg'), canvasPath: getAssetPath('/build-svgs/eyes_6.svg') },
    { id: 'eyes_7', name: 'Eyes 6', previewPath: getAssetPath('/build-svgs/eyes_7.svg'), canvasPath: getAssetPath('/build-svgs/eyes_7.svg') },
    { id: 'eyes_8', name: 'Eyes 7', previewPath: getAssetPath('/build-svgs/eyes_8.svg'), canvasPath: getAssetPath('/build-svgs/eyes_8.svg') },
    { id: 'eyes_9', name: 'Eyes 8', previewPath: getAssetPath('/build-svgs/eyes_9.svg'), canvasPath: getAssetPath('/build-svgs/eyes_9.svg') },
    { id: 'eyes_10', name: 'Eyes 9', previewPath: getAssetPath('/build-svgs/eyes_10.svg'), canvasPath: getAssetPath('/build-svgs/eyes_10.svg') },
    { id: 'eyes_11', name: 'Eyes 10', previewPath: getAssetPath('/build-svgs/eyes_11.svg'), canvasPath: getAssetPath('/build-svgs/eyes_11.svg') },
    { id: 'eyes_12', name: 'Eyes 11', previewPath: getAssetPath('/build-svgs/eyes_12.svg'), canvasPath: getAssetPath('/build-svgs/eyes_12.svg') },
    { id: 'eyes_13', name: 'Eyes 12', previewPath: getAssetPath('/build-svgs/eyes_13.svg'), canvasPath: getAssetPath('/build-svgs/eyes_13.svg') },
    { id: 'eyes_14', name: 'Eyes 13', previewPath: getAssetPath('/build-svgs/eyes_14.svg'), canvasPath: getAssetPath('/build-svgs/eyes_14.svg') },
    { id: 'eyes_15', name: 'Eyes 14', previewPath: getAssetPath('/build-svgs/eyes_15.svg'), canvasPath: getAssetPath('/build-svgs/eyes_15.svg') },
    { id: 'eyes_16', name: 'Eyes 15', previewPath: getAssetPath('/build-svgs/eyes_16.svg'), canvasPath: getAssetPath('/build-svgs/eyes_16.svg') },
    { id: 'eyes_17', name: 'Eyes 16', previewPath: getAssetPath('/build-svgs/eyes_17.svg'), canvasPath: getAssetPath('/build-svgs/eyes_17.svg') },
    { id: 'facial_32', name: 'Face 29', previewPath: getAssetPath('/build-svgs/facial_32.svg'), canvasPath: getAssetPath('/build-svgs/facial_32.svg') },
    { id: 'facial_33', name: 'Face 30', previewPath: getAssetPath('/build-svgs/facial_33.svg'), canvasPath: getAssetPath('/build-svgs/facial_33.svg') },
    { id: 'facial_34', name: 'Face 31', previewPath: getAssetPath('/build-svgs/facial_34.svg'), canvasPath: getAssetPath('/build-svgs/facial_34.svg') },
    { id: 'facial_35', name: 'Face 32', previewPath: getAssetPath('/build-svgs/facial_35.svg'), canvasPath: getAssetPath('/build-svgs/facial_35.svg') },
    { id: 'facial_36', name: 'Face 33', previewPath: getAssetPath('/build-svgs/facial_36.svg'), canvasPath: getAssetPath('/build-svgs/facial_36.svg') },
    { id: 'facial_37', name: 'Face 34', previewPath: getAssetPath('/build-svgs/facial_37.svg'), canvasPath: getAssetPath('/build-svgs/facial_37.svg') },
    { id: 'facial_38', name: 'Face 35', previewPath: getAssetPath('/build-svgs/facial_38.svg'), canvasPath: getAssetPath('/build-svgs/facial_38.svg') },
    { id: 'facial_39', name: 'Face 36', previewPath: getAssetPath('/build-svgs/facial_39.svg'), canvasPath: getAssetPath('/build-svgs/facial_39.svg') },
    { id: 'facial_40', name: 'Face 37', previewPath: getAssetPath('/build-svgs/facial_40.svg'), canvasPath: getAssetPath('/build-svgs/facial_40.svg') },
    { id: 'facial_41', name: 'Face 38', previewPath: getAssetPath('/build-svgs/facial_41.svg'), canvasPath: getAssetPath('/build-svgs/facial_41.svg') },
    { id: 'facial_42', name: 'Face 39', previewPath: getAssetPath('/build-svgs/facial_42.svg'), canvasPath: getAssetPath('/build-svgs/facial_42.svg') },
    { id: 'facial_43', name: 'Face 40', previewPath: getAssetPath('/build-svgs/facial_43.svg'), canvasPath: getAssetPath('/build-svgs/facial_43.svg') },
    { id: 'facial_44', name: 'Face 41', previewPath: getAssetPath('/build-svgs/facial_44.svg'), canvasPath: getAssetPath('/build-svgs/facial_44.svg') },
    { id: 'facial_45', name: 'Face 42', previewPath: getAssetPath('/build-svgs/facial_45.svg'), canvasPath: getAssetPath('/build-svgs/facial_45.svg') },
    { id: 'facial_46', name: 'Face 43', previewPath: getAssetPath('/build-svgs/facial_46.svg'), canvasPath: getAssetPath('/build-svgs/facial_46.svg') },
    { id: 'facial_47', name: 'Face 44', previewPath: getAssetPath('/build-svgs/facial_47.svg'), canvasPath: getAssetPath('/build-svgs/facial_47.svg') },
    { id: 'facial_48', name: 'Face 45', previewPath: getAssetPath('/build-svgs/facial_48.svg'), canvasPath: getAssetPath('/build-svgs/facial_48.svg') },
    { id: 'facial_49', name: 'Face 46', previewPath: getAssetPath('/build-svgs/facial_49.svg'), canvasPath: getAssetPath('/build-svgs/facial_49.svg') },
    { id: 'facial_50', name: 'Face 47', previewPath: getAssetPath('/build-svgs/facial_50.svg'), canvasPath: getAssetPath('/build-svgs/facial_50.svg') },
    { id: 'facial_51', name: 'Face 48', previewPath: getAssetPath('/build-svgs/facial_51.svg'), canvasPath: getAssetPath('/build-svgs/facial_51.svg') },
    { id: 'eyes-sad-left', name: 'Sad Eye (L)', previewPath: getAssetPath('/build-svgs/eyes-sad-left.svg'), canvasPath: getAssetPath('/build-svgs/eyes-sad-left.svg') },
    { id: 'eyes-sad-right', name: 'Sad Eye (R)', previewPath: getAssetPath('/build-svgs/eyes-sad-right.svg'), canvasPath: getAssetPath('/build-svgs/eyes-sad-right.svg') },
    { id: 'facial-x', name: 'X Eye', previewPath: getAssetPath('/build-svgs/facial-x.svg'), canvasPath: getAssetPath('/build-svgs/facial-x.svg') },
  ],
  noses: [
    { id: 'facial_16', name: 'Face 17', previewPath: getAssetPath('/build-svgs/facial_16.svg'), canvasPath: getAssetPath('/build-svgs/facial_16.svg') },
    { id: 'facial_17', name: 'Face 18', previewPath: getAssetPath('/build-svgs/facial_17.svg'), canvasPath: getAssetPath('/build-svgs/facial_17.svg') },
    { id: 'facial_21', name: 'Face 21', previewPath: getAssetPath('/build-svgs/facial_21.svg'), canvasPath: getAssetPath('/build-svgs/facial_21.svg') },
    { id: 'facial_25', name: 'Face 22', previewPath: getAssetPath('/build-svgs/facial_25.svg'), canvasPath: getAssetPath('/build-svgs/facial_25.svg') },
    { id: 'facial_26', name: 'Face 23', previewPath: getAssetPath('/build-svgs/facial_26.svg'), canvasPath: getAssetPath('/build-svgs/facial_26.svg') },
    { id: 'facial_27', name: 'Face 24', previewPath: getAssetPath('/build-svgs/facial_27.svg'), canvasPath: getAssetPath('/build-svgs/facial_27.svg') },
    { id: 'facial_28', name: 'Face 25', previewPath: getAssetPath('/build-svgs/facial_28.svg'), canvasPath: getAssetPath('/build-svgs/facial_28.svg') },
    { id: 'facial_29', name: 'Face 26', previewPath: getAssetPath('/build-svgs/facial_29.svg'), canvasPath: getAssetPath('/build-svgs/facial_29.svg') },
    { id: 'facial_30', name: 'Face 27', previewPath: getAssetPath('/build-svgs/facial_30.svg'), canvasPath: getAssetPath('/build-svgs/facial_30.svg') },
    { id: 'facial_31', name: 'Face 28', previewPath: getAssetPath('/build-svgs/facial_31.svg'), canvasPath: getAssetPath('/build-svgs/facial_31.svg') },
  ],
  mouths: [
    { id: 'facial-mouth', name: 'Mouth 1', previewPath: getAssetPath('/build-svgs/facial-mouth.svg'), canvasPath: getAssetPath('/build-svgs/facial-mouth.svg') },
    { id: 'facial-mouth2', name: 'Mouth 2', previewPath: getAssetPath('/build-svgs/facial-mouth2.svg'), canvasPath: getAssetPath('/build-svgs/facial-mouth2.svg') },
    { id: 'facial-mouth3', name: 'Mouth 3', previewPath: getAssetPath('/build-svgs/facial-mouth3.svg'), canvasPath: getAssetPath('/build-svgs/facial-mouth3.svg') },
    { id: 'facial_0', name: 'Face 1', previewPath: getAssetPath('/build-svgs/facial_0.svg'), canvasPath: getAssetPath('/build-svgs/facial_0.svg') },
    { id: 'facial_1', name: 'Face 2', previewPath: getAssetPath('/build-svgs/facial_1.svg'), canvasPath: getAssetPath('/build-svgs/facial_1.svg') },
    { id: 'facial_2', name: 'Face 3', previewPath: getAssetPath('/build-svgs/facial_2.svg'), canvasPath: getAssetPath('/build-svgs/facial_2.svg') },
    { id: 'facial_3', name: 'Face 4', previewPath: getAssetPath('/build-svgs/facial_3.svg'), canvasPath: getAssetPath('/build-svgs/facial_3.svg') },
    { id: 'facial_4', name: 'Face 5', previewPath: getAssetPath('/build-svgs/facial_4.svg'), canvasPath: getAssetPath('/build-svgs/facial_4.svg') },
    { id: 'facial_5', name: 'Face 6', previewPath: getAssetPath('/build-svgs/facial_5.svg'), canvasPath: getAssetPath('/build-svgs/facial_5.svg') },
    { id: 'facial_6', name: 'Face 7', previewPath: getAssetPath('/build-svgs/facial_6.svg'), canvasPath: getAssetPath('/build-svgs/facial_6.svg') },
    { id: 'facial_7', name: 'Face 8', previewPath: getAssetPath('/build-svgs/facial_7.svg'), canvasPath: getAssetPath('/build-svgs/facial_7.svg') },
    { id: 'facial_8', name: 'Face 9', previewPath: getAssetPath('/build-svgs/facial_8.svg'), canvasPath: getAssetPath('/build-svgs/facial_8.svg') },
    { id: 'facial_9', name: 'Face 10', previewPath: getAssetPath('/build-svgs/facial_9.svg'), canvasPath: getAssetPath('/build-svgs/facial_9.svg') },
    { id: 'facial_10', name: 'Face 11', previewPath: getAssetPath('/build-svgs/facial_10.svg'), canvasPath: getAssetPath('/build-svgs/facial_10.svg') },
    { id: 'facial_11', name: 'Face 12', previewPath: getAssetPath('/build-svgs/facial_11.svg'), canvasPath: getAssetPath('/build-svgs/facial_11.svg') },
    { id: 'facial_12', name: 'Face 13', previewPath: getAssetPath('/build-svgs/facial_12.svg'), canvasPath: getAssetPath('/build-svgs/facial_12.svg') },
    { id: 'facial_13', name: 'Face 14', previewPath: getAssetPath('/build-svgs/facial_13.svg'), canvasPath: getAssetPath('/build-svgs/facial_13.svg') },
    { id: 'facial_14', name: 'Face 15', previewPath: getAssetPath('/build-svgs/facial_14.svg'), canvasPath: getAssetPath('/build-svgs/facial_14.svg') },
    { id: 'facial_15', name: 'Face 16', previewPath: getAssetPath('/build-svgs/facial_15.svg'), canvasPath: getAssetPath('/build-svgs/facial_15.svg') },
    { id: 'facial_18', name: 'Face 19', previewPath: getAssetPath('/build-svgs/facial_18.svg'), canvasPath: getAssetPath('/build-svgs/facial_18.svg') },
    { id: 'facial-teeth', name: 'Sharp Teeth', previewPath: getAssetPath('/build-svgs/facial-teeth.svg'), canvasPath: getAssetPath('/build-svgs/facial-teeth.svg') },
  ],
  faceOther: [
    {
      id: 'acc-faceplate',
      name: 'Faceplate',
      previewPath: getAssetPath('/build-svgs/acc-faceplate.svg'),
      canvasPath: getAssetPath('/build-svgs/acc-faceplate.svg')
    },
    {
      id: 'acc-faceplate2',
      name: 'Faceplate 2',
      previewPath: getAssetPath('/build-svgs/acc-faceplate2.svg'),
      canvasPath: getAssetPath('/build-svgs/acc-faceplate2.svg')
    },
    {
      id: 'acc-faceplate3',
      name: 'Faceplate 3',
      previewPath: getAssetPath('/build-svgs/acc-faceplate3.svg'),
      canvasPath: getAssetPath('/build-svgs/acc-faceplate3.svg')
    },
    { id: 'acc-faceplate-scallop', name: 'Scalloped Faceplate', previewPath: getAssetPath('/build-svgs/acc-faceplate-scallop.svg'), canvasPath: getAssetPath('/build-svgs/acc-faceplate-scallop.svg') },
    { id: 'acc-faceplate-skull', name: 'Skull Faceplate', previewPath: getAssetPath('/build-svgs/acc-faceplate-skull.svg'), canvasPath: getAssetPath('/build-svgs/acc-faceplate-skull.svg') },
    { id: 'facial-whiskers', name: 'Whiskers', previewPath: getAssetPath('/build-svgs/facial-whiskers.svg'), canvasPath: getAssetPath('/build-svgs/facial-whiskers.svg') },
    { id: 'facial-blush', name: 'Blush Lines', previewPath: getAssetPath('/build-svgs/facial-blush.svg'), canvasPath: getAssetPath('/build-svgs/facial-blush.svg') },
    { id: 'facial-stitches', name: 'Stitches', previewPath: getAssetPath('/build-svgs/facial-stitches.svg'), canvasPath: getAssetPath('/build-svgs/facial-stitches.svg') },
    { id: 'facial_20', name: 'Face 20', previewPath: getAssetPath('/build-svgs/facial_20.svg'), canvasPath: getAssetPath('/build-svgs/facial_20.svg') },
  ],
  limbs: [
    {
      id: 'limbs-long',
      name: 'Long',
      previewPath: getAssetPath('/build-svgs/limbs-long.svg'),
      canvasPath: getAssetPath('/build-svgs/limbs-long.svg')
    },
    {
      id: 'limbs-long2',
      name: 'Long 2',
      previewPath: getAssetPath('/build-svgs/limbs-long2.svg'),
      canvasPath: getAssetPath('/build-svgs/limbs-long2.svg')
    },
    {
      id: 'limbs-med',
      name: 'Medium',
      previewPath: getAssetPath('/build-svgs/limbs-med.svg'),
      canvasPath: getAssetPath('/build-svgs/limbs-med.svg')
    },
    {
      id: 'limbs-short',
      name: 'Short',
      previewPath: getAssetPath('/build-svgs/limbs-short.svg'),
      canvasPath: getAssetPath('/build-svgs/limbs-short.svg')
    },
    // This used to be an accessory. Saved designs hold its path, so the file keeps its name.
    { id: 'limbs-short2', name: 'Short 2', previewPath: getAssetPath('/build-svgs/acc_25.svg'), canvasPath: getAssetPath('/build-svgs/acc_25.svg') },
    {
      id: 'limbs-long-toes',
      name: 'Long Toes',
      previewPath: getAssetPath('/build-svgs/limbs-long-toes.svg'),
      canvasPath: getAssetPath('/build-svgs/limbs-long-toes.svg')
    },
    {
      id: 'limbs-short-toes',
      name: 'Short Toes',
      previewPath: getAssetPath('/build-svgs/limbs-short-toes.svg'),
      canvasPath: getAssetPath('/build-svgs/limbs-short-toes.svg')
    },
    { id: 'limbs-hoof', name: 'Hoof', previewPath: getAssetPath('/build-svgs/limbs-hoof.svg'), canvasPath: getAssetPath('/build-svgs/limbs-hoof.svg') },
    { id: 'limbs-frill', name: 'Frilled', previewPath: getAssetPath('/build-svgs/limbs-frill.svg'), canvasPath: getAssetPath('/build-svgs/limbs-frill.svg') },
    { id: 'limbs-striped', name: 'Striped', previewPath: getAssetPath('/build-svgs/limbs-striped.svg'), canvasPath: getAssetPath('/build-svgs/limbs-striped.svg') },
  ],
  accessories: [
    { id: 'acc-sparkle', name: 'Sparkle', previewPath: getAssetPath('/build-svgs/acc-sparkle.svg'), canvasPath: getAssetPath('/build-svgs/acc-sparkle.svg') },
    { id: 'acc-heart', name: 'Heart', previewPath: getAssetPath('/build-svgs/acc-heart.svg'), canvasPath: getAssetPath('/build-svgs/acc-heart.svg') },
    { id: 'acc-star', name: 'Star', previewPath: getAssetPath('/build-svgs/acc-star.svg'), canvasPath: getAssetPath('/build-svgs/acc-star.svg') },
    { id: 'acc-crown', name: 'Crown', previewPath: getAssetPath('/build-svgs/acc-crown.svg'), canvasPath: getAssetPath('/build-svgs/acc-crown.svg') },
    { id: 'acc-halo', name: 'Halo', previewPath: getAssetPath('/build-svgs/acc-halo.svg'), canvasPath: getAssetPath('/build-svgs/acc-halo.svg') },
    { id: 'acc-boot1', name: 'Boot 1', previewPath: getAssetPath('/build-svgs/acc-boot1.svg'), canvasPath: getAssetPath('/build-svgs/acc-boot1.svg') },
    { id: 'acc-boot2', name: 'Boot 2', previewPath: getAssetPath('/build-svgs/acc-boot2.svg'), canvasPath: getAssetPath('/build-svgs/acc-boot2.svg') },
    { id: 'acc-boot3', name: 'Boot 3', previewPath: getAssetPath('/build-svgs/acc-boot3.svg'), canvasPath: getAssetPath('/build-svgs/acc-boot3.svg') },
    { id: 'acc-frill', name: 'Frill', previewPath: getAssetPath('/build-svgs/acc-frill.svg'), canvasPath: getAssetPath('/build-svgs/acc-frill.svg') },
    { id: 'acc-frill2', name: 'Frill 2', previewPath: getAssetPath('/build-svgs/acc-frill2.svg'), canvasPath: getAssetPath('/build-svgs/acc-frill2.svg') },
    { id: 'acc_1', name: 'Acc 2', previewPath: getAssetPath('/build-svgs/acc_1.svg'), canvasPath: getAssetPath('/build-svgs/acc_1.svg') },
    { id: 'acc_2', name: 'Acc 3', previewPath: getAssetPath('/build-svgs/acc_2.svg'), canvasPath: getAssetPath('/build-svgs/acc_2.svg') },
    { id: 'acc_3', name: 'Acc 4', previewPath: getAssetPath('/build-svgs/acc_3.svg'), canvasPath: getAssetPath('/build-svgs/acc_3.svg') },
    { id: 'acc_4', name: 'Acc 5', previewPath: getAssetPath('/build-svgs/acc_4.svg'), canvasPath: getAssetPath('/build-svgs/acc_4.svg') },
    { id: 'acc_5', name: 'Acc 6', previewPath: getAssetPath('/build-svgs/acc_5.svg'), canvasPath: getAssetPath('/build-svgs/acc_5.svg') },
    { id: 'acc_6', name: 'Acc 7', previewPath: getAssetPath('/build-svgs/acc_6.svg'), canvasPath: getAssetPath('/build-svgs/acc_6.svg') },
    { id: 'acc_7', name: 'Acc 8', previewPath: getAssetPath('/build-svgs/acc_7.svg'), canvasPath: getAssetPath('/build-svgs/acc_7.svg') },
    { id: 'acc_8', name: 'Acc 9', previewPath: getAssetPath('/build-svgs/acc_8.svg'), canvasPath: getAssetPath('/build-svgs/acc_8.svg') },
    { id: 'acc_9', name: 'Acc 10', previewPath: getAssetPath('/build-svgs/acc_9.svg'), canvasPath: getAssetPath('/build-svgs/acc_9.svg') },
    { id: 'acc_10', name: 'Acc 11', previewPath: getAssetPath('/build-svgs/acc_10.svg'), canvasPath: getAssetPath('/build-svgs/acc_10.svg') },
    { id: 'acc_11', name: 'Acc 12', previewPath: getAssetPath('/build-svgs/acc_11.svg'), canvasPath: getAssetPath('/build-svgs/acc_11.svg') },
    { id: 'acc_12', name: 'Acc 13', previewPath: getAssetPath('/build-svgs/acc_12.svg'), canvasPath: getAssetPath('/build-svgs/acc_12.svg') },
    { id: 'acc_13', name: 'Acc 14', previewPath: getAssetPath('/build-svgs/acc_13.svg'), canvasPath: getAssetPath('/build-svgs/acc_13.svg') },
    { id: 'acc_14', name: 'Acc 15', previewPath: getAssetPath('/build-svgs/acc_14.svg'), canvasPath: getAssetPath('/build-svgs/acc_14.svg') },
    { id: 'acc_15', name: 'Acc 16', previewPath: getAssetPath('/build-svgs/acc_15.svg'), canvasPath: getAssetPath('/build-svgs/acc_15.svg') },
    { id: 'acc_16', name: 'Acc 17', previewPath: getAssetPath('/build-svgs/acc_16.svg'), canvasPath: getAssetPath('/build-svgs/acc_16.svg') },
    { id: 'acc_20', name: 'Acc 18', previewPath: getAssetPath('/build-svgs/acc_20.svg'), canvasPath: getAssetPath('/build-svgs/acc_20.svg') },
    { id: 'acc_21', name: 'Acc 19', previewPath: getAssetPath('/build-svgs/acc_21.svg'), canvasPath: getAssetPath('/build-svgs/acc_21.svg') },
    { id: 'acc_22', name: 'Acc 20', previewPath: getAssetPath('/build-svgs/acc_22.svg'), canvasPath: getAssetPath('/build-svgs/acc_22.svg') },
    { id: 'acc_23', name: 'Acc 21', previewPath: getAssetPath('/build-svgs/acc_23.svg'), canvasPath: getAssetPath('/build-svgs/acc_23.svg') },
    { id: 'acc_24', name: 'Acc 22', previewPath: getAssetPath('/build-svgs/acc_24.svg'), canvasPath: getAssetPath('/build-svgs/acc_24.svg') },
    { id: 'acc_28', name: 'Acc 23', previewPath: getAssetPath('/build-svgs/acc_28.svg'), canvasPath: getAssetPath('/build-svgs/acc_28.svg') },
    { id: 'acc-cherry', name: 'Cherry', previewPath: getAssetPath('/build-svgs/acc-cherry.svg'), canvasPath: getAssetPath('/build-svgs/acc-cherry.svg') },
    { id: 'acc-cowboy', name: 'Cowboy Hat', previewPath: getAssetPath('/build-svgs/acc-cowboy.svg'), canvasPath: getAssetPath('/build-svgs/acc-cowboy.svg') },
    { id: 'acc-cape', name: 'Cape', previewPath: getAssetPath('/build-svgs/acc-cape.svg'), canvasPath: getAssetPath('/build-svgs/acc-cape.svg') },
    { id: 'acc-shell', name: 'Seashell', previewPath: getAssetPath('/build-svgs/acc-shell.svg'), canvasPath: getAssetPath('/build-svgs/acc-shell.svg') },
  ],
  earsWingsTails: [
    { id: 'ear6', name: 'Ear 6', previewPath: getAssetPath('/build-svgs/ear6.svg'), canvasPath: getAssetPath('/build-svgs/ear6.svg') },
    { id: 'ear1', name: 'Ear 1', previewPath: getAssetPath('/build-svgs/ear1.svg'), canvasPath: getAssetPath('/build-svgs/ear1.svg') },
    { id: 'ear2', name: 'Ear 2', previewPath: getAssetPath('/build-svgs/ear2.svg'), canvasPath: getAssetPath('/build-svgs/ear2.svg') },
    { id: 'ear3', name: 'Ear 3', previewPath: getAssetPath('/build-svgs/ear3.svg'), canvasPath: getAssetPath('/build-svgs/ear3.svg') },
    { id: 'ear4', name: 'Ear 4', previewPath: getAssetPath('/build-svgs/ear4.svg'), canvasPath: getAssetPath('/build-svgs/ear4.svg') },
    { id: 'ear5', name: 'Ear 5', previewPath: getAssetPath('/build-svgs/ear5.svg'), canvasPath: getAssetPath('/build-svgs/ear5.svg') },
    { id: 'ear-puff', name: 'Pom-Pom Ear', previewPath: getAssetPath('/build-svgs/ear-puff.svg'), canvasPath: getAssetPath('/build-svgs/ear-puff.svg') },
    { id: 'ear-fin', name: 'Fin', previewPath: getAssetPath('/build-svgs/ear-fin.svg'), canvasPath: getAssetPath('/build-svgs/ear-fin.svg') },
    { id: 'ear-antenna', name: 'Antenna', previewPath: getAssetPath('/build-svgs/ear-antenna.svg'), canvasPath: getAssetPath('/build-svgs/ear-antenna.svg') },
    { id: 'ear-heart-spring', name: 'Heart Spring', previewPath: getAssetPath('/build-svgs/ear-heart-spring.svg'), canvasPath: getAssetPath('/build-svgs/ear-heart-spring.svg') },
    { id: 'wings-angel', name: 'Angel Wings', previewPath: getAssetPath('/build-svgs/wings-angel.svg'), canvasPath: getAssetPath('/build-svgs/wings-angel.svg') },
    { id: 'wings-bat', name: 'Bat Wings', previewPath: getAssetPath('/build-svgs/wings-bat.svg'), canvasPath: getAssetPath('/build-svgs/wings-bat.svg') },
    { id: 'wings-butterfly', name: 'Butterfly Wings', previewPath: getAssetPath('/build-svgs/wings-butterfly.svg'), canvasPath: getAssetPath('/build-svgs/wings-butterfly.svg') },
    { id: 'wings-butterfly2', name: 'Butterfly Wings 2', previewPath: getAssetPath('/build-svgs/wings-butterfly2.svg'), canvasPath: getAssetPath('/build-svgs/wings-butterfly2.svg') },
    { id: 'wings-bee', name: 'Bee Wings', previewPath: getAssetPath('/build-svgs/wings-bee.svg'), canvasPath: getAssetPath('/build-svgs/wings-bee.svg') },
    { id: 'wings-ginkgo', name: 'Ginkgo Wings', previewPath: getAssetPath('/build-svgs/wings-ginkgo.svg'), canvasPath: getAssetPath('/build-svgs/wings-ginkgo.svg') },
    { id: 'acc-horn1', name: 'Horn 1', previewPath: getAssetPath('/build-svgs/acc-horn1.svg'), canvasPath: getAssetPath('/build-svgs/acc-horn1.svg') },
    { id: 'acc-horn2', name: 'Horn 2', previewPath: getAssetPath('/build-svgs/acc-horn2.svg'), canvasPath: getAssetPath('/build-svgs/acc-horn2.svg') },
    { id: 'acc-horn3', name: 'Horn 3', previewPath: getAssetPath('/build-svgs/acc-horn3.svg'), canvasPath: getAssetPath('/build-svgs/acc-horn3.svg') },
    { id: 'acc-horn4', name: 'Horn 4', previewPath: getAssetPath('/build-svgs/acc-horn4.svg'), canvasPath: getAssetPath('/build-svgs/acc-horn4.svg') },
    { id: 'tail1', name: 'Tail 1', previewPath: getAssetPath('/build-svgs/tail1.svg'), canvasPath: getAssetPath('/build-svgs/tail1.svg') },
    { id: 'tail2', name: 'Tail 2', previewPath: getAssetPath('/build-svgs/tail2.svg'), canvasPath: getAssetPath('/build-svgs/tail2.svg') },
    { id: 'tail3', name: 'Tail 3', previewPath: getAssetPath('/build-svgs/tail3.svg'), canvasPath: getAssetPath('/build-svgs/tail3.svg') },
    { id: 'tail4', name: 'Tail 4', previewPath: getAssetPath('/build-svgs/tail4.svg'), canvasPath: getAssetPath('/build-svgs/tail4.svg') },
    { id: 'tail-mermaid', name: 'Mermaid Tail', previewPath: getAssetPath('/build-svgs/tail-mermaid.svg'), canvasPath: getAssetPath('/build-svgs/tail-mermaid.svg') },
    { id: 'tail-devil', name: 'Devil Tail', previewPath: getAssetPath('/build-svgs/tail-devil.svg'), canvasPath: getAssetPath('/build-svgs/tail-devil.svg') },
  ],
};

// ─── Attached ("stay inside the lines") drawing helpers ─────────────────────
// A stroke drawn with "Stay inside lines" on is attached to the object (or the
// body) it starts on: its points are stored in that target's local space
// (origin at the image center, before scale/rotation/flip) under
// `attachedTo: <object id | 'body'>`, so it moves with the target and is
// clipped to the target's opaque pixels. A target descriptor is
// { x, y, sx, sy, rotation, width, height, mask, outline } in content coords.

const EMPTY_LINES = [];

// Body-attached points are stored in "body units" so they scale with the body
// when the canvas or body size changes.
const BODY_UNITS = 1000;

const toLocal = (t, wx, wy) => {
  const dx = wx - t.x;
  const dy = wy - t.y;
  const r = (t.rotation || 0) * Math.PI / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return [(dx * c + dy * s) / t.sx, (-dx * s + dy * c) / t.sy];
};

const toWorld = (t, lx, ly) => {
  const ax = lx * t.sx;
  const ay = ly * t.sy;
  const r = (t.rotation || 0) * Math.PI / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return [t.x + ax * c - ay * s, t.y + ax * s + ay * c];
};

const targetScale = (t) => Math.sqrt(Math.abs(t.sx * t.sy)) || 1;

// Cached alpha channel per mask image, for "which target is under the pointer".
const alphaCache = new WeakMap();
const getAlphaData = (img) => {
  let cached = alphaCache.get(img);
  if (!cached) {
    const w = img.width;
    const h = img.height;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    cached = { w, h, data: ctx.getImageData(0, 0, w, h).data };
    alphaCache.set(img, cached);
  }
  return cached;
};

const isOpaqueAt = (t, wx, wy) => {
  if (!t.mask || !t.mask.width) return false;
  if (t.paint) return targetCovers(t, wx, wy);
  const [lx, ly] = toLocal(t, wx, wy);
  const { w, h, data } = getAlphaData(t.mask);
  const ix = Math.floor((lx + t.width / 2) / t.width * w);
  const iy = Math.floor((ly + t.height / 2) / t.height * h);
  if (ix < 0 || iy < 0 || ix >= w || iy >= h) return false;
  return data[(iy * w + ix) * 4 + 3] > 10;
};

// Outline-only copy of a part image (the dark pixels, recolored to the outline
// color), drawn over attached strokes so the line art stays on top.
const makeOutlineCanvas = (image, crop, outlineHex) => {
  const canvas = document.createElement('canvas');
  canvas.width = crop.w;
  canvas.height = crop.h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, crop.x, crop.y, crop.w, crop.h, 0, 0, crop.w, crop.h);
  const imageData = ctx.getImageData(0, 0, crop.w, crop.h);
  const data = imageData.data;
  const m = outlineHex && /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(outlineHex);
  for (let i = 0; i < data.length; i += 4) {
    // Same light/dark threshold as the colorizing passes.
    if (data[i] > 100 || data[i + 1] > 100 || data[i + 2] > 100) {
      data[i + 3] = 0;
    } else if (m) {
      data[i] = parseInt(m[1], 16);
      data[i + 1] = parseInt(m[2], 16);
      data[i + 2] = parseInt(m[3], 16);
    }
  }
  ctx.putImageData(imageData, 0, 0);
  return canvas;
};

// Strokes are composited on a scratch canvas (eraser = destination-out, then
// destination-in against the mask) and the result is drawn into the scene.
// Rendering synchronously means one shared scratch canvas is safe. A resized
// part has a paint function instead of a mask image, and needs a second canvas:
// it draws in several steps, and destination-in has to happen in one.
const scratchCanvases = [];
const clearedScratch = (index, width, height) => {
  scratchCanvases[index] ??= document.createElement('canvas');
  const canvas = scratchCanvases[index];
  const o = canvas.getContext('2d');
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width; // resizing also clears
    canvas.height = height;
  } else {
    o.setTransform(1, 0, 0, 1, 0, 0);
    o.clearRect(0, 0, width, height);
  }
  return o;
};

const drawAttachedLines = (ctx, lines, mask, paint, width, height) => {
  if (!mask.width || !mask.height) return;
  const m = ctx.getTransform();
  // Match the scene's device scale (zoom, devicePixelRatio, export pixelRatio).
  const scale = Math.max(Math.hypot(m.a, m.b), Math.hypot(m.c, m.d), 0.25);
  const cw = Math.max(1, Math.min(4096, Math.ceil(width * scale)));
  const ch = Math.max(1, Math.min(4096, Math.ceil(height * scale)));
  const o = clearedScratch(0, cw, ch);
  const kx = cw / width;
  const ky = ch / height;
  const toScratch = [kx, 0, 0, ky, (width / 2) * kx, (height / 2) * ky];
  o.setTransform(...toScratch);
  strokeLines(o, lines);
  o.setTransform(1, 0, 0, 1, 0, 0);
  o.globalCompositeOperation = 'destination-in';
  if (paint) {
    const silhouette = clearedScratch(1, cw, ch);
    silhouette.setTransform(...toScratch);
    paint(silhouette);
    o.drawImage(silhouette.canvas, 0, 0);
  } else {
    o.drawImage(mask, 0, 0, cw, ch);
  }
  o.globalCompositeOperation = 'source-over';
  ctx.drawImage(o.canvas, 0, 0, width, height);
};

// Attached strokes for one target, clipped to its mask, with the outline on top.
// Rendered inside the target's own transform, sized to its image. A part passes
// painterFor, because its outline changes while it's being resized.
const AttachedDrawing = ({ lines, mask, outline, width, height, painterFor, ...transform }) => {
  if (!lines.length || !mask) return null;
  return (
    <Shape
      {...transform}
      width={width}
      height={height}
      offsetX={width / 2}
      offsetY={height / 2}
      listening={false}
      sceneFunc={(context, shape) => {
        const ctx = context._context;
        const paint = painterFor?.(shape.getParent().scale());
        drawAttachedLines(ctx, lines, mask, paint, width, height);
        if (paint) paintCentered(ctx, width, height, paint, ['outline']);
        else if (outline) ctx.drawImage(outline, 0, 0, width, height);
      }}
    />
  );
};

// Runs a painter that draws around 0,0 in a shape whose corner is at 0,0.
const paintCentered = (ctx, width, height, paint, layers) => {
  ctx.save();
  ctx.translate(width / 2, height / 2);
  paint(ctx, layers);
  ctx.restore();
};

// Body SVG component with color filter
const BodyImage = ({ body, x, y, stageSize, bodySizeMultiplier, attachedLines = EMPTY_LINES, onTargetChange }) => {
  const [image] = useImage(body.svgPath);
  const [filterImage, setFilterImage] = useState(null);

  // Calculate responsive body size - use bodySizeMultiplier prop
  const screenSize = Math.min(stageSize.width, stageSize.height);
  const isDesktop = window.innerWidth >= 1024; // lg breakpoint
  const baseSizeMultiplier = isDesktop ? 0.85 : 0.92;
  const sizeMultiplier = bodySizeMultiplier || baseSizeMultiplier;
  const bodySize = screenSize * sizeMultiplier;

  // Calculate width and height based on image aspect ratio
  const aspectRatio = image ? image.width / image.height : 1;
  const bodyWidth = aspectRatio >= 1 ? bodySize : bodySize * aspectRatio;
  const bodyHeight = aspectRatio >= 1 ? bodySize / aspectRatio : bodySize;
  const bodyOffsetX = bodyWidth / 2;
  const bodyOffsetY = bodyHeight / 2;

  useEffect(() => {
    if (image && body.color) {
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext('2d');

      // Draw the original image
      ctx.drawImage(image, 0, 0);

      // Get image data to manipulate pixels
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;

      // Parse the color to RGB
      const hexToRgb = (hex) => {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
          r: parseInt(result[1], 16),
          g: parseInt(result[2], 16),
          b: parseInt(result[3], 16)
        } : null;
      };

      const newColor = hexToRgb(body.color);
      const outlineColor = body.outlineColor ? hexToRgb(body.outlineColor) : null;

      // Replace white/light pixels with the new color, dark pixels with outline color
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const alpha = data[i + 3];

        // Only process pixels with opacity
        if (alpha > 0) {
          // Outline is ~30-40 RGB with full alpha, threshold at 100
          const isLightEnough = r > 100 || g > 100 || b > 100;

          if (isLightEnough) {
            // Light pixels = body fill color
            data[i] = newColor.r;
            data[i + 1] = newColor.g;
            data[i + 2] = newColor.b;
          } else if (outlineColor) {
            // Dark pixels = outline color (if specified)
            data[i] = outlineColor.r;
            data[i + 1] = outlineColor.g;
            data[i + 2] = outlineColor.b;
          }
          // Keep original alpha for anti-aliasing
        }
      }

      ctx.putImageData(imageData, 0, 0);

      const coloredImage = new window.Image();
      coloredImage.src = canvas.toDataURL();
      coloredImage.onload = () => setFilterImage(coloredImage);
    } else {
      setFilterImage(image);
    }
  }, [image, body.color, body.outlineColor]);

  const needsOutline = attachedLines.length > 0;
  const outlineCanvas = useMemo(() => (
    image && needsOutline
      ? makeOutlineCanvas(image, { x: 0, y: 0, w: image.width, h: image.height }, body.outlineColor)
      : null
  ), [image, body.outlineColor, needsOutline]);

  // Adjust y position for toodie frootie - move it higher (scale adjustment with body size)
  const yAdjustment = body.id === 'frootie' ? bodySize * 0.2 : 0;
  const bodyY = y - yAdjustment;

  // Body units -> content pixels, so attached strokes follow body resizes.
  const unitScale = bodySize / BODY_UNITS;
  const localWidth = bodyWidth / unitScale;
  const localHeight = bodyHeight / unitScale;
  const mask = filterImage || image;

  useEffect(() => {
    if (!onTargetChange) return;
    onTargetChange('body', mask ? {
      x, y: bodyY, sx: unitScale, sy: unitScale, rotation: 0,
      width: localWidth, height: localHeight, mask,
    } : null);
  }, [onTargetChange, mask, x, bodyY, unitScale, localWidth, localHeight]);

  useEffect(() => () => onTargetChange?.('body', null), [onTargetChange]);

  return (
    <>
    <KonvaImage
      image={filterImage || image}
      x={x}
      y={bodyY}
      width={bodyWidth}
      height={bodyHeight}
      offsetX={bodyOffsetX}
      offsetY={bodyOffsetY}
    />
    <AttachedDrawing
      lines={attachedLines}
      mask={mask}
      outline={outlineCanvas}
      width={localWidth}
      height={localHeight}
      x={x}
      y={bodyY}
      scaleX={unitScale}
      scaleY={unitScale}
    />
    </>
  );
};

// Whether a part is at the size its original art was drawn for, flipped or not.
const isSameSize = ({ x, y }, artX, artY) => (
  Math.abs(Math.abs(x) / artX - 1) < 0.001 && Math.abs(Math.abs(y) / artY - 1) < 0.001
);

// A part with its colors applied. What someone does to it on the canvas is
// handled by the Stage, which finds its node through onNode.
const PartImage = ({ object, onNode, onDragEnd, onTransformEnd, attachedLines = EMPTY_LINES, onTargetChange }) => {
  const [image] = useImage(object.svgPath);
  const [filterImage, setFilterImage] = useState(null);
  const [croppedDimensions, setCroppedDimensions] = useState({ width: object.width || 100, height: object.height || 100 });
  // Source-image rect of the cropped content, for the attached-drawing outline.
  const [cropRect, setCropRect] = useState(null);

  useEffect(() => {
    if (image && object.color) {
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext('2d');

      // Draw the original image
      ctx.drawImage(image, 0, 0);

      // Get image data to manipulate pixels
      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;

      // Parse the color to RGB
      const hexToRgb = (hex) => {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
          r: parseInt(result[1], 16),
          g: parseInt(result[2], 16),
          b: parseInt(result[3], 16)
        } : null;
      };

      const newColor = hexToRgb(object.color);
      const outlineColor = object.outlineColor ? hexToRgb(object.outlineColor) : null;

      // Find the bounding box of non-transparent pixels
      let minX = canvas.width, minY = canvas.height, maxX = 0, maxY = 0;

      // Replace white/light pixels with the new color, dark pixels with outline color
      for (let y = 0; y < canvas.height; y++) {
        for (let x = 0; x < canvas.width; x++) {
          const i = (y * canvas.width + x) * 4;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const alpha = data[i + 3];

          // Track bounding box of visible pixels
          if (alpha > 10) {
            minX = Math.min(minX, x);
            minY = Math.min(minY, y);
            maxX = Math.max(maxX, x);
            maxY = Math.max(maxY, y);
          }

          // Only process pixels with opacity
          if (alpha > 0) {
            // Outline is ~30-40 RGB with full alpha, threshold at 100 (same as body)
            const isLightEnough = r > 100 || g > 100 || b > 100;

            if (isLightEnough) {
              // Light pixels = object fill color
              data[i] = newColor.r;
              data[i + 1] = newColor.g;
              data[i + 2] = newColor.b;
            } else if (outlineColor) {
              // Dark pixels = outline color (if specified)
              data[i] = outlineColor.r;
              data[i + 1] = outlineColor.g;
              data[i + 2] = outlineColor.b;
            }
            // Keep original alpha for anti-aliasing
          }
        }
      }

      // Create a cropped canvas with just the content
      const croppedWidth = maxX - minX + 1;
      const croppedHeight = maxY - minY + 1;
      const croppedCanvas = document.createElement('canvas');
      croppedCanvas.width = croppedWidth;
      croppedCanvas.height = croppedHeight;
      const croppedCtx = croppedCanvas.getContext('2d');

      // Put the colored data back first
      ctx.putImageData(imageData, 0, 0);

      // Draw only the cropped region
      croppedCtx.drawImage(
        canvas,
        minX, minY, croppedWidth, croppedHeight,
        0, 0, croppedWidth, croppedHeight
      );

      const coloredImage = new window.Image();
      coloredImage.src = croppedCanvas.toDataURL();
      coloredImage.onload = () => {
        setFilterImage(coloredImage);
        setCropRect({ x: minX, y: minY, w: croppedWidth, h: croppedHeight });
        // Scale the cropped dimensions to match the desired initial size
        const aspectRatio = croppedWidth / croppedHeight;
        const targetWidth = object.width || 100;
        const targetHeight = targetWidth / aspectRatio;
        setCroppedDimensions({ width: targetWidth, height: targetHeight });
      };
    } else if (image) {
      // Even without color, crop to content bounds
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(image, 0, 0);

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imageData.data;

      // Find the bounding box of non-transparent pixels
      let minX = canvas.width, minY = canvas.height, maxX = 0, maxY = 0;

      for (let y = 0; y < canvas.height; y++) {
        for (let x = 0; x < canvas.width; x++) {
          const i = (y * canvas.width + x) * 4;
          const alpha = data[i + 3];

          if (alpha > 10) {
            minX = Math.min(minX, x);
            minY = Math.min(minY, y);
            maxX = Math.max(maxX, x);
            maxY = Math.max(maxY, y);
          }
        }
      }

      const croppedWidth = maxX - minX + 1;
      const croppedHeight = maxY - minY + 1;
      const croppedCanvas = document.createElement('canvas');
      croppedCanvas.width = croppedWidth;
      croppedCanvas.height = croppedHeight;
      const croppedCtx = croppedCanvas.getContext('2d');

      croppedCtx.drawImage(
        canvas,
        minX, minY, croppedWidth, croppedHeight,
        0, 0, croppedWidth, croppedHeight
      );

      const croppedImage = new window.Image();
      croppedImage.src = croppedCanvas.toDataURL();
      croppedImage.onload = () => {
        setFilterImage(croppedImage);
        setCropRect({ x: minX, y: minY, w: croppedWidth, h: croppedHeight });
        // Scale the cropped dimensions to match the desired initial size
        const aspectRatio = croppedWidth / croppedHeight;
        const targetWidth = object.width || 100;
        const targetHeight = targetWidth / aspectRatio;
        setCroppedDimensions({ width: targetWidth, height: targetHeight });
      };
    }
  }, [image, object.color, object.outlineColor]);

  const needsOutline = attachedLines.length > 0;
  const outlineCanvas = useMemo(() => (
    image && cropRect && needsOutline ? makeOutlineCanvas(image, cropRect, object.outlineColor) : null
  ), [image, cropRect, object.outlineColor, needsOutline]);

  const artScaleX = Math.abs(object.artScale?.x ?? (object.scaleX || 1));
  const artScaleY = Math.abs(object.artScale?.y ?? (object.scaleY || 1));
  // The original art shows until the part is resized. After that, this returns
  // the function that draws it, with an outline that fits its new size.
  const [art, setArt] = useState(undefined); // null when it has no outline to keep.
  useEffect(() => {
    if (!image || !cropRect) return undefined;
    let current = true;
    loadOutline(object.svgPath, image, cropRect, object.type).then((loaded) => { if (current) setArt(loaded); });
    return () => { current = false; };
  }, [image, cropRect, object.svgPath, object.type]);

  // Sending a picture waits until everything looks right.
  const isReady = !!filterImage && (art !== undefined || isSameSize({ x: object.scaleX || 1, y: object.scaleY || 1 }, artScaleX, artScaleY));

  const painterFor = useCallback(({ x, y }) => {
    if (!art || !object.color || !object.outlineColor || isSameSize({ x, y }, artScaleX, artScaleY)) return null;
    const artScale = { x: artScaleX, y: artScaleY };
    const lines = outlineScale(art, x, y, artScale);
    return (ctx, layers) => paintPart(ctx, art, {
      width: croppedDimensions.width, x, y, lines, artScale, layers, color: object.color, outlineColor: object.outlineColor,
    });
  }, [art, object.color, object.outlineColor, artScaleX, artScaleY, croppedDimensions.width]);

  // Must match the Group's scaleX below so attached strokes land where drawn.
  const groupScaleX = (object.scaleX || 1) * (object.flipped ? -1 : 1);
  const groupScaleY = object.scaleY || 1;

  useEffect(() => {
    if (!onTargetChange) return;
    onTargetChange(object.id, filterImage ? {
      x: object.x, y: object.y, sx: groupScaleX, sy: groupScaleY, rotation: object.rotation || 0,
      width: croppedDimensions.width, height: croppedDimensions.height, mask: filterImage,
      paint: painterFor({ x: groupScaleX, y: groupScaleY }),
    } : null);
  }, [onTargetChange, object.id, object.x, object.y, groupScaleX, groupScaleY, object.rotation, croppedDimensions, filterImage, painterFor]);

  useEffect(() => () => onTargetChange?.(object.id, null), [onTargetChange, object.id]);

  const handleRef = useCallback((node) => onNode(object.id, node), [onNode, object.id]);

  return (
      <Group
        ref={handleRef}
        x={object.x}
        y={object.y}
        scaleX={groupScaleX}
        scaleY={groupScaleY}
        rotation={object.rotation || 0}
        onDragEnd={onDragEnd}
        onTransformEnd={(e) => onTransformEnd(e.target, croppedDimensions)}
      >
        <Shape
          name="part-art"
          isReady={isReady}
          width={croppedDimensions.width}
          height={croppedDimensions.height}
          offsetX={croppedDimensions.width / 2}
          offsetY={croppedDimensions.height / 2}
          listening={false}
          sceneFunc={(context, shape) => {
            const { width, height } = croppedDimensions;
            const paint = painterFor(shape.getParent().scale());
            if (paint) paintCentered(context._context, width, height, paint);
            else if (filterImage || image) context.drawImage(filterImage || image, 0, 0, width, height);
          }}
        />
        <AttachedDrawing
          painterFor={painterFor}
          lines={attachedLines}
          mask={filterImage}
          outline={outlineCanvas}
          width={croppedDimensions.width}
          height={croppedDimensions.height}
        />
      </Group>
  );
};

// A button drawn on the canvas. Hovering tints it with the theme's accent color,
// like the nav tabs. A selected one is already that color, so it doesn't change.
// The id stays on the Rect, where the Stage's click handler looks for it.
const CanvasButton = ({ id, x = 0, y = 0, width, height, fill, cornerRadius, tint, onPress, textFill = 'white', ...text }) => {
  const tintRef = useRef(null);
  const hover = (on) => (e) => {
    e.target.getStage().container().style.cursor = on ? 'pointer' : 'default';
    tintRef.current?.to({ opacity: on ? 0.4 : 0, duration: 0.3 });
  };
  const shape = { width, height, cornerRadius };

  return (
    <Group x={x} y={y}>
      <Rect
        id={id}
        {...shape}
        fill={fill}
        onClick={onPress}
        onTap={onPress}
        onMouseEnter={hover(true)}
        onMouseLeave={hover(false)}
      />
      <Rect ref={tintRef} {...shape} fill={tint} opacity={0} listening={false} />
      <Text width={width} height={height} fill={textFill} align="center" verticalAlign="middle" listening={false} {...text} />
    </Group>
  );
};

// One of the buttons at the bottom of the panel.
const ActionButton = ({ swapped = false, className = '', children, ...props }) => (
  <button
    type="button"
    className={`py-2 px-3 rounded-xl font-medium text-glow ${className}`}
    style={{
      background: `linear-gradient(135deg, var(--accent-${swapped ? 'secondary' : 'primary'}), var(--accent-${swapped ? 'primary' : 'secondary'}))`,
      color: 'white',
    }}
    {...props}
  >
    <GlowText>{children}</GlowText>
  </button>
);

// Whether a key was pressed in a dialog, color picker, or text box, where people type
// and press buttons. The canvas's shortcuts don't work there.
const isTyping = (e) => !!e.target.closest?.('[role="dialog"], .pcr-app, input[type="text"]');

const MAX_BRUSH_SIZE = 20;
const SLIDER_REACH = 12; // How far around the slider a press still counts.

// The brush size slider. Pressing anywhere on it moves the circle there, and dragging
// keeps moving it, even past the slider's ends or off the canvas.
const BrushSlider = ({ y, width, size, color, canDrag, onChange }) => {
  const [dragX, setDragX] = useState(null);
  const stopRef = useRef(null);
  useEffect(() => () => stopRef.current?.(), []);
  const sizeX = ((size - 1) / (MAX_BRUSH_SIZE - 1)) * width;

  const startDrag = (e) => {
    if (e.evt.button || !e.evt.isPrimary) return;
    stopRef.current?.(); // In case the browser missed the end of the last drag.
    const container = e.target.getStage().container();
    const left = e.target.getAbsolutePosition().x + SLIDER_REACH;
    const { pointerId } = e.evt;
    const follow = (evt) => {
      if (evt.pointerId !== pointerId) return null;
      const x = Math.max(0, Math.min(evt.clientX - container.getBoundingClientRect().left - left, width));
      onChange(Math.round((x / width) * (MAX_BRUSH_SIZE - 1)) + 1);
      return x;
    };
    const drag = (evt) => {
      const x = follow(evt);
      if (x !== null) setDragX(x);
    };
    const stop = (evt) => {
      if (evt && evt.pointerId !== pointerId) return;
      window.removeEventListener('pointermove', drag);
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
      stopRef.current = null;
      setDragX(null);
    };

    follow(e.evt);
    if (!canDrag) return;
    stopRef.current = stop;
    window.addEventListener('pointermove', drag);
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
  };
  const setCursor = (cursor) => (e) => { e.target.getStage().container().style.cursor = cursor; };

  return (
    <Group y={y}>
      <Rect y={-2} width={width} height={4} fill="#e5e7eb" cornerRadius={2} listening={false} />
      <Rect y={-2} width={dragX ?? sizeX} height={4} fill={color} cornerRadius={2} listening={false} />
      <Circle
        id="freedraw-slider-thumb"
        x={dragX ?? sizeX}
        radius={8}
        fill="white"
        stroke={color}
        strokeWidth={2}
        shadowColor="black"
        shadowBlur={4}
        shadowOpacity={0.2}
        listening={false}
      />
      <Rect
        id="freedraw-slider-track"
        x={-SLIDER_REACH}
        y={-SLIDER_REACH}
        width={width + SLIDER_REACH * 2}
        height={SLIDER_REACH * 2}
        fill="transparent"
        onPointerDown={startDrag}
        onMouseEnter={setCursor('pointer')}
        onMouseLeave={setCursor('default')}
      />
    </Group>
  );
};

// The pickers show this many recent colors, filled out with the default ones.
const RECENT_COLORS_SHOWN = 14;
const NO_ROOM = 'your browser doesn’t have room for it, or blocks saving. to keep your design, choose export, then save file.';
const DEFAULT_RECENT_COLORS = ['#ffffff', '#000000', '#ff69b4', '#c5a3ff', '#89cff0', '#98fb98', '#ffb347'];

// ─────────────────────────────────────────────────────────────────────────────
// PIXEL-THEME NOTE / BuildCore boundary (deferred refactor)
// Under the "Pixel Pegasus Oasis" theme (currentTheme.layout === 'pixel') this
// page is reskinned in place: a holo background + pixel fonts + squared pixel
// chrome are applied via the `pixel` flag below + the `.theme-pixel .pixel-build`
// rules in src/styles/pixel.css. The Konva canvas/state logic is untouched.
// EVENTUAL REFACTOR: extract the canvas + builder state into a reusable
// `BuildCore`, then host it inside dedicated `StandardBuildShell` /
// `PixelBuildShell` components instead of branching styles inline here.
// ─────────────────────────────────────────────────────────────────────────────
export const BuildYourOwnV2 = ({ currentTheme, activeTab = 'build', onTabChange, onOpenAccessibility }) => {
  const pixel = currentTheme?.layout === 'pixel';
  const [stageSize, setStageSize] = useState({ width: 800, height: 600 });
  // The canvas size that parts and drawings are positioned for.
  const designSizeRef = useRef(null);
  // Goes up when the design changes on its own, such as when it loads or the window
  // is resized. Those changes don't need autosaving.
  const [settledCount, setSettledCount] = useState(0);
  const [selectedBody, setSelectedBody] = useState(null);
  const [placedObjects, setPlacedObjects] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const { ask, tell, dialog } = useThemedDialog(currentTheme);
  // Colors for the next part. The pen and fill have their own.
  const [currentColor, setCurrentColor] = useState('#ffffff');
  const [currentOutlineColor, setCurrentOutlineColor] = useState('#000000');
  const [drawingColor, setDrawingColor] = useState('#000000');
  const [recentColors, setRecentColors] = useState(DEFAULT_RECENT_COLORS);
  const [freeDrawMode, setFreeDrawMode] = useState(false);
  const [eraserMode, setEraserMode] = useState(false);
  // Fill tool: when active, clicking a drawn stroke recolors it and every
  // touching stroke of the same color, across all drawing instances. Mutually
  // exclusive with the pen and eraser.
  const [fillMode, setFillMode] = useState(false);
  // "Stay inside lines": pen and eraser strokes attach to the object/body
  // they start on and are clipped to its shape. See the attached-drawing helpers above.
  const [stayInside, setStayInside] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [designName, setDesignName] = useState(''); // For exported files.
  const [fromForm] = useState(cameFromForm);
  // { open, closes } while the design contest is running, otherwise null.
  const [contest, setContest] = useState(() => (CONTEST_ENABLED ? lastKnownContest() : null));
  // { blob, url, signature } of the design being entered while the contest dialog is open.
  const [contestDesign, setContestDesign] = useState(null);
  // Which button is waiting on its picture: 'request', 'contest', or null.
  const [capturing, setCapturing] = useState(null);
  const capturingRef = useRef(false);
  // id ('body' or object id) -> target descriptor, kept current by BodyImage
  // and PartImage. A ref because it is only read inside event handlers.
  const attachTargetsRef = useRef(new Map());
  const transformerRef = useRef(null);
  const handleTargetChange = useCallback((id, target) => {
    if (target) attachTargetsRef.current.set(id, target);
    else attachTargetsRef.current.delete(id);
    fitHandles(transformerRef.current); // The selected part may have just gotten its size.
  }, []);
  // Part ID or drawing groupId -> its Konva node.
  const itemNodesRef = useRef(new Map());
  const handleNode = useCallback((id, node) => {
    if (node) itemNodesRef.current.set(id, node);
    else itemNodesRef.current.delete(id);
  }, []);
  const getNode = useCallback((id) => itemNodesRef.current.get(id), []);
  // strokeId of the stroke being drawn; an eraser stroke spans several lines.
  const activeStrokeRef = useRef(null);
  // The redo steps from before that stroke, in case it ends up changing nothing.
  const redoBeforeStrokeRef = useRef([]);
  const [isDrawing, setIsDrawing] = useState(false);
  // Drawings and attached strokes. See utils/drawings.js for the format.
  const [lines, setLines] = useState([]);
  const drawings = useMemo(() => groupDrawings(lines), [lines]);
  // Everything on the canvas from the back to the front. See utils/stacking.js.
  const order = useMemo(() => stackOrder(placedObjects, drawings), [placedObjects, drawings]);
  // selectedId is a part's ID or a drawing's groupId.
  const selectedPart = placedObjects.find(o => o.id === selectedId);
  const selectedDrawing = drawings.find(d => d.groupId === selectedId);
  // Locked items stay where they are. They can still be selected, recolored, and restacked.
  const isLocked = (id) => !!placedObjects.find(o => o.id === id)?.locked || isDrawingLocked(drawings.find(d => d.groupId === id));
  const selectedLocked = isLocked(selectedId);
  const drawingRows = useMemo(() => (selectedDrawing ? visibleColors(selectedDrawing.lines) : []), [selectedDrawing]);
  // Tracks the drawing group currently being built. Cleared when free-draw is
  // disabled so the next session starts a fresh group.
  const currentDrawGroupRef = useRef(null);
  const [brushSize, setBrushSize] = useState(5);
  const [trashHovered, setTrashHovered] = useState(false);
  const [history, setHistory] = useState([]);
  const [redoHistory, setRedoHistory] = useState([]);
  const [bodySizeMultiplier, setBodySizeMultiplier] = useState(null);
  const [collapsedSections, setCollapsedSections] = useState({
    bodyType: false,
    facial: true,
    ...FACE_COLLAPSED,
    limbs: true,
    accessories: true,
    earsWingsTails: true,
  });
  const [stageScale, setStageScale] = useState(1);
  const [stagePosition, setStagePosition] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [spacePressed, setSpacePressed] = useState(false);
  const [panMode, setPanMode] = useState(false);
  // Parts can't be selected or moved while drawing or moving the view.
  const partsLocked = freeDrawMode || panMode || spacePressed || isPanning;
  // True from when a second finger touches the canvas until the next new touch.
  const viewGestureRef = useRef(false);
  const panModeRef = useRef(false);

  // Mobile bottom sheet state (the sheet owns its own drag position internally)
  const [isMobileLayout, setIsMobileLayout] = useState(false);
  const [mobileActiveTab, setMobileActiveTab] = useState('bodyType');

  const stageRef = useRef(null);
  const containerRef = useRef(null);
  // Refs to track current zoom/pan state for smooth touch gestures
  const stageScaleRef = useRef(1);
  const stagePositionRef = useRef({ x: 0, y: 0 });
  // Ref to track touch/mouse down position to distinguish tap from scroll
  const mouseDownPos = useRef(null);
  // While drawing is off: { x, y, dragId } from pressing the canvas until letting
  // go. dragId is what moves if the pointer does.
  const pressRef = useRef(null);
  const dragRef = useRef(null); // { id, node, origin, canceled } while something is dragged.
  const transformCanceledRef = useRef(false);
  const lastTapRef = useRef(null); // { x, y, time } of the last tap that picked something.
  // Tapping one part repeatedly while drawing looks like trying to select it, so
  // a note says why that isn't working. drawHint is where it goes: { x, y, below }.
  const lastPartTapRef = useRef(null);
  const [drawHint, setDrawHint] = useState(null);
  useEffect(() => {
    if (!drawHint) return;
    const timer = setTimeout(() => setDrawHint(null), 4000);
    return () => clearTimeout(timer);
  }, [drawHint]);
  const [trashImage] = useImage(getAssetPath('/trash.png'));
  const [visualisImage] = useImage(getAssetPath('/visualis.webp'));
  const [undoImage] = useImage(getAssetPath('/icons/refresh-data.png'));

  // Get current font from CSS variable - recompute when body class changes
  const [currentFont, setCurrentFont] = useState('JetBrains Mono, monospace');

  // Preload all part images on mount for faster loading
  useEffect(() => {
    Object.values(parts).flat().forEach((part) => {
      const img = new Image();
      img.src = part.previewPath;
    });
  }, []);

  useEffect(() => {
    const updateFont = () => {
      const bodyFont = getComputedStyle(document.body).getPropertyValue('--font-body').trim();
      setCurrentFont(bodyFont || 'JetBrains Mono, monospace');
    };

    updateFont();

    // Listen for class changes on body
    const observer = new MutationObserver(updateFont);
    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });

    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!CONTEST_ENABLED) return;
    let cancelled = false;
    fetchOpenContest().then((open) => {
      if (!cancelled) setContest(open);
    });
    return () => { cancelled = true; };
  }, []);

  // Load saved state from localStorage on mount
  useEffect(() => {
    try {
      const saved = loadDesign();
      if (saved) {
        const state = convertDesign(saved);
        setSettledCount(n => n + 1);
        if (state.selectedBody) setSelectedBody(state.selectedBody);
        if (state.placedObjects) setPlacedObjects(state.placedObjects);
        if (state.lines) setLines(state.lines);
        if (state.bodySizeMultiplier) setBodySizeMultiplier(state.bodySizeMultiplier);
        if (state.currentColor) setCurrentColor(state.currentColor);
        // Parts and drawings used to share a color.
        if (state.drawingColor || state.currentColor) setDrawingColor(state.drawingColor || state.currentColor);
        if (state.brushSize) setBrushSize(state.brushSize);
        if (state.name) setDesignName(state.name);
        // Restore recent colors so the palette survives a refresh once saved.
        if (Array.isArray(state.recentColors) && state.recentColors.length > 0) {
          setRecentColors(state.recentColors);
        }
        // Restore undo/redo history so the user can undo past prior saves even
        // after a browser refresh.
        if (Array.isArray(state.history)) setHistory(state.history);
        if (Array.isArray(state.redoHistory)) setRedoHistory(state.redoHistory);
        // Designs saved before this was stored open as they are.
        designSizeRef.current = state.stageSize?.width && state.stageSize?.height ? state.stageSize : null;
        // Don't restore zoom/pan state to avoid duplication bug
        // Always start with default zoom/pan
      }
    } catch (e) {
      console.error('Failed to load saved state:', e);
      setAsideDesign(); // Autosave would replace it.
    }
  }, []);

  // Mobile layout detection
  useEffect(() => {
    const checkMobile = () => {
      const isPortrait = window.matchMedia('(orientation: portrait)').matches;
      // < 1024 (lg) so tablets like iPad Air (820w portrait) get the mobile
      // bottom-sheet layout instead of the cramped desktop sidebar.
      const isSmall = window.innerWidth < 1024;
      setIsMobileLayout(isPortrait && isSmall);
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);
    window.addEventListener('orientationchange', checkMobile);

    return () => {
      window.removeEventListener('resize', checkMobile);
      window.removeEventListener('orientationchange', checkMobile);
    };
  }, []);

  // Close out the active drawing instance whenever free-draw is turned off,
  // so the next time it's enabled, a new layer is created.
  useEffect(() => {
    if (!freeDrawMode) currentDrawGroupRef.current = null;
  }, [freeDrawMode]);

  const currentDesign = () => ({
    version: DESIGN_VERSION,
    name: designName,
    selectedBody,
    placedObjects,
    lines,
    bodySizeMultiplier,
    stageSize,
    currentColor,
    drawingColor,
    brushSize,
    recentColors,
    history,
    redoHistory,
    timestamp: Date.now(),
  });

  const unsavedRef = useRef(false);
  // Save the design in this browser. Returns whether it worked.
  const persistDesign = () => {
    const saved = storeDesign(currentDesign());
    if (saved) unsavedRef.current = false;
    return saved;
  };

  // Autosave: a second after the last change, and when they leave the page.
  const autosaveRef = useRef(null);
  const persistRef = useRef(null); // The newest persistDesign, for after a wait.
  const autosaveFailedRef = useRef(false);
  useEffect(() => {
    persistRef.current = persistDesign;
    autosaveRef.current = () => {
      if (!unsavedRef.current) return;
      const failed = !persistDesign();
      if (failed && !autosaveFailedRef.current) tell({ title: 'couldn’t autosave', message: NO_ROOM });
      autosaveFailedRef.current = failed;
    };
  });
  const seenDesignRef = useRef(null);
  useEffect(() => {
    const seen = seenDesignRef.current;
    const now = { settledCount, pieces: [selectedBody, placedObjects, lines, bodySizeMultiplier, designName] };
    seenDesignRef.current = now;
    if (seen?.settledCount === settledCount && now.pieces.some((piece, i) => piece !== seen.pieces[i])) unsavedRef.current = true;
    if (!unsavedRef.current) return;
    const timer = setTimeout(() => autosaveRef.current(), 1000);
    return () => clearTimeout(timer);
  }, [settledCount, selectedBody, placedObjects, lines, bodySizeMultiplier, designName]);
  useEffect(() => {
    const saveNow = () => autosaveRef.current();
    const onHide = () => { if (document.hidden) saveNow(); };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', saveNow);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', saveNow);
      saveNow();
    };
  }, []);

  const handleSaveDesign = () => {
    if (!persistDesign()) {
      tell({ title: 'couldn’t save your design', message: NO_ROOM });
      return;
    }

    // Track creature save
    trackEvent('creature_saved', {
      object_count: placedObjects.length,
      has_body: !!selectedBody,
      has_drawing: lines.length > 0,
    });

    tell({ title: 'design saved!' });
  };


  // Handle responsive canvas sizing
  useEffect(() => {
    let lastWidth = window.innerWidth;
    let initialHeight = null;

    const updateSize = () => {
      if (containerRef.current) {
        const containerWidth = containerRef.current.offsetWidth;
        // Under the pixel theme the canvas container has a 3px inset frame + small
        // padding; subtract it so the Konva canvas sits inside the box outline
        // instead of overflowing it.
        const frameInset = currentTheme?.layout === 'pixel' ? 12 : 0;

        // Store initial height on first load to prevent changes from mobile address bar
        if (initialHeight === null) {
          initialHeight = window.innerHeight - 200;
        }

        const size = {
          width: Math.min(containerWidth - frameInset, 800),
          height: Math.max(initialHeight, 400),
        };
        const from = designSizeRef.current;
        if (from && (from.width !== size.width || from.height !== size.height)) {
          const { resizeObjects, resizeLines, resizeHistory } = resizeDesign(from, size);
          setPlacedObjects(resizeObjects);
          setLines(resizeLines);
          setHistory(resizeHistory);
          setRedoHistory(resizeHistory);
          setSettledCount(n => n + 1);
        }
        designSizeRef.current = size;
        setStageSize(size);
      }
    };

    const handleResize = () => {
      // Only update if width changed (actual rotation/resize), not height (mobile address bar)
      const currentWidth = window.innerWidth;
      if (currentWidth !== lastWidth) {
        lastWidth = currentWidth;
        // Reset initial height on orientation change
        initialHeight = null;
        updateSize();
      }
    };

    updateSize();
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  // Save current state to history. Only uploads change the name, so only their steps
  // have one. Otherwise undoing an edit would undo a name typed after it.
  const saveToHistory = (extra = {}) => {
    setHistory([...history, {
      placedObjects: [...placedObjects],
      lines: [...lines],
      selectedBody: selectedBody ? { ...selectedBody } : null,
      bodySizeMultiplier,
      ...extra,
    }]);
    // Clear redo history when new changes are made
    setRedoHistory([]);
  };

  // For a stroke that was called off, or an eraser that touched nothing.
  const dropStrokeStep = () => {
    setHistory(prev => prev.slice(0, -1));
    setRedoHistory(redoBeforeStrokeRef.current);
  };

  // Undo last action
  const handleUndo = () => {
    if (history.length === 0) return;

    const lastState = history[history.length - 1];
    const hasName = lastState.name !== undefined;
    // Save current state to redo history before undoing
    setRedoHistory([...redoHistory, {
      placedObjects: [...placedObjects],
      lines: [...lines],
      selectedBody: selectedBody ? { ...selectedBody } : null,
      bodySizeMultiplier,
      ...(hasName && { name: designName }),
    }]);

    if (hasName) setDesignName(lastState.name);
    setPlacedObjects(lastState.placedObjects);
    setLines(lastState.lines);
    setSelectedBody(lastState.selectedBody);
    if (lastState.bodySizeMultiplier !== undefined) {
      setBodySizeMultiplier(lastState.bodySizeMultiplier);
    }
    setHistory(history.slice(0, -1));
    setSelectedId(null);
  };

  // Redo last undone action
  const handleRedo = () => {
    if (redoHistory.length === 0) return;

    const lastRedoState = redoHistory[redoHistory.length - 1];
    const hasName = lastRedoState.name !== undefined;
    // Save current state to history before redoing
    setHistory([...history, {
      placedObjects: [...placedObjects],
      lines: [...lines],
      selectedBody: selectedBody ? { ...selectedBody } : null,
      bodySizeMultiplier,
      ...(hasName && { name: designName }),
    }]);

    if (hasName) setDesignName(lastRedoState.name);
    setPlacedObjects(lastRedoState.placedObjects);
    setLines(lastRedoState.lines);
    setSelectedBody(lastRedoState.selectedBody);
    if (lastRedoState.bodySizeMultiplier !== undefined) {
      setBodySizeMultiplier(lastRedoState.bodySizeMultiplier);
    }
    setRedoHistory(redoHistory.slice(0, -1));
    setSelectedId(null);
  };

  // Ctrl+Z undoes, and Ctrl+Y or Ctrl+Shift+Z redoes. On a Mac, Cmd works too.
  useEffect(() => {
    const onKey = (e) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;
      // Text boxes have their own undo.
      if (isTyping(e) || document.querySelector('[aria-modal="true"]')) return;
      e.preventDefault();
      // Not in the middle of drawing, moving, or resizing something.
      if (isDrawing || dragRef.current || transformerRef.current?.isTransforming()) return;
      if (key === 'y' || e.shiftKey) handleRedo();
      else handleUndo();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handleBodySelect = (body) => {
    const color = body.color || '#ffffff';
    // Choosing the same body again only does something if it was recolored.
    if (body.id === selectedBody?.id && color === selectedBody.color && body.outlineColor === selectedBody.outlineColor) return;
    setHistory(prev => [...prev, {
      placedObjects: placedObjects,
      lines: lines,
      selectedBody: selectedBody ? { ...selectedBody } : null,
    }]);
    setRedoHistory([]);
    setSelectedBody({ ...body, color });
    // Strokes stuck to the old body would be clipped to the new silhouette.
    if (body.id !== selectedBody?.id) {
      setLines(prev => (prev.some(l => l.attachedTo === 'body') ? prev.filter(l => l.attachedTo !== 'body') : prev));
    }

    // Track body selection
    trackEvent('body_selected', {
      body_type: body.id,
      body_name: body.name,
    });

    // Set default body size based on screen width if not already set
    if (bodySizeMultiplier === null) {
      const isMobile = window.innerWidth < 1024; // lg breakpoint
      setBodySizeMultiplier(isMobile ? 0.92 : 0.85); // Larger on both mobile and desktop
    }
  };

  const handleAddObject = (part) => {
    setHistory(prev => [...prev, {
      placedObjects: placedObjects,
      lines: lines,
      selectedBody: selectedBody ? { ...selectedBody } : null,
    }]);
    setRedoHistory([]);

    // Calculate responsive initial size
    const screenSize = Math.min(stageSize.width, stageSize.height);
    const isDesktop = window.innerWidth >= 1024; // lg breakpoint
    // Identify part types
    const isFaceplate = part.id.startsWith('acc-faceplate');
    const isFacial = part.id.startsWith('facial');
    const isAccessory = part.id.startsWith('acc-');
    const isLimb = part.id.startsWith('limbs-');
    const isEarWingTail = part.id.startsWith('ear') || part.id.startsWith('tail');
    const isBiggerPart = isAccessory || isLimb || isEarWingTail;

    // Determine initial size based on part type
    let initialSize;
    if (isFaceplate) {
      // Faceplates should be large
      initialSize = isDesktop ? screenSize * 0.25 : screenSize * 0.30;
    } else if (isLimb) {
      // Limbs are much smaller
      initialSize = isDesktop ? screenSize * 0.1 : screenSize * 0.15;
    } else if (isFacial) {
      // Facial features smaller for all screen sizes
      initialSize = isDesktop ? screenSize * 0.12 : screenSize * 0.14;
    } else {
      // Other accessories
      initialSize = isDesktop
        ? (isBiggerPart ? screenSize * 0.12 : screenSize * 0.18)
        : (isBiggerPart ? screenSize * 0.1 : screenSize * 0.18);
    }

    // The cape starts scaled up, wide enough to show on both sides of a body.
    // Scaling it instead of adding to initialSize keeps its outline thin.
    const startScale = 1.3 * (part.id === 'acc-cape' ? (isDesktop ? 3 : 3.6) : 1);

    const newObject = {
      id: `${part.id}-${Date.now()}`,
      type: part.id,
      x: stageSize.width / 2,
      y: stageSize.height / 2,
      svgPath: part.canvasPath,
      rotation: 0,
      width: initialSize,
      height: initialSize,
      scaleX: startScale,
      scaleY: startScale,
      artScale: { x: 1.3, y: 1.3 }, // The size that shows the original art.
      flipped: false,
      color: currentColor,
      outlineColor: currentOutlineColor,
      zIndex: topZIndex(placedObjects, drawings),
    };
    setPlacedObjects(prev => [...prev, newObject]);
  };

  const handleFlip = () => {
    if (!selectedPart && !selectedDrawing) return;
    saveToHistory();
    if (selectedDrawing) setLines(prev => flipDrawing(prev, selectedId));
    else handleObjectChange(selectedId, { ...selectedPart, flipped: !selectedPart.flipped });
  };

  const handleMoveLayer = (direction) => {
    if (!selectedId) return;
    const scene = getScene();
    const next = moveInStack(order, selectedId, direction, (a, b) => itemsOverlap(scene, a, b));
    const withoutBody = (ids) => ids.filter(id => id !== BODY).join();
    // Passing the body changes nothing on screen until there is one.
    if (next === order || (!selectedBody && withoutBody(next) === withoutBody(order))) return;
    saveToHistory();
    const restacked = restack(next, placedObjects, lines);
    setPlacedObjects(restacked.placedObjects);
    setLines(restacked.lines);
  };

  // Deleting a part also drops the strokes attached to it.
  const deleteItem = (id) => {
    saveToHistory();
    setPlacedObjects(prev => prev.filter(o => o.id !== id));
    setLines(prev => removeDrawing(prev, id).filter(l => l.attachedTo !== id));
    setSelectedId(null);
  };

  // The canvas can be resized while the question is up, so this uses the newest deleteItem.
  const deleteItemRef = useRef(null);
  useEffect(() => { deleteItemRef.current = deleteItem; });
  const handleDelete = async () => {
    const id = selectedId;
    if (await ask({
      title: selectedDrawing ? 'delete this drawing?' : 'delete this object?',
      message: '(you can undo this later :3)',
      confirm: 'delete',
      cancel: 'keep it',
      danger: true,
    })) deleteItemRef.current(id);
  };

  const handleToggleLock = () => {
    if (!selectedPart && !selectedDrawing) return;
    saveToHistory();
    if (selectedDrawing) setLines(prev => lockDrawing(prev, selectedId, !selectedLocked));
    else handleObjectChange(selectedId, { ...selectedPart, locked: !selectedLocked });
  };

  const handleObjectChange = (id, newAttrs) => {
    setPlacedObjects(prev =>
      prev.map((obj) => (obj.id === id ? newAttrs : obj))
    );
  };

  // Track recently used colors, most recent first
  const addRecentColor = (color) => {
    const normalized = color.slice(0, 7).toLowerCase(); // Strip alpha, normalize
    setRecentColors(prev => {
      const filtered = prev.filter(c => c.toLowerCase() !== normalized);
      return [normalized, ...filtered].slice(0, RECENT_COLORS_SHOWN);
    });
  };

  const swatches = [...new Set([...recentColors.map(plainColor), ...DEFAULT_RECENT_COLORS])].slice(0, RECENT_COLORS_SHOWN);

  const handleObjectColorChange = (newColor) => {
    setCurrentColor(newColor);
    addRecentColor(newColor);
    if (selectedPart && plainColor(selectedPart.color) !== plainColor(newColor)) {
      saveToHistory();
      handleObjectChange(selectedId, { ...selectedPart, color: newColor });
    }
  };

  const handleObjectOutlineColorChange = (newColor) => {
    setCurrentOutlineColor(newColor);
    addRecentColor(newColor);
    if (selectedPart && plainColor(selectedPart.outlineColor) !== plainColor(newColor)) {
      saveToHistory();
      handleObjectChange(selectedId, { ...selectedPart, outlineColor: newColor });
    }
  };

  const handleDrawingColorChange = (newColor) => {
    setDrawingColor(newColor);
    addRecentColor(newColor);
  };

  // Changes every line of one color in the selected drawing.
  const handleDrawingRowChange = (from, to) => {
    addRecentColor(to);
    if (plainColor(from) === plainColor(to)) return;
    saveToHistory();
    setLines(prev => recolorDrawing(prev, selectedId, from, to));
  };

  const handleBodyColorChange = (newColor) => {
    addRecentColor(newColor);
    if (selectedBody && plainColor(selectedBody.color) !== plainColor(newColor)) {
      saveToHistory();
      setSelectedBody({ ...selectedBody, color: newColor });
    }
  };

  const handleBodyOutlineColorChange = (newColor) => {
    addRecentColor(newColor);
    if (selectedBody && plainColor(selectedBody.outlineColor) !== plainColor(newColor)) {
      saveToHistory();
      setSelectedBody({ ...selectedBody, outlineColor: newColor });
    }
  };

  const handleDuplicate = () => {
    if (!selectedPart && !selectedDrawing) return;
    saveToHistory();
    const id = `${selectedDrawing ? 'draw' : selectedPart.type}-${Date.now()}`;
    let objects = placedObjects;
    let nextLines;
    if (selectedDrawing) {
      nextLines = duplicateDrawing(lines, selectedId, id);
    } else {
      objects = [...placedObjects, { ...selectedPart, id, x: selectedPart.x + 20, y: selectedPart.y + 20, locked: false }];
      const attached = lines.filter(l => l.attachedTo === selectedId);
      nextLines = [...lines, ...attached.map((l, i) => ({ ...l, attachedTo: id, strokeId: `${id}-${i}` }))];
    }
    // The copy goes just in front of the original.
    const restacked = restack(order.flatMap(other => (other === selectedId ? [other, id] : [other])), objects, nextLines);
    setPlacedObjects(restacked.placedObjects);
    setLines(restacked.lines);
    setSelectedId(id);
  };

  // Zoom and pan handlers
  const handleZoom = (direction) => {
    const scaleBy = 1.1;
    const stage = stageRef.current;
    if (!stage) return;

    const oldScale = stageScale;
    const newScale = direction === 'in'
      ? Math.min(oldScale * scaleBy, 5) // Max zoom 5x
      : Math.max(oldScale / scaleBy, 0.5); // Min zoom 0.5x

    // Zoom towards center
    const centerX = stageSize.width / 2;
    const centerY = stageSize.height / 2;

    const mousePointTo = {
      x: (centerX - stagePosition.x) / oldScale,
      y: (centerY - stagePosition.y) / oldScale,
    };

    const newPos = {
      x: centerX - mousePointTo.x * newScale,
      y: centerY - mousePointTo.y * newScale,
    };

    setStageScale(newScale);
    setStagePosition(newPos);
  };

  const handleResetView = () => {
    setStageScale(1);
    setStagePosition({ x: 0, y: 0 });
  };

  const handleWheel = (e) => {
    e.evt.preventDefault();

    const stage = stageRef.current;
    if (!stage) return;

    const scaleBy = 1.05;
    const oldScale = stageScale;

    // Get pointer position relative to stage
    const pointer = stage.getPointerPosition();

    const mousePointTo = {
      x: (pointer.x - stagePosition.x) / oldScale,
      y: (pointer.y - stagePosition.y) / oldScale,
    };

    const direction = e.evt.deltaY > 0 ? -1 : 1;
    const newScale = direction > 0
      ? Math.min(oldScale * scaleBy, 5)
      : Math.max(oldScale / scaleBy, 0.5);

    const newPos = {
      x: pointer.x - mousePointTo.x * newScale,
      y: pointer.y - mousePointTo.y * newScale,
    };

    setStageScale(newScale);
    setStagePosition(newPos);
  };

  // Space pans the canvas.
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.code === 'Space' && !e.repeat && !isTyping(e)) {
        e.preventDefault();
        setSpacePressed(true);
      }
    };

    const handleKeyUp = (e) => {
      if (e.code === 'Space' && !isTyping(e)) {
        e.preventDefault();
        setSpacePressed(false);
        setIsPanning(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  const handleStageMouseDown = (e) => {
    // Enable panning with middle mouse button, when space is held, or when pan mode is active
    if (e.evt.button === 1 || spacePressed || panMode) {
      e.evt.preventDefault();
      setIsPanning(true);
      return;
    }

    // Otherwise handle normal mouse down
    handleMouseDown(e);
  };

  const handleStageMouseUp = (e) => {
    if (isPanning) {
      setIsPanning(false);
      return;
    }
    handleMouseUp(e);
  };

  const handleStageMouseMove = (e) => {
    if (isPanning) {
      const stage = stageRef.current;
      if (!stage) return;

      const pointer = stage.getPointerPosition();
      const dx = pointer.x - (stage.getPointerPosition().x - e.evt.movementX);
      const dy = pointer.y - (stage.getPointerPosition().y - e.evt.movementY);

      setStagePosition({
        x: stagePosition.x + e.evt.movementX,
        y: stagePosition.y + e.evt.movementY,
      });
      return;
    }

    handleMouseMove(e);
  };

  // Keep refs in sync with state
  useEffect(() => {
    stageScaleRef.current = stageScale;
    stagePositionRef.current = stagePosition;
    panModeRef.current = panMode;
  }, [stageScale, stagePosition, panMode]);

  // Improved touch gestures: simultaneous pinch-to-zoom and two-finger pan using refs for smooth performance
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    let lastDist = null;
    let lastCenter = null;

    const getDistance = (p1, p2) => {
      return Math.sqrt(Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2));
    };

    const getCenter = (p1, p2) => {
      return {
        x: (p1.x + p2.x) / 2,
        y: (p1.y + p2.y) / 2,
      };
    };

    const handleTouchStart = (e) => {
      const touches = e.touches;
      viewGestureRef.current = touches.length > 1;
      if (panModeRef.current && touches.length === 1) {
        lastCenter = { x: touches[0].clientX, y: touches[0].clientY };
      }
      if (touches && touches.length === 2) {
        e.preventDefault();
        e.stopPropagation();

        const p1 = { x: touches[0].clientX, y: touches[0].clientY };
        const p2 = { x: touches[1].clientX, y: touches[1].clientY };

        lastDist = getDistance(p1, p2);
        lastCenter = getCenter(p1, p2);
      }
      // Don't prevent default for single-finger touches - let them pass through
    };

    const handleTouchMove = (e) => {
      const touches = e.touches;

      // Hand tool: one finger moves the view.
      if (panModeRef.current && touches.length === 1 && lastCenter && !viewGestureRef.current) {
        e.preventDefault();
        const point = { x: touches[0].clientX, y: touches[0].clientY };
        const newPos = {
          x: stagePositionRef.current.x + point.x - lastCenter.x,
          y: stagePositionRef.current.y + point.y - lastCenter.y,
        };
        stagePositionRef.current = newPos;
        setStagePosition(newPos);
        lastCenter = point;
        return;
      }

      if (touches && touches.length === 2) {
        e.preventDefault();
        e.stopPropagation();

        const p1 = { x: touches[0].clientX, y: touches[0].clientY };
        const p2 = { x: touches[1].clientX, y: touches[1].clientY };

        const newCenter = getCenter(p1, p2);
        const newDist = getDistance(p1, p2);

        if (lastDist === null || lastCenter === null) {
          lastDist = newDist;
          lastCenter = newCenter;
          return;
        }

        const stageBox = stage.container().getBoundingClientRect();

        // Read current values from refs instead of stale closures
        const currentScale = stageScaleRef.current;
        const currentPosition = stagePositionRef.current;

        // Calculate the scale change from pinch
        const scaleChange = newDist / lastDist;
        let newScale = currentScale * scaleChange;
        newScale = Math.max(0.5, Math.min(newScale, 10));

        // Calculate the content point under the last gesture center
        const contentX = (lastCenter.x - stageBox.left - currentPosition.x) / currentScale;
        const contentY = (lastCenter.y - stageBox.top - currentPosition.y) / currentScale;

        // Calculate new position to keep content point under new center after zoom
        let newX = newCenter.x - stageBox.left - contentX * newScale;
        let newY = newCenter.y - stageBox.top - contentY * newScale;

        const newPos = {
          x: newX,
          y: newY,
        };

        // Update refs immediately for next touch event
        stageScaleRef.current = newScale;
        stagePositionRef.current = newPos;

        // Update state directly (no requestAnimationFrame for immediate response)
        setStageScale(newScale);
        setStagePosition(newPos);

        lastDist = newDist;
        lastCenter = newCenter;
      }
      // Don't prevent default for single-finger touches - let them pass through
    };

    const handleTouchEnd = (e) => {
      if (!e.touches || e.touches.length < 2) {
        lastDist = null;
        lastCenter = null;
      }
    };

    const stageContainer = stage.container();
    stageContainer.addEventListener('touchstart', handleTouchStart, { passive: false });
    stageContainer.addEventListener('touchmove', handleTouchMove, { passive: false });
    stageContainer.addEventListener('touchend', handleTouchEnd, { passive: false });
    stageContainer.addEventListener('touchcancel', handleTouchEnd, { passive: false });

    return () => {
      stageContainer.removeEventListener('touchstart', handleTouchStart);
      stageContainer.removeEventListener('touchmove', handleTouchMove);
      stageContainer.removeEventListener('touchend', handleTouchEnd);
      stageContainer.removeEventListener('touchcancel', handleTouchEnd);
    };
  }, []); // No dependencies - event listeners set up once and use refs

  // Note: Removed global touch scroll prevention as it was too broad and prevented
  // scrolling on the control panel and clicking buttons on mobile.
  // The canvas handles touch events properly through Konva's touch handlers.

  // Fill tool: recolor the drawn stroke under (px, py) plus every stroke of
  // the same color that touches it, directly or through other same-colored
  // strokes, across all drawing instances and attached drawings. Everything is
  // compared in content (world) coordinates.
  const handleFillAt = (px, py) => {
    const targets = attachTargetsRef.current;
    // World-space geometry per line; null for erasers and orphaned attachments.
    const geo = lines.map((l) => {
      if (l.eraser) return null;
      if (!l.attachedTo) return { points: l.points, size: l.size || 1 };
      const t = targets.get(l.attachedTo);
      if (!t) return null;
      const points = [];
      for (let i = 0; i + 1 < l.points.length; i += 2) {
        points.push(...toWorld(t, l.points[i], l.points[i + 1]));
      }
      return { points, size: (l.size || 1) * targetScale(t) };
    });

    // Shortest distance from point (px,py) to line segment (x1,y1)-(x2,y2).
    const distToSegment = (x1, y1, x2, y2) => {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const lenSq = dx * dx + dy * dy;
      let t = lenSq === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / lenSq;
      t = Math.max(0, Math.min(1, t));
      const cx = x1 + t * dx;
      const cy = y1 + t * dy;
      return Math.hypot(px - cx, py - cy);
    };

    let targetIdx = -1;
    let targetDist = Infinity;
    geo.forEach((g, idx) => {
      if (!g) return;
      const pts = g.points;
      // Click tolerance scales with the stroke so thin lines stay clickable.
      // Distances are measured to the stroke's edge, so a thick stroke under
      // the cursor beats a thin one whose center line happens to be closer.
      const half = g.size / 2;
      const threshold = 8;
      if (pts.length === 2) {
        const d = Math.hypot(px - pts[0], py - pts[1]) - half;
        if (d < threshold && d < targetDist) { targetDist = d; targetIdx = idx; }
        return;
      }
      for (let i = 0; i + 3 < pts.length; i += 2) {
        const d = distToSegment(pts[i], pts[i + 1], pts[i + 2], pts[i + 3]) - half;
        if (d < threshold && d < targetDist) { targetDist = d; targetIdx = idx; }
      }
    });

    if (targetIdx === -1) return; // clicked empty space — nothing to fill

    // Stamp each same-colored stroke onto a coarse grid; strokes that share a
    // cell touch. Union-find then collects everything connected to the target.
    const colorOf = (l) => (l.color || '').toLowerCase();
    const color = colorOf(lines[targetIdx]);
    const candidates = [];
    geo.forEach((g, idx) => {
      if (g && colorOf(lines[idx]) === color) candidates.push(idx);
    });

    const CELL = 4;
    const cellOwners = new Map();
    for (const idx of candidates) {
      const { points, size } = geo[idx];
      const r = size / 2;
      const reach = r + CELL * 0.71; // cell half-diagonal
      // Stamps every half radius still cover the stroke without gaps.
      const step = Math.max(CELL / 2, r / 2);
      const stamp = (x, y) => {
        for (let cx = Math.floor((x - r) / CELL); cx <= Math.floor((x + r) / CELL); cx++) {
          for (let cy = Math.floor((y - r) / CELL); cy <= Math.floor((y + r) / CELL); cy++) {
            const ddx = (cx + 0.5) * CELL - x;
            const ddy = (cy + 0.5) * CELL - y;
            if (ddx * ddx + ddy * ddy > reach * reach) continue;
            const key = (cx + 32768) * 65536 + (cy + 32768);
            const owners = cellOwners.get(key);
            // Strokes are stamped one at a time, so a repeat stamp by this
            // stroke always shows up as the last owner.
            if (!owners) cellOwners.set(key, [idx]);
            else if (owners[owners.length - 1] !== idx) owners.push(idx);
          }
        }
      };
      stamp(points[0], points[1]);
      for (let i = 0; i + 3 < points.length; i += 2) {
        const x1 = points[i], y1 = points[i + 1], x2 = points[i + 2], y2 = points[i + 3];
        const steps = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / step));
        for (let k = 1; k <= steps; k++) {
          stamp(x1 + (x2 - x1) * k / steps, y1 + (y2 - y1) * k / steps);
        }
      }
    }

    const parent = new Map(candidates.map(i => [i, i]));
    const find = (i) => {
      while (parent.get(i) !== i) {
        parent.set(i, parent.get(parent.get(i)));
        i = parent.get(i);
      }
      return i;
    };
    for (const owners of cellOwners.values()) {
      for (let k = 1; k < owners.length; k++) {
        const a = find(owners[0]);
        const b = find(owners[k]);
        if (a !== b) parent.set(a, b);
      }
    }
    const root = find(targetIdx);
    const fillSet = new Set(candidates.filter(i => find(i) === root));
    if (color === drawingColor.toLowerCase()) return; // already this color

    saveToHistory();
    setLines(prev => prev.map((l, i) => (fillSet.has(i) ? { ...l, color: drawingColor } : l)));
  };

  const isInTrash = (x, y, scale) => {
    // From the design's coordinates to the screen's, where the trash can is.
    const screenX = x * stageScale + stagePosition.x;
    const screenY = y * stageScale + stagePosition.y;
    const distance = Math.hypot(screenX - 30, screenY - (stageSize.height - 30));
    // Generous detection radius so finger drags reliably register a delete.
    return distance < Math.min(70 + (Math.max(scale - 1, 0) * 40), 130);
  };

  // Everything on the canvas, for finding what's at a point.
  const getScene = () => ({
    order,
    targets: attachTargetsRef.current,
    drawings: new Map(drawings.map(d => [d.groupId, d])),
  });
  const pickAt = (pos) => itemsAt(
    getScene(),
    { x: (pos.x - stagePosition.x) / stageScale, y: (pos.y - stagePosition.y) / stageScale },
    { scale: stageScale },
  );

  const isInSelectionBox = (pos) => {
    const node = getNode(selectedId);
    if (!node) return false;
    const point = node.getAbsoluteTransform().copy().invert().point(pos);
    const box = node.getClientRect({ skipTransform: true });
    const scale = node.getAbsoluteScale();
    const padding = transformerRef.current?.padding() ?? 0;
    const padX = padding / Math.abs(scale.x);
    const padY = padding / Math.abs(scale.y);
    return point.x >= box.x - padX && point.x <= box.x + box.width + padX
      && point.y >= box.y - padY && point.y <= box.y + box.height + padY;
  };

  const startPress = (e) => {
    // A second finger means zooming. Put back anything the first one was changing.
    if (e.evt.touches?.length > 1) {
      pressRef.current = null;
      if (dragRef.current) {
        const { node } = dragRef.current;
        dragRef.current.canceled = true;
        transformerRef.current?.stopDrag();
        node.stopDrag();
      }
      if (transformerRef.current?.isTransforming()) {
        transformCanceledRef.current = true;
        transformerRef.current.stopTransform(); // Calls the finish functions below.
        transformCanceledRef.current = false;
      }
      return;
    }
    if (e.evt.button || partsLocked || e.target.hasName('_anchor')) return;
    const pos = e.target.getStage().getPointerPosition();
    // The selected item moves from anywhere in its box, even behind other things.
    // Anything else has to be visible, so dragging across the body moves nothing.
    const dragId = !selectedLocked && isInSelectionBox(pos) ? selectedId : pickAt(pos).find(item => !item.hidden)?.id;
    pressRef.current = { x: pos.x, y: pos.y, dragId };
  };

  const continuePress = (e) => {
    const press = pressRef.current;
    if (!press?.dragId || dragRef.current) return;
    if (e.evt.type === 'mousemove' && !e.evt.buttons) {
      pressRef.current = null; // They let go outside the canvas.
      return;
    }
    const pos = e.target.getStage().getPointerPosition();
    const dx = pos.x - press.x;
    const dy = pos.y - press.y;
    // Low threshold so finger drags register reliably on mobile.
    if (Math.hypot(dx, dy) <= 3) return;
    const node = getNode(press.dragId);
    pressRef.current = null;
    lastTapRef.current = null;
    if (!node) return;
    if (isLocked(press.dragId)) {
      setSelectedId(press.dragId); // Shows that it's locked, and the button to unlock it.
      return;
    }
    const origin = node.position();
    dragRef.current = { id: press.dragId, node, origin, canceled: false };
    setSelectedId(press.dragId);
    // Catch up with the pointer before Konva takes over.
    node.position({ x: origin.x + dx / stageScale, y: origin.y + dy / stageScale });
    node.startDrag(e);
  };

  const endPress = (e) => {
    const press = pressRef.current;
    pressRef.current = null;
    if (!press) return;
    const pos = e.target.getStage().getPointerPosition();
    if (Math.hypot(pos.x - press.x, pos.y - press.y) >= 5) return;

    const now = Date.now();
    const last = lastTapRef.current;
    const repeat = last && last.id === selectedId && Math.hypot(pos.x - last.x, pos.y - last.y) <= 12;
    if (repeat && now - last.time < 350) return; // A quick double tap counts once.
    const ids = pickAt(pos).map(item => item.id);
    // Tapping the same spot again picks the next item behind.
    const id = ids[repeat ? (ids.indexOf(selectedId) + 1) % ids.length : 0] ?? null;
    lastTapRef.current = id && { x: pos.x, y: pos.y, time: now, id };
    setSelectedId(id);
  };

  // Konva calls this after handleMouseUp.
  const finishDrag = () => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag) return;
    if (drag.canceled) {
      drag.node.position(drag.origin);
      return;
    }
    const { x, y } = drag.node.position();
    const object = placedObjects.find(o => o.id === drag.id);
    const drawing = drawings.find(d => d.groupId === drag.id);
    const box = drawing && inkBounds(drawing.lines);
    if (drawing) drag.node.position(drag.origin); // Its points move instead.
    const middle = drawing ? [box.x + box.width / 2 + x, box.y + box.height / 2 + y] : [x, y];
    const scale = object ? Math.max(Math.abs(object.scaleX || 1), Math.abs(object.scaleY || 1)) : 1;
    if (isInTrash(...middle, scale)) {
      deleteItem(drag.id);
      return;
    }
    saveToHistory();
    if (drawing) setLines(prev => transformDrawing(prev, drag.id, [1, 0, 0, 1, x, y]));
    else handleObjectChange(drag.id, { ...object, x, y });
  };

  const finishDrawingTransform = (groupId, matrix) => {
    if (transformCanceledRef.current || matrix.every((v, i) => v === [1, 0, 0, 1, 0, 0][i])) return;
    saveToHistory();
    setLines(prev => transformDrawing(prev, groupId, matrix));
  };

  const finishPartTransform = (object, node, size) => {
    if (transformCanceledRef.current) {
      node.setAttrs({
        x: object.x,
        y: object.y,
        scaleX: (object.scaleX || 1) * (object.flipped ? -1 : 1),
        scaleY: object.scaleY || 1,
        rotation: object.rotation || 0,
        skewX: 0,
        skewY: 0,
      });
      return;
    }
    // Pressing a handle without dragging it changes nothing.
    if (node.x() === object.x && node.y() === object.y && node.rotation() === (object.rotation || 0)
      && Math.abs(node.scaleX()) === Math.abs(object.scaleX || 1) && node.scaleY() === (object.scaleY || 1)) return;
    saveToHistory();
    // Konva turns a flipped part into one that's upside down and turned halfway
    // around. That looks the same, but parts keep their flip separate.
    if (node.scaleY() < 0) {
      node.setAttrs({
        scaleX: -node.scaleX(),
        scaleY: -node.scaleY(),
        rotation: node.rotation() > 0 ? node.rotation() - 180 : node.rotation() + 180,
      });
    }
    handleObjectChange(object.id, {
      ...object,
      x: node.x(),
      y: node.y(),
      scaleX: Math.abs(node.scaleX()),
      scaleY: node.scaleY(),
      flipped: node.scaleX() < 0,
      rotation: node.rotation(),
      ...size,
    });
  };

  // Frontmost part (or the body) with an opaque pixel at content point (x, y).
  const findTargetAt = (x, y) => order.findLast((id) => {
    const target = attachTargetsRef.current.get(id);
    return target && isOpaqueAt(target, x, y);
  });

  const handleMouseDown = (e) => {
    // Prevent default touch behavior to avoid scrolling
    if (e.evt && e.evt.type && e.evt.type.startsWith('touch')) {
      e.evt.preventDefault();
    }

    // Track mouse/touch down position
    const stage = e.target.getStage();
    const pos = stage.getPointerPosition();
    mouseDownPos.current = { x: pos.x, y: pos.y, time: Date.now(), onPart: false };

    // Check if clicking on the undo button (let it handle its own click)
    const clickedNode = e.target;
    if (clickedNode.attrs && clickedNode.attrs.id === 'undo-button') {
      return;
    }

    // Check if clicking on free draw controls (prevent drawing on the controls)
    if (clickedNode.attrs && clickedNode.attrs.id && clickedNode.attrs.id.startsWith('freedraw-')) {
      return;
    }

    // Check if clicking on canvas control buttons (zoom, pan, reset)
    if (clickedNode.attrs && clickedNode.attrs.id && clickedNode.attrs.id.startsWith('canvas-button-')) {
      return;
    }

    if (!freeDrawMode) {
      startPress(e);
      return;
    }
    const picked = pickAt(pos).find(item => placedObjects.some(o => o.id === item.id));
    mouseDownPos.current.onPart = !!picked && !picked.hidden;

    // Fill tool: recolor the clicked stroke's color group instead of drawing.
    if (fillMode) {
      const transformedX = (pos.x - stagePosition.x) / stageScale;
      const transformedY = (pos.y - stagePosition.y) / stageScale;
      handleFillAt(transformedX, transformedY);
      return;
    }

    // Don't start drawing if it's a multi-touch gesture (pinch-to-zoom)
    if (e.evt && e.evt.touches && e.evt.touches.length > 1) {
      return;
    }

    // Don't start drawing immediately - wait a tiny bit to see if a second finger comes down
    // This prevents the initial dot when starting a pinch-to-zoom gesture
    const touchTimeout = setTimeout(() => {
      // Double-check we're still in single-touch mode
      if (e.evt && e.evt.touches && e.evt.touches.length > 1) {
        return;
      }

      // Transform pointer position to account for zoom and pan
      const x = (pos.x - stagePosition.x) / stageScale;
      const y = (pos.y - stagePosition.y) / stageScale;
      const strokeId = `stroke-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const targets = attachTargetsRef.current;
      let newLines;

      if (eraserMode && !stayInside) {
        // Every drawing gets its own copy of the stroke, and so does every
        // part with strokes on it, so the erased spot moves with them.
        newLines = eraserCopies({ points: [x, y], color: drawingColor, size: brushSize, strokeId }, lines);
        const attachedIds = new Set(lines.filter(l => l.attachedTo && !l.eraser).map(l => l.attachedTo));
        for (const id of attachedIds) {
          const t = targets.get(id);
          if (!t) continue;
          newLines.push({
            points: toLocal(t, x, y),
            color: drawingColor,
            size: brushSize / targetScale(t),
            eraser: true,
            attachedTo: id,
            strokeId,
          });
        }
      } else if (stayInside) {
        // Pen or eraser stroke confined to the part it starts on. An attached
        // eraser only affects that part's attached drawing.
        const id = findTargetAt(x, y);
        if (!id) return; // Started outside every part: nothing to stay inside.
        const t = targets.get(id);
        newLines = [{
          points: toLocal(t, x, y),
          color: drawingColor,
          size: brushSize / targetScale(t),
          eraser: eraserMode,
          attachedTo: id,
          strokeId,
        }];
      } else {
        // Start a new drawing instance (group) on the first stroke after
        // entering free-draw mode. Its zIndex sits above everything currently
        // on the canvas so the new drawing renders on top.
        if (!currentDrawGroupRef.current) {
          currentDrawGroupRef.current = {
            id: `draw-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            zIndex: topZIndex(placedObjects, drawings),
          };
        }
        const { id: groupId, zIndex: firstZIndex } = currentDrawGroupRef.current;
        const zIndex = drawings.find(d => d.groupId === groupId)?.zIndex ?? firstZIndex;
        newLines = [{
          points: [x, y],
          color: drawingColor,
          size: brushSize,
          eraser: false,
          groupId,
          zIndex,
          strokeId,
        }];
      }

      redoBeforeStrokeRef.current = redoHistory;
      saveToHistory();
      activeStrokeRef.current = strokeId;
      setIsDrawing(true);
      setLines(prev => [...prev, ...newLines]);
    }, 50); // 50ms delay to detect multi-touch

    // Store timeout so we can cancel it if needed
    if (!mouseDownPos.current.touchTimeout) {
      mouseDownPos.current.touchTimeout = touchTimeout;
    }
  };

  const handleMouseMove = (e) => {
    // Prevent default touch behavior to avoid scrolling
    if (e.evt && e.evt.type && e.evt.type.startsWith('touch')) {
      e.evt.preventDefault();
    }

    // Cancel pending draw timeout if multi-touch is detected
    if (e.evt && e.evt.touches && e.evt.touches.length > 1) {
      if (mouseDownPos.current && mouseDownPos.current.touchTimeout) {
        clearTimeout(mouseDownPos.current.touchTimeout);
        mouseDownPos.current.touchTimeout = null;
      }

      // Stop drawing if already started
      if (isDrawing) {
        setIsDrawing(false);
        // Remove the stroke that was just started (all of its lines)
        const strokeId = activeStrokeRef.current;
        activeStrokeRef.current = null;
        setLines(prev => prev.filter(l => l.strokeId !== strokeId));
        dropStrokeStep();
      }
      return;
    }

    if (!freeDrawMode) continuePress(e);
    if (!isDrawing) return;

    const stage = e.target.getStage();
    const point = stage.getPointerPosition();
    // Transform pointer position to account for zoom and pan
    const x = (point.x - stagePosition.x) / stageScale;
    const y = (point.y - stagePosition.y) / stageScale;
    const strokeId = activeStrokeRef.current;
    const targets = attachTargetsRef.current;
    setLines(prev => prev.map((l) => {
      if (l.strokeId !== strokeId) return l;
      if (!l.attachedTo) return { ...l, points: l.points.concat([x, y]) };
      const t = targets.get(l.attachedTo);
      return t ? { ...l, points: l.points.concat(toLocal(t, x, y)) } : l;
    }));
  };

  // Shows the note on the second quick tap in the same spot on a part. Dots drawn
  // in different spots don't count, and neither does dabbing with the eraser.
  const checkForSelectAttempt = (stage) => {
    const down = mouseDownPos.current;
    const previous = lastPartTapRef.current;
    lastPartTapRef.current = null;
    if (!down?.onPart || eraserMode || viewGestureRef.current) return;

    const pos = stage.getPointerPosition();
    const now = Date.now();
    if (now - down.time > 300 || Math.hypot(pos.x - down.x, pos.y - down.y) > 8) return;
    lastPartTapRef.current = { x: pos.x, y: pos.y, time: now };
    if (!previous || now - previous.time > 2000 || Math.hypot(pos.x - previous.x, pos.y - previous.y) > 25) return;

    const canvas = stage.container().getBoundingClientRect();
    const panel = containerRef.current.getBoundingClientRect();
    const x = canvas.left - panel.left + pos.x;
    const y = canvas.top - panel.top + pos.y;
    const halfWidth = 120;
    setDrawHint({ x: Math.max(halfWidth, Math.min(x, panel.width - halfWidth)), y, below: y < 150 });
  };

  const finishStroke = () => {
    // Clear any pending draw timeout
    if (mouseDownPos.current && mouseDownPos.current.touchTimeout) {
      clearTimeout(mouseDownPos.current.touchTimeout);
    }

    // Smooth the completed stroke (every line it spans) if we were drawing
    if (isDrawing) {
      const strokeId = activeStrokeRef.current;
      const inStroke = (l) => l.strokeId === strokeId;
      let changed = false;
      flushSync(() => setLines(prev => {
        const next = dropMissedErasers(prev.map(l => (
          inStroke(l) && l.points.length >= 6 ? { ...l, points: smoothDrawingStroke(l.points) } : l
        )), inStroke);
        changed = next.some(inStroke);
        if (!next.some(l => inStroke(l) && l.eraser)) return next;
        // Nothing could select a drawing with nothing left to see.
        return groupDrawings(next)
          .filter(d => d.lines.some(inStroke) && !visibleColors(d.lines).length)
          .reduce((left, d) => removeDrawing(left, d.groupId), next);
      }));
      if (!changed) dropStrokeStep();
    }
    activeStrokeRef.current = null;

    setIsDrawing(false);
  };

  const handleMouseUp = (e) => {
    // Prevent default touch behavior to avoid scrolling
    if (e.evt && e.evt.type && e.evt.type.startsWith('touch')) {
      e.evt.preventDefault();
    }

    if (freeDrawMode) checkForSelectAttempt(e.target.getStage());
    finishStroke();
    if (!freeDrawMode) endPress(e);

    mouseDownPos.current = null;
  };

  // The canvas doesn't hear about a mouse button released outside it.
  useEffect(() => {
    const onRelease = (e) => {
      if (stageRef.current?.container().contains(e.target)) return;
      if (isPanning) setIsPanning(false);
      if (!freeDrawMode || !mouseDownPos.current) return;
      finishStroke();
      mouseDownPos.current = null;
    };
    window.addEventListener('mouseup', onRelease);
    return () => window.removeEventListener('mouseup', onRelease);
  });

  const isEmpty = !selectedBody && placedObjects.length === 0 && lines.length === 0;

  const handleClear = async () => {
    if (!await ask({
      title: 'clear everything?',
      // The pixel theme's font draws ° as a heart, so the face uses a plain font there.
      message: (
        <>
          this deletes your current design and you can’t undo it{' '}
          <span className={`whitespace-nowrap ${pixel ? 'font-sans text-base' : ''}`}>( ˶°ㅁ°) !!</span>
        </>
      ),
      confirm: 'clear all',
      cancel: 'keep it',
      danger: true,
    })) return;
    setPlacedObjects([]);
    setLines([]);
    setSelectedBody(null);
    setSelectedId(null);
    // Clear All is the reset: wipe undo history and restore default swatches.
    setHistory([]);
    setRedoHistory([]);
    setRecentColors(DEFAULT_RECENT_COLORS);
    setDesignName('');
    // Also clear saved state
    unsavedRef.current = false;
    setSettledCount(n => n + 1);
    try {
      forgetDesign();
    } catch (e) {
      console.error('Failed to clear saved state:', e);
    }
  };

  // Attached strokes per target, in drawing order.
  const attachedLinesByTarget = new Map();
  for (const line of lines) {
    if (!line.attachedTo) continue;
    const list = attachedLinesByTarget.get(line.attachedTo);
    if (list) list.push(line);
    else attachedLinesByTarget.set(line.attachedTo, [line]);
  }

  // Konva layers for the art. Each drawing needs its own, so its eraser only cuts
  // that drawing. Neighboring parts share one, since fewer layers draw faster.
  const artLayers = [];
  const partsById = new Map(placedObjects.map(o => [o.id, o]));
  const drawingsById = new Map(drawings.map(d => [d.groupId, d]));
  let side = 'behind';
  for (const id of order) {
    const last = artLayers.at(-1);
    if (id === BODY) {
      side = 'front';
      artLayers.push({ kind: 'body', key: BODY });
    } else if (drawingsById.has(id)) {
      artLayers.push({ kind: 'drawing', key: id, drawing: drawingsById.get(id) });
    } else if (last?.kind === 'parts') {
      last.parts.push(partsById.get(id));
    } else {
      const count = artLayers.filter(l => l.kind === 'parts' && l.side === side).length;
      artLayers.push({ kind: 'parts', key: `parts-${side}-${count}`, side, parts: [partsById.get(id)] });
    }
  }

  // Draws the creature, cropped to its edges, without the on-canvas controls.
  // Null when there is nothing to draw.
  // background: 'transparent' | 'white' | 'black'
  const renderCreatureCanvas = (background, maxEdge = 8000) => {
    // The number of layers changes with the design. The on-canvas buttons are
    // always in the last one, and every layer before it is exportable.
    const stage = stageRef.current;
    const allLayers = stage.getLayers();
    const uiLayer = allLayers[allLayers.length - 1]; // UI controls - hidden during export
    const contentLayers = allLayers.slice(0, -1);
    // The selection handles have a layer of their own. Hide them before measuring,
    // so they aren't drawn and don't widen the crop.
    const handles = stage.find('Transformer');
    const setControlsVisible = (visible) => {
      uiLayer?.visible(visible);
      handles.forEach(node => node.visible(visible));
    };
    setControlsVisible(false);

    // Get bounds of every content layer; ignore any with no drawn content.
    const boxes = contentLayers
      .map(layer => layer.getClientRect({ skipTransform: false }))
      .filter(box => box.width > 0 && box.height > 0);

    if (boxes.length === 0) { // Nothing to export
      setControlsVisible(true);
      return null;
    }

    // Merge only the non-empty bounding boxes
    const x = Math.min(...boxes.map(box => box.x));
    const y = Math.min(...boxes.map(box => box.y));
    const x2 = Math.max(...boxes.map(box => box.x + box.width));
    const y2 = Math.max(...boxes.map(box => box.y + box.height));
    const width = x2 - x;
    const height = y2 - y;

    // Add very minimal padding - just enough to not clip edges
    const padding = 20;

    // Export the actual content dimensions (not forced to square)
    const exportWidth = width + (padding * 2);
    const exportHeight = height + (padding * 2);

    // Position at content bounds with padding
    const exportX = x - padding;
    const exportY = y - padding;

    // 3x resolution for crisp, high-quality export, reduced when zoomed in
    // far enough that the canvas would pass maxEdge (8000 is a browser size limit).
    const pixelRatio = Math.min(3, maxEdge / Math.max(exportWidth, exportHeight));

    // Render with tight crop around actual content
    let content;
    try {
      content = stage.toCanvas({
        pixelRatio,
        x: exportX,
        y: exportY,
        width: exportWidth,
        height: exportHeight,
      });
    } finally {
      setControlsVisible(true);
    }

    let output = content;
    if (background !== 'transparent') {
      output = document.createElement('canvas');
      output.width = content.width;
      output.height = content.height;
      const ctx = output.getContext('2d');
      ctx.fillStyle = background === 'black' ? '#000000' : '#ffffff';
      ctx.fillRect(0, 0, output.width, output.height);
      ctx.drawImage(content, 0, 0);
    }
    return output;
  };

  const download = (href, name) => {
    const link = document.createElement('a');
    link.download = name;
    link.href = href;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // background: 'transparent' | 'white' | 'black', or 'file' for a save file.
  const handleExport = (background = 'transparent') => {
    setExportMenuOpen(false);
    if (isEmpty) {
      tell({ title: 'your canvas is empty', message: 'add something to your creature first.' });
      return;
    }

    // Track export event
    trackEvent('creature_exported', {
      object_count: placedObjects.length,
      has_drawing: lines.length > 0,
      has_body: !!selectedBody,
      background,
    });

    const fileName = fileNameFor(designName);
    if (background === 'file') {
      const url = URL.createObjectURL(designToFile(currentDesign()));
      download(url, `${fileName}.json`);
      setTimeout(() => URL.revokeObjectURL(url), 60000); // Some browsers read it a little later.
      tell({
        title: 'file saved',
        message: (
          <>
            to edit it again on any device, {isMobileLayout ? 'open the body tab and tap upload save file' : 'click upload on this page'},
            then choose the file:
            <span className="keep-case block mt-1 break-words">
              ✧ <span style={{ color: 'var(--text-highlight)' }}>{fileName}.json</span> ✧
            </span>
          </>
        ),
        confirm: 'got it',
        hideKey: 'fairy-hide-save-file-help',
      });
      return;
    }

    const output = renderCreatureCanvas(background);
    if (!output) return;
    // PNG for lossless quality
    download(output.toDataURL('image/png'), `${fileName}${background === 'transparent' ? '' : `-${background}`}.png`);
  };

  const fileInputRef = useRef(null);
  const handleUpload = async () => {
    if (await ask({
      title: 'open a save file',
      message: `choose a .json file you exported previously ♡${isEmpty ? '' : ' your current canvas will be replaced, but you can undo :3'}`,
      confirm: 'choose file',
      cancel: 'cancel',
      hideKey: 'fairy-hide-upload-help',
    })) fileInputRef.current?.click();
  };
  const handleFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = ''; // So the same file can be picked again.
    if (!file) return;
    let design;
    try {
      design = designFromFile(await file.text());
    } catch {
      const picture = file.type.startsWith('image/');
      tell({
        title: 'couldn’t open that file',
        message: `${picture ? 'pictures can’t be edited.' : 'it isn’t a creature save file.'} to make one, choose export, then save file.`,
      });
      return;
    }
    openDesignRef.current(design);
  };
  // The canvas can change while the file is being read, so this uses the newest one.
  const openDesignRef = useRef(null);
  useEffect(() => {
    openDesignRef.current = (design) => {
      const { resizeObjects, resizeLines } = resizeDesign(design.stageSize, stageSize);
      saveToHistory({ name: designName });
      setSelectedBody(design.selectedBody);
      setPlacedObjects(resizeObjects(design.placedObjects));
      setLines(resizeLines(design.lines));
      setBodySizeMultiplier(design.bodySizeMultiplier);
      setDesignName(design.name);
      setSelectedId(null);
      setFreeDrawMode(false);
      setExportMenuOpen(false);
      trackEvent('creature_uploaded', { object_count: design.placedObjects.length, has_drawing: design.lines.length > 0 });
    };
  });

  // { blob, canvas } of the creature for sending, or null (after telling the
  // user why). Ignores extra clicks: each would open its own dialog later.
  const captureCreature = async (background, button) => {
    if (capturingRef.current) return null;
    capturingRef.current = true;
    setCapturing(button);
    const artworkReady = () =>
      stageRef.current.getLayers().slice(0, -1).every(layer => (
        layer.find('Image').every(node => node.image()) && layer.find('.part-art').every(node => node.getAttr('isReady'))
      ));
    try {
      // Drawing the picture blocks the page, so let the button change first.
      await new Promise(resolve => setTimeout(resolve, 50));
      if (!stageRef.current) return null; // They left the page.
      // Artwork still loading would be missing from the picture.
      const deadline = Date.now() + 10000;
      while (!isEmpty && !artworkReady()) {
        if (Date.now() > deadline) {
          tell({ title: 'still loading', message: 'your creature isn’t ready yet. please try again in a moment.' });
          return null;
        }
        await new Promise(resolve => setTimeout(resolve, 100));
        if (!stageRef.current) return null; // They left the page.
      }
      // Drawn without zoom or pan, so the same design always gives the same picture.
      const stage = stageRef.current;
      const scale = stage.scale();
      const position = stage.position();
      stage.scale({ x: 1, y: 1 });
      stage.position({ x: 0, y: 0 });
      let canvas;
      try {
        canvas = isEmpty ? null : renderCreatureCanvas(background, IMAGE_MAX_EDGE);
      } finally {
        stage.scale(scale);
        stage.position(position);
      }
      if (canvas) return { blob: await canvasToBlob(canvas, 'image/png'), canvas };
      tell({ title: 'your canvas is empty', message: 'add something to your creature first.' });
    } catch (e) {
      console.error('Failed to capture creature:', e);
      tell({ title: 'couldn’t create your image', message: 'please try again.' });
    } finally {
      capturingRef.current = false;
      setCapturing(null);
    }
    return null;
  };

  // Opens the customs form with this creature attached.
  const handleRequestCreature = async () => {
    if (fromForm && isEmpty) {
      if (await ask({
        title: 'your canvas is empty',
        message: 'there’s no design to save. return to the form anyway?',
        confirm: 'return',
        cancel: 'stay here',
      })) onTabChange('customs');
      return;
    }
    const captured = await captureCreature('white', 'request');
    if (!captured) return;
    // Leaving this page clears the canvas, so save the design first.
    const saved = persistRef.current();
    if (!saved && !await ask({
      title: 'couldn’t save your design',
      message: 'you won’t be able to edit it after you leave this page. continue anyway?',
      confirm: 'continue',
      cancel: 'stay here',
    })) return;
    setPendingDesign({
      blob: captured.blob,
      bodyShape: bodyShapeForBuilderId(selectedBody?.id),
      builderState: saved ? savedBuilderState() : null,
    });
    trackEvent('creature_requested', { body_type: selectedBody?.id ?? 'none' });
    onTabChange('customs');
  };

  const handleEnterContest = async () => {
    const captured = await captureCreature('transparent', 'contest');
    if (!captured) return;
    const { blob, canvas } = captured;
    setContestDesign({ blob, url: URL.createObjectURL(blob), signature: designSignature(canvas) });
  };

  const contestCloses = contest?.closes && new Date(contest.closes).toLocaleString(undefined, {
    month: 'short', day: 'numeric', ...(!isMobileLayout && { hour: 'numeric', minute: '2-digit' }),
  });
  let contestLabel = isMobileLayout ? '' : 'design contest open: ';
  if (contestCloses) contestLabel = `${isMobileLayout ? 'open' : 'design contest open'} until ${contestCloses}: `;

  const closeContest = () => {
    if (contestDesign) URL.revokeObjectURL(contestDesign.url);
    setContestDesign(null);
  };

  let requestLabel = fromForm ? '💐 save & return to form' : '💐 request as a custom';
  if (capturing === 'request') requestLabel = '💐 getting your creature ready…';

  // The draw tools span the draw button above them, which is wider in the pixel theme
  // because its font is.
  let drawToolWidth = stageSize.width < 600 ? 34 : 39;
  if (pixel) drawToolWidth += 8;
  const drawToolsWidth = drawToolWidth * 3 + 8;

  // One for each color in the selected drawing.
  const drawingRowPickers = drawingRows.length > 0 && (
    <div className="space-y-2">
      <p className="text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>colors in this drawing</p>
      {drawingRows.map((color, i) => (
        <ColorPicker
          recentColors={swatches}
          key={i}
          color={color}
          onChange={(newColor) => handleDrawingRowChange(color, newColor)}
          label={`color ${i + 1}`}
        />
      ))}
    </div>
  );

  return (
    <motion.div
      className={`lowercase-ui w-full min-h-dvh flex flex-col items-center ${pixel ? 'px-2 pt-4' : 'p-4'} sm:p-6 lg:p-8 pb-20 lg:pb-4 overflow-hidden relative z-10 ${pixel ? 'bgD pixel-build' : ''}`}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -20 }}
      transition={{ duration: 0.3 }}
    >
      {/* Desktop pixel nav — replaces the hamburger, which stays for mobile via
          MobileNavigationMenu. The other pixel pages inset this bar by lg:px-20;
          here the parent only supplies lg:p-8, so lg:px-12 makes up the missing
          3rem and the pegasus/nav buttons land in the same place as every other
          tab. No max-width for the same reason — NavBar is justify-between, so
          capping the width would pull the two ends inward. lg:-mt-2 trims the
          parent's 2rem top back to the 1.5rem the other pixel pages use. */}
      {pixel && (
        <div className="hidden lg:block w-full lg:px-12 lg:-mt-2 relative z-10 mb-3">
          <NavBar accent="var(--d-plum)" active={activeTab} onTabChange={onTabChange} onOpenAccessibility={onOpenAccessibility} showPegasus={false} />
        </div>
      )}

      {pixel ? (
        <h1 className={`deco-title deco-title--d deco-title--d-pink font-rainy text-center whitespace-nowrap relative z-10 ${isMobileLayout ? 'mb-1' : 'mb-2 sm:mb-4'}`} style={{ fontSize: isMobileLayout ? 'clamp(16px, 4.6vw, 64px)' : 'clamp(28px, 6vw, 64px)' }}>
          ✦ kirametki designer ✦
        </h1>
      ) : (
        <h1
          className={`font-kalnia sm:text-3xl md:text-4xl text-center relative z-10 ${isMobileLayout ? 'text-base mb-1' : 'text-xl mb-2 sm:mb-4'}`}
        >
          <Sparkle count={15} />
          <TextReveal text="˚₊‧꒰ა ★ kirametki designer ★ ໒꒱ ‧₊˚" gradient delay={150} />
        </h1>
      )}

      {/* Subtitle hidden in the mobile bottom-sheet layout so the canvas can sit higher. */}
      {!isMobileLayout && (
        <p className={`text-center mb-2 sm:mb-4 text-sm sm:text-base md:text-lg lg:text-xl tracking-wider px-4 ${pixel ? 'font-pixel' : 'font-bonbon'}`} style={{ color: 'var(--text-primary)' }}>
          <TextReveal text="⋆｡°✩ build your own kirametki creature ✩°｡⋆" delay={450} />
        </p>
      )}

      <AnimatePresence>
        {contest && (
          // Room opens up first, then the text fades in.
          <motion.div
            className="relative z-10 overflow-hidden"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto', transition: { height: { delay: 0.3, duration: 0.4 }, opacity: { delay: 0.6, duration: 0.9 } } }}
            exit={{ opacity: 0, height: 0, transition: { duration: 0.4 } }}
          >
            {/* The theme creature overlaps the left edge on phones, hence the padding and shorter text. */}
            <p
              className={`rounded-2xl text-center text-xs sm:text-sm ${isMobileLayout ? 'mb-1 py-1.5 pl-14 pr-3' : 'mb-3 py-2 px-4'}`}
              style={{
                color: 'var(--text-primary)',
                backgroundColor: currentTheme?.isDark ? 'rgba(42, 16, 53, 0.9)' : 'rgba(255, 255, 255, 0.9)',
              }}
            >
              ₊˚⊹ {contestLabel}
              <button type="button" className="font-bold underline py-1" onClick={handleEnterContest} aria-disabled={!!capturing}>
                {capturing === 'contest' ? 'getting your design ready…' : 'enter design contest'}
              </button>
              {' '}⊹˚₊
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex flex-col landscape:flex-row lg:flex-row landscape:items-stretch lg:items-stretch gap-4 w-full max-w-7xl flex-1 min-h-0">
        {/* Left Control Panel - hidden on mobile when using bottom sheet */}
        {!isMobileLayout && (
        <motion.div
          className="backdrop-blur-md rounded-3xl p-4 shadow-xl landscape:w-80 lg:w-96 flex-shrink-0 overflow-y-auto landscape:self-stretch lg:self-stretch"
          initial={{ x: -20, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ delay: 0.1, duration: 0.8, ease: EASE_SOFT }}
          style={{
            maxHeight: 'calc(100vh - 162px)',
            backgroundColor: currentTheme?.id === 'midnightVelvetMeadow' ? 'rgba(42, 16, 53, 0.9)' : 'rgba(255, 255, 255, 0.9)',
          }}
        >
          {/* Body Type Selection */}
          <div className="mb-6">
            <button
              className="w-full flex items-center justify-between mb-3 hover:opacity-70 transition-opacity"
              onClick={() => setCollapsedSections({ ...collapsedSections, bodyType: !collapsedSections.bodyType })}
            >
              <PanelHeading theme={currentTheme} n={0} className="text-xl flex-1">Body Type</PanelHeading>
              <span className={collapsedSections.bodyType ? 'text-sm' : 'text-xl'} style={{ color: 'var(--text-secondary)' }}>{collapsedSections.bodyType ? '▶' : '▼'}</span>
            </button>
            {!collapsedSections.bodyType && (
              <>
                <div className="grid grid-cols-3 gap-2 mb-3">
                  {bodyTypes.map((body) => (
                    <button
                      key={body.id}
                      className={`rounded-2xl shadow-md flex items-center justify-center ${
                        body.wide ? 'col-span-full gap-2 px-1 py-2' : 'p-1 aspect-square flex-col'
                      } ${
                        selectedBody?.id === body.id
                          ? 'ring-2 ring-offset-2'
                          : 'soft-hover'
                      }`}
                      style={{
                        '--tw-ring-color': currentTheme?.colors?.accentPrimary || '#ff9dda',
                        '--tw-ring-offset-color': currentTheme?.id === 'midnightVelvetMeadow' ? 'rgba(42, 16, 53, 1)' : 'rgba(255, 255, 255, 1)',
                        backgroundColor: currentTheme?.id === 'midnightVelvetMeadow' ? 'rgba(42, 16, 53, 0.8)' : 'rgba(255, 255, 255, 0.8)',
                      }}
                      onClick={() => handleBodySelect(body)}
                    >
                      <div className={`text-3xl ${body.wide ? '' : 'mb-1'}`}>{body.emoji}</div>
                      <div className="text-xs font-semibold leading-tight" style={{ color: 'var(--text-primary)' }}>
                        {body.name}
                      </div>
                    </button>
                  ))}
                </div>

                {/* Body Size Slider - shown when body is selected */}
                {selectedBody && (
                  <div className="mt-3 space-y-2">
                    <label className="text-xs font-medium block" style={{ color: 'var(--text-secondary)' }}>
                      Body Size: {Math.round((bodySizeMultiplier || 0.5) * 100)}%
                    </label>
                    <input
                      type="range"
                      min="0"
                      max="2"
                      step="0.01"
                      value={bodySizeMultiplier || 0.5}
                      onMouseDown={() => saveToHistory()}
                      onTouchStart={() => saveToHistory()}
                      onChange={(e) => setBodySizeMultiplier(parseFloat(e.target.value))}
                      className="w-full brush-slider"
                      style={{
                        '--slider-color': 'var(--accent-primary)',
                      }}
                    />
                  </div>
                )}
              </>
            )}
          </div>

          {/* Parts - Facial */}
          <div className="mb-6">
            <button
              className="w-full flex items-center justify-between mb-3 hover:opacity-70 transition-opacity"
              onClick={() => setCollapsedSections({ ...collapsedSections, facial: !collapsedSections.facial })}
            >
              <PanelHeading theme={currentTheme} n={1} className="text-xl flex-1">Facial</PanelHeading>
              <span className={collapsedSections.facial ? 'text-sm' : 'text-xl'} style={{ color: 'var(--text-secondary)' }}>{collapsedSections.facial ? '▶' : '▼'}</span>
            </button>
            {!collapsedSections.facial && FACE_SECTIONS.map(({ key, title }) => (
              <div key={key} className="mb-3">
                <button
                  className="w-full flex items-center justify-between mb-2 pl-2 hover:opacity-70 transition-opacity"
                  onClick={() => setCollapsedSections({ ...collapsedSections, [key]: !collapsedSections[key] })}
                  aria-expanded={!collapsedSections[key]}
                >
                  <PanelHeading as="span" theme={currentTheme} n={1} className="face-section-title text-sm flex-1">{title}</PanelHeading>
                  <span aria-hidden="true" className={collapsedSections[key] ? 'text-xs' : 'text-sm'} style={{ color: 'var(--text-secondary)' }}>{collapsedSections[key] ? '▶' : '▼'}</span>
                </button>
                {!collapsedSections[key] && (
                  <div className="grid grid-cols-5 sm:grid-cols-4 lg:grid-cols-4 gap-1 sm:gap-2">
                    {parts[key].map((part) => (
                      <button
                        key={part.id}
                        className="p-0.5 sm:p-2 rounded-lg sm:rounded-2xl soft-hover shadow-sm sm:shadow-md aspect-square flex items-center justify-center"
                        style={{
                          backgroundColor: currentTheme?.id === 'midnightVelvetMeadow' ? 'rgba(42, 16, 53, 0.8)' : 'rgba(255, 255, 255, 0.8)',
                        }}
                        onClick={() => handleAddObject(part)}
                        title={`add ${part.name.toLowerCase()}`}
                      >
                        <img src={part.previewPath} alt={part.name} className="w-full h-full object-contain" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Parts - Limbs */}
          <div className="mb-6">
            <button
              className="w-full flex items-center justify-between mb-3 hover:opacity-70 transition-opacity"
              onClick={() => setCollapsedSections({ ...collapsedSections, limbs: !collapsedSections.limbs })}
            >
              <PanelHeading theme={currentTheme} n={2} className="text-xl flex-1">Limbs</PanelHeading>
              <span className={collapsedSections.limbs ? 'text-sm' : 'text-xl'} style={{ color: 'var(--text-secondary)' }}>{collapsedSections.limbs ? '▶' : '▼'}</span>
            </button>
            {!collapsedSections.limbs && (
              <div className="grid grid-cols-4 sm:grid-cols-3 lg:grid-cols-3 gap-1 sm:gap-2">
                {parts.limbs.map((part) => (
                  <button
                    key={part.id}
                    className="p-0.5 sm:p-2 rounded-lg sm:rounded-2xl soft-hover shadow-sm sm:shadow-md aspect-square flex items-center justify-center"
                    style={{
                      backgroundColor: currentTheme?.id === 'midnightVelvetMeadow' ? 'rgba(42, 16, 53, 0.8)' : 'rgba(255, 255, 255, 0.8)',
                    }}
                    onClick={() => handleAddObject(part)}
                    title={`add ${part.name.toLowerCase()}`}
                  >
                    <img src={part.previewPath} alt={part.name} className="w-full h-full object-contain" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Parts - Accessories */}
          <div className="mb-6">
            <button
              className="w-full flex items-center justify-between mb-3 hover:opacity-70 transition-opacity"
              onClick={() => setCollapsedSections({ ...collapsedSections, accessories: !collapsedSections.accessories })}
            >
              <PanelHeading theme={currentTheme} n={3} className="text-xl flex-1">Accessories</PanelHeading>
              <span className={collapsedSections.accessories ? 'text-sm' : 'text-xl'} style={{ color: 'var(--text-secondary)' }}>{collapsedSections.accessories ? '▶' : '▼'}</span>
            </button>
            {!collapsedSections.accessories && (
              <div className="grid grid-cols-5 sm:grid-cols-4 lg:grid-cols-4 gap-1 sm:gap-2">
                {parts.accessories.map((part) => (
                  <button
                    key={part.id}
                    className="p-0.5 sm:p-2 rounded-lg sm:rounded-2xl soft-hover shadow-sm sm:shadow-md aspect-square flex items-center justify-center"
                    style={{
                      backgroundColor: currentTheme?.id === 'midnightVelvetMeadow' ? 'rgba(42, 16, 53, 0.8)' : 'rgba(255, 255, 255, 0.8)',
                    }}
                    onClick={() => handleAddObject(part)}
                    title={`add ${part.name.toLowerCase()}`}
                  >
                    <img src={part.previewPath} alt={part.name} className="w-full h-full object-contain" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Parts - Ears, Wings, Horns, & Tails */}
          <div className="mb-6">
            <button
              className="w-full flex items-center justify-between mb-3 hover:opacity-70 transition-opacity"
              onClick={() => setCollapsedSections({ ...collapsedSections, earsWingsTails: !collapsedSections.earsWingsTails })}
            >
              <PanelHeading theme={currentTheme} n={4} className="text-xl flex-1">Other Body Parts</PanelHeading>
              <span className={collapsedSections.earsWingsTails ? 'text-sm' : 'text-xl'} style={{ color: 'var(--text-secondary)' }}>{collapsedSections.earsWingsTails ? '▶' : '▼'}</span>
            </button>
            {!collapsedSections.earsWingsTails && (
              <div className="grid grid-cols-5 sm:grid-cols-4 lg:grid-cols-4 gap-1 sm:gap-2">
                {parts.earsWingsTails.map((part) => (
                  <button
                    key={part.id}
                    className="p-0.5 sm:p-2 rounded-lg sm:rounded-2xl soft-hover shadow-sm sm:shadow-md aspect-square flex items-center justify-center"
                    style={{
                      backgroundColor: currentTheme?.id === 'midnightVelvetMeadow' ? 'rgba(42, 16, 53, 0.8)' : 'rgba(255, 255, 255, 0.8)',
                    }}
                    onClick={() => handleAddObject(part)}
                    title={`add ${part.name.toLowerCase()}`}
                  >
                    <img src={part.previewPath} alt={part.name} className="w-full h-full object-contain" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Selected Object Controls - Desktop/Landscape */}
          {(selectedPart || selectedDrawing) && (
            <div className="mb-6 hidden portrait:max-md:hidden md:block">
              <PanelHeading centered theme={currentTheme} n={5} className="text-xl mb-3">{selectedDrawing ? 'Selected Drawing' : 'Selected Object'}</PanelHeading>
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    className="py-1 px-2 rounded-xl text-[13px] font-medium soft-hover text-center"
                    style={{
                      background: 'var(--bg-gradient-start)',
                      color: 'var(--text-primary)',
                    }}
                    onClick={handleFlip}
                  >
                    ↔️ Flip
                  </button>
                  <button
                    className="py-1 px-2 rounded-xl text-[13px] font-medium soft-hover text-center"
                    style={{
                      background: 'var(--bg-gradient-start)',
                      color: 'var(--text-primary)',
                    }}
                    onClick={handleDuplicate}
                  >
                    📋 Duplicate
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    className="py-1 px-2 rounded-xl text-[13px] font-medium soft-hover text-center"
                    style={{
                      background: 'var(--bg-gradient-start)',
                      color: 'var(--text-primary)',
                    }}
                    onClick={() => handleMoveLayer('up')}
                  >
                     ⬆  Forward
                  </button>
                  <button
                    className="py-1 px-2 rounded-xl text-[13px] font-medium soft-hover text-center"
                    style={{
                      background: 'var(--bg-gradient-start)',
                      color: 'var(--text-primary)',
                    }}
                    onClick={() => handleMoveLayer('down')}
                  >
                     ⬇  Backward
                  </button>
                  <button
                    className="py-1 px-2 rounded-xl text-[13px] font-medium soft-hover text-center"
                    style={{
                      background: 'var(--bg-gradient-start)',
                      color: 'var(--text-primary)',
                    }}
                    onClick={() => handleMoveLayer('front')}
                  >
                    ⏫ To Front
                  </button>
                  <button
                    className="py-1 px-2 rounded-xl text-[13px] font-medium soft-hover text-center"
                    style={{
                      background: 'var(--bg-gradient-start)',
                      color: 'var(--text-primary)',
                    }}
                    onClick={() => handleMoveLayer('back')}
                  >
                    ⏬ To Back
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    className="py-1 px-2 rounded-xl text-[13px] font-medium soft-hover text-center"
                    style={{
                      background: 'var(--bg-gradient-start)',
                      color: 'var(--text-primary)',
                    }}
                    title={selectedLocked ? 'let it move again' : 'keep it in place'}
                    onClick={handleToggleLock}
                  >
                    {selectedLocked ? '🔓 Unlock' : '🔒 Lock'}
                  </button>
                  <button
                    className="py-1 px-2 rounded-xl text-[13px] font-medium soft-hover text-center"
                    style={{
                      background: currentTheme?.id === 'midnightVelvetMeadow'
                        ? 'rgba(255, 100, 100, 0.3)'
                        : 'rgba(255, 100, 100, 0.2)',
                      color: currentTheme?.id === 'midnightVelvetMeadow' ? '#ff9999' : '#cc0000',
                    }}
                    onClick={handleDelete}
                  >
                    🗑️ Delete
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Colors - Desktop/Landscape */}
          <div className="mb-6 space-y-2 hidden portrait:max-md:hidden md:block">
            <PanelHeading centered theme={currentTheme} n={6} className="text-xl mb-3">Colors</PanelHeading>

            {/* Body colors - always shown */}
            <ColorPicker
              recentColors={swatches}
              color={selectedBody?.color || '#ff69b4'}
              onChange={handleBodyColorChange}
              label="Body Color"
            />

            <ColorPicker
              recentColors={swatches}
              color={selectedBody?.outlineColor || '#000000'}
              onChange={handleBodyOutlineColorChange}
              label="Body Outline"
            />

            {freeDrawMode && (
              <ColorPicker
                recentColors={swatches}
                color={drawingColor}
                onChange={handleDrawingColorChange}
                label="Drawing Color"
              />
            )}

            {selectedPart && (
              <>
                <ColorPicker
                  recentColors={swatches}
                  color={selectedPart.color || currentColor}
                  onChange={handleObjectColorChange}
                  label="Object Color"
                />
                <ColorPicker
                  recentColors={swatches}
                  color={selectedPart.outlineColor || '#000000'}
                  onChange={handleObjectOutlineColorChange}
                  label="Object Outline"
                />
              </>
            )}

            {drawingRowPickers}
          </div>

          {/* Colors & Object - Mobile Portrait Only */}
          <div className="mb-6 space-y-2 portrait:max-md:block md:hidden">
            <PanelHeading centered theme={currentTheme} n={6} className="text-xl mb-3">Colors & Object</PanelHeading>

            {/* Body Color with Duplicate button */}
            <div className="flex items-center justify-between gap-2">
              <ColorPicker
                recentColors={swatches}
                color={selectedBody?.color || '#ff69b4'}
                onChange={handleBodyColorChange}
                label="Body Color"
              />
              <button
                className="py-1 px-2 rounded-xl text-xs font-medium soft-hover whitespace-nowrap ml-auto"
                style={{
                  background: 'var(--bg-gradient-start)',
                  color: 'var(--text-primary)',
                  opacity: selectedId ? 1 : 0.5,
                }}
                onClick={handleDuplicate}
                disabled={!selectedId}
              >
                📋 Duplicate
              </button>
            </div>

            {/* Body Outline with To Front button */}
            <div className="flex items-center justify-between gap-2">
              <ColorPicker
                recentColors={swatches}
                color={selectedBody?.outlineColor || '#000000'}
                onChange={handleBodyOutlineColorChange}
                label="Body Outline"
              />
              <button
                className="py-1 px-2 rounded-xl text-xs font-medium soft-hover whitespace-nowrap ml-auto"
                style={{
                  background: 'var(--bg-gradient-start)',
                  color: 'var(--text-primary)',
                  opacity: selectedId ? 1 : 0.5,
                }}
                onClick={() => handleMoveLayer('up')}
                disabled={!selectedId}
              >
                ⬆ Forward
              </button>
            </div>

            {/* Object Color with Backward button */}
            <div className="flex items-center justify-between gap-2">
              {!selectedDrawing && (
                <ColorPicker
                  recentColors={swatches}
                  color={selectedPart?.color || currentColor}
                  onChange={handleObjectColorChange}
                  label="Object Color"
                />
              )}
              <button
                className="py-1 px-2 rounded-xl text-xs font-medium soft-hover whitespace-nowrap ml-auto"
                style={{
                  background: 'var(--bg-gradient-start)',
                  color: 'var(--text-primary)',
                  opacity: selectedId ? 1 : 0.5,
                }}
                onClick={() => handleMoveLayer('down')}
                disabled={!selectedId}
              >
                ⬇ Backward
              </button>
            </div>

            {/* Object Outline with Flip button */}
            <div className="flex items-center justify-between gap-2">
              {!selectedDrawing && (
                <ColorPicker
                  recentColors={swatches}
                  color={selectedPart?.outlineColor || '#000000'}
                  onChange={handleObjectOutlineColorChange}
                  label="Object Outline"
                />
              )}
              <button
                className="py-1 px-2 rounded-xl text-xs font-medium soft-hover whitespace-nowrap ml-auto"
                style={{
                  background: 'var(--bg-gradient-start)',
                  color: 'var(--text-primary)',
                  opacity: selectedId ? 1 : 0.5,
                }}
                onClick={handleFlip}
                disabled={!selectedId}
              >
                ↔️ Flip
              </button>
            </div>

            {freeDrawMode && (
              <ColorPicker recentColors={swatches} color={drawingColor} onChange={handleDrawingColorChange} label="Drawing Color" />
            )}
            {drawingRowPickers}
          </div>

          {/* Actions */}
          <div className="grid grid-cols-2 gap-2">
            <ActionButton onClick={() => setExportMenuOpen(open => !open)} aria-expanded={exportMenuOpen}>📥 export</ActionButton>
            <ActionButton onClick={handleUpload} title="open a save file">📂 upload</ActionButton>
            {exportMenuOpen && !isMobileLayout && (
              <div className="col-span-full">
                <ExportOptions onExport={handleExport} name={designName} onNameChange={setDesignName} />
              </div>
            )}
            <ActionButton swapped onClick={handleSaveDesign}>{`${themeEmoji(currentTheme)} save`}</ActionButton>
            <ActionButton swapped onClick={handleClear}>🗑️ clear</ActionButton>
            <ActionButton className="col-span-full" onClick={handleRequestCreature} aria-disabled={!!capturing}>
              {requestLabel}
            </ActionButton>
          </div>
        </motion.div>
        )}

        {/* Canvas Area */}
        <motion.div
          ref={containerRef}
          className={`relative backdrop-blur-md rounded-3xl shadow-xl overflow-hidden ${pixel ? 'p-1.5' : 'p-4'}`}
          style={{
            backgroundColor: currentTheme?.id === 'midnightVelvetMeadow' ? 'rgba(42, 16, 53, 0.9)' : 'rgba(255, 255, 255, 0.9)',
            minHeight: isMobileLayout ? 'calc(50dvh - 80px)' : '500px',
            flex: 1,
            touchAction: 'none', // Prevent touch scrolling
          }}
          initial={{ y: 14, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.2, duration: 0.8, ease: EASE_SOFT }}
        >
          <div
            className="w-full h-full flex items-center justify-center"
            style={{ touchAction: 'none' }}
          >
            <Stage
              ref={stageRef}
              width={stageSize.width}
              height={stageSize.height}
              scaleX={stageScale}
              scaleY={stageScale}
              x={stagePosition.x}
              y={stagePosition.y}
              onWheel={handleWheel}
              onMouseDown={handleStageMouseDown}
              onMousemove={handleStageMouseMove}
              onMouseup={handleStageMouseUp}
              onTouchStart={panMode ? undefined : handleMouseDown}
              onTouchMove={panMode ? undefined : handleMouseMove}
              onTouchEnd={handleMouseUp}
              style={{
                background: currentTheme?.id === 'midnightVelvetMeadow' ? '#1a0a1f' : '#f0f0f0',
                borderRadius: '12px',
                cursor: isPanning ? 'grabbing' : (spacePressed || panMode) ? 'grab' : 'default',
                touchAction: 'none', // Prevent touch scrolling on canvas
              }}
            >
              {/* Art, from the back to the front. The Stage's handlers decide what a
                  tap picks, so no art layer listens. */}
              {artLayers.map((layer) => {
                if (layer.kind === 'body') {
                  return selectedBody && (
                    <Layer key={layer.key} listening={false}>
                      <BodyImage
                        body={selectedBody}
                        x={stageSize.width / 2}
                        y={stageSize.height / 2}
                        stageSize={stageSize}
                        bodySizeMultiplier={bodySizeMultiplier}
                        attachedLines={attachedLinesByTarget.get(BODY)}
                        onTargetChange={handleTargetChange}
                      />
                    </Layer>
                  );
                }
                if (layer.kind === 'drawing') {
                  return (
                    <DrawingLayer
                      key={layer.key}
                      drawing={layer.drawing}
                      onNode={handleNode}
                      onDragEnd={finishDrag}
                      onTransformEnd={(matrix) => finishDrawingTransform(layer.key, matrix)}
                    />
                  );
                }
                return (
                  <Layer key={layer.key} listening={false}>
                    {layer.parts.map((obj) => (
                      <PartImage
                        key={obj.id}
                        object={obj}
                        onNode={handleNode}
                        onDragEnd={finishDrag}
                        onTransformEnd={(node, size) => finishPartTransform(obj, node, size)}
                        attachedLines={attachedLinesByTarget.get(obj.id)}
                        onTargetChange={handleTargetChange}
                      />
                    ))}
                  </Layer>
                );
              })}

              <SelectionHandles
                transformerRef={transformerRef}
                selectedId={partsLocked ? null : selectedId}
                locked={selectedLocked}
                getNode={getNode}
                theme={currentTheme}
              />

              {/* Last layer: UI Controls (NOT exported) */}
              <Layer
                scaleX={1 / stageScale}
                scaleY={1 / stageScale}
                x={-stagePosition.x / stageScale}
                y={-stagePosition.y / stageScale}
              >

                {/* Zoom Controls - positioned in upper right corner */}
                <Group>
                  {/* Pan Mode Toggle Button */}
                  <CanvasButton
                    id="canvas-button-pan"
                    x={stageSize.width - (stageSize.width < 400 ? 180 : stageSize.width < 600 ? 205 : 230)}
                    y={15}
                    width={stageSize.width < 600 ? 32 : 45}
                    height={stageSize.width < 600 ? 28 : 35}
                    fill={panMode ? (currentTheme?.colors?.accentPrimary || '#ff9dda') : (currentTheme?.colors?.accentSecondary || '#c5a3ff')}
                    cornerRadius={10}
                    text="✋"
                    fontSize={stageSize.width < 600 ? 16 : 20}
                    fontFamily={currentFont}
                    tint={currentTheme?.colors?.accentPrimary || '#ff9dda'}
                    onPress={() => setPanMode(!panMode)}
                  />

                  {/* Zoom In Button */}
                  <CanvasButton
                    id="canvas-button-zoom-in"
                    x={stageSize.width - (stageSize.width < 400 ? 140 : stageSize.width < 600 ? 155 : 175)}
                    y={15}
                    width={stageSize.width < 600 ? 32 : 45}
                    height={stageSize.width < 600 ? 28 : 35}
                    fill={currentTheme?.colors?.accentSecondary || '#c5a3ff'}
                    cornerRadius={10}
                    text="+"
                    fontSize={stageSize.width < 600 ? 18 : 22}
                    fontFamily={currentFont}
                    fontStyle="bold"
                    tint={currentTheme?.colors?.accentPrimary || '#ff9dda'}
                    onPress={() => handleZoom('in')}
                  />

                  {/* Zoom Out Button */}
                  <CanvasButton
                    id="canvas-button-zoom-out"
                    x={stageSize.width - (stageSize.width < 400 ? 100 : stageSize.width < 600 ? 110 : 120)}
                    y={15}
                    width={stageSize.width < 600 ? 32 : 45}
                    height={stageSize.width < 600 ? 28 : 35}
                    fill={currentTheme?.colors?.accentSecondary || '#c5a3ff'}
                    cornerRadius={10}
                    text="-"
                    fontSize={stageSize.width < 600 ? 18 : 22}
                    fontFamily={currentFont}
                    fontStyle="bold"
                    tint={currentTheme?.colors?.accentPrimary || '#ff9dda'}
                    onPress={() => handleZoom('out')}
                  />

                  {/* Reset View Button */}
                  <CanvasButton
                    id="canvas-button-reset"
                    x={stageSize.width - (stageSize.width < 400 ? 60 : stageSize.width < 600 ? 65 : 65)}
                    y={15}
                    width={stageSize.width < 600 ? 32 : 45}
                    height={stageSize.width < 600 ? 28 : 35}
                    fill={currentTheme?.colors?.accentSecondary || '#c5a3ff'}
                    cornerRadius={10}
                    text="⟲"
                    fontSize={stageSize.width < 600 ? 16 : 20}
                    fontFamily={currentFont}
                    tint={currentTheme?.colors?.accentPrimary || '#ff9dda'}
                    onPress={handleResetView}
                  />
                </Group>

                {/* Trash Can Icon - positioned in bottom-left, smaller and closer to edge */}
                {trashImage && (
                  <KonvaImage
                    image={trashImage}
                    x={10}
                    y={stageSize.height - 50}
                    width={40}
                    height={40}
                    opacity={0.7}
                    listening={false}
                  />
                )}

                {/* Undo Button - positioned in bottom-right, smaller and closer to edge */}
                {undoImage && (
                  <KonvaImage
                    id="undo-button"
                    image={undoImage}
                    x={stageSize.width - 50}
                    y={stageSize.height - 50}
                    width={40}
                    height={40}
                    opacity={history.length > 0 ? 1 : 0.3}
                    listening={history.length > 0}
                    onClick={(e) => {
                      e.cancelBubble = true;
                      handleUndo();
                    }}
                    onTap={(e) => {
                      e.cancelBubble = true;
                      handleUndo();
                    }}
                    onMouseEnter={(e) => {
                      const container = e.target.getStage().container();
                      container.style.cursor = 'pointer';
                      e.target.to({
                        shadowColor: currentTheme?.colors?.accentPrimary || '#ff9dda',
                        shadowBlur: 20,
                        shadowOpacity: 0.8,
                        duration: 0.2,
                      });
                    }}
                    onMouseLeave={(e) => {
                      const container = e.target.getStage().container();
                      container.style.cursor = 'default';
                      e.target.to({
                        shadowBlur: 0,
                        shadowOpacity: 0,
                        duration: 0.2,
                      });
                    }}
                  />
                )}

                {/* Free Draw Controls - positioned in top-left corner */}
                <Group x={15} y={15} id="freedraw-group">
                  {/* Main toggle button */}
                  <Group>
                    <CanvasButton
                      id="freedraw-toggle"
                      width={drawToolsWidth}
                      height={stageSize.width < 600 ? 28 : 35}
                      fill={freeDrawMode
                        ? currentTheme?.colors?.accentPrimary || '#ff9dda'
                        : currentTheme?.colors?.accentSecondary || '#c5a3ff'}
                      cornerRadius={10}
                      text={freeDrawMode ? '✏️ drawing' : '✏️ enable draw'}
                      fontSize={stageSize.width < 600 ? 11 : 13}
                      fontFamily={currentFont}
                      fontStyle="500"
                      tint={currentTheme?.colors?.accentPrimary || '#ff9dda'}
                      wrap="none"
                      onPress={() => {
                        const newMode = !freeDrawMode;
                        setFreeDrawMode(newMode);
                        setSelectedId(null);
                        if (newMode) trackEvent('drawing_mode_enabled');
                        // Always reset to the pen when toggling draw mode.
                        setEraserMode(false);
                        setFillMode(false);
                      }}
                    />
                  </Group>

                  {/* Expanded controls when free draw is enabled */}
                  {freeDrawMode && (
                    <Group y={stageSize.width < 600 ? 36 : 43}>
                      {/* Pen / Fill / Eraser toggle buttons */}
                      <Group>
                        {/* Pen button */}
                        <Group>
                          <CanvasButton
                            id="freedraw-pen"
                            width={drawToolWidth}
                            height={stageSize.width < 600 ? 26 : 30}
                            fill={!eraserMode && !fillMode
                              ? currentTheme?.colors?.accentPrimary || '#ff9dda'
                              : '#e5e7eb'}
                            cornerRadius={8}
                            text="pen"
                            fontSize={stageSize.width < 600 ? 9 : 10}
                            fontFamily={currentFont}
                            fontStyle="500"
                            textFill={(!eraserMode && !fillMode) ? 'white' : '#6b7280'}
                            tint={currentTheme?.colors?.accentPrimary || '#ff9dda'}
                            onPress={() => { setEraserMode(false); setFillMode(false); }}
                          />
                        </Group>

                        {/* Fill button */}
                        <Group x={drawToolWidth + 4}>
                          <CanvasButton
                            id="freedraw-fill"
                            width={drawToolWidth}
                            height={stageSize.width < 600 ? 26 : 30}
                            fill={fillMode
                              ? currentTheme?.colors?.accentPrimary || '#ff9dda'
                              : '#e5e7eb'}
                            cornerRadius={8}
                            text="fill"
                            fontSize={stageSize.width < 600 ? 9 : 10}
                            fontFamily={currentFont}
                            fontStyle="500"
                            textFill={fillMode ? 'white' : '#6b7280'}
                            tint={currentTheme?.colors?.accentPrimary || '#ff9dda'}
                            onPress={() => { setFillMode(true); setEraserMode(false); }}
                          />
                        </Group>

                        {/* Eraser button */}
                        <Group x={(drawToolWidth + 4) * 2}>
                          <CanvasButton
                            id="freedraw-eraser"
                            width={drawToolWidth}
                            height={stageSize.width < 600 ? 26 : 30}
                            fill={eraserMode
                              ? currentTheme?.colors?.accentPrimary || '#ff9dda'
                              : '#e5e7eb'}
                            cornerRadius={8}
                            text="erase"
                            fontSize={stageSize.width < 600 ? 9 : 10}
                            fontFamily={currentFont}
                            fontStyle="500"
                            textFill={eraserMode ? 'white' : '#6b7280'}
                            tint={currentTheme?.colors?.accentPrimary || '#ff9dda'}
                            onPress={() => { setEraserMode(true); setFillMode(false); }}
                          />
                        </Group>
                      </Group>

                      {/* Stay inside lines toggle (pen and eraser) */}
                      <Group y={stageSize.width < 600 ? 30 : 34}>
                        <CanvasButton
                          id="freedraw-inside"
                          width={drawToolsWidth}
                          height={stageSize.width < 600 ? 24 : 26}
                          fill={stayInside
                            ? currentTheme?.colors?.accentPrimary || '#ff9dda'
                            : '#e5e7eb'}
                          cornerRadius={8}
                          text={stayInside ? '✓ stay inside lines' : 'stay inside lines'}
                          fontSize={stageSize.width < 600 ? 9 : 10}
                          fontFamily={currentFont}
                          fontStyle="500"
                          textFill={stayInside ? 'white' : '#6b7280'}
                          tint={currentTheme?.colors?.accentPrimary || '#ff9dda'}
                          wrap="none"
                          onPress={() => setStayInside(v => !v)}
                        />
                      </Group>

                      {/* Brush size label and preview */}
                      <Group y={stageSize.width < 600 ? 62 : 68}>
                        <Text
                          text={`${eraserMode ? 'eraser' : 'brush'} size: ${brushSize}px`}
                          fontSize={stageSize.width < 600 ? 9 : 10}
                          fontFamily={currentFont}
                          fontStyle="500"
                          fill={currentTheme?.colors?.textSecondary || '#9d6b9e'}
                          listening={false}
                        />

                        {/* Brush size preview circle - positioned with more spacing */}
                        <Circle
                          x={drawToolsWidth - (stageSize.width < 600 ? 8 : 13)}
                          y={stageSize.width < 600 ? 5 : 6}
                          radius={Math.max(brushSize / 2, 2)}
                          stroke={currentTheme?.colors?.textSecondary || '#9d6b9e'}
                          strokeWidth={2}
                          fill={eraserMode ? 'transparent' : (currentTheme?.colors?.textSecondary || '#9d6b9e')}
                          listening={false}
                        />

                        <BrushSlider
                          y={stageSize.width < 600 ? 18 : 20}
                          width={drawToolsWidth}
                          size={brushSize}
                          color={currentTheme?.colors?.accentPrimary || '#ff9dda'}
                          canDrag={!panMode && !spacePressed}
                          onChange={setBrushSize}
                        />
                      </Group>
                    </Group>
                  )}
                </Group>
              </Layer>
            </Stage>
          </div>

          <div role="status">
            <AnimatePresence>
              {freeDrawMode && drawHint && (
                <motion.p
                  className="absolute z-10 w-56 -ml-28 px-3 py-2 rounded-xl border-2 text-center text-sm shadow-lg pointer-events-none"
                  style={{
                    left: drawHint.x,
                    ...(drawHint.below ? { top: drawHint.y + 28 } : { bottom: `calc(100% - ${drawHint.y - 20}px)` }),
                    color: 'var(--text-primary)',
                    borderColor: 'var(--accent-primary)',
                    backgroundColor: currentTheme?.isDark ? '#2a1035' : '#ffffff',
                  }}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.3 }}
                >
                  drawing is on. turn it off to select objects.
                </motion.p>
              )}
            </AnimatePresence>
          </div>

          {!selectedBody && placedObjects.length === 0 && lines.length === 0 && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="text-center">
                {visualisImage && (
                  <img
                    src={getAssetPath('/visualis.webp')}
                    alt="Palette"
                    className="w-24 h-24 mb-4 opacity-30 mx-auto"
                  />
                )}
                <p className="text-lg font-medium opacity-50" style={{ color: 'var(--text-secondary)' }}>
                  Select a body type to start creating!
                </p>
              </div>
            </div>
          )}
        </motion.div>
      </div>

      {/* Instagram Tag Text */}
      <motion.p
        className="mt-6 text-center text-xs sm:text-sm px-4 max-w-2xl lg:max-w-none lg:whitespace-nowrap mx-auto"
        style={{ color: 'var(--text-secondary)' }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.8 }}
      >
        {currentTheme?.decorations?.[0] || '～ ♡'} feel free to share your creations on instagram and tag me{' '}
        <a
          href="https://www.instagram.com/kirametki/"
          target="_blank"
          rel="noopener noreferrer"
          className="gradient-text font-semibold hover:opacity-70 transition-opacity"
        >
          @kirametki
        </a>{' '}
        {currentTheme?.decorations?.[1] || '⋆｡°✩'}
      </motion.p>

      {/* Mobile Bottom Sheet UI */}
      {isMobileLayout && (
        <MobileBottomSheet theme={currentTheme}>
          {/* Quick Actions now inside sheet header */}
          <MobileQuickActions
            onExport={() => setExportMenuOpen(true)}
            onSave={handleSaveDesign}
            onRequest={handleRequestCreature}
            fromForm={fromForm}
            capturing={capturing}
            onContest={contest ? handleEnterContest : undefined}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onClear={handleClear}
            canUndo={history.length > 0}
            canRedo={redoHistory.length > 0}
            theme={currentTheme}
          />

          <MobileTabNavigation
            activeTab={mobileActiveTab}
            onTabChange={setMobileActiveTab}
            hasSelectedObject={selectedId !== null}
            theme={currentTheme}
          />

            <div className="flex-1 min-h-0 overflow-y-auto" style={{ overscrollBehavior: 'contain' }}>
              {mobileActiveTab === 'bodyType' && (
                <BodyTypeTabContent
                  bodyTypes={bodyTypes}
                  selectedBody={selectedBody}
                  bodySizeMultiplier={bodySizeMultiplier}
                  onBodySelect={handleBodySelect}
                  onSizeChange={setBodySizeMultiplier}
                  onHistorySave={() => saveToHistory()}
                  onUpload={handleUpload}
                  theme={currentTheme}
                />
              )}

              {mobileActiveTab === 'face' && (
                <FaceTabContent
                  parts={parts}
                  onAddObject={handleAddObject}
                  theme={currentTheme}
                />
              )}

              {mobileActiveTab === 'bodyParts' && (
                <BodyPartsTabContent
                  parts={parts}
                  onAddObject={handleAddObject}
                  theme={currentTheme}
                />
              )}

              {mobileActiveTab === 'colors' && (
                <ColorsTabContent
                  selectedBody={selectedBody}
                  selectedPart={selectedPart}
                  selectedDrawing={selectedDrawing}
                  drawingRows={drawingRows}
                  currentColor={currentColor}
                  drawingColor={drawingColor}
                  onBodyColorChange={handleBodyColorChange}
                  onBodyOutlineColorChange={handleBodyOutlineColorChange}
                  onObjectColorChange={handleObjectColorChange}
                  onObjectOutlineColorChange={handleObjectOutlineColorChange}
                  onDrawingColorChange={handleDrawingColorChange}
                  onDrawingRowChange={handleDrawingRowChange}
                  recentColors={swatches}
                  theme={currentTheme}
                />
              )}

              {mobileActiveTab === 'edit' && (
                <EditTabContent
                  selectedId={selectedId}
                  isDrawing={!!selectedDrawing}
                  onFlip={handleFlip}
                  onDuplicate={handleDuplicate}
                  onBringForward={() => handleMoveLayer('up')}
                  onSendBackward={() => handleMoveLayer('down')}
                  onMoveToFront={() => handleMoveLayer('front')}
                  onMoveToBack={() => handleMoveLayer('back')}
                  isLocked={selectedLocked}
                  onToggleLock={handleToggleLock}
                  onDelete={handleDelete}
                  theme={currentTheme}
                />
              )}
            </div>
          </MobileBottomSheet>
      )}

      {isMobileLayout && exportMenuOpen && (
        <ExportOptions
          variant="modal"
          theme={currentTheme}
          onExport={handleExport}
          name={designName}
          onNameChange={setDesignName}
          onClose={() => setExportMenuOpen(false)}
        />
      )}

      {contestDesign && <ContestEntryModal design={contestDesign} theme={currentTheme} onClose={closeContest} />}
      <input ref={fileInputRef} type="file" accept=".json,application/json" className="hidden" aria-label="save file" onChange={handleFile} />
      {dialog}
    </motion.div>
  );
};
