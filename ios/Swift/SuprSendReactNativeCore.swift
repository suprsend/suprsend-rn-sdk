import Foundation
import SuprSendSwift

// Needs SuprSendSwift 2.2.1+. Swift Package Manager (Package.swift) resolves it by itself; with CocoaPods the app's
// Podfile supplies it from the GitHub tag (see the podspec).

/// The module's logic. The React Native module (`ios/ObjC/SuprSendReactNative.mm`) forwards every call from
/// JavaScript to `invoke`, and sets `eventSink` to deliver events back.
///
/// This file doesn't import React, so with Swift Package Manager it builds as a Swift-only target. The Objective-C
/// module declares the three `@objc` members below by hand: change them in both places.
@objc(SuprSendReactNativeCore)
public final class SuprSendReactNativeCore: NSObject, @unchecked Sendable {
  @objc public static let shared = SuprSendReactNativeCore()

  /// Sends an event to JavaScript. Returns `false` when nothing is listening. Set by the React Native module.
  @objc public var eventSink: ((String, [String: Any]) -> Bool)?

  private static let preferencesEvent = "SuprSendPreferencesEvent"
  private static let refreshUserTokenEvent = "SuprSendRefreshUserToken"

  // Max time to wait for the JavaScript refreshUserToken callback to return a token (same as Android).
  private static let refreshTokenTimeout: TimeInterval = 30

  private var emitterListeners: [Emitter.Listener] = []

  // Requests for a new user token that JavaScript hasn't answered yet. Used on the main queue only.
  private var pendingTokenRequests: [String: OneShotReply] = [:]

  private override init() {
    super.init()
    listenForPreferenceEvents()
  }

