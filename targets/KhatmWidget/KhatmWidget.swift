import WidgetKit
import SwiftUI
import AppIntents

struct Entry: TimelineEntry { let date: Date }
struct Provider: TimelineProvider {
    func placeholder(in context: Context) -> Entry { Entry(date: Date()) }
    func getSnapshot(in context: Context, completion: @escaping (Entry) -> Void) { completion(placeholder(in: context)) }
    func getTimeline(in context: Context, completion: @escaping (Timeline<Entry>) -> Void) {
        completion(Timeline(entries: [placeholder(in: context)], policy: .never))
    }
}
struct QuickView: View {
    @Environment(\.widgetFamily) var family
    var body: some View {
        Group {
            if family == .accessoryCircular {
                Image(systemName: "doc.viewfinder").widgetURL(URL(string:"khatmpdf:///scan"))
            } else {
                VStack(alignment:.leading, spacing:10) {
                    Text("Khatm PDF").font(.system(.headline, design:.serif))
                    Link(destination: URL(string:"khatmpdf:///scan")!) { Label("Scan", systemImage:"doc.viewfinder") }
                    Link(destination: URL(string:"khatmpdf:///insert")!) { Label("Sign", systemImage:"signature") }
                    Link(destination: URL(string:"khatmpdf:///folder")!) { Label("Folder", systemImage:"folder") }
                }.frame(maxWidth:.infinity,alignment:.leading)
            }
        }.containerBackground(.background, for:.widget)
    }
}
@main struct KhatmWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind:"KhatmTools",provider:Provider()) { _ in QuickView() }
         .configurationDisplayName("Khatm PDF")
         .description("Open your document tools.")
         .supportedFamilies([.systemSmall,.systemMedium,.accessoryCircular])
    }
}
