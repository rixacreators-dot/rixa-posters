export const REQUEST_STATUSES = [
  { value: 'SUBMITTED', label: 'Submitted', badgeClass: 'rixa-badge-blue' },
  { value: 'UNDER_REVIEW', label: 'Under Review', badgeClass: 'rixa-badge-neutral' },
  { value: 'NEED_MORE_INFO', label: 'Need More Information', badgeClass: 'rixa-badge-orange' },
  { value: 'IN_DESIGN', label: 'In Design', badgeClass: 'rixa-badge-blue' },
  { value: 'REVISION_REQUESTED', label: 'Revision Requested', badgeClass: 'rixa-badge-danger' },
  { value: 'COMPLETED', label: 'Completed', badgeClass: 'rixa-badge-green' },
];

export const REQUEST_STATUS_MAP = Object.fromEntries(
  REQUEST_STATUSES.map((s) => [s.value, s])
);

export const REQUEST_FOR_OPTIONS = [
  { value: 'INDIVIDUAL_STAFF', label: 'Individual Staff', needsTarget: true, targetLabel: 'Staff Member Name', contactLabel: 'Staff Contact / Email' },
  { value: 'DEPARTMENT', label: 'Department', needsTarget: false },
  { value: 'STUDENT', label: 'Student', needsTarget: true, targetLabel: 'Student Name', contactLabel: 'Student Email / Phone' },
  { value: 'STUDENT_GROUP_CLUB', label: 'Student Group / Club', needsTarget: true, targetLabel: 'Group / Club Name', contactLabel: 'Club Lead Contact' },
  { value: 'COLLEGE_INSTITUTION', label: 'College / Institution', needsTarget: false },
];

export const REQUEST_FOR_MAP = Object.fromEntries(
  REQUEST_FOR_OPTIONS.map((o) => [o.value, o])
);

export const ATTACHMENT_CATEGORIES = [
  { value: 'STUDENT_PHOTO', label: 'Student Photographs' },
  { value: 'STAFF_PHOTO', label: 'Staff Photographs' },
  { value: 'CHIEF_GUEST_PHOTO', label: 'Chief Guest Photographs' },
  { value: 'LOGO', label: 'Partner / Company Logos' },
  { value: 'DEPARTMENT_LOGO', label: 'Department Logos' },
  { value: 'COLLEGE_LOGO', label: 'College Logos' },
  { value: 'SIGNATURE', label: 'Signature Images' },
  { value: 'SUPPORTING_DOCUMENT', label: 'Supporting Documents (PDF)' },
  { value: 'REFERENCE_IMAGE', label: 'Reference Images' },
  { value: 'OTHER', label: 'Other Attachments' },
];

export const ATTACHMENT_CATEGORY_MAP = Object.fromEntries(
  ATTACHMENT_CATEGORIES.map((c) => [c.value, c.label])
);

