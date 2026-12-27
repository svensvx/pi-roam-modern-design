// The page in the WebKit of this Mac, the engine of the desktop app (Pi Roam.app is a WKWebView). The page gets the
// app's real channel (the message handler `piHost`) and the answers that the app gives, so it lays itself out around the
// buttons of a window. It is a window of its own, off the screen, and it does not touch Pi Roam.app.
//
//   swiftc -O stage/webkit.swift -o /tmp/look-webkit
//   /tmp/look-webkit <orders.json>
//
// `{ origin, token, scripts, pictures: [{ out, width, height, clip?, steps }] }`. A step
// is `[name, value, more?]`: open, js, wait, pause, click, type, key. WebKit takes no made-up pointer, so there is no
// hover. Each picture starts with an empty storage.
// It prints one line of JSON for each picture: the answers of its `js` steps.

import AppKit
import WebKit

struct Picture: Decodable {
	let out: String
	let width: Double
	let height: Double
	let clip: [Double]?
	let steps: [[String]]
}
struct Orders: Decodable {
	let origin: String
	let token: String
	let scripts: [String]
	let pictures: [Picture]
}
struct Failure: Error, CustomStringConvertible { let description: String }

/// The bar beside the buttons of the window: as `APP_AREA` in `app-window.ts`.
let bar = (x: 196, height: 44, right: 12)

/// A window that always says it is in front: so the page has the focus, a caret and its rings.
final class Front: NSWindow {
	override var isKeyWindow: Bool { true }
	override var isMainWindow: Bool { true }
	override var canBecomeKey: Bool { true }
}

@MainActor final class Host: NSObject, WKScriptMessageHandler {
	var sequence = 0
	func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
		guard let view = message.webView, let said = message.body as? [String: Any], said["kind"] as? String == "hello" else { return }
		sequence += 1
		let width = Int(view.bounds.width) - bar.x - bar.right
		view.evaluateJavaScript(
			"""
			window.dispatchEvent(new CustomEvent("pi-host", { detail: { kind: "hello", version: 1, sequence: \(sequence),
				values: { insets: { top: 0, right: 0, bottom: 0, left: 0 }, regions: [],
					titlebarArea: { x: \(bar.x), y: 0, width: \(width), height: \(bar.height) }, titlebarAreaInsetRight: \(bar.right) },
				capabilities: ["pointer", "route", "fileDrag"] } }))
			""", completionHandler: nil)
	}
}

@MainActor final class Stage {
	let window: Front
	let view: WKWebView
	let host = Host()
	let origin: String

