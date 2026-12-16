/* Demo data for local development. Run: npm run db:seed (on an empty database). */
import { createIdeaSchema, publishSchema } from '@thinknest/shared';
import { prisma } from '../src/config/db';
import * as auth from '../src/modules/auth/auth.service';
import * as ideas from '../src/modules/ideas/ideas.service';
import * as members from '../src/modules/members/members.service';
import * as comments from '../src/modules/comments/comments.service';
import * as suggestions from '../src/modules/suggestions/suggestions.service';
import * as features from '../src/modules/features/features.service';
import * as versions from '../src/modules/versions/versions.service';

const PASSWORD = 'Demo!Pass123';

async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('The seed is for development only');
  if (await prisma.user.count()) { console.log('Database already has users; seed skipped.'); return; }
  const user = async (fullName: string, username: string) =>
    (await auth.register({ fullName, username, email: `${username}@demo.thinknest.local`, password: PASSWORD, confirmPassword: PASSWORD, acceptTerms: true })).user.id;
  const meera = await user('Meera Nair', 'meera');
  const kabir = await user('Kabir Sethi', 'kabir');
  const tara = await user('Tara Dsouza', 'tara');

  const make = (owner: string, data: object) => ideas.createIdea(owner, createIdeaSchema.parse({ visibility: 'PUBLIC', ...data }));
  const library = await make(meera, {
    title: 'Neighbourhood Tool Library', category: 'Environment', tags: ['sharing', 'community', 'reuse'],
    shortDescription: 'Borrow drills, ladders and garden gear from neighbours instead of buying them.',
    problemStatement: 'Most household tools are used a few times a year, yet every home buys its own and stores it forever.',
    proposedSolution: 'A shared catalogue for a housing society where members list tools, book them and record their return.',
    targetAudience: 'Apartment residents and local resident associations',
    features: [{ title: 'Booking calendar', description: 'Reserve a tool for specific days without double booking.' }, { title: 'Return condition notes', description: 'Record damage or missing parts when a tool comes back.' }],
  });
  await make(kabir, {
    title: 'Study Circle Matcher', category: 'Education', tags: ['students', 'peer-learning'],
    shortDescription: 'Form small study groups around the same syllabus and free hours.',
    problemStatement: 'Students preparing for the same exam rarely find each other, and group chats lose focus quickly.',
    proposedSolution: 'Match students by subject, pace and weekly availability into groups of four with a shared plan.',
    targetAudience: 'College students preparing for competitive exams',
    features: [{ title: 'Availability matching', description: 'Suggest groups whose free hours overlap.' }],
  });
  await make(tara, {
    title: 'Leftover Meal Board', category: 'Social Impact', tags: ['food', 'community'],
    shortDescription: 'Offer surplus cooked food to people nearby before it goes to waste.',
    problemStatement: 'Events and canteens throw away good food while people a few streets away could use it.',
    proposedSolution: 'A time-limited board where hosts post surplus portions and volunteers confirm collection.',
    targetAudience: 'Canteens, event hosts and local volunteers',
  });

  await members.join(library.id, kabir);
  await members.join(library.id, tara);
  await members.setRole(library.id, meera, tara, 'MODERATOR');
  const first = await comments.create(library.id, kabir, 'Could we start with one building before opening it to the whole society?');
  await comments.create(library.id, meera, 'Yes, one block is a good pilot. It keeps returns easy to track.', first.id);
  const s = await suggestions.create(library.id, tara, { title: 'QR label on every tool', description: 'A printed QR code opens the tool page so borrowing and returning takes seconds.', category: 'TECHNICAL' });
  await suggestions.setStatus(s.id, meera, 'ACCEPTED');
  const [booking] = await features.list(library.id, meera);
  await features.vote(booking.id, kabir);
  await features.vote(booking.id, tara);
  await features.update(booking.id, meera, { status: 'APPROVED' });
  await versions.publish(library.id, meera, publishSchema.parse({
    expectedVersion: '0.1', title: 'Pilot scope agreed', changeSummary: 'Start with one residential block and approve the booking calendar.',
    shortDescription: library.shortDescription, problemStatement: library.problemStatement,
    proposedSolution: `${library.proposedSolution} The pilot covers a single residential block.`,
    targetAudience: library.targetAudience, objectives: 'Run a three month pilot in one block and track every loan.', featureIds: [booking.id],
  }), false);
  console.log(`Seeded. Log in as meera, kabir or tara with password ${PASSWORD}`);
}
main().then(() => prisma.$disconnect()).catch(async (e) => { console.error(e); await prisma.$disconnect(); process.exit(1); });
