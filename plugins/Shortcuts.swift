
import AppIntents
import CoreSpotlight
import UniformTypeIdentifiers

func indexKhatmTools() {
  let entries = [("scan", "Scan document"), ("folder", "Find a PDF"), ("insert", "Signature studio")].map { route, label in
    let attributes = CSSearchableItemAttributeSet(contentType: UTType.item)
    attributes.title = label + " · Khatm PDF"
    attributes.keywords = ["PDF","sign","scan","Khatm",label]
    return CSSearchableItem(uniqueIdentifier:"khatm."+route, domainIdentifier:"khatm.tools", attributeSet:attributes)
  }
  CSSearchableIndex.default().indexSearchableItems(entries, completionHandler:nil)
}
@available(iOS 16.0, *)
struct ScanIntent: AppIntent {
  static var title: LocalizedStringResource = "Scan document"
  static var openAppWhenRun: Bool = true
  @MainActor func perform() async throws -> some IntentResult {
    _ = await UIApplication.shared.open(URL(string:"khatmpdf:///scan")!)
    return .result()
  }
}
@available(iOS 16.0, *)
struct KhatmShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(intent: ScanIntent(), phrases: ["Scan a document with \(.applicationName)", "Scan with \(.applicationName)"], shortTitle: "Scan document", systemImageName: "doc.viewfinder")
  }
}
