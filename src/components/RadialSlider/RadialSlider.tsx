import React, { useEffect, useMemo, useState } from 'react';
import Svg, {
  Path,
  Defs,
  LinearGradient,
  Stop,
  Circle,
  Polyline,
  Text as SvgText,
  NumberProp,
} from 'react-native-svg';
import { View, Platform, StyleSheet, Text } from 'react-native';
import type { RadialSliderDebugTouchConfig, RadialSliderProps } from './types';
import { styles } from './styles';
import { Colors } from '../../theme';
import { useSliderAnimation, useRadialSlider } from './hooks';
import { defaultProps } from './SliderDefaultProps';
import ButtonContent from './ButtonContent';
import CenterContent from './CenterContent';
import TailText from './TailText';
import LineContent from './LineContent';
import { getTapRegions } from './tapRegions';

const TAP_HIT_PADDING = 8;

const resolveDebugTouchConfig = (debugTouch?: RadialSliderDebugTouchConfig) => {
  if (debugTouch === true) {
    return {
      overlay: true,
      logs: true,
    };
  }

  if (!debugTouch) {
    return {
      overlay: false,
      logs: false,
    };
  }

  return {
    overlay: !!debugTouch.overlay,
    logs: !!debugTouch.logs,
  };
};

const RadialSlider = (props: RadialSliderProps & typeof defaultProps) => {
  const [isStart, setIsStart] = useState<boolean>(false);
  const [iconPosition, setIconPosition] = useState<string>('');

  const {
    step,
    radius,
    sliderWidth,
    unselectedSliderWidth,
    sliderTrackColor,
    linearGradient,
    thumbRadius,
    thumbBorderColor,
    thumbColor,
    thumbBorderWidth,
    style,
    markerLineSize,
    disabled,
    contentStyle,
    buttonContainerStyle,
    min,
    max,
    isHideSlider,
    isHideThumb,
    isHideCenterContent,
    isHideTailText,
    isHideButtons,
    gestureArea,
    tapToSeek,
    isHideLines,
    lineTrackGap,
    leftIconStyle,
    rightIconStyle,
    stroke,
    children,
    debugTouch,
  } = props;

  const {
    panResponder,
    getTapPanHandlers,
    seekToValue,
    value,
    setValue,
    curPoint,
    currentRadian,
    prevValue,
    isTouching,
    dragStartPoint,
    currentTouchPoint,
    gestureTrail,
    debugSnapshot,
  } = useSliderAnimation(props);

  const {
    svgSize,
    lineHeight,
    containerRef,
    startPoint,
    endPoint,
    startRadian,
    radianValue,
    isRadialCircleVariant,
    centerValue,
  } = useRadialSlider(props);

  useEffect(() => {
    if (!isStart) {
      return;
    }
    //check max value length
    const maxLength = max?.toString()?.length;

    const timerId = setTimeout(handleValue, maxLength > 2 ? 10 : 100);
    return () => clearTimeout(timerId);
  });

  const handleValue = () => {
    if (iconPosition === 'up' && max > value) {
      isStart && onPressButtons('up');
    } else if (iconPosition === 'down' && min < value) {
      isStart && onPressButtons('down');
    }
  };

  const leftButtonStyle = StyleSheet.flatten([
    leftIconStyle,
    (disabled || min === value) && {
      opacity: 0.5,
    },
  ]);

  const rightButtonStyle = StyleSheet.flatten([
    rightIconStyle,
    (disabled || max === value) && {
      opacity: 0.5,
    },
  ]);

  const onLayout = () => {
    const ref = containerRef.current as any;
    if (ref) {
      ref.measure((_x: any, _y: any, _width: any, _height: any) => {});
    }
  };

  const onPressButtons = (type: string) => {
    if (type === 'up' && max > value) {
      setValue((prevState: number) => {
        const calculatedValue = prevState + step;
        const roundedValue = parseFloat(calculatedValue.toFixed(1));

        return roundedValue;
      });
    } else if (type === 'down' && min < value) {
      setValue((prevState: number) => {
        const calculatedValue = prevState - step;
        const roundedValue = parseFloat(calculatedValue.toFixed(1));
        prevValue.current = roundedValue;

        return roundedValue;
      });
    }
  };

  const circleXPosition = isRadialCircleVariant
    ? centerValue < value
      ? -7
      : 4
    : 0;
  const thumbX = curPoint.x + circleXPosition;
  const sliderCenter = svgSize / 2;
  const svgWidth =
    svgSize + markerLineSize / 2 - (Platform.OS === 'web' ? 20 : 0);
  const svgHeight = svgSize + markerLineSize / 2;
  const viewBoxSize = svgSize + markerLineSize;
  const useFullSliderPanArea =
    gestureArea === undefined ? isHideButtons : gestureArea === 'slider';
  const debugTouchConfig = resolveDebugTouchConfig(debugTouch);
  const debugOverlayEnabled = debugTouchConfig.overlay;
  const startAngle = props.startAngle ?? 270;
  const variant = props.variant;
  const trackExtent =
    Math.max(sliderWidth, unselectedSliderWidth ?? sliderWidth) / 2;
  const thumbExtent = isHideThumb ? 0 : thumbRadius + thumbBorderWidth / 2;
  const tickExtent = isHideLines ? 0 : lineHeight + lineTrackGap;
  const innerRadius = Math.max(
    radius / 2,
    radius - Math.max(trackExtent, thumbExtent) - TAP_HIT_PADDING
  );
  const outerRadius = Math.min(
    (sliderCenter * viewBoxSize) / Math.max(svgWidth, svgHeight),
    radius + Math.max(trackExtent, thumbExtent, tickExtent) + TAP_HIT_PADDING
  );
  const tapRegions = useMemo(() => {
    if (!tapToSeek || isHideSlider) {
      return [];
    }
    return getTapRegions({
      min,
      max,
      step,
      radius,
      sliderWidth,
      thumbRadius,
      thumbBorderWidth,
      openingRadian: radianValue,
      startAngle,
      variant,
      innerRadius,
      outerRadius,
    });
  }, [
    tapToSeek,
    isHideSlider,
    min,
    max,
    step,
    radius,
    sliderWidth,
    thumbRadius,
    thumbBorderWidth,
    radianValue,
    startAngle,
    variant,
    innerRadius,
    outerRadius,
  ]);
  const hasTapRegions = tapRegions.length > 0;
  const captureContainer = useFullSliderPanArea && !tapToSeek;
  const tapRegionPaths = tapRegions.map(region => (
    <Path
      key={region.value}
      testID={`slider-tap-region-${region.value}`}
      d={region.path}
      fill="transparent"
      {...(useFullSliderPanArea
        ? getTapPanHandlers(region.value)
        : { disabled, onPress: () => seekToValue(region.value) })}
    />
  ));
  const thumb = !isHideThumb && (
    <Circle
      cx={thumbX}
      cy={curPoint.y}
      r={thumbRadius}
      fill={thumbColor || thumbBorderColor}
      stroke={thumbBorderColor}
      strokeWidth={thumbBorderWidth}
      {...(captureContainer ? {} : panResponder.panHandlers)}
    />
  );
  const gestureTrailPoints = gestureTrail
    .map(point => `${point.x},${point.y}`)
    .join(' ');
  const debugPanelLines = [
    `touch: ${isTouching ? 'YES' : 'NO'}`,
    `capture: ${
      hasTapRegions
        ? 'tap-regions'
        : captureContainer
        ? 'full-slider'
        : 'thumb-only'
    }`,
    `phase: ${debugSnapshot.phase}`,
    `value: ${value}`,
    `resolved: ${debugSnapshot.resolvedValue}`,
    `dx/dy: ${debugSnapshot.dx.toFixed(1)} / ${debugSnapshot.dy.toFixed(1)}`,
    `raw: ${debugSnapshot.rawValue.toFixed(1)}`,
    `radian: ${debugSnapshot.radian.toFixed(4)}`,
    `trail: ${gestureTrail.length}`,
  ];

  const strokeLinecap = isRadialCircleVariant ? 'square' : 'round';

  return (
    <View
      onLayout={onLayout}
      ref={containerRef as any}
      style={[styles.container, style, { width: svgSize, height: svgSize }]}
      {...(captureContainer ? panResponder.panHandlers : {})}
      testID="slider-view">
      <Svg
        width={svgWidth}
        height={svgHeight}
        viewBox={`-${markerLineSize / 2} -${
          markerLineSize / 2
        } ${viewBoxSize} ${viewBoxSize}`}
        preserveAspectRatio="none">
        <Defs>
          <LinearGradient x1="0%" y1="100%" x2="100%" y2="0%" id="gradient">
            {linearGradient.map(
              (
                item: {
                  offset: NumberProp | undefined;
                  color: string | undefined;
                },
                index: React.Key | null | undefined
              ) => (
                <Stop key={index} offset={item.offset} stopColor={item.color} />
              )
            )}
          </LinearGradient>
        </Defs>
        {!isRadialCircleVariant && !isHideTailText && <TailText {...props} />}
        {!isHideLines && <LineContent {...props} value={value} />}
        {!isHideSlider && (
          <>
            {debugOverlayEnabled && (
              <Circle
                pointerEvents="none"
                cx={sliderCenter}
                cy={sliderCenter}
                r={radius}
                fill="none"
                stroke="#ff66c4"
                strokeOpacity={0.35}
                strokeWidth={1}
                strokeDasharray="4 4"
              />
            )}
            {debugOverlayEnabled && gestureTrail.length > 1 && (
              <Polyline
                pointerEvents="none"
                points={gestureTrailPoints}
                fill="none"
                stroke="#ff3366"
                strokeWidth={2}
                strokeOpacity={0.75}
              />
            )}
            <Path
              pointerEvents={hasTapRegions ? 'none' : undefined}
              strokeWidth={unselectedSliderWidth ?? sliderWidth}
              stroke={sliderTrackColor}
              fill="none"
              strokeLinecap={strokeLinecap}
              d={`M${startPoint.x},${startPoint.y} A ${radius},${radius},0,${
                startRadian - radianValue >= Math.PI ? '1' : '0'
              },1,${endPoint.x},${endPoint.y}`}
            />
            <Path
              pointerEvents={hasTapRegions ? 'none' : undefined}
              strokeWidth={sliderWidth}
              stroke="url(#gradient)"
              fill="none"
              strokeLinecap={strokeLinecap}
              d={`M${startPoint.x},${startPoint.y} A ${radius},${radius},0,${
                startRadian - currentRadian >= Math.PI ? '1' : '0'
              },1,${curPoint.x},${curPoint.y}`}
            />
            {(!hasTapRegions || useFullSliderPanArea) && thumb}
            {debugOverlayEnabled &&
              tapRegions.map((region, index) => (
                <React.Fragment key={`debug-tap-region-${region.value}`}>
                  <Path
                    d={region.path}
                    fill={index % 2 === 0 ? '#0284C7' : '#10B981'}
                    fillOpacity={0.25}
                    stroke="#087A9E"
                    strokeWidth={0.8}
                    pointerEvents="none"
                  />
                  <SvgText
                    x={region.labelPoint.x}
                    y={region.labelPoint.y}
                    fill="#075985"
                    fontSize={9}
                    fontWeight="bold"
                    textAnchor="middle"
                    alignmentBaseline="middle"
                    pointerEvents="none">
                    {region.value}
                  </SvgText>
                </React.Fragment>
              ))}
            {debugOverlayEnabled && (
              <Circle
                pointerEvents="none"
                cx={thumbX}
                cy={curPoint.y}
                r={thumbRadius + thumbBorderWidth / 2}
                fill={isTouching ? '#ff4db8' : 'pink'}
                fillOpacity={isTouching ? 0.5 : 0.35}
                stroke={isTouching ? '#ff004d' : 'deeppink'}
                strokeWidth={isTouching ? 2 : 1}
              />
            )}
            {debugOverlayEnabled && (
              <Circle
                pointerEvents="none"
                cx={thumbX}
                cy={curPoint.y}
                r={4}
                fill="#8a2be2"
                stroke="#ffffff"
                strokeWidth={1}
              />
            )}
            {debugOverlayEnabled && (
              <Circle
                pointerEvents="none"
                cx={sliderCenter}
                cy={sliderCenter}
                r={3}
                fill="#8a2be2"
                stroke="#ffffff"
                strokeWidth={1}
              />
            )}
            {debugOverlayEnabled && dragStartPoint && (
              <Circle
                pointerEvents="none"
                cx={dragStartPoint.x}
                cy={dragStartPoint.y}
                r={6}
                fill="#ffa726"
                fillOpacity={0.7}
                stroke="#fb8c00"
                strokeWidth={2}
              />
            )}
            {debugOverlayEnabled && currentTouchPoint && (
              <Circle
                pointerEvents="none"
                cx={currentTouchPoint.x}
                cy={currentTouchPoint.y}
                r={7}
                fill={isTouching ? '#ff1744' : '#ff8a80'}
                fillOpacity={0.65}
                stroke="#ffffff"
                strokeWidth={2}
              />
            )}
            {/* Keep the interactive regions above the SVG debug labels and strokes. */}
            {tapRegionPaths}
            {hasTapRegions && !useFullSliderPanArea && thumb}
          </>
        )}
      </Svg>
      {debugOverlayEnabled && (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            ...(hasTapRegions
              ? { bottom: '100%', marginBottom: 8 }
              : { top: 8 }),
            left: 8,
            paddingHorizontal: 8,
            paddingVertical: 6,
            borderRadius: 8,
            backgroundColor: 'rgba(17, 17, 17, 0.72)',
            borderWidth: 1,
            borderColor: 'rgba(255, 255, 255, 0.12)',
          }}>
          {debugPanelLines.map(line => (
            <Text
              key={line}
              style={{
                color: '#ffffff',
                fontSize: 10,
                lineHeight: 14,
              }}>
              {line}
            </Text>
          ))}
        </View>
      )}
      <View style={[styles.content, contentStyle]} pointerEvents="box-none">
        {children}
        {/* Center Content */}
        {!isHideCenterContent && <CenterContent {...props} value={value} />}
        {/* Button Content */}
        {!isRadialCircleVariant && !isHideButtons && (
          <View style={[styles.buttonsWrapper, buttonContainerStyle]}>
            <View style={styles.center}>
              <ButtonContent
                onPress={() => onPressButtons('down')}
                onLongPress={() => {
                  setIsStart(true);
                  setIconPosition('down');
                }}
                onPressOut={() => setIsStart(false)}
                buttonType="left-btn"
                style={leftButtonStyle}
                disabled={disabled || min === value}
                stroke={stroke ?? Colors.blue}
              />
              <ButtonContent
                disabled={disabled || max === value}
                onPress={() => onPressButtons('up')}
                onLongPress={() => {
                  setIsStart(true);
                  setIconPosition('up');
                }}
                onPressOut={() => setIsStart(false)}
                style={rightButtonStyle}
                buttonType="right-btn"
                stroke={stroke ?? Colors.blue}
              />
            </View>
          </View>
        )}
      </View>
    </View>
  );
};

RadialSlider.defaultProps = defaultProps;
export default RadialSlider;
