import NativeSuprSend from '../NativeSuprSendReactNative';
import SuprSend from '../index';

jest.mock('../NativeSuprSendReactNative', () => ({
  __esModule: true,
  default: {
    invoke: jest.fn(async () => ({ status: 'success' })),
    addListener: jest.fn(),
    removeListeners: jest.fn(),
  },
}));

const invoke = NativeSuprSend!.invoke as jest.Mock;

// This file never calls SuprSend.configure before the last test.
describe('before SuprSend.configure', () => {
  test('methods return a validation error without calling native', async () => {
    const responses = await Promise.all([
      SuprSend.identify('u1'),
      SuprSend.track('viewed'),
      SuprSend.reset(),
      SuprSend.changeTenant('acme'),
      SuprSend.user.set('name', 'Jane'),
      SuprSend.user.addEmail('a@b.co'),
      SuprSend.user.preferences.getPreferences(),
      SuprSend.user.preferences.updateCategoryPreference('c', 'opt_in'),
    ]);

    for (const response of responses) {
      expect(response).toEqual({
        status: 'error',
        error: {
          type: 'VALIDATION_ERROR',
          message: expect.stringContaining('SuprSend.configure'),
        },
      });
    }
    expect(invoke).not.toHaveBeenCalled();
  });

  test('isIdentified and getDistinctId still ask native', async () => {
    expect(await SuprSend.isIdentified()).toBe(false);
    expect(await SuprSend.getDistinctId()).toBeNull();
  });

  test('they work once configure has been called', async () => {
    SuprSend.configure('pk');

    expect(await SuprSend.track('viewed')).toEqual({ status: 'success' });
  });
});
