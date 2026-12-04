import Foundation
import UserNotifications

/// Schedules a gentle reminder to check on baby ~2 hours after a new allergen
/// is introduced. Fully optional — silently no-ops if the user declines.
enum WatchReminder {

    static func requestAuthorizationIfNeeded() {
        let center = UNUserNotificationCenter.current()
        center.getNotificationSettings { settings in
            guard settings.authorizationStatus == .notDetermined else { return }
            center.requestAuthorization(options: [.alert, .sound, .badge]) { _, _ in }
        }
    }

    /// Schedule a 2-hour "watch window" check-in for a clean first taste.
    static func scheduleWatch(foodName: String, foodID: UUID, babyName: String?, at date: Date) {
        let center = UNUserNotificationCenter.current()
        center.getNotificationSettings { settings in
            guard settings.authorizationStatus == .authorized
                    || settings.authorizationStatus == .provisional else { return }

            let fireDate = date.addingTimeInterval(2 * 3600)
            guard fireDate > Date() else { return } // logged in the past — skip

            let content = UNMutableNotificationContent()
            let who = (babyName?.isEmpty == false) ? babyName! : "your baby"
            content.title = "Watch window ending"
            content.body = "It's been ~2 hours since \(who) tried \(foodName). If you noticed anything, jot it down — and follow your pediatrician's guidance. 💛"
            content.sound = .default

            let interval = max(1, fireDate.timeIntervalSinceNow)
            let trigger = UNTimeIntervalNotificationTrigger(timeInterval: interval, repeats: false)
            let request = UNNotificationRequest(
                identifier: "watch-\(foodID.uuidString)-\(Int(date.timeIntervalSince1970))",
                content: content,
                trigger: trigger
            )
            center.add(request)
        }
    }
}
