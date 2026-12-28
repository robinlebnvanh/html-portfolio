import SwiftUI

@main
struct PRJ008AdminApp: App {
    @StateObject private var session = AppSession()

    var body: some Scene {
        WindowGroup {
            Group {
                if session.isRestoring {
                    ProgressView("Đang khôi phục phiên đăng nhập…")
                } else if session.user == nil {
                    LoginView()
                } else {
                    AdminRootView()
                }
            }
            .environmentObject(session)
            .task {
                if session.isRestoring { await session.restore() }
            }
        }
    }
}
