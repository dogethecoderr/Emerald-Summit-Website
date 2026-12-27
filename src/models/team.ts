// The submitted Summit team profiles, shared by the public and portal Team views.
// Paragraphs are kept as submitted, including the final Arpit update.

export type TeamLinkKey =
  | 'ai-playground'
  | 'art-literature'
  | 'biosphere'
  | 'marketing'
  | 'cadathon'
  | 'computer-science-presentations'
  | 'drama'
  | 'engineering-exhibits'
  | 'genetics'
  | 'health-sciences'
  | 'imaginex'
  | 'product-design'
  | 'psychology'
  | 'techverse-engineering';

/**
 * What a Team profile can link to: a curated key above (a discipline lead, or
 * an older track key that matches every slot of a track), or one exact track
 * from the catalog, `session:<id>` (Dec 19, 2026: admins pick Part 1 and Part
 * 2 separately). A bio link to several of a member's tracks joins their ids
 * with `+` (`session:<id1>+<id2>`).
 */
export type TeamAffiliation = TeamLinkKey | `session:${string}`;

export interface TeamMention {
  /** Exact wording to link without rewriting the surrounding paragraph. */
  text: string;
  target: TeamAffiliation;
}

export type TeamSection = 'organizers' | 'developers' | 'ambassadors' | 'eaf' | 'parents';

/** The Team page's sections, in display order. */
export const TEAM_SECTIONS: readonly { key: TeamSection; title: string }[] = [
  { key: 'organizers', title: 'Event Organizers' },
  { key: 'developers', title: 'Developers' },
  { key: 'ambassadors', title: 'Ambassadors' },
  { key: 'eaf', title: 'EAF Team' },
  { key: 'parents', title: 'Parent Volunteers' },
];

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  section: TeamSection;
  /** Listed first in its section (the ambassadors' leads). */
  leadsSection?: boolean;
  /** Square headshot under /public; members without one get the silhouette placeholder. */
  photo?: string;
  bio: string;
  affiliations: readonly TeamAffiliation[];
  /** Includes role-label aliases as well as the submitted paragraph wording. */
  mentions: readonly TeamMention[];
}

