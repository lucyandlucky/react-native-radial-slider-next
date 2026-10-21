import React from 'react';
import { act, render } from '@testing-library/react-native';
import { PanResponder } from 'react-native';
import type {
  GestureResponderEvent,
  PanResponderGestureState,
} from 'react-native';
import type { RadialSliderAnimationHookProps } from '../types';
import useSliderAnimation from '../hooks/useSliderAnimation';

type GestureCallback =
  | 'onPanResponderGrant'
  | 'onPanResponderMove'
  | 'onPanResponderRelease'
  | 'onPanResponderTerminate'
  | 'onPanResponderReject';

type ClaimCallback =
  | 'onStartShouldSetPanResponder'
  | 'onStartShouldSetPanResponderCapture'
  | 'onMoveShouldSetPanResponder'
  | 'onMoveShouldSetPanResponderCapture';

let createResponder: jest.SpyInstance<
  ReturnType<typeof PanResponder.create>,
  Parameters<typeof PanResponder.create>
>;

beforeEach(() => {
  createResponder = jest.spyOn(PanResponder, 'create');
});

afterEach(() => {
  createResponder.mockRestore();
});

function renderSlider(
  initialProps: Partial<RadialSliderAnimationHookProps> = {}
) {
  let result: ReturnType<typeof useSliderAnimation>;
  let props: RadialSliderAnimationHookProps = {
    value: 22,
    min: 7,
    max: 37,
    ...initialProps,
  };

  function Slider(hookProps: RadialSliderAnimationHookProps) {
    result = useSliderAnimation(hookProps);
    return null;
  }

  const view = render(<Slider {...props} />);

  const fire = (name: GestureCallback | ClaimCallback, dx = 0, dy = 0) => {
    const index = createResponder.mock.results.findIndex(
      call => call.value === result.panResponder
    );
    const callback = createResponder.mock.calls[index][0][name];
    let response: boolean | void;

    act(() => {
      response = callback?.(
        {} as GestureResponderEvent,
        {
          dx,
          dy,
        } as PanResponderGestureState
      );
    });
    return response;
  };

  return {
    get result() {
      return result;
    },
    rerender(nextProps: Partial<RadialSliderAnimationHookProps> = {}) {
      props = { ...props, ...nextProps };
      view.rerender(<Slider {...props} />);
    },
    grant: () => fire('onPanResponderGrant'),
    claim: (name: ClaimCallback = 'onStartShouldSetPanResponderCapture') =>
      fire(name),
    move: (dx: number) => fire('onPanResponderMove', dx),
    end: (name: GestureCallback = 'onPanResponderRelease') => fire(name),
    unmount: view.unmount,
  };
}

