/** Vercel's page-view counts. Addresses can hold private ids, so those are blanked before anything is sent. */
import { Analytics } from '@vercel/analytics/react';

/** The address without its query, and without the id of anyone's project, workspace or shared link. */
export const safeUrl = (url: string) => {
  const { origin, pathname } = new URL(url);
  return origin + pathname.replace(/^\/(a|s|workspace)\/[^/]+/, '/$1/[id]');
};

export default function SiteAnalytics() {
  return <Analytics beforeSend={(event) => ({ ...event, url: safeUrl(event.url) })} />;
}
