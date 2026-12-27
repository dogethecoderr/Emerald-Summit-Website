// The privacy policy at /privacy, for the website and the mobile app. The App
// Store and Google Play both need its address. Every statement was checked
// against what the code collects (Dec 23, 2026): change this when that changes.

export const PRIVACY_PATH = '/privacy';

/**
 * False since EAF approved the policy (Dec 24, 2026). True would mark the page
 * as a draft, highlight what EAF has to confirm, keep it out of search, and
 * remove every link to it.
 */
export const PRIVACY_DRAFT = false;

export const PRIVACY_UPDATED = 'December 26, 2026';

/**
 * Where an account keeps its agreement to this version (auth user_metadata):
 * the time they agreed. Change the date here, and in the app
 * (privacyAgreementKey in lib/models/people.dart), only when everyone should
 * be asked to agree again.
 */
export const PRIVACY_AGREEMENT_KEY = 'privacy_agreed_2026_12_23';

/**
 * Whether Delete account asks students and experts if EAF may keep their
 * contact details for future programs, and the policy says so. On since EAF
 * approved the wording (Dec 26, 2026). The app has its own switch,
 * kFutureProgramsChoice in lib/models/people.dart; change them together.
 */
export const FUTURE_PROGRAMS_CHOICE: boolean = true;

/**
 * Whether expert cards, Team cards and team projects have a Report button, and
 * this policy says what a report keeps. Off until the live server has
 * submit_content_report and EAF approves the two lines below. Change
 * PRIVACY_UPDATED when it goes on.
 */
export const CONTENT_REPORTS: boolean = false;
/** The box in Delete account; the app has the same words (futureProgramsLabel). */
export const FUTURE_PROGRAMS_LABEL =
  "I'm interested in future EAF programs. Keep my name and contact details so EAF can reach me.";

export interface PrivacyPoint {
  lead?: string;
  text: string;
  /** A company's own privacy policy. */
  href?: string;
  /** What EAF has to decide or confirm; shown only on the draft. */
  confirm?: string;
}

export interface PrivacySection {
  id: string;
  title: string;
  intro?: string;
  points: PrivacyPoint[];
}

