import SwiftUI

struct PayrollView: View {
    @EnvironmentObject private var session: AppSession
    @State private var filter: PayrollFilter = .needsAttention
    @State private var showAll = false
    @State private var selectedSummary: WeeklySummary?

    private enum PayrollFilter: String, CaseIterable, Identifiable {
        case needsAttention = "Cần xử lý"
        case paid = "Đã nhận"
        case all = "Tất cả"
        var id: String { rawValue }
    }

    private var filtered: [WeeklySummary] {
        session.weeklySummaries.filter { summary in
            switch filter {
            case .needsAttention: summary.state.needsAttention
            case .paid: summary.state == .paid
            case .all: true
            }
        }
    }

    private var visible: [WeeklySummary] { showAll ? filtered : Array(filtered.prefix(6)) }

    var body: some View {
        NavigationStack {
            List {
                Section {
                    SummaryStrip(shifts: session.shifts)
                        .listRowInsets(EdgeInsets())
                        .listRowBackground(Color.clear)
                }

                Section {
                    Picker("Trạng thái", selection: $filter) {
                        ForEach(PayrollFilter.allCases) { Text($0.rawValue).tag($0) }
                    }
                    .pickerStyle(.segmented)
                    .onChange(of: filter) { _, _ in showAll = false }
                }

                Section("Thứ Hai – Chủ Nhật") {
                    if visible.isEmpty {
                        ContentUnavailableView(
                            filter == .needsAttention ? "Không có kỳ lương cần xử lý" : "Không có kỳ lương phù hợp",
                            systemImage: "calendar.badge.checkmark"
                        )
                    } else {
                        ForEach(visible) { summary in
                            Button { selectedSummary = summary } label: {
                                PayrollRow(summary: summary)
                            }
                            .buttonStyle(.plain)
                        }
                        if filtered.count > 6 {
                            Button(showAll ? "Thu gọn" : "Xem thêm \(filtered.count - visible.count) tuần") {
                                withAnimation { showAll.toggle() }
                            }
                            .frame(maxWidth: .infinity)
                        }
                    }
                }
            }
            .navigationTitle("Kỳ lương")
            .toolbar { SessionToolbar() }
            .refreshable { await session.refresh() }
            .overlay {
                if session.isLoading && session.shifts.isEmpty { ProgressView("Đang tải dữ liệu…") }
            }
            .sheet(item: $selectedSummary) { summary in
                PaymentEditorView(summary: summary)
            }
        }
    }
}

private struct PayrollRow: View {
    let summary: WeeklySummary

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(alignment: .firstTextBaseline) {
                Text("\(AppDate.short(summary.weekStart))–\(AppDate.short(summary.weekEnd))")
                    .font(.headline)
                Spacer()
                StatusBadge(state: summary.state)
            }
            HStack(spacing: 6) {
                Text("\(summary.shifts.count) ca")
                Text("•")
                Text("\(summary.totalHours.formatted(.number.precision(.fractionLength(2)))) giờ")
                Text("•")
                Text(summary.expectedAmount.aud).fontWeight(.semibold)
            }
            .font(.subheadline)
            .foregroundStyle(.secondary)

            if let payment = summary.payment {
                Text("Thực nhận \(payment.receivedAmount.aud) · \(AppDate.displayDate.string(from: AppDate.date(from: payment.paidAt)))")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }
        }
        .padding(.vertical, 5)
    }
}

struct StatusBadge: View {
    let state: PayrollState

    private var color: Color {
        switch state {
        case .paid: .green
        case .unpaid: .orange
        case .underpaid: .red
        case .overpaid: .blue
        }
    }

    var body: some View {
        Text(state.label)
            .font(.caption2.bold())
            .foregroundStyle(color)
            .padding(.horizontal, 8)
            .padding(.vertical, 4)
            .background(color.opacity(0.12), in: Capsule())
    }
}