describe('slider gesture lifecycle', () => {
  it('locks scrolling during capture before grant and unlocks only once on release', () => {
    const onDragStateChange = jest.fn();
    const slider = renderSlider({ onDragStateChange });

    expect(slider.claim()).toBe(true);
    expect(onDragStateChange.mock.calls).toEqual([[true]]);
    slider.claim('onStartShouldSetPanResponder');
    slider.grant();
    slider.rerender();
    slider.claim('onMoveShouldSetPanResponderCapture');
    slider.move(20);
    expect(onDragStateChange.mock.calls).toEqual([[true]]);

    slider.end();
    slider.end();
    expect(onDragStateChange.mock.calls).toEqual([[true], [false]]);
  });

  it('does not capture touches or lock scrolling while disabled', () => {
    const onDragStateChange = jest.fn();
    const slider = renderSlider({ disabled: true, onDragStateChange });

    for (const name of [
      'onStartShouldSetPanResponder',
      'onStartShouldSetPanResponderCapture',
      'onMoveShouldSetPanResponder',
      'onMoveShouldSetPanResponderCapture',
    ] as const) {
      expect(slider.claim(name)).toBe(false);
    }
    slider.grant();
    expect(onDragStateChange).not.toHaveBeenCalled();
  });

  it('unlocks scrolling if another responder rejects the capture request', () => {
    const onDragStateChange = jest.fn();
    const onComplete = jest.fn();
    const slider = renderSlider({ onDragStateChange, onComplete });

    slider.claim();
    slider.end('onPanResponderReject');
    slider.end();

    expect(onDragStateChange.mock.calls).toEqual([[true], [false]]);
    expect(onComplete).not.toHaveBeenCalled();
  });

  it.each(['onPanResponderRelease', 'onPanResponderTerminate'] as const)(
    'uses the latest drag callback to unlock scrolling on %s',
    endEvent => {
      const firstOnDragStateChange = jest.fn();
      const nextOnDragStateChange = jest.fn();
      const slider = renderSlider({
        onDragStateChange: firstOnDragStateChange,
      });

      slider.claim();
      slider.grant();
      slider.rerender({ onDragStateChange: nextOnDragStateChange });
      slider.end(endEvent);
      slider.unmount();

      expect(firstOnDragStateChange.mock.calls).toEqual([[true]]);
      expect(nextOnDragStateChange.mock.calls).toEqual([[false]]);
    }
  );

  it('unlocks scrolling when disabled during a drag', () => {
    const onDragStateChange = jest.fn();
    const slider = renderSlider({ onDragStateChange });

    slider.grant();
    slider.rerender({ disabled: true });
    slider.end();

    expect(onDragStateChange.mock.calls).toEqual([[true], [false]]);
  });

  it('unlocks scrolling when the range changes during a drag', () => {
    const onDragStateChange = jest.fn();
    const slider = renderSlider({ onDragStateChange });

    slider.grant();
    slider.rerender({ max: 42 });
    slider.end();

    expect(onDragStateChange.mock.calls).toEqual([[true], [false]]);
  });

  it('unlocks scrolling when unmounted during a drag', () => {
    const onDragStateChange = jest.fn();
    const slider = renderSlider({ onDragStateChange });

    slider.grant();
    slider.unmount();

    expect(onDragStateChange.mock.calls).toEqual([[true], [false]]);
  });

  it('keeps a drag working after async enable and a parent render', () => {
    const onChange = jest.fn();
    const onComplete = jest.fn();
    const slider = renderSlider({ disabled: true, onChange, onComplete });
    const responder = slider.result.panResponder;

    slider.rerender({ disabled: false });
    slider.grant();
    // Mirrors the parent disabling ScrollView after touching the dial.
    slider.rerender();
    slider.move(20);
    slider.move(30);
    slider.end();

    expect(slider.result.panResponder).toBe(responder);
    expect(slider.result.value).toBe(24);
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onComplete).toHaveBeenCalledWith(24);
  });

  it('ignores move and release events without a grant', () => {
    const onChange = jest.fn();
    const onComplete = jest.fn();
    const slider = renderSlider({ onChange, onComplete });

    slider.move(20);
    slider.end();

    expect(slider.result.value).toBe(22);
    expect(onChange).not.toHaveBeenCalled();
    expect(onComplete).not.toHaveBeenCalled();
  });

  it.each(['onPanResponderRelease', 'onPanResponderTerminate'] as const)(
    'ignores stale events after %s',
    endEvent => {
      const onChange = jest.fn();
      const onComplete = jest.fn();
      const slider = renderSlider({ onChange, onComplete });

      slider.grant();
      slider.move(20);
      slider.end(endEvent);
      slider.move(30);
      slider.end(endEvent);

      expect(slider.result.value).toBe(23);
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onComplete).toHaveBeenCalledTimes(1);
      expect(onComplete).toHaveBeenCalledWith(23);
    }
  );

  it('uses updated callbacks without losing an active drag', () => {
    const firstOnChange = jest.fn();
    const firstOnComplete = jest.fn();
    const nextOnChange = jest.fn();
    const nextOnComplete = jest.fn();
    const slider = renderSlider({
      onChange: firstOnChange,
      onComplete: firstOnComplete,
    });

    slider.grant();
    slider.move(20);
    slider.rerender({ onChange: nextOnChange, onComplete: nextOnComplete });
    slider.move(30);
    slider.end();

    expect(firstOnChange).toHaveBeenCalledTimes(1);
    expect(firstOnComplete).not.toHaveBeenCalled();
    expect(nextOnChange).toHaveBeenCalledWith(24);
    expect(nextOnComplete).toHaveBeenCalledWith(24);
  });

  it('cancels an active drag when disabled and requires a new grant', () => {
    const onChange = jest.fn();
    const onComplete = jest.fn();
    const slider = renderSlider({ onChange, onComplete });

    slider.grant();
    slider.rerender({ disabled: true });
    slider.move(20);
    slider.rerender({ disabled: false });
    slider.move(30);
    slider.end();

    expect(onChange).not.toHaveBeenCalled();
    expect(onComplete).not.toHaveBeenCalled();

    slider.grant();
    slider.move(20);
    slider.end();
    expect(onChange).toHaveBeenCalledWith(23);
    expect(onComplete).toHaveBeenCalledWith(23);
  });

  it('cancels an active drag when its range changes', () => {
    const onChange = jest.fn();
    const onComplete = jest.fn();
    const slider = renderSlider({ onChange, onComplete });

    slider.grant();
    slider.rerender({ max: 42 });
    slider.move(20);
    slider.end();

    expect(onChange).not.toHaveBeenCalled();
    expect(onComplete).not.toHaveBeenCalled();

    slider.grant();
    slider.move(20);
    slider.end();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(slider.result.value).toBeGreaterThanOrEqual(7);
    expect(slider.result.value).toBeLessThanOrEqual(42);
  });
});
