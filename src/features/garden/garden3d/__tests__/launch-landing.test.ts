/** Where the entrance lands on the home garden at rest (D149). */
import { DEFAULT_ORBIT, MOCKUP_STAGE } from '../camera-rig';
import { landingPoints } from '../launch-landing';
import { projectGardenPoint } from '../project-point';

const VIEW = { width: 393, height: 852 };

describe('the landing of the entrance on the home garden', () => {
  it('puts the basin just over the plot’s centre, where the camera at rest sees it', () => {
    const { basin } = landingPoints(MOCKUP_STAGE, VIEW, { x: 0, y: 0 });
    const centre = projectGardenPoint(DEFAULT_ORBIT, MOCKUP_STAGE, VIEW, [0, 0, 0]);
    expect(basin.x).toBeCloseTo(centre.x, 3);
    expect(basin.y).toBeLessThan(centre.y);
    expect(centre.y - basin.y).toBeLessThan(20);
  });

  it('runs the four canals out from the basin, two to each side', () => {
    const { basin, canals } = landingPoints(MOCKUP_STAGE, VIEW, { x: 0, y: 0 });
    expect(canals).toHaveLength(4);
    expect(canals.filter((c) => c.x < basin.x)).toHaveLength(2);
    expect(canals.filter((c) => c.x > basin.x)).toHaveLength(2);
  });

  it('puts the horizon above the island, inside the screen', () => {
    const { basin, horizonY } = landingPoints(MOCKUP_STAGE, VIEW, { x: 0, y: 0 });
    expect(horizonY).toBeGreaterThan(0);
    expect(horizonY).toBeLessThan(basin.y);
  });

  it('counts in points of the window', () => {
    const here = landingPoints(MOCKUP_STAGE, VIEW, { x: 0, y: 0 });
    const there = landingPoints(MOCKUP_STAGE, VIEW, { x: 10, y: 20 });
    expect(there.basin.x - here.basin.x).toBeCloseTo(10, 5);
    expect(there.horizonY - here.horizonY).toBeCloseTo(20, 5);
  });
});
