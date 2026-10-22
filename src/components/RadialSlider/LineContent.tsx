import React, { useMemo } from 'react';
import type { LineContentProps } from './types';
import { G, Line } from 'react-native-svg';
import { useRadialSlider } from './hooks';
import { Colors } from '../../theme';

const LineContent = (props: LineContentProps) => {
  const {
    radius = 100,
    thumbBorderWidth = 5,
    markerLineSize = 50,
    lineColor = Colors.grey,
    lineSpace = 3,
    lineTrackGap = 0,
    min = 0,
    max = 100,
    markerValue,
    isHideMarkerLine,
    fixedMarker = false,
    value,
    markerValueInterval = 10,
    lineLength,
  } = props;

  const {
    angle,
    lineCount,
    lines,
    lineHeight,
    isMarkerVariant,
    marks,
    isRadialCircleVariant,
    isRadialSliderVariant,
    isSpeedoMeterVariant,
  } = useRadialSlider(props);

  const hasMarkerTicks = !(
    isRadialCircleVariant ||
    isRadialSliderVariant ||
    isSpeedoMeterVariant
  );

  // Marker positions are derived from props; no post-mount state update is needed.
  const markerIndices = useMemo(() => {
    const indices = new Set<number>();
    if (!hasMarkerTicks) {
      return indices;
    }

    // Small ranges must still advance by at least one mark.
    const markerStep = Math.max(1, Math.round(max / markerValueInterval));
    for (let i = 0; i < marks.length; i += markerStep) {
      indices.add(
        Math.floor(
          ((((marks[i].value - min) * 100) / (max - min)) * lineCount) / 100
        )
      );
    }
    return indices;
  }, [hasMarkerTicks, lineCount, marks, max, min, markerValueInterval]);

  const markIndex = Math.floor(
    (((((!fixedMarker ? (markerValue as number) : (value as number)) - min) *
      100) /
      (max - min)) *
      lineCount) /
      100
  );

  const sliderPointAdjustment = -4 - 2 * (props.startAngle || 0);
  const adjustedSliderStartPoint =
    isRadialCircleVariant && props.startAngle != null
      ? props.startAngle + sliderPointAdjustment
      : 86;
  const lineRotation = isRadialCircleVariant ? adjustedSliderStartPoint : 90;
  const lineStartPosition = radius + lineHeight + lineTrackGap;
  const markerLineStartPosition = radius + markerLineSize + lineTrackGap;
  const defaultLineEndPosition = radius + lineHeight / 2;
  const lineCenter = radius + (lineHeight - thumbBorderWidth);

  // Reuse the static tick subtree while the thumb, callbacks or children change.
  return useMemo(() => {
    const visibleLines: React.ReactElement[] = [];
    for (let index = 0; index < lines.length; index++) {
      const isMarkerLine = markerIndices.has(index);
      if (
        index % lineSpace !== 0 &&
        index !== markIndex &&
        !(hasMarkerTicks && isMarkerLine)
      ) {
        continue;
      }

      const isSpeedoMarker = isMarkerVariant && isMarkerLine ? -10 : 0;
      const lineEndPosition = lineLength
        ? lineStartPosition - lineLength
        : defaultLineEndPosition + isSpeedoMarker + lineTrackGap;

      visibleLines.push(
        <Line
          key={index}
          x1={
            index === markIndex && !isHideMarkerLine
              ? markerLineStartPosition
              : lineStartPosition
          }
          x2={lineEndPosition}
          transform={`rotate(${index + lineRotation + angle})`}
          strokeWidth={3}
          stroke={lineColor}
          fill="none"
          strokeLinecap="round"
        />
      );
    }

    // All ticks share this translation; empty per-degree SVG groups are omitted.
    return (
      <G transform={`translate(${lineCenter}, ${lineCenter})`}>
        {visibleLines}
      </G>
    );
  }, [
    angle,
    defaultLineEndPosition,
    hasMarkerTicks,
    isHideMarkerLine,
    isMarkerVariant,
    lineCenter,
    lineColor,
    lineLength,
    lineRotation,
    lines,
    lineSpace,
    lineStartPosition,
    lineTrackGap,
    markIndex,
    markerIndices,
    markerLineStartPosition,
  ]);
};

export default LineContent;
