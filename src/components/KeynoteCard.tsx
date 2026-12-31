// The keynote section: who is speaking and when, linking to the full keynote
// page. Shared by the landing previews and the portal's
// Summit '27 Keynote tab.
import { Link } from 'react-router-dom';
import { ArrowRight } from '@/components/icons';
import { KEYNOTE, KEYNOTE_PATH } from '../models/keynote';
import { keynoteTime } from '../models/summitDay';
import { SUMMIT_DATE_LABEL } from '../models/summitFacts';
import { useSummitContent } from '../services/summitContent';
import '../landing/tokens.css';
import '../landing/keynote.css';

/** `preview` is the landing slideshow's picture of it, which can't be clicked, so it has no button. */
export default function KeynoteCard({ preview = false }: { preview?: boolean }) {
  useSummitContent();
  const time = keynoteTime();
  return (
    <div className="kn-card-wrap">
      <div className="kn-card">
        <div className="kn-card__words">
          <p className="kn-card__lead">{KEYNOTE.lead}</p>
          <h3 className="kn-card__name">{KEYNOTE.name}</h3>
          <p className="kn-card__roles">{KEYNOTE.roles.join(', ')}</p>
          <p className="kn-card__text">{KEYNOTE.short}</p>
          <p className="kn-card__when">
            {SUMMIT_DATE_LABEL}{time && `, ${time}`}
          </p>
          {!preview && (
            <Link to={KEYNOTE_PATH} className="kn-card__link">
              Meet {KEYNOTE.name.split(' ')[0]} <ArrowRight aria-hidden />
            </Link>
          )}
        </div>
        <img className="kn-card__photo" src={KEYNOTE.portrait} alt={KEYNOTE.portraitAlt} width={412} height={470} />
      </div>
    </div>
  );
}
