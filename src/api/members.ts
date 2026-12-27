// members.ts
// The allow-list of members, for admins (Worker routes /admin/users; see
// weather-expressjs src/worker/routes/admin.ts). The Worker answers 403 to
// anyone else.

import apiFetch from './apiFetch';

export interface Member {
  email: string;
  addedBy: string;
  /** ISO time */
  addedAt: string;
}

export interface MemberList {
  members: Member[];
  /** From the Worker's ADMIN_EMAILS secret; not changed here */
  admins: string[];
}

const base = () => `${import.meta.env.VITE_WEATHER_API}/admin/users`;
const OPTIONS = { timeout: 10_000, maxRetries: 1 };

async function check(res: Response): Promise<Response> {
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res;
}

export async function fetchMembers(): Promise<MemberList> {
  const res = await check(await apiFetch(base(), OPTIONS));
  return ((await res.json()) as { data: MemberList }).data;
}

export async function addMember(email: string): Promise<Member> {
  const res = await check(
    await apiFetch(`${base()}/${encodeURIComponent(email)}`, {
      ...OPTIONS,
      method: 'PUT',
    }),
  );
  return ((await res.json()) as { data: { member: Member } }).data.member;
}

export async function removeMember(email: string): Promise<void> {
  await check(
    await apiFetch(`${base()}/${encodeURIComponent(email)}`, {
      ...OPTIONS,
      method: 'DELETE',
    }),
  );
}