  /// Runs one SDK method. Call it on the main queue; `completion` is called on the main queue, exactly once.
  @objc(invokeMethod:arguments:completion:)
  public func invoke(
    _ method: String, arguments args: [String: Any], completion: @escaping ([String: Any]) -> Void
  ) {
    let result = CallReply(completion)
    let client = SuprSendClient.shared
    let user = client.user

    switch method {

    case "configure":
      let publicKey = args["publicKey"] as? String ?? ""
      let host = args["host"] as? String
      let appName = args["appName"] as? String
      let appVersion = args["appVersion"] as? String
      let appInfo = (appName != nil || appVersion != nil)
        ? AppInfo(name: appName, version: appVersion) : nil
      // Report this as the React Native SDK (not the native Swift SDK) in the user-agent.
      let clientUserAgent = ClientUserAgentConfig(
        sdk: args["sdkName"] as? String,
        sdkVersion: args["sdkVersion"] as? String,
        lang: "react-native",
        langVersion: args["langVersion"] as? String ?? "disabled")
      let options = Options(
        host: host, appInfo: appInfo, clientUserAgent: clientUserAgent)
      client.configure(publicKey: publicKey, options: options)
      result.send([:])

    case "identify":
      let distinctID = args["distinctId"] as? String ?? ""
      let userToken = args["userToken"] as? String
      let tenantId = args["tenantId"] as? String
      let hasRefresh = args["hasRefreshUserToken"] as? Bool ?? false
      let options: AuthenticateOptions? = hasRefresh
        ? AuthenticateOptions(refreshUserToken: { oldUserToken, _ in
            await self.requestRefreshedToken(oldUserToken)
          })
        : nil
      Task {
        let r = await client.identify(distinctID: distinctID, userToken: userToken, tenantId: tenantId, options: options)
        self.reply(result, r)
      }

    case "refreshUserTokenResult":
      if let requestId = args["requestId"] as? String {
        finishTokenRequest(requestId, args["token"] as? String)
      }
      result.send([:])

    case "changeTenant":
      // A null tenant from JavaScript arrives as NSNull, so as "": "clear the tenant".
      let tenantId = args["tenantId"] as? String ?? ""
      let action = args["pushTokenAction"] as? String ?? "none"
      let pushTokenAction: PushTokenAction = action == "copy" ? .copy : (action == "move" ? .move : .none)
      Task {
        // SuprSendSwift 2.2.0+ clears the tenant for "".
        self.reply(result, await client.changeTenant(tenantId: tenantId, pushTokenAction: pushTokenAction))
      }

    case "isIdentified":
      let check = args["checkUserToken"] as? Bool ?? false
      result.send(["value": client.isIdentified(checkUserToken: check)])

    case "getDistinctId":
      if let distinctID = client.distinctID {
        result.send(["value": distinctID])
      } else {
        result.send([:])
      }

    case "reset":
      let unsubscribePush = args["unsubscribePush"] as? Bool ?? true
      Task {
        let r = await client.reset(options: ResetOption(unsubscribePush: unsubscribePush))
        self.reply(result, r)
      }

    case "track":
      let event = args["event"] as? String ?? ""
      let properties = self.eventProperty(args["properties"] as? [String: Any])
      let tenantId = args["tenantId"] as? String
      Task {
        let r = await client.track(event: event, properties: properties, tenantId: tenantId)
        self.reply(result, r)
      }

    case "enableLogging":
      client.enableLogging()
      result.send([:])

    case "set":
      Task { self.reply(result, await user.set(properties: self.requireProps(args))) }
    case "setOnce":
      Task { self.reply(result, await user.setOnce(properties: self.requireProps(args))) }
    case "increment":
      // SuprSendSwift 2.2.0+ takes any number and sends it at full precision.
      Task { self.reply(result, await user.increment(properties: self.doubleProps(args))) }
    case "append":
      Task { self.reply(result, await user.append(properties: self.requireProps(args))) }
    case "remove":
      Task { self.reply(result, await user.remove(properties: self.requireProps(args))) }
    case "unset":
      let keys = args["keys"] as? [String] ?? []
      Task { self.reply(result, await user.unset(keys: keys)) }

    case "addEmail":
      Task { self.reply(result, await user.addEmail(self.value(args))) }
    case "removeEmail":
      Task { self.reply(result, await user.removeEmail(self.value(args))) }
    case "addSms":
      Task { self.reply(result, await user.addSMS(self.value(args))) }
    case "removeSms":
      Task { self.reply(result, await user.removeSMS(self.value(args))) }
    case "addWhatsapp":
      Task { self.reply(result, await user.addWhatsapp(self.value(args))) }
    case "removeWhatsapp":
      Task { self.reply(result, await user.removeWhatsapp(self.value(args))) }
    case "addSlack":
      Task { self.reply(result, await user.addSlack(self.encodableMap(args))) }
    case "removeSlack":
      Task { self.reply(result, await user.removeSlack(self.encodableMap(args))) }
    case "addMSTeams":
      Task { self.reply(result, await user.addMSTeams(self.encodableMap(args))) }
    case "removeMSTeams":
      Task { self.reply(result, await user.removeMSTeams(self.encodableMap(args))) }
    case "setPreferredLanguage":
      Task { self.reply(result, await user.setPreferredLanguage(self.value(args))) }
    case "setTimezone":
      Task { self.reply(result, await user.setTimezone(self.value(args))) }

    // Android-only: no-op on iOS.
    case "setAndroidFcmPush", "removeAndroidFcmPush":
      result.send(["status": "success"])

    case "addiOSPush":
      let token = args["token"] as? String ?? ""
      Task { self.reply(result, await user.addiOSPush(token)) }
    case "removeiOSPush":
      let token = args["token"] as? String ?? ""
      Task { self.reply(result, await user.removeiOSPush(token)) }

    case "setLocation":
      // A missing number becomes NaN, which the native SDK rejects with a validation error.
      let lat = (args["lat"] as? NSNumber)?.doubleValue ?? .nan
      let lng = (args["lng"] as? NSNumber)?.doubleValue ?? .nan
      let accuracyMeters = (args["accuracyMeters"] as? NSNumber)?.doubleValue ?? .nan
      // Epoch milliseconds from JavaScript; without it the time of this call is sent.
      let recordedAt = (args["recordedAt"] as? NSNumber).map { Date(timeIntervalSince1970: $0.doubleValue / 1000) } ?? Date()
      let permission = self.locationPermission(args["permission"] as? String)
      let precision = args["precision"] as? String
      Task {
        self.reply(result, await user.setLocation(
          lat: lat, lng: lng, accuracyMeters: accuracyMeters,
          recordedAt: recordedAt, permission: permission, precision: precision))
      }

    case "getPreferences",
         "getCategories",
         "getCategory",
         "getOverallChannelPreferences",
         "updateCategoryPreference",
         "updateChannelPreferenceInCategory",
         "updateOverallChannelPreference",
         "updateDigestScheduleInCategory",
         "updatePropertiesInCategory":
      self.handlePreferences(method, args, result)

    default:
      result.send([
        "status": "error", "errorType": "UNSUPPORTED_ACTION", "errorMessage": "Unknown method: \(method)",
      ])
    }
  }

