package com.suprsend.reactnative

import android.os.Handler
import android.os.Looper
import app.suprsend.AppInfo
import app.suprsend.ClientInfo
import app.suprsend.Emitter
import app.suprsend.PushTokenAction
import app.suprsend.RefreshUserTokenCallback
import app.suprsend.SuprSend
import app.suprsend.base.ResponseCallback
import app.suprsend.log.LogLevel
import app.suprsend.model.ApiResponse
import app.suprsend.model.ResponseError
import app.suprsend.user.LocationPermission
import app.suprsend.user.UserLocation
import app.suprsend.user.preference.CategoriesAPIResponse
import app.suprsend.user.preference.CategoryAPIResponse
import app.suprsend.user.preference.ChannelLevelPreferenceOptions
import app.suprsend.user.preference.MonthDay
import app.suprsend.user.preference.PreferenceAPIResponse
import app.suprsend.user.preference.PreferenceOptions
import app.suprsend.user.preference.PreferenceTags
import app.suprsend.user.preference.Preferences
import app.suprsend.user.preference.PropertyValue
import app.suprsend.user.preference.UpdateCategoryDigestSchedulePayload
import app.suprsend.user.preference.UpdateCategoryPropertyPayload
import app.suprsend.user.preference.WeekDay
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.atomic.AtomicBoolean
import org.json.JSONObject

/**
 * The module's logic, shared by the New Architecture and the legacy module classes (`src/newarch` and
 * `src/oldarch`). JavaScript reaches every SDK method through [invoke].
 */
internal class SuprSendReactNativeModuleImpl(private val reactContext: ReactApplicationContext) {

  private val mainHandler = Handler(Looper.getMainLooper())

  // Native preference listeners forwarded to JavaScript; removed when the module is invalidated.
  private val emitterListeners = mutableListOf<Emitter.Listener>()

  companion object {
    const val NAME = "SuprSendReactNative"

    private const val EVENT_PREFERENCES = "SuprSendPreferencesEvent"
    private const val EVENT_REFRESH_USER_TOKEN = "SuprSendRefreshUserToken"

    // Max time to wait for the JavaScript refreshUserToken callback to return a token.
    private const val REFRESH_TOKEN_TIMEOUT_MILLIS = 30_000L

    // The native SDK keeps the refresh callback across a JavaScript reload, which creates a new module. So the
    // newest module sends the request, and any module can deliver the answer.
    @Volatile private var current: SuprSendReactNativeModuleImpl? = null
    private val pendingTokenRequests = ConcurrentHashMap<String, (String?) -> Unit>()
  }

  init {
    current = this
    mainHandler.post {
      val emitter = SuprSend.shared.emitter
      emitterListeners += emitter.on(Emitter.Event.PREFERENCES_UPDATED) {
        sendPreferenceEvent("preferences_updated", it)
      }
      emitterListeners += emitter.on(Emitter.Event.PREFERENCES_ERROR) {
        sendPreferenceEvent("preferences_error", it)
      }
    }
  }

  fun invalidate() {
    if (current === this) current = null
    mainHandler.post {
      val emitter = SuprSend.shared.emitter
      emitterListeners.forEach { emitter.off(it) }
      emitterListeners.clear()
    }
  }

  // React Native calls this on its native modules thread. The native SDK is used from the main thread, where its
  // callbacks also arrive. JavaScript gets exactly one reply, including when handling the call throws.
  fun invoke(method: String, args: ReadableMap?, promise: Promise) {
    val arguments = Args(normalizeMap(args?.toHashMap()))
    val reply = Reply(promise)
    mainHandler.post {
      try {
        handle(method, arguments, reply)
      } catch (e: Exception) {
        reply.send(exceptionMap(e))
      }
    }
  }

