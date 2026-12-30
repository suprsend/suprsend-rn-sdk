# Preferences

Build a notification preference center in your React Native app: fetch, display and update which notifications a user receives, per category and per channel.

### Pre-Requisites

- Integration of the [React Native SDK](../README.md#integration-steps), with the user identified
- [Configure preference categories](https://docs.suprsend.com/docs/user-preferences#setting-up-preference-categories) on SuprSend dashboard

## Understanding preference structure

This is how a typical preference page will look like:

![Preference structure](https://mintcdn.com/suprsend/ysJyO3LOXwZ5L098/images/docs/full-pref-structure.png?fit=max&auto=format&n=ysJyO3LOXwZ5L098&q=85&s=46051ca09456c491a19ae6ddb0c45c4b)

Preference Page contains 2 sections:

1. Category-level preference settings (Sections)

   - [Sections](#11-sections)
   - [Categories](#12-categories-sections---sub-categories)
   - [Category Channel](#13-category-channels-sections---sub-categories---channels)

   ![Category level preferences](https://mintcdn.com/suprsend/ysJyO3LOXwZ5L098/images/docs/mobile-preferences-1.png?fit=max&auto=format&n=ysJyO3LOXwZ5L098&q=85&s=bafabe25e611cd63e3a3b3ccce751f92)

2. [Overall Channel-level preference](#2-overall-channel-preferences)

![Overall channel level preferences](https://mintcdn.com/suprsend/ysJyO3LOXwZ5L098/images/docs/mobile-preferences-2.png?fit=max&auto=format&n=ysJyO3LOXwZ5L098&q=85&s=fd37373b6f2f1d5ed5cd42500bc2e53d)

### Preferences data structure

The data has the same shape and field names as in the SuprSend web SDK (`@suprsend/web-sdk`). All types are exported from `@suprsend/react-native-sdk`.

```ts
interface PreferenceData {
  sections?: Section[] | null;
  channel_preferences?: ChannelPreference[] | null;
}

interface ChannelPreference {
  channel: string;
  is_restricted: boolean;
}

interface Section {
  name?: string | null;
  description?: string | null;
  subcategories?: Category[] | null;
}

interface Category {
  name: string;
  category: string;
  description?: string | null;
  preference: PreferenceOptions;
  is_editable: boolean;
  channels?: CategoryChannel[] | null;
  digest_schedule_options?: CategoryDigestSchedule[] | null;
  properties?: CategoryProperty[] | null;
}

interface CategoryChannel {
  channel: string;
  preference: PreferenceOptions;
  is_editable: boolean;
}

// Each is both a type and an object of its values.
const PreferenceOptions = { OPT_IN: 'opt_in', OPT_OUT: 'opt_out' };
const ChannelLevelPreferenceOptions = { ALL: 'all', REQUIRED: 'required' };
```

`PreferenceOptions.OPT_IN` and the string `'opt_in'` are interchangeable, in the data and in the update methods.

Example:

```json
{
  "sections": [
    {
      "name": null,
      "subcategories": [
        {
          "name": "Payment and History",
          "category": "payment-and-history",
          "description": "Send updates related to my payment history.",
          "preference": "opt_in",
          "is_editable": false,
          "channels": [
            { "channel": "androidpush", "preference": "opt_in", "is_editable": true },
            { "channel": "email", "preference": "opt_in", "is_editable": false }
          ]
        }
      ]
    },
    {
      "name": "Product Updates",
      "description": "Non-marketing notifications related to authentication, activity updates, reminders etc.",
      "subcategories": [
        {
          "name": "Newsletter",
          "category": "newsletter",
          "description": "Send updates on new feature in the product",
          "preference": "opt_in",
          "is_editable": true,
          "channels": [
            { "channel": "androidpush", "preference": "opt_in", "is_editable": true },
            { "channel": "email", "preference": "opt_out", "is_editable": false }
          ]
        }
      ]
    }
  ],
  "channel_preferences": [
    { "channel": "androidpush", "is_restricted": false },
    { "channel": "email", "is_restricted": true }
  ]
}
```

### 1.1 Sections

This contains the name, description, and subcategories. Loop through the sections list, and for every section item show the heading if there is a name and description, then loop through its subcategories list and show all subcategories under that section heading.

Subcategories can exist without sections as the section is an optional field. In that case, the section's name will not be available. For sections where the name is not present, you can directly show its subcategories list without showing Heading for the section in UI.

![Sections](https://mintcdn.com/suprsend/ysJyO3LOXwZ5L098/images/docs/mobile-sections.png?fit=max&auto=format&n=ysJyO3LOXwZ5L098&q=85&s=ed2462d6b94cea40d797de056896509a)

| Property      | Description                                               |
| :------------ | :-------------------------------------------------------- |
| name          | name of the section                                       |
| description   | description of the section                                |
| subcategories | data of all sub-categories to be shown inside the section |

### 1.2 Categories (sections -> sub-categories)

This is the place where the user sets their category-level preferences. While looping through the subcategories list, show the name and description of every subcategory item in the UI.

![Categories](https://mintcdn.com/suprsend/ysJyO3LOXwZ5L098/images/docs/mobile-category.png?fit=max&auto=format&n=ysJyO3LOXwZ5L098&q=85&s=286bb93a230fccaa45ab9d9f0acd5eb8)

| Property                | Description                                                                                                                                        |
| :---------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------- |
| category                | This key is the id of the category which is used while updating the preference.                                                                    |
| name                    | name of the category to be shown on the UI                                                                                                         |
| description             | description of the category to be shown on the UI                                                                                                  |
| preference              | This key indicates if the category's preference switch is on or off: **opt_in** when the switch is on and **opt_out** when the switch is off       |
| is_editable             | Indicates if the preference switch button is disabled or not. If its value is false then the preference setting for that category can't be edited |
| channels                | data of all category channels to be shown below the sub-category. Loop through it to show checkboxes under every subcategory item.                 |
| digest_schedule_options | The digest schedules the user can choose for this category; missing when the category has no digest. See [Digest schedules](#digest-schedules).    |
| properties              | Custom properties for this category, one entry per property; missing when there are none. See [Category properties](#category-properties).         |

### 1.3 Category channels (sections -> sub-categories -> channels)

This contains a list of channels, channel preference status and whether it's editable or not. While looping through the subcategory list, loop through every subcategory item's channels list and show a checkbox for every channel.

![Category channels](https://mintcdn.com/suprsend/ysJyO3LOXwZ5L098/images/docs/mobile-category-channels.png?fit=max&auto=format&n=ysJyO3LOXwZ5L098&q=85&s=489568f7581a820518898ee90300df01)

| Property    | Description                                                                                                                                  |
| :---------- | :------------------------------------------------------------------------------------------------------------------------------------------- |
| channel     | name of the channel to be shown on UI. The same key will be used as id of the channel while updating the preference.                         |
| preference  | This key indicates if the channel's preference switch is on or off: opt_in when the switch is on and opt_out when the switch is off          |
| is_editable | Indicates if the preference checkbox is disabled or not. If its value is false then the preference setting for that channel can't be edited |

### 2. Overall channel preferences

It's a list of all channel-level preferences. Loop through the list and for each item, show the UI as given in the below image.

![Overall channel preferences](https://mintcdn.com/suprsend/ysJyO3LOXwZ5L098/images/docs/mobile-preferences-2.png?fit=max&auto=format&n=ysJyO3LOXwZ5L098&q=85&s=fd37373b6f2f1d5ed5cd42500bc2e53d)

| Property      | Description                                                                                                                                                                                                                                                                                    |
| :------------ | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| channel       | name of the channel to be shown on UI. The same key will be used as id of the channel while updating the preference.                                                                                                                                                                           |
| is_restricted | This key indicates the restriction level of channel. If restricted, notification will only be sent in the category where this channel is added as mandatory in preference category settings. **True** means Required radio button is selected. **False** means All radio button is selected. |

### Digest schedules

When a category has a digest, `digest_schedule_options` lists the schedules the user can choose. The active one has `is_user_selected`; when the user hasn't chosen one, it's the one with `is_default`.

```ts
interface CategoryDigestSchedule {
  id: string; // pass it to updateDigestScheduleInCategory to choose this schedule
  label: string;
  frequency?: DigestFrequency | null; // instantly, minutely, hourly, daily, weekly, weekly_mo2fr, monthly
  interval?: number | null; // repeat interval in frequency units
  weekdays?: DigestScheduleField<WeekDay[]> | null;
  monthdays?: DigestScheduleField<MonthDay[]> | null;
  time?: DigestScheduleField<string> | null;
  dtstart?: DigestScheduleField<string> | null;
  is_default: boolean;
  is_user_selected: boolean;
}

// The field's default, the user's value (null when not set), and whether the user can change it.
interface DigestScheduleField<Value> {
  edit_policy?: EditPolicy | null; // 'locked' or 'editable'
  default_value?: Value | null;
  value?: Value | null;
}

interface MonthDay {
  pos: number; // 1-based position in the month; negative counts from the end
  day?: WeekDay[] | null;
}

// WeekDay values: 'su', 'mo', 'tu', 'we', 'th', 'fr', 'sa' (WeekDay.SUNDAY ... WeekDay.SATURDAY)
```

`digest_schedule_options` is always a list, on both platforms. On iOS the native SDK reports only the active digest schedule, so the list holds at most one entry there.

### Category properties

`properties` lists the custom properties configured on the category, with the user's value. Values are a string, a number or a list of strings.

```ts
interface CategoryProperty {
  key: string; // pass it to updatePropertiesInCategory
  value?: PropertyValue | null; // the user's value
  label: string;
  edit_policy?: EditPolicy | null;
  is_optional: boolean;
  is_overridden: boolean;
  value_type?: PropertyValueType | null; // integer, string, string_choice, list_choice, string_dynamic, list_dynamic
  dynamic_choices_key?: string | null;
  default_value?: PropertyValue | null;
  choices?: ChoiceItem[] | null; // label and value of each choice, for the choice types
}

type PropertyValue = string | number | string[];
```

`properties` is always a list, on both platforms. On iOS the native SDK reports at most one property per category.

## Integration

```ts
import SuprSend from '@suprsend/react-native-sdk';

const preferences = SuprSend.user.preferences;
```

Every method returns a `Promise` of an [`ApiResponse`](../README.md#api-response) with the usual `status`, `statusCode` and `error`, plus a typed `body` that is missing when the call failed.

### Get preferences data

Use this method to get preferences data and create the preferences UI by following the above sections. This method should be called first before any update preference methods.

```ts
getPreferences(args?: PreferenceArgs): Promise<PreferenceApiResponse>
```

```ts
const response = await preferences.getPreferences({ tenantId: 'tenant', locale: 'es' });
if (response.status === 'success') {
  const data = response.body; // PreferenceData
  // render the preference page from data
} else {
  console.log(response.error?.type, response.error?.message);
}
```

| Argument (optional)  | Description                                                                                                                                                                                                                                                                                                                                                                                                         |
| :------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `tenantId`           | Tenant identifier for loading per-tenant preferences. Defaults to the active tenant set in [identify](../README.md#step-2-authenticate-user) or [changeTenant](../README.md#change-active-tenant). Passing it explicitly overrides the active tenant for that call.                                                                                                                                                 |
| `showOptOutChannels` | Whether to include channels the user has opted out of. Defaults to `true`.                                                                                                                                                                                                                                                                                                                                          |
| `tags`               | Filter categories by tags. Used to filter preference categories based on user's roles, department or teams (see [Tags](https://docs.suprsend.com/docs/notification-category#tags)). Pass a string, or an object which is sent as JSON.                                                                                                                                                                              |
| `locale`             | Locale code (for example, `es`, `fr`, `de`, `es-AR`) to fetch preference translations in user's locale. When provided, category names and descriptions will be returned in the specified locale. If a translation is missing for the requested locale, the system automatically falls back in this order: `locale-region` (for example, `es-AR`) → `locale` (for example, `es`) → `en` (English - always available). |

The arguments are saved, and later update calls reuse them. The data is kept in the native SDK too: the update methods below change it and return it.

If you are passing `tenantId` in preference methods, make sure it matches `scope.tenant_id` passed while creating [userToken](https://docs.suprsend.com/docs/client-authentication#enhanced-security-mode-with-signed-user-token) else an error is returned due to scope mismatching.

**Returns:** `Promise<PreferenceApiResponse>`, whose `body` is the `PreferenceData`

### Update category preference

This is the category-level switch: it opts the user in or out of a whole category. Call it when the user toggles the category's switch. Show the switch as on when the category's `preference` is `opt_in`, and disable it when `is_editable` is false.

```ts
updateCategoryPreference(
  category: string,
  preference: PreferenceOptions,
  args?: PreferenceArgs
): Promise<PreferenceApiResponse>
```

```tsx
<Switch
  value={category.preference === PreferenceOptions.OPT_IN}
  disabled={!category.is_editable}
  onValueChange={async (on) => {
    const response = await preferences.updateCategoryPreference(
      category.category,
      on ? PreferenceOptions.OPT_IN : PreferenceOptions.OPT_OUT
    );
    if (response.status === 'success') {
      setData(response.body);
    }
  }}
/>
```

**Returns:** `Promise<PreferenceApiResponse>` with the updated local data

### Update channel preference in category

Calling this method will opt-in/opt-out users from that category-level channel. When the category's channel checkbox is editable and the user clicks on the checkbox you can call this method. Opting in to a channel also opts in its category.

```ts
updateChannelPreferenceInCategory(
  channel: string,
  preference: PreferenceOptions,
  category: string,
  args?: PreferenceArgs
): Promise<PreferenceApiResponse>
```

```ts
const response = await preferences.updateChannelPreferenceInCategory(
  'email',
  PreferenceOptions.OPT_IN,
  'newsletter'
);
```

**Returns:** `Promise<PreferenceApiResponse>` with the updated local data

![Update channel preference in category](https://mintcdn.com/suprsend/ysJyO3LOXwZ5L098/images/docs/mobile-update-channel-preference-in-category.png?fit=max&auto=format&n=ysJyO3LOXwZ5L098&q=85&s=29a092367c0a467a152bc6fd6bb0421e)

### Update overall channel preference

This method updates the channel-level preference of the user: `all` allows every notification on the channel, `required` allows only the ones in categories where the channel is mandatory.

```ts
updateOverallChannelPreference(
  channel: string,
  preference: ChannelLevelPreferenceOptions,
  args?: PreferenceArgs
): Promise<PreferenceApiResponse>
```

```ts
const response = await preferences.updateOverallChannelPreference(
  'email',
  ChannelLevelPreferenceOptions.REQUIRED
);
```

**Returns:** `Promise<PreferenceApiResponse>` with the updated local data

![Update overall channel preference](https://mintcdn.com/suprsend/ysJyO3LOXwZ5L098/images/docs/mobile-overall-update-channels.png?fit=max&auto=format&n=ysJyO3LOXwZ5L098&q=85&s=43fae7ed01bbb0ddde7ca1ae7fe425f4)

#### How these three updates work

They are optimistic: the method changes the loaded data at once and returns it, so update the UI with the returned `body`. The request is sent about 1 second later in the background, and only the last change to the same category, or the same overall channel, is sent. The server's result arrives through the [event listeners](#event-listeners).

They return a `VALIDATION_ERROR` and change nothing when:

| Case                                                 | `error.message`                                       |
| :--------------------------------------------------- | :---------------------------------------------------- |
| `getPreferences` hasn't succeeded yet                | "Call getPreferences method before performing action" |
| The category isn't in the data                       | "Category not found"                                  |
| The category isn't editable                          | "Category preference is not editable"                 |
| The channel isn't in the category                    | "Category's channel not found"                        |
| The channel isn't editable                           | "Channel preference is not editable"                  |
| The channel isn't in the overall channel preferences | "Channel data not found"                              |

### Update digest schedule in category

Changes how often the user receives a digest for a category. Pass the `id` of one of the category's `digest_schedule_options` and only the fields you want to change; a field can be changed when its `edit_policy` is `editable`. Unlike the preference toggles above, this call is not debounced: the request is sent immediately and the method waits for it. On success the returned response's `body` is the server's updated `Category`. That category is also merged into the loaded data, and `preferences_updated` fires with the full data. On failure the returned response carries the error and `preferences_error` fires.

```ts
updateDigestScheduleInCategory(
  category: string,
  digestSchedule: UpdateCategoryDigestSchedulePayload,
  args?: PreferenceArgs
): Promise<CategoryApiResponse>
```

```ts
const response = await preferences.updateDigestScheduleInCategory('newsletter', {
  id: 'schedule_id',
  time: '09:00',
  weekdays: [WeekDay.MONDAY, WeekDay.FRIDAY],
});
```

`UpdateCategoryDigestSchedulePayload` takes `id` and the optional `time`, `dtstart`, `weekdays` and `monthdays`; fields left out are unchanged.

**Returns:** `Promise<CategoryApiResponse>`, whose `body` is the `Category`

### Update properties in category

Sets the user's value for a custom property on a category. Take `key`, `value_type` and `choices` from the category's `properties`. Values are a string, a number or a list of strings; any other value returns a `VALIDATION_ERROR`. Like the digest schedule call, this is sent immediately, not debounced.

```ts
updatePropertiesInCategory(
  category: string,
  properties: UpdateCategoryPropertyPayload[],
  args?: PreferenceArgs
): Promise<CategoryApiResponse>
```

```ts
const response = await preferences.updatePropertiesInCategory('newsletter', [
  { key: 'region', value: 'us' },
]);
```

**Returns:** `Promise<CategoryApiResponse>`, whose `body` is the `Category`

### Event listeners

The three preference toggles are optimistic updates. The actual API call happens in the background with a 1 second debounce, so the SDK provides event listeners to get the updated preference data based on the API call's status. Listen to these events and update the UI accordingly.

`on` returns a subscription. Listeners are not removed automatically, so call `remove()` when the screen goes away. Events are not replayed to listeners registered later.

```ts
useEffect(() => {
  const updated = SuprSend.emitter.on('preferences_updated', (response) => {
    // update your state so that the UI shows the latest data
    setData(response.body);
  });
  const failed = SuprSend.emitter.on('preferences_error', (response) => {
    // show an error toast to the user
    showError(response.error?.message);
  });
  return () => {
    updated.remove();
    failed.remove();
  };
}, []);
```

| Event                 | Payload                                                                      |
| :-------------------- | :--------------------------------------------------------------------------- |
| `preferences_updated` | A `PreferenceApiResponse` whose `body` is the full, current data             |
| `preferences_error`   | A `PreferenceApiResponse` whose `error` says why the update failed           |

`SuprSend.emitter.off(event, handler)` also removes a handler; without a handler it removes every handler of that event.

### Other read methods

These don't change the loaded data.

```ts
// A page of categories.
const page = await preferences.getCategories({ limit: 20, offset: 0 });
const categories = page.body?.results; // Category[]

// One category.
const category = (await preferences.getCategory('newsletter')).body;

// Overall channel preferences only. Of the arguments, only tenantId is used.
const channels = (await preferences.getOverallChannelPreferences()).body?.channel_preferences;
```

`getCategories` takes the same arguments as `getPreferences`, plus `limit` and `offset`. `page.body?.meta` has the total `count`.

### Tenants and logout

- Updates go to the tenant the preferences were loaded for, even after `changeTenant`. Call `getPreferences` again after `changeTenant` to load and edit the new tenant's preferences.
- Logging out with `SuprSend.reset()` clears the loaded preferences and drops any update that hasn't been sent yet.
