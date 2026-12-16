const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');

// Load .env.local if present and DATABASE_URL is missing
const envLocalPath = path.join(process.cwd(), '.env.local');
if (!process.env.DATABASE_URL && fs.existsSync(envLocalPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envLocalPath);
}

const prisma = new PrismaClient();

const SCHOOLS_DATA = [
  {
    name: 'School of Quantum Science',
    code: 'SQS',
    description: 'Computing, intelligence, and emerging digital sciences',
    sortOrder: 1,
    departments: [
      { name: 'Computer Science', code: 'CS', sortOrder: 1 },
      { name: 'Information Technology', code: 'IT', sortOrder: 2 },
      { name: 'Artificial Intelligence', code: 'AI', sortOrder: 3 },
      { name: 'Data Science', code: 'DS', sortOrder: 4 },
    ],
  },
  {
    name: 'School of Engineering',
    code: 'SOE',
    description: 'Core engineering disciplines and applied technology',
    sortOrder: 2,
    departments: [
      { name: 'Electronics & Communication', code: 'ECE', sortOrder: 1 },
      { name: 'Mechanical Engineering', code: 'MECH', sortOrder: 2 },
      { name: 'Civil Engineering', code: 'CIVIL', sortOrder: 3 },
      { name: 'Electrical & Electronics', code: 'EEE', sortOrder: 4 },
    ],
  },
  {
    name: 'School of Management',
    code: 'SOM',
    description: 'Business leadership, commerce, and entrepreneurship',
    sortOrder: 3,
    departments: [
      { name: 'Business Administration (MBA)', code: 'MBA', sortOrder: 1 },
      { name: 'Commerce & Finance', code: 'COM', sortOrder: 2 },
      { name: 'Entrepreneurship & Strategy', code: 'ENT', sortOrder: 3 },
    ],
  },
  {
    name: 'School of Arts and Science',
    code: 'SAS',
    description: 'Pure sciences, humanities, and interdisciplinary studies',
    sortOrder: 4,
    departments: [
      { name: 'Mathematics', code: 'MATH', sortOrder: 1 },
      { name: 'Physics', code: 'PHY', sortOrder: 2 },
      { name: 'English & Literature', code: 'ENG', sortOrder: 3 },
      { name: 'Visual Communication', code: 'VISCOM', sortOrder: 4 },
    ],
  },
  {
    name: 'School of Health Sciences',
    code: 'SHS',
    description: 'Allied health, biotechnology, and clinical sciences',
    sortOrder: 5,
    departments: [
      { name: 'Biotechnology', code: 'BIOTECH', sortOrder: 1 },
      { name: 'Microbiology', code: 'MICRO', sortOrder: 2 },
      { name: 'Nutrition & Dietetics', code: 'NUTR', sortOrder: 3 },
    ],
  },
];

