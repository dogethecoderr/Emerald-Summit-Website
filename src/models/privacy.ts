// The privacy policy at /privacy, for the website and the mobile app. The App
// Store and Google Play both need its address. Every statement was checked
// against what the code collects (Dec 22, 2026): change this when that changes.

export const PRIVACY_PATH = '/privacy';

/**
 * True until EAF approves the policy: the page says it is a draft, highlights
 * what EAF has to confirm, stays out of search, and nothing links to it.
 */
export const PRIVACY_DRAFT = true;

export const PRIVACY_UPDATED = 'December 22, 2026';

export interface PrivacyPoint {
  lead?: string;
  text: string;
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
      {
        text: 'Emerald Summit is run by students and volunteers of the EHS Academic Foundation (EAF) in Dublin, California. EAF is responsible for the information described here. The Summit is an EAF event, not a school or district one.',
        confirm: 'EAF’s full legal name, as it will appear in the App Store and Google Play.',
      },
      { text: 'This policy covers the Emerald Summit website and the Emerald Summit mobile app. They share one account and one database.' },
    ],
  },
  {
    id: 'collect',
    title: 'What we collect',
    intro: 'You can look around the public website without an account. When you make one, we collect:',
    points: [
      { lead: 'Your sign-in', text: 'Your name and email address. If you sign in with Google or LinkedIn, they send us these and may send your profile picture. We never see your password for them.' },
      { lead: 'Students and spectators', text: 'Your school. Students also give their grade, and can add a mobile number.' },
      { lead: 'Volunteers and organizers', text: 'Your mobile number, your grade if you are a student volunteer, and your student ID if you add it. We also keep the volunteer hours you log.' },
      { lead: 'Experts', text: 'Your job title, organization, area of expertise, bio and headshot. A LinkedIn link and a mobile number are optional. We also keep the feedback you give after the Summit.' },
      { lead: 'Your Summit', text: 'The tracks you pick, your team and project, your answers to a track’s questions, and when you were checked in.' },
      { lead: 'Your agreements', text: 'That you agreed to the Code of Conduct or Guest Expert Policy, and whether you allow photos of you.' },
      { lead: 'Activity', text: 'A record of actions on your account, such as signing up, joining a track or changing your profile, so organizers can sort out mistakes.' },
      { lead: 'Bug reports and feedback', text: 'What you write, any screenshots you add, and details that help us fix the problem: your account and schedule, recent pages and errors, and your device and browser. Your phone number, student ID, school and grade are left out.' },
      { lead: 'Archie, our AI helper in the app', text: 'The questions you ask and the answers you get, saved to your account so you can come back to them.' },
      { lead: 'Your phone, if you use the app', text: 'A notification address for your phone if you allow notifications. The app uses the camera only to scan check-in passes, and opens only the photos you choose.' },
    ],
  },
  {
    id: 'use',
    title: 'How we use it',
    points: [
      { text: 'To run your account, your schedule, your team, check-in and volunteer hours.' },
      { text: 'To send sign-in codes, Summit announcements, reminders and changes to your tracks, and to reach you on Summit day.' },
      { text: 'To plan the Summit, fix problems and keep it safe.' },
      { text: 'We don’t sell your information, show ads, or track you across other apps and websites.' },
    ],
  },
  {
    id: 'see',
    title: 'Who can see it',
    points: [
      { lead: 'Organizers', text: 'Admins can see account and sign-up information. The organizers and volunteers in charge of a track can see the names, emails, answers and profile details, including school, grade and phone number, of the people in that track.' },
      { lead: 'Volunteers', text: 'Volunteers can see each other’s and organizers’ names and phone numbers, to work together on the day.' },
      { lead: 'Your team', text: 'Teammates can see your name and your shared project.' },
      { lead: 'Everyone', text: 'An expert’s name, title, organization, expertise, bio, headshot and LinkedIn link (if they add it) are public once they are approved and pick a track. Student team leaders’ profiles on our website are public too. Other students’ profiles are not.' },
      { lead: 'Photos', text: 'If you give photo permission, photos, videos and recordings of you at the Summit may be posted publicly by EAF and Emerald High School.' },
      { lead: 'If the law requires it', text: 'We may share information when the law requires it, or to protect someone’s safety.' },
    ],
  },
  {
    id: 'services',
    title: 'Companies that help us',
    intro: 'These companies handle information for us, or when you use their part of the site or app. Each has its own privacy policy.',
    points: [
      { lead: 'Supabase', text: 'Stores accounts and Summit information.' },
      { lead: 'Vercel', text: 'Runs the website.' },
      { lead: 'Resend', text: 'Sends our emails: sign-in codes, Summit news and reminders, and bug report copies.' },
      { lead: 'Google', text: 'Google sign-in, notifications in the app (Firebase), website fonts, and the private spreadsheets where organizers keep volunteer hours. On iPhones, Apple delivers the notifications.' },
      { lead: 'LinkedIn', text: 'Sign-in for experts who choose it.' },
      {
        lead: 'Anthropic',
        text: 'Answers Archie’s questions. When you ask Archie something, your question, first and last name, role, schedule and volunteer hours are sent to Anthropic to write the answer. Organizers can read questions and answers without names attached. Please don’t put private information in a question.',
        confirm: 'Update this if Archie moves to Azure before launch.',
      },
      { lead: 'Zeffy', text: 'Handles donations to EAF. We never see your card details.' },
      { lead: 'Fontshare', text: 'Supplies one of the website’s fonts.' },
    ],
  },
  {
    id: 'keep',
    title: 'How long we keep it',
    points: [
      {
        text: 'We keep your information while you have an account. After the Summit we keep it for up to 12 months for volunteer hours and planning, then delete it.',
        confirm: 'Is 12 months right? Nothing deletes old accounts on its own today, so somebody has to do it.',
      },
    ],
  },
  {
    id: 'delete',
    title: 'Delete your account',
    points: [
      { lead: 'On the website or in the app', text: 'Sign in, open Profile, and choose Delete account. It takes effect right away and can’t be undone. Your profile, check-in pass, track sign-ups, activity record, saved Archie chats and volunteer hours are deleted.' },
      { lead: 'By email', text: 'If you can’t sign in, write to support@ehsacademics.org from the address you signed up with and ask us to delete your account.' },
      {
        lead: 'What isn’t deleted automatically',
        text: 'Bug reports you sent, and pictures you uploaded, can stay after your account is gone. Ask us at the same address and we will delete those too, within 30 days.',
        confirm: 'Can EAF promise 30 days, and who will do it?',
      },
    ],
  },
  {
    id: 'choices',
    title: 'Your choices',
    points: [
      { lead: 'See or fix it', text: 'You can see and change most of your information in Profile. For anything else, write to us.' },
      { lead: 'Photos', text: 'To change your photo permission, write to us before the Summit. We can’t pull back photos that others have already shared, but we will take down ours if you ask.' },
      { lead: 'Notifications, camera and photos', text: 'Turn these off any time in your phone’s settings.' },
      { lead: 'Email updates', text: 'Turn off news and reminder emails in Profile, or with the Unsubscribe link in any of them. Sign-in codes and bug report copies still arrive.' },
      { lead: 'Archie', text: 'Using Archie is optional. You can delete your chats in the app.' },
    ],
  },
  {
    id: 'children',
    title: 'Children and parents',
    points: [
      {
        text: 'Accounts are for people 13 and older. A parent or guardian should use their own account for a younger spectator. If we learn that a child under 13 made an account, we will delete it.',
        confirm: 'Sign-up doesn’t ask for age today, and spectators can be any age. EAF should decide the age rule with someone who knows US children’s privacy law (COPPA).',
      },
      { text: 'Parents and guardians can ask to see, fix or delete their child’s information by writing to us.' },
    ],
  },
  {
    id: 'safe',
    title: 'Keeping it safe',
    points: [
      { text: 'Information travels over encrypted connections, and database rules limit what each account can read. No system is perfectly secure, so if you notice a problem, please tell us.' },
      { text: 'The website saves small settings in your browser, such as staying signed in and light or dark mode. We don’t use advertising or analytics cookies.' },
    ],
  },
  {
    id: 'changes',
    title: 'Changes and questions',
    points: [
      { text: 'If we change this policy, we will update the date at the top, and tell account holders about big changes.' },
      { text: 'Questions? Write to the EHS Academic Foundation at support@ehsacademics.org.' },
    ],
  },
];
