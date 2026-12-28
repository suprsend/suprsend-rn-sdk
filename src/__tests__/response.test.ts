import { decodeJwtPayload } from '../jwt';
import { toApiResponse, toPlainData } from '../response';

describe('toApiResponse', () => {
  test('no reply is a success', () => {
    expect(toApiResponse(null)).toEqual({ status: 'success' });
    expect(toApiResponse(undefined)).toEqual({ status: 'success' });
    expect(toApiResponse({})).toEqual({ status: 'success' });
  });

  test('a success reply', () => {
    expect(toApiResponse({ status: 'success', statusCode: 202 })).toEqual({
      status: 'success',
      statusCode: 202,
    });
    expect(toApiResponse({ status: 'SUCCESS' }).status).toBe('success');
  });

  test('an error reply', () => {
    expect(
      toApiResponse({
        status: 'error',
        statusCode: 400,
        errorType: 'VALIDATION_ERROR',
        errorMessage: 'bad input',
      })
    ).toEqual({
      status: 'error',
      statusCode: 400,
      error: { type: 'VALIDATION_ERROR', message: 'bad input' },
    });
  });

  test('an error reply without a reason still has an error object', () => {
    expect(toApiResponse({ status: 'error' })).toEqual({
      status: 'error',
      error: {},
    });
  });
});

describe('toPlainData', () => {
  test('keeps plain data, drops what JSON has no value for', () => {
    expect(
      toPlainData({
        a: 1,
        b: [true, null, 'x'],
        skip: undefined,
        fn: () => 1,
        when: new Date(0),
      })
    ).toEqual({ a: 1, b: [true, null, 'x'], when: '1970-01-01T00:00:00.000Z' });
  });

  test('returns undefined for a circular structure', () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;

    expect(toPlainData(circular)).toBeUndefined();
  });
});

describe('decodeJwtPayload', () => {
  const part = (json: unknown) =>
    Buffer.from(JSON.stringify(json)).toString('base64url');

  test('decodes the payload, including non-ASCII text', () => {
    const payload = { sub: 'u1', name: 'Zoë 😀', scope: { tenant_id: ['a'] } };

    expect(decodeJwtPayload(`${part({})}.${part(payload)}.sig`)).toEqual(
      payload
    );
  });

  test('gives an empty object for anything that is not a JWT', () => {
    expect(decodeJwtPayload('')).toEqual({});
    expect(decodeJwtPayload('a.b')).toEqual({});
    expect(decodeJwtPayload('a.!!!.c')).toEqual({});
    expect(decodeJwtPayload(`a.${part([1, 2])}.c`)).toEqual({});
    expect(decodeJwtPayload(`a.${part('text')}.c`)).toEqual({});
  });
});
