import { z } from 'zod';

export const CATEGORIES = ['Technology', 'Education', 'Productivity', 'Healthcare', 'Environment', 'Finance', 'Social Impact', 'Entertainment', 'Other'] as const;
export const STAGES = ['CONCEPT', 'FEEDBACK', 'REFINING', 'FINAL'] as const;
export const SUGGESTION_CATEGORIES = ['NEW_FEATURE', 'IMPROVEMENT', 'TECHNICAL', 'DESIGN', 'OTHER'] as const;
export const SUGGESTION_STATUSES = ['PENDING', 'UNDER_REVIEW', 'ACCEPTED', 'REJECTED', 'IMPLEMENTED'] as const;
export const FEATURE_STATUSES = ['PROPOSED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'IMPLEMENTED'] as const;
export const SORTS = ['latest', 'updated', 'discussed', 'voted', 'contributors', 'popular'] as const;
export const NOTIFICATION_TYPES = ['MEMBER_JOINED', 'COMMENT', 'REPLY', 'SUGGESTION', 'VOTE', 'SUGGESTION_STATUS', 'INVITATION', 'VERSION', 'FINALIZED'] as const;
export const LIMITS = { title: 100, short: 200, long: 4000, comment: 2000, bio: 300 } as const;

const text = (label: string, max: number, min = 1) =>
  z.string().trim().min(min, min > 1 ? `${label} must be at least ${min} characters` : `${label} is required`).max(max, `${label} must be at most ${max} characters`);
const optionalText = (max: number) => z.string().trim().max(max, `Must be at most ${max} characters`);

export const usernameSchema = z.string().trim().min(3, 'Username must be 3-20 characters').max(20, 'Username must be 3-20 characters')
  .regex(/^[A-Za-z0-9_]+$/, 'Use only letters, numbers and underscores').transform((v) => v.toLowerCase());
export const emailSchema = z.string().trim().email('Enter a valid email address').max(200).transform((v) => v.toLowerCase());
export const passwordSchema = z.string().min(8, 'Use at least 8 characters').max(72, 'Use at most 72 characters')
  .refine((v) => [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(v)).length >= 3,
    'Mix at least three of: lowercase, uppercase, numbers, symbols');

const match = (d: { password: string; confirmPassword: string }) => d.password === d.confirmPassword;
const mismatch = { message: 'Passwords do not match', path: ['confirmPassword'] };

export const registerSchema = z.object({
  fullName: text('Full name', 80),
  username: usernameSchema,
  email: emailSchema,
  password: passwordSchema,
  confirmPassword: z.string(),
  acceptTerms: z.boolean().refine((v) => v, 'You must accept the Terms and Privacy Policy'),
}).refine(match, mismatch);
export const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Enter your email or username'),
  password: z.string().min(1, 'Enter your password'),
  remember: z.boolean().default(false),
});
export const forgotSchema = z.object({ email: emailSchema });
export const resetSchema = z.object({ token: z.string().min(10), password: passwordSchema, confirmPassword: z.string() }).refine(match, mismatch);

export const profileSchema = z.object({
  fullName: text('Full name', 80),
  username: usernameSchema,
  bio: optionalText(LIMITS.bio),
  skills: z.array(text('Skill', 30)).max(15),
  interests: z.array(text('Interest', 30)).max(15),
}).partial();
export const changePasswordSchema = z.object({ currentPassword: z.string().min(1, 'Enter your current password'), password: passwordSchema, confirmPassword: z.string() }).refine(match, mismatch);
export const changeEmailSchema = z.object({ email: emailSchema, password: z.string().min(1, 'Enter your password') });
export const preferencesSchema = z.object({
  emailNotifications: z.boolean(),
  mutedTypes: z.array(z.enum(NOTIFICATION_TYPES)),
  publicProfile: z.boolean(),
  showActivity: z.boolean(),
}).partial();
export const deleteAccountSchema = z.object({ password: z.string().min(1, 'Enter your password') });

export const featureSchema = z.object({
  title: text('Feature title', LIMITS.title, 3),
  description: text('Feature description', 1000),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).nullish(),
});
const tags = z.array(z.string().trim().toLowerCase().min(1).max(24)).max(8, 'Use at most 8 tags');
const ideaFields = {
  title: text('Title', LIMITS.title, 3),
  shortDescription: text('Short description', LIMITS.short, 10),
  problemStatement: text('Problem statement', LIMITS.long, 20),
  proposedSolution: text('Proposed solution', LIMITS.long, 20),
  targetAudience: text('Target audience', 500, 3),
  objectives: optionalText(2000),
  category: z.enum(CATEGORIES, { errorMap: () => ({ message: 'Choose a category' }) }),
  visibility: z.enum(['PUBLIC', 'PRIVATE']),
  tags,
};
export const createIdeaSchema = z.object({ ...ideaFields, objectives: ideaFields.objectives.default(''), tags: tags.default([]), features: z.array(featureSchema).max(20).default([]) });
export const updateIdeaSchema = z.object({ ...ideaFields, stage: z.enum(['CONCEPT', 'FEEDBACK', 'REFINING']) }).partial();

export const commentSchema = z.object({ content: text('Comment', LIMITS.comment), parentId: z.string().uuid().nullish() });
export const editCommentSchema = z.object({ content: text('Comment', LIMITS.comment) });
export const suggestionSchema = z.object({ title: text('Title', LIMITS.title, 3), description: text('Explanation', LIMITS.long, 10), category: z.enum(SUGGESTION_CATEGORIES) });
export const suggestionStatusSchema = z.object({ status: z.enum(SUGGESTION_STATUSES) });
export const updateFeatureSchema = featureSchema.partial().extend({ status: z.enum(FEATURE_STATUSES).optional() });
export const publishSchema = z.object({
  expectedVersion: z.string(),
  title: text('Version title', LIMITS.title, 3),
  changeSummary: text('Change summary', 1000, 5),
  notes: optionalText(1000).default(''),
  shortDescription: ideaFields.shortDescription,
  problemStatement: ideaFields.problemStatement,
  proposedSolution: ideaFields.proposedSolution,
  targetAudience: ideaFields.targetAudience,
  objectives: ideaFields.objectives,
  featureIds: z.array(z.string().uuid()).max(100),
});
export const finalizeSchema = publishSchema.extend({ objectives: text('Project objectives', 2000, 5) });
export const inviteSchema = z.object({ identifier: z.string().trim().min(3, 'Enter a username or email').max(200) });
export const roleSchema = z.object({ role: z.enum(['COLLABORATOR', 'MODERATOR']) });
export const transferSchema = z.object({ userId: z.string().uuid() });
export const reportSchema = z.object({ targetType: z.enum(['comment', 'suggestion', 'feature']), targetId: z.string().uuid(), reason: text('Reason', 500, 5) });
export const reportStatusSchema = z.object({ status: z.enum(['RESOLVED', 'DISMISSED']) });

export type RegisterInput = z.input<typeof registerSchema>;
export type CreateIdeaInput = z.input<typeof createIdeaSchema>;
export type PublishInput = z.input<typeof publishSchema>;
export interface Snapshot {
  title: string; shortDescription: string; problemStatement: string; proposedSolution: string;
  targetAudience: string; objectives: string; category: string; tags: string[];
  features: { id: string; title: string; description: string }[];
  contributors: { userId: string; role: string }[];
  technicalSuggestions: { title: string; description: string }[];
}
