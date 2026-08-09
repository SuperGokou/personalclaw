import Testing
@testable import OpenClaw

struct AppLaunchPresentationPolicyTests {
    @Test func `normal launches allow automatic presentation`() {
        let policy = AppLaunchPresentationPolicy(arguments: ["菜鸡Bot"])

        #expect(policy.allowsAutomaticPresentation)
        #expect(policy.shouldAutoOpenChat(arguments: ["菜鸡Bot", "--chat"]))
        #expect(policy.shouldAutoOpenDashboard(arguments: ["菜鸡Bot", "--dashboard"]))
    }

    @Test func `background-only wins over automatic presentation flags`() {
        let arguments = ["菜鸡Bot", "--background-only", "--chat", "--dashboard"]
        let policy = AppLaunchPresentationPolicy(arguments: arguments)

        #expect(!policy.allowsAutomaticPresentation)
        #expect(!policy.shouldAutoOpenChat(arguments: arguments))
        #expect(!policy.shouldAutoOpenDashboard(arguments: arguments))
    }

    @Test func `attach-only does not change presentation behavior`() {
        let arguments = ["菜鸡Bot", "--attach-only", "--dashboard"]
        let policy = AppLaunchPresentationPolicy(arguments: arguments)

        #expect(policy.allowsAutomaticPresentation)
        #expect(policy.shouldAutoOpenDashboard(arguments: arguments))
    }
}
