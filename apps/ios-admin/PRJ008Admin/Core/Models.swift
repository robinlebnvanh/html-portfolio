import Foundation

struct AdminUser: Codable, Identifiable, Equatable {
    let id: Int
    let email: String
    let role: String
}

struct LoginRequest: Encodable {
    let email: String
    let password: String
}

struct LoginResponse: Decodable {
    let accessToken: String
    let tokenType: String
    let user: AdminUser
}

struct CurrentUserResponse: Decodable {
    let user: AdminUser
}

struct CleaningShift: Codable, Identifiable, Equatable {
    let id: Int
    let date: String
    let start: String
    let end: String
    let breakMin: Int
    let address: String
    let rate: Double
    let hours: Double
    let amount: Double
    let note: String?
    let createdAt: String
    let updatedAt: String
}

struct ShiftPayload: Encodable, Equatable {
    let date: String
    let start: String
    let end: String
    let breakMin: Int
    let address: String
    let rate: Double
    let note: String?
}

struct ShiftsResponse: Decodable {
    let total: Int
    let shifts: [CleaningShift]
}

struct ShiftResponse: Decodable {
    let shift: CleaningShift
}

struct WeeklyPayment: Codable, Identifiable, Equatable {
    let id: Int
    let weekStart: String
    let weekEnd: String
    let receivedAmount: Double
    let paidAt: String
    let paymentMethod: String?
    let note: String?
    let createdAt: String
    let updatedAt: String
}

struct WeeklyPaymentPayload: Encodable, Equatable {
    let receivedAmount: Double
    let paidAt: String
    let paymentMethod: String?
    let note: String?
}

struct WeeklyPaymentsResponse: Decodable {
    let total: Int
    let payments: [WeeklyPayment]
}

struct WeeklyPaymentResponse: Decodable {
    let payment: WeeklyPayment
}

enum PayrollState: String, Equatable {
    case unpaid
    case paid
    case underpaid
    case overpaid

    var label: String {
        switch self {
        case .unpaid: "Chưa nhận"
        case .paid: "Đã nhận đủ"
        case .underpaid: "Nhận thiếu"
        case .overpaid: "Nhận thừa"
        }
    }

    var needsAttention: Bool { self != .paid }
}

struct WeeklySummary: Identifiable, Equatable {
    var id: String { weekStart }
    let weekStart: String
    let weekEnd: String
    let shifts: [CleaningShift]
    let payment: WeeklyPayment?

    var expectedAmount: Double { shifts.reduce(0) { $0 + $1.amount } }
    var totalHours: Double { shifts.reduce(0) { $0 + $1.hours } }
    var difference: Double { (payment?.receivedAmount ?? 0) - expectedAmount }

    var state: PayrollState {
        guard payment != nil else { return .unpaid }
        if abs(difference) < 0.01 { return .paid }
        return difference < 0 ? .underpaid : .overpaid
    }
}

extension Array where Element == CleaningShift {
    func weeklySummaries(payments: [WeeklyPayment]) -> [WeeklySummary] {
        let paymentByWeek = Dictionary(uniqueKeysWithValues: payments.map { ($0.weekStart, $0) })
        let grouped = Dictionary(grouping: self) { AppDate.weekStart(for: $0.date) }

        return grouped.map { weekStart, shifts in
            WeeklySummary(
                weekStart: weekStart,
                weekEnd: AppDate.weekEnd(for: weekStart),
                shifts: shifts.sorted { ($0.date, $0.start) > ($1.date, $1.start) },
                payment: paymentByWeek[weekStart]
            )
        }
        .sorted {
            if $0.state.needsAttention != $1.state.needsAttention {
                return $0.state.needsAttention
            }
            return $0.weekStart > $1.weekStart
        }
    }
}

enum AppDate {
    static let brisbane = TimeZone(identifier: "Australia/Brisbane") ?? .current

    static let apiDate: DateFormatter = {
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = brisbane
        formatter.dateFormat = "yyyy-MM-dd"
        return formatter
    }()

    static let apiTime: DateFormatter = {
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.timeZone = brisbane
        formatter.dateFormat = "HH:mm"
        return formatter
    }()

    static let displayDate: DateFormatter = {
        let formatter = DateFormatter()
        formatter.calendar = Calendar(identifier: .gregorian)
        formatter.locale = Locale(identifier: "vi_VN")
        formatter.timeZone = brisbane
        formatter.dateFormat = "dd/MM/yyyy"
        return formatter
    }()

    static func date(from value: String) -> Date {
        apiDate.date(from: value) ?? Date()
    }

    static func time(from value: String, on date: Date = Date()) -> Date {
        guard let parsed = apiTime.date(from: value) else { return date }
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = brisbane
        let components = calendar.dateComponents([.hour, .minute], from: parsed)
        return calendar.date(bySettingHour: components.hour ?? 0, minute: components.minute ?? 0, second: 0, of: date) ?? date
    }

    static func weekStart(for value: String) -> String {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = brisbane
        calendar.firstWeekday = 2
        let date = date(from: value)
        let weekday = calendar.component(.weekday, from: date)
        let daysSinceMonday = (weekday + 5) % 7
        let monday = calendar.date(byAdding: .day, value: -daysSinceMonday, to: date) ?? date
        return apiDate.string(from: monday)
    }

    static func weekEnd(for weekStart: String) -> String {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = brisbane
        let monday = date(from: weekStart)
        return apiDate.string(from: calendar.date(byAdding: .day, value: 6, to: monday) ?? monday)
    }

    static func short(_ value: String) -> String {
        let date = date(from: value)
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "vi_VN")
        formatter.timeZone = brisbane
        formatter.dateFormat = "dd/MM"
        return formatter.string(from: date)
    }
}

extension Double {
    var aud: String {
        let formatter = NumberFormatter()
        formatter.numberStyle = .currency
        formatter.currencyCode = "AUD"
        formatter.locale = Locale(identifier: "en_AU")
        return formatter.string(from: NSNumber(value: self)) ?? "A$0.00"
    }
}
