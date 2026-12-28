import Foundation

@MainActor
final class AppSession: ObservableObject {
    @Published private(set) var user: AdminUser?
    @Published private(set) var shifts: [CleaningShift] = []
    @Published private(set) var payments: [WeeklyPayment] = []
    @Published private(set) var isRestoring = true
    @Published private(set) var isLoading = false
    @Published var errorMessage: String?

    private var token: String?
    private let baseURL: URL

    init(baseURL: URL = APIClient.productionBaseURL) {
        self.baseURL = baseURL
    }

    var weeklySummaries: [WeeklySummary] { shifts.weeklySummaries(payments: payments) }

    func restore() async {
        defer { isRestoring = false }
        guard let storedToken = KeychainStore.loadToken() else { return }
        token = storedToken
        do {
            let response: CurrentUserResponse = try await client.request("/api/v1/auth/me")
            user = response.user
            await refresh()
        } catch {
            clearSession()
        }
    }

    func signIn(email: String, password: String) async -> Bool {
        isLoading = true
        errorMessage = nil
        defer { isLoading = false }
        do {
            let response: LoginResponse = try await APIClient(baseURL: baseURL).request(
                "/api/v1/auth/login",
                method: "POST",
                body: LoginRequest(email: email, password: password)
            )
            try KeychainStore.saveToken(response.accessToken)
            token = response.accessToken
            user = response.user
            await refresh()
            return true
        } catch {
            errorMessage = localized(error)
            clearSession()
            return false
        }
    }

    func logout() async {
        try? await client.requestNoContent("/api/v1/auth/logout", method: "POST")
        clearSession()
    }

    func refresh() async {
        guard token != nil else { return }
        isLoading = true
        errorMessage = nil
        defer { isLoading = false }
        do {
            async let shiftResponse: ShiftsResponse = client.request("/api/v1/admin/shifts")
            async let paymentResponse: WeeklyPaymentsResponse = client.request("/api/v1/admin/weekly-payments")
            let (loadedShifts, loadedPayments) = try await (shiftResponse, paymentResponse)
            shifts = loadedShifts.shifts
            payments = loadedPayments.payments
        } catch {
            handle(error)
        }
    }

    func saveShift(_ payload: ShiftPayload, id: Int?) async -> Bool {
        isLoading = true
        errorMessage = nil
        defer { isLoading = false }
        do {
            let _: ShiftResponse = try await client.request(
                id.map { "/api/v1/admin/shifts/\($0)" } ?? "/api/v1/admin/shifts",
                method: id == nil ? "POST" : "PATCH",
                body: payload
            )
            await refresh()
            return true
        } catch {
            handle(error)
            return false
        }
    }

    func deleteShift(id: Int) async {
        do {
            try await client.requestNoContent("/api/v1/admin/shifts/\(id)", method: "DELETE")
            await refresh()
        } catch {
            handle(error)
        }
    }

    func savePayment(weekStart: String, payload: WeeklyPaymentPayload) async -> Bool {
        isLoading = true
        errorMessage = nil
        defer { isLoading = false }
        do {
            let _: WeeklyPaymentResponse = try await client.request(
                "/api/v1/admin/weekly-payments/\(weekStart)",
                method: "PUT",
                body: payload
            )
            await refresh()
            return true
        } catch {
            handle(error)
            return false
        }
    }

    func deletePayment(weekStart: String) async -> Bool {
        isLoading = true
        errorMessage = nil
        defer { isLoading = false }
        do {
            try await client.requestNoContent("/api/v1/admin/weekly-payments/\(weekStart)", method: "DELETE")
            await refresh()
            return true
        } catch {
            handle(error)
            return false
        }
    }

    private var client: APIClient { APIClient(baseURL: baseURL, token: token) }

    private func handle(_ error: Error) {
        errorMessage = localized(error)
        if let apiError = error as? APIClientError, apiError.isUnauthorized { clearSession() }
    }

    private func localized(_ error: Error) -> String {
        (error as? LocalizedError)?.errorDescription ?? error.localizedDescription
    }

    private func clearSession() {
        KeychainStore.deleteToken()
        token = nil
        user = nil
        shifts = []
        payments = []
    }
}
