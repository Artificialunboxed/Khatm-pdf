import Foundation
import Vision
import ImageIO

let expected = [
    "home": "scan document", "insert": "signature", "scan": "start scanner",
    "templates": "invoice", "vault": "locked"
]
var failures = 0
for family in ["iPhone", "iPad"] {
    for (route, label) in expected {
        let path = "screenshots/\(family)-\(route).png"
        let url = URL(fileURLWithPath: path)
        let request = VNRecognizeTextRequest()
        request.recognitionLevel = .accurate
        try VNImageRequestHandler(url: url, options: [:]).perform([request])
        let text = (request.results ?? []).compactMap { $0.topCandidates(1).first?.string }.joined(separator: " ").lowercased()
        guard text.contains(label) else {
            print("::error::Missing \(label) on \(path). Observed \(text.prefix(160))")
            failures += 1
            continue
        }
        print("Verified \(path)")
    }
}
if failures > 0 { exit(1) }
