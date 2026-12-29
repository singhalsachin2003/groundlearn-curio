// Apple's request that asks a parent to approve a significant change to the app, and the parent's answer.
// The answer can come days later, while the app is starting, so it is saved here before JavaScript hears of it.
// No Expo code in this file, so it can be compiled and checked on its own.
import Foundation
import PermissionKit
import StoreKit
import UIKit

enum ParentApproval {
  private static let questionsKey = "curio.parentApproval.questions" // question id -> change id
  private static let answersKey = "curio.parentApproval.answers" // change id -> "approved" or "declined"

  /// "approved", "declined", or nil while there is no answer.
  static func answer(change: String) -> String? {
    UserDefaults.standard.dictionary(forKey: answersKey)?[change] as? String
  }

  /// Runs for as long as the app does. Start it at every launch, or an answer given while the app was closed is missed.
  static func listen(onAnswer: @escaping @Sendable () -> Void) async {
    guard #available(iOS 26.2, *) else { return }
    for await response in AskCenter.shared.responses(for: SignificantAppUpdateTopic.self) {
      let questions = UserDefaults.standard.dictionary(forKey: questionsKey) ?? [:]
      guard let change = questions[response.question.id.uuidString] as? String else { continue }
      var answers = UserDefaults.standard.dictionary(forKey: answersKey) ?? [:]
      answers[change] = response.choice.answer == .approval ? "approved" : "declined"
      UserDefaults.standard.set(answers, forKey: answersKey)
      onAnswer()
    }
  }

  /// Shows Apple's sheet, where the child sends the question to their parent. False on an iOS without it.
  @MainActor
  static func ask(change: String, description: String, in controller: UIViewController) async throws -> Bool {
    guard #available(iOS 26.2, *) else { return false }
    let question = PermissionQuestion(significantAppUpdateTopic: SignificantAppUpdateTopic(description: description))
    // Saved first: the answer may arrive before `ask` returns.
    var questions = UserDefaults.standard.dictionary(forKey: questionsKey) ?? [:]
    questions[question.id.uuidString] = change
    UserDefaults.standard.set(questions, forKey: questionsKey)
    try await AskCenter.shared.ask(question, in: controller)
    return true
  }

  /// When this Apple Account first got the app, in ms. It survives a reinstall. Nil if Apple cannot say.
  static func firstInstalledAt() async -> Double? {
    guard case .verified(let app)? = try? await AppTransaction.shared else { return nil }
    return app.originalPurchaseDate.timeIntervalSince1970 * 1000
  }
}
