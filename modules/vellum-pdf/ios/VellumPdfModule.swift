import ExpoModulesCore
import PDFKit
import Vision
import UIKit

public class VellumPdfModule: Module {
  private func file(_ value: String) throws -> URL {
    guard let url = URL(string: value), url.isFileURL else { throw URLError(.badURL) }
    return url
  }

  public func definition() -> ModuleDefinition {
    Name("VellumPdf")
    Function("deviceLanguage") { Locale.preferredLanguages.first ?? "en" }
    AsyncFunction("receive") { (uri: String, target: String) in
      let src = try self.file(uri)
      let scoped = src.startAccessingSecurityScopedResource()
      defer { if scoped { src.stopAccessingSecurityScopedResource() } }
      let docs = try FileManager.default.url(for: .documentDirectory, in: .userDomainMask, appropriateFor: nil, create: false)
      let inbox = docs.appendingPathComponent("Inbox").resolvingSymlinksInPath().path + "/"
      guard scoped || src.resolvingSymlinksInPath().path.hasPrefix(inbox) else { throw CocoaError(.fileReadNoPermission) }
      let info = try src.resourceValues(forKeys: [.fileSizeKey, .isRegularFileKey, .isSymbolicLinkKey])
      guard info.isRegularFile == true, info.isSymbolicLink != true,
            let size = info.fileSize, size <= 100 * 1024 * 1024 else { throw CocoaError(.fileReadTooLarge) }
      try FileManager.default.copyItem(at: src, to: self.file(target))
    }
    AsyncFunction("lines") { (uri: String) -> [[String: Any]] in
      let request = VNRecognizeTextRequest()
      request.recognitionLevel = .accurate
      let handler = VNImageRequestHandler(url: try self.file(uri), options: [:])
      try handler.perform([request])
      var lines = [[String: Any]]()
      for observation in request.results ?? [] {
        guard let candidate = observation.topCandidates(1).first else { continue }
        let b = observation.boundingBox
        lines.append(["text": candidate.string, "xRatio": Double(b.minX), "yRatio": Double(1-b.maxY), "wRatio": Double(b.width), "hRatio": Double(b.height)])
      }
      return lines
    }
    AsyncFunction("recognize") { (uri: String) -> String in
      let request = VNRecognizeTextRequest()
      request.recognitionLevel = .accurate
      request.usesLanguageCorrection = true
      let handler = VNImageRequestHandler(url: try self.file(uri), options: [:])
      try handler.perform([request])
      return (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }.joined(separator: "\n")
    }
    AsyncFunction("text") { (uri: String, limit: Int) -> String in
      guard let pdf = PDFDocument(url: try self.file(uri)), pdf.allowsCopying else { throw CocoaError(.fileReadNoPermission) }
      var output = ""
      for i in 0..<pdf.pageCount {
        output += (pdf.page(at: i)?.string ?? "") + "\n"
        if output.count >= limit { break }
      }
      return String(output.prefix(limit))
    }
    AsyncFunction("render") { (uri: String, index: Int, target: String, jpg: Bool, edge: Int, quality: Int) in
      guard let pdf = PDFDocument(url: try self.file(uri)), let page = pdf.page(at: index), let ref = page.pageRef else { throw CocoaError(.fileReadCorruptFile) }
      let box = page.bounds(for: .cropBox)
      let scale = CGFloat(min(3000, max(512, edge))) / max(box.width, box.height)
      let rotated = page.rotation % 180 != 0
      let size = CGSize(width: (rotated ? box.height : box.width) * scale, height: (rotated ? box.width : box.height) * scale)
      let format = UIGraphicsImageRendererFormat()
      format.scale = 1
      format.opaque = true
      let image = UIGraphicsImageRenderer(size: size, format: format).image { ctx in
        let bounds = CGRect(origin: .zero, size: size)
        UIColor.white.setFill()
        ctx.fill(bounds)
        let cg = ctx.cgContext
        cg.translateBy(x: 0, y: size.height)
        cg.scaleBy(x: 1, y: -1)
        cg.concatenate(ref.getDrawingTransform(.cropBox, rect: bounds, rotate: 0, preserveAspectRatio: true))
        cg.drawPDFPage(ref)
      }
      guard let data = jpg ? image.jpegData(compressionQuality: CGFloat(quality) / 100) : image.pngData() else { throw CocoaError(.fileWriteUnknown) }
      try data.write(to: self.file(target))
    }
  }
}