const AUDIENCE_PURPOSES = [
  {
    slug: 'student',
    name: 'Student',
    description: 'Individual student milestones, placements, internships, and academic honors',
    icon: 'GraduationCap',
    sortOrder: 1,
    purposes: [
      {
        slug: 'placement-achievement',
        name: 'Placement Achievement',
        description: 'Celebrate student campus or off-campus job offers',
        fieldsConfig: [
          { key: 'studentName', label: 'Student Name', type: 'text', required: true, placeholder: 'e.g. Aarav Sharma' },
          { key: 'registerNumber', label: 'Register Number (Optional)', type: 'text', required: false, placeholder: 'e.g. 22CS104' },
          { key: 'companyName', label: 'Company Name', type: 'text', required: true, placeholder: 'e.g. Microsoft' },
          { key: 'designation', label: 'Designation / Role', type: 'text', required: true, placeholder: 'e.g. Software Engineer' },
          { key: 'package', label: 'Package (Optional)', type: 'text', required: false, placeholder: 'e.g. 14.5 LPA' },
          { key: 'additionalDetails', label: 'Additional Achievement Details', type: 'textarea', required: false, placeholder: 'Batch, selection round highlights, or congratulatory note' },
        ],
      },
      {
        slug: 'internship-achievement',
        name: 'Internship Achievement',
        description: 'Highlight prestigious internship selections and stipends',
        fieldsConfig: [
          { key: 'studentName', label: 'Student Name', type: 'text', required: true },
          { key: 'registerNumber', label: 'Register Number (Optional)', type: 'text', required: false },
          { key: 'companyName', label: 'Organization / Company', type: 'text', required: true },
          { key: 'designation', label: 'Internship Role', type: 'text', required: true },
          { key: 'duration', label: 'Duration / Period', type: 'text', required: false },
          { key: 'additionalDetails', label: 'Additional Details', type: 'textarea', required: false },
        ],
      },
      {
        slug: 'academic-achievement',
        name: 'Academic Achievement',
        description: 'University ranks, gold medals, and semester toppers',
        fieldsConfig: [
          { key: 'studentName', label: 'Student Name', type: 'text', required: true },
          { key: 'registerNumber', label: 'Register Number (Optional)', type: 'text', required: false },
          { key: 'achievementTitle', label: 'Academic Honor / Rank', type: 'text', required: true },
          { key: 'scoreOrCgpa', label: 'CGPA / Percentage (Optional)', type: 'text', required: false },
          { key: 'additionalDetails', label: 'Supporting Details', type: 'textarea', required: false },
        ],
      },
      {
        slug: 'competition-winner',
        name: 'Competition Winner',
        description: 'Inter-collegiate, national, or international competition victories',
        fieldsConfig: [
          { key: 'studentName', label: 'Student Name', type: 'text', required: true },
          { key: 'competitionName', label: 'Competition / Event Name', type: 'text', required: true },
          { key: 'positionWon', label: 'Position / Prize', type: 'text', required: true },
          { key: 'organizer', label: 'Hosted / Organized By', type: 'text', required: false },
          { key: 'additionalDetails', label: 'Additional Details', type: 'textarea', required: false },
        ],
      },
      {
        slug: 'hackathon-achievement',
        name: 'Hackathon Achievement',
        description: 'Individual hackathon wins, finalist spots, or special track prizes',
        fieldsConfig: [
          { key: 'studentName', label: 'Student Name', type: 'text', required: true },
          { key: 'hackathonName', label: 'Hackathon Name', type: 'text', required: true },
          { key: 'awardTitle', label: 'Award / Track Won', type: 'text', required: true },
          { key: 'projectTitle', label: 'Project Title (Optional)', type: 'text', required: false },
          { key: 'additionalDetails', label: 'Additional Details', type: 'textarea', required: false },
        ],
      },
      {
        slug: 'certification-achievement',
        name: 'Certification Achievement',
        description: 'Global industry certifications and professional credentials',
        fieldsConfig: [
          { key: 'studentName', label: 'Student Name', type: 'text', required: true },
          { key: 'certificationName', label: 'Certification Title', type: 'text', required: true },
          { key: 'issuingBody', label: 'Issuing Organization', type: 'text', required: true },
          { key: 'additionalDetails', label: 'Supporting Details', type: 'textarea', required: false },
        ],
      },
      {
        slug: 'student-of-the-month',
        name: 'Student of the Month',
        description: 'Monthly department spotlight for exemplary performance',
        fieldsConfig: [
          { key: 'studentName', label: 'Student Name', type: 'text', required: true },
          { key: 'monthYear', label: 'Month & Year', type: 'text', required: true },
          { key: 'citation', label: 'Key Highlights / Citation', type: 'textarea', required: true },
        ],
      },
      {
        slug: 'congratulations-poster',
        name: 'Congratulations Poster',
        description: 'General student congratulatory announcement',
        fieldsConfig: [
          { key: 'studentName', label: 'Student Name', type: 'text', required: true },
          { key: 'headline', label: 'Achievement Headline', type: 'text', required: true },
          { key: 'additionalDetails', label: 'Details', type: 'textarea', required: false },
        ],
      },
      {
        slug: 'appreciation-poster',
        name: 'Appreciation Poster',
        description: 'Recognize student volunteering, leadership, or contribution',
        fieldsConfig: [
          { key: 'studentName', label: 'Student Name', type: 'text', required: true },
          { key: 'contribution', label: 'Contribution / Initiative', type: 'text', required: true },
          { key: 'additionalDetails', label: 'Appreciation Message', type: 'textarea', required: false },
        ],
      },
      {
        slug: 'event-participation',
        name: 'Event Participation',
        description: 'Highlight notable student representation at external forums',
        fieldsConfig: [
          { key: 'studentName', label: 'Student Name', type: 'text', required: true },
          { key: 'eventName', label: 'Event / Conference Name', type: 'text', required: true },
          { key: 'venueOrDate', label: 'Venue / Date', type: 'text', required: false },
          { key: 'additionalDetails', label: 'Summary', type: 'textarea', required: false },
        ],
      },
      {
        slug: 'other-student',
        name: 'Other',
        description: 'Custom student poster with flexible details',
        fieldsConfig: [
          { key: 'studentName', label: 'Student Name', type: 'text', required: true },
          { key: 'headline', label: 'Poster Headline', type: 'text', required: true },
          { key: 'additionalDetails', label: 'Custom Details', type: 'textarea', required: false },
        ],
      },
    ],
  },
  {
    slug: 'staff',
    name: 'Staff',
    description: 'Faculty awards, research publications, appointments, and milestones',
    icon: 'UserCheck',
    sortOrder: 2,
    purposes: [
      {
        slug: 'faculty-achievement',
        name: 'Faculty Achievement',
        description: 'Patents, research grants, publications, and academic excellence',
        fieldsConfig: [
          { key: 'facultyName', label: 'Faculty Name & Title', type: 'text', required: true, placeholder: 'e.g. Dr. Meera Krishnan' },
          { key: 'designation', label: 'Designation', type: 'text', required: false, placeholder: 'e.g. Associate Professor' },
          { key: 'achievementTitle', label: 'Achievement Title', type: 'text', required: true },
          { key: 'organizationName', label: 'Organization / Awarding Body', type: 'text', required: false },
          { key: 'supportingDetails', label: 'Supporting Details', type: 'textarea', required: false },
        ],
      },
      {
        slug: 'staff-recognition',
        name: 'Staff Recognition',
        description: 'Celebrate administrative and teaching staff contributions',
        fieldsConfig: [
          { key: 'facultyName', label: 'Staff / Faculty Name', type: 'text', required: true },
          { key: 'recognitionTitle', label: 'Recognition Title', type: 'text', required: true },
          { key: 'supportingDetails', label: 'Citation / Details', type: 'textarea', required: false },
        ],
      },
      {
        slug: 'work-anniversary',
        name: 'Work Anniversary',
        description: 'Honor years of dedicated institutional service',
        fieldsConfig: [
          { key: 'facultyName', label: 'Staff / Faculty Name', type: 'text', required: true },
          { key: 'yearsOfService', label: 'Years of Service', type: 'text', required: true, placeholder: 'e.g. 10 Years' },
          { key: 'supportingDetails', label: 'Message', type: 'textarea', required: false },
        ],
      },
      {
        slug: 'award-recognition',
        name: 'Award Recognition',
        description: 'External or institutional honors awarded to staff',
        fieldsConfig: [
          { key: 'facultyName', label: 'Faculty Name', type: 'text', required: true },
          { key: 'awardName', label: 'Award Name', type: 'text', required: true },
          { key: 'organizationName', label: 'Awarding Body', type: 'text', required: true },
          { key: 'supportingDetails', label: 'Supporting Details', type: 'textarea', required: false },
        ],
      },
      {
        slug: 'faculty-appointment',
        name: 'Faculty Appointment',
        description: 'Welcome or announce key leadership and faculty appointments',
        fieldsConfig: [
          { key: 'facultyName', label: 'Faculty Name', type: 'text', required: true },
          { key: 'appointedRole', label: 'Appointed Role / Position', type: 'text', required: true },
          { key: 'supportingDetails', label: 'Profile Summary', type: 'textarea', required: false },
        ],
      },
      {
        slug: 'staff-appreciation-poster',
        name: 'Appreciation Poster',
        description: 'Express gratitude to staff members for special initiatives',
        fieldsConfig: [
          { key: 'facultyName', label: 'Staff / Faculty Name', type: 'text', required: true },
          { key: 'headline', label: 'Appreciation Headline', type: 'text', required: true },
          { key: 'supportingDetails', label: 'Message', type: 'textarea', required: false },
        ],
      },
      {
        slug: 'staff-congratulations-poster',
        name: 'Congratulations Poster',
        description: 'General staff milestone celebration',
        fieldsConfig: [
          { key: 'facultyName', label: 'Staff / Faculty Name', type: 'text', required: true },
          { key: 'headline', label: 'Headline', type: 'text', required: true },
          { key: 'supportingDetails', label: 'Details', type: 'textarea', required: false },
        ],
      },
      {
        slug: 'event-announcement',
        name: 'Event Announcement',
        description: 'Announce a competition, seminar or workshop with date, venue and instructions',
        fieldsConfig: [
          { key: 'eventName', label: 'Event Name', type: 'text', required: true, placeholder: 'e.g. Bharatiya Bhasha Utsav 2026' },
          { key: 'eventType', label: 'Event Type / Banner Text', type: 'text', required: false, placeholder: 'e.g. Poster Making Competition' },
          { key: 'theme', label: 'Theme (Optional)', type: 'text', required: false },
          { key: 'date', label: 'Date', type: 'text', required: false },
          { key: 'time', label: 'Time', type: 'text', required: false },
          { key: 'venue', label: 'Venue', type: 'text', required: false },
          { key: 'instructions', label: 'Instructions (one per line)', type: 'textarea', required: false },
          { key: 'coordinator', label: 'Coordinator', type: 'text', required: false },
          { key: 'coordinatorDesignation', label: 'Coordinator Designation', type: 'text', required: false },
          { key: 'convenor', label: 'Convenor', type: 'text', required: false },
          { key: 'convenorDesignation', label: 'Convenor Designation', type: 'text', required: false },
        ],
      },
      {
        slug: 'other-staff',
        name: 'Other',
        description: 'Custom staff or faculty poster',
        fieldsConfig: [
          { key: 'facultyName', label: 'Staff / Faculty Name', type: 'text', required: true },
          { key: 'headline', label: 'Poster Headline', type: 'text', required: true },
          { key: 'supportingDetails', label: 'Custom Details', type: 'textarea', required: false },
        ],
      },
    ],
  },
  {
    slug: 'group',
    name: 'Group',
    description: 'Student teams, hackathon squads, project cohorts, and department teams',
    icon: 'Users',
    sortOrder: 3,
    purposes: [
      {
        slug: 'team-achievement',
        name: 'Team Achievement',
        description: 'Collective recognition for student or faculty teams',
        fieldsConfig: [
          { key: 'teamName', label: 'Team Name', type: 'text', required: true },
          { key: 'teamMembers', label: 'Team Members', type: 'textarea', required: true, placeholder: 'List team member names separated by commas or lines' },
          { key: 'achievement', label: 'Achievement / Title', type: 'text', required: true },
          { key: 'eventName', label: 'Event / Competition Name', type: 'text', required: false },
          { key: 'additionalDetails', label: 'Additional Details', type: 'textarea', required: false },
        ],
      },
      {
        slug: 'hackathon-winners',
        name: 'Hackathon Winners',
        description: 'Celebrate winning hackathon squads and prototypes',
        fieldsConfig: [
          { key: 'teamName', label: 'Team Name', type: 'text', required: true },
          { key: 'teamMembers', label: 'Team Members', type: 'textarea', required: true },
          { key: 'eventName', label: 'Hackathon Name', type: 'text', required: true },
          { key: 'achievement', label: 'Prize / Rank Won', type: 'text', required: true },
          { key: 'additionalDetails', label: 'Project & Mentor Details', type: 'textarea', required: false },
        ],
      },
      {
        slug: 'competition-winners',
        name: 'Competition Winners',
        description: 'Team victories in technical, cultural, or sports events',
        fieldsConfig: [
          { key: 'teamName', label: 'Team Name', type: 'text', required: true },
          { key: 'teamMembers', label: 'Team Members', type: 'textarea', required: true },
          { key: 'eventName', label: 'Competition Name', type: 'text', required: true },
          { key: 'achievement', label: 'Rank / Trophy', type: 'text', required: true },
          { key: 'additionalDetails', label: 'Supporting Details', type: 'textarea', required: false },
        ],
      },
      {
        slug: 'department-team-achievement',
        name: 'Department Team Achievement',
        description: 'Highlight collective department milestones and accreditations',
        fieldsConfig: [
          { key: 'teamName', label: 'Team / Committee Name', type: 'text', required: true },
          { key: 'teamMembers', label: 'Key Members', type: 'textarea', required: false },
          { key: 'achievement', label: 'Milestone Achieved', type: 'text', required: true },
          { key: 'additionalDetails', label: 'Supporting Details', type: 'textarea', required: false },
        ],
      },
      {
        slug: 'project-achievement',
        name: 'Project Achievement',
        description: 'Capstone, funded, or innovation project showcases',
        fieldsConfig: [
          { key: 'teamName', label: 'Project / Team Title', type: 'text', required: true },
          { key: 'teamMembers', label: 'Team Members & Guide', type: 'textarea', required: true },
          { key: 'achievement', label: 'Recognition / Grant', type: 'text', required: true },
          { key: 'additionalDetails', label: 'Project Abstract', type: 'textarea', required: false },
        ],
      },
      {
        slug: 'event-achievement',
        name: 'Event Achievement',
        description: 'Organizing committee and multi-participant event success',
        fieldsConfig: [
          { key: 'teamName', label: 'Organizing Team / Club', type: 'text', required: true },
          { key: 'eventName', label: 'Event Name', type: 'text', required: true },
          { key: 'achievement', label: 'Outcome / Impact', type: 'text', required: true },
          { key: 'additionalDetails', label: 'Details', type: 'textarea', required: false },
        ],
      },
      {
        slug: 'group-appreciation',
        name: 'Group Appreciation',
        description: 'Thank organizing teams, volunteers, or student chapters',
        fieldsConfig: [
          { key: 'teamName', label: 'Group / Club Name', type: 'text', required: true },
          { key: 'teamMembers', label: 'Members (Optional)', type: 'textarea', required: false },
          { key: 'achievement', label: 'Appreciation Title', type: 'text', required: true },
          { key: 'additionalDetails', label: 'Message', type: 'textarea', required: false },
        ],
      },
      {
        slug: 'other-group',
        name: 'Other',
        description: 'Custom group or team poster',
        fieldsConfig: [
          { key: 'teamName', label: 'Team / Group Name', type: 'text', required: true },
          { key: 'teamMembers', label: 'Members', type: 'textarea', required: false },
          { key: 'achievement', label: 'Headline', type: 'text', required: true },
          { key: 'additionalDetails', label: 'Custom Details', type: 'textarea', required: false },
        ],
      },
    ],
  },
  {
    slug: 'college-branding',
    name: 'College Branding',
    description: 'Events, workshops, admissions, notices, placement stats, and greetings',
    icon: 'Building2',
    sortOrder: 4,
    purposes: [
      {
        slug: 'college-announcement',
        name: 'College Announcement',
        description: 'Institutional broadcasts and campus updates',
        fieldsConfig: [
          { key: 'mainHeading', label: 'Main Heading', type: 'text', required: true },
          { key: 'supportingContent', label: 'Supporting Content', type: 'textarea', required: true },
          { key: 'date', label: 'Date (Optional)', type: 'text', required: false },
          { key: 'venue', label: 'Venue / Contact (Optional)', type: 'text', required: false },
        ],
      },
      {
        slug: 'event-promotion',
        name: 'Event Promotion',
        description: 'Symposiums, cultural fests, tech summits, and campus events',
        fieldsConfig: [
          { key: 'eventName', label: 'Event Name', type: 'text', required: true },
          { key: 'mainHeading', label: 'Tagline / Main Heading', type: 'text', required: true },
          { key: 'date', label: 'Date & Time', type: 'text', required: true },
          { key: 'venue', label: 'Venue', type: 'text', required: true },
          { key: 'supportingContent', label: 'Event Highlights / Registration Info', type: 'textarea', required: false },
        ],
      },
      {
        slug: 'admission-campaign',
        name: 'Admission Campaign',
        description: 'Program admissions open campaigns and highlight creatives',
        fieldsConfig: [
          { key: 'mainHeading', label: 'Campaign Headline', type: 'text', required: true },
          { key: 'programs', label: 'Featured Programs / Degrees', type: 'textarea', required: true },
          { key: 'supportingContent', label: 'Key Differentiators / Highlights', type: 'textarea', required: false },
          { key: 'contactInfo', label: 'Admissions Contact / URL', type: 'text', required: false },
        ],
      },
      {
        slug: 'festival-greetings',
        name: 'Festival Greetings',
        description: 'Official institutional greetings for festivals and national days',
        fieldsConfig: [
          { key: 'mainHeading', label: 'Greeting Headline', type: 'text', required: true },
          { key: 'supportingContent', label: 'Greeting Message', type: 'textarea', required: true },
          { key: 'date', label: 'Occasion Date (Optional)', type: 'text', required: false },
        ],
      },
      {
        slug: 'institutional-achievement',
        name: 'Institutional Achievement',
        description: 'Rankings, NAAC/NBA accreditations, and institutional milestones',
        fieldsConfig: [
          { key: 'mainHeading', label: 'Achievement Headline', type: 'text', required: true },
          { key: 'supportingContent', label: 'Milestone Details', type: 'textarea', required: true },
          { key: 'date', label: 'Year / Date (Optional)', type: 'text', required: false },
        ],
      },
      {
        slug: 'placement-statistics',
        name: 'Placement Statistics',
        description: 'Annual or seasonal campus placement highlight infographics',
        fieldsConfig: [
          { key: 'mainHeading', label: 'Placement Drive Headline', type: 'text', required: true },
          { key: 'statsSummary', label: 'Verified Statistics (Offers, Highest, Avg)', type: 'textarea', required: true },
          { key: 'supportingContent', label: 'Recruiter Highlights / Notes', type: 'textarea', required: false },
        ],
      },
      {
        slug: 'workshop-announcement',
        name: 'Workshop Announcement',
        description: 'Hands-on technical or skill-building workshops',
        fieldsConfig: [
          { key: 'eventName', label: 'Workshop Title', type: 'text', required: true },
          { key: 'resourcePerson', label: 'Speaker / Resource Person', type: 'text', required: false },
          { key: 'date', label: 'Date & Time', type: 'text', required: true },
          { key: 'venue', label: 'Venue / Lab', type: 'text', required: true },
          { key: 'supportingContent', label: 'Topics / Registration Notes', type: 'textarea', required: false },
        ],
      },
      {
        slug: 'seminar-announcement',
        name: 'Seminar Announcement',
        description: 'Guest lectures, colloquiums, and industry talks',
        fieldsConfig: [
          { key: 'eventName', label: 'Seminar Topic', type: 'text', required: true },
          { key: 'resourcePerson', label: 'Keynote Speaker & Affiliation', type: 'text', required: false },
          { key: 'date', label: 'Date & Time', type: 'text', required: true },
          { key: 'venue', label: 'Auditorium / Hall', type: 'text', required: true },
          { key: 'supportingContent', label: 'Abstract / Details', type: 'textarea', required: false },
        ],
      },
      {
        slug: 'official-notice',
        name: 'Official Notice',
        description: 'Clean formal circular or academic notice board poster',
        fieldsConfig: [
          { key: 'mainHeading', label: 'Notice Subject', type: 'text', required: true },
          { key: 'supportingContent', label: 'Notice Body', type: 'textarea', required: true },
          { key: 'date', label: 'Effective Date', type: 'text', required: false },
          { key: 'venue', label: 'Issued By / Reference No.', type: 'text', required: false },
        ],
      },
      {
        slug: 'general-promotion',
        name: 'General Promotion',
        description: 'Clubs, initiatives, drives, and campus campaigns',
        fieldsConfig: [
          { key: 'mainHeading', label: 'Main Heading', type: 'text', required: true },
          { key: 'supportingContent', label: 'Supporting Copy', type: 'textarea', required: true },
          { key: 'date', label: 'Date (Optional)', type: 'text', required: false },
          { key: 'venue', label: 'Venue / Link (Optional)', type: 'text', required: false },
        ],
      },
      {
        slug: 'other-branding',
        name: 'Other',
        description: 'Custom college branding poster',
        fieldsConfig: [
          { key: 'mainHeading', label: 'Main Heading', type: 'text', required: true },
          { key: 'supportingContent', label: 'Content Details', type: 'textarea', required: false },
          { key: 'date', label: 'Date (Optional)', type: 'text', required: false },
          { key: 'venue', label: 'Venue (Optional)', type: 'text', required: false },
        ],
      },
    ],
  },
];

