# Events and User methods

Track events and update the user's profile (channels, properties, language, timezone and location) from your React Native app.

Call [`SuprSend.identify`](../README.md#step-2-authenticate-user) first and wait for it to finish. Before that, these methods return a `VALIDATION_ERROR` with the message "User isn't authenticated. Call identify method before performing any action", and send nothing.

Every method below returns a `Promise<ApiResponse>`. See [API Response](../README.md#api-response) for how to read it.

## Trigger Events

Send an event from the app to SuprSend with `track`. Use it to trigger [event-based workflows](https://docs.suprsend.com/docs/trigger-workflow#event-based-trigger).

```ts
// syntax
SuprSend.track(event: string, properties?: object, options?: { tenantId?: string });

// example
await SuprSend.track('product_viewed');
await SuprSend.track('product_viewed', { product_id: 'p-42', price: 499 });

// Attribute one event to a tenant without changing the active tenant.
await SuprSend.track('invoice_paid', { amount: 120 }, { tenantId: 'acme' });
```

| Properties       | Description                                                                                                                                                                                                                                         |
| :--------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| event\*          | Name of the event. Must not be blank.                                                                                                                                                                                                               |
| properties       | Properties of the event, used in the workflow it triggers. Keys starting with `$` or `ss_` are reserved for SuprSend and are ignored.                                                                                                               |
| options.tenantId | Needed only when your workspace has multiple tenants/brands. Attributes this one event to that tenant. Defaults to the active tenant set in `identify` or [`changeTenant`](../README.md#change-active-tenant). It doesn't change the active tenant. |

If you pass a `tenantId` (here, in `identify` or in `changeTenant`) and use a [userToken](https://docs.suprsend.com/docs/client-authentication#enhanced-security-mode-with-signed-user-token), the tenant must be in the token's `scope.tenant_id`. Otherwise the call fails with a scoping error.

## Update User Profile

All of these methods are on `SuprSend.user`.

### Update user channels

We recommend setting user channels from your backend with SuprSend's backend SDKs. Use these methods when the app is the only place that knows the value.

```ts
const user = SuprSend.user;

await user.addEmail('user@example.com');
await user.removeEmail('user@example.com');

// Mobile numbers are in E.164 format: https://www.twilio.com/docs/glossary/what-e164
await user.addSMS('+15555550100');
await user.removeSMS('+15555550100');

await user.addWhatsapp('+15555550100');
await user.removeWhatsapp('+15555550100');
```

#### Slack and Microsoft Teams

These take an object that describes the channel. Pass the same object to the `remove` method to remove it.

```ts
// Slack: a user, by email and bot token
await SuprSend.user.addSlack({
  email: 'user@example.com',
  access_token: 'xoxb-XXXXXXXX',
});

// Slack: an incoming webhook
await SuprSend.user.addSlack({
  incoming_webhook: { url: 'https://hooks.slack.com/services/TXXXX/BXXXX/XXXXXXX' },
});

// Microsoft Teams: a conversation
await SuprSend.user.addMSTeams({
  tenant_id: 'XXXXXXX',
  service_url: 'https://smba.trafficmanager.net/XXXXXXXXXX',
  conversation_id: 'XXXXXXXXXXXX',
});

// Microsoft Teams: an incoming webhook
await SuprSend.user.addMSTeams({
  incoming_webhook: { url: 'https://XXXXX.webhook.office.com/webhookb2/XXXXXXXXXX' },
});

await SuprSend.user.removeSlack({ email: 'user@example.com', access_token: 'xoxb-XXXXXXXX' });
```

#### Push tokens

Most apps don't need these two methods, because the device's own token is handled for you:

- **Android:** the SDK fetches this device's FCM token and attaches it to the user at `SuprSend.identify`.
- **iOS:** your `AppDelegate` passes the APNs token to the native SDK, as described in the [iOS push setup](IOS_PUSH_SETUP.md).
- **Both:** `SuprSend.reset()` removes this device's token from the user, unless you pass `{ unsubscribePush: false }`.

Use them only for a token you manage yourself:

```ts
// The token is an APNs token on iOS and an FCM token on Android.
await SuprSend.user.addPush(token);
await SuprSend.user.removePush(token);
```

### Update user properties

`set`, `setOnce`, `increment`, `append` and `remove` each have two forms: one key with its value, or an object of several properties.

```ts
await SuprSend.user.set('name', 'John Doe'); // key, value
await SuprSend.user.set({ name: 'John Doe', designation: 'manager' }); // object
```

Values can be a string, a number, a boolean, or an array or object of these.

#### Set Timezone

Sets the user's timezone. The value is an [IANA timezone name](https://timeapi.io/documentation/iana-timezones).

```ts
await SuprSend.user.setTimezone('America/Bogota');
```

#### Set Language

Sets the user's preferred language. The value is an [ISO 639-1 code](https://gist.github.com/jrnk/8eb57b065ea0b098d571).

```ts
await SuprSend.user.setPreferredLanguage('en');
```

#### Set

Sets one or more user properties. A property that already exists gets the new value.

```ts
await SuprSend.user.set('name', 'John Doe');
await SuprSend.user.set({ name: 'John Doe', designation: 'manager' });
```

#### SetOnce

Like `set`, but only for properties that aren't set yet. Existing values are kept.

```ts
await SuprSend.user.setOnce('DOB', '1991-10-02');
await SuprSend.user.setOnce({ first_login: '2021-11-02', DOB: '1991-10-02' });
```

#### Increment

Adds a number to a numeric user property. If the user doesn't have the property yet, the number is added to zero. Pass a negative number to decrement.

```ts
await SuprSend.user.increment('login_count', 1);
await SuprSend.user.increment({ login_count: 1, order_count: 1 });
await SuprSend.user.increment('wallet_balance', -2.5);
```

#### Append

Adds a value to a list property.

```ts
await SuprSend.user.append('wishlist', 'iphone12');
await SuprSend.user.append({ wishlist: 'iphone12', cart: 'Apple airpods' });
```

#### Remove

Removes a value from a list property.

```ts
await SuprSend.user.remove('wishlist', 'iphone12');
await SuprSend.user.remove({ wishlist: 'iphone12', cart: 'Apple airpods' });
```

#### Unset

Deletes one or more user properties.

```ts
await SuprSend.user.unset('wishlist');
await SuprSend.user.unset(['wishlist', 'cart']);
```

> **Note**
>
> - Keys starting with `$` or `ss_` are reserved for SuprSend and are ignored.
> - When the arguments don't fit either form, the property methods return a `VALIDATION_ERROR` right away, without sending a request. For example: a key without a value, an object together with a value, or a value that isn't a number in `increment`.

### Set location

Sends the user's location to SuprSend. The location is recorded against the active tenant set in `identify` or [changeTenant](../README.md#change-active-tenant), or against the `default` tenant if none is set.

The SDK doesn't read the device's location or ask for the location permission. Get both from the location library your app uses and pass them in.

```ts
// syntax
await SuprSend.user.setLocation({
  lat: number,
  lng: number,
  accuracy_m: number,
  recorded_at?: string,
  permission?: LocationPermission,
  precision?: string,
});

// example
await SuprSend.user.setLocation({
  lat: 12.9716,
  lng: 77.5946,
  accuracy_m: 20,
  recorded_at: new Date().toISOString(),
  permission: 'while_using',
  precision: 'fine',
});
```

| Properties   | Description                                                                                                                                                                                                        |
| :----------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| lat\*        | Latitude, between -90 and 90.                                                                                                                                                                                      |
| lng\*        | Longitude, between -180 and 180.                                                                                                                                                                                   |
| accuracy_m\* | Accuracy radius in meters, 0 or more. Locations less accurate than 500 meters are accepted but dropped by SuprSend.                                                                                               |
| recorded_at  | When the location was captured, as an ISO 8601 string. Defaults to the time of the call.                                                                                                                           |
| permission   | The app's location permission state: `always`, `while_using`, `granted`, `denied`, `restricted`, `prompt` or `unknown`. Left out of the request when not passed.                                                    |
| precision    | The location precision the user granted, as the OS reports it: `fine` or `coarse` on Android, `fullAccuracy` or `reducedAccuracy` on iOS. Sent as passed, with no checks. Left out of the request when not passed. |

A `lat`, `lng` or `accuracy_m` that is missing or out of range returns a `VALIDATION_ERROR` and nothing is sent.

> **Warning**
>
> If you use a `userToken`, the active tenant must be in the token's `scope.tenant_id`. Otherwise the request fails with a scope mismatch error.

## Order of calls

Calls you don't `await` run in parallel, so a call made later can finish first. When the order matters, wait for the earlier call:

- `identify` before any call that needs the user.
- `reset` before identifying the next user.
- `set` before `unset` of the same key.

```ts
await SuprSend.identify('user-1', { userToken: jwt });
await SuprSend.track('viewed_home'); // sent after identify has finished
```
