//@ts-nocheck
import React from 'react';
import { act, render } from '@testing-library/react-native';
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';
import RadialSlider from '../RadialSlider';
import ButtonContent from '../ButtonContent';
import CenterContent from '../CenterContent';
import { getTapRegions } from '../tapRegions';

jest.useFakeTimers();

describe('tap region geometry', () => {
  it.each([
    [16, 32, 1, 17],
    [61, 90, 1, 30],
    [0, 2.5, 1, 4],
    [0, 1, 0.1, 11],
  ])(
    'covers every step from %s to %s with step %s',
    (min, max, step, count) => {
      const regions = getTapRegions({
        min,
        max,
        step,
        radius: 100,
        sliderWidth: 6,
        thumbRadius: 8,
        thumbBorderWidth: 2,
        openingRadian: Math.PI / 3,
        variant: 'default',
        startAngle: 270,
        innerRadius: 83,
        outerRadius: 120,
      });
      expect(regions).toHaveLength(count);
      expect(regions[0].value).toBe(min);
      expect(regions[count - 1].value).toBe(max);
      for (let index = 0; index < count - 1; index++) {
        // Consecutive sectors meet at the same outer boundary point.
        expect(regions[index].path.split(' ')[6]).toBe(
          regions[index + 1].path.split(' ')[1]
        );
      }
    }
  );
});

function touchEvent(x = 0, previousX = x, time = 1) {
  return {
    nativeEvent: { touches: [{ pageX: x, pageY: 0 }] },
    touchHistory: {
      touchBank: [
        {
          touchActive: true,
          startPageX: 0,
          startPageY: 0,
          startTimeStamp: 1,
          previousPageX: previousX,
          previousPageY: 0,
          previousTimeStamp: time - 1,
          currentPageX: x,
          currentPageY: 0,
          currentTimeStamp: time,
        },
      ],
      numberActiveTouches: 1,
      indexOfSingleActiveTouch: 0,
      mostRecentTimeStamp: time,
    },
    persist: () => {},
  };
}

