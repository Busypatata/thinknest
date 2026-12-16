import type { Snapshot } from '@thinknest/shared';

export interface Person { id: string; fullName: string; username: string; avatarUrl: string | null }
export interface Me extends Person {
  email: string; bio: string; skills: string[]; interests: string[]; emailVerified: boolean;
  emailNotifications: boolean; mutedTypes: string[]; publicProfile: boolean; showActivity: boolean; createdAt: string;
}
export type Role = 'OWNER' | 'MODERATOR' | 'COLLABORATOR';
export type Status = 'ACTIVE' | 'FINALIZED' | 'ARCHIVED';
export interface IdeaCardData {
  id: string; title: string; shortDescription: string; category: string; visibility: 'PUBLIC' | 'PRIVATE'; status: Status; stage: string;
  currentVersion: string; createdAt: string; updatedAt: string; owner: Person; tags: string[]; members: Person[];
  contributorCount: number; suggestionCount: number; commentCount: number; voteCount: number; bookmarked: boolean;
}
export interface Idea {
  id: string; ownerId: string; title: string; shortDescription: string; problemStatement: string; proposedSolution: string;
  targetAudience: string; objectives: string; category: string; visibility: 'PUBLIC' | 'PRIVATE'; status: Status; stage: string;
  currentVersion: string; createdAt: string; updatedAt: string; owner: Person; tags: string[]; viewerRole: Role | null;
  bookmarked: boolean; hasProposal: boolean;
  counts: { members: number; suggestions: number; features: number; versions: number; comments: number; votes: number };
}
export interface Page<T> { items: T[]; total: number; pages: number; page?: number }
export interface Comment { id: string; content: string; createdAt: string; edited: boolean; deleted: boolean; author: Person; replies?: Comment[] }
export interface Suggestion { id: string; authorId: string; title: string; description: string; category: string; status: string; createdAt: string; author: Person }
export interface Feature { id: string; proposedBy: string; title: string; description: string; priority: string | null; status: string; voteCount: number; voted: boolean; proposer: Person }
export interface Member { userId: string; role: Role; joinedAt: string; user: Person }
export interface VersionRow { id: string; versionNumber: string; title: string; changeSummary: string; notes: string; isFinal: boolean; createdAt: string; author: Person }
export type FullSnapshot = Omit<Snapshot, 'contributors'> & { contributors: { userId: string; role: Role; user?: Person }[] };
export interface Activity { id: string; activityType: string; metadata: Record<string, string>; createdAt: string; actor: Person; idea: { id: string; title: string } }
export interface Notice { id: string; type: string; message: string; targetType: string; targetId: string; ideaId: string | null; isRead: boolean; createdAt: string; actor: Person | null }
export interface Attachment { id: string; fileName: string; mimeType: string; size: number; uploaderId: string; createdAt: string; uploader: Person }
