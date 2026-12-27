import SwiftUI

struct ContentView: View {
    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()
            WebViewContainer(initialURL: URL(string: "https://m.youtube.com")!)
                .ignoresSafeArea(.container, edges: .bottom)
        }
    }
}