describe('RadialSlider component', () => {
  it.each([false, true])(
    'only captures the visible knob in thumb mode with isHideButtons=%s',
    isHideButtons => {
      const onDragStateChange = jest.fn();
      const { getByTestId, UNSAFE_getAllByType } = render(
        <RadialSlider
          isHideButtons={isHideButtons}
          gestureArea="thumb"
          thumbRadius={12}
          onDragStateChange={onDragStateChange}
        />
      );
      const gestureCircles = UNSAFE_getAllByType(Circle).filter(
        circle => typeof circle.props.onResponderMove === 'function'
      );

      expect(getByTestId('slider-view').props.onResponderMove).toBeUndefined();
      expect(gestureCircles).toHaveLength(1);
      expect(gestureCircles[0].props.r).toBe(12);
      expect(gestureCircles[0].props.fill).not.toBe('pink');
      expect(onDragStateChange).not.toHaveBeenCalled();
      act(() => {
        expect(gestureCircles[0].props.onStartShouldSetResponder({})).toBe(
          true
        );
      });
      expect(onDragStateChange).toHaveBeenCalledWith(true);
    }
  );

  it('does not expand the touch target when the debug overlay is enabled', () => {
    const { UNSAFE_getAllByType } = render(
      <RadialSlider
        isHideButtons
        gestureArea="thumb"
        thumbRadius={12}
        debugTouch={{ overlay: true }}
      />
    );
    const circles = UNSAFE_getAllByType(Circle);
    const gestureCircles = circles.filter(
      circle => typeof circle.props.onResponderMove === 'function'
    );

    expect(gestureCircles).toHaveLength(1);
    expect(gestureCircles[0].props.r).toBe(12);
    const overlay = circles.find(circle => circle.props.fill === 'pink');
    expect(overlay.props.pointerEvents).toBe('none');
    expect(overlay.props.onResponderMove).toBeUndefined();
  });

  it.each([
    { isHideButtons: true },
    { isHideButtons: false, gestureArea: 'slider' },
  ])('captures the whole container in slider mode: %p', props => {
    const { getByTestId } = render(<RadialSlider {...props} />);

    expect(getByTestId('slider-view').props.onResponderMove).toEqual(
      expect.any(Function)
    );
  });

  it('draws the debug regions using the same paths as the topmost tap targets', () => {
    const { getByTestId, UNSAFE_getByType, UNSAFE_getAllByType } = render(
      <RadialSlider
        min={16}
        max={32}
        value={22}
        step={1}
        isHideButtons
        tapToSeek
        debugTouch={{ overlay: true }}
      />
    );
    const paths = UNSAFE_getAllByType(Path);
    const hitRegions = paths.filter(path =>
      path.props.testID?.startsWith('slider-tap-region-')
    );
    const outlines = paths.filter(path => path.props.stroke === '#087A9E');
    expect(hitRegions.map(region => region.props.testID)).toEqual(
      Array.from(
        { length: 17 },
        (_, index) => `slider-tap-region-${16 + index}`
      )
    );
    expect(outlines.map(path => path.props.d)).toEqual(
      hitRegions.map(path => path.props.d)
    );
    const svgLayers = UNSAFE_getByType(Svg).findAll(
      node =>
        node.type === Path || node.type === SvgText || node.type === Circle
    );
    expect(svgLayers.slice(-hitRegions.length)).toEqual(hitRegions);
    expect(getByTestId('slider-view').props.onResponderGrant).toBeUndefined();
    expect(outlines.every(path => path.props.pointerEvents === 'none')).toBe(
      true
    );
  });

  it.each([16, 24, 32])(
    'taps the full region for %s and completes that exact value once',
    target => {
      const onChange = jest.fn();
      const onComplete = jest.fn();
      const { UNSAFE_getAllByType } = render(
        <RadialSlider
          min={16}
          max={32}
          value={22}
          isHideButtons
          tapToSeek
          onChange={onChange}
          onComplete={onComplete}
        />
      );
      const region = UNSAFE_getAllByType(Path).find(
        node => node.props.testID === `slider-tap-region-${target}`
      );
      const event = touchEvent();
      act(() => {
        expect(region.props.onStartShouldSetResponderCapture(event)).toBe(true);
        region.props.onResponderGrant(event);
        region.props.onResponderRelease(event);
      });
      expect(onChange.mock.calls).toEqual([[target]]);
      expect(onComplete.mock.calls).toEqual([[target]]);
    }
  );

  it('treats a drag starting over a tap region as a drag', () => {
    const onChange = jest.fn();
    const onComplete = jest.fn();
    const { UNSAFE_getAllByType } = render(
      <RadialSlider
        min={7}
        max={37}
        value={22}
        isHideButtons
        tapToSeek
        onChange={onChange}
        onComplete={onComplete}
      />
    );
    const region = UNSAFE_getAllByType(Path).find(
      node => node.props.testID === 'slider-tap-region-30'
    );
    act(() => {
      region.props.onResponderGrant(touchEvent());
      region.props.onResponderMove(touchEvent(20, 0, 2));
      region.props.onResponderRelease(touchEvent(20, 20, 3));
    });
    expect(onChange).toHaveBeenCalledWith(23);
    expect(onComplete.mock.calls).toEqual([[23]]);
  });

  it('does not complete a tap region when its gesture is cancelled', () => {
    const onComplete = jest.fn();
    const { UNSAFE_getAllByType } = render(
      <RadialSlider
        min={16}
        max={32}
        value={22}
        isHideButtons
        tapToSeek
        onComplete={onComplete}
      />
    );
    const region = UNSAFE_getAllByType(Path).find(
      node => node.props.testID === 'slider-tap-region-26'
    );
    const event = touchEvent();
    act(() => {
      region.props.onResponderGrant(event);
      region.props.onResponderTerminate(event);
    });
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('allows track taps in thumb mode while keeping the knob draggable', () => {
    const onComplete = jest.fn();
    const { UNSAFE_getAllByType } = render(
      <RadialSlider
        min={16}
        max={32}
        value={22}
        gestureArea="thumb"
        tapToSeek
        onComplete={onComplete}
      />
    );
    const region = UNSAFE_getAllByType(Path).find(
      node => node.props.testID === 'slider-tap-region-26'
    );
    act(() => region.props.onPress());
    expect(onComplete.mock.calls).toEqual([[26]]);
    expect(
      UNSAFE_getAllByType(Circle).some(
        circle => typeof circle.props.onResponderMove === 'function'
      )
    ).toBe(true);
  });

  it('does not lock scrolling when touching a disabled knob', () => {
    const onDragStateChange = jest.fn();
    const { UNSAFE_getAllByType } = render(
      <RadialSlider
        disabled
        isHideButtons
        gestureArea="thumb"
        onDragStateChange={onDragStateChange}
      />
    );
    const knob = UNSAFE_getAllByType(Circle).find(
      circle => typeof circle.props.onResponderMove === 'function'
    );

    expect(knob.props.onStartShouldSetResponder({})).toBe(false);
    expect(onDragStateChange).not.toHaveBeenCalled();
  });

  it('leaves the container available for scrolling when the knob is hidden', () => {
    const { getByTestId, UNSAFE_queryAllByType } = render(
      <RadialSlider isHideButtons isHideThumb gestureArea="thumb" />
    );

    expect(getByTestId('slider-view').props.onResponderMove).toBeUndefined();
    expect(
      UNSAFE_queryAllByType(Circle).filter(
        circle => typeof circle.props.onResponderMove === 'function'
      )
    ).toHaveLength(0);
  });

  it('Match Snapshot', () => {
    const { toJSON } = render(<RadialSlider />);
    expect(toJSON()).toMatchSnapshot();
  });

  it('does not schedule button repeat timers while idle', () => {
    jest.clearAllTimers();
    render(<RadialSlider isHideButtons />);
    expect(jest.getTimerCount()).toBe(0);
  });

  it('continues repeating a held button and stops on release', () => {
    jest.clearAllTimers();
    const view = render(<RadialSlider min={7} max={37} value={22} />);
    const rightButton = () => view.UNSAFE_getAllByType(ButtonContent)[1];

    act(() => rightButton().props.onLongPress());
    act(() => jest.advanceTimersByTime(100));
    expect(view.UNSAFE_getByType(CenterContent).props.value).toBe(23);
    act(() => jest.advanceTimersByTime(100));
    expect(view.UNSAFE_getByType(CenterContent).props.value).toBe(24);

    act(() => rightButton().props.onPressOut());
    expect(jest.getTimerCount()).toBe(0);
    act(() => jest.advanceTimersByTime(500));
    expect(view.UNSAFE_getByType(CenterContent).props.value).toBe(24);
  });
});
