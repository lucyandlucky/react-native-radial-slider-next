//@ts-nocheck
import React from 'react';
import { act, render } from '@testing-library/react-native';
import { Circle } from 'react-native-svg';
import RadialSlider from '../RadialSlider';
import ButtonContent from '../ButtonContent';
import CenterContent from '../CenterContent';

jest.useFakeTimers();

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
