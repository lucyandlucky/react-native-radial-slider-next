import React, { Profiler } from 'react';
import { render } from '@testing-library/react-native';
import { G, Line } from 'react-native-svg';
import LineContent from '../LineContent';
import { defaultProps } from '../SliderDefaultProps';

const temperatureProps = {
  ...defaultProps,
  min: 7,
  max: 37,
  value: 22,
  radius: 130,
  sliderWidth: 12,
  thumbRadius: 10,
  thumbBorderWidth: 2,
  lineSpace: 10,
  lineTrackGap: 8,
  lineLength: 6,
  isHideMarkerLine: true,
};

afterEach(() => {
  jest.restoreAllMocks();
});

describe('slider ticks', () => {
  it('draws the temperature scale without empty per-degree groups', () => {
    const view = render(<LineContent {...temperatureProps} />);
    const lines = view.UNSAFE_getAllByType(Line);

    expect(view.UNSAFE_getAllByType(G)).toHaveLength(1);
    expect(lines).toHaveLength(25);
    expect(view.UNSAFE_getByType(G).props.transform).toBe(
      'translate(142, 142)'
    );
    expect(lines[0].props.transform).toBe('rotate(150)');
    expect(lines[24].props.transform).toBe('rotate(390)');
    lines.forEach(line => {
      expect(line.props.x1).toBe(152);
      expect(line.props.x2).toBe(146);
      expect(line.props.strokeWidth).toBe(3);
      expect(line.props.strokeLinecap).toBe('round');
    });
  });

  it('does not commit a second render after mounting the scale', () => {
    const onRender = jest.fn();
    render(
      <Profiler id="ticks" onRender={onRender}>
        <LineContent {...temperatureProps} />
      </Profiler>
    );

    expect(onRender).toHaveBeenCalledTimes(1);
  });

  it('reuses tick rendering during value and unrelated prop updates', () => {
    const renderLine = jest.spyOn(Line.prototype, 'render');
    const view = render(<LineContent {...temperatureProps} />);
    renderLine.mockClear();

    view.rerender(
      <LineContent
        {...temperatureProps}
        value={23}
        linearGradient={[{ offset: '0%', color: 'red' }]}
      />
    );
    expect(renderLine).not.toHaveBeenCalled();

    view.rerender(<LineContent {...temperatureProps} lineColor="red" />);
    expect(renderLine).toHaveBeenCalledTimes(25);
    view.UNSAFE_getAllByType(Line).forEach(line => {
      expect(line.props.stroke).toBe('red');
    });
  });

  it('moves a fixed marker with the current value and keeps ordinary ticks', () => {
    const props = {
      ...temperatureProps,
      fixedMarker: true,
      isHideMarkerLine: false,
    };
    const view = render(<LineContent {...props} />);
    const findLine = (rotation: number) =>
      view
        .UNSAFE_getAllByType(Line)
        .find(line => line.props.transform === `rotate(${rotation})`);

    expect(findLine(270)?.props.x1).toBe(188);
    view.rerender(<LineContent {...props} value={23} />);

    expect(view.UNSAFE_getAllByType(Line)).toHaveLength(26);
    expect(findLine(270)?.props.x1).toBe(152);
    expect(findLine(278)?.props.x1).toBe(188);
  });

  it('updates an independent marker and preserves the hide-marker behavior', () => {
    const props = { ...temperatureProps, markerValue: 23 };
    const view = render(<LineContent {...props} isHideMarkerLine={false} />);
    const getMarker = () =>
      view
        .UNSAFE_getAllByType(Line)
        .find(line => line.props.transform === 'rotate(278)');

    expect(getMarker()?.props.x1).toBe(188);
    view.rerender(<LineContent {...props} />);
    expect(getMarker()?.props.x1).toBe(152);
    expect(view.UNSAFE_getAllByType(Line)).toHaveLength(26);
  });

  it('refreshes tick spacing and geometry when the scale configuration changes', () => {
    const view = render(<LineContent {...temperatureProps} />);
    view.rerender(
      <LineContent
        {...temperatureProps}
        lineSpace={5}
        lineLength={4}
        lineTrackGap={10}
      />
    );

    const lines = view.UNSAFE_getAllByType(Line);
    expect(lines).toHaveLength(49);
    lines.forEach(line => {
      expect(line.props.x1).toBe(154);
      expect(line.props.x2).toBe(150);
    });
  });

  it('renders marker ticks for ranges smaller than the marker interval', () => {
    const view = render(
      <LineContent
        {...defaultProps}
        variant="speedometer-marker"
        min={0}
        max={4}
      />
    );
    const lines = view.UNSAFE_getAllByType(Line);

    [150, 210, 270, 330, 390].forEach(rotation => {
      expect(
        lines.find(line => line.props.transform === `rotate(${rotation})`)
          ?.props.x2
      ).toBe(104);
    });
  });
});
