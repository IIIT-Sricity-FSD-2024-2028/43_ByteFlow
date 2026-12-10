// The signed-in farmer's own record, as the server returns it. Nothing here is sample data.
import {useSelector} from 'react-redux'

export function useFarm() {
  const data = useSelector(s => s.onboarding.data)
  const {profile, location} = data ?? {}
  return {
    loaded: Boolean(data),
    profile,
    name: profile?.farmName || 'My farm',
    place: location ? [location.villageTown, location.district, location.state].filter(Boolean).join(', ') : '',
    area: profile?.farmArea ? `${Number(profile.farmArea)} ${profile.farmAreaUnit.toLowerCase()}` : ''
  }
}

// Only what the farmer has filled in.
export function farmDetails({profile, place, area}) {
  return [['Location', place], ['Farm size', area], ['Soil', profile?.soilType], ['Water', profile?.irrigationSource],
    ['Farming method', profile?.farmingMethod], ['Ownership', profile?.ownership], ['Past crops', profile?.pastCrops]].filter(([, value]) => value)
}
