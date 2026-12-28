import SwiftUI

struct ShiftHistoryView: View {
    @EnvironmentObject private var session: AppSession
    @State private var searchText = ""
    @State private var sort: ShiftSort = .newest
    @State private var paymentFilter: ShiftPaymentFilter = .all
    @State private var editorPresented = false
    @State private var editingShift: CleaningShift?
    @State private var pendingDelete: CleaningShift?

    private enum ShiftSort: String, CaseIterable, Identifiable {
        case newest = "Mới nhất"
        case oldest = "Cũ nhất"
        case amountDescending = "Thu nhập cao nhất"
        case hoursDescending = "Giờ làm nhiều nhất"
        var id: String { rawValue }
    }

    private enum ShiftPaymentFilter: String, CaseIterable, Identifiable {
        case all = "Tất cả"
        case unpaid = "Chưa nhận"
        case paid = "Đã nhận đủ"
        case difference = "Có chênh lệch"
        var id: String { rawValue }
    }

    private var displayedShifts: [CleaningShift] {
        let query = searchText.folding(options: [.diacriticInsensitive, .caseInsensitive], locale: .current)
        let filtered = session.shifts.filter { shift in
            let searchable = [shift.address, shift.note ?? "", shift.date, shift.start, shift.end]
                .joined(separator: " ")
                .folding(options: [.diacriticInsensitive, .caseInsensitive], locale: .current)
            let matchesQuery = query.isEmpty || searchable.contains(query)
            let state = state(for: shift)
            let matchesPayment: Bool = switch paymentFilter {
            case .all: true
            case .unpaid: state == .unpaid
            case .paid: state == .paid
            case .difference: state == .underpaid || state == .overpaid
            }
            return matchesQuery && matchesPayment
        }
        return filtered.sorted { first, second in
            switch sort {
            case .newest: (first.date, first.start, first.id) > (second.date, second.start, second.id)
            case .oldest: (first.date, first.start, first.id) < (second.date, second.start, second.id)
            case .amountDescending: first.amount > second.amount
            case .hoursDescending: first.hours > second.hours
            }
        }
    }

    var body: some View {
        NavigationStack {
            List {
                Section {
                    SummaryStrip(shifts: displayedShifts)
                        .listRowInsets(EdgeInsets())
                        .listRowBackground(Color.clear)
                }

                Section {
                    Picker("Trạng thái lương", selection: $paymentFilter) {
                        ForEach(ShiftPaymentFilter.allCases) { Text($0.rawValue).tag($0) }
                    }
                    Picker("Sắp xếp", selection: $sort) {
                        ForEach(ShiftSort.allCases) { Text($0.rawValue).tag($0) }
                    }
                }

                Section("\(displayedShifts.count) ca") {
                    if displayedShifts.isEmpty {
                        ContentUnavailableView.search(text: searchText)
                    } else {
                        ForEach(displayedShifts) { shift in
                            ShiftRow(shift: shift, state: state(for: shift))
                                .contentShape(Rectangle())
                                .onTapGesture { edit(shift) }
                                .swipeActions(edge: .trailing) {
                                    Button("Xóa", systemImage: "trash", role: .destructive) { pendingDelete = shift }
                                    Button("Sửa", systemImage: "pencil") { edit(shift) }
                                        .tint(.teal)
                                }
                        }
                    }
                }
            }
            .navigationTitle("Lịch sử ca")
            .searchable(text: $searchText, prompt: "Địa chỉ, ghi chú, ngày hoặc giờ")
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Button("Thêm ca", systemImage: "plus") {
                        editingShift = nil
                        editorPresented = true
                    }
                }
                SessionToolbar()
            }
            .refreshable { await session.refresh() }
            .sheet(isPresented: $editorPresented) {
                ShiftEditorView(shift: editingShift)
            }
            .confirmationDialog(
                "Xóa ca làm này?",
                isPresented: Binding(
                    get: { pendingDelete != nil },
                    set: { if !$0 { pendingDelete = nil } }
                ),
                titleVisibility: .visible,
                presenting: pendingDelete
            ) { shift in
                Button("Xóa ca", role: .destructive) {
                    pendingDelete = nil
                    Task { await session.deleteShift(id: shift.id) }
                }
            } message: { shift in
                Text("\(shift.address) · \(AppDate.displayDate.string(from: AppDate.date(from: shift.date)))")
            }
        }
    }

    private func edit(_ shift: CleaningShift) {
        editingShift = shift
        editorPresented = true
    }

    private func state(for shift: CleaningShift) -> PayrollState {
        session.weeklySummaries.first { $0.weekStart == AppDate.weekStart(for: shift.date) }?.state ?? .unpaid
    }
}

private struct ShiftRow: View {
    let shift: CleaningShift
    let state: PayrollState

    var body: some View {
        VStack(alignment: .leading, spacing: 9) {
            HStack(alignment: .firstTextBaseline) {
                Text(shift.address).font(.headline)
                Spacer()
                Text(shift.amount.aud).font(.headline.monospacedDigit())
            }
            HStack(spacing: 6) {
                Text(AppDate.displayDate.string(from: AppDate.date(from: shift.date)))
                Text("•")
                Text("\(shift.start)–\(shift.end)")
                Text("•")
                Text("\(shift.hours.formatted(.number.precision(.fractionLength(2)))) giờ")
            }
            .font(.subheadline)
            .foregroundStyle(.secondary)
            HStack {
                StatusBadge(state: state)
                if let note = shift.note, !note.isEmpty {
                    Text(note).font(.caption).foregroundStyle(.secondary).lineLimit(1)
                }
            }
        }
        .padding(.vertical, 5)
    }
}
