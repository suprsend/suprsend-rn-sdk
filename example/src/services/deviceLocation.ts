import Geolocation, {
  type GeolocationError,
  type GeolocationResponse,
} from '@react-native-community/geolocation';
import type { LocationPayload } from '@suprsend/react-native-sdk';
import { PermissionsAndroid, Platform } from 'react-native';

/** Why the device's location couldn't be read; `message` is shown to the user. */
export class DeviceLocationError extends Error {}

// A fix up to 2 minutes old is used as it is; a new one gets 15 s to arrive.
const MAX_AGE_MS = 2 * 60 * 1000;
const FIX_TIMEOUT_MS = 15 * 1000;

Geolocation.setRNConfiguration({
  // The permission is asked for in `requestPermission` below.
  skipPermissionRequests: true,
  authorizationLevel: 'whenInUse',
});

/**
 * Reads the device's location for the "Set location" button.
 *
 * The SuprSend SDK doesn't read the location or ask for the permission
 * itself. The app does both (here with @react-native-community/geolocation)
 * and passes the result to `SuprSend.user.setLocation`.
 *
 * Asks for the location permission if needed, then returns the current
 * location with the permission state and the precision the user granted.
 * Throws a `DeviceLocationError` when the location can't be read.
 */
export async function currentLocation(): Promise<LocationPayload> {
  const precision = await requestPermission();
  const position = await currentPosition();
  const location: LocationPayload = {
    lat: position.coords.latitude,
    lng: position.coords.longitude,
    accuracy_m: Math.max(position.coords.accuracy, 0),
    recorded_at: new Date(position.timestamp).toISOString(),
    // The permission asked for here covers the app while it is in use.
    permission: 'while_using',
  };
  if (precision !== undefined) {
    location.precision = precision;
  }
  return location;
}

// Resolves to the precision the user granted, in the words the OS uses for
// it, or `undefined` when it isn't known. Throws when the permission is denied.
async function requestPermission(): Promise<string | undefined> {
  if (Platform.OS === 'android') {
    const { ACCESS_FINE_LOCATION, ACCESS_COARSE_LOCATION } =
      PermissionsAndroid.PERMISSIONS;
    const result = await PermissionsAndroid.requestMultiple([
      ACCESS_FINE_LOCATION,
      ACCESS_COARSE_LOCATION,
    ]);
    if (result[ACCESS_FINE_LOCATION] === PermissionsAndroid.RESULTS.GRANTED) {
      return 'fine';
    }
    if (result[ACCESS_COARSE_LOCATION] === PermissionsAndroid.RESULTS.GRANTED) {
      return 'coarse';
    }
    throw new DeviceLocationError('Location permission denied');
  }

  // iOS shows its prompt the first time. The library doesn't report whether
  // the user granted precise or approximate location.
  await new Promise<void>((resolve, reject) => {
    Geolocation.requestAuthorization(resolve, (error) =>
      reject(toDeviceLocationError(error))
    );
  });
  return undefined;
}

function currentPosition(): Promise<GeolocationResponse> {
  return new Promise((resolve, reject) => {
    Geolocation.getCurrentPosition(
      resolve,
      (error) => reject(toDeviceLocationError(error)),
      {
        enableHighAccuracy: true,
        maximumAge: MAX_AGE_MS,
        timeout: FIX_TIMEOUT_MS,
      }
    );
  });
}

// GeolocationError codes: 1 permission denied, 2 position unavailable (the
// device's location is turned off, for example), 3 timeout.
function toDeviceLocationError(error: GeolocationError): DeviceLocationError {
  switch (error.code) {
    case 1:
      return new DeviceLocationError('Location permission denied');
    case 2:
      return new DeviceLocationError('Location is turned off or unavailable');
    default:
      return new DeviceLocationError('No location available yet');
  }
}
