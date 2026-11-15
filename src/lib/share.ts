import { executeFunction } from "../utils/functionHelpers";
import type {
  CollectionKind,
  EntryComment,
  EntryFields,
  Member,
  ShareRole,
  SharedCollection,
  SharedCollectionView,
} from "./types";

/**
 * Client for the `stash-share` function. Every shared-collection read and write
 * goes through it, because the function checks the caller's membership and role
 * server-side. The browser never touches the sharing tables directly.
 */

interface Reply {
  ok: boolean;
  error?: string;
  message?: string;
}

const unwrapResult = <T>(raw: unknown): T => {
  const r = raw as { result?: T; data?: { result?: T } } & T;
  return (r?.result ?? r?.data?.result ?? r) as T;
};

/** Thrown for a rejected action so callers can show the server's own message. */
export class ShareError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

const FRIENDLY: Record<string, string> = {
  forbidden: "You do not have permission to do that.",
  "not-found": "That no longer exists.",
  "not-signed-in": "Please sign in again.",
  "bad-email": "Enter a valid email address.",
  "bad-role": "Choose viewer, commenter or editor.",
  "server-error": "Something went wrong on the server. Please try again.",
};

async function call<T extends Reply>(action: string, params: Record<string, unknown> = {}): Promise<T> {
  const raw = await executeFunction<unknown>("stash-share", { action, ...params });
  const res = unwrapResult<T>(raw);
  if (!res || typeof res !== "object") throw new ShareError("bad-response", "The server returned an unexpected reply.");
  if (!res.ok) {
    const code = res.error ?? "error";
    throw new ShareError(code, res.message || FRIENDLY[code] || "That did not work. Please try again.");
  }
  return res;
}

export const SHARE_ROLES: Array<{ value: ShareRole; label: string; blurb: string }> = [
  { value: "viewer", label: "Viewer", blurb: "Can look, but not change anything." },
  { value: "commenter", label: "Commenter", blurb: "Can comment, react, vote and claim items." },
  { value: "editor", label: "Editor", blurb: "Can add, edit, assign and remove their own items." },
];

export const roleLabel = (role: string): string => {
  const base = role.replace(/^pending:/, "");
  const name = base === "owner" ? "Owner" : base.charAt(0).toUpperCase() + base.slice(1);
  return role.startsWith("pending:") ? `Invited as ${name.toLowerCase()}` : name;
};

export const canComment = (role: string) => ["owner", "editor", "commenter"].includes(role);
export const canEdit = (role: string) => ["owner", "editor"].includes(role);

export const listShared = async () => {
  const r = await call<Reply & { collections: SharedCollection[]; invites: SharedCollection[] }>("list");
  return { collections: r.collections ?? [], invites: r.invites ?? [] };
};

export const getShared = (collectionId: string) =>
  call<Reply & SharedCollectionView>("get", { collection_id: collectionId });

/** Cheap change token used for live updates. */
export const sharedVersion = async (collectionId: string): Promise<string> => {
  const r = await call<Reply & { version: string }>("version", { collection_id: collectionId });
  return r.version;
};

export const listMembers = async (collectionId: string) => {
  const r = await call<Reply & { members: Member[]; role: string }>("members", { collection_id: collectionId });
  return { members: r.members ?? [], role: r.role };
};

export const inviteMember = (collectionId: string, email: string, role: ShareRole) =>
  call<Reply & { member_id: string; email: string; role: string; status: string; has_account: boolean }>("invite", {
    collection_id: collectionId,
    email,
    role,
  });

export const setMemberRole = (collectionId: string, memberId: string, role: ShareRole) =>
  call("set_role", { collection_id: collectionId, member_id: memberId, role });

export const removeMember = (collectionId: string, memberId: string) =>
  call("remove_member", { collection_id: collectionId, member_id: memberId });

export const respondToInvite = (memberId: string, accept: boolean) => call("respond", { member_id: memberId, accept });

export const setCollectionKind = (collectionId: string, kind: CollectionKind) =>
  call("set_kind", { collection_id: collectionId, kind });

export const stopSharing = (collectionId: string) => call("stop_sharing", { collection_id: collectionId });

export const addEntry = (collectionId: string, args: { itemId?: string; fields?: EntryFields; hint?: string }) =>
  call<Reply & { entry_id: string; duplicate?: boolean; extracted?: boolean; category?: string }>("add_entry", {
    collection_id: collectionId,
    ...(args.itemId ? { item_id: args.itemId } : {}),
    ...(args.hint ? { hint: args.hint } : {}),
    fields: args.fields ?? {},
  });

/** Re-read an entry's link and re-sort it (Flight, Stay, Activity, Food, Transport). */
export const reextractEntry = (entryId: string, hint?: string) =>
  call<Reply & { category?: string; status?: string }>("reextract", { entry_id: entryId, ...(hint ? { hint } : {}) });

export const updateEntry = (entryId: string, fields: EntryFields) => call("update_entry", { entry_id: entryId, fields });

export const removeEntry = (entryId: string) => call("remove_entry", { entry_id: entryId });

export const assignEntry = (entryId: string, assignee: string | null, day?: number | null) =>
  call("assign", { entry_id: entryId, assignee: assignee ?? "", ...(day !== undefined ? { day } : {}) });

export const claimEntry = (entryId: string, release = false) => call("claim", { entry_id: entryId, release });

export const listComments = async (entryId: string): Promise<EntryComment[]> => {
  const r = await call<Reply & { comments: EntryComment[] }>("comments", { entry_id: entryId });
  return r.comments ?? [];
};

export const addComment = (entryId: string, body: string) => call("comment", { entry_id: entryId, body });

export const deleteComment = (commentId: string) => call("delete_comment", { comment_id: commentId });

export const reactToEntry = (entryId: string, value: string) => call("react", { entry_id: entryId, value });

export const voteOnEntry = (entryId: string, value: "up" | "down" | "none") => call("vote", { entry_id: entryId, value });

export const REACTIONS: Array<{ value: string; emoji: string; label: string }> = [
  { value: "like", emoji: "👍", label: "Like" },
  { value: "love", emoji: "❤️", label: "Love" },
  { value: "fire", emoji: "🔥", label: "Fire" },
  { value: "laugh", emoji: "😂", label: "Funny" },
  { value: "wow", emoji: "😮", label: "Wow" },
  { value: "tick", emoji: "✅", label: "Done" },
];