  // Bridges the native refreshUserToken callback to JavaScript, which answers with `refreshUserTokenResult`.
  // Returns nil when JavaScript isn't listening, fails, returns a blank token or doesn't answer within
  // refreshTokenTimeout, so requests waiting on the token go out with the current one instead of hanging
  // (as on Android).
  private func requestRefreshedToken(_ oldUserToken: String) async -> String? {
    await withCheckedContinuation { continuation in
      let reply = OneShotReply(continuation)
      let requestId = UUID().uuidString
      DispatchQueue.main.async {
        self.pendingTokenRequests[requestId] = reply
        DispatchQueue.main.asyncAfter(deadline: .now() + Self.refreshTokenTimeout) {
          self.finishTokenRequest(requestId, nil)
        }
        let sent = self.eventSink?(
          Self.refreshUserTokenEvent, ["requestId": requestId, "oldUserToken": oldUserToken]) ?? false
        if !sent { self.finishTokenRequest(requestId, nil) }
      }
    }
  }

  // Main queue only.
  private func finishTokenRequest(_ requestId: String, _ token: String?) {
    guard let reply = pendingTokenRequests.removeValue(forKey: requestId) else { return }
    let isBlank = token?.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ?? true
    reply.finish(isBlank ? nil : token)
  }

  private func value(_ args: [String: Any]) -> String {
    return args["value"] as? String ?? ""
  }

  private func encodableMap(_ args: [String: Any]) -> Encodable {
    return AnyEncodableValue(args["value"] as? [String: Any] ?? [:])
  }

  private func requireProps(_ args: [String: Any]) -> [String: Encodable] {
    return eventProperty(args["properties"] as? [String: Any]) ?? [:]
  }

  private func eventProperty(_ map: [String: Any]?) -> [String: Encodable]? {
    guard let map = map else { return nil }
    var out: [String: Encodable] = [:]
    for (key, val) in map { out[key] = AnyEncodableValue(val) }
    return out
  }

  // Every JavaScript number is a double.
  private func doubleProps(_ args: [String: Any]) -> [String: Double] {
    var out: [String: Double] = [:]
    if let map = args["properties"] as? [String: Any] {
      for (key, val) in map {
        if let number = val as? NSNumber { out[key] = number.doubleValue }
      }
    }
    return out
  }

  private func locationPermission(_ name: String?) -> LocationPermission? {
    switch name {
    case "always": return .always
    case "while_using": return .whileUsing
    case "granted": return .granted
    case "denied": return .denied
    case "restricted": return .restricted
    case "prompt": return .prompt
    case "unknown": return .unknown
    default: return nil
    }
  }

  private func reply(_ result: CallReply, _ response: APIResponse) {
    result.send(responseDict(response.status, response.statusCode, response.error))
  }

  private func responseDict(
    _ status: ResponseStatus, _ statusCode: StatusCode?, _ error: ResponseError?
  ) -> [String: Any] {
    var dict: [String: Any] = ["status": status.rawValue]
    if let code = statusCode { dict["statusCode"] = code }
    if let type = error?.type?.rawValue { dict["errorType"] = type }
    if let message = error?.message { dict["errorMessage"] = message }
    return dict
  }
}

// Preferences.
extension SuprSendReactNativeCore {
  private func listenForPreferenceEvents() {
    let emitter = SuprSendClient.shared.emitter
    emitterListeners.append(emitter.on(.preferencesUpdated) { [weak self] response in
      self?.sendPreferenceEvent("preferences_updated", response)
    })
    emitterListeners.append(emitter.on(.preferencesError) { [weak self] response in
      self?.sendPreferenceEvent("preferences_error", response)
    })
  }

  private func sendPreferenceEvent(_ event: String, _ response: PreferenceAPIResponse?) {
    guard let response else { return }
    let dict = bodyDict(response)
    DispatchQueue.main.async {
      _ = self.eventSink?(Self.preferencesEvent, ["event": event, "response": dict])
    }
  }

