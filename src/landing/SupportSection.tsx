// The second half of the landing page's Get involved section, for people who
// want to help: donate (EAF's Zeffy form, in the same popup as Home's Support
// EAF card; a new tab on phones), sponsor, or volunteer as a parent.
// The id stays "donate" so /#donate links people already have keep working.
import { Link } from 'react-router-dom';
import { DonateButton, EAF_VOLUNTEER_URL } from '../components/home/AboutSections';
import { LINEUP_PATHS } from '../models/lineup';

export default function SupportSection() {
  return (
    <section id="donate" className="container lp-support" aria-labelledby="donate-title">
      <h3 id="donate-title">Other ways to help</h3>
      <p className="lp-support__lede">
        Emerald Summit is free to attend. It’s an initiative of the Emerald Academic Foundation (EAF), a 501(c)(3)
        nonprofit that backs student-initiated projects like the Summit and this site.
      </p>
      <ul className="lp-support__cards">
        <li>
          <h4>Donate</h4>
          <p>A donation of any size goes to EAF and helps keep the Summit free. It’s tax-deductible.</p>
          <DonateButton />
        </li>
        <li>
          <h4>Sponsor</h4>
          <p>For businesses. See the levels, what each one includes, and who sponsors the Summit already.</p>
          <Link to={LINEUP_PATHS.sponsors}>See sponsor levels</Link>
        </li>
        <li>
          <h4>Volunteer as a parent</h4>
          <p>Parents and community members sign up through EAF first, on its Parent Volunteering page.</p>
          <a href={EAF_VOLUNTEER_URL} target="_blank" rel="noopener noreferrer">
            Volunteer with EAF<span className="sr-only"> (opens in a new tab)</span>
          </a>
        </li>
      </ul>
    </section>
  );
}
