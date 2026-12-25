import { signal } from "nsh";
import { sleep } from "./time";

export const PAGE_SIZE = 10;

export const DETAIL_TTL_MS = 2_000;

const POST_COUNT = 30;

const FIRST_POST_AGE_MINUTES = 12;

const POST_GAP_MINUTES = 95;

const TITLES = [
  "Shipping a Rust shell",
  "Why cells recycle",
  "Signals over snapshots",
  "The five-minute query",
  "Pull to refresh, properly",
  "Optimistic hearts",
  "A tracer's notebook",
  "Latency you can hold",
  "The offline banner",
  "Keys keep the state",
];

const BODIES = [
  "One turn of the app's code becomes one commit, and the commit is what the screen shows.",
  "A cell is handed another row, and only the bindings that read the position run again.",
  "A value read in a body is a photograph; a closure where a value goes stays current.",
  "Serve yesterday's answer while today's is on its way, and nobody watches a spinner.",
  "The spinner is the platform's; the state is one bool the app owns.",
  "Show the like at once, take it back if the write fails, and never block the tap.",
  "Mount items are the honest number: deterministic, small, and easy to defend.",
  "Two hundred milliseconds is enough to see every state a screen can be in.",
  "Gray the feed, say why, and fail the writes fast so the UI can say so too.",
  "Identity is a domain id, never a position and never a generated value.",
];

const AUTHORS = ["Ada Lovelace", "Grace Hopper", "Alan Kay", "Barbara Liskov", "Dennis Ritchie", "Margaret Hamilton"];

const COMMENT_BODIES = [
  "This matches what we measured.",
  "The rollback path sold me.",
  "Filed a trace for our feed: flat nodes.",
  "Would read a whole post on this.",
  "We shipped the same pattern last week.",
  "The manual clock makes this testable.",
];

export type ApiErrorKind = "offline" | "failed" | "notFound";

export class ApiError extends Error {
  readonly kind: ApiErrorKind;

  constructor(kind: ApiErrorKind, message: string) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
  }
}

export interface Post {
  readonly id: number;
  readonly author: string;
  readonly title: string;
  readonly body: string;
  readonly likes: number;
  readonly liked: boolean;
  readonly comments: number;
  readonly revision: number;
  readonly ageMinutes: number;
}

export interface Comment {
  readonly id: number;
  readonly postId: number;
  readonly author: string;
  readonly body: string;
}

export interface PostPage {
  readonly posts: readonly Post[];
  readonly nextCursor: number | null;
}

export interface FakeApi {
  readonly latencyMs: number;
  readonly failEvery: number;
  readonly offline: boolean;
  readonly empty: boolean;
  readonly requests: number;
  readonly failures: number;
  readonly inFlight: number;
}

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

interface Dataset {
  posts: Mutable<Post>[];
  comments: Comment[];
  nextCommentId: number;
}

function dataset(): Dataset {
  const posts: Mutable<Post>[] = [];
  const comments: Comment[] = [];
  let nextCommentId = 1;
  for (let i = 0; i < POST_COUNT; i += 1) {
    const id = i + 1;
    const count = i % 4;
    for (let j = 0; j < count; j += 1) {
      comments.push({
        id: nextCommentId,
        postId: id,
        author: AUTHORS[(i + j) % AUTHORS.length],
        body: COMMENT_BODIES[(i + j) % COMMENT_BODIES.length],
      });
      nextCommentId += 1;
    }
    posts.push({
      id,
      author: AUTHORS[i % AUTHORS.length],
      title: TITLES[i % TITLES.length],
      body: BODIES[i % BODIES.length],
      likes: (i * 7 + 3) % 40,
      liked: i % 5 === 0,
      comments: count,
      revision: 0,
      ageMinutes: FIRST_POST_AGE_MINUTES + i * POST_GAP_MINUTES,
    });
  }
  return { posts, comments, nextCommentId };
}

const data: Dataset = dataset();

const state = signal<FakeApi>({
  latencyMs: 100,
  failEvery: 0,
  offline: false,
  empty: false,
  requests: 0,
  failures: 0,
  inFlight: 0,
});

export function api(): Readonly<FakeApi> {
  return state();
}

function update(change: (next: Mutable<FakeApi>) => void): void {
  state.update((current) => {
    const next: Mutable<FakeApi> = { ...current };
    change(next);
    return next;
  });
}

function page(cursor: number, empty: boolean): PostPage {
  if (empty) return { posts: [], nextCursor: null };
  const start = cursor * PAGE_SIZE;
  const posts = data.posts.slice(start, start + PAGE_SIZE).map((post) => ({ ...post }));
  return { posts, nextCursor: start + posts.length < data.posts.length ? cursor + 1 : null };
}

function touchPost(id: number): Mutable<Post> | undefined {
  const post = data.posts.find((candidate) => candidate.id === id);
  if (post) post.revision += 1;
  return post;
}

async function respond<T>(work: (empty: boolean) => T): Promise<T> {
  let offline = true;
  let fail = false;
  let latencyMs = 0;
  let empty = false;
  update((api) => {
    api.requests += 1;
    api.inFlight += 1;
    fail = !api.offline && api.failEvery > 0 && api.requests % api.failEvery === 0;
    if (fail) api.failures += 1;
    offline = api.offline;
    latencyMs = api.latencyMs;
    empty = api.empty;
  });
  const finish = () =>
    update((api) => {
      api.inFlight = Math.max(0, api.inFlight - 1);
    });
  if (offline) {
    finish();
    throw new ApiError("offline", "You are offline");
  }
  await sleep(latencyMs);
  if (fail) {
    finish();
    throw new ApiError("failed", "The request failed");
  }
  finish();
  return work(empty);
}

export function postsPage(cursor: number): Promise<PostPage> {
  return respond((empty) => page(cursor, empty));
}

export function posts(): Promise<readonly Post[]> {
  return respond((empty) => (empty ? [] : data.posts.map((post) => ({ ...post }))));
}

export async function post(id: number): Promise<Post> {
  const found = await respond(() => {
    const touched = touchPost(id);
    return touched ? { ...touched } : null;
  });
  if (!found) throw new ApiError("notFound", "Nothing has that id");
  return found;
}

export function comments(postId: number): Promise<readonly Comment[]> {
  return respond(() => data.comments.filter((comment) => comment.postId === postId).map((comment) => ({ ...comment })));
}

export function like(postId: number, to: boolean): Promise<Post> {
  return respond(() => {
    const found = touchPost(postId);
    if (!found) throw new Error(`the dataset holds every id the pages hand out (${postId})`);
    if (found.liked !== to) {
      found.likes = to ? found.likes + 1 : Math.max(0, found.likes - 1);
      found.liked = to;
    }
    return { ...found };
  });
}

export function addComment(postId: number, body: string): Promise<Comment> {
  return respond(() => {
    const comment: Comment = { id: data.nextCommentId, postId, author: "You", body };
    data.nextCommentId += 1;
    data.comments.push(comment);
    const post = data.posts.find((candidate) => candidate.id === postId);
    if (post) post.comments += 1;
    return comment;
  });
}

export function setLatency(ms: number): void {
  update((api) => {
    api.latencyMs = ms;
  });
}

export function setFailEvery(n: number): void {
  update((api) => {
    api.failEvery = n;
  });
}

export function setOffline(offline: boolean): void {
  update((api) => {
    api.offline = offline;
  });
}

export function setEmpty(empty: boolean): void {
  update((api) => {
    api.empty = empty;
  });
}
