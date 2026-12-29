import ExpoModulesCore

public class ParentApprovalModule: Module, @unchecked Sendable {
  private var listener: Task<Void, Never>?

  public func definition() -> ModuleDefinition {
    Name("ParentApproval")
    Events("onAnswer")

    OnCreate { [weak self] in
      let tell: @Sendable () -> Void = { [weak self] in self?.sendEvent("onAnswer", [:]) }
      self?.listener = Task { await ParentApproval.listen(onAnswer: tell) }
    }

    OnDestroy { [weak self] in
      self?.listener?.cancel()
    }

    AsyncFunction("firstInstalledAt") { () async -> Double? in
      await ParentApproval.firstInstalledAt()
    }

    AsyncFunction("answer") { (change: String) -> String? in
      ParentApproval.answer(change: change)
    }

    AsyncFunction("ask") { (change: String, description: String) async throws -> Bool in
      let controller: UIViewController? = await MainActor.run { [appContext] in
        appContext?.utilities?.currentViewController()
      }
      guard let controller else { throw NoScreenException() }
      return try await ParentApproval.ask(change: change, description: description, in: controller)
    }
  }
}

final class NoScreenException: Exception, @unchecked Sendable {
  override var reason: String { "There is no screen to show the request on" }
}
