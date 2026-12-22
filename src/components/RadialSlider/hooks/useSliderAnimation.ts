import { useEffect, useRef, useState } from 'react';
import {
  GestureResponderEvent,
  PanResponder,
  PanResponderGestureState,
  PanResponderInstance,
} from 'react-native';
import {
  cartesianToPolar,
  getCurrentRadian,
  getRadianByValue,
  polarToCartesian,
} from '../../../utils/commonHelpers';
import type {
  RadialSliderAnimationHookProps,
  RadialSliderDebugTouchConfig,
} from '../types';
import useRadialSlider from './useRadialSlider';

interface StartCartesianProps {
  x: number;
  y: number;
}

interface SliderGestureState {
  moveStartValue: number;
  startCartesian: StartCartesianProps;
  moveStartRadian: number;
  tapValue?: number;
  hasDragged?: boolean;
}

interface SliderGestureDebugSnapshot {
  phase: 'idle' | 'grant' | 'move' | 'release' | 'terminate' | 'disabled';
  dx: number;
  dy: number;
  rawValue: number;
  resolvedValue: number;
  radian: number;
}

const MAX_GESTURE_TRAIL_POINTS = 24;
const TAP_MOVEMENT_THRESHOLD = 6;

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

const useSliderAnimation = (props: RadialSliderAnimationHookProps) => {
  const {
    step = 1,
    radius = 100,
    sliderWidth = 18,
    thumbRadius = 18,
    thumbBorderWidth = 5,
    disabled,
    min = 0,
    onChange = () => {},
    max = 100,
    onComplete = () => {},
    onDragStateChange,
    startAngle = 270,
    variant = 'default',
    debugTouch,
  } = props;

  const gestureRef = useRef<SliderGestureState | null>(null);
  const draggingRef = useRef(false);
  const onDragStateChangeRef = useRef(onDragStateChange);
  onDragStateChangeRef.current = onDragStateChange;
  const { radianValue } = useRadialSlider(props);
  const prevValue = useRef(props.value > min ? props.value : min);
  const debugTouchConfig = resolveDebugTouchConfig(debugTouch);
  const debugOverlayEnabled = debugTouchConfig.overlay;
  const debugLogsEnabled = debugTouchConfig.logs;
  const dragStartPointRef = useRef<StartCartesianProps | null>(null);
  const currentTouchPointRef = useRef<StartCartesianProps | null>(null);
  const gestureTrailRef = useRef<StartCartesianProps[]>([]);

  const [value, setValue] = useState(
    props?.value < min ? min : props?.value > max ? max : props?.value
  );
  const [isTouching, setIsTouching] = useState(false);
  const [dragStartPoint, setDragStartPoint] =
    useState<StartCartesianProps | null>(null);
  const [currentTouchPoint, setCurrentTouchPoint] =
    useState<StartCartesianProps | null>(null);
  const [gestureTrail, setGestureTrail] = useState<StartCartesianProps[]>([]);
  const [debugSnapshot, setDebugSnapshot] =
    useState<SliderGestureDebugSnapshot>({
      phase: 'idle',
      dx: 0,
      dy: 0,
      rawValue: prevValue.current,
      resolvedValue: prevValue.current,
      radian: 0,
    });

  const syncDragStartPoint = (point: StartCartesianProps | null) => {
    dragStartPointRef.current = point;
    if (debugOverlayEnabled) {
      setDragStartPoint(point);
    }
  };

  const syncCurrentTouchPoint = (point: StartCartesianProps | null) => {
    currentTouchPointRef.current = point;
    if (debugOverlayEnabled) {
      setCurrentTouchPoint(point);
    }
  };

  const syncGestureTrail = (points: StartCartesianProps[]) => {
    gestureTrailRef.current = points;
    if (debugOverlayEnabled) {
      setGestureTrail(points);
    }
  };

  const appendGestureTrail = (point: StartCartesianProps) => {
    const nextTrail = [
      ...gestureTrailRef.current.slice(-(MAX_GESTURE_TRAIL_POINTS - 1)),
      point,
    ];

    syncGestureTrail(nextTrail);
  };

  const logGestureDebug = (
    phase: SliderGestureDebugSnapshot['phase'],
    payload: Record<string, unknown>
  ) => {
    if (!debugLogsEnabled) {
      return;
    }
    console.log(`[RadialSlider][${phase}]`, payload);
  };

  const updateDragging = (dragging: boolean) => {
    if (draggingRef.current === dragging) {
      return;
    }
    draggingRef.current = dragging;
    onDragStateChangeRef.current?.(dragging);
  };

  const shouldClaimGesture = () => {
    if (disabled) {
      return false;
    }
    // Lock a parent ScrollView during capture, before grant/value updates render.
    updateDragging(true);
    return true;
  };

  useEffect(() => {
    if (max < props?.value) {
      setValue(max);
      prevValue.current = max;
    } else if (min > props?.value) {
      setValue(min);
      prevValue.current = min;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [max, min]);

  useEffect(() => {
    if (min <= props?.value && max >= props?.value) {
      setValue(props?.value);
      prevValue.current = props?.value;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props?.value]);

  // A disabled slider or a changed range invalidates the active gesture.
  useEffect(() => {
    gestureRef.current = null;
    updateDragging(false);
    setIsTouching(false);
  }, [min, max, disabled]);

  useEffect(
    () => () => {
      gestureRef.current = null;
      updateDragging(false);
    },
    []
  );

  // useEffect(() => {
  //   onChange(value);
  //   prevValue.current = value;
  //   // eslint-disable-next-line react-hooks/exhaustive-deps
  // }, [value]);

  const handlePanResponderGrant = () => {
    if (disabled) {
      gestureRef.current = null;
      updateDragging(false);
      return false;
    }
    updateDragging(true);
    const moveStartValue = prevValue.current;
    const moveStartRadian = getRadianByValue(
      prevValue.current,
      radianValue,
      max,
      min
    );
    const startCartesian = polarToCartesian(
      moveStartRadian,
      radius,
      sliderWidth,
      thumbRadius,
      thumbBorderWidth as number,
      startAngle,
      variant
    );
    gestureRef.current = { moveStartValue, startCartesian, moveStartRadian };
    if (debugOverlayEnabled) {
      setIsTouching(true);
    }
    syncDragStartPoint(startCartesian);
    syncCurrentTouchPoint(startCartesian);
    syncGestureTrail([startCartesian]);
    if (debugOverlayEnabled) {
      setDebugSnapshot({
        phase: 'grant',
        dx: 0,
        dy: 0,
        rawValue: prevValue.current,
        resolvedValue: prevValue.current,
        radian: moveStartRadian,
      });
    }
    logGestureDebug('grant', {
      disabled: !!disabled,
      value: prevValue.current,
      startPoint: startCartesian,
      startRadian: moveStartRadian,
    });
    return true;
  };

  const handlePanResponderMove = (
    _e: GestureResponderEvent,
    gestureState: PanResponderGestureState
  ) => {
    if (disabled) {
      gestureRef.current = null;
      if (debugOverlayEnabled) {
        setDebugSnapshot(prevState => ({
          ...prevState,
          phase: 'disabled',
        }));
      }
      logGestureDebug('disabled', {
        reason: 'move_blocked',
        value: prevValue.current,
      });
      return;
    }
    const gesture = gestureRef.current;
    if (!gesture) {
      return;
    }
    if (gesture.tapValue !== undefined && !gesture.hasDragged) {
      if (
        Math.hypot(gestureState.dx, gestureState.dy) < TAP_MOVEMENT_THRESHOLD
      ) {
        return;
      }
      gesture.hasDragged = true;
    }
    const { startCartesian, moveStartValue, moveStartRadian } = gesture;
    let { x, y } = startCartesian;
    x += gestureState.dx;
    y += gestureState.dy;
    const touchPoint = { x, y };

    const radian = cartesianToPolar(
      x,
      y,
      radius,
      sliderWidth,
      thumbRadius,
      thumbBorderWidth as number,
      startAngle,
      variant
    );

    const ratio =
      (moveStartRadian - radian) / ((Math.PI - (radianValue as number)) * 2);

    const diff = max - min;

    let nValue: any;
    if (step) {
      nValue = moveStartValue + Math.round((ratio * diff) / step) * step;
    } else {
      nValue = moveStartValue + ratio * diff;
    }
    nValue = Math.max(min, Math.min(max, nValue));

    const roundedValue = parseFloat(nValue.toFixed(1));
    const nextValue =
      Math.abs(roundedValue - prevValue.current) > diff / 4
        ? prevValue.current
        : roundedValue;
    prevValue.current = nextValue;
    setValue(nextValue);

    syncCurrentTouchPoint(touchPoint);
    appendGestureTrail(touchPoint);
    if (debugOverlayEnabled) {
      setDebugSnapshot({
        phase: 'move',
        dx: gestureState.dx,
        dy: gestureState.dy,
        rawValue: parseFloat(nValue.toFixed(1)),
        resolvedValue: nextValue,
        radian,
      });
    }
    logGestureDebug('move', {
      dx: Number(gestureState.dx.toFixed(2)),
      dy: Number(gestureState.dy.toFixed(2)),
      rawValue: parseFloat(nValue.toFixed(1)),
      resolvedValue: nextValue,
      touchPoint,
      startPoint: dragStartPointRef.current,
      radian: Number(radian.toFixed(4)),
    });
    onChange(nextValue);
  };

  const seekToValue = (nextValue: number) => {
    if (disabled || nextValue < min || nextValue > max) {
      return;
    }
    const changed = nextValue !== prevValue.current;
    prevValue.current = nextValue;
    setValue(nextValue);
    if (changed) {
      onChange(nextValue);
    }

    const radian = getRadianByValue(nextValue, radianValue, max, min);
    const point = polarToCartesian(
      radian,
      radius,
      sliderWidth,
      thumbRadius,
      thumbBorderWidth,
      startAngle,
      variant
    );
    syncDragStartPoint(point);
    syncCurrentTouchPoint(point);
    syncGestureTrail([point]);
    if (debugOverlayEnabled) {
      setDebugSnapshot({
        phase: 'release',
        dx: 0,
        dy: 0,
        rawValue: nextValue,
        resolvedValue: nextValue,
        radian,
      });
    }
    logGestureDebug('release', { tap: true, value: nextValue, radian });
    onComplete(nextValue);
  };

  const handlePanResponderEnd = (terminated = false) => {
    const gesture = gestureRef.current;
    gestureRef.current = null;
    updateDragging(false);
    if (debugOverlayEnabled) {
      setIsTouching(false);
    }
    if (disabled) {
      if (debugOverlayEnabled) {
        setDebugSnapshot(prevState => ({
          ...prevState,
          phase: 'disabled',
        }));
      }
      logGestureDebug('disabled', {
        reason: 'end_blocked',
        value: prevValue.current,
      });
      return;
    }
    if (!gesture) {
      return;
    }
    if (gesture.tapValue !== undefined && !gesture.hasDragged && !terminated) {
      seekToValue(gesture.tapValue);
      return;
    }
    if (debugOverlayEnabled) {
      setDebugSnapshot(prevState => ({
        ...prevState,
        phase: terminated ? 'terminate' : 'release',
        resolvedValue: prevValue.current,
      }));
    }
    logGestureDebug(terminated ? 'terminate' : 'release', {
      at: Date.now(),
      value: prevValue.current,
      startPoint: dragStartPointRef.current,
      endPoint: currentTouchPointRef.current,
      trailLength: gestureTrailRef.current.length,
    });
    if (gesture.tapValue !== undefined && !gesture.hasDragged) {
      return;
    }
    onComplete(prevValue.current);
  };

  // Keep one responder throughout a drag, while using the latest props/callbacks.
  const handlersRef = useRef({
    claim: shouldClaimGesture,
    grant: handlePanResponderGrant,
    move: handlePanResponderMove,
    end: handlePanResponderEnd,
    reject: () => updateDragging(false),
  });
  handlersRef.current = {
    claim: shouldClaimGesture,
    grant: handlePanResponderGrant,
    move: handlePanResponderMove,
    end: handlePanResponderEnd,
    reject: () => updateDragging(false),
  };

  const panResponder = useRef<PanResponderInstance | null>(null);
  if (!panResponder.current) {
    panResponder.current = PanResponder.create({
      onStartShouldSetPanResponder: () => handlersRef.current.claim(),
      onStartShouldSetPanResponderCapture: () => handlersRef.current.claim(),
      onMoveShouldSetPanResponder: () => handlersRef.current.claim(),
      onMoveShouldSetPanResponderCapture: () => handlersRef.current.claim(),
      onPanResponderReject: () => handlersRef.current.reject(),
      onPanResponderGrant: () => handlersRef.current.grant(),
      onPanResponderMove: (event, gestureState) =>
        handlersRef.current.move(event, gestureState),
      onPanResponderRelease: () => handlersRef.current.end(),
      onPanResponderTerminationRequest: () => false,
      onPanResponderTerminate: () => handlersRef.current.end(true),
      onShouldBlockNativeResponder: () => true,
    });
  }

  const panHandlers = panResponder.current.panHandlers;
  const getTapPanHandlers = (tapValue: number) => ({
    ...panHandlers,
    onResponderGrant: (event: GestureResponderEvent) => {
      const result = panHandlers.onResponderGrant?.(event);
      if (gestureRef.current) {
        gestureRef.current.tapValue = tapValue;
      }
      return result;
    },
  });

  const currentRadian = getCurrentRadian(value, radianValue, max, min);

  const curPoint = polarToCartesian(
    currentRadian,
    radius,
    sliderWidth,
    thumbRadius,
    thumbBorderWidth as number,
    startAngle,
    variant
  );

  return {
    panResponder: panResponder.current,
    getTapPanHandlers,
    seekToValue,
    prevValue,
    value,
    setValue,
    curPoint,
    currentRadian,
    isTouching,
    dragStartPoint,
    currentTouchPoint,
    gestureTrail,
    debugSnapshot,
  };
};

export default useSliderAnimation;