	init(_ orders: Orders, _ picture: Picture) {
		origin = orders.origin
		let size = NSSize(width: picture.width, height: picture.height)
		let configuration = WKWebViewConfiguration()
		configuration.websiteDataStore = .nonPersistent()
		configuration.userContentController.add(host, name: "piHost")
		let quoted = String(data: try! JSONEncoder().encode(orders.token), encoding: .utf8)!
		for source in (orders.token.isEmpty ? [] : ["localStorage.setItem('pi.sign-in', \(quoted))"]) + orders.scripts {
			configuration.userContentController.addUserScript(
				WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true))
		}
		window = Front(
			contentRect: NSRect(origin: NSPoint(x: -9000, y: -9000), size: size), styleMask: [.borderless], backing: .buffered, defer: false)
		window.appearance = NSAppearance(named: .aqua)
		window.acceptsMouseMovedEvents = true
		view = WKWebView(frame: NSRect(origin: .zero, size: size), configuration: configuration)
		window.contentView = view
		window.orderBack(nil)
		window.makeFirstResponder(view)
	}

	func ask(_ body: String) async throws -> Any? {
		try await view.callAsyncJavaScript(body, arguments: [:], in: nil, contentWorld: .page)
	}
	func pause(_ ms: Double) async { try? await Task.sleep(nanoseconds: UInt64(ms * 1_000_000)) }
	func wait(_ expression: String) async throws {
		for _ in 0..<150 {
			if let yes = try? await ask("return Boolean(\(expression))") as? Bool, yes { return }
			await pause(100)
		}
		throw Failure(description: "never true: \(expression)")
	}
	/// The middle of an element in the window's coordinates, which count from the bottom.
	func middle(_ selector: String) async throws -> NSPoint {
		let quoted = String(data: try JSONEncoder().encode(selector), encoding: .utf8)!
		try await wait("document.querySelector(\(quoted)) !== null")
		let at = try await ask("const b = document.querySelector(\(quoted)).getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]") as! [Double]
		return NSPoint(x: at[0], y: view.bounds.height - at[1])
	}
	func mouse(_ type: NSEvent.EventType, _ at: NSPoint) -> NSEvent {
		NSEvent.mouseEvent(
			with: type, location: at, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime,
			windowNumber: window.windowNumber, context: nil, eventNumber: 0, clickCount: 1, pressure: 1)!
	}
	func play(_ step: [String]) async throws -> Any? {
		switch step[0] {
		case "open":
			view.load(URLRequest(url: URL(string: origin + step[1])!))
			await pause(400)
		case "js": return try await ask(step[1])
		case "wait": try await wait(step[1])
		case "pause": await pause(Double(step[1])!)
		case "click":
			let at = try await middle(step[1])
			view.mouseDown(with: mouse(.leftMouseDown, at))
			view.mouseUp(with: mouse(.leftMouseUp, at))
		case "type":
			let quoted = String(data: try JSONEncoder().encode(step[1]), encoding: .utf8)!
			_ = try await ask("document.execCommand('insertText', false, \(quoted))")
		case "key":
			let command = step.count > 2 && step[2] == "command"
			let codes: [String: (String, UInt16)] = [
				"Tab": ("\t", 48), "Enter": ("\r", 36), "Escape": ("\u{1b}", 53), "ArrowDown": ("\u{f701}", 125),
				"ArrowUp": ("\u{f700}", 126), "ArrowRight": ("\u{f703}", 124), "k": ("k", 40),
			]
			let (text, code) = codes[step[1]]!
			for type in [NSEvent.EventType.keyDown, .keyUp] {
				let event = NSEvent.keyEvent(
					with: type, location: .zero, modifierFlags: command ? .command : [], timestamp: ProcessInfo.processInfo.systemUptime,
					windowNumber: window.windowNumber, context: nil, characters: text, charactersIgnoringModifiers: text, isARepeat: false, keyCode: code)!
				if type == .keyDown { view.keyDown(with: event) } else { view.keyUp(with: event) }
			}
		default: throw Failure(description: "no step \(step[0])")
		}
		return nil
	}
	func shoot(_ picture: Picture) async throws {
		// In a window off the screen WebKit holds each transition at its start: the picture is of their end.
		_ = try await ask("for (const it of document.getAnimations()) if (it instanceof CSSTransition) it.finish()")
		let configuration = WKSnapshotConfiguration()
		if let clip = picture.clip { configuration.rect = CGRect(x: clip[0], y: clip[1], width: clip[2], height: clip[3]) }
		let image = try await view.takeSnapshot(configuration: configuration)
		let file = URL(fileURLWithPath: picture.out)
		try FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
		try NSBitmapImageRep(data: image.tiffRepresentation!)!.representation(using: .png, properties: [:])!.write(to: file)
	}
}

let app = NSApplication.shared
app.setActivationPolicy(.prohibited)
let orders = try JSONDecoder().decode(Orders.self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments[1])))
Task { @MainActor in
	for picture in orders.pictures {
		var answers: [Any] = []
		let stage = Stage(orders, picture)
		do {
			for step in picture.steps { if let answer = try await stage.play(step) { answers.append(answer) } }
			try await stage.shoot(picture)
		} catch { answers.append("FAILED \(error)") }
		let line = try! JSONSerialization.data(withJSONObject: [picture.out, answers], options: [.fragmentsAllowed])
		print(String(data: line, encoding: .utf8)!)
		stage.window.orderOut(nil)
	}
	exit(0)
}
app.run()
