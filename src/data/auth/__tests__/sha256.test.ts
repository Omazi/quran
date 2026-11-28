import { newNonce, sha256Hex } from '../sha256';

describe('sha256Hex (FIPS 180-4 test vectors)', () => {
  it.each([
    ['', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'],
    ['abc', 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'],
    [
      'abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq',
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
    ],
  ])('hashes %j', (text, hex) => {
    expect(sha256Hex(text)).toBe(hex);
  });

  it('hashes a message longer than one block, and UTF-8 text', () => {
    expect(sha256Hex('a'.repeat(1000))).toBe(
      '41edece42d63e8d9bf515a9ba6932e1c20cbc9f5a5d134645adb5db1b9737ea3',
    );
    expect(sha256Hex('جنتك')).toHaveLength(64);
  });
});

describe('newNonce', () => {
  it('is 64 hexadecimal characters from 32 random bytes', () => {
    const nonce = newNonce((bytes) => bytes.fill(0xab));
    expect(nonce).toBe('ab'.repeat(32));
  });

  it('differs between two sign-ins', () => {
    expect(newNonce()).not.toBe(newNonce());
  });
});
