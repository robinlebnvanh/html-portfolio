import SwiftUI

struct ShiftEditorView: View {
    @EnvironmentObject private var session: AppSession
    @Environment(\.dismiss) private var dismiss
    let shift: CleaningShift?

    @State private var date: Date
    @State private var start: Date
    @State private var end: Date
    @State private var breakMinutes: Int
    @State private var rate: Double
    @State private var address: String
    @State private var note: String

    init(shift: CleaningShift?) {
        self.shift = shift
        let baseDate = shift.map { AppDate.date(from: $0.date) } ?? Date()
        _date = State(initialValue: baseDate)
        _start = State(initialValue: shift.map { AppDate.time(from: $0.start, on: baseDate) } ?? AppDate.time(from: "09:00", on: baseDate))
        _end = State(initialValue: shift.map { AppDate.time(from: $0.end, on: baseDate) } ?? AppDate.time(from: "12:00", on: baseDate))
        _breakMinutes = State(initialValue: shift?.breakMin ?? 0)
        _rate = State(initialValue: shift?.rate ?? 40)
        _address = State(initialValue: shift?.address ?? "")
        _note = State(initialValue: shift?.note ?? "")
    }

    private var totalMinutes: Int {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = AppDate.brisbane
        let startMinutes = calendar.component(.hour, from: start) * 60 + calendar.component(.minute, from: start)
        let endMinutes = calendar.component(.hour, from: end) * 60 + calendar.component(.minute, from: end)
        let raw = endMinutes > startMinutes ? endMinutes - startMinutes : endMinutes + 1440 - startMinutes
        return raw - breakMinutes
    }

    private var previewHours: Double { max(0, Double(totalMinutes) / 60) }
    private var isValid: Bool {
        !address.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty && totalMinutes > 0 && rate >= 0
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("Thời gian") {
                    DatePicker("Ngày làm", selection: $date, displayedComponents: .date)
                    DatePicker("Bắt đầu", selection: $start, displayedComponents: .hourAndMinute)
                    DatePicker("Kết thúc", selection: $end, displayedComponents: .hourAndMinute)
                    Stepper("Nghỉ: \(breakMinutes) phút", value: $breakMinutes, in: 0...1440, step: 5)
                }

                Section("Công việc") {
                    TextField("Địa chỉ / Suburb", text: $address)
                    TextField("Đơn giá AUD/giờ", value: $rate, format: .number.precision(.fractionLength(2)))
                        .keyboardType(.decimalPad)
                    TextField("Ghi chú", text: $note, axis: .vertical)
                        .lineLimit(2...5)
                }

                Section("Dự tính") {
                    LabeledContent("Giờ làm", value: previewHours.formatted(.number.precision(.fractionLength(2))))
                    LabeledContent("Thu nhập", value: (previewHours * rate).aud)
                    if totalMinutes <= 0 {
                        Label("Thời gian nghỉ phải ngắn hơn tổng thời gian ca.", systemImage: "exclamationmark.triangle.fill")
                            .foregroundStyle(.red)
                    }
                }
            }
            .navigationTitle(shift == nil ? "Thêm ca làm" : "Chỉnh sửa ca")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) { Button("Hủy") { dismiss() } }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Lưu") { save() }
                        .disabled(!isValid || session.isLoading)
                }
            }
        }
    }

    private func save() {
        let trimmedNote = note.trimmingCharacters(in: .whitespacesAndNewlines)
        let payload = ShiftPayload(
            date: AppDate.apiDate.string(from: date),
            start: AppDate.apiTime.string(from: start),
            end: AppDate.apiTime.string(from: end),
            breakMin: breakMinutes,
            address: address.trimmingCharacters(in: .whitespacesAndNewlines),
            rate: rate,
            note: trimmedNote.isEmpty ? nil : trimmedNote
        )
        Task {
            if await session.saveShift(payload, id: shift?.id) { dismiss() }
        }
    }
}
