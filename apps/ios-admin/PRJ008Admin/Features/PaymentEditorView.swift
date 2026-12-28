import SwiftUI

struct PaymentEditorView: View {
    @EnvironmentObject private var session: AppSession
    @Environment(\.dismiss) private var dismiss
    let summary: WeeklySummary

    @State private var amount: Double
    @State private var paidAt: Date
    @State private var method: String
    @State private var note: String
    @State private var confirmingDelete = false

    init(summary: WeeklySummary) {
        self.summary = summary
        _amount = State(initialValue: summary.payment?.receivedAmount ?? summary.expectedAmount)
        _paidAt = State(initialValue: summary.payment.map { AppDate.date(from: $0.paidAt) } ?? Date())
        _method = State(initialValue: summary.payment?.paymentMethod ?? "bank_transfer")
        _note = State(initialValue: summary.payment?.note ?? "")
    }

    private var difference: Double { amount - summary.expectedAmount }

    var body: some View {
        NavigationStack {
            Form {
                Section("Kỳ lương") {
                    LabeledContent("Tuần", value: "\(AppDate.short(summary.weekStart))–\(AppDate.short(summary.weekEnd))")
                    LabeledContent("Dự kiến", value: summary.expectedAmount.aud)
                    LabeledContent("Số ca", value: "\(summary.shifts.count)")
                }

                Section("Thực nhận") {
                    TextField("Số tiền", value: $amount, format: .number.precision(.fractionLength(2)))
                        .keyboardType(.decimalPad)
                    DatePicker("Ngày nhận", selection: $paidAt, displayedComponents: .date)
                    Picker("Phương thức", selection: $method) {
                        Text("Chuyển khoản").tag("bank_transfer")
                        Text("Tiền mặt").tag("cash")
                        Text("Khác").tag("other")
                    }
                    TextField("Ghi chú", text: $note, axis: .vertical)
                        .lineLimit(2...5)
                }

                Section {
                    HStack {
                        Text("Chênh lệch")
                        Spacer()
                        Text(difference.aud)
                            .foregroundStyle(abs(difference) < 0.01 ? .green : difference < 0 ? .red : .blue)
                            .fontWeight(.semibold)
                    }
                }

                if summary.payment != nil {
                    Section {
                        Button("Đánh dấu chưa nhận", role: .destructive) { confirmingDelete = true }
                    }
                }
            }
            .navigationTitle(summary.payment == nil ? "Xác nhận lương" : "Chỉnh sửa lương")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Hủy") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Lưu") { save() }
                        .disabled(amount < 0 || session.isLoading)
                }
            }
            .confirmationDialog("Chuyển kỳ lương về chưa nhận?", isPresented: $confirmingDelete, titleVisibility: .visible) {
                Button("Đánh dấu chưa nhận", role: .destructive) {
                    Task {
                        if await session.deletePayment(weekStart: summary.weekStart) { dismiss() }
                    }
                }
            }
        }
    }

    private func save() {
        let payload = WeeklyPaymentPayload(
            receivedAmount: amount,
            paidAt: AppDate.apiDate.string(from: paidAt),
            paymentMethod: method,
            note: note.trimmingCharacters(in: .whitespacesAndNewlines).nilIfEmpty
        )
        Task {
            if await session.savePayment(weekStart: summary.weekStart, payload: payload) { dismiss() }
        }
    }
}

private extension String {
    var nilIfEmpty: String? { isEmpty ? nil : self }
}
