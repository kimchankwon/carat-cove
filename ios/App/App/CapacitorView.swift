import SwiftUI
import Capacitor
import WebKit

final class GameViewController: CAPBridgeViewController, WKScriptMessageHandler {
    override func capacitorDidLoad() {
        // Web audio follows the silent switch unless the page asks for playback. Only the app asks: the website is unchanged.
        let sound = WKUserScript(
            source: "if (navigator.audioSession) navigator.audioSession.type = 'playback';",
            injectionTime: .atDocumentStart,
            forMainFrameOnly: true
        )
        webView?.configuration.userContentController.addUserScript(sound)
        webView?.scrollView.bounces = false
        webView?.configuration.userContentController.add(self, name: "keepFile")
    }

    // Saved islands and concert photos: a web view can't download, so offer the share sheet. See src/files.ts.
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard let body = message.body as? [String: String],
              let name = body["name"].map({ ($0 as NSString).lastPathComponent }), !name.isEmpty,
              let data = body["data"].flatMap({ Data(base64Encoded: $0) }) else { return }
        let file = FileManager.default.temporaryDirectory.appendingPathComponent(name)
        do {
            try data.write(to: file, options: .atomic)
        } catch {
            let alert = UIAlertController(title: "Couldn't save the file", message: "\(error.localizedDescription) Free up some space, then try again.", preferredStyle: .alert)
            alert.addAction(UIAlertAction(title: "OK", style: .default))
            present(alert, animated: true)
            return
        }
        let sheet = UIActivityViewController(activityItems: [file], applicationActivities: nil)
        sheet.popoverPresentationController?.sourceView = view
        present(sheet, animated: true)
    }
}

struct CapacitorView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> CAPBridgeViewController {
        GameViewController()
    }

    func updateUIViewController(_ controller: CAPBridgeViewController, context: Context) {}
}
