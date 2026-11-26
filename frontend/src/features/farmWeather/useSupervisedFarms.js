import { useCallback, useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import useSocketEvent from '../../hooks/useSocketEvent';
import {
  fetchSupervisedFarms,
  selectFarmWeather,
  selectSupervisedWeatherAlertCounts,
  selectSupervisedWeatherAlerts,
  selectSupervisedFarms,
} from './weatherSlice';

const REFRESH_MS = 2 * 60_000;

/** Shared Redux view of supervised farm weather and alert data. */
export default function useSupervisedFarms() {
  const dispatch = useDispatch();
  const farms = useSelector(selectSupervisedFarms);
  const alerts = useSelector(selectSupervisedWeatherAlerts);
  const counts = useSelector(selectSupervisedWeatherAlertCounts);
  const { supervisedFarmsError } = useSelector(selectFarmWeather);

  const reload = useCallback(() => dispatch(fetchSupervisedFarms()), [dispatch]);

  useEffect(() => {
    reload();
    const timer = setInterval(reload, REFRESH_MS);
    return () => clearInterval(timer);
  }, [reload]);

  useSocketEvent('weather-warnings:change', reload);

  return { farms, alerts, counts, error: supervisedFarmsError, reload };
}
