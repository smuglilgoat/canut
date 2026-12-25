import { useState } from 'react';
import type { MeasurementKey } from './types';

export const MEASURE_INFO: Record<MeasurementKey, { label: string; how: string }> = {
  height: { label: 'Height', how: 'Stand straight against a wall without shoes — floor to the top of your head.' },
  chest: { label: 'Chest / bust', how: 'Around the fullest part of the chest or bust, tape horizontal under the armpits.' },
  waist: { label: 'Waist', how: 'Around the narrowest part of your torso, usually just above the navel.' },
  hips: { label: 'Hips', how: 'Around the fullest part of the hips/seat, feet together.' },
  shoulders: { label: 'Shoulders', how: 'Across the upper back from one shoulder tip (seam) to the other.' },
  sleeve: { label: 'Sleeve', how: 'From the shoulder seam down to the wrist bone.' },
  jacketLength: { label: 'Jacket length', how: 'From the collar/shoulder seam straight down to where you want a jacket hem.' },
  inseam: { label: 'Inseam', how: 'From the crotch seam down the inside of the leg to the ankle bone.' },
  rise: { label: 'Rise', how: 'From the waistband straight down the front to the crotch seam.' },
  neck: { label: 'Neck', how: 'Around the base of the neck, one finger of ease.' },
  shoeSize: { label: 'Shoe size (EU)', how: 'Your usual EU size. Insole length in cm helps when a seller gives it.' },
  footLength: { label: 'Foot length', how: 'Heel to longest toe while standing, in cm — trace your foot on paper.' },
};

