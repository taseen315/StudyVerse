import { VStack } from '@astryxdesign/core/VStack';
import { HStack } from '@astryxdesign/core/HStack';
import { Text } from '@astryxdesign/core/Text';
import { ProgressBar } from '@astryxdesign/core/ProgressBar';

export interface BarSeriesPoint {
  label: string;
  value: number;
  secondaryValue?: number;
}

export function StudyBarChart({
  data,
  unit,
  ariaLabel,
}: {
  data: BarSeriesPoint[];
  unit: string;
  ariaLabel: string;
}) {
  const maxVal = Math.max(30, ...data.map((d) => d.value));
  const width = 560;
  const height = 160;
  const paddingBottom = 26;
  const paddingTop = 18;
  const plotHeight = height - paddingTop - paddingBottom;
  const slotWidth = width / Math.max(1, data.length);
  const barWidth = Math.min(36, slotWidth * 0.56);

  return (
    <VStack gap={2}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        height={height}
        role="img"
        aria-label={ariaLabel}
      >
        {/* Subtle horizontal reference lines */}
        {[0.25, 0.5, 0.75, 1].map((frac) => {
          const y = paddingTop + plotHeight * (1 - frac);
          return (
            <line
              key={frac}
              x1={0}
              y1={y}
              x2={width}
              y2={y}
              stroke="var(--color-border)"
              strokeDasharray="3 3"
              strokeWidth={1}
            />
          );
        })}
        {data.map((d, idx) => {
          const h = Math.max(2, (d.value / maxVal) * plotHeight);
          const x = idx * slotWidth + (slotWidth - barWidth) / 2;
          const y = paddingTop + (plotHeight - h);
          return (
            <g key={d.label}>
              <rect
                x={x}
                y={y}
                width={barWidth}
                height={h}
                rx={4}
                fill={d.value > 0 ? 'var(--color-accent)' : 'var(--color-track)'}
              />
              {d.value > 0 && (
                <text
                  x={x + barWidth / 2}
                  y={y - 5}
                  textAnchor="middle"
                  fontSize="10"
                  fill="var(--color-text-secondary)"
                  fontFamily="var(--font-family-code)"
                >
                  {d.value}
                </text>
              )}
              <text
                x={x + barWidth / 2}
                y={height - 6}
                textAnchor="middle"
                fontSize="11"
                fill="var(--color-text-secondary)"
                fontFamily="var(--font-family-body)"
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>
      <HStack justify="between">
        <Text type="supporting" size="xsm">
          {ariaLabel}
        </Text>
        <Text type="supporting" size="xsm" hasTabularNumbers>
          Max: {maxVal} {unit}
        </Text>
      </HStack>
    </VStack>
  );
}

export function SubjectDistributionBars({
  items,
  unit,
}: {
  items: Array<{ label: string; minutes: number }>;
  unit: string;
}) {
  const maxMins = Math.max(30, ...items.map((i) => i.minutes));
  if (items.length === 0) {
    return null;
  }
  return (
    <VStack gap={3}>
      {items.map((item) => (
        <VStack key={item.label} gap={1}>
          <HStack justify="between" align="center">
            <Text type="label" size="sm">
              {item.label}
            </Text>
            <Text type="supporting" size="sm" hasTabularNumbers>
              {item.minutes} {unit}
            </Text>
          </HStack>
          <ProgressBar
            label={item.label}
            isLabelHidden
            value={item.minutes}
            max={maxMins}
            variant="accent"
          />
        </VStack>
      ))}
    </VStack>
  );
}
