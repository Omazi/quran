import { act, renderHook } from '@testing-library/react-native';

import { usePseudoField, type PseudoChecker } from '../use-pseudo-field';

function checker(taken: readonly string[] = ['omar']): PseudoChecker & {
  checkPseudo: jest.Mock;
  suggestPseudos: jest.Mock;
} {
  return {
    checkPseudo: jest.fn(async (p: string) => (taken.includes(p) ? 'taken' : 'available')),
    suggestPseudos: jest.fn(async (base: string) => [`${base}_27`, `${base}.jardin`, `${base}.41`]),
  };
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

async function setup(initial = '', server = checker()) {
  const hook = await renderHook(() =>
    usePseudoField({ checker: server, initial, suggestionWord: 'jardin' }),
  );
  const wait = (ms: number) =>
    act(async () => {
      jest.advanceTimersByTime(ms);
    });
  return { ...hook, server, wait };
}

describe('the pseudo field (states 17 to 21)', () => {
  it('checks the pseudo offered from the first name at once', async () => {
    const { result, server, wait } = await setup('omar.b');
    await wait(0);
    expect(server.checkPseudo).toHaveBeenCalledWith('omar.b');
    expect(result.current.status).toEqual({ kind: 'free' });
  });

  it('starts empty without a call when no pseudo could be offered', async () => {
    const { result, server } = await setup('');
    expect(result.current.status).toEqual({ kind: 'empty' });
    expect(server.checkPseudo).not.toHaveBeenCalled();
  });

  it('asks the server 400 ms after the last key only (state 18 meanwhile)', async () => {
    const { result, server, wait } = await setup('');
    await act(() => result.current.change('oma'));
    await act(() => result.current.change('omar.'));
    await act(() => result.current.change('omar.b'));
    expect(result.current.status).toEqual({ kind: 'checking' });
    await wait(399);
    expect(server.checkPseudo).not.toHaveBeenCalled();
    await wait(1);
    expect(server.checkPseudo).toHaveBeenCalledTimes(1);
    expect(server.checkPseudo).toHaveBeenCalledWith('omar.b');
    expect(result.current.status).toEqual({ kind: 'free' });
  });

  it('says a broken rule at once, without asking the server (states 20, 21)', async () => {
    const { result, server, wait } = await setup('');
    await act(() => result.current.change('omar-b'));
    expect(result.current.status).toEqual({
      kind: 'problem',
      problem: { kind: 'forbidden-character', character: '-' },
    });
    await act(() => result.current.change('om'));
    expect(result.current.status).toEqual({
      kind: 'problem',
      problem: { kind: 'too-short', missing: 1 },
    });
    await wait(1000);
    expect(server.checkPseudo).not.toHaveBeenCalled();
  });

  it('turns capitals into small letters and drops the @ typed in front', async () => {
    const { result } = await setup('');
    await act(() => result.current.change('@Omar'));
    expect(result.current.pseudo).toBe('omar');
  });

  it('a taken pseudo comes with three free ones; taking one makes it free (state 19)', async () => {
    const { result, server, wait } = await setup('');
    await act(() => result.current.change('omar'));
    await wait(400);
    expect(server.suggestPseudos).toHaveBeenCalledWith('omar', 'jardin');
    expect(result.current.status).toEqual({
      kind: 'taken',
      suggestions: ['omar_27', 'omar.jardin', 'omar.41'],
    });
    await act(() => result.current.choose('omar.jardin'));
    expect(result.current.pseudo).toBe('omar.jardin');
    expect(result.current.status).toEqual({ kind: 'free' });
  });

  it('a reserved name is "taken" without asking whether it is free', async () => {
    const { result, server, wait } = await setup('');
    await act(() => result.current.change('admin'));
    await wait(400);
    expect(server.checkPseudo).not.toHaveBeenCalled();
    expect(result.current.status.kind).toBe('taken');
  });

  it('drops an answer that comes after a newer key', async () => {
    let answerFirst: (value: 'available') => void = () => undefined;
    const server = checker();
    server.checkPseudo
      .mockImplementationOnce(() => new Promise((resolve) => (answerFirst = resolve)))
      .mockImplementationOnce(async () => 'taken');
    const { result, wait } = await setup('', server);
    await act(() => result.current.change('omar.b'));
    await wait(400);
    await act(() => result.current.change('omar'));
    await wait(400);
    await act(async () => answerFirst('available'));
    expect(result.current.status.kind).toBe('taken');
  });

  it('the server out of reach lets the person continue (the saving checks)', async () => {
    const server = checker();
    server.checkPseudo.mockRejectedValue(new Error('offline'));
    const { result, wait } = await setup('omar.b', server);
    await wait(0);
    expect(result.current.status).toEqual({ kind: 'check-failed' });
  });

  it('the saving said "taken": back to the suggestions', async () => {
    const { result, wait } = await setup('omar.b');
    await wait(0);
    await act(() => result.current.markTaken());
    await wait(0);
    expect(result.current.status).toEqual({
      kind: 'taken',
      suggestions: ['omar.b_27', 'omar.b.jardin', 'omar.b.41'],
    });
  });
});
