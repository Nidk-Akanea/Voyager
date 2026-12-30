import { describe, expect, it } from 'vitest';

import { describeError, errorCode } from './describeError';

describe('describeError', () => {
  it('gives the message of an error', () => {
    expect(describeError(new Error('The server did not answer.'))).toBe('The server did not answer.');
  });

  it('gives the text of anything else that was thrown', () => {
    expect(describeError('plain text')).toBe('plain text');
    expect(describeError(42)).toBe('42');
  });
});

describe('errorCode', () => {
  it('gives the code of an error of the system, never its message', () => {
    expect(errorCode(Object.assign(new Error('EBUSY: C:\\Users\\someone'), { code: 'EBUSY' }))).toBe('EBUSY');
  });

  it.each([new Error('No code.'), { code: 42 }, null, undefined])('says so when there is none (%s)', (error) => {
    expect(errorCode(error)).toBe('unknown error');
  });
});