function createStarterTemplateJson({ title, subtitle, accentColor, bgColor, textColor, badgeText }) {
  return {
    version: '7.0.0',
    width: 794,
    height: 1123,
    background: bgColor,
    objects: [
      {
        type: 'Rect',
        rixaId: 'header_band',
        rixaRole: 'header_band',
        left: 0,
        top: 0,
        width: 794,
        height: 150,
        fill: '#159BD0',
      },
      {
        type: 'Rect',
        rixaId: 'accent_stripe',
        rixaRole: 'accent_stripe',
        left: 0,
        top: 150,
        width: 794,
        height: 10,
        fill: accentColor,
      },
      {
        type: 'Textbox',
        rixaId: 'institution_title',
        rixaRole: 'institution_header',
        left: 48,
        top: 44,
        width: 698,
        text: 'RIXA GROUP OF INSTITUTIONS',
        fontFamily: 'Plus Jakarta Sans',
        fontSize: 22,
        fontWeight: '800',
        fill: '#FFFFFF',
        textAlign: 'left',
      },
      {
        type: 'Textbox',
        rixaId: 'dept_subtitle',
        rixaRole: 'department_label',
        left: 48,
        top: 82,
        width: 698,
        text: 'DEPARTMENT OF COMPUTER SCIENCE • SCHOOL OF QUANTUM SCIENCE',
        fontFamily: 'Inter',
        fontSize: 13,
        fontWeight: '600',
        fill: '#E0F4FC',
        textAlign: 'left',
      },
      {
        type: 'Rect',
        rixaId: 'badge_pill',
        rixaRole: 'badge_bg',
        left: 48,
        top: 205,
        width: 240,
        height: 38,
        rx: 19,
        ry: 19,
        fill: accentColor,
      },
      {
        type: 'Textbox',
        rixaId: 'badge_text',
        rixaRole: 'badge_text',
        left: 48,
        top: 214,
        width: 240,
        text: badgeText,
        fontFamily: 'Plus Jakarta Sans',
        fontSize: 14,
        fontWeight: '700',
        fill: '#FFFFFF',
        textAlign: 'center',
      },
      {
        type: 'Textbox',
        rixaId: 'headline',
        rixaRole: 'headline',
        left: 48,
        top: 270,
        width: 698,
        text: title,
        fontFamily: 'Plus Jakarta Sans',
        fontSize: 48,
        fontWeight: '800',
        fill: textColor,
        textAlign: 'left',
        lineHeight: 1.15,
      },
      {
        type: 'Textbox',
        rixaId: 'subheadline',
        rixaRole: 'subheadline',
        left: 48,
        top: 410,
        width: 698,
        text: subtitle,
        fontFamily: 'Inter',
        fontSize: 22,
        fontWeight: '500',
        fill: '#5A626D',
        textAlign: 'left',
        lineHeight: 1.4,
      },
      {
        type: 'Rect',
        rixaId: 'feature_card',
        rixaRole: 'feature_card',
        left: 48,
        top: 520,
        width: 698,
        height: 440,
        rx: 20,
        ry: 20,
        fill: '#F7F9FB',
        stroke: '#E5E9EF',
        strokeWidth: 2,
      },
      {
        type: 'Textbox',
        rixaId: 'feature_hint',
        rixaRole: 'body_text',
        left: 84,
        top: 710,
        width: 626,
        text: 'Editable Content & Media Area — Customize in RIXA Poster Editor',
        fontFamily: 'Inter',
        fontSize: 18,
        fontWeight: '600',
        fill: '#707780',
        textAlign: 'center',
      },
      {
        type: 'Rect',
        rixaId: 'footer_bar',
        rixaRole: 'footer_bar',
        left: 0,
        top: 1043,
        width: 794,
        height: 80,
        fill: '#20242A',
      },
      {
        type: 'Textbox',
        rixaId: 'footer_text',
        rixaRole: 'footer_text',
        left: 48,
        top: 1072,
        width: 698,
        text: 'RIXA Poster Studio • Official Institutional Communication',
        fontFamily: 'Inter',
        fontSize: 14,
        fontWeight: '500',
        fill: '#FFFFFF',
        textAlign: 'center',
      },
    ],
  };
}

