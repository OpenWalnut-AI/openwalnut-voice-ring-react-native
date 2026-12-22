import Foundation
import UIKit
import Flutter
import FlutterPluginRegistrant

/// A main-thread headless session. Retain until close completes.
public final class FullRing {
    public typealias Reply = (String?, String?) -> Void
    private let engine = FlutterEngine(name: "ai.walnut.iz16", project: nil, allowHeadlessExecution: true)
    private let channel: FlutterMethodChannel
    private var observers = [NSObjectProtocol]()
    private var pending = [UUID: Reply]()
    private var ready = false
    private var closed = false
    private var closing = false

    public init(account: String, events: @escaping (String) -> Void, opened: @escaping Reply) {
        precondition(Thread.isMainThread)
        channel = FlutterMethodChannel(name: "ai.walnut.iz16/full/v1", binaryMessenger: engine.binaryMessenger)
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

    public func call(_ operation: String, _ json: String = "{}", reply: @escaping Reply) {
        precondition(Thread.isMainThread)
        guard ready && !closing && !["open","close","lifecycle"].contains(operation) else {
            reply("Client unavailable or reserved operation", nil); return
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
        for observer in observers { NotificationCenter.default.removeObserver(observer) }
        channel.setMethodCallHandler(nil)
        engine.destroyContext()
        let callbacks = pending
        pending.removeAll()
        for callback in callbacks.values { callback(reason,nil) }
    }
}