  private fun handle(method: String, call: Args, reply: Reply) {
    val ss = SuprSend.shared
    val user = ss.user
    when (method) {
      "configure" -> configure(call, reply)
      "enableLogging" -> {
        SuprSend.setLogLevel(LogLevel.VERBOSE)
        reply.send(emptyMap())
      }
      "isIdentified" -> reply.send(mapOf("value" to ss.isIdentified(call.boolean("checkUserToken") ?: false)))
      "getDistinctId" -> reply.send(mapOf("value" to ss.getDistinctId()))
      "refreshUserTokenResult" -> {
        call.string("requestId")?.let { pendingTokenRequests[it] }?.invoke(call.string("token"))
        reply.send(emptyMap())
      }

      "identify" -> respond(reply) { identify(call, it) }
      "reset" -> respond(reply) { ss.reset(call.boolean("unsubscribePush") ?: true, it) }
      "track" -> respond(reply) {
        ss.track(
          call.string("event") ?: "",
          call.map("properties")?.let { properties -> JSONObject(properties) },
          SuprSend.TrackOptions(call.string("tenantId")),
          it,
        )
      }
      "changeTenant" -> respond(reply) {
        ss.changeTenant(call.string("tenantId"), pushTokenAction(call.string("pushTokenAction")), it)
      }

      "set" -> respond(reply) { user.set(call.json("properties"), it) }
      "setOnce" -> respond(reply) { user.setOnce(call.json("properties"), it) }
      "increment" -> respond(reply) { user.increment(numberMap(call.map("properties")), it) }
      "append" -> respond(reply) { user.append(call.json("properties"), it) }
      "remove" -> respond(reply) { user.remove(call.json("properties"), it) }
      "unset" -> respond(reply) { user.unset(call.list("keys")?.filterIsInstance<String>() ?: emptyList(), it) }
      "addEmail" -> respond(reply) { user.addEmail(call.value(), it) }
      "removeEmail" -> respond(reply) { user.removeEmail(call.value(), it) }
      "addSms" -> respond(reply) { user.addSms(call.value(), it) }
      "removeSms" -> respond(reply) { user.removeSms(call.value(), it) }
      "addWhatsapp" -> respond(reply) { user.addWhatsapp(call.value(), it) }
      "removeWhatsapp" -> respond(reply) { user.removeWhatsapp(call.value(), it) }
      "addSlack" -> respond(reply) { user.addSlack(call.json("value"), it) }
      "removeSlack" -> respond(reply) { user.removeSlack(call.json("value"), it) }
      "addMSTeams" -> respond(reply) { user.addMSTeams(call.json("value"), it) }
      "removeMSTeams" -> respond(reply) { user.removeMSTeams(call.json("value"), it) }
      "setPreferredLanguage" -> respond(reply) { user.setPreferredLanguage(call.value(), it) }
      "setTimezone" -> respond(reply) { user.setTimezone(call.value(), it) }
      "setLocation" -> respond(reply) { user.setLocation(userLocation(call), it) }
      "setAndroidFcmPush" -> respond(reply) { user.addFcmPush(call.string("token") ?: "", it) }
      "removeAndroidFcmPush" -> respond(reply) { user.removeFcmPush(call.string("token") ?: "", it) }

      "getPreferences",
      "getCategories",
      "getCategory",
      "getOverallChannelPreferences",
      "updateCategoryPreference",
      "updateChannelPreferenceInCategory",
      "updateOverallChannelPreference",
      "updateDigestScheduleInCategory",
      "updatePropertiesInCategory" -> handlePreferences(method, call, reply, user.preferences)

      else -> reply.send(
        mapOf(
          "status" to "error",
          "errorType" to "UNSUPPORTED_ACTION",
          "errorMessage" to "Unknown method: $method",
        )
      )
    }
  }

  // recordedAt is epoch milliseconds. A missing number becomes NaN, which the native SDK rejects with a validation
  // error.
  private fun userLocation(call: Args) = UserLocation(
    lat = call.number("lat")?.toDouble() ?: Double.NaN,
    lng = call.number("lng")?.toDouble() ?: Double.NaN,
    accuracyMeters = call.number("accuracyMeters")?.toDouble() ?: Double.NaN,
    recordedAt = call.number("recordedAt")?.toLong(),
    permission = when (call.string("permission")) {
      "always" -> LocationPermission.ALWAYS
      "while_using" -> LocationPermission.WHILE_USING
      "granted" -> LocationPermission.GRANTED
      "denied" -> LocationPermission.DENIED
      "restricted" -> LocationPermission.RESTRICTED
      "prompt" -> LocationPermission.PROMPT
      "unknown" -> LocationPermission.UNKNOWN
      else -> null
    },
    precision = call.string("precision"),
  )