  private func handlePreferences(_ method: String, _ args: [String: Any], _ result: CallReply) {
    let preferences = SuprSendClient.shared.user.preferences
    let category = args["category"] as? String ?? ""
    let channelName = args["channel"] as? String ?? ""
    let prefArgs = preferenceArgs(args["args"])
    let preference = args["preference"] as? String ?? ""

    switch method {
    case "getPreferences":
      Task { self.replyBody(result, await preferences.getPreferences(args: prefArgs)) }
    case "getCategories":
      let pageArgs = self.categoryArgs(args["args"])
      Task { self.replyBody(result, await preferences.getCategories(args: pageArgs)) }
    case "getCategory":
      Task { self.replyBody(result, await preferences.getCategory(category: category, args: prefArgs)) }
    case "getOverallChannelPreferences":
      Task { self.replyBody(result, await preferences.getOverallChannelPreferences(args: prefArgs)) }

    // Optimistic updates: return the updated local data now; the server's reply arrives as a preference event.
    case "updateCategoryPreference":
      guard let option = PreferenceOptions(rawValue: preference) else {
        return replyInvalid(result, "Unknown preference: \(preference)")
      }
      replyBody(result, preferences.updateCategoryPreference(category: category, preference: option, args: prefArgs))
    case "updateChannelPreferenceInCategory":
      guard let option = PreferenceOptions(rawValue: preference) else {
        return replyInvalid(result, "Unknown preference: \(preference)")
      }
      replyBody(
        result,
        preferences.updateChannelPreferenceInCategory(
          channel: channelName, preference: option, category: category, args: prefArgs))
    case "updateOverallChannelPreference":
      guard let option = ChannelLevelPreferenceOptions(rawValue: preference) else {
        return replyInvalid(result, "Unknown channel preference: \(preference)")
      }
      replyBody(
        result, preferences.updateOverallChannelPreference(channel: channelName, preference: option, args: prefArgs))

    case "updateDigestScheduleInCategory":
      guard let schedule = digestSchedulePayload(args["digestSchedule"]) else {
        return replyInvalid(result, "digestSchedule is missing or has no id")
      }
      Task {
        self.replyBody(
          result,
          await preferences.updateDigestScheduleInCategory(category: category, digestSchedule: schedule, args: prefArgs))
      }
    case "updatePropertiesInCategory":
      guard let properties = propertyPayloads(args["properties"]) else {
        return replyInvalid(
          result, "properties must be a list of {key, value} with string, number or string list values")
      }
      Task {
        self.replyBody(
          result,
          await preferences.updatePropertiesInCategory(category: category, properties: properties, args: prefArgs))
      }
    default:
      replyInvalid(result, "Unknown method: \(method)")
    }
  }

  // Adds the body as a JSON string; SuprSendSwift's Codable models encode in the snake_case shape JavaScript reads.
  private func bodyDict<R: Response>(_ response: R) -> [String: Any] where R.Body: Encodable {
    var dict = responseDict(response.status, response.statusCode, response.error)
    if let body = response.body,
       let data = try? JSONEncoder().encode(body),
       let json = String(data: data, encoding: .utf8) {
      dict["body"] = json
    }
    return dict
  }

  private func replyBody<R: Response>(_ result: CallReply, _ response: R) where R.Body: Encodable {
    result.send(bodyDict(response))
  }

  private func replyInvalid(_ result: CallReply, _ message: String) {
    result.send(["status": "error", "errorType": "VALIDATION_ERROR", "errorMessage": message])
  }

  // JavaScript nulls arrive as NSNull, which these casts turn into nil.
  private func preferenceArgs(_ raw: Any?) -> Preferences.Args? {
    guard let map = raw as? [String: Any] else { return nil }
    return Preferences.Args(
      tenantId: map["tenantId"] as? String,
      showOptOutChannels: map["showOptOutChannels"] as? Bool,
      tags: tags(map["tags"]),
      locale: map["locale"] as? String)
  }

  private func categoryArgs(_ raw: Any?) -> Preferences.CategoryArgs? {
    guard let map = raw as? [String: Any] else { return nil }
    return Preferences.CategoryArgs(
      tenantId: map["tenantId"] as? String,
      showOptOutChannels: map["showOptOutChannels"] as? Bool,
      tags: tags(map["tags"]),
      locale: map["locale"] as? String,
      limit: (map["limit"] as? NSNumber)?.intValue,
      offset: (map["offset"] as? NSNumber)?.intValue)
  }

