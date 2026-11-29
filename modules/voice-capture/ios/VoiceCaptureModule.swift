import AVFoundation
import ExpoModulesCore
import UIKit

/// The microphone, for the app's speech engine (docs/DECISIONS.md, D42).
///
/// Records with AVAudioEngine, converts to 16 kHz mono, and sends 16-bit little-endian samples to
/// JavaScript as base64, one event per chunk, and the level of the microphone (RMS and peak, as a
/// share of full scale) about 25 times a second, so the screen moves with the voice. Nothing is
/// written to disk and nothing leaves the phone: Whisper reads the samples in memory
/// (`src/data/speech`).
///
/// Nothing fails in silence: a conversion that keeps failing ends the recording with `onEnd`
/// `failed` and a message; `getDiagnostics` says whether the model file is in the app and what the
/// microphone looks like, for the hidden diagnostics of the settings.
///
/// It stops by itself, and says why in an `onEnd` event, when the system takes the microphone
/// away (a call, Siri, another app), when the audio route changes under it, and when the app goes
/// to the background: the app does not record in the background.
///
/// Lessons taken from expo-pcm-recorder (MIT, Tilawi) and the issues it cites: the tap is
/// installed with the input's own format, queried right before installing it, and the sample
/// rate is converted with AVAudioConverter rather than asked of the session.
///
/// NOT COMPILED OR RUN HERE: written against the Expo Modules API of SDK 58 and AVFoundation,
/// verified by the iOS build on GitHub's Macs and on the iPhone (docs/BUILD.md).
public class VoiceCaptureModule: Module {
  private let lock = NSLock()
  private var engine: AVAudioEngine?
  private var converter: AVAudioConverter?
  private var targetFormat: AVAudioFormat?
  private var pending: [Int16] = []
  private var chunkSamples = 1600
  private var isRecording = false
  private var observers: [NSObjectProtocol] = []

  // The level, measured on the converted samples: one value every `levelSamples`.
  private var levelSamples = 640
  private var levelSum: Double = 0
  private var levelPeak: Float = 0
  private var levelCount = 0

  // For the diagnostics, and to stop instead of failing in silence.
  private var buffersReceived = 0
  private var chunksSent = 0
  private var conversionErrors = 0
  private var consecutiveConversionErrors = 0
  private var restarts = 0
  private var inputDescription = "none"
  private var lastNativeError = ""
  /// Every change to the engine runs here, one at a time, never on the audio thread (D64): the
  /// start and stop asked by JavaScript, the stops decided by the system (interruption, media
  /// reset, background), the restarts after a change of audio route. AVAudioEngine is not
  /// thread-safe: before, a route change could restart the engine on this queue while a stop
  /// removed its tap on another.
  private let controlQueue = DispatchQueue(label: "voice-capture.control")

  /// The last step of a recording, written synchronously to `Documents/voice-capture-step.txt`
  /// (D64): if the app ends natively, the next launch adds it to the trail of the closure
  /// (`src/features/diagnostics`). One line, `<milliseconds since 1970> <step>`; nothing else.
  private static let stepFile: URL? = FileManager.default
    .urls(for: .documentDirectory, in: .userDomainMask).first?
    .appendingPathComponent("voice-capture-step.txt")

  // A file read instead of the microphone (`startFile`, check build only): its timer and the
  // quiet still to send after its end.
  private var fileTimer: DispatchSourceTimer?
  private let fileQueue = DispatchQueue(label: "voice-capture.file")
  /// After the end of a file, this much silence is sent, as a room after the reciter stops, so the
  /// speech engine closes the phrase and ends by itself (its own limit is 4 s of silence).
  private static let fileTailSeconds = 8.0
  /// The file is read in pieces of this many frames, one piece per piece's duration (real time).
  private static let fileFrames: AVAudioFrameCount = 4096

