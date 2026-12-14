import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiError } from '@/lib/security/api-response';

const mockRequireApiActor = vi.fn();
const mockRequireApiAdmin = vi.fn();
const mockRequireApiModeratorOrAdmin = vi.fn();
const mockCreateClient = vi.fn();
const mockCreateAdminClient = vi.fn();

vi.mock('@/lib/security/auth', () => ({
  requireApiActor: () => mockRequireApiActor(),
  requireApiAdmin: () => mockRequireApiAdmin(),
  requireApiModeratorOrAdmin: () => mockRequireApiModeratorOrAdmin(),
  getCurrentActor: vi.fn().mockResolvedValue({ actor: null, infraError: null }),
}));

vi.mock('@/lib/supabase/server', () => ({
  createClient: () => mockCreateClient(),
}));

vi.mock('@/lib/supabase/admin', () => ({
  createAdminClient: () => mockCreateAdminClient(),
}));

describe('API Security & Authorization Guards', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRequireApiActor.mockResolvedValue({
      actor: null,
      errorResponse: apiError('Authentication required.', 'UNAUTHORIZED', 401),
    });
    mockRequireApiAdmin.mockResolvedValue({
      actor: null,
      errorResponse: apiError('Administrator role required.', 'FORBIDDEN', 403),
    });
    mockRequireApiModeratorOrAdmin.mockResolvedValue({
      actor: null,
      errorResponse: apiError(
        'Moderator or administrator role required.',
        'FORBIDDEN',
        403
      ),
    });
  });

  it('rejects unauthenticated requests across protected mutations', async () => {
    const { POST: createProj } = await import('@/app/api/projects/route');
    const { POST: createCollab } = await import(
      '@/app/api/collaborations/route'
    );
    const { POST: sendMsg } = await import(
      '@/app/api/conversations/[id]/messages/route'
    );

    const res1 = await createProj(
      new Request('http://localhost/api/projects', {
        method: 'POST',
        body: '{}',
      })
    );
    const res2 = await createCollab(
      new Request('http://localhost/api/collaborations', {
        method: 'POST',
        body: '{}',
      })
    );
    const res3 = await sendMsg(
      new Request('http://localhost/api/conversations/1/messages', {
        method: 'POST',
        body: '{}',
      }),
      { params: Promise.resolve({ id: '11111111-1111-4111-8111-111111111111' }) }
    );

    expect(res1.status).toBe(401);
    expect(res2.status).toBe(401);
    expect(res3.status).toBe(401);
  });

  it('blocks non-admin access to admin endpoints with 403', async () => {
    const { GET: getReports, PATCH: resolveReport } = await import(
      '@/app/api/admin/reports/route'
    );
    const { PATCH: adminUserPatch } = await import(
      '@/app/api/admin/users/route'
    );
    const { POST: rollbackRep } = await import(
      '@/app/api/admin/reputation/rollback/route'
    );
    const {
      GET: getAnnouncements,
      POST: postAnnouncement,
      PATCH: patchAnnouncement,
      DELETE: deleteAnnouncement,
    } = await import('@/app/api/admin/announcements/route');

    expect((await getReports()).status).toBe(403);
    expect((await getAnnouncements()).status).toBe(403);
    expect(
      (
        await postAnnouncement(
          new Request('http://localhost/api/admin/announcements', {
            method: 'POST',
            body: '{}',
          })
        )
      ).status
    ).toBe(403);
    expect(
      (
        await patchAnnouncement(
          new Request('http://localhost/api/admin/announcements', {
            method: 'PATCH',
            body: '{}',
          })
        )
      ).status
    ).toBe(403);
    expect(
      (
        await deleteAnnouncement(
          new Request('http://localhost/api/admin/announcements', {
            method: 'DELETE',
            body: '{}',
          })
        )
      ).status
    ).toBe(403);
    expect(
      (
        await resolveReport(
          new Request('http://localhost/api/admin/reports', {
            method: 'PATCH',
            body: '{}',
          })
        )
      ).status
    ).toBe(403);
    expect(
      (
        await adminUserPatch(
          new Request('http://localhost/api/admin/users', {
            method: 'PATCH',
            body: '{}',
          })
        )
      ).status
    ).toBe(403);
    expect(
      (
        await rollbackRep(
          new Request('http://localhost/api/admin/reputation/rollback', {
            method: 'POST',
            body: '{}',
          })
        )
      ).status
    ).toBe(403);
  });

  it('rejects non-owner project PATCH and DELETE with 403', async () => {
    mockRequireApiActor.mockResolvedValue({
      actor: {
        authUser: { id: '22222222-2222-4222-8222-222222222222' },
        profile: null,
        roles: ['DEVELOPER'],
        isAdmin: false,
        isModeratorOrAdmin: false,
      },
      errorResponse: null,
    });

    const maybeSingle = vi.fn().mockResolvedValue({
      data: {
        id: '11111111-1111-4111-8111-111111111111',
        owner_id: '99999999-9999-4999-8999-999999999999',
        deleted_at: null,
      },
      error: null,
    });

    mockCreateClient.mockResolvedValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle,
          }),
        }),
      }),
    });

    const { PATCH, DELETE } = await import('@/app/api/projects/[id]/route');
    const patchRes = await PATCH(
      new Request('http://localhost/api/projects/1', {
        method: 'PATCH',
        body: JSON.stringify({ name: 'Hijacked Name' }),
      }),
      {
        params: Promise.resolve({
          id: '11111111-1111-4111-8111-111111111111',
        }),
      }
    );
    const deleteRes = await DELETE(
      new Request('http://localhost/api/projects/1', { method: 'DELETE' }),
      {
        params: Promise.resolve({
          id: '11111111-1111-4111-8111-111111111111',
        }),
      }
    );

    expect(patchRes.status).toBe(403);
    expect(deleteRes.status).toBe(403);
  });

  it('rejects replayed wallet signature nonces with 409', async () => {
    mockRequireApiActor.mockResolvedValue({
      actor: {
        authUser: { id: '22222222-2222-4222-8222-222222222222' },
        profile: null,
        roles: ['CREATOR'],
        isAdmin: false,
        isModeratorOrAdmin: false,
      },
      errorResponse: null,
    });

    mockCreateClient.mockResolvedValue({
      from: () => ({
        select: () => ({
          eq: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: vi.fn().mockResolvedValue({
                  data: {
                    id: '33333333-3333-4333-8333-333333333333',
                    nonce: '0123456789abcdef0123456789abcdef',
                    message: 'challenge',
                    expires_at: new Date(Date.now() + 60_000).toISOString(),
                    consumed_at: new Date().toISOString(),
                  },
                  error: null,
                }),
              }),
            }),
          }),
        }),
      }),
    });

    const { POST } = await import('@/app/api/wallets/verify/route');
    const res = await POST(
      new Request('http://localhost/api/wallets/verify', {
        method: 'POST',
        body: JSON.stringify({
          address: '11111111111111111111111111111111',
          nonce: '0123456789abcdef0123456789abcdef',
          signature: 'A'.repeat(64),
        }),
      })
    );

    expect(res.status).toBe(409);
  });

  it('rejects unauthenticated and cross-conversation attachment access', async () => {
    const convId = '11111111-1111-4111-8111-111111111111';
    const otherConvId = '99999999-9999-4999-8999-999999999999';
    const { GET: getAttach, POST: postAttach } = await import(
      '@/app/api/conversations/[id]/attachments/route'
    );

    const unauthGet = await getAttach(
      new Request(`http://localhost/api/conversations/${convId}/attachments?path=x`),
      { params: Promise.resolve({ id: convId }) }
    );
    const unauthPost = await postAttach(
      new Request(`http://localhost/api/conversations/${convId}/attachments`, {
        method: 'POST',
      }),
      { params: Promise.resolve({ id: convId }) }
    );
    expect(unauthGet.status).toBe(401);
    expect(unauthPost.status).toBe(401);

    mockRequireApiActor.mockResolvedValue({
      actor: {
        authUser: { id: '22222222-2222-4222-8222-222222222222' },
        profile: null,
        roles: ['DEVELOPER'],
        isAdmin: false,
        isModeratorOrAdmin: false,
      },
      errorResponse: null,
    });

    const { POST: sendMsg } = await import(
      '@/app/api/conversations/[id]/messages/route'
    );
    const badAttachRes = await sendMsg(
      new Request(`http://localhost/api/conversations/${convId}/messages`, {
        method: 'POST',
        body: JSON.stringify({
          body: 'hello',
          attachmentUrl: `/api/conversations/${otherConvId}/attachments?path=${encodeURIComponent(
            `${otherConvId}/22222222-2222-4222-8222-222222222222/33333333-3333-4333-8333-333333333333.png`
          )}`,
          attachmentType: 'IMAGE',
        }),
      }),
      { params: Promise.resolve({ id: convId }) }
    );

    expect(badAttachRes.status).toBe(400);
  });

  it('requires authentication and explicit clear mode on DELETE /api/notifications', async () => {
    const { DELETE: deleteNotifications } = await import(
      '@/app/api/notifications/route'
    );

    const unauthRes = await deleteNotifications(
      new Request('http://localhost/api/notifications', {
        method: 'DELETE',
        body: JSON.stringify({ clearAll: true }),
      })
    );
    expect(unauthRes.status).toBe(401);

    mockRequireApiActor.mockResolvedValue({
      actor: {
        authUser: { id: '22222222-2222-4222-8222-222222222222' },
        profile: null,
        roles: ['DEVELOPER'],
        isAdmin: false,
        isModeratorOrAdmin: false,
      },
      errorResponse: null,
    });

    const emptyPayloadRes = await deleteNotifications(
      new Request('http://localhost/api/notifications', {
        method: 'DELETE',
        body: JSON.stringify({}),
      })
    );
    expect(emptyPayloadRes.status).toBe(400);
  });

  it('enforces auth, validation, self-follow & self-referral guards on follow and referral routes', async () => {
    const { GET: getReferrals } = await import('@/app/api/referrals/route');
    const { POST: claimReferral } = await import(
      '@/app/api/referrals/claim/route'
    );
    const { POST: toggleFollow } = await import(
      '@/app/api/users/[id]/follow/route'
    );

    expect((await getReferrals()).status).toBe(401);
    expect(
      (
        await claimReferral(
          new Request('http://localhost/api/referrals/claim', {
            method: 'POST',
            body: JSON.stringify({ code: 'pt-abcd1234' }),
          })
        )
      ).status
    ).toBe(401);
    expect(
      (
        await toggleFollow(
          new Request(
            'http://localhost/api/users/11111111-1111-4111-8111-111111111111/follow',
            { method: 'POST' }
          ),
          {
            params: Promise.resolve({
              id: '11111111-1111-4111-8111-111111111111',
            }),
          }
        )
      ).status
    ).toBe(401);

    mockRequireApiActor.mockResolvedValue({
      actor: {
        authUser: { id: '22222222-2222-4222-8222-222222222222' },
        profile: null,
        roles: ['DEVELOPER'],
        isAdmin: false,
        isModeratorOrAdmin: false,
      },
      errorResponse: null,
    });

    const selfFollowRes = await toggleFollow(
      new Request(
        'http://localhost/api/users/22222222-2222-4222-8222-222222222222/follow',
        { method: 'POST' }
      ),
      {
        params: Promise.resolve({
          id: '22222222-2222-4222-8222-222222222222',
        }),
      }
    );
    expect(selfFollowRes.status).toBe(400);

    const invalidRefRes = await claimReferral(
      new Request('http://localhost/api/referrals/claim', {
        method: 'POST',
        body: JSON.stringify({ code: 'x' }),
      })
    );
    expect(invalidRefRes.status).toBe(400);

    mockCreateClient.mockResolvedValue({
      rpc: vi.fn().mockResolvedValue({
        data: { claimed: false, reason: 'SELF_REFERRAL_BLOCKED' },
        error: null,
      }),
    });

    const selfRefRes = await claimReferral(
      new Request('http://localhost/api/referrals/claim', {
        method: 'POST',
        body: JSON.stringify({ code: 'pt-selfcode' }),
      })
    );
    expect(selfRefRes.status).toBe(400);
  });
});
