import SwiftUI

// MARK: - Status badge

struct StatusBadge: View {
    let status: AllergenStatus
    var body: some View {
        Text(status.label)
            .font(.caption2.weight(.semibold))
            .padding(.horizontal, 10)
            .padding(.vertical, 4)
            .background(status.color.opacity(0.16), in: Capsule())
            .foregroundStyle(status.color)
    }
}

// MARK: - Progress ring

struct ProgressRing: View {
    let value: Int
    let total: Int

    private var fraction: Double { total == 0 ? 0 : Double(value) / Double(total) }

    var body: some View {
        ZStack {
            Circle()
                .stroke(Color.secondary.opacity(0.18), lineWidth: 9)
            Circle()
                .trim(from: 0, to: fraction)
                .stroke(
                    LinearGradient(colors: [.ttAccent, .ttAccent2],
                                   startPoint: .topLeading, endPoint: .bottomTrailing),
                    style: StrokeStyle(lineWidth: 9, lineCap: .round)
                )
                .rotationEffect(.degrees(-90))
                .animation(.easeInOut, value: fraction)
            VStack(spacing: 0) {
                Text("\(value)/\(total)").font(.title2.weight(.bold))
                Text("tolerated").font(.caption2).foregroundStyle(.secondary)
            }
        }
        .frame(width: 92, height: 92)
    }
}

// MARK: - Banner

enum BannerStyle { case info, watch, danger
    var bg: Color {
        switch self {
        case .info: return .ttBlue
        case .watch: return .ttAmber
        case .danger: return .ttRed
        }
    }
}

struct Banner: View {
    let style: BannerStyle
    let title: String
    let message: String

    var body: some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(title).font(.subheadline.weight(.semibold))
            Text(message).font(.subheadline)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(14)
        .background(style.bg.opacity(0.14), in: RoundedRectangle(cornerRadius: 14, style: .continuous))
        .foregroundStyle(style.bg)
    }
}

// MARK: - Food row

struct FoodRow: View {
    let allergen: Allergen

    private var subtitle: String {
        let mark = allergen.liked ? " · 👍" : (allergen.disliked ? " · 👎" : "")
        let n = allergen.totalTries
        if let last = allergen.lastExposure {
            return "\(n) \(n == 1 ? "try" : "tries") · last \(last.date.relativeDayLabel)\(mark)"
        }
        if n > 0 {
            return "\(n) \(n == 1 ? "try" : "tries")\(mark)"
        }
        return "Not introduced yet"
    }

    var body: some View {
        HStack(spacing: 12) {
            Text(allergen.emoji).font(.system(size: 26)).frame(width: 34)
            VStack(alignment: .leading, spacing: 2) {
                Text(allergen.name).font(.body)
                Text(subtitle).font(.caption).foregroundStyle(.secondary)
            }
            Spacer()
            StatusBadge(status: allergen.status)
        }
        .padding(.vertical, 4)
    }
}
