import type { Status } from '../tasks/lifecycle.js';
import type { Priority } from '../tasks/tasks.js';
import type { Role } from '../users/users.js';

// Invented people, clients and tasks. All dates are counted in days from the day the demo
// data is created, so it always looks current when it is first loaded.

export const DEMO_USERS = {
  maya: { email: 'manager@demo.test', name: 'Maya Manager', role: 'manager' },
  sam: { email: 'member@demo.test', name: 'Sam Member', role: 'member' },
  priya: { email: 'priya@demo.test', name: 'Priya Nair', role: 'member' },
  tom: { email: 'tom@demo.test', name: 'Tom Becker', role: 'member' },
  aisha: { email: 'aisha@demo.test', name: 'Aisha Khan', role: 'member' },
  diego: { email: 'diego@demo.test', name: 'Diego Ruiz', role: 'member' },
  lena: { email: 'lena@demo.test', name: 'Lena Fischer', role: 'member' },
} as const satisfies Record<string, { email: string; name: string; role: Role }>;

export type DemoPerson = keyof typeof DEMO_USERS;

export interface DemoTask {
  title: string;
  description?: string;
  priority: Priority;
  who: DemoPerson[];
  status: Status;
  /** How many days ago it was created, and for a finished task, when it was finished. */
  created: number;
  finished?: number;
  /** Days from today. Negative means in the past. */
  due?: number;
  /** Titles of earlier tasks in the same project. */
  blockedBy?: string[];
  comment?: [DemoPerson, string];
}

export interface DemoProject {
  key: string;
  name: string;
  description: string;
  members: DemoPerson[];
  archived?: boolean;
  tasks: DemoTask[];
}

