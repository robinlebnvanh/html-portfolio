import SwiftUI

struct AdminRootView: View {
    @EnvironmentObject private var session: AppSession

    var body: some View {
        TabView {
            PayrollView()
                .tabItem { Label("Kỳ lương", systemImage: "calendar.badge.checkmark") }

            ShiftHistoryView()
                .tabItem { Label("Lịch sử ca", systemImage: "clock.arrow.circlepath") }
        }
        .tint(.teal)
        .alert("Không thể hoàn tất", isPresented: errorPresented) {
            Button("Đóng", role: .cancel) { session.errorMessage = nil }
        } message: {
            Text(session.errorMessage ?? "Đã xảy ra lỗi.")
        }
    }

    private var errorPresented: Binding<Bool> {
        Binding(
            get: { session.errorMessage != nil },
            set: { if !$0 { session.errorMessage = nil } }
        )
    }
}

struct SummaryStrip: View {
    let shifts: [CleaningShift]
    @AppStorage("shiftTaxRate") private var taxRate = 25.0

    private var income: Double { shifts.reduce(0) { $0 + $1.amount } }
    private var hours: Double { shifts.reduce(0) { $0 + $1.hours } }

    var body: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 10) {
                SummaryCard(title: "Thu nhập", value: income.aud, icon: "dollarsign.circle.fill")
                SummaryCard(title: "Giờ làm", value: hours.formatted(.number.precision(.fractionLength(2))), icon: "clock.fill")
                SummaryCard(title: "Thuế dự phòng", value: (income * taxRate / 100).aud, icon: "shield.fill")
                SummaryCard(title: "Sau dự phòng", value: (income * (1 - taxRate / 100)).aud, icon: "banknote.fill")
            }
            .padding(.horizontal)
        }
    }
}

private struct SummaryCard: View {
    let title: String
    let value: String
    let icon: String

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Label(title, systemImage: icon)
                .font(.caption.weight(.semibold))
                .foregroundStyle(.secondary)
            Text(value)
                .font(.headline.monospacedDigit())
        }
        .frame(minWidth: 138, alignment: .leading)
        .padding(14)
        .background(.background, in: RoundedRectangle(cornerRadius: 14))
        .overlay(RoundedRectangle(cornerRadius: 14).stroke(.quaternary))
    }
}

struct SessionToolbar: ToolbarContent {
    @EnvironmentObject private var session: AppSession

    var body: some ToolbarContent {
        ToolbarItem(placement: .topBarTrailing) {
            Menu {
                if let email = session.user?.email {
                    Text(email)
                }
                Button("Đăng xuất", systemImage: "rectangle.portrait.and.arrow.right", role: .destructive) {
                    Task { await session.logout() }
                }
            } label: {
                Image(systemName: "person.crop.circle")
            }
            .accessibilityLabel("Tài khoản")
        }
    }
}
