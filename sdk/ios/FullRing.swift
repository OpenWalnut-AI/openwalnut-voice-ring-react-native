import Foundation
import UIKit
import CoreBluetooth
import Flutter
import FlutterPluginRegistrant

/// A main-thread headless session. Retain until close completes.
public final class FullRing {
    public typealias Reply = (String?, String?) -> Void
    private let engine = FlutterEngine(name: "ai.walnut.owvr", project: nil, allowHeadlessExecution: true)
    private let channel: FlutterMethodChannel
    private var observers = [NSObjectProtocol]()
    private var pending = [UUID: Reply]()
    private var permission: BluetoothPrompt?
    private var ready = false
    private var closed = false
    private var closing = false

    public init(account: String, events: @escaping (String) -> Void, opened: @escaping Reply) {
        precondition(Thread.isMainThread)
        channel = FlutterMethodChannel(name: "ai.walnut.owvr/full/v1", binaryMessenger: engine.binaryMessenger)
        let start = UUID()
        pending[start] = opened
        guard engine.run() else { destroy("Engine failed"); return }
        GeneratedPluginRegistrant.register(with: engine)
        channel.setMethodCallHandler { [weak self] call, result in
            result(nil)
            guard let self = self, !self.closing else { return }
            if call.method == "event", let json = call.arguments as? String { events(json) }
            if call.method == "ready" {
                let args = String(decoding: try! JSONEncoder().encode(["account": account]), as: UTF8.self)
                self.send("open", args) { [weak self] error, json in
                    guard let self = self, !self.closing else { return }
                    if let error = error { self.destroy(error); return }
                    self.ready = true
                    self.active(UIApplication.shared.applicationState == .active)
                    self.pending.removeValue(forKey: start)?(nil, json)
                }
            }
        }
        for (name, state) in [(UIApplication.didBecomeActiveNotification,true),
                              (UIApplication.didEnterBackgroundNotification,false)] {
            observers.append(NotificationCenter.default.addObserver(forName: name, object: nil, queue: .main) {
                [weak self] _ in self?.active(state)
            })
        }
        DispatchQueue.main.asyncAfter(deadline: .now() + 30) { [weak self] in
            if self?.ready == false { self?.destroy("Startup timed out") }
        }
    }

    private func active(_ value: Bool) {
        if ready && !closing {
            channel.invokeMethod("lifecycle", arguments: value ? "{\"active\":true}" : "{\"active\":false}")
        }
    }

    private func send(_ operation: String, _ json: String, _ reply: @escaping Reply) {
        let key = UUID()
        pending[key] = reply
        channel.invokeMethod(operation, arguments: json) { [weak self] result in
            guard let done = self?.pending.removeValue(forKey: key) else { return }
            if let error = result as? FlutterError { done(error.message ?? error.code, nil) }
            else if let json = result as? String { done(nil, json) }
            else { done("Invalid reply", nil) }
        }
    }

    private var recovering = false

    public func call(_ operation: String, _ json: String = "{}", reply: @escaping Reply) {
        precondition(Thread.isMainThread)
        guard ready && !closing && !["open","close","lifecycle"].contains(operation) else {
            reply("Client unavailable or reserved operation", nil); return
        }
        if operation == "recoverRecording" {
            guard !recovering,
                  let args = try? JSONSerialization.jsonObject(with: Data(json.utf8)) as? [String: Any],
                  let consent = args["consent"] as? NSNumber,
                  CFGetTypeID(consent) == CFBooleanGetTypeID(), consent.boolValue else {
                reply("Recovery pending or missing consent", nil)
                return
            }
            recovering = true
            let finish: Reply = { [weak self] error, result in
                self?.recovering = false
                reply(error, result)
            }
            send("readHid", "{}") { [weak self] error, _ in
                guard let self, error == nil else {
                    finish(error ?? "Client unavailable", nil)
                    return
                }
                self.call("resetHold", json, reply: finish)
            }
            return
        }
        // Ask from the foreground host before delegating to the headless engine.
        if operation == "prepare", CBManager.authorization == .notDetermined,
           let options = try? JSONSerialization.jsonObject(with: Data(json.utf8)) as? [String: Any],
           options["request"] as? Bool == true {
            guard permission == nil else { reply("Bluetooth request pending", nil); return }
            let prompt = BluetoothPrompt()
            permission = prompt
            prompt.start { [weak self] allowed in
                guard let self = self else { return }
                self.permission = nil
                guard allowed, self.ready, !self.closing else {
                    reply("Bluetooth access unavailable", nil)
                    return
                }
                self.send(operation, json, reply)
            }
            return
        }
        send(operation, json, reply)
    }

    public func close(_ reply: @escaping Reply) {
        precondition(Thread.isMainThread)
        guard !closing else { reply("Already closing", nil); return }
        closing = true
        guard ready else { destroy("Closed during startup"); reply(nil,"{}"); return }
        send("close","{}") { [weak self] error, json in
            self?.destroy("Closed")
            reply(error,json)
        }
        DispatchQueue.main.asyncAfter(deadline: .now()+12) { [weak self] in self?.destroy("Shutdown timed out") }
    }

    private func destroy(_ reason: String) {
        guard !closed else { return }
        closing = true
        closed = true
        permission?.finish(false)
        for observer in observers { NotificationCenter.default.removeObserver(observer) }
        channel.setMethodCallHandler(nil)
        engine.destroyContext()
        let callbacks = pending
        pending.removeAll()
        for callback in callbacks.values { callback(reason,nil) }
    }
}


private final class BluetoothPrompt: NSObject, CBCentralManagerDelegate {
    private var manager: CBCentralManager?
    private var completion: ((Bool) -> Void)?

    func start(_ callback: @escaping (Bool) -> Void) {
        completion = callback
        manager = CBCentralManager(delegate: self, queue: .main,
            options: [CBCentralManagerOptionShowPowerAlertKey: false])
        DispatchQueue.main.asyncAfter(deadline: .now() + 30) { [weak self] in
            self?.finish(false)
        }
    }

    func centralManagerDidUpdateState(_ central: CBCentralManager) {
        guard central.state != .unknown, central.state != .resetting,
              CBManager.authorization != .notDetermined else { return }
        finish(CBManager.authorization == .allowedAlways)
    }

    func finish(_ allowed: Bool) {
        let callback = completion
        completion = nil
        manager?.delegate = nil
        manager = nil
        callback?(allowed)
    }
}