export const PRIVACY_SECTIONS: PrivacySection[] = [
  {
    id: 'who',
    title: 'Who we are',
    points: [
      { text: 'Emerald Summit is presented by Emerald High School Academic Foundation (EAF), a DUSD-approved 501(c)(3) nonprofit in Dublin, California. It is EAF’s marquee program. Student ambassadors lead and organize the event with guidance from the EAF Board and community volunteers.' },
      { text: 'EAF publishes the Emerald Summit website and mobile app and is responsible for the information described in this policy. The Summit is an EAF event, not a school or district event.' },
      { text: 'The website and app share one account and one database. You can browse the public website without an account.' },
    ],
  },
  {
    id: 'agree',
    title: 'Agreeing to this policy',
    points: [
      { text: 'By using the website or app, you agree to this policy and to get the emails and notifications it describes. We say so when you sign in, and in a pop-up that people with an account see once. If you do not agree, please do not use them. You can delete your account at any time.' },
    ],
  },
  {
    id: 'collect',
    title: 'Information we collect',
    points: [
      { lead: 'All account holders', text: 'Name and email address. If you sign in with Apple, Google or LinkedIn, they send us these and may send your profile picture. If you hide your email with Apple, we get a private address that forwards to you. We never see your password for them.' },
      { lead: 'Students and spectators', text: 'The name of your school. Students also give their grade and may add a mobile number. 8th grade participants also give a parent or guardian’s name, mobile number and email.' },
      { lead: 'Volunteers and organizers', text: 'Mobile number and volunteer hours you log. Student volunteers also give their grade.' },
      { lead: 'Experts', text: 'Job title, organization, area of expertise, bio, headshot and feedback given after the Summit. A LinkedIn link and mobile number are optional.' },
      { lead: 'Your Summit activity', text: 'Tracks you pick, team and project, answers to track questions, and check-in time.' },
      { lead: 'Agreements and permissions', text: 'Your agreement to the Code of Conduct or Guest Expert Policy, and your media release choice (permission to use photos, videos and recordings of you).' },
      { lead: 'Account activity', text: 'A record of actions such as signing up, joining a track or changing your profile.' },
      { lead: 'Bug reports and feedback', text: 'What you write, screenshots you add, your account and schedule, recent pages and errors, and your device and browser. We leave your phone number, school, grade and parent details out of the report details. Please hide anything personal in screenshots before you send them.' },
      ...(CONTENT_REPORTS
        ? [{ lead: 'Reports about a profile, project or person', text: 'If you report one, your name and email, your reason, what you write, and a copy of what you reported.' }]
        : []),
      { lead: 'Your phone', text: 'A notification address if you allow notifications. The app uses the camera only to scan check-in passes and opens only the photos you choose.' },
      { lead: 'Technical information', text: 'Our website and service providers receive basic connection details, such as your IP address and browser type, when you use the website or app.' },
      { text: 'We collect this information from you as you use the website and app, and from Apple, Google or LinkedIn if you choose to sign in with them.' },
    ],
  },
  {
    id: 'use',
    title: 'How we use information',
    points: [
      { text: 'Run your account, schedule, team, check-in and volunteer hours.' },
      { text: 'Send sign-in codes, Summit announcements, general emails, and emails and notifications about your account, tracks and schedule, and reach you on Summit day.' },
      { text: 'Plan the Summit, fix problems and keep participants safe, including reaching an 8th grader’s parent or guardian about them.' },
      { text: 'Contact students and experts about future EAF programs and events.' },
      { text: 'We do not sell your information, show ads, or track you across other apps and websites.' },
    ],
  },
  {
    id: 'see',
    title: 'Who can see your information',
    points: [
      { lead: 'Organizers', text: 'Admins see account and sign-up information. Organizers and volunteers in charge of a track see the names, emails, answers and profile details (including school, grade, phone number and any parent or guardian details) of people in that track.' },
      { lead: 'Volunteers', text: 'Volunteers see each other’s and organizers’ names and phone numbers to coordinate on the day.' },
      { lead: 'Your team', text: 'Teammates see your name and your shared project.' },
      { lead: 'The public', text: 'Once an expert is approved and picks a track, their name, title, organization, expertise, bio, headshot and any LinkedIn link are public. Student team leaders’ website profiles are also public. Other students’ profiles are not.' },
      { lead: 'Photos', text: 'If your media release allows it, Dublin Unified School District, Emerald High School and EAF may publicly post photos, videos and recordings of you at the Summit, and may share them with news media covering the event.' },
      { lead: 'Legal and safety', text: 'We may share information when the law requires it or to protect someone’s safety.' },
    ],
  },
  {
    id: 'services',
    title: 'Service providers',
    points: [
      { text: 'These companies handle information for us, or when you use their part of the website or app.' },
      { text: 'Supabase, Resend and Google (for Firebase and Google Workspace) store or process account information on our behalf. Their data protection terms limit how they may use it and require them to keep it secure. We require any provider that handles app users’ information for us to give it the same or equal protection described in this policy.' },
      { text: 'When you use Apple, Google or LinkedIn sign-in, or donate through Zeffy, that company also handles your information under its own privacy policy.' },
      { lead: 'Supabase', text: 'Stores accounts and Summit information.', href: 'https://supabase.com/privacy' },
      { lead: 'Vercel', text: 'Runs the website and receives basic connection details from visitors. Accounts are not stored there.', href: 'https://vercel.com/legal/privacy-notice' },
      { lead: 'Resend', text: `Sends sign-in codes, Summit announcements, general emails, emails about your account, tracks and schedule, and bug report copies.${FUTURE_PROGRAMS_CHOICE ? ' It also sends EAF a note when an account is deleted.' : ''}`, href: 'https://resend.com/legal/privacy-policy' },
      { lead: 'Google', text: 'Google sign-in, app notifications (Firebase), website fonts, private spreadsheets where organizers keep volunteer and organizer information, such as emails, roles and volunteer hours, and Google Workspace, where we keep student and expert contact information.', href: 'https://policies.google.com/privacy' },
      { lead: 'Apple', text: 'Apple sign-in in the iPhone and iPad app, and notifications on those devices.', href: 'https://www.apple.com/legal/privacy/' },
      { lead: 'LinkedIn', text: 'Sign-in for experts who choose it.', href: 'https://www.linkedin.com/legal/privacy-policy' },
      { lead: 'Zeffy', text: 'Handles donations to EAF. Stripe processes the payments. We never see your card details.', href: 'https://support.zeffy.com/legal-data-privacy-security' },
      { lead: 'Fontshare', text: 'Supplies a website font.', href: 'https://www.indiantypefoundry.com/privacy-policy' },
    ],
  },
  {
    id: 'keep',
    title: 'How long we keep information',
    points: [
      { text: 'We delete your information from the app before the start of the next academic year, if not sooner.' },
      FUTURE_PROGRAMS_CHOICE
        ? { text: 'We keep contact information for students and experts in EAF’s Google Workspace for future outreach. If you delete your account, we remove it within 30 days, unless you tick “I’m interested in future EAF programs” when you delete it. To have it removed later, write to support@ehsacademics.org.' }
        : { text: 'We keep contact information for students and experts in EAF’s Google Workspace for future outreach. It remains there after your app data or account is deleted. To have it removed, write to support@ehsacademics.org.' },
    ],
  },
  {
    id: 'delete',
    title: 'Deleting your account',
    points: [
      { lead: 'In the app or on the website', text: 'Sign in, open Profile and choose Delete account. It takes effect right away and cannot be undone. Your profile, check-in pass, track sign-ups, activity record, volunteer hours and expert headshot are deleted.' },
      { lead: 'By email', text: 'If you cannot sign in, write to support@ehsacademics.org from the address you signed up with and ask us to delete your account.' },
      { text: `Bug reports you sent${CONTENT_REPORTS ? ', reports about you' : ''} and other pictures you uploaded can remain after your account is deleted. We delete them no later than 90 days after the Summit. Anything sent after that is deleted before the start of the next academic year. To have them deleted sooner, write to us.` },
    ],
  },
  {
    id: 'choices',
    title: 'Your choices and consent',
    points: [
      { lead: 'See or correct', text: 'View and change most information in Profile. For anything else, write to us.' },
      { lead: 'Photos', text: 'You can change your media release at any time by writing to us. The change applies to future use. We will take down our own posts on request, but cannot retrieve material already shared with news media or copied by others.' },
      { lead: 'Notifications, camera and photos', text: 'Turn these off at any time in your phone’s settings.' },
      { lead: 'Essential emails', text: 'Summit announcements from the organizers, and emails about your own account, tracks and schedule, can hold important details about the day, so there is no switch for them. They stop when you delete your account. Sign-in codes and bug report copies are sent when you ask for them.' },
      { lead: 'General emails', text: 'We sometimes email everyone about other things, such as a new version of the app. Turn these off at any time in Profile or with the Unsubscribe link in each one.' },
      { lead: 'Withdrawing consent', text: 'You can stop our further use of your information by deleting your account and writing to us about anything that remains.' },
    ],
  },
  {
    id: 'children',
    title: 'Children and parents',
    points: [
      { text: 'Accounts are for people 13 and older. By agreeing to this policy or using an account, you confirm that you are 13 or older. A parent or guardian should use their own account to bring a younger spectator. If we learn that a child under 13 has made an account, we will delete it.' },
      { text: 'Parents and guardians may ask to see, correct or delete their child’s information by writing to us.' },
      { text: 'If you are under 18, you can ask us to remove anything you posted by writing to support@ehsacademics.org. Removal does not ensure complete or comprehensive removal. Copies may remain in backups, or where others have copied or reposted it, or where law requires us to keep it.' },
    ],
  },
  {
    id: 'safe',
    title: 'Security',
    points: [
      { text: 'Information travels over encrypted connections, and database rules limit what each account can read. We use reasonable safeguards, but no system is perfectly secure and we cannot guarantee that information will never be accessed, lost or disclosed without authorization. Please tell us if you notice a problem.' },
      { text: 'The website saves small settings in your browser, such as staying signed in and light or dark mode. We do not use advertising or analytics cookies.' },
    ],
  },
  {
    id: 'changes',
    title: 'Changes to this policy',
    points: [
      { text: 'If we change this policy, we will update the date at the top and tell account holders about significant changes.' },
    ],
  },
  {
    id: 'contact',
    title: 'Contact us',
    points: [
      { text: 'Emerald High School Academic Foundation (EAF), 4101 Dublin Blvd, Ste F323, Dublin, CA 94568. Write to support@ehsacademics.org.' },
    ],
  },
];

/** What everyone agrees to by using the website or app; the app says the same (lib/models/people.dart). */
export const AGREEMENT_EMAILS = 'to get emails and notifications about your account, your tracks and Summit announcements';
