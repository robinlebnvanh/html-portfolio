import XCTest
@testable import PRJ008Admin

final class PayrollLogicTests: XCTestCase {
    func testWeeksStartOnMondayAndEndOnSunday() {
        XCTAssertEqual(AppDate.weekStart(for: "2026-12-27"), "2026-12-21")
        XCTAssertEqual(AppDate.weekStart(for: "2026-12-28"), "2026-12-28")
        XCTAssertEqual(AppDate.weekEnd(for: "2026-12-28"), "2027-01-03")
    }

    func testPaymentStatesAreDerivedFromExpectedAmount() {
        let shift = makeShift(amount: 300)
        let paid = makePayment(amount: 300)
        let under = makePayment(amount: 250)
        let over = makePayment(amount: 340)

        XCTAssertEqual(WeeklySummary(weekStart: "2026-12-28", weekEnd: "2027-01-03", shifts: [shift], payment: nil).state, .unpaid)
        XCTAssertEqual(WeeklySummary(weekStart: "2026-12-28", weekEnd: "2027-01-03", shifts: [shift], payment: paid).state, .paid)
        XCTAssertEqual(WeeklySummary(weekStart: "2026-12-28", weekEnd: "2027-01-03", shifts: [shift], payment: under).state, .underpaid)
        XCTAssertEqual(WeeklySummary(weekStart: "2026-12-28", weekEnd: "2027-01-03", shifts: [shift], payment: over).state, .overpaid)
    }

    func testWeeksNeedingAttentionArePinnedFirst() {
        let oldUnpaid = makeShift(id: 1, date: "2026-12-21", amount: 100)
        let recentPaid = makeShift(id: 2, date: "2026-12-28", amount: 200)
        let summaries = [oldUnpaid, recentPaid].weeklySummaries(payments: [makePayment(amount: 200)])

        XCTAssertEqual(summaries.map(\.weekStart), ["2026-12-21", "2026-12-28"])
    }

    private func makeShift(id: Int = 1, date: String = "2026-12-28", amount: Double) -> CleaningShift {
        CleaningShift(
            id: id, date: date, start: "09:00", end: "12:00", breakMin: 0,
            address: "Brisbane", rate: 100, hours: 3, amount: amount, note: nil,
            createdAt: "2026-12-28T00:00:00", updatedAt: "2026-12-28T00:00:00"
        )
    }

    private func makePayment(amount: Double) -> WeeklyPayment {
        WeeklyPayment(
            id: 1, weekStart: "2026-12-28", weekEnd: "2027-01-03",
            receivedAmount: amount, paidAt: "2026-12-28", paymentMethod: "bank_transfer",
            note: nil, createdAt: "2026-12-28T00:00:00", updatedAt: "2026-12-28T00:00:00"
        )
    }
}
