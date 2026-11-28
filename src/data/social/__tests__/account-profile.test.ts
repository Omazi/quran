import { createAccountProfileGateway } from '../account-profile';
import { createSupabaseRest } from '../supabase-rest';

const CONFIG = { url: 'https://project.supabase.co', publicKey: 'sb_publishable_test_key_123456' };
const ME = '11111111-1111-4111-8111-111111111111';

function setup(answer: (path: string, body: unknown) => Response | Promise<Response>) {
  const calls: { path: string; body: unknown }[] = [];
  const request = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input).replace(`${CONFIG.url}/rest/v1/`, '');
    const body = init?.body === undefined ? undefined : JSON.parse(String(init.body));
    calls.push({ path, body });
    return answer(path, body);
  }) as typeof fetch;
  const rest = createSupabaseRest({
    config: CONFIG,
    getAccessToken: async () => 'tok',
    fetch: request,
  });
  return { calls, gateway: createAccountProfileGateway({ rest, myId: async () => ME }) };
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

async function problemOf(work: Promise<unknown>) {
  try {
    await work;
  } catch (error) {
    return (error as { problem?: string }).problem;
  }
  throw new Error('expected a failure');
}

describe('The profile step on the server (check_pseudo, suggest_pseudos, save_my_profile)', () => {
  it('asks whether a pseudo is free', async () => {
    const { calls, gateway } = setup(() => json(200, 'available'));
    expect(await gateway.checkPseudo('omar.b')).toBe('available');
    expect(calls[0]).toEqual({ path: 'rpc/check_pseudo', body: { p_pseudo: 'omar.b' } });
  });

  it('refuses an answer it does not know', async () => {
    const { gateway } = setup(() => json(200, 'maybe'));
    expect(await problemOf(gateway.checkPseudo('omar'))).toBe('unknown');
  });

  it('too many checks in a minute is "rate-limited"', async () => {
    const { gateway } = setup(() =>
      json(400, { code: 'P0001', message: 'too_many_pseudo_checks' }),
    );
    expect(await problemOf(gateway.checkPseudo('omar'))).toBe('rate-limited');
  });

  it('keeps three suggestions at most', async () => {
    const { calls, gateway } = setup(() =>
      json(200, ['omar_27', 'omar.jardin', 'omar.14', 'omar.99']),
    );
    expect(await gateway.suggestPseudos('omar', 'jardin')).toEqual([
      'omar_27',
      'omar.jardin',
      'omar.14',
    ]);
    expect(calls[0]?.body).toEqual({ p_base: 'omar', p_word: 'jardin' });
  });

  it('saves the first name and the pseudo; a pseudo taken meanwhile is "pseudo-taken"', async () => {
    const { calls, gateway } = setup(() => json(400, { code: 'P0001', message: 'pseudo_taken' }));
    expect(await problemOf(gateway.save({ displayName: 'Omar', pseudo: 'omar' }))).toBe(
      'pseudo-taken',
    );
    expect(calls[0]?.body).toEqual({ p_display_name: 'Omar', p_pseudo: 'omar' });
  });

  it('a name the server refuses is "name-invalid"; no network is "offline"', async () => {
    const refused = setup(() => json(400, { code: 'P0001', message: 'name_too_long' }));
    expect(await problemOf(refused.gateway.save({ displayName: 'x', pseudo: 'omar' }))).toBe(
      'name-invalid',
    );
    const unreachable = setup(() => Promise.reject(new TypeError('Network request failed')));
    expect(await problemOf(unreachable.gateway.checkPseudo('omar'))).toBe('offline');
  });

  it('reads my profile, with or without a pseudo', async () => {
    const { gateway } = setup(() => json(200, [{ id: ME, display_name: 'Omar', pseudo: null }]));
    expect(await gateway.readMine()).toEqual({ displayName: 'Omar', pseudo: null });
    const none = setup(() => json(200, []));
    expect(await none.gateway.readMine()).toBeNull();
  });
});
