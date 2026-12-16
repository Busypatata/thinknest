import { Link } from 'react-router-dom';
import { Empty } from '../../components/common/ui';

const Doc = ({ title, sections }: { title: string; sections: [string, string][] }) => (
  <article className="mx-auto max-w-2xl">
    <h1 className="text-3xl">{title}</h1>
    {sections.map(([h, p]) => <section key={h} className="mt-6"><h2 className="text-lg">{h}</h2><p className="mt-2 text-sm leading-relaxed text-muted">{p}</p></section>)}
  </article>
);
export const About = () => <Doc title="About ThinkNest" sections={[
  ['Why it exists', 'Good ideas often stall because feedback is scattered across chats, documents and spreadsheets. ThinkNest keeps the whole journey in one place.'],
  ['What makes it different', 'It follows how an idea changes. Discussions, suggestions and votes feed into versions the owner publishes on purpose, and every published version is kept as it was.'],
  ['Who decides', 'The community advises; the idea owner decides. Votes and accepted suggestions never change an idea automatically.'],
]} />;
// Starting text for the operator to review with a legal adviser before launch.
export const Terms = () => <Doc title="Terms of Service" sections={[
  ['Your account', 'Provide accurate details, keep your password private and tell us if you suspect misuse.'],
  ['Your content', 'You keep your rights in what you post. You allow ThinkNest to store and show it to the people your visibility settings permit, including in published version history.'],
  ['Contributions', 'Suggestions and comments on an idea may be used in developing it. Agree on any ownership or reward between collaborators directly before building on shared work.'],
  ['Acceptable use', 'No unlawful, abusive or infringing content, spam, or attempts to access data that is not yours. Reported content may be removed.'],
  ['No warranty', 'The service is provided as is, without a guarantee of availability or of the value of any idea.'],
]} />;
export const Privacy = () => <Doc title="Privacy Policy" sections={[
  ['What we store', 'Your name, username, email, a hashed password, profile details, and the content and activity you create.'],
  ['What others see', 'Public ideas and your public profile are visible to anyone. Private ideas are visible only to invited members. Your email and bookmarks are never shown to others.'],
  ['Cookies', 'One essential, HttpOnly cookie keeps you signed in. A browser setting remembers your sidebar choice. There are no advertising trackers.'],
  ['Deleting your account', 'Your personal details are removed and sessions revoked. Contributions that are part of shared history remain, shown as “Deleted user”.'],
]} />;
export const NotFound = () => <Empty title="This page flew the nest" action={<Link to="/" className="btn btn-primary">Back home</Link>}>The address may be wrong, or you may not have access.</Empty>;