  private func tags(_ raw: Any?) -> PreferenceTags? {
    if let value = raw as? String { return .string(value) }
    if let value = raw as? [String: Any] { return .dictionary(value) }
    return nil
  }

  private func digestSchedulePayload(_ raw: Any?) -> UpdateCategoryDigestSchedulePayload? {
    guard let map = raw as? [String: Any], let id = map["id"] as? String else { return nil }
    let monthdays = (map["monthdays"] as? [Any])?.compactMap { item -> MonthDay? in
      guard let day = item as? [String: Any], let pos = (day["pos"] as? NSNumber)?.intValue else { return nil }
      return MonthDay(pos: pos, day: self.weekDays(day["day"]))
    }
    return UpdateCategoryDigestSchedulePayload(
      id: id,
      time: map["time"] as? String,
      dtstart: map["dtstart"] as? String,
      weekdays: weekDays(map["weekdays"]),
      monthdays: monthdays)
  }

  private func weekDays(_ raw: Any?) -> [WeekDay]? {
    return (raw as? [Any])?.compactMap { ($0 as? String).flatMap(WeekDay.init(rawValue:)) }
  }

  private func propertyPayloads(_ raw: Any?) -> [UpdateCategoryPropertyPayload]? {
    guard let list = raw as? [Any] else { return nil }
    var out: [UpdateCategoryPropertyPayload] = []
    for item in list {
      guard let entry = item as? [String: Any],
            let key = entry["key"] as? String,
            let value = propertyValue(entry["value"]) else { return nil }
      out.append(UpdateCategoryPropertyPayload(key: key, value: value))
    }
    return out
  }

  private func propertyValue(_ raw: Any?) -> PropertyValue? {
    if let value = raw as? String { return .string(value) }
    if let value = raw as? [Any] { return .list(value.map { "\($0)" }) }
    if let value = raw as? NSNumber { return .number(value.doubleValue) }
    return nil
  }
}

// Delivers the reply of one call to JavaScript: on the main queue, and only once.
private final class CallReply: @unchecked Sendable {
  private let lock = NSLock()
  private var completion: (([String: Any]) -> Void)?

  init(_ completion: @escaping ([String: Any]) -> Void) {
    self.completion = completion
  }

  func send(_ dict: [String: Any]) {
    lock.lock()
    let pending = completion
    completion = nil
    lock.unlock()
    guard let pending else { return }
    if Thread.isMainThread {
      pending(dict)
    } else {
      DispatchQueue.main.async { pending(dict) }
    }
  }
}

// Resumes a continuation once, with whichever of the JavaScript answer or the timeout comes first.
private final class OneShotReply: @unchecked Sendable {
  private let lock = NSLock()
  private var continuation: CheckedContinuation<String?, Never>?

  init(_ continuation: CheckedContinuation<String?, Never>) {
    self.continuation = continuation
  }

  func finish(_ token: String?) {
    lock.lock()
    let pending = continuation
    continuation = nil
    lock.unlock()
    pending?.resume(returning: token)
  }
}

private struct AnyEncodableValue: Encodable {
  let value: Any
  init(_ value: Any) { self.value = value }

  func encode(to encoder: Encoder) throws {
    var container = encoder.singleValueContainer()
    switch value {
    case let bool as Bool where isBool(value):
      try container.encode(bool)
    // A whole number is sent as an integer: `{ age: 30 }` reaches SuprSend as 30, not 30.0.
    case let int as Int:
      try container.encode(int)
    case let double as Double:
      try container.encode(double)
    case let number as NSNumber:
      try container.encode(number.doubleValue)
    case let string as String:
      try container.encode(string)
    case let array as [Any]:
      try container.encode(array.map { AnyEncodableValue($0) })
    case let dict as [String: Any]:
      try container.encode(dict.mapValues { AnyEncodableValue($0) })
    case is NSNull:
      try container.encodeNil()
    default:
      try container.encodeNil()
    }
  }

  private func isBool(_ value: Any) -> Bool {
    return (value as? NSNumber)?.objCType.pointee == 0x63 // 'c' == CFBoolean
  }
}
