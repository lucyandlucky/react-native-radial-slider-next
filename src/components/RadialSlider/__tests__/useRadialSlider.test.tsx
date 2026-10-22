import React from 'react';
import { render } from '@testing-library/react-native';
import useRadialSlider from '../hooks/useRadialSlider';
import type { RadialSliderHookProps } from '../types';

it('keeps the native ref and scale geometry stable across value-only renders', () => {
  let result: ReturnType<typeof useRadialSlider>;
  const props = { radius: 130, min: 7, max: 37, value: 22 };
  function Slider(hookProps: RadialSliderHookProps & { value: number }) {
    result = useRadialSlider(hookProps);
    return null;
  }
  const view = render(<Slider {...props} />);
  const first = result!;
  view.rerender(<Slider {...props} value={23} />);

  expect(result!.containerRef).toBe(first.containerRef);
  expect(result!.lines).toBe(first.lines);
  expect(result!.startPoint).toBe(first.startPoint);
  expect(result!.endPoint).toBe(first.endPoint);

  view.rerender(<Slider {...props} radius={150} />);
  expect(result!.containerRef).toBe(first.containerRef);
  expect(result!.lines).toBe(first.lines);
  expect(result!.startPoint).not.toEqual(first.startPoint);
  expect(result!.endPoint).not.toEqual(first.endPoint);

  view.rerender(<Slider {...props} openingRadian={Math.PI / 2} />);
  expect(result!.lines).not.toBe(first.lines);
  expect(result!.lineCount).toBe(180);
});