  /// A conversion failing this many times in a row ends the recording.
  private static let maxConsecutiveConversionErrors = 5
  /// The engine is restarted at most this many times per recording after a change of route.
  private static let maxRestarts = 3
  /// Level events per second.
  private static let levelsPerSecond = 25.0

  public func definition() -> ModuleDefinition {
    Name("VoiceCapture")

    Events("onAudio", "onLevel", "onEnd")

    // `undetermined`, `granted` or `denied`, without asking.
    AsyncFunction("getPermission") { () -> String in
      return VoiceCaptureModule.currentPermission()
    }

    // Shows the system's alert when nobody asked yet; otherwise answers at once.
    AsyncFunction("requestPermission") { (promise: Promise) in
      let answer: (Bool) -> Void = { granted in
        promise.resolve(granted ? "granted" : "denied")
      }
      if #available(iOS 17.0, *) {
        AVAudioApplication.requestRecordPermission(completionHandler: answer)
      } else {
        AVAudioSession.sharedInstance().requestRecordPermission(answer)
      }
    }

    AsyncFunction("start") { (sampleRate: Double, chunkMs: Int) in
      try self.controlQueue.sync {
        try self.start(sampleRate: sampleRate, chunkMs: chunkMs)
      }
    }

    AsyncFunction("stop") {
      self.controlQueue.sync {
        self.stop(reason: nil)
      }
    }

    // CHECK BUILD ONLY: the app's JavaScript calls it from `src/features/screen-check` alone, a
    // folder that a published bundle does not contain (EXPO_PUBLIC_SCREEN_CHECK). Reads a WAV file
    // of the app's own `Documents/voice-proof` folder instead of the microphone, through the same
    // converter to 16 kHz and the same chunks and level events, at the pace of real time, then
    // sends silence. Any other path is refused.
    AsyncFunction("startFile") { (path: String, sampleRate: Double, chunkMs: Int) in
      try self.controlQueue.sync {
        try self.startFile(path: path, sampleRate: sampleRate, chunkMs: chunkMs)
      }
    }

    // Whether the model file is in the app and its size, the audio session and the microphone,
    // and the counters of the last recording. For the diagnostics only.
    AsyncFunction("getDiagnostics") { (modelFile: String) -> [String: Any] in
      return self.diagnostics(modelFile: modelFile)
    }

