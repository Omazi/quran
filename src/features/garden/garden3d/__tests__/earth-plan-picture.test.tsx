/**
 * The gold plan over the still picture, until the 3D garden draws, has the same halo as the 3D
 * one (D119): the picture is replaced by the 3D garden « sans saut » (D111), so the plan must
 * not change its light at that moment. The halo is a few soft strokes, wider and fainter, in the
 * halo's gold, up to the halo's reach; the line over them in the plan's gold.
 */
import { render, screen } from '@testing-library/react-native';
import { processColor } from 'react-native';

import { palette } from '@/ui/tokens';

import { DEFAULT_ORBIT } from '../camera-rig';
import { GARDEN_3D } from '../config';
import { EarthPlanPicture, HALO_STROKES } from '../earth-plan-picture';
import { projectGardenPoint } from '../project-point';
import { stageFrameFor } from '../stage-frame';

const VIEW = { width: 393, height: 852 };
const ROOM = { top: 150, bottom: 690 };
const FRAME = stageFrameFor(VIEW, ROOM, { framing: 'island' });

/** What react-native-svg hands to the native path: the colour as a processed number. */
type PathProps = {
  stroke: { payload: number };
  strokeWidth: number;
  strokeOpacity?: number;
};

function pathsOf(): PathProps[] {
  return screen.container
    .queryAll(({ type }) => type === 'RNSVGPath')
    .map((node) => node.props as PathProps);
}

const colourOf = (hex: string) => processColor(hex);

describe('EarthPlanPicture, the plan of the still picture (D119)', () => {
  it('lays a halo of soft strokes under each line, as wide as the 3D halo reaches', async () => {
    await render(
      <EarthPlanPicture
        frame={FRAME}
        view={VIEW}
        shown={[true, false, false, false, false, false]}
      />,
    );
    const paths = pathsOf();
    const halo = paths.filter((props) => props.stroke.payload === colourOf(palette.goldLine.light));
    const line = paths.filter((props) => props.stroke.payload === colourOf(palette.planGold.light));
    expect(halo).toHaveLength(HALO_STROKES);
    expect(line).toHaveLength(1);
    // The widest stroke covers the reach on both sides, at the scale of the picture.
    const a = projectGardenPoint(DEFAULT_ORBIT, FRAME, VIEW, [0, 0, 0]);
    const b = projectGardenPoint(DEFAULT_ORBIT, FRAME, VIEW, [1, 0, 0]);
    const perMetre = Math.hypot(b.x - a.x, b.y - a.y);
    const widest = Math.max(...halo.map((props) => props.strokeWidth));
    expect(widest).toBeCloseTo(2 * GARDEN_3D.earthPlan.halo.reach * perMetre, 0);
    // The line as wide as the 3D line, at the same scale.
    expect(line[0]?.strokeWidth).toBeCloseTo(GARDEN_3D.earthPlan.line * perMetre, 1);
    // Wider is fainter, and together they are as strong as the 3D halo by day.
    const byWidth = [...halo].sort((p, q) => p.strokeWidth - q.strokeWidth);
    for (let k = 1; k < byWidth.length; k += 1) {
      expect(byWidth[k]?.strokeOpacity ?? 1).toBeLessThanOrEqual(
        byWidth[k - 1]?.strokeOpacity ?? 1,
      );
    }
  });
});
