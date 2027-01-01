import { redirect } from 'next/navigation';
import { ROUTES } from '@common/constants';

export default function AffiliateRedirectRoute() {
  redirect(ROUTES.AFFILIATE);
}
