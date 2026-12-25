import { Storage } from "nsh";

export const DRAFT_KEY = "forms.sign_up.draft";

export interface SignUpValues {
  email: string;
  password: string;
  confirmPassword: string;
  username: string;
  phone: string;
  referral: string;
  birthDate: string | null;
  meetingTime: string | null;
  region: string | null;
  interests: string[];
  plan: string;
  terms: boolean;
  newsletter: boolean;
  age: number;
  favoriteColor: string;
  verificationCode: string;
  budget: number | null;
  bio: unknown;
}

export const EMPTY_SIGNUP: SignUpValues = {
  email: "",
  password: "",
  confirmPassword: "",
  username: "",
  phone: "",
  referral: "",
  birthDate: null,
  meetingTime: null,
  region: null,
  interests: [],
  plan: "free",
  terms: false,
  newsletter: false,
  age: 21,
  favoriteColor: "",
  verificationCode: "",
  budget: null,
  bio: null,
};

interface Draft {
  email: string;
  username: string;
  phone: string;
  referral: string;
  birth_date: string | null;
  meeting_time: string | null;
  region: string | null;
  interests: string[];
  plan: string | null;
  terms: boolean;
  newsletter: boolean;
  age: number;
  favorite_color: string;
  budget: number | null;
  bio: string;
}

function draftOf(values: SignUpValues): Draft {
  return {
    email: values.email,
    username: values.username,
    phone: values.phone,
    referral: values.referral,
    birth_date: values.birthDate,
    meeting_time: values.meetingTime,
    region: values.region,
    interests: values.interests,
    plan: values.plan,
    terms: values.terms,
    newsletter: values.newsletter,
    age: values.age,
    favorite_color: values.favoriteColor,
    budget: values.budget,
    bio: values.bio === null ? "" : JSON.stringify(values.bio),
  };
}

function valuesOf(draft: Partial<Draft>): SignUpValues {
  return {
    ...EMPTY_SIGNUP,
    email: draft.email ?? "",
    username: draft.username ?? "",
    phone: draft.phone ?? "",
    referral: draft.referral ?? "",
    birthDate: draft.birth_date ?? null,
    meetingTime: draft.meeting_time ?? null,
    region: draft.region ?? null,
    interests: draft.interests ?? [],
    plan: draft.plan ?? EMPTY_SIGNUP.plan,
    terms: draft.terms ?? false,
    newsletter: draft.newsletter ?? false,
    age: draft.age ?? EMPTY_SIGNUP.age,
    favoriteColor: draft.favorite_color ?? "",
    budget: draft.budget ?? null,
    bio: parseDoc(draft.bio ?? ""),
  };
}

function parseDoc(json: string): unknown {
  if (json === "") return null;
  try {
    return JSON.parse(json) as unknown;
  } catch {
    return null;
  }
}

const EMPTY_JSON = JSON.stringify(draftOf(EMPTY_SIGNUP));

export async function loadDraft(): Promise<SignUpValues | null> {
  const json = await Storage.getItem(DRAFT_KEY);
  if (json === null) return null;
  try {
    return valuesOf(JSON.parse(json) as Partial<Draft>);
  } catch {
    return null;
  }
}

export function saveDraft(values: SignUpValues): Promise<void> {
  const json = JSON.stringify(draftOf(values));
  return json === EMPTY_JSON ? Storage.removeItem(DRAFT_KEY) : Storage.setItem(DRAFT_KEY, json);
}

export function clearDraft(): Promise<void> {
  return Storage.removeItem(DRAFT_KEY);
}