export const POSTER_CATEGORIES = [
  {
    slug: 'event-poster',
    name: 'Event Poster',
    description: 'College fests, cultural programs, inaugurations, and campus-wide events',
    purposes: [
      'Event Announcement',
      'Event Invitation',
      'Registration Announcement',
      'Event Promotion',
      'Other',
    ],
    sections: {
      eventSchedule: true,
      eventScheduleRequired: true,
      venueRequired: true,
      guests: true,
      coordinators: true,
      registrationLink: true,
      achievementDetails: false,
      placementDetails: false,
    },
  },
  {
    slug: 'workshop-poster',
    name: 'Workshop Poster',
    description: 'Hands-on training sessions, bootcamps, and technical skill workshops',
    purposes: [
      'Workshop Registration',
      'Workshop Announcement',
      'Hands-on Training Invitation',
      'Faculty Development Program',
      'Other',
    ],
    sections: {
      eventSchedule: true,
      eventScheduleRequired: true,
      venueRequired: true,
      guests: true,
      coordinators: true,
      registrationLink: true,
      achievementDetails: false,
      placementDetails: false,
    },
  },
  {
    slug: 'seminar-poster',
    name: 'Seminar Poster',
    description: 'Guest lectures, industry talks, research colloquiums, and webinars',
    purposes: [
      'Guest Lecture Announcement',
      'Industry Expert Talk',
      'Research Colloquium',
      'Department Seminar Invitation',
      'Other',
    ],
    sections: {
      eventSchedule: true,
      eventScheduleRequired: true,
      venueRequired: true,
      guests: true,
      coordinators: true,
      registrationLink: true,
      achievementDetails: false,
      placementDetails: false,
    },
  },
  {
    slug: 'symposium-poster',
    name: 'Symposium Poster',
    description: 'National or inter-collegiate technical symposiums and conferences',
    purposes: [
      'Symposium Launch & Call for Participation',
      'Conference Invitation',
      'Paper Presentation Announcement',
      'Event Schedule & Highlights',
      'Other',
    ],
    sections: {
      eventSchedule: true,
      eventScheduleRequired: true,
      venueRequired: true,
      guests: true,
      coordinators: true,
      registrationLink: true,
      achievementDetails: false,
      placementDetails: false,
    },
  },
  {
    slug: 'achievement-poster',
    name: 'Achievement Poster',
    description: 'Academic ranks, research grants, patents, and competition wins',
    purposes: [
      'Student Achievement',
      'Staff Achievement',
      'Department Achievement',
      'Institutional Achievement',
      'Other',
    ],
    sections: {
      eventSchedule: false,
      eventScheduleRequired: false,
      venueRequired: false,
      guests: false,
      coordinators: false,
      registrationLink: false,
      achievementDetails: true,
      placementDetails: false,
    },
  },
  {
    slug: 'placement-achievement-poster',
    name: 'Placement Achievement Poster',
    description: 'Campus and off-campus job offers, internships, and recruiter highlights',
    purposes: [
      'Individual Student Placement',
      'Multiple Students Placement',
      'Internship Selection',
      'Annual Placement Milestone',
      'Other',
    ],
    sections: {
      eventSchedule: false,
      eventScheduleRequired: false,
      venueRequired: false,
      guests: false,
      coordinators: false,
      registrationLink: false,
      achievementDetails: true,
      placementDetails: true,
    },
  },
  {
    slug: 'congratulations-poster',
    name: 'Congratulations Poster',
    description: 'Recognitions, awards, promotions, and milestone celebrations',
    purposes: [
      'Student Congratulations',
      'Faculty / Staff Congratulations',
      'Team / Club Congratulations',
      'Work Anniversary / Honor',
      'Other',
    ],
    sections: {
      eventSchedule: false,
      eventScheduleRequired: false,
      venueRequired: false,
      guests: false,
      coordinators: false,
      registrationLink: false,
      achievementDetails: true,
      placementDetails: false,
    },
  },
  {
    slug: 'invitation-poster',
    name: 'Invitation Poster',
    description: 'Formal invitations for convocations, alumni meets, and ceremonies',
    purposes: [
      'Official Ceremony Invitation',
      'Alumni Meet Invitation',
      'Chief Guest / Dignitary Welcome',
      'Department Function Invitation',
      'Other',
    ],
    sections: {
      eventSchedule: true,
      eventScheduleRequired: true,
      venueRequired: true,
      guests: true,
      coordinators: true,
      registrationLink: false,
      achievementDetails: false,
      placementDetails: false,
    },
  },
  {
    slug: 'announcement-poster',
    name: 'Announcement Poster',
    description: 'Academic notices, admissions, schedule updates, and institutional circulars',
    purposes: [
      'Official Academic Notice',
      'Admission Campaign',
      'New Initiative / Launch',
      'Schedule / Circular Update',
      'Other',
    ],
    sections: {
      eventSchedule: true,
      eventScheduleRequired: false,
      venueRequired: false,
      guests: false,
      coordinators: true,
      registrationLink: true,
      achievementDetails: false,
      placementDetails: false,
    },
  },
  {
    slug: 'competition-poster',
    name: 'Competition Poster',
    description: 'Hackathons, coding contests, sports tournaments, and cultural competitions',
    purposes: [
      'Hackathon Announcement',
      'Technical / Coding Contest',
      'Cultural / Literary Competition',
      'Sports Tournament',
      'Other',
    ],
    sections: {
      eventSchedule: true,
      eventScheduleRequired: true,
      venueRequired: true,
      guests: true,
      coordinators: true,
      registrationLink: true,
      achievementDetails: false,
      placementDetails: false,
    },
  },
  {
    slug: 'awareness-poster',
    name: 'Awareness Poster',
    description: 'Social causes, health drives, sustainability, and campus safety campaigns',
    purposes: [
      'Health & Wellness Campaign',
      'Environmental / Sustainability Drive',
      'Cyber / Campus Safety Awareness',
      'Social Outreach / NSS Drive',
      'Other',
    ],
    sections: {
      eventSchedule: true,
      eventScheduleRequired: false,
      venueRequired: false,
      guests: false,
      coordinators: true,
      registrationLink: false,
      achievementDetails: false,
      placementDetails: false,
    },
  },
  {
    slug: 'other',
    name: 'Other',
    description: 'Custom poster request that does not fit the standard categories',
    purposes: [
      'Custom Poster Request',
      'Festival / Occasion Greeting',
      'General Departmental Communication',
      'Other',
    ],
    sections: {
      eventSchedule: true,
      eventScheduleRequired: false,
      venueRequired: false,
      guests: true,
      coordinators: true,
      registrationLink: true,
      achievementDetails: true,
      placementDetails: false,
    },
  },
];

export const POSTER_CATEGORY_BY_SLUG = Object.fromEntries(
  POSTER_CATEGORIES.map((c) => [c.slug, c])
);

export const POSTER_CATEGORY_BY_NAME = Object.fromEntries(
  POSTER_CATEGORIES.map((c) => [c.name, c])
);

export function getCategoryConfig(slugOrName) {
  return (
    POSTER_CATEGORY_BY_SLUG[slugOrName] ||
    POSTER_CATEGORY_BY_NAME[slugOrName] ||
    POSTER_CATEGORY_BY_SLUG.other
  );
}

export function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
