// Routes into work other than "apply with the right degree".
// CREDS are things a person can hold: { name, kind, jobs it opens, years, cost }.
//   trade  = trade school: jobs open without the usual schooling, and you start one step up
//   online = evening or online course: opens the job, at lower pay and with longer odds
//   inside = learned in prison: opens the job, no questions about the record
//   intern = internship: better odds and pay in one field
//   service = four years in uniform
import { JOBS } from './jobs.js';

const C = (id, kind, name, jobs, years = 0, cost = 0) => [id, { id, kind, name, jobs: jobs.split(' ').filter(Boolean), years, cost }];
export const FIELDS = [...new Set(JOBS.map((j) => j.field))];
export const CREDS = Object.fromEntries([
  C('ts_build', 'trade', 'Building trades', 'builder carpenter roofer tiler mason glazier decorator', 2, 4200),
  C('ts_power', 'trade', 'Electrics and energy', 'electrician solar liftfit lineworker hvac', 2, 5200),
  C('ts_pipe', 'trade', 'Plumbing and heating', 'plumber hvac', 2, 4600),
  C('ts_metal', 'trade', 'Metalwork', 'welder blacksmith shipwright crane', 2, 4400),
  C('ts_motor', 'trade', 'Motor vehicles', 'mechanic traindriver', 2, 4000),
  C('ts_cook', 'trade', 'Professional kitchens', 'cook pastry baker butcher chocolatier', 2, 4800),
  C('ts_salon', 'trade', 'Hair, ink and pets', 'hair tattooist groomer tailor', 1, 3200),
  C('ts_care', 'trade', 'Care and clinics', 'carer hygienist vetnurse paramedic nanny', 2, 3600),
  C('oc_code', 'online', 'Coding', 'webdev developer itsupport gamedev', 1, 900),
  C('oc_data', 'online', 'Data and security', 'datasci security', 2, 1500),
  C('oc_books', 'online', 'Bookkeeping', 'accountant admin taxinspector', 1, 700),
  C('oc_design', 'online', 'Design', 'designer ux illustrator animator', 1, 800),
  C('oc_lang', 'online', 'Languages', 'interpreter tourguide flight', 2, 600),
  C('oc_market', 'online', 'Marketing', 'marketing sales charity', 1, 700),
  C('pr_cook', 'inside', 'Prison kitchen certificate', 'cook baker pastry butcher'),
  C('pr_wood', 'inside', 'Prison workshop certificate', 'carpenter upholsterer decorator builder'),
  C('pr_metal', 'inside', 'Prison welding certificate', 'welder mechanic blacksmith'),
  C('pr_barber', 'inside', 'Prison barber certificate', 'hair groomer'),
  C('pr_code', 'inside', 'Prison coding certificate', 'webdev itsupport'),
  C('sv_mil', 'service', 'Four years of service', 'police fire guard prisonofficer coastguard dispatcher detective customs mountain airtraffic'),
  ...FIELDS.map((f) => ['in_' + f, { id: 'in_' + f, kind: 'intern', name: `Internship: ${f.toLowerCase()}`, jobs: [], field: f, years: 0, cost: 0 }]),
]);

// Learn on the job from 16, with less pay until you qualify. No diploma needed.
export const APPRENTICE = 'plumber electrician carpenter mechanic welder baker butcher roofer mason glazier hvac liftfit shipwright blacksmith clockmaker upholsterer solar hair tailor chocolatier cheesemaker treesurgeon stagehand traindriver'.split(' ');
// Start at the bottom of a profession that normally wants a degree.
const B = (job, title, years) => ({ job, title, years });
export const BOTTOM = [
  B('executive', 'Mailroom Clerk', 5), B('banker', 'Bank Teller', 4), B('accountant', 'Invoice Filer', 3), B('journalist', 'Newsroom Runner', 3), B('designer', 'Studio Junior', 3),
  B('gamedev', 'Snack Coordinator', 3), B('museum', 'Coat Check Attendant', 3), B('civil', 'Form Sorter', 3), B('marketing', 'Mascot', 3), B('fashion', 'Pin Collector', 3), B('animator', 'Studio Runner', 3),
  B('nurse', 'Ward Porter', 4), B('teacher', 'Classroom Assistant', 4), B('librarian', 'Book Trolley Pilot', 3), B('robotics', 'Workshop Sweeper', 5), B('planner', 'Traffic Counter', 3),
];
// Talent opens these doors, whatever the paperwork says.
export const TALENT = [
  { job: 'orchestra', skill: 'music', min: 50 }, { job: 'radio', skill: 'music', min: 40 }, { job: 'gamedev', skill: 'music', min: 65 }, { job: 'voiceactor', skill: 'acting', min: 28 }, { job: 'presenter', skill: 'acting', min: 45 },
  { job: 'commentator', skill: 'acting', min: 35 }, { job: 'dancer', skill: 'sport', min: 30 }, { job: 'stunt', skill: 'sport', min: 40 }, { job: 'coach', skill: 'sport', min: 45 }, { job: 'trainer', skill: 'sport', min: 35 }, { job: 'jockey', skill: 'sport', min: 40 },
];
export const WAY_NAME = { board: 'Job board', apprentice: 'Apprenticeship', bottom: 'Start at the bottom', kin: 'Family connection', talent: 'Talent', service: 'Service record', scheme: 'Fresh start scheme', enlist: 'Enlist', scout: 'Scouted', placement: 'School placement' };
