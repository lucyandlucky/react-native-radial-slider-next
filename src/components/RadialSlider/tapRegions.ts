import {
  getExtraSize,
  getRadianByValue,
  polarToCartesian,
} from '../../utils/commonHelpers';

interface TapRegionOptions {
  min: number;
  max: number;
  step: number;
  radius: number;
  sliderWidth: number;
  thumbRadius: number;
  thumbBorderWidth: number;
  openingRadian: number;
  startAngle: number;
  variant: string;
  innerRadius: number;
  outerRadius: number;
}

export function getTapRegions(options: TapRegionOptions) {
  const {
    min,
    max,
    step,
    radius,
    sliderWidth,
    thumbRadius,
    thumbBorderWidth,
    openingRadian,
    startAngle,
    variant,
    innerRadius,
    outerRadius,
  } = options;
  const increment = Math.abs(step) || 0.1;
  const count = Math.ceil((max - min) / increment);
  if (
    !Number.isFinite(count) ||
    count <= 0 ||
    radius <= 0 ||
    outerRadius <= innerRadius
  ) {
    return [];
  }

  const values = [min];
  for (let index = 1; index < count; index++) {
    const value = Number((min + index * increment).toFixed(10));
    if (value < max && value > values[values.length - 1]) {
      values.push(value);
    }
  }
  values.push(max);

  const center =
    radius + getExtraSize(sliderWidth, thumbRadius, thumbBorderWidth) / 2;
  const radianAtValue = (value: number) =>
    getRadianByValue(value, openingRadian, max, min);
  const pointAtValue = (value: number, distance: number) => {
    const point = polarToCartesian(
      radianAtValue(value),
      radius,
      sliderWidth,
      thumbRadius,
      thumbBorderWidth,
      startAngle,
      variant
    );
    return {
      x: center + ((point.x - center) * distance) / radius,
      y: center + ((point.y - center) * distance) / radius,
    };
  };

  return values.map((value, index) => {
    const start = index === 0 ? min : (values[index - 1] + value) / 2;
    const end =
      index === values.length - 1 ? max : (value + values[index + 1]) / 2;
    const outerStart = pointAtValue(start, outerRadius);
    const outerEnd = pointAtValue(end, outerRadius);
    const innerEnd = pointAtValue(end, innerRadius);
    const innerStart = pointAtValue(start, innerRadius);
    const largeArc =
      radianAtValue(start) - radianAtValue(end) > Math.PI ? 1 : 0;

    return {
      value,
      path: `M ${outerStart.x},${outerStart.y} A ${outerRadius},${outerRadius} 0 ${largeArc},1 ${outerEnd.x},${outerEnd.y} L ${innerEnd.x},${innerEnd.y} A ${innerRadius},${innerRadius} 0 ${largeArc},0 ${innerStart.x},${innerStart.y} Z`,
      labelPoint: pointAtValue(
        (start + end) / 2,
        (innerRadius + outerRadius) / 2
      ),
    };
  });
}