export default function MeasureGuide({ active }: { active: MeasurementKey | null }) {
  const [hover, setHover] = useState<MeasurementKey | null>(null);
  const cur: MeasurementKey | null = hover ?? active;
  const cls = (k: MeasurementKey) => `gl${cur === k ? ' on' : ''}`;
  const hoverProps = (k: MeasurementKey) => ({ onMouseEnter: () => setHover(k) });
  const dot = (cx: number, cy: number) => <circle cx={cx} cy={cy} r={2.1} />;

  return (
    <aside className="measure-guide">
      <svg viewBox="0 0 280 540" role="img" aria-label="Where to measure each body measurement" onMouseLeave={() => setHover(null)}>
        {/* figure */}
        <circle className="guide-body" cx={130} cy={34} r={19} />
        <rect className="guide-body" x={121} y={52} width={18} height={18} />
        <path
          className="guide-body"
          d="M 98 68 C 92 88, 92 110, 96 126 C 102 146, 110 160, 110 176 C 110 192, 100 204, 100 220 L 160 220 C 160 204, 150 192, 150 176 C 150 160, 158 146, 164 126 C 168 110, 168 88, 162 68 Z"
        />
        <path className="guide-fig" d="M 104 78 L 84 150 L 78 205" />
        <path className="guide-fig" d="M 156 78 L 176 150 L 182 205" />
        <path className="guide-fig" d="M 116 216 L 116 418" />
        <path className="guide-fig" d="M 144 216 L 144 418" />
        <ellipse className="guide-body" cx={114} cy={426} rx={12} ry={6} />
        <ellipse className="guide-body" cx={146} cy={426} rx={12} ry={6} />

        {/* foot */}
        <g className={`gl${cur === 'shoeSize' ? ' on' : ''}`} onMouseEnter={() => setHover('shoeSize')}>
          <path
            className="fillable"
            d="M 86 498 C 84 482, 92 470, 108 470 C 122 470, 130 478, 142 482 C 154 486, 174 486, 186 494 C 192 498, 190 502, 182 502 L 92 502 C 87 502, 86 500, 86 498 Z"
          />
          <text x={196} y={490}>
            shoe size
          </text>
          <title>{MEASURE_INFO.shoeSize.how}</title>
        </g>
        <g className={cls('footLength')} {...hoverProps('footLength')}>
          <line x1={86} y1={514} x2={188} y2={514} />
          {dot(86, 514)}
          {dot(188, 514)}
          <text x={137} y={528} textAnchor="middle">
            foot length
          </text>
          <title>{MEASURE_INFO.footLength.how}</title>
        </g>

        {/* height */}
        <g className={cls('height')} {...hoverProps('height')}>
          <line x1={24} y1={15} x2={24} y2={434} />
          {dot(24, 15)}
          {dot(24, 434)}
          <text x={16} y={225} transform="rotate(-90 16 225)" textAnchor="middle">
            height
          </text>
          <title>{MEASURE_INFO.height.how}</title>
        </g>

        {/* shoulders */}
        <g className={cls('shoulders')} {...hoverProps('shoulders')}>
          <line x1={96} y1={72} x2={164} y2={72} />
          {dot(96, 72)}
          {dot(164, 72)}
          <text x={90} y={68} textAnchor="end">
            shoulders
          </text>
          <title>{MEASURE_INFO.shoulders.how}</title>
        </g>

        {/* neck */}
        <g className={cls('neck')} {...hoverProps('neck')}>
          <ellipse cx={130} cy={60} rx={13} ry={4.5} />
          <text x={147} y={56}>
            neck
          </text>
          <title>{MEASURE_INFO.neck.how}</title>
        </g>

        {/* chest */}
        <g className={cls('chest')} {...hoverProps('chest')}>
          <ellipse cx={130} cy={122} rx={38} ry={8} />
          <text x={173} y={120}>
            chest
          </text>
          <title>{MEASURE_INFO.chest.how}</title>
        </g>

        {/* waist */}
        <g className={cls('waist')} {...hoverProps('waist')}>
          <ellipse cx={130} cy={176} rx={24} ry={6} />
          <text x={159} y={174}>
            waist
          </text>
          <title>{MEASURE_INFO.waist.how}</title>
        </g>

        {/* hips */}
        <g className={cls('hips')} {...hoverProps('hips')}>
          <ellipse cx={130} cy={210} rx={34} ry={7} />
          <text x={169} y={208}>
            hips
          </text>
          <title>{MEASURE_INFO.hips.how}</title>
        </g>

        {/* sleeve */}
        <g className={cls('sleeve')} {...hoverProps('sleeve')}>
          <line x1={156} y1={80} x2={182} y2={198} />
          {dot(156, 80)}
          {dot(182, 198)}
          <text x={188} y={140}>
            sleeve
          </text>
          <title>{MEASURE_INFO.sleeve.how}</title>
        </g>

        {/* jacket length */}
        <g className={cls('jacketLength')} {...hoverProps('jacketLength')}>
          <line x1={232} y1={70} x2={232} y2={232} />
          {dot(232, 70)}
          {dot(232, 232)}
          <text x={246} y={150} transform="rotate(90 246 150)" textAnchor="middle">
            jacket length
          </text>
          <title>{MEASURE_INFO.jacketLength.how}</title>
        </g>

        {/* rise */}
        <g className={cls('rise')} {...hoverProps('rise')}>
          <line x1={120} y1={176} x2={120} y2={230} />
          {dot(120, 176)}
          {dot(120, 230)}
          <text x={114} y={204} textAnchor="end">
            rise
          </text>
          <title>{MEASURE_INFO.rise.how}</title>
        </g>

        {/* inseam */}
        <g className={cls('inseam')} {...hoverProps('inseam')}>
          <line x1={118} y1={232} x2={118} y2={420} />
          {dot(118, 232)}
          {dot(118, 420)}
          <text x={118} y={340} textAnchor="end">
            inseam
          </text>
          <title>{MEASURE_INFO.inseam.how}</title>
        </g>
      </svg>
      <div className="caption">
        {cur ? (
          <>
            <strong>{MEASURE_INFO[cur].label}</strong>
            {MEASURE_INFO[cur].how}
          </>
        ) : (
          <span className="hint">Hover the diagram or focus a field to see where it is measured.</span>
        )}
      </div>
    </aside>
  );
}