    OnDestroy {
      self.controlQueue.sync {
        self.stop(reason: nil)
      }
    }
  }

  /// Writes the step of the recording now under way (see `stepFile`). Never throws.
  private func mark(_ step: String) {
    guard let url = VoiceCaptureModule.stepFile else { return }
    let line = "\(Int64(Date().timeIntervalSince1970 * 1000)) \(step)"
    try? line.data(using: .utf8)?.write(to: url, options: [])
  }

  private static func currentPermission() -> String {
    if #available(iOS 17.0, *) {
      switch AVAudioApplication.shared.recordPermission {
      case .granted: return "granted"
      case .denied: return "denied"
      default: return "undetermined"
      }
    }
    switch AVAudioSession.sharedInstance().recordPermission {
    case .granted: return "granted"
    case .denied: return "denied"
    default: return "undetermined"
    }
  }

  private func diagnostics(modelFile: String) -> [String: Any] {
    var info: [String: Any] = [:]
    if let path = Bundle.main.path(forResource: modelFile, ofType: nil) {
      let attributes = try? FileManager.default.attributesOfItem(atPath: path)
      info["modelPresent"] = true
      info["modelBytes"] = (attributes?[.size] as? NSNumber)?.intValue ?? -1
    } else {
      info["modelPresent"] = false
      info["modelBytes"] = 0
    }
    info["appBuild"] = Bundle.main.object(forInfoDictionaryKey: "CFBundleVersion") as? String ?? ""
    let session = AVAudioSession.sharedInstance()
    info["permission"] = VoiceCaptureModule.currentPermission()
    info["sessionCategory"] = session.category.rawValue
    info["sessionMode"] = session.mode.rawValue
    info["inputAvailable"] = session.isInputAvailable
    info["inputRoute"] = session.currentRoute.inputs.first?.portType.rawValue ?? "none"
    info["hardwareSampleRate"] = session.sampleRate
    lock.lock()
    info["recording"] = isRecording
    info["inputFormat"] = inputDescription
    info["buffersReceived"] = buffersReceived
    info["chunksSent"] = chunksSent
    info["conversionErrors"] = conversionErrors
    info["restarts"] = restarts
    info["lastNativeError"] = lastNativeError
    lock.unlock()
    return info
  }

  private func start(sampleRate: Double, chunkMs: Int) throws {
    guard VoiceCaptureModule.currentPermission() == "granted" else {
      throw MicrophoneNotGrantedException()
    }
    stop(reason: nil)
    mark("start asked")

    let session = AVAudioSession.sharedInstance()
    do {
      try session.setCategory(.record, mode: .default, options: [])
      mark("audio session category set (.record)")
      try session.setActive(true, options: [])
    } catch {
      remember(error: "audio session: \(error.localizedDescription)")
      mark("audio session failed: \(error.localizedDescription)")
      throw error
    }
    mark("audio session active (\(Int(session.sampleRate)) Hz)")

    let engine = AVAudioEngine()
    let input = engine.inputNode
    let inputFormat = input.inputFormat(forBus: 0)
    mark("engine built, input \(Int(inputFormat.sampleRate)) Hz, \(inputFormat.channelCount) ch")
    guard inputFormat.sampleRate > 0, inputFormat.channelCount > 0 else {
      try? session.setActive(false, options: .notifyOthersOnDeactivation)
      remember(error: "no microphone input")
      throw NoMicrophoneInputException()
    }
    guard
      let target = AVAudioFormat(
        commonFormat: .pcmFormatFloat32, sampleRate: sampleRate, channels: 1, interleaved: false),
      let converter = AVAudioConverter(from: inputFormat, to: target)
    else {
      try? session.setActive(false, options: .notifyOthersOnDeactivation)
      remember(error: "no converter from \(inputFormat)")
      throw AudioFormatException()
    }

    lock.lock()
    self.engine = engine
    self.converter = converter
    self.targetFormat = target
    self.pending = []
    self.chunkSamples = max(1, Int(sampleRate) * chunkMs / 1000)
    self.levelSamples = max(1, Int(sampleRate / VoiceCaptureModule.levelsPerSecond))
    self.levelSum = 0
    self.levelPeak = 0
    self.levelCount = 0
    self.buffersReceived = 0
    self.chunksSent = 0
    self.conversionErrors = 0
    self.consecutiveConversionErrors = 0
    self.restarts = 0
    self.inputDescription =
      "\(Int(inputFormat.sampleRate)) Hz, \(inputFormat.channelCount) ch"
    self.isRecording = true
    lock.unlock()

    input.installTap(onBus: 0, bufferSize: 4096, format: inputFormat) { [weak self] buffer, _ in
      self?.process(buffer)
    }
    mark("tap installed")
    observe(engine: engine)
    engine.prepare()
    do {
      try engine.start()
    } catch {
      remember(error: "engine start: \(error.localizedDescription)")
      mark("engine start failed: \(error.localizedDescription)")
      stop(reason: nil)
      throw error
    }
    mark("engine started")
  }

  /// The voice proof of the iOS check (`startFile` above): a recording played to the speech engine
  /// as if it came from the microphone. `process` is the microphone's own path from here on.
  private func startFile(path: String, sampleRate: Double, chunkMs: Int) throws {
    stop(reason: nil)
    mark("file start asked")
    let folder = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
      .appendingPathComponent("voice-proof", isDirectory: true)
      .standardizedFileURL.resolvingSymlinksInPath()
    let given = path.hasPrefix("file://") ? URL(string: path) : URL(fileURLWithPath: path)
    guard
      let url = given?.standardizedFileURL.resolvingSymlinksInPath(),
      url.path.hasPrefix(folder.path + "/"),
      url.pathExtension.lowercased() == "wav"
    else {
      throw FileOutsideProofFolderException()
    }
    let file: AVAudioFile
    do {
      file = try AVAudioFile(forReading: url)
    } catch {
      remember(error: "file: \(error.localizedDescription)")
      throw error
    }
    // AVAudioFile always reads float32, not interleaved, at the file's own rate and channels.
    let inputFormat = file.processingFormat
    guard
      inputFormat.sampleRate > 0, inputFormat.channelCount > 0,
      let target = AVAudioFormat(
        commonFormat: .pcmFormatFloat32, sampleRate: sampleRate, channels: 1, interleaved: false),
      let converter = AVAudioConverter(from: inputFormat, to: target)
    else {
      remember(error: "no converter from \(inputFormat)")
      throw AudioFormatException()
    }

    lock.lock()
    self.engine = nil
    self.converter = converter
    self.targetFormat = target
    self.pending = []
    self.chunkSamples = max(1, Int(sampleRate) * chunkMs / 1000)
    self.levelSamples = max(1, Int(sampleRate / VoiceCaptureModule.levelsPerSecond))
    self.levelSum = 0
    self.levelPeak = 0
    self.levelCount = 0
    self.buffersReceived = 0
    self.chunksSent = 0
    self.conversionErrors = 0
    self.consecutiveConversionErrors = 0
    self.restarts = 0
    self.inputDescription =
      "file \(Int(inputFormat.sampleRate)) Hz, \(inputFormat.channelCount) ch"
    self.isRecording = true
    lock.unlock()

    let frames = VoiceCaptureModule.fileFrames
    let interval = Double(frames) / inputFormat.sampleRate
    var tailLeft = Int((VoiceCaptureModule.fileTailSeconds / interval).rounded(.up))
    let timer = DispatchSource.makeTimerSource(queue: fileQueue)
    timer.schedule(
      deadline: .now() + interval, repeating: interval, leeway: .milliseconds(5))
    timer.setEventHandler { [weak self] in
      guard let self = self,
        let buffer = AVAudioPCMBuffer(pcmFormat: inputFormat, frameCapacity: frames)
      else { return }
      var read = false
      if file.framePosition < file.length {
        do {
          try file.read(into: buffer, frameCount: frames)
          read = buffer.frameLength > 0
        } catch {
          self.remember(error: "file read: \(error.localizedDescription)")
        }
      }
      if !read {
        // The end of the file: the quiet of a room, then the end.
        guard tailLeft > 0 else {
          self.controlQueue.async {
            self.stop(reason: "finished", message: "end of the file")
          }
          return
        }
        tailLeft -= 1
        buffer.frameLength = frames
        if let channels = buffer.floatChannelData {
          for channel in 0..<Int(inputFormat.channelCount) {
            channels[channel].initialize(repeating: 0, count: Int(frames))
          }
        }
      }
      self.process(buffer)
    }
    lock.lock()
    fileTimer = timer
    lock.unlock()
    timer.resume()
  }

  private func remember(error: String) {
    lock.lock()
    lastNativeError = error
    lock.unlock()
  }

  /// AirPods connected, a cable pulled: the engine stopped and the input's format may have
  /// changed. It is set up again with the new format, a few times at most, rather than ending a
  /// recitation that has only changed microphone.
  private func restartAfterConfigurationChange() {
    lock.lock()
    guard isRecording, let engine = engine, let target = targetFormat else {
      lock.unlock()
      return
    }
    guard restarts < VoiceCaptureModule.maxRestarts else {
      lock.unlock()
      stop(reason: "interrupted", message: "the audio route changed too often")
      return
    }
    restarts += 1
    lock.unlock()
    mark("route changed: restarting the engine")

    let input = engine.inputNode
    input.removeTap(onBus: 0)
    let inputFormat = input.inputFormat(forBus: 0)
    guard
      inputFormat.sampleRate > 0, inputFormat.channelCount > 0,
      let converter = AVAudioConverter(from: inputFormat, to: target)
    else {
      stop(reason: "failed", message: "no microphone input after the audio route changed")
      return
    }
    // Under the lock, so a `stop` cannot slip in between and leave a tap on a stopped recording.
    // Nothing here waits for a tap callback: one that comes meanwhile waits for the lock.
    lock.lock()
    guard isRecording, self.engine === engine else {
      lock.unlock()
      return
    }
    self.converter = converter
    self.pending = []
    self.inputDescription =
      "\(Int(inputFormat.sampleRate)) Hz, \(inputFormat.channelCount) ch"
    input.installTap(onBus: 0, bufferSize: 4096, format: inputFormat) { [weak self] buffer, _ in
      self?.process(buffer)
    }
    engine.prepare()
    var startError: Error?
    do {
      try engine.start()
    } catch {
      startError = error
    }
    lock.unlock()
    if let error = startError {
      stop(reason: "interrupted", message: "engine restart: \(error.localizedDescription)")
    } else {
      mark("engine restarted, input \(Int(inputFormat.sampleRate)) Hz")
    }
  }

  private func observe(engine: AVAudioEngine) {
    let center = NotificationCenter.default
    let session = AVAudioSession.sharedInstance()
    observers = [
      center.addObserver(
        forName: AVAudioSession.interruptionNotification, object: session, queue: nil
      ) { [weak self] notification in
        let raw = notification.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt
        if raw.flatMap(AVAudioSession.InterruptionType.init(rawValue:)) == .began {
          self?.controlQueue.async {
            self?.stop(reason: "interrupted", message: "interrupted by the system (a call, Siri…)")
          }
        }
      },
      center.addObserver(
        forName: AVAudioSession.mediaServicesWereResetNotification, object: session, queue: nil
      ) { [weak self] _ in
        self?.controlQueue.async {
          self?.stop(reason: "failed", message: "the media services were reset")
        }
      },
      // AirPods connected, a cable pulled: the engine stops and its format may change.
      center.addObserver(
        forName: .AVAudioEngineConfigurationChange, object: engine, queue: nil
      ) { [weak self] _ in
        self?.controlQueue.async { self?.restartAfterConfigurationChange() }
      },
      center.addObserver(
        forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: nil
      ) { [weak self] _ in
        self?.controlQueue.async {
          self?.stop(reason: "interrupted")
        }
      },
    ]
  }

  private func process(_ buffer: AVAudioPCMBuffer) {
    // Short work under the lock: one conversion. `stop` takes the same lock, so a callback
    // either finishes sending its audio before `stop` or sees that recording is over.
    lock.lock()
    defer { lock.unlock() }
    guard isRecording, var converter = converter, let target = targetFormat else { return }
    buffersReceived += 1
    if buffersReceived == 1 {
      mark("first buffer, \(Int(buffer.format.sampleRate)) Hz, \(buffer.format.channelCount) ch")
    }
    // The buffer may come in another format than the one the converter was made for (the route
    // changed between the query and the tap): the converter is made again for it (D64) rather
    // than fed a format it does not expect.
    if !converter.inputFormat.isEqual(buffer.format) {
      guard let rebuilt = AVAudioConverter(from: buffer.format, to: target) else {
        conversionErrors += 1
        lastNativeError = "no converter from \(buffer.format)"
        return
      }
      self.converter = rebuilt
      converter = rebuilt
      inputDescription =
        "\(Int(buffer.format.sampleRate)) Hz, \(buffer.format.channelCount) ch (rebuilt)"
    }

    let ratio = target.sampleRate / buffer.format.sampleRate
    let capacity = AVAudioFrameCount(Double(buffer.frameLength) * ratio) + 32
    guard let output = AVAudioPCMBuffer(pcmFormat: target, frameCapacity: capacity) else { return }

    var supplied = false
    var conversionError: NSError?
    // `.noDataNow` rather than `.endOfStream` keeps the resampler's state between taps.
    let status = converter.convert(to: output, error: &conversionError) { _, inputStatus in
      if supplied {
        inputStatus.pointee = .noDataNow
        return nil
      }
      supplied = true
      inputStatus.pointee = .haveData
      return buffer
    }
    guard status != .error, let channel = output.floatChannelData else {
      conversionErrors += 1
      consecutiveConversionErrors += 1
      lastNativeError = "conversion: \(conversionError?.localizedDescription ?? "no output")"
      if consecutiveConversionErrors == VoiceCaptureModule.maxConsecutiveConversionErrors {
        let message = "the microphone could not be converted to 16 kHz (\(lastNativeError))"
        // Not here: `stop` takes the lock this callback holds, and removes this very tap.
        controlQueue.async { [weak self] in self?.stop(reason: "failed", message: message) }
      }
      return
    }
    consecutiveConversionErrors = 0
    let count = Int(output.frameLength)
    if count == 0 { return }

    let samples = UnsafeBufferPointer(start: channel[0], count: count)
    pending.reserveCapacity(pending.count + count)
    for sample in samples {
      let clamped = max(-1, min(1, sample))
      pending.append(Int16(clamped * 32767))
      // The level: RMS and peak of each `levelSamples`, sent as soon as they are complete.
      levelSum += Double(clamped * clamped)
      levelPeak = max(levelPeak, abs(clamped))
      levelCount += 1
      if levelCount >= levelSamples {
        let rms = (levelSum / Double(levelCount)).squareRoot()
        sendEvent("onLevel", ["rms": rms, "peak": Double(levelPeak)])
        levelSum = 0
        levelPeak = 0
        levelCount = 0
      }
    }
    while pending.count >= chunkSamples {
      let chunk = Array(pending[0..<chunkSamples])
      pending.removeFirst(chunkSamples)
      // iPhones are little-endian: the bytes of the array are the samples the app expects.
      let data = chunk.withUnsafeBufferPointer { Data(buffer: $0) }
      sendEvent("onAudio", ["pcm": data.base64EncodedString()])
      chunksSent += 1
    }
  }

  /// Stops recording; `reason` (and `message`, what happened) is sent as `onEnd` when the module
  /// stopped by itself.
  private func stop(reason: String?, message: String? = nil) {
    lock.lock()
    guard isRecording else {
      lock.unlock()
      return
    }
    isRecording = false
    // No engine when a file was read instead of the microphone (`startFile`).
    let engine = self.engine
    let timer = fileTimer
    self.engine = nil
    self.fileTimer = nil
    self.converter = nil
    self.targetFormat = nil
    pending = []
    let toRemove = observers
    observers = []
    lock.unlock()
    mark("stopping (\(reason ?? "asked"))")

    for observer in toRemove {
      NotificationCenter.default.removeObserver(observer)
    }
    timer?.cancel()
    if let engine = engine {
      // Outside the lock: removing the tap may wait for a running callback, which needs it.
      engine.inputNode.removeTap(onBus: 0)
      engine.stop()
      try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }

    mark("stopped")

    if let reason = reason {
      if let message = message { remember(error: message) }
      sendEvent("onEnd", ["reason": reason, "message": message ?? reason])
    }
  }
}

final class MicrophoneNotGrantedException: Exception {
  override var reason: String { "The microphone is not granted" }
}

final class NoMicrophoneInputException: Exception {
  override var reason: String { "No microphone input is available" }
}

final class AudioFormatException: Exception {
  override var reason: String { "Could not convert the microphone to 16 kHz mono" }
}

final class FileOutsideProofFolderException: Exception {
  override var reason: String { "Only a WAV file of the app's voice-proof folder can be read" }
}