export const TEAM_MEMBERS: readonly TeamMember[] = [
  {
    "id": "deep-shah",
    "name": "Deep Shah",
    "photo": "/team/deep-shah.jpg",
    "role": "Ambassador Lead; Engineering Exhibits Track Lead",
    "section": "ambassadors",
    "leadsSection": true,
    "bio": "The track I am leading for the Summit is the Engineering Exhibits track, where students show their creations to a panel of judges. As an 11th grader who enjoys sports, I want students to build projects that solve any kind of problem. Golf is my hobby, and I'm planning to build a robot that helps people improve their game.",
    "affiliations": [
      "engineering-exhibits"
    ],
    "mentions": [
      {
        "text": "Engineering Exhibits",
        "target": "engineering-exhibits"
      }
    ]
  },
  {
    "id": "yusuf-othman",
    "name": "Yusuf Othman",
    "role": "Health Sciences Track Lead",
    "section": "ambassadors",
    "bio": "Hello everyone! My name is Yusuf Othman, and I am one of the two track leads for the Health Sciences Track at Emerald Summit '27. I am currently a 10th grader at Emerald High. I love playing soccer, and I also swim!",
    "affiliations": [
      "health-sciences"
    ],
    "mentions": [
      {
        "text": "Health Sciences Track",
        "target": "health-sciences"
      }
    ]
  },
  {
    "id": "rishi-krishnan",
    "name": "Rishi Krishnan",
    "photo": "/team/rishi-krishnan.jpg",
    "role": "Engineering Exhibits & CADathon Track Lead",
    "section": "ambassadors",
    "bio": "I am in 11th grade, and I am leading the Engineering Exhibits and CADathon tracks for the Summit. Some of my hobbies include playing piano and chess. Within engineering, I am passionate about Computer-Aided Design, sustainability, and product design. One fun fact about me is that I love the San Francisco 49ers.",
    "affiliations": [
      "engineering-exhibits",
      "cadathon"
    ],
    "mentions": [
      {
        "text": "Engineering Exhibits",
        "target": "engineering-exhibits"
      },
      {
        "text": "Engineering Exhibit",
        "target": "engineering-exhibits"
      },
      {
        "text": "CADathon",
        "target": "cadathon"
      }
    ]
  },
  {
    "id": "theo-chourey",
    "name": "Theo Chourey",
    "role": "ImagineX Co-Discipline Lead; Art/Lit & Drama Track Lead",
    "section": "ambassadors",
    "bio": "Hello! My name is Theo Chourey. I'm a junior, a Co-Discipline Lead for ImagineX, and the Track Lead for Art/Lit and Drama. This is my second year working on the Emerald Summit. I'm a big fan of DC Comics, I love history and art, and I spend a lot of my free time reading.",
    "affiliations": [
      "imaginex",
      "art-literature",
      "drama"
    ],
    "mentions": [
      {
        "text": "ImagineX",
        "target": "imaginex"
      },
      {
        "text": "Art/Lit",
        "target": "art-literature"
      },
      {
        "text": "Drama",
        "target": "drama"
      }
    ]
  },
  {
    "id": "kashvi-gupta",
    "name": "Kashvi Gupta",
    "photo": "/team/kashvi-gupta.jpg",
    "role": "Computer Science Presentations Track Lead",
    "section": "ambassadors",
    "bio": "Hi, my name is Kashvi and I'm a junior at Emerald High School. For the Emerald Summit, I am leading the computer science presentations track, and I am really excited to see what people will create through my track. Outside the Summit, one of my biggest hobbies is reading, especially fantasy books.",
    "affiliations": [
      "computer-science-presentations"
    ],
    "mentions": [
      {
        "text": "computer science presentations track",
        "target": "computer-science-presentations"
      },
      {
        "text": "Computer Science Presentations",
        "target": "computer-science-presentations"
      },
      {
        "text": "Comp Sci Presentations",
        "target": "computer-science-presentations"
      }
    ]
  },
  {
    "id": "salma-othman",
    "name": "Salma Othman",
    "role": "BioSphere Discipline Lead",
    "section": "ambassadors",
    "bio": "Hi everyone! My name is Salma, and I am a BioSphere Discipline Lead for Emerald Summit '27. I'm currently a junior, and I hope to pursue a career in neurology or psychology in the future. In my free time, I enjoy reading, drawing, and spending time with my friends. I'm excited to help organize the Summit and create an engaging experience for all participants!",
    "affiliations": [
      "biosphere"
    ],
    "mentions": [
      {
        "text": "Biosphere",
        "target": "biosphere"
      }
    ]
  },
  {
    "id": "prisha-chandra",
    "name": "Prisha Chandra",
    "photo": "/team/prisha-chandra.jpg",
    "role": "Track Lead: AI Playground and Marketing",
    "section": "ambassadors",
    "bio": "Hi, my name is Prisha, and I'm a junior at Emerald High School leading the Marketing Track and the AI Playground Track for Summit 2027! Some of my hobbies are cooking and reading. A fun fact about me is that I've been swimming and dancing competitively for years, and now I coach kids in the sports I love!",
    "affiliations": [
      "ai-playground",
      "marketing"
    ],
    "mentions": [
      {
        "text": "Marketing Track",
        "target": "marketing"
      },
      {
        "text": "Marketing",
        "target": "marketing"
      },
      {
        "text": "AI Playground Track",
        "target": "ai-playground"
      },
      {
        "text": "AI Playground",
        "target": "ai-playground"
      }
    ]
  },
  {
    "id": "anvitha-logaprabakaran",
    "name": "Anvitha Logaprabakaran",
    "role": "Genetics Track Lead",
    "section": "ambassadors",
    "bio": "For the Summit this year, I am one of the leads for the Genetics Track! Some hobbies I have are reading and hanging out with friends. I am in 9th grade, and a fun fact about me is that I play the piano!",
    "affiliations": [
      "genetics"
    ],
    "mentions": [
      {
        "text": "Genetics Track",
        "target": "genetics"
      }
    ]
  },
  {
    "id": "aditya-pedapati",
    "name": "Aditya Pedapati",
    "role": "Psychology & Genetics Track Lead",
    "section": "ambassadors",
    "bio": "I am leading the Psychology and Genetics tracks. I am currently a freshman, and I play soccer in MLS NEXT. A fun fact about me is that I used to be a top 200 player in Rocket League.",
    "affiliations": [
      "psychology",
      "genetics"
    ],
    "mentions": [
      {
        "text": "psychology",
        "target": "psychology"
      },
      {
        "text": "genetics",
        "target": "genetics"
      }
    ]
  },
  {
    "id": "nysha-singhal",
    "name": "Nysha Singhal",
    "role": "Event Organization Lead",
    "section": "organizers",
    "bio": "Hi! My name is Nysha, and I'm one of the Event Organization Leads! I'm currently a junior, and I love reading and making art. A fun fact about me is that I can spend hours getting lost in a good book!",
    "affiliations": [],
    "mentions": []
  },
  {
    "id": "arpit-kumar-panda",
    "name": "Arpit Kumar Panda",
    "role": "CADathon Track Lead",
    "section": "ambassadors",
    "bio": "Arpit is leading the CADathon track at the Emerald Summit '27. He is in 11th grade and enjoys playing the cello, including in the school orchestra. A fun fact about him is that he has lived in 4 states!",
    "affiliations": [
      "cadathon"
    ],
    "mentions": [
      {
        "text": "CADathon",
        "target": "cadathon"
      }
    ]
  },
  {
    "id": "sanika-kris",
    "name": "Sanika Kris",
    "photo": "/team/sanika-kris.jpg",
    "role": "Computer Science Lead; AI Playground Track Lead",
    "section": "ambassadors",
    "bio": "Hi! I'm leading the Computer Science track for this year's Summit. I'm currently in 10th grade and love exploring AI, building projects, and finding creative ways to use technology. Outside of STEM, I enjoy creating digital art. A fun fact about me is that I speak four languages!",
    "affiliations": [
      "ai-playground"
    ],
    "mentions": []
  },
  {
    "id": "shivani-venkata-subramanian",
    "name": "Shivani Venkata Subramanian",
    "photo": "/team/shivani-venkata-subramanian.jpg",
    "role": "Computer Science Lead; AI Playground Track Lead",
    "section": "ambassadors",
    "bio": "Shivani is a junior at EHS who leads the Computer Science section of the Summit's TechVerse discipline. She is also a track lead for the AI Playground Workshop. Shivani loves dancing and has been doing Indian classical dance since she was 7. A fun fact about Shivani is that she enjoys playing tennis in her free time.",
    "affiliations": [
      "ai-playground"
    ],
    "mentions": [
      {
        "text": "AI Playground",
        "target": "ai-playground"
      }
    ]
  },
  {
    "id": "markus-leung",
    "name": "Markus Leung",
    "role": "Engineering Presentations Track Lead",
    "section": "ambassadors",
    "bio": "I'm leading the Engineering Presentations track for the Summit. In my free time, I enjoy gaming on the second floor of the library and playing soccer, though I'm not very good at it. I'm in 9th grade, and a fun fact about me is that, unlike most people, I have a passion for mathematics.",
    "affiliations": [
      "techverse-engineering"
    ],
    "mentions": []
  },
  {
    "id": "jahnavi-nimmakayala",
    "name": "Jahnavi Nimmakayala",
    "role": "BioSphere Presentations Track Lead",
    "section": "ambassadors",
    "bio": "I'm leading the BioSphere Presentations track for Emerald Summit '27. Currently, I'm in 11th grade. In my free time, I love to draw, read, hang out with my friends, and travel.",
    "affiliations": [
      "biosphere"
    ],
    "mentions": [
      {
        "text": "Biosphere",
        "target": "biosphere"
      }
    ]
  },
  {
    "id": "karthik-singamsetty",
    "name": "Karthik Singamsetty",
    "photo": "/team/karthik-singamsetty.jpg",
    "role": "ImagineX Co-Discipline Lead; Music Performance Track Lead",
    "section": "ambassadors",
    "bio": "I'm leading the Music Performance track and co-leading ImagineX as a whole. I play in the school Jazz Band and Marching Band, and I've been playing music for almost a decade. I am in 11th grade, and I also enjoy writing and playing video games.",
    "affiliations": [
      "imaginex"
    ],
    "mentions": [
      {
        "text": "ImagineX",
        "target": "imaginex"
      }
    ]
  },
  {
    "id": "riddhi-krishnan",
    "name": "Riddhi Krishnan",
    "photo": "/team/riddhi-krishnan.jpg",
    "role": "Event Organization Lead",
    "section": "organizers",
    "leadsSection": true,
    "bio": "My name is Riddhi, and I'm in 11th grade. I'm one of the event organization leads for Emerald Summit '27! When I'm not studying or planning the Summit, I love to read, sing, play the piano, and listen to music. One fun fact about me is that my favorite movie is Tangled!",
    "affiliations": [],
    "mentions": []
  },
  {
    "id": "guhan-bala",
    "name": "Guhan Bala",
    "role": "Ambassador Lead; TechVerse Engineering Lead; Product Design Track Lead",
    "section": "ambassadors",
    "leadsSection": true,
    "bio": "Hi, I'm in 11th grade, and this is my third year being part of the Summit and my second year helping lead it, specifically the Product Design track. One of my hobbies is tinkering with electronics, and a fun fact is that I once fixed an iPhone 5s that way.",
    "affiliations": [
      "techverse-engineering",
      "product-design"
    ],
    "mentions": [
      {
        "text": "TechVerse Engineering",
        "target": "techverse-engineering"
      },
      {
        "text": "Product Design track",
        "target": "product-design"
      },
      {
        "text": "Product Design",
        "target": "product-design"
      }
    ]
  },
  // Placeholder bios (Nov 24, 2026); swap in each person's own when it comes in.
  {
    "id": "anushka",
    "name": "Anushka Pethe",
    "photo": "/team/anushka.jpg",
    "role": "Event Organization Lead",
    "section": "organizers",
    "bio": "I am part of the Event Organization Team for the Emerald Summit. One of my hobbies is palm reading, so if you want your future read, come find me! I'm a junior, and a fun fact about me is that I've been to over 15 countries!",
    "affiliations": [],
    "mentions": []
  },
{
    "id": "nihtahli-anand",
    "name": "Nihtahli Anand",
    "photo": "/team/nihtahli-anand.jpg",
    "role": "Event Organization Lead",
    "section": "organizers",
    "bio": "Hi! My name is Nihtahli, and I'm a junior at Emerald High School. I'm one of the Event Organization Leads for the Emerald Summit '27 and the Overall Discipline Lead for TechVerse. I also help develop the Summit's registration website! Outside of school, I enjoy reading and archery. A fun fact about me is that I'm left-handed!",
    "affiliations": [],
    "mentions": []
  },
{
    "id": "arjun-mahajan",
    "name": "Arjun Mahajan",
    "role": "Lead Developer",
    "section": "developers",
    "bio": "Co-leads development of the Emerald Summit website and app.",
    "affiliations": [],
    "mentions": []
  },
{
    "id": "akhil-muthyala",
    "name": "Akhil Muthyala",
    "photo": "/team/akhil-muthyala.jpg",
    "role": "Lead Developer",
    "section": "developers",
    "bio": "Hi, my name is Akhil and I'm a junior at Emerald High School. I'm one of the lead developers of the Emerald Summit website and app. A fun fact about me is that volleyball is my favorite sport, and I play for both our school and a club team.",
    "affiliations": [],
    "mentions": []
  },
{
    "id": "arush-singh",
    "name": "Arush Singh",
    "role": "Developer",
    "section": "developers",
    "bio": "Builds and tests the Emerald Summit website and app.",
    "affiliations": [],
    "mentions": []
  },
{
    "id": "mr-paliwal",
    "name": "Mr. Paliwal",
    "role": "President, Emerald Academic Foundation",
    "section": "eaf",
    "bio": "President of the Emerald Academic Foundation. He oversees all of its initiatives and likes to play cricket in his free time.",
    "affiliations": [],
    "mentions": []
  },
{
    "id": "ms-deepa",
    "name": "Ms. Deepa",
    "role": "EAF Board Member",
    "section": "eaf",
    "bio": "Serves on the Emerald Academic Foundation board.",
    "affiliations": [],
    "mentions": []
  },
{
    "id": "veena",
    "name": "Veena",
    "role": "EAF Board Member",
    "section": "eaf",
    "bio": "Serves on the Emerald Academic Foundation board.",
    "affiliations": [],
    "mentions": []
  },
{
    "id": "mr-anand",
    "name": "Mr. Anand",
    "role": "EAF Board Member",
    "section": "eaf",
    "bio": "Serves on the Emerald Academic Foundation board.",
    "affiliations": [],
    "mentions": []
  }
];
