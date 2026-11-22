import { getSupervisedFarms } from './api';
import { LEVELS } from './constants';
import useLiveData from './useLiveData';

const REFRESH_MS = 2 * 60_000;

/** Every supervised farm, its alerts flattened highest first, and the counts. */
export default function useSupervisedFarms() {
  const { data, error, reload } = useLiveData(getSupervisedFarms, REFRESH_MS);
  const alerts = (data || [])
    .flatMap((farm) => farm.hazards.map((hazard) => ({ farm, hazard })))
    .sort((a, b) => LEVELS.indexOf(a.hazard.level) - LEVELS.indexOf(b.hazard.level));
  const counts = Object.fromEntries(
    LEVELS.map((level) => [level, alerts.filter(({ hazard }) => hazard.level === level).length]),
  );
  return { farms: data, alerts, counts, error, reload };
}
