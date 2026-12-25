import { createApp } from '#server/app';
import { get } from '#server/post';
import { getServer } from '#server/server-config';

export type AdminHandlers = {
  'owner-created': typeof ownerCreated;
};

// Expose functions to the client
export const app = createApp<AdminHandlers>();

app.method('owner-created', ownerCreated);

// Whether the server already has an owner; the sign-in screen warns if not.
async function ownerCreated() {
  const server = getServer();
  if (!server) {
    return null;
  }

  const res = await get(server.BASE_SERVER + '/admin/owner-created/');

  if (res) {
    return JSON.parse(res) as boolean;
  }

  return null;
}
