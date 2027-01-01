import { Link } from 'react-router-dom';
import { ArrowRight } from '@/components/icons';
import { tellApp, useInApp } from '../lib/inApp';

/**
 * Save your spot, on the keynote and EAF over the years pages. Inside the app
 * people already have an account, so there it says Explore and opens the app's
 * Explore tab.
 */
export default function SpotButton() {
  const inApp = useInApp();
  if (inApp) {
    return (
      <button type="button" className="lp-btn" onClick={() => tellApp('explore')}>
        Explore <ArrowRight aria-hidden />
      </button>
    );
  }
  return (
    <Link to="/home" className="lp-btn">
      Save your spot <ArrowRight aria-hidden />
    </Link>
  );
}