export const DEMO_PROJECTS: DemoProject[] = [
  {
    key: 'NOVA',
    name: 'Nova Bank mobile app',
    description: 'Six-month engagement to rebuild the customer app.',
    members: ['maya', 'sam', 'priya', 'tom', 'lena'],
    tasks: [
      { title: 'Agree the launch feature list', priority: 'high', who: ['maya'], status: 'done', created: 60, finished: 52, due: -50 },
      { title: 'Design the sign-in screens', priority: 'high', who: ['priya'], status: 'done', created: 55, finished: 44, due: -45 },
      { title: 'Build fingerprint sign-in', priority: 'high', who: ['priya', 'sam'], status: 'done', created: 43, finished: 30, due: -28, blockedBy: ['Design the sign-in screens'] },
      { title: 'Show recent transactions', priority: 'medium', who: ['priya'], status: 'done', created: 34, finished: 16, due: -15 },
      { title: 'Move money between accounts', description: 'Covers own accounts only. Payments to other people come later.', priority: 'urgent', who: ['priya'], status: 'in_review', created: 25, due: -4, comment: ['priya', 'Ready for review. The rounding rule needs a second pair of eyes.'] },
      { title: 'Security review by the bank', priority: 'urgent', who: ['maya', 'priya'], status: 'blocked', created: 20, due: 6, blockedBy: ['Move money between accounts'], comment: ['maya', 'The bank will not start until transfers are finished.'] },
      { title: 'Freeze a lost card', priority: 'high', who: ['priya'], status: 'in_progress', created: 14, due: 2 },
      { title: 'Spending notifications', priority: 'medium', who: ['sam'], status: 'in_progress', created: 12, due: -2, comment: ['sam', 'Waiting for the final wording from the client.'] },
      { title: 'Large text support', priority: 'medium', who: ['priya', 'tom'], status: 'backlog', created: 10, due: 12 },
      { title: 'Submit to the app stores', priority: 'high', who: ['priya'], status: 'backlog', created: 9, due: 21, blockedBy: ['Security review by the bank'] },
      { title: 'Write the customer launch email', priority: 'low', who: [], status: 'backlog', created: 6 },
    ],
  },
  {
    key: 'MERC',
    name: 'Mercado online shop',
    description: 'Fixed-price build of a new shop, live before the spring season.',
    members: ['maya', 'sam', 'priya', 'aisha', 'tom'],
    tasks: [
      { title: 'Import the product catalogue', priority: 'high', who: ['aisha'], status: 'done', created: 50, finished: 37, due: -38 },
      { title: 'Product page', priority: 'high', who: ['aisha', 'priya'], status: 'done', created: 40, finished: 23, due: -24 },
      { title: 'Shopping basket', priority: 'high', who: ['aisha'], status: 'done', created: 30, finished: 9, due: -10, blockedBy: ['Product page'] },
      { title: 'Card payments', description: 'Test every card type, including refused cards.', priority: 'urgent', who: ['priya'], status: 'in_progress', created: 18, due: -1, blockedBy: ['Shopping basket'], comment: ['priya', 'Refused cards work. Refunds are next.'] },
      { title: 'Delivery options and prices', priority: 'medium', who: ['sam'], status: 'in_review', created: 15, due: 1 },
      { title: 'Order confirmation emails', priority: 'medium', who: ['priya'], status: 'backlog', created: 11, due: 8, blockedBy: ['Card payments'] },
      { title: 'Search with spelling mistakes', priority: 'low', who: ['aisha'], status: 'in_progress', created: 8, due: 10 },
      { title: 'Discount codes', priority: 'medium', who: ['priya'], status: 'backlog', created: 7, due: 15 },
      { title: 'Load test for the spring sale', priority: 'high', who: ['tom'], status: 'backlog', created: 5, due: 30 },
    ],
  },
  {
    key: 'ORCH',
    name: 'Orchard Clinics booking',
    description: 'Online appointment booking for a group of five clinics.',
    members: ['maya', 'tom', 'aisha', 'priya'],
    tasks: [
      { title: 'Interview reception staff', priority: 'medium', who: ['tom'], status: 'done', created: 58, finished: 47, due: -46 },
      { title: 'Appointment calendar', priority: 'high', who: ['tom'], status: 'done', created: 45, finished: 26, due: -29 },
      { title: 'Text message reminders', priority: 'medium', who: ['tom', 'aisha'], status: 'done', created: 28, finished: 12, due: -12, blockedBy: ['Appointment calendar'] },
      { title: 'Let patients cancel online', priority: 'high', who: ['tom'], status: 'done', created: 16, finished: 5, due: -5 },
      { title: 'Move old appointments across', description: 'About 40,000 rows from the old system.', priority: 'urgent', who: ['tom'], status: 'blocked', created: 15, due: -6, comment: ['tom', 'The clinic has not sent the export file. Chased twice.'] },
      { title: 'Doctor holiday calendar', priority: 'medium', who: ['aisha'], status: 'in_progress', created: 9, due: 4 },
      { title: 'Train the reception staff', priority: 'high', who: ['maya'], status: 'backlog', created: 8, due: 13, blockedBy: ['Move old appointments across'] },
      { title: 'Privacy notice', priority: 'high', who: ['priya'], status: 'in_review', created: 7, due: 3 },
    ],
  },
  {
    key: 'PEAK',
    name: 'Peak Gyms retainer',
    description: 'Ongoing support, a few small requests each week.',
    members: ['maya', 'sam', 'aisha', 'diego'],
    tasks: [
      { title: 'Fix the class timetable on phones', priority: 'high', who: ['sam'], status: 'done', created: 42, finished: 40, due: -39 },
      { title: 'New trainer profile pages', priority: 'low', who: ['aisha'], status: 'done', created: 36, finished: 33, due: -30 },
      { title: 'Update membership prices', priority: 'urgent', who: ['sam'], status: 'done', created: 21, finished: 19, due: -19 },
      { title: 'Speed up the home page', priority: 'medium', who: ['aisha'], status: 'done', created: 19, finished: 10, due: -8 },
      { title: 'Holiday opening hours', priority: 'high', who: ['sam'], status: 'done', created: 5, finished: 1, due: 0 },
      { title: 'January joining offer page', priority: 'high', who: ['sam'], status: 'in_progress', created: 4, due: 5 },
      { title: 'Replace the broken map', priority: 'low', who: [], status: 'backlog', created: 13, due: -3 },
      { title: 'Monthly visitor report', priority: 'low', who: ['aisha'], status: 'backlog', created: 2, due: 9 },
    ],
  },
  {
    key: 'LOOP',
    name: 'Loop Logistics dashboard',
    description: 'Short engagement to show delivery times across three warehouses.',
    members: ['maya', 'tom', 'lena'],
    tasks: [
      { title: 'Collect data from the warehouses', priority: 'high', who: ['tom'], status: 'done', created: 24, finished: 13, due: -14 },
      { title: 'Late deliveries chart', priority: 'high', who: ['tom'], status: 'in_progress', created: 11, due: 1, blockedBy: ['Collect data from the warehouses'] },
      { title: 'Warehouse comparison page', priority: 'medium', who: ['tom'], status: 'backlog', created: 9, due: 11 },
      { title: 'Weekly summary for the board', priority: 'medium', who: [], status: 'backlog', created: 3, due: 18 },
    ],
  },
  {
    key: 'ATLAS',
    name: 'Atlas Travel brochure site',
    description: 'Finished and handed over. Kept for reference.',
    members: ['maya', 'sam', 'lena'],
    archived: true,
    tasks: [
      { title: 'Home page', priority: 'medium', who: ['sam'], status: 'done', created: 95, finished: 84, due: -82 },
      { title: 'Holiday search', priority: 'high', who: ['sam', 'lena'], status: 'done', created: 88, finished: 73, due: -75 },
      { title: 'Handover notes', priority: 'low', who: ['lena'], status: 'done', created: 72, finished: 70, due: -68 },
    ],
  },
];