async function main() {
  console.log('Seeding RIXA Poster Studio database...');

  // 1. Schools & Departments
  const schoolMap = new Map();
  for (const s of SCHOOLS_DATA) {
    const school = await prisma.school.upsert({
      where: { name: s.name },
      update: { code: s.code, description: s.description, sortOrder: s.sortOrder },
      create: {
        name: s.name,
        code: s.code,
        description: s.description,
        sortOrder: s.sortOrder,
        isActive: true,
      },
    });
    schoolMap.set(s.name, school);

    for (const d of s.departments) {
      await prisma.department.upsert({
        where: { schoolId_name: { schoolId: school.id, name: d.name } },
        update: { code: d.code, sortOrder: d.sortOrder },
        create: {
          name: d.name,
          code: d.code,
          schoolId: school.id,
          sortOrder: d.sortOrder,
          isActive: true,
        },
      });
    }
  }

  // 2. Audience Categories & Purposes
  const audienceMap = new Map();
  const purposeMap = new Map();

  for (const aud of AUDIENCE_PURPOSES) {
    const audienceRecord = await prisma.audienceCategory.upsert({
      where: { slug: aud.slug },
      update: { name: aud.name, description: aud.description, icon: aud.icon, sortOrder: aud.sortOrder },
      create: {
        slug: aud.slug,
        name: aud.name,
        description: aud.description,
        icon: aud.icon,
        sortOrder: aud.sortOrder,
        isActive: true,
      },
    });
    audienceMap.set(aud.slug, audienceRecord);

    for (let idx = 0; idx < aud.purposes.length; idx++) {
      const p = aud.purposes[idx];
      const purposeRecord = await prisma.posterPurpose.upsert({
        where: { audienceCategoryId_slug: { audienceCategoryId: audienceRecord.id, slug: p.slug } },
        update: {
          name: p.name,
          description: p.description,
          fieldsConfig: p.fieldsConfig,
          sortOrder: idx + 1,
        },
        create: {
          slug: p.slug,
          name: p.name,
          description: p.description,
          audienceCategoryId: audienceRecord.id,
          fieldsConfig: p.fieldsConfig,
          sortOrder: idx + 1,
          isActive: true,
        },
      });
      purposeMap.set(`${aud.slug}:${p.slug}`, purposeRecord);
    }
  }

  // 3. Initial Admin Account from environment variables
  const adminEmail = (process.env.INITIAL_ADMIN_EMAIL || 'admin@rixa.edu').trim().toLowerCase();
  const adminName = process.env.INITIAL_ADMIN_NAME || 'RIXA Administrator';
  const adminPassword = process.env.INITIAL_ADMIN_PASSWORD || 'ChangeMe@2026!';

  const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
  let adminUser = existingAdmin;
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash(adminPassword, 12);
    adminUser = await prisma.user.create({
      data: {
        name: adminName,
        email: adminEmail,
        passwordHash,
        role: 'ADMIN',
        isActive: true,
      },
    });
    console.log(`Created initial Admin account: ${adminEmail}`);
  } else {
    console.log(`Initial Admin account already exists: ${adminEmail}`);
  }

  // 4. Branding Configuration (create once if absent)
  const existingBranding = await prisma.brandingConfiguration.findFirst();
  if (!existingBranding) {
    await prisma.brandingConfiguration.create({
      data: {
        institutionName: 'Rathinam Global University',
        collegeHeader: 'Rathinam Global University',
        collegeFooter: 'Rathinam Techzone Campus, Eachanari, Coimbatore - 641021. • https://rathinamglobal.edu.in',
        officialLogoUrl: '/branding/rgu-header.png',
        primaryColor: '#159BD0',
        secondaryColor: '#F36C21',
        accentColor: '#8DBB2B',
        contactEmail: 'communications@rathinamglobal.edu.in',
        website: 'https://rathinamglobal.edu.in',
        address: 'Rathinam Techzone Campus, Eachanari, Coimbatore - 641021.',
        defaultFontHeading: 'Plus Jakarta Sans',
        defaultFontBody: 'Inter',
      },
    });
  } else if (!existingBranding.officialLogoUrl) {
    await prisma.brandingConfiguration.update({
      where: { id: existingBranding.id },
      data: {
        officialLogoUrl: '/branding/rgu-header.png',
      },
    });
  }

  // 5. System Configuration defaults
  const defaultSystemConfigs = [
    {
      key: 'poster_defaults',
      value: { defaultDimensionPreset: 'a4_portrait', allowCustomDimensions: true },
      description: 'Default poster dimensions and studio settings',
    },
    {
      key: 'ai_settings',
      value: { variationLookbackCount: 10, maxPromptLength: 800 },
      description: 'AI variation engine and prompt configuration',
    },
  ];
  for (const cfg of defaultSystemConfigs) {
    await prisma.systemConfiguration.upsert({
      where: { key: cfg.key },
      update: {},
      create: cfg,
    });
  }

  // 6. Starter Templates (only seed if templates table is empty)
  const templateCount = await prisma.posterTemplate.count();
  if (templateCount === 0) {
    const starterTemplates = [
      {
        name: 'RIXA Blue Placement Spotlight',
        description: 'Clean executive placement achievement template with structured photo frame and corporate badge.',
        category: 'Student Achievement',
        audienceCategoryId: audienceMap.get('student')?.id,
        purposeId: purposeMap.get('student:placement-achievement')?.id,
        dimensions: { preset: 'a4_portrait', width: 794, height: 1123, orientation: 'portrait' },
        designStyle: 'Corporate',
        colorPalette: { primary: '#159BD0', secondary: '#F36C21', accent: '#8DBB2B', background: '#FFFFFF' },
        layoutStructure: { archetype: 'editorial_split', columns: 2 },
        canvasJson: createStarterTemplateJson({
          title: 'CONGRATULATIONS ON YOUR PLACEMENT',
          subtitle: 'Celebrating outstanding career readiness and industry excellence.',
          accentColor: '#F36C21',
          bgColor: '#FFFFFF',
          textColor: '#20242A',
          badgeText: 'PLACEMENT ACHIEVEMENT',
        }),
        createdById: adminUser?.id,
      },
      {
        name: 'Faculty Excellence Prestige',
        description: 'Academic distinction template tailored for faculty awards, patents, and honors.',
        category: 'Staff Recognition',
        audienceCategoryId: audienceMap.get('staff')?.id,
        purposeId: purposeMap.get('staff:faculty-achievement')?.id,
        dimensions: { preset: 'a4_portrait', width: 794, height: 1123, orientation: 'portrait' },
        designStyle: 'Academic',
        colorPalette: { primary: '#159BD0', secondary: '#8DBB2B', accent: '#F36C21', background: '#F7F9FB' },
        layoutStructure: { archetype: 'framed_spotlight', columns: 1 },
        canvasJson: createStarterTemplateJson({
          title: 'FACULTY ACHIEVEMENT & RECOGNITION',
          subtitle: 'Honoring scholarly contribution, innovation, and leadership.',
          accentColor: '#8DBB2B',
          bgColor: '#F7F9FB',
          textColor: '#20242A',
          badgeText: 'FACULTY SPOTLIGHT',
        }),
        createdById: adminUser?.id,
      },
      {
        name: 'Hackathon Champions Squad',
        description: 'Energetic creative layout for team victories and hackathon winners.',
        category: 'Group Achievement',
        audienceCategoryId: audienceMap.get('group')?.id,
        purposeId: purposeMap.get('group:hackathon-winners')?.id,
        dimensions: { preset: 'social_4_5', width: 864, height: 1080, orientation: 'portrait' },
        designStyle: 'Modern',
        colorPalette: { primary: '#F36C21', secondary: '#159BD0', accent: '#8DBB2B', background: '#FFFFFF' },
        layoutStructure: { archetype: 'diagonal_accent', columns: 2 },
        canvasJson: createStarterTemplateJson({
          title: 'HACKATHON WINNERS',
          subtitle: 'Team innovation recognized on the national stage.',
          accentColor: '#F36C21',
          bgColor: '#FFFFFF',
          textColor: '#20242A',
          badgeText: 'TEAM VICTORY',
        }),
        createdById: adminUser?.id,
      },
      {
        name: 'Campus Seminar & Workshop',
        description: 'High-clarity institutional announcement layout for seminars, workshops, and events.',
        category: 'College Branding',
        audienceCategoryId: audienceMap.get('college-branding')?.id,
        purposeId: purposeMap.get('college-branding:seminar-announcement')?.id,
        dimensions: { preset: 'a4_portrait', width: 794, height: 1123, orientation: 'portrait' },
        designStyle: 'Professional',
        colorPalette: { primary: '#159BD0', secondary: '#20242A', accent: '#8DBB2B', background: '#FFFFFF' },
        layoutStructure: { archetype: 'minimal_grid', columns: 1 },
        canvasJson: createStarterTemplateJson({
          title: 'NATIONAL SEMINAR & TECH TALK',
          subtitle: 'Join industry pioneers and academic leaders on campus.',
          accentColor: '#159BD0',
          bgColor: '#FFFFFF',
          textColor: '#20242A',
          badgeText: 'OFFICIAL EVENT',
        }),
        createdById: adminUser?.id,
      },
    ];

    for (const tpl of starterTemplates) {
      await prisma.posterTemplate.create({ data: tpl });
    }
  }

  console.log('Seed completed successfully.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