  private fun configure(call: Args, reply: Reply) {
    val publicKey = call.string("publicKey")
    if (publicKey.isNullOrBlank()) {
      reply.send(
        mapOf(
          "status" to "error",
          "errorType" to "VALIDATION_ERROR",
          "errorMessage" to "publicKey cannot be empty",
        )
      )
      return
    }
    val appName = call.string("appName")
    val appInfo =
      if (!appName.isNullOrBlank()) AppInfo(name = appName, version = call.string("appVersion") ?: "") else null
    // Report this as the React Native SDK (not the native Android SDK) in the user-agent. Passing clientInfo makes
    // the SDK ignore the standalone appInfo param, so nest it.
    val clientInfo = ClientInfo(
      sdk = call.string("sdkName") ?: "suprsend-react-native-sdk",
      sdkVersion = call.string("sdkVersion") ?: "",
      lang = "react-native",
      langVersion = call.string("langVersion") ?: "disabled",
      appInfo = appInfo,
    )
    SuprSend.initialize(
      context = reactContext.applicationContext,
      publicApiKey = publicKey,
      clientInfo = clientInfo,
      host = call.string("host"),
    )
    reply.send(emptyMap())
  }

  private fun identify(call: Args, callback: ResponseCallback<ApiResponse>) {
    val userToken = call.string("userToken")
    val tenantId = call.string("tenantId")
    val options = if (call.boolean("hasRefreshUserToken") == true) {
      SuprSend.IdentifyOptions(userToken, tenantId, refreshUserTokenCallback())
    } else {
      SuprSend.IdentifyOptions(userToken, tenantId)
    }
    SuprSend.shared.identify(call.string("distinctId") ?: "", options, callback)
  }

  // Bridges the native refresh callback to JavaScript, which answers with `refreshUserTokenResult`. Completes with
  // null when JavaScript can't be reached, fails or doesn't answer in time, so requests waiting on the token go out
  // with the current one instead of hanging.
  private fun refreshUserTokenCallback(): RefreshUserTokenCallback = object : RefreshUserTokenCallback {
    override fun refresh(
      oldUserToken: String,
      tokenPayload: JSONObject,
      completion: RefreshUserTokenCallback.Completion,
    ) {
      val requestId = UUID.randomUUID().toString()
      val done = AtomicBoolean(false)
      lateinit var timeout: Runnable
      fun complete(token: String?) {
        if (!done.compareAndSet(false, true)) return
        pendingTokenRequests.remove(requestId)
        mainHandler.removeCallbacks(timeout)
        completion.complete(token?.takeIf { it.isNotBlank() })
      }
      timeout = Runnable { complete(null) }
      pendingTokenRequests[requestId] = { token -> complete(token) }
      mainHandler.postDelayed(timeout, REFRESH_TOKEN_TIMEOUT_MILLIS)
      val sent = current?.sendEvent(
        EVENT_REFRESH_USER_TOKEN,
        mapOf("requestId" to requestId, "oldUserToken" to oldUserToken),
      ) ?: false
      if (!sent) complete(null)
    }
  }

  private fun handlePreferences(method: String, call: Args, reply: Reply, preferences: Preferences) {
    val category = call.string("category") ?: ""
    val channelName = call.string("channel") ?: ""
    when (method) {
      "getPreferences" -> respond(reply, ::preferenceMap) { preferences.getPreferences(preferenceArgs(call), it) }
      "getCategories" -> respond(reply, ::categoriesMap) { preferences.getCategories(categoryArgs(call), it) }
      "getCategory" -> respond(reply, ::categoryMap) { preferences.getCategory(category, preferenceArgs(call), it) }
      "getOverallChannelPreferences" -> respond(reply, ::preferenceMap) {
        preferences.getOverallChannelPreferences(preferenceArgs(call), it)
      }
      // Optimistic updates: return the updated local data now; the server's reply arrives as a preference event.
      "updateCategoryPreference" -> replyNow(reply, ::preferenceMap) {
        preferences.updateCategoryPreference(category, preferenceOption(call), preferenceArgs(call))
      }
      "updateChannelPreferenceInCategory" -> replyNow(reply, ::preferenceMap) {
        preferences.updateChannelPreferenceInCategory(channelName, preferenceOption(call), category, preferenceArgs(call))
      }
      "updateOverallChannelPreference" -> replyNow(reply, ::preferenceMap) {
        preferences.updateOverallChannelPreference(channelName, channelLevelOption(call), preferenceArgs(call))
      }
      "updateDigestScheduleInCategory" -> respond(reply, ::categoryMap) {
        preferences.updateDigestScheduleInCategory(
          category, digestSchedulePayload(call.map("digestSchedule")), preferenceArgs(call), it)
      }
      "updatePropertiesInCategory" -> respond(reply, ::categoryMap) {
        preferences.updatePropertiesInCategory(
          category, propertyPayloads(call.list("properties")), preferenceArgs(call), it)
      }
    }
  }

