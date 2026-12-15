Pod::Spec.new do |s|
  s.name = 'VellumPdf'
  s.version = '1.0.0'
  s.summary = 'Offline PDF import, rendering and extraction'
  s.license = 'Proprietary'
  s.author = 'Vellum'
  s.homepage = 'https://github.com/Artificialunboxed/Khatm-pdf'
  s.source = { git: 'https://github.com/Artificialunboxed/Khatm-pdf.git' }
  s.platform = :ios, '15.1'
  s.static_framework = true
  s.swift_version = '5.9'
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'PDFKit', 'UIKit', 'Vision'
  s.source_files = '*.swift'
end
