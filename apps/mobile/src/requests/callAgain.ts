import { router } from 'expo-router';
import { useLocation } from '@/location/store';

/**
 * Opens the request form addressed to one master ("call this master again").
 * The trade is the one they did before; the district is the customer's current one.
 */
export function callMasterAgain(master: { id: string; name: string | null }, categoryId: string) {
  if (!useLocation.getState().districtId) {
    router.push('/location');
    return;
  }
  router.push({
    pathname: '/customer/request/new',
    params: { categoryId, masterId: master.id, masterName: master.name ?? '' },
  });
}