  // region argument parsing

  private fun preferenceArgs(call: Args): Preferences.Args? {
    val args = call.map("args") ?: return null
    return Preferences.Args(
      tenantId = args["tenantId"] as? String,
      showOptOutChannels = args["showOptOutChannels"] as? Boolean,
      tags = tags(args["tags"]),
      locale = args["locale"] as? String,
    )
  }

  private fun categoryArgs(call: Args): Preferences.CategoryArgs? {
    val args = call.map("args") ?: return null
    return Preferences.CategoryArgs(
      tenantId = args["tenantId"] as? String,
      showOptOutChannels = args["showOptOutChannels"] as? Boolean,
      tags = tags(args["tags"]),
      locale = args["locale"] as? String,
      limit = (args["limit"] as? Number)?.toInt(),
      offset = (args["offset"] as? Number)?.toInt(),
    )
  }

  private fun tags(value: Any?): PreferenceTags? = when (value) {
    is String -> PreferenceTags.of(value)
    is Map<*, *> -> PreferenceTags.of(value.entries.associate { (k, v) -> k.toString() to v })
    else -> null
  }

  private fun preferenceOption(call: Args): PreferenceOptions =
    PreferenceOptions.fromWire(call.string("preference"))

  private fun channelLevelOption(call: Args): ChannelLevelPreferenceOptions {
    val wire = call.string("preference")
    return ChannelLevelPreferenceOptions.values().firstOrNull { it.wireValue == wire }
      ?: throw InvalidArgument("Unknown channel preference: $wire")
  }

  private fun digestSchedulePayload(map: Map<String, Any?>?): UpdateCategoryDigestSchedulePayload {
    val schedule = map ?: throw InvalidArgument("digestSchedule is missing")
    return UpdateCategoryDigestSchedulePayload(
      id = schedule["id"] as? String ?: "",
      time = schedule["time"] as? String,
      dtstart = schedule["dtstart"] as? String,
      weekdays = (schedule["weekdays"] as? List<*>)?.let { weekDays(it) },
      monthdays = (schedule["monthdays"] as? List<*>)?.mapNotNull { day ->
        val m = day as? Map<*, *> ?: return@mapNotNull null
        val pos = (m["pos"] as? Number)?.toInt() ?: return@mapNotNull null
        MonthDay(pos = pos, day = (m["day"] as? List<*>)?.let { weekDays(it) })
      },
    )
  }

  private fun weekDays(values: List<*>): List<WeekDay> = values.mapNotNull { WeekDay.fromWire(it as? String) }

  private fun propertyPayloads(list: List<Any?>?): List<UpdateCategoryPropertyPayload> =
    list.orEmpty().map { item ->
      val entry = item as? Map<*, *> ?: throw InvalidArgument("properties must be a list of {key, value}")
      val key = entry["key"] as? String ?: throw InvalidArgument("property key is missing")
      UpdateCategoryPropertyPayload(key, propertyValue(entry["value"]))
    }

  private fun propertyValue(value: Any?): PropertyValue = when (value) {
    is String -> PropertyValue.of(value)
    is Number -> PropertyValue.of(value.toDouble())
    is List<*> -> PropertyValue.of(value.map { it.toString() })
    else -> throw InvalidArgument("property value must be a string, a number or a list of strings")
  }

  private fun pushTokenAction(value: String?): PushTokenAction = when (value) {
    "copy" -> PushTokenAction.COPY
    "move" -> PushTokenAction.MOVE
    else -> PushTokenAction.NONE
  }

  private fun numberMap(value: Map<String, Any?>?): Map<String, Number> {
    val out = HashMap<String, Number>()
    value?.forEach { (k, v) -> if (v is Number) out[k] = v }
    return out
  }

  /** The arguments of one call, as plain Kotlin values. */
  private class Args(private val values: Map<String, Any?>) {
    fun string(key: String): String? = values[key] as? String
    fun boolean(key: String): Boolean? = values[key] as? Boolean
    fun number(key: String): Number? = values[key] as? Number
    fun list(key: String): List<Any?>? = values[key] as? List<Any?>

    @Suppress("UNCHECKED_CAST")
    fun map(key: String): Map<String, Any?>? = values[key] as? Map<String, Any?>

    fun json(key: String): JSONObject = map(key)?.let { JSONObject(it) } ?: JSONObject()
    fun value(): String = string("value") ?: ""
  }

