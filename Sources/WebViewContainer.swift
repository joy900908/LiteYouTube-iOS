import SwiftUI
import WebKit
import AVFoundation

struct WebViewContainer: UIViewRepresentable {
    let initialURL: URL

    func makeCoordinator() -> Coordinator {
        Coordinator()
    }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.allowsPictureInPictureMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.allowsAirPlayForMediaPlayback = true

        let ucc = WKUserContentController()
        // Inject adblock.js at documentStart, zoom.js (fullscreen + swipe-to-seek) at documentEnd
        if let adblock = loadBundleScript(named: "adblock") {
            ucc.addUserScript(WKUserScript(source: adblock, injectionTime: .atDocumentStart, forMainFrameOnly: false))
        }
        if let zoom = loadBundleScript(named: "zoom") {
            ucc.addUserScript(WKUserScript(source: zoom, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        }
        // Keep video playing when app goes to background (override Page Visibility API)
        let bgScript = """
        (function() {
          Object.defineProperty(document, 'hidden', { get: function() { return false; }, configurable: true });
          Object.defineProperty(document, 'visibilityState', { get: function() { return 'visible'; }, configurable: true });
          document.addEventListener('visibilitychange', function(e) { e.stopImmediatePropagation(); }, true);
        })();
        """
        ucc.addUserScript(WKUserScript(source: bgScript, injectionTime: .atDocumentStart, forMainFrameOnly: false))
        config.userContentController = ucc

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        webView.allowsBackForwardNavigationGestures = true
        webView.isOpaque = false
        webView.backgroundColor = .black
        webView.scrollView.backgroundColor = .black
        webView.customUserAgent = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1"

        context.coordinator.webView = webView
        context.coordinator.observeAppLifecycle()

        // Compile Safari Content Blocker rules to block ad network requests at WebKit level
        let blockRules = """
        [
          {"trigger":{"url-filter":".*doubleclick\\\\.net.*"},"action":{"type":"block"}},
          {"trigger":{"url-filter":".*googlesyndication\\\\.com.*"},"action":{"type":"block"}},
          {"trigger":{"url-filter":".*googleadservices\\\\.com.*"},"action":{"type":"block"}},
          {"trigger":{"url-filter":".*youtube\\\\.com/pagead/.*"},"action":{"type":"block"}},
          {"trigger":{"url-filter":".*youtube\\\\.com/api/stats/ads.*"},"action":{"type":"block"}},
          {"trigger":{"url-filter":".*youtube\\\\.com/ptracking.*"},"action":{"type":"block"}},
          {"trigger":{"url-filter":".*youtube\\\\.com/get_midroll_info.*"},"action":{"type":"block"}}
        ]
        """
        WKContentRuleListStore.default().compileContentRuleList(
            forIdentifier: "LiteYouTubeAdBlockRules",
            encodedContentRuleList: blockRules
        ) { ruleList, _ in
            if let ruleList = ruleList {
                webView.configuration.userContentController.add(ruleList)
            }
            webView.load(URLRequest(url: initialURL))
        }
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    private func loadBundleScript(named name: String) -> String? {
        guard let url = Bundle.main.url(forResource: name, withExtension: "js"),
              let content = try? String(contentsOf: url, encoding: .utf8) else {
            return nil
        }
        return content
    }

    class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate {
        weak var webView: WKWebView?
        private var bgObserver: NSObjectProtocol?

        func observeAppLifecycle() {
            bgObserver = NotificationCenter.default.addObserver(
                forName: UIApplication.didEnterBackgroundNotification,
                object: nil,
                queue: .main
            ) { [weak self] _ in
                // Resume playback if iOS WebKit pauses the video on background transition
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) {
                    self?.webView?.evaluateJavaScript(
                        "var v = document.querySelector('video'); if (v && v.paused && !v.ended) { v.play().catch(function(){}); }",
                        completionHandler: nil
                    )
                }
            }
        }

        deinit {
            if let obs = bgObserver {
                NotificationCenter.default.removeObserver(obs)
            }
        }

        func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
            if navigationAction.targetFrame == nil {
                webView.load(navigationAction.request)
            }
            return nil
        }
    }
}
