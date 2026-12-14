export interface SkillCategory {
  id: string;
  name: string;
  icon: string;
  skills: string[];
}

export const DEGREE_SUGGESTIONS = [
  'B.Tech / B.E.',
  'B.Sc',
  'BCA',
  'BBA',
  'B.Com',
  'B.A.',
  'B.Des',
  'Dual Degree (B.Tech + M.Tech)',
  'M.Tech / M.E.',
  'M.Sc',
  'MCA',
  'MBA',
  'M.Des',
  'Ph.D. / Doctoral',
  'Diploma / Polytechnic',
  'Postdoctoral Fellowship'
];

export const DEPARTMENT_SUGGESTIONS = [
  'Computer Science & Engineering',
  'Information Technology',
  'Data Science & Artificial Intelligence',
  'Electronics & Communication Engineering',
  'Electrical Engineering',
  'Mechanical Engineering',
  'Civil Engineering',
  'Chemical Engineering',
  'Biotechnology & Bioinformatics',
  'Mathematics & Computing',
  'Physics',
  'Chemistry',
  'Economics & Finance',
  'Business Administration & Management',
  'Design & Human-Computer Interaction'
];

export const ACADEMIC_YEAR_OPTIONS = [
  '1st Year (Freshman)',
  '2nd Year (Sophomore)',
  '3rd Year (Junior)',
  '4th Year (Senior)',
  '5th Year (Integrated / Dual)',
  "Master's - Year 1",
  "Master's - Year 2",
  'Ph.D. - Early Stage',
  'Ph.D. - Advanced / Candidacy',
  'Recent Graduate / Other'
];

export const SEMESTER_OPTIONS = [
  'Semester 1',
  'Semester 2',
  'Semester 3',
  'Semester 4',
  'Semester 5',
  'Semester 6',
  'Semester 7',
  'Semester 8',
  'Semester 9',
  'Semester 10'
];

export const GRADUATION_YEAR_OPTIONS = [
  '2024',
  '2025',
  '2026',
  '2027',
  '2028',
  '2029',
  '2030+'
];

export const SKILL_CATEGORIES: SkillCategory[] = [
  {
    id: 'programming',
    name: 'Programming & Software Dev',
    icon: '💻',
    skills: [
      'Python',
      'JavaScript',
      'TypeScript',
      'Java',
      'C++',
      'C',
      'Go',
      'Rust',
      'React',
      'React Native',
      'Node.js',
      'SQL / PostgreSQL',
      'Git & GitHub',
      'Docker',
      'GraphQL',
      'REST APIs',
      'Linux / Bash',
      'Data Structures & Algorithms'
    ]
  },
  {
    id: 'ai-ml',
    name: 'AI, ML & Data Science',
    icon: '🧠',
    skills: [
      'Machine Learning',
      'Deep Learning',
      'PyTorch',
      'TensorFlow',
      'Natural Language Processing',
      'Computer Vision',
      'Generative AI & LLMs',
      'Data Analysis',
      'Pandas & NumPy',
      'Scikit-Learn',
      'Data Visualization',
      'Prompt Engineering',
      'Big Data / Spark'
    ]
  },
  {
    id: 'research',
    name: 'Research & Academic Writing',
    icon: '📚',
    skills: [
      'Literature Review',
      'Academic Writing',
      'LaTeX',
      'Experimental Design',
      'Statistical Analysis',
      'Qualitative Research',
      'Research Methodology',
      'Peer Reviewing',
      'Citation Management (Zotero/Mendeley)',
      'Scientific Publishing'
    ]
  },
  {
    id: 'design',
    name: 'Design & Creative Work',
    icon: '🎨',
    skills: [
      'UI/UX Design',
      'Figma',
      'Product Design',
      'User Research',
      'Wireframing & Prototyping',
      'Design Systems',
      'Graphic Design',
      'Adobe Creative Suite',
      'Design Thinking',
      'Usability Testing'
    ]
  },
  {
    id: 'business',
    name: 'Business & Management',
    icon: '🚀',
    skills: [
      'Product Management',
      'Agile / Scrum',
      'Business Development',
      'Project Management',
      'Market Research',
      'Strategic Planning',
      'Pitching & Presentations',
      'Operations Management'
    ]
  },
  {
    id: 'finance',
    name: 'Finance & Economics',
    icon: '📈',
    skills: [
      'Financial Modeling',
      'Econometrics',
      'Quantitative Analysis',
      'Accounting',
      'Valuation',
      'Investment Analysis',
      'Fintech',
      'Excel / Google Sheets Modeling'
    ]
  },
  {
    id: 'hardware',
    name: 'Electronics & Engineering',
    icon: '⚡',
    skills: [
      'Embedded Systems',
      'Internet of Things (IoT)',
      'Arduino',
      'Raspberry Pi',
      'Robotics',
      'Circuit Design',
      'VLSI',
      'MATLAB / Simulink',
      'CAD / SolidWorks',
      'Microcontrollers'
    ]
  },
  {
    id: 'leadership',
    name: 'Leadership & Communication',
    icon: '🤝',
    skills: [
      'Team Leadership',
      'Technical Writing',
      'Public Speaking',
      'Mentorship',
      'Cross-Functional Collaboration',
      'Community Building',
      'Event Organizing',
      'Negotiation'
    ]
  },
  {
    id: 'science',
    name: 'Scientific & Domain-Specific',
    icon: '🔬',
    skills: [
      'Molecular Biology',
      'Bioinformatics',
      'Organic Chemistry',
      'Materials Science',
      'Environmental Analysis',
      'Computational Biology',
      'Clinical Research',
      'Laboratory Protocols'
    ]
  }
];

export const OPPORTUNITY_INTERESTS = [
  'Internships & Co-ops',
  'Undergraduate Research',
  'Hackathons & Buildathons',
  'Scholarships & Grants',
  'Competitions & Challenges',
  'Conferences & Symposiums',
  'Fellowships & Residencies',
  'Workshops & Bootcamps',
  'Open Source Programs'
];

export const CAREER_FOCUS_OPTIONS = [
  'Software Engineering',
  'AI & Machine Learning',
  'Data Science & Analytics',
  'Academic & Scientific Research',
  'Product Management',
  'UI/UX & Product Design',
  'Cybersecurity & Privacy',
  'Robotics & Autonomous Systems',
  'Biotechnology & Life Sciences',
  'Sustainability & CleanTech',
  'Quantitative Finance & Fintech',
  'Startups & Entrepreneurship',
  'Public Policy & Social Impact'
];

export const OPPORTUNITY_MODES = [
  { id: 'ONLINE', label: 'Online / Remote', description: 'Work or participate from anywhere' },
  { id: 'IN_PERSON', label: 'In-Person / On-Site', description: 'Physical presence on campus or office' },
  { id: 'HYBRID', label: 'Hybrid', description: 'Combined on-site and remote flexibility' }
];

export const LOCATION_PREFERENCES = [
  'Open to Remote Only',
  'Local / Same City',
  'Anywhere in India (Pan-India)',
  'International / Global'
];

export const LEARNING_GOAL_SUGGESTIONS = [
  'Publish my first research paper',
  'Land a summer software engineering internship',
  'Win or podium at a major hackathon',
  'Contribute to top open-source projects',
  'Find a faculty research advisor / mentor',
  'Prepare for graduate school / master’s / Ph.D.',
  'Master full-stack and distributed systems',
  'Build and ship an AI product from scratch'
];