  // JavaScript numbers all arrive as doubles. Whole ones become longs, so `{ age: 30 }` is sent to SuprSend as 30
  // and not as 30.0.
  private fun normalize(value: Any?): Any? = when (value) {
    is Double ->
      if (value % 1.0 == 0.0 && value >= -9.007199254740992E15 && value <= 9.007199254740992E15) {
        value.toLong()
      } else {
        value
      }
    is Map<*, *> -> normalizeMap(value)
    is List<*> -> value.map { normalize(it) }
    else -> value
  }

  private fun normalizeMap(map: Map<*, *>?): Map<String, Any?> {
    val out = HashMap<String, Any?>()
    map?.forEach { (k, v) -> out[k.toString()] = normalize(v) }
    return out
  }

  // endregion

  // region replies

  /** Resolves the JavaScript promise of one call, once. */
  private class Reply(private val promise: Promise) {
    private val replied = AtomicBoolean(false)

    fun send(map: Map<String, Any?>) {
      if (replied.compareAndSet(false, true)) promise.resolve(writableMap(map))
    }
  }

  // Runs a native callback-form call; the callback arrives on the main thread.
  private fun respond(reply: Reply, block: (ResponseCallback<ApiResponse>) -> Unit) =
    respond(reply, ::apiMap, block)

  private fun <T> respond(reply: Reply, toMap: (T) -> Map<String, Any?>, block: (ResponseCallback<T>) -> Unit) {
    block(ResponseCallback { response -> reply.send(toMap(response)) })
  }

  private fun <T> replyNow(reply: Reply, toMap: (T) -> Map<String, Any?>, block: () -> T) {
    reply.send(toMap(block()))
  }

  private fun sendPreferenceEvent(event: String, response: PreferenceAPIResponse) {
    sendEvent(EVENT_PREFERENCES, mapOf("event" to event, "response" to preferenceMap(response)))
  }

  // Sends an event to JavaScript. Returns false when JavaScript isn't running.
  private fun sendEvent(name: String, body: Map<String, Any?>): Boolean {
    return try {
      if (!reactContext.hasActiveReactInstance()) return false
      reactContext
        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
        .emit(name, writableMap(body))
      true
    } catch (e: Exception) {
      false
    }
  }

  private fun apiMap(response: ApiResponse): Map<String, Any?> =
    responseMap(response.isSuccess(), response.statusCode, response.error, response.exception, null)

  private fun preferenceMap(response: PreferenceAPIResponse): Map<String, Any?> =
    responseMap(response.isSuccess(), response.statusCode, response.error, null,
      response.body?.let { PreferenceJson.data(it).toString() })

  private fun categoryMap(response: CategoryAPIResponse): Map<String, Any?> =
    responseMap(response.isSuccess(), response.statusCode, response.error, null,
      response.body?.let { PreferenceJson.category(it).toString() })

  private fun categoriesMap(response: CategoriesAPIResponse): Map<String, Any?> =
    responseMap(response.isSuccess(), response.statusCode, response.error, null,
      response.body?.let { PreferenceJson.categories(it).toString() })

  private fun responseMap(
    success: Boolean,
    statusCode: Int?,
    error: ResponseError?,
    exception: Exception?,
    body: String?,
  ): Map<String, Any?> = mapOf(
    "status" to if (success) "success" else "error",
    "statusCode" to statusCode,
    "errorType" to error?.type?.name,
    "errorMessage" to (error?.message ?: exception?.message),
    "body" to body,
  )

  private fun exceptionMap(e: Exception): Map<String, Any?> = mapOf(
    "status" to "error",
    "errorType" to if (e is InvalidArgument) "VALIDATION_ERROR" else "UNKNOWN_ERROR",
    "errorMessage" to (e.message ?: e.javaClass.simpleName),
  )

  // endregion
}

// An argument from JavaScript that this module can't use. Reported to JavaScript as a VALIDATION_ERROR.
private class InvalidArgument(message: String) : Exception(message)

// Null values are left out: JavaScript reads a missing key as undefined.
private fun writableMap(map: Map<String, Any?>): WritableMap {
  val out = Arguments.createMap()
  for ((key, value) in map) {
    when (value) {
      null -> Unit
      is String -> out.putString(key, value)
      is Boolean -> out.putBoolean(key, value)
      is Int -> out.putInt(key, value)
      is Number -> out.putDouble(key, value.toDouble())
      is Map<*, *> -> out.putMap(key, writableMap(value.entries.associate { (k, v) -> k.toString() to v }))
      else -> out.putString(key, value.toString())
    }
  }
  return out
}
